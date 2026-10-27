#!/usr/bin/env node

/**
 * Package Update and Report Script
 * Checks outdated/vulnerable packages in the current pnpm project, applies
 * safe patch updates, runs every verification gate (peers, typecheck, lint,
 * pre-commit, tests, build, audit, override bounds, @types/node vs engines)
 * and writes a Plan or Result report. A gate that could not run is reported
 * as skipped with a reason, never as passed.
 * Self-contained - no dependency on any other file in this skill or the
 * target project. Run with the target project as the working directory.
 */

import { spawnSync } from 'child_process';
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync, realpathSync } from 'fs';
import { join } from 'path';
import { pathToFileURL } from 'url';

// Gate results. `skipped` always carries the reason the gate could not run.
const passed = (detail) => ({ status: 'passed', detail });
const failed = (detail, output) => ({ status: 'failed', detail, ...(output && { output }) });
const skipped = (reason) => ({ status: 'skipped', reason });

// Minimal semver range matching - enough for peerDependencies and engines
// ranges. The target project can't be assumed to have `semver` resolvable.
const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const PARTIAL = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?$/;

function parseSemver(version) {
  const m = SEMVER.exec(String(version).trim());
  if (!m) return null;
  return { tuple: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] || null };
}

function parsePartial(text) {
  const m = PARTIAL.exec(text);
  if (!m) return null;
  const parts = [m[1], m[2], m[3]].map((p) =>
    p === undefined || /^[xX*]$/.test(p) ? null : Number(p),
  );
  // Anything after a wildcard is a wildcard too.
  const first = parts.indexOf(null);
  return first === -1 ? parts : parts.map((p, i) => (i >= first ? null : p));
}

function compareTuples(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

const fill = (parts) => parts.map((p) => p ?? 0);

// Smallest version above every version matched by a partial (`1.2` -> 1.3.0).
function bumpPartial(parts) {
  if (parts[0] === null) return null;
  if (parts[1] === null) return [parts[0] + 1, 0, 0];
  if (parts[2] === null) return [parts[0], parts[1] + 1, 0];
  return null;
}

// Desugar one comparator into [op, tuple] pairs; null when uninterpretable.
function desugar(token) {
  if (token === '' || token === '*' || /^[xX]$/.test(token)) return [];
  const op = /^(>=|<=|>|<|=|\^|~)?\s*(.+)$/.exec(token);
  const parts = parsePartial(op[2]);
  if (!parts) return null;
  const kind = op[1] || '';
  const [major, minor] = parts;
  const exact = parts[2] !== null;
  const upper = bumpPartial(parts);

  switch (kind) {
    case '^': {
      if (major === null) return [];
      const lower = fill(parts);
      let ceiling;
      if (major > 0 || minor === null) ceiling = [major + 1, 0, 0];
      else if (minor > 0 || parts[2] === null) ceiling = [0, minor + 1, 0];
      else ceiling = [0, 0, parts[2] + 1];
      return [
        ['>=', lower],
        ['<', ceiling],
      ];
    }
    case '~': {
      if (major === null) return [];
      const ceiling = minor === null ? [major + 1, 0, 0] : [major, minor + 1, 0];
      return [
        ['>=', fill(parts)],
        ['<', ceiling],
      ];
    }
    case '>=':
      return [['>=', fill(parts)]];
    case '<':
      return [['<', fill(parts)]];
    case '>':
      return exact ? [['>', parts]] : upper ? [['>=', upper]] : null;
    case '<=':
      return exact ? [['<=', parts]] : upper ? [['<', upper]] : [];
    default:
      if (exact) return [['=', parts]];
      if (major === null) return [];
      return [
        ['>=', fill(parts)],
        ['<', upper],
      ];
  }
}

function parseRangeSet(range) {
  const alternatives = [];
  for (const alternative of String(range).split('||')) {
    const text = alternative.trim().replace(/(>=|<=|>|<|=|\^|~)\s+/g, '$1');
    const comparators = [];
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(text);
    if (hyphen) {
      const lower = parsePartial(hyphen[1]);
      const upperParts = parsePartial(hyphen[2]);
      if (!lower || !upperParts) return null;
      comparators.push(['>=', fill(lower)]);
      if (upperParts[2] !== null) comparators.push(['<=', upperParts]);
      else if (upperParts[0] !== null) comparators.push(['<', bumpPartial(upperParts)]);
    } else {
      for (const token of text.split(/\s+/)) {
        const desugared = desugar(token);
        if (!desugared) return null;
        comparators.push(...desugared);
      }
    }
    alternatives.push(comparators);
  }
  return alternatives;
}

const OPERATORS = {
  '>=': (c) => c >= 0,
  '<=': (c) => c <= 0,
  '>': (c) => c > 0,
  '<': (c) => c < 0,
  '=': (c) => c === 0,
};

/**
 * Whether `version` satisfies `range`. Returns null when the range uses a
 * form this matcher doesn't understand (protocols, URLs, tags), so callers
 * can report "unknown" instead of guessing. Prerelease versions only match
 * an exact range, a deliberate simplification of npm's rule.
 */
export function satisfies(version, range) {
  const parsed = parseSemver(version);
  const alternatives = parseRangeSet(range);
  if (!parsed || !alternatives) return null;
  return alternatives.some((comparators) => {
    if (parsed.pre && !comparators.some(([op]) => op === '=')) return false;
    return comparators.every(([op, tuple]) => OPERATORS[op](compareTuples(parsed.tuple, tuple)));
  });
}

// Next version that may break compatibility: next major, or next minor on 0.x.
function nextBreaking([major, minor]) {
  return major > 0 ? `${major + 1}.0.0` : `0.${minor + 1}.0`;
}

function isUnbounded(range) {
  const alternatives = parseRangeSet(range);
  if (!alternatives) return false;
  return alternatives.some(
    (comparators) => !comparators.some(([op]) => ['<', '<=', '='].includes(op)),
  );
}

/**
 * Overrides whose value has no upper bound. `>=X` lets pnpm resolve the
 * newest major, which silently breaks the packages that depended on the old
 * one. Each finding suggests `>=X <nextMajor` when the value is a single
 * lower bound.
 */
export function checkOverrideBounds(overrides) {
  const findings = [];
  for (const [selector, value] of Object.entries(overrides || {})) {
    if (typeof value !== 'string' || value === '-' || value.startsWith('$')) continue;
    const alias = /^(npm:(?:@[^@/]+\/)?[^@]+@)(.*)$/.exec(value);
    const prefix = alias ? alias[1] : '';
    const range = alias ? alias[2] : value;
    if (!isUnbounded(range)) continue;

    const single = /^>=?\s*(\S+)$/.exec(range.trim());
    const lower = single && parseSemver(single[1]);
    const suggestion = lower ? `${prefix}${range.trim()} <${nextBreaking(lower.tuple)}` : null;
    findings.push({ selector, value, suggestion });
  }
  return findings;
}

/**
 * Override-bounds gate over both places overrides can live. Since pnpm 11
 * the `pnpm` field of package.json is ignored, so overrides there protect
 * nothing - that fails the gate even when every value is bounded.
 */
export function evaluateOverrides({ packageJson, workspace, pnpmMajor }) {
  const overrides = { ...packageJson, ...workspace };
  const count = Object.keys(overrides).length;
  const findings = checkOverrideBounds(overrides);
  if (!count) return { gate: skipped('no overrides'), findings };

  const ignored = Object.keys(packageJson).length;
  const problems = [];
  if (pnpmMajor >= 11 && ignored) {
    problems.push(
      `${ignored} override(s) in package.json are ignored by pnpm 11+, move them to pnpm-workspace.yaml`,
    );
  }
  if (findings.length) problems.push(`${findings.length} of ${count} unbounded`);
  if (problems.length) {
    if (!findings.length) problems.push(`${count} override(s) bounded`);
    return { gate: failed(problems.join('; ')), findings };
  }
  const unknown = pnpmMajor === null ? '; pnpm version unknown, override location not checked' : '';
  return { gate: passed(`${count} override(s) bounded${unknown}`), findings };
}

// Lowest major a range allows; undefined when an alternative has no lower bound.
function lowestMajor(range) {
  const alternatives = parseRangeSet(range);
  if (!alternatives) return null;
  const majors = alternatives.map((comparators) => {
    const lower = comparators.find(([op]) => op === '>=' || op === '=' || op === '>');
    return lower ? lower[1][0] : undefined;
  });
  return majors.includes(undefined) ? undefined : Math.min(...majors);
}

/**
 * `@types/node` must not be a major ahead of the oldest Node the project
 * supports, or types allow APIs that don't exist at runtime. `typesNode` may
 * be an installed version or a specifier.
 */
export function checkTypesNode({ typesNode, enginesNode }) {
  if (!typesNode) return skipped('no @types/node dependency');
  if (!enginesNode) return skipped('no engines.node in package.json');
  const typesMajor = Number(/(\d+)/.exec(typesNode)?.[1]);
  const engineMajor = lowestMajor(enginesNode);
  if (Number.isNaN(typesMajor) || engineMajor === null) {
    return skipped(`cannot interpret "${typesNode}" / "${enginesNode}"`);
  }
  if (engineMajor === undefined) {
    return skipped(`engines.node "${enginesNode}" has no lower bound`);
  }
  const versions = `@types/node ${typesNode} (major ${typesMajor})`;
  const engines = `engines.node "${enginesNode}" (lowest major ${engineMajor})`;
  return typesMajor > engineMajor
    ? failed(`${versions} is ahead of ${engines}`)
    : passed(`${versions} matches ${engines}`);
}

const DEPENDENCY_SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies'];
const unquote = (text) => text.trim().replace(/^(['"])(.*)\1$/, '$2');

/**
 * Direct dependency versions per importer from a pnpm lockfile (v6+), read
 * line by line so the script needs no YAML parser. Peer suffixes like
 * `(react@19.2.1)` are dropped.
 */
function parseLockImporters(text) {
  const importers = {};
  let section = null; // top-level key
  let importer = null;
  let inDeps = false;
  let dep = null;

  for (const line of String(text).split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const indent = line.length - line.trimStart().length;
    const key = unquote(line.trim().replace(/:\s*$/, ''));

    if (indent === 0) {
      section = key;
      // v6 single-project lockfiles keep dependencies at the top level.
      importer = DEPENDENCY_SECTIONS.includes(section) ? '.' : null;
      inDeps = importer !== null;
      dep = null;
      continue;
    }
    if (section === 'importers' && indent === 2) {
      importer = key;
      inDeps = false;
      continue;
    }
    const depsIndent = section === 'importers' ? 4 : 0;
    if (section === 'importers' && indent === depsIndent) {
      inDeps = DEPENDENCY_SECTIONS.includes(key);
      continue;
    }
    if (!importer || !inDeps) continue;
    if (indent === depsIndent + 2) {
      dep = key;
    } else if (indent === depsIndent + 4 && dep) {
      const version = /^version:\s*(.+)$/.exec(line.trim());
      if (version) {
        importers[importer] ??= {};
        importers[importer][dep] = unquote(version[1]).replace(/\(.*$/, '');
      }
    }
  }
  return importers;
}

/**
 * Guards against malformed, truncated or unsupported-format lockfile text
 * being silently parsed as an empty (no direct dependencies) lockfile.
 * An actually empty string is accepted as-is: it is the sentinel `diffLockfiles`
 * uses for a confirmed-absent baseline, never for invalid evidence.
 */
export function assertSupportedLockfile(text, label) {
  if (text === '') return;
  const version = /^lockfileVersion:\s*['"]?(\d+)/m.exec(text);
  const major = version && Number(version[1]);
  if (!major || major < 6) {
    throw new Error(`${label} is not a supported pnpm lockfile (v6+); verification cannot continue`);
  }
}

export function diffLockfiles(baseText, headText) {
  const base = parseLockImporters(baseText);
  const head = parseLockImporters(headText);
  const changes = [];
  const importers = [...new Set([...Object.keys(base), ...Object.keys(head)])].sort();
  for (const importer of importers) {
    const from = base[importer] || {};
    const to = head[importer] || {};
    const names = [...new Set([...Object.keys(from), ...Object.keys(to)])].sort();
    for (const name of names) {
      if (from[name] === to[name]) continue;
      changes.push({ importer, name, from: from[name] ?? null, to: to[name] ?? null });
    }
  }
  return changes;
}

function globToRegExp(glob) {
  let pattern = '';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (char === '*' && glob[i + 1] === '*') {
      // `**/` matches zero or more directories.
      pattern += glob[i + 2] === '/' ? '(?:.*/)?' : '.*';
      i += glob[i + 2] === '/' ? 2 : 1;
    } else if (char === '*') pattern += '[^/]*';
    else if (char === '?') pattern += '[^/]';
    else if (char === '{') {
      const end = glob.indexOf('}', i);
      const options = glob.slice(i + 1, end).split(',');
      pattern += `(?:${options.map((o) => o.replace(/[.+^$()|[\]\\]/g, '\\$&')).join('|')})`;
      i = end;
    } else pattern += char.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${pattern}$`);
}

// lint-staged matches globs without a slash against the basename only.
function matchesGlob(glob, file) {
  const target = glob.includes('/') ? file : file.split('/').pop();
  return globToRegExp(glob).test(target);
}

// Drop flags that write files; `git add` steps are dropped entirely.
function toReadOnlyCommand(command) {
  if (/^git\s+add\b/.test(command.trim())) return null;
  const isPrettier = /(^|\s|\/)prettier(\s|$)/.test(command);
  return command
    .split(/\s+/)
    .map((arg) => (isPrettier && (arg === '--write' || arg === '-w') ? '--check' : arg))
    .filter((arg) => arg !== '--fix' && arg !== '--write')
    .join(' ')
    .trim();
}

const shellQuote = (text) =>
  /^[\w./@:+-]+$/.test(text) ? text : `'${text.replace(/'/g, "'\\''")}'`;

// lint-staged puts project binaries on PATH; `pnpm exec` does the same here.
export function toInvocation(command) {
  return /^(pnpm|npx|npm|yarn|node)\s/.test(command) ? command : `pnpm exec ${command}`;
}

/**
 * Run the project's lint-staged config on one tracked file per glob with
 * known fixing/writing flags removed. Commands may still write files;
 * inspect the working-tree diff afterwards. Never stages.
 */
export function planPreCommitChecks(config, trackedFiles) {
  return Object.entries(config).map(([glob, commands]) => {
    const file = trackedFiles.find((f) => matchesGlob(glob, f)) ?? null;
    if (!file) return { glob, file, commands: [] };
    const list = (Array.isArray(commands) ? commands : [commands])
      .map(toReadOnlyCommand)
      .filter(Boolean)
      .map((command) => `${command} ${shellQuote(file)}`);
    return { glob, file, commands: list };
  });
}

const MANIFEST_FILE = 'update-packages.json';
const NPM_PLACEHOLDER_TEST = /no test specified/;

function detectCommand(name, scripts, hasTsconfig) {
  const firstScript = (candidates) => candidates.find((script) => scripts[script]);
  switch (name) {
    case 'typecheck': {
      const script = firstScript(['lint:tsc', 'typecheck', 'type-check']);
      if (script) return { run: `pnpm ${script}` };
      return hasTsconfig
        ? { run: 'pnpm exec tsc --noEmit' }
        : { skip: 'no typecheck script or tsconfig.json' };
    }
    case 'test': {
      const script = ['test:unit', 'test'].find(
        (s) => scripts[s] && !NPM_PLACEHOLDER_TEST.test(scripts[s]),
      );
      return script ? { run: `pnpm ${script}` } : { skip: 'no test script' };
    }
    default:
      return scripts[name] ? { run: `pnpm ${name}` } : { skip: `no ${name} script` };
  }
}

const COMMAND_SHAPE = 'must be a string, false, or { "run": "...", "requires"?: "..." }';

const isCommandEntry = (entry) =>
  entry === false ||
  typeof entry === 'string' ||
  (typeof entry?.run === 'string' &&
    (entry.requires === undefined || typeof entry.requires === 'string') &&
    Object.keys(entry).every((key) => key === 'run' || key === 'requires'));

// Entries are already checked by validateManifest.
function fromManifest(entry) {
  if (entry === false) return { skip: `disabled in ${MANIFEST_FILE}` };
  if (typeof entry === 'string') return { run: entry };
  return entry.requires ? { run: entry.run, requires: entry.requires } : { run: entry.run };
}

// Keys the manifest accepts; references/update-packages.schema.json mirrors these.
export const MANIFEST_KEYS = {
  root: ['$schema', 'commands', 'groups', 'always'],
  group: ['name', 'match', 'surfaces', 'checks', 'qa'],
  always: ['checks', 'qa'],
};

const isStringList = (value) =>
  Array.isArray(value) && value.every((item) => typeof item === 'string' && item.trim());

function validateSection(path, section, keys, commandNames, errors) {
  if (section.surfaces !== undefined && !isStringList(section.surfaces)) {
    errors.push(`${path}.surfaces must be a list of strings`);
  }
  if (section.checks !== undefined) {
    if (!isStringList(section.checks)) errors.push(`${path}.checks must be a list of strings`);
    else {
      for (const check of section.checks) {
        if (!commandNames.includes(check)) {
          errors.push(`${path}.checks: "${check}" is not a key of commands`);
        }
      }
    }
  }
  if (section.qa !== undefined && !isStringList(section.qa)) {
    errors.push(`${path}.qa must be a list of strings`);
  }
  for (const key of Object.keys(section)) {
    if (!keys.includes(key)) errors.push(`${path}: unknown key "${key}"`);
  }
}

/**
 * Every problem in an `update-packages.json`, each prefixed with its path.
 * Group `checks` may only name keys of `commands` - never free shell.
 */
export function validateManifest(manifest) {
  const errors = [];
  for (const key of Object.keys(manifest)) {
    if (!MANIFEST_KEYS.root.includes(key)) errors.push(`unknown key "${key}"`);
  }
  // Wrongly typed sections can't be walked; report them and stop.
  const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const shapeErrors = [
    manifest.commands !== undefined && !isObject(manifest.commands) && 'commands must be an object',
    manifest.groups !== undefined && !Array.isArray(manifest.groups) && 'groups must be a list',
    manifest.always !== undefined && !isObject(manifest.always) && 'always must be an object',
  ].filter(Boolean);
  if (shapeErrors.length) return [...errors, ...shapeErrors];

  const commands = manifest.commands ?? {};
  for (const [name, entry] of Object.entries(commands)) {
    if (!isCommandEntry(entry)) errors.push(`commands.${name} ${COMMAND_SHAPE}`);
  }
  const commandNames = Object.keys(commands);

  const seen = new Set();
  (manifest.groups ?? []).forEach((group, i) => {
    const path = `groups[${i}]`;
    if (!isObject(group)) {
      errors.push(`${path} must be an object`);
      return;
    }
    if (typeof group.name !== 'string' || !group.name.trim()) {
      errors.push(`${path}.name must be a non-empty string`);
    } else if (seen.has(group.name)) {
      errors.push(`${path}.name "${group.name}" is used twice`);
    } else seen.add(group.name);
    if (!isStringList(group.match) || !group.match.length) {
      errors.push(`${path}.match must be a non-empty list of package names or globs`);
    }
    validateSection(path, group, MANIFEST_KEYS.group, commandNames, errors);
  });
  if (manifest.always) {
    validateSection('always', manifest.always, MANIFEST_KEYS.always, commandNames, errors);
  }
  return errors;
}

/**
 * Which manifest groups the changed packages fall into. `match` entries are
 * package names or globs (`@img/*`). Unmatched packages are only reported
 * when the manifest defines groups at all - a warning, never a failure.
 */
export function matchGroups(manifest, changedPackages) {
  const groups = manifest?.groups ?? [];
  const covered = new Set();
  const matched = [];
  for (const group of groups) {
    const patterns = group.match.map(globToRegExp);
    const packages = changedPackages.filter((pkg) => patterns.some((re) => re.test(pkg)));
    packages.forEach((pkg) => covered.add(pkg));
    if (packages.length) matched.push({ group, packages });
  }
  const unmatched = groups.length ? changedPackages.filter((pkg) => !covered.has(pkg)) : [];
  return { matched, unmatched };
}

/**
 * The commands behind the typecheck/lint/test/build gates, plus any extra
 * commands from `update-packages.json`. The manifest wins over
 * auto-detection. An extra command named in some group's `checks` runs only
 * when that group (or `always`) matched; one no group names always runs. A
 * command with `requires` (external prerequisites such as a disposable
 * database or a test account) runs only when named in `include`.
 */
export function resolveCommands({
  scripts = {},
  manifest,
  hasTsconfig,
  matchedGroups = [],
  include = [],
}) {
  const configured = manifest?.commands || {};
  for (const name of include) {
    if (typeof configured[name]?.requires !== 'string') {
      throw new Error(`--include ${name}: no command with "requires" by that name`);
    }
  }
  const standard = ['typecheck', 'lint', 'test', 'build'];
  const extra = Object.keys(configured).filter((name) => !standard.includes(name));
  const always = manifest?.always?.checks ?? [];

  return [...standard, ...extra].map((name) => {
    if (!(name in configured)) return { name, ...detectCommand(name, scripts, hasTsconfig) };
    const command = fromManifest(configured[name]);
    // An explicit --include wins over group matching.
    if (include.includes(name)) return { name, run: command.run };
    const owners = (manifest.groups ?? []).filter((g) => g.checks?.includes(name));
    const neededBy = [
      ...owners.filter((g) => matchedGroups.includes(g.name)).map((g) => g.name),
      ...(always.includes(name) ? ['always'] : []),
    ];
    if (owners.length && !neededBy.length) {
      const groups = owners.map((g) => g.name).join(', ');
      return { name, skip: `not needed: no changed package in ${groups}`, notNeeded: true };
    }
    return command.requires && neededBy.length
      ? { name, ...command, neededBy }
      : { name, ...command };
  });
}

// Peer range the installed version demonstrably misses (unknown ranges don't count).
const misses = (version, range) => Boolean(version) && satisfies(version, range) === false;

/**
 * For each pending major: peers the new version needs that the installed
 * tree doesn't satisfy, and installed packages whose peer range excludes the
 * new version. Ranges the matcher can't interpret are left out rather than
 * guessed. Recomputed every run - nothing is cached between runs.
 */
export function findPeerBlockers({ majors, installed, dependents }) {
  return majors.map(({ pkg, latest, peerDependencies = {} }) => {
    const blockedBy = peerDependencies === null ? ['registry lookup failed'] : [];
    for (const [peer, range] of Object.entries(peerDependencies || {})) {
      if (misses(installed[peer], range)) {
        blockedBy.push(`needs ${peer} ${range} (installed ${installed[peer]})`);
      }
    }
    for (const dependent of dependents) {
      const range = dependent.peerDependencies?.[pkg];
      if (dependent.name !== pkg && range && satisfies(latest, range) === false) {
        blockedBy.push(`${dependent.name} needs ${pkg} ${range}`);
      }
    }
    return { pkg, target: latest, blockedBy };
  });
}

export function checkInstalledPeers({ installed, dependents }) {
  const unmet = [];
  for (const dependent of dependents) {
    for (const [peer, range] of Object.entries(dependent.peerDependencies || {})) {
      if (misses(installed[peer], range)) {
        unmet.push(`${dependent.name} needs ${peer} ${range} (installed ${installed[peer]})`);
      }
    }
  }
  return unmet;
}

const SEVERITIES = ['critical', 'high', 'moderate', 'low'];

const formatCounts = (counts) => SEVERITIES.map((s) => `${counts[s]} ${s}`).join(', ');

// One side's severity counts: all four required, each a non-negative
// integer. A missing key or an out-of-contract value makes the whole side
// unusable - absent counters are never defaulted to zero.
function validateSeverityCounts(vulnerabilities, label) {
  if (!vulnerabilities || typeof vulnerabilities !== 'object' || Array.isArray(vulnerabilities)) {
    return { ok: false, reason: `${label} audit returned no usable result` };
  }
  const counts = {};
  for (const s of SEVERITIES) {
    if (!(s in vulnerabilities)) {
      return { ok: false, reason: `${label} audit evidence invalid: missing "${s}"` };
    }
    const value = vulnerabilities[s];
    if (!Number.isInteger(value) || value < 0) {
      return { ok: false, reason: `${label} audit evidence invalid: "${s}" is ${JSON.stringify(value)}` };
    }
    counts[s] = value;
  }
  return { ok: true, counts };
}

// Both sides' shape/type/range, plus the invariant that the full audit is a
// superset of the prod-only audit. Shared by evaluateAudit (for the
// pass/fail detail) and auditGate (to decide whether the underlying
// commands' exit status is worth surfacing).
function validateAuditEvidence(prod, full) {
  const prodResult = validateSeverityCounts(prod?.metadata?.vulnerabilities, 'prod');
  if (!prodResult.ok) return prodResult;
  const fullResult = validateSeverityCounts(full?.metadata?.vulnerabilities, 'full');
  if (!fullResult.ok) return fullResult;
  for (const s of SEVERITIES) {
    if (fullResult.counts[s] < prodResult.counts[s]) {
      return {
        ok: false,
        reason: `full count for "${s}" (${fullResult.counts[s]}) is less than prod count (${prodResult.counts[s]})`,
      };
    }
  }
  return { ok: true, prodCounts: prodResult.counts, fullCounts: fullResult.counts };
}

// Fails on high/critical production vulnerabilities, or on invalid evidence
// (missing report, missing/invalid counters, full narrower than prod) -
// invalid evidence never passes. Dev counts (full minus prod) are reported
// but never fail the run on their own. Takes already-validated evidence so
// callers that also need the raw valid/invalid flag (auditGate, for the
// exit-status detail) don't have to validate twice.
function auditGateFromEvidence(evidence) {
  if (!evidence.ok) return failed(evidence.reason);
  const { prodCounts, fullCounts } = evidence;
  const devCounts = Object.fromEntries(SEVERITIES.map((s) => [s, fullCounts[s] - prodCounts[s]]));
  const detail = `prod: ${formatCounts(prodCounts)}; dev: ${formatCounts(devCounts)}`;
  return prodCounts.critical + prodCounts.high > 0 ? failed(detail) : passed(detail);
}

/**
 * Audit gate. See `auditGateFromEvidence` for the pass/fail rules.
 */
export function evaluateAudit({ prod, full }) {
  return auditGateFromEvidence(validateAuditEvidence(prod, full));
}

/**
 * Peers gate. A plan only pre-flights pending majors, so blocked majors or a
 * failed registry lookup make it `skipped`, never `passed`. `--verify` fails
 * on unmet peers among the installed packages.
 */
export function evaluatePeers({ verify, rows, lookupFailures, unmet }) {
  if (unmet.length) return failed(unmet.join('; '));
  const lookup = lookupFailures.length
    ? `registry lookup failed for ${lookupFailures.join(', ')}`
    : null;
  const blocked = rows.filter((r) => r.blockedBy.length).length;
  if (verify) {
    // The installed-peer check ran; a failed lookup only affects pending majors.
    const pending = `${blocked} of ${rows.length} pending major(s) blocked`;
    return passed(['installed peers satisfied', pending, lookup].filter(Boolean).join('; '));
  }
  if (lookup) return skipped(lookup);
  return blocked
    ? skipped(`preflight only: ${blocked} of ${rows.length} major(s) blocked, see Pending updates`)
    : passed(`${rows.length} major(s) checked, none blocked`);
}

export function categorizeUpdates(outdated) {
  const categories = { safe: [], minor: [], major: [] };

  Object.entries(outdated).forEach(([pkg, info]) => {
    const current = parseSemver(info.current)?.tuple ?? [0, 0, 0];
    const latest = parseSemver(info.latest)?.tuple ?? [0, 0, 0];

    if (latest[0] > current[0]) {
      categories.major.push({ pkg, ...info, type: 'major' });
    } else if (latest[1] > current[1]) {
      categories.minor.push({ pkg, ...info, type: 'minor' });
    } else if (latest[2] > current[2]) {
      categories.safe.push({ pkg, ...info, type: 'patch' });
    }
  });

  return categories;
}

const formatUpdate = (u) => `- \`${u.pkg}\`: ${u.current} → ${u.latest}`;
const formatStatus = (gate) =>
  gate.status === 'skipped' ? `skipped (${gate.reason})` : gate.status;
const escapeCell = (text) =>
  String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\n/g, ' ');

function renderChanges(changes) {
  if (changes.kind === 'lockfile') {
    const lines = changes.entries.map(({ importer, name, from, to }) => {
      const where = importer === '.' ? '' : `\`${importer}\` › `;
      if (from === null) return `- ${where}\`${name}\`: added ${to}`;
      if (to === null) return `- ${where}\`${name}\`: removed (was ${from})`;
      return `- ${where}\`${name}\`: ${from} → ${to}`;
    });
    return `## Changes since base (lockfile)\n\n${lines.join('\n') || 'No direct dependency changed.'}`;
  }
  const list = (updates) => updates.map(formatUpdate).join('\n') || 'None';
  const sections = changes.planned
    ? [`### Patch updates (planned, not applied)\n\n${list(changes.planned)}`]
    : [`### Patch updates applied\n\n${list(changes.applied)}`];
  if (changes.failed?.length) {
    sections.push(
      `### Patch updates that failed to apply\n\n${changes.failed.map((u) => `- \`${u.pkg}\`: ${u.error}`).join('\n')}`,
    );
  }
  return `## Changes\n\n${sections.join('\n\n')}`;
}

function renderPending(categories, peerRows) {
  const minor = categories.minor.map(formatUpdate).join('\n') || 'None';
  const blockers = new Map(peerRows.map((row) => [row.pkg, row.blockedBy]));
  const major = categories.major.length
    ? `| Package | Current | Target | Blocked by |\n|---|---|---|---|\n${categories.major
        .map((u) => {
          const blockedBy = blockers.get(u.pkg);
          const cell =
            blockedBy === undefined ? 'not checked' : blockedBy.join('; ') || 'nothing found';
          return `| \`${u.pkg}\` | ${u.current} | ${u.latest} | ${escapeCell(cell)} |`;
        })
        .join('\n')}`
    : 'None';
  return `## Pending updates\n\n### Minor\n\n${minor}\n\n### Major\n\n${major}`;
}

function renderSecurity(auditDetails) {
  if (!auditDetails.length) return '';
  const lines = auditDetails.map((a) =>
    `- **${a.scope}** ${a.severity.toUpperCase()} \`${a.module}\` ${a.vulnerable}: ${a.title} (patched: ${a.patched ?? 'no fix published'}) ${a.url ?? ''}`.trim(),
  );
  return `## High/critical advisories\n\n${lines.join('\n')}`;
}

function renderOverrideFindings(findings) {
  if (!findings.length) return '';
  const rows = findings.map(
    (f) =>
      `| \`${escapeCell(f.selector)}\` | \`${escapeCell(f.value)}\` | ${f.suggestion ? `\`${escapeCell(f.suggestion)}\`` : 'set an upper bound by hand'} |`,
  );
  return `## Unbounded overrides\n\n| Override | Value | Suggested |\n|---|---|---|\n${rows.join('\n')}`;
}

function renderFailureOutput(gates) {
  const failed = gates.filter((g) => g.status === 'failed' && g.output);
  if (!failed.length) return '';
  return `## Failure output\n\n${failed
    .map((g) => `### ${g.name}\n\n\`\`\`\n${g.output}\n\`\`\``)
    .join('\n\n')}`;
}

const checkboxes = (items) => items.map((item) => `- [ ] ${item}`).join('\n');
const packageList = (packages) => packages.map((pkg) => `\`${pkg}\``).join(', ');

function groupSections(manifest, groups) {
  return groups.matched.map(({ group, packages }) => {
    const surfaces = group.surfaces?.length ? ` Surfaces: ${group.surfaces.join(', ')}.` : '';
    const fallback = group.surfaces?.length
      ? 'Smoke test the surfaces above'
      : 'Check what uses these packages';
    const items = checkboxes(group.qa?.length ? group.qa : [fallback]);
    return `### ${group.name}\n\nChanged: ${packageList(packages)}.${surfaces}\n\n${items}`;
  });
}

function renderChecklist(gates, manifest, groups) {
  const skipped = gates
    .filter((g) => g.status === 'skipped' && !g.notNeeded)
    .map((g) => `- [ ] \`${g.name}\` run manually or accepted as skipped: ${g.reason}`);
  const sections = [
    `## QA checklist

Copy into the PR description. Items stay open until the user confirms them.

- [ ] All gates above passed, or each failure is explained in the PR
${skipped.join('\n')}${skipped.length ? '\n' : ''}- [ ] Changelog impact reviewed: does any change need a CHANGELOG entry (user-visible behavior, supported runtime, security fix)?
- [ ] Runtime smoke test of the surfaces the changed packages touch (types and tests don't cover runtime-only breakage)
- [ ] External services (storage, mail, payment, ...) checked only against a test environment, never production`,
    ...groupSections(manifest, groups),
  ];
  const always = manifest?.always?.qa ?? [];
  if (always.length) {
    sections.push(`### Always\n\n${checkboxes(always)}`);
  }
  sections.push('### Sign-off\n\n- [ ] Sign-off: user confirmed the checks above');
  return sections.join('\n\n');
}

// Plan only: which groups the pending updates would touch, without checkboxes.
function renderAffectedGroups(manifest, groups) {
  if (!groups.matched.length) return '';
  const lines = groups.matched.map(({ group, packages }) => {
    const surfaces = group.surfaces ?? [];
    return `- **${group.name}**: ${packageList(packages)}${surfaces.length ? ` - ${surfaces.join(', ')}` : ''}`;
  });
  return `## Affected groups (pending updates)\n\n${lines.join('\n')}`;
}

function renderUnmatched(unmatched, plan) {
  if (!unmatched.length) return '';
  return `## ${plan ? 'Pending updates' : 'Changed packages'} without a group

No group in ${MANIFEST_FILE} matches these, so no group checks or QA items cover them. Add them to a group, or accept that only the general checks apply.

${unmatched.map((pkg) => `- \`${pkg}\``).join('\n')}`;
}

/**
 * The Markdown report. `plan` mode makes no success claims about the final
 * state; `result` mode (from `--verify`) adds the QA checklist.
 */
export function renderReport({
  mode,
  modeLabel,
  date,
  project,
  changes,
  gates,
  categories,
  peerRows,
  overrideFindings,
  auditDetails,
  manifest = null,
  groups = { matched: [], unmatched: [] },
}) {
  const plan = mode === 'plan';
  const sections = [
    `# Package Update ${plan ? 'Plan' : 'Result'}

**Date:** ${date}
**Project:** ${project}
**Mode:** ${modeLabel}`,
  ];
  if (plan) {
    sections.push(
      '> Nothing in this plan has been verified against the final state. Finish the manual updates, then run the script with `--verify` for the Result report.',
    );
  }
  sections.push(
    `## Gates\n\n| Gate | Status | Details |\n|---|---|---|\n${gates
      .map((g) => `| ${g.name} | ${formatStatus(g)} | ${escapeCell(g.detail)} |`)
      .join('\n')}`,
  );
  sections.push(renderChanges(changes));
  sections.push(renderPending(categories, peerRows));
  sections.push(renderSecurity(auditDetails));
  sections.push(renderOverrideFindings(overrideFindings));
  sections.push(renderFailureOutput(gates));
  if (plan) sections.push(renderAffectedGroups(manifest, groups));
  sections.push(renderUnmatched(groups.unmatched, plan));
  if (!plan) sections.push(renderChecklist(gates, manifest, groups));
  return `${sections.filter(Boolean).join('\n\n')}\n`;
}

export const exitCode = (gates) => (gates.some((g) => g.status === 'failed') ? 1 : 0);

// ---------------------------------------------------------------------------
// I/O: everything below talks to pnpm, npm, git and the filesystem.

function createTimestamp() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const monthName = now.toLocaleString('en', { month: 'long' }).toLowerCase();
  const day = String(now.getDate()).padStart(2, '0');
  const hour = String(now.getHours()).padStart(2, '0');
  const minute = String(now.getMinutes()).padStart(2, '0');
  const second = String(now.getSeconds()).padStart(2, '0');

  return {
    short: `${year}-${month}-${day}-${hour}${minute}`,
    formatted: `${year}-${month}-${day} ${hour}:${minute}:${second}`,
    year: String(year),
    monthFolder: `${month}-${monthName}`,
  };
}

const OUTPUT_TAIL_LINES = 40;

function shell(command) {
  const result = spawnSync(command, {
    shell: true,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  return {
    ok: result.status === 0,
    status: result.status,
    stdout: result.stdout || '',
    output: result.error ? `${output}\n${result.error.message}` : output,
  };
}

const tail = (text) => text.trim().split('\n').slice(-OUTPUT_TAIL_LINES).join('\n');

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

// pnpm prints warnings (e.g. unsupported engine) on stdout before the JSON,
// so parse from the first line that opens a JSON value.
export function parseJsonOutput(text) {
  const lines = String(text).split('\n');
  const start = lines.findIndex((line) => /^\s*[[{]/.test(line));
  if (start === -1) return null;
  try {
    return JSON.parse(lines.slice(start).join('\n'));
  } catch {
    return null;
  }
}

// `overrides:` block of pnpm-workspace.yaml, read line by line.
function readWorkspaceOverrides() {
  if (!existsSync('pnpm-workspace.yaml')) return {};
  const overrides = {};
  let inside = false;
  for (const line of readFileSync('pnpm-workspace.yaml', 'utf8').split('\n')) {
    if (/^\S/.test(line)) {
      inside = /^overrides:\s*$/.test(line);
      continue;
    }
    const entry = inside && /^\s+(['"]?)(.+?)\1:\s*(.+?)\s*$/.exec(line);
    if (entry) overrides[entry[2]] = unquote(entry[3]);
  }
  return overrides;
}

function installedVersion(name) {
  return readJson(join('node_modules', name, 'package.json'))?.version ?? null;
}

class PackageUpdater {
  constructor({ dryRun, verify, base, include }) {
    this.dryRun = dryRun;
    this.verify = verify;
    this.base = base;
    this.include = include;
    this.packageJson = readJson('package.json');
    if (!this.packageJson || typeof this.packageJson !== 'object' || Array.isArray(this.packageJson)) {
      throw new Error('package.json is missing or is not a JSON object');
    }
    this.timestamp = createTimestamp();
  }

  log(message) {
    console.log(`[update-packages] ${message}`);
  }

  directDependencies() {
    return {
      ...(this.packageJson.dependencies || {}),
      ...(this.packageJson.devDependencies || {}),
      ...(this.packageJson.optionalDependencies || {}),
    };
  }

  readManifest() {
    if (!existsSync(MANIFEST_FILE)) return null;
    const manifest = readJson(MANIFEST_FILE);
    if (!manifest) throw new Error(`${MANIFEST_FILE} is not valid JSON`);
    const errors = validateManifest(manifest);
    if (errors.length) {
      throw new Error(`${MANIFEST_FILE} is invalid:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
    }
    return manifest;
  }

  checkOutdated() {
    // Exit 1 can mean outdated packages OR a command failure. Accept it only
    // with a nonempty, valid dependency report; never turn unknown data into {}.
    const result = shell('pnpm outdated --format json');
    const data = parseJsonOutput(result.stdout);
    const valid = data && typeof data === 'object' && !Array.isArray(data) &&
      Object.values(data).every((row) =>
        row && typeof row === 'object' && parseSemver(row.current) && parseSemver(row.latest),
      );
    if (
      !valid || ![0, 1].includes(result.status) ||
      (result.status === 1 && Object.keys(data).length === 0)
    ) {
      throw new Error(
        `Package discovery failed (pnpm outdated exit ${result.status ?? 'unknown'}); ` +
        `no updates or verification commands were run.\n${tail(result.output) || 'Missing or invalid JSON dependency report'}`,
      );
    }
    return data;
  }

  applyPatches(safe) {
    const applied = [];
    const failed = [];
    for (const update of safe) {
      this.log(`Updating ${update.pkg} ${update.current} → ${update.latest}`);
      const result = shell(`pnpm update ${shellQuote(update.pkg)}`);
      if (result.ok) applied.push(update);
      else failed.push({ ...update, error: tail(result.output).split('\n').pop() });
    }
    return { applied, failed };
  }

  resolveBase() {
    const git = (args) => shell(`git ${args}`);
    let ref = this.base;
    if (!ref) {
      const originHead = git('symbolic-ref --quiet --short refs/remotes/origin/HEAD');
      ref = originHead.ok
        ? originHead.stdout.trim()
        : ['main', 'master'].find((b) => git(`rev-parse --verify --quiet ${b}`).ok);
    }
    if (!ref) throw new Error('No --base given and no origin/HEAD, main or master to compare with');
    const mergeBase = git(`merge-base HEAD ${shellQuote(ref)}`);
    if (!mergeBase.ok) throw new Error(`Cannot find a merge-base between HEAD and ${ref}`);
    return { ref, sha: mergeBase.stdout.trim() };
  }

  lockfileChanges(base) {
    const baseLock = shell(`git show ${base.sha}:pnpm-lock.yaml`);
    // A missing baseline is legitimate (the lockfile was only added since
    // base) and distinct from every other git-show failure (bad sha, I/O
    // error, ...), which must not be silently treated as "nothing changed".
    const baseMissing = baseLock.output.includes(`fatal: path 'pnpm-lock.yaml' does not exist in '${base.sha}'`);
    if (!baseLock.ok && !baseMissing) {
      throw new Error(`Cannot read pnpm-lock.yaml at ${base.sha}; verification cannot continue.\n${tail(baseLock.output)}`);
    }
    const baseText = baseMissing ? '' : baseLock.stdout;
    const headLock = existsSync('pnpm-lock.yaml') ? readFileSync('pnpm-lock.yaml', 'utf8') : '';
    assertSupportedLockfile(baseText, `Base lockfile at ${base.sha}`);
    assertSupportedLockfile(headLock, 'Current pnpm-lock.yaml');
    return diffLockfiles(baseText, headLock);
  }

  // Root importer only: installed direct deps and their declared peers.
  installedTree() {
    const installed = {};
    const dependents = [];
    for (const name of Object.keys(this.directDependencies())) {
      const manifest = readJson(join('node_modules', name, 'package.json'));
      if (!manifest) continue;
      installed[name] = manifest.version;
      if (manifest.peerDependencies) {
        dependents.push({ name, peerDependencies: manifest.peerDependencies });
      }
    }
    return { installed, dependents };
  }

  peerGate(majors) {
    const tree = this.installedTree();
    const lookupFailures = [];
    const rows = findPeerBlockers({
      majors: majors.map((u) => {
        const view = shell(
          `npm view ${shellQuote(`${u.pkg}@${u.latest}`)} peerDependencies --json`,
        );
        // A package without peers prints nothing and exits 0.
        if (!view.ok) lookupFailures.push(u.pkg);
        const peerDependencies = view.ok ? parseJsonOutput(view.stdout) || {} : null;
        return { pkg: u.pkg, latest: u.latest, peerDependencies };
      }),
      ...tree,
    });
    const unmet = this.verify ? checkInstalledPeers(tree) : [];
    const gate = evaluatePeers({ verify: this.verify, rows, lookupFailures, unmet });
    return { rows, gate: { name: 'peers', ...gate } };
  }

  commandGate({ name, run: command, requires, skip, notNeeded, neededBy }) {
    if (skip) return { name, ...skipped(skip), ...(notNeeded && { notNeeded }) };
    if (requires) {
      const by = neededBy ? ` (needed by ${neededBy.join(', ')})` : '';
      return { name, ...skipped(`requires ${requires}; run with --include ${name}${by}`) };
    }
    if (this.dryRun) return { name, ...skipped('dry run') };
    this.log(`Gate ${name}: ${command}`);
    const result = shell(command);
    return result.ok
      ? { name, ...passed(`\`${command}\``) }
      : { name, ...failed(`\`${command}\``, tail(result.output)) };
  }

  lintStagedConfig() {
    if (this.packageJson['lint-staged']) return { config: this.packageJson['lint-staged'] };
    for (const file of ['.lintstagedrc.json', '.lintstagedrc']) {
      if (existsSync(file)) {
        const config = readJson(file);
        return config ? { config } : { unsupported: `${file} is not JSON` };
      }
    }
    const other = readdirSync('.').find((f) => /^(\.lintstagedrc\.|lint-staged\.config\.)/.test(f));
    return other ? { unsupported: `unsupported config format ${other}` } : { missing: true };
  }

  preCommitGate() {
    const name = 'pre-commit';
    const { config, unsupported, missing } = this.lintStagedConfig();
    if (missing) return { name, ...skipped('no lint-staged config') };
    if (unsupported) return { name, ...skipped(unsupported) };
    if (this.dryRun) return { name, ...skipped('dry run') };

    const tracked = shell('git ls-files').stdout.split('\n').filter(Boolean);
    const plan = planPreCommitChecks(config, tracked);
    const failures = [];
    let ran = 0;
    for (const entry of plan) {
      for (const command of entry.commands) {
        this.log(`Gate ${name}: ${command}`);
        ran++;
        const result = shell(toInvocation(command));
        if (!result.ok) failures.push(`$ ${command}\n${tail(result.output)}`);
      }
    }
    const unmatched = plan.filter((e) => !e.file).map((e) => e.glob);
    const detail = `${ran} command(s) on one tracked file per glob${unmatched.length ? `; no tracked file for ${unmatched.join(', ')}` : ''}`;
    if (!ran) return { name, ...skipped('no tracked file matches any glob') };
    return failures.length
      ? { name, ...failed(detail, failures.join('\n\n')) }
      : { name, ...passed(detail) };
  }

  auditGate() {
    const prodResult = shell('pnpm audit --prod --json');
    const fullResult = shell('pnpm audit --json');
    const prod = parseJsonOutput(prodResult.stdout);
    const full = parseJsonOutput(fullResult.stdout);
    const prodIds = new Set(Object.keys(prod?.advisories || {}));
    const details = Object.entries(full?.advisories || {})
      .filter(([, a]) => a.severity === 'high' || a.severity === 'critical')
      .map(([id, a]) => ({
        scope: prodIds.has(id) ? 'prod' : 'dev',
        severity: a.severity,
        module: a.module_name,
        vulnerable: a.vulnerable_versions,
        patched: a.patched_versions,
        title: a.title,
        url: a.url,
      }));
    const evidence = validateAuditEvidence(prod, full);
    const audit = auditGateFromEvidence(evidence);
    // Exit status never decides validity (pnpm exits non-zero by design
    // when it finds vulnerabilities); it's surfaced only for diagnosing
    // invalid evidence, never as noise on a valid report.
    const gate = !evidence.ok
      ? {
          name: 'audit',
          status: audit.status,
          detail: `${audit.detail} (pnpm audit --prod exited ${prodResult.status ?? 'unknown'}, pnpm audit exited ${fullResult.status ?? 'unknown'})`,
        }
      : { name: 'audit', ...audit };
    return { gate, details };
  }

  overrideGate() {
    const version = shell('pnpm --version');
    const major = version.ok ? Number(/^(\d+)\./.exec(version.stdout.trim())?.[1]) : NaN;
    const { gate, findings } = evaluateOverrides({
      packageJson: this.packageJson.pnpm?.overrides || {},
      workspace: readWorkspaceOverrides(),
      pnpmMajor: Number.isNaN(major) ? null : major,
    });
    return { gate: { name: 'override-bounds', ...gate }, findings };
  }

  typesNodeGate() {
    const typesNode = installedVersion('@types/node') || this.directDependencies()['@types/node'];
    return {
      name: 'types-node',
      ...checkTypesNode({ typesNode, enginesNode: this.packageJson.engines?.node }),
    };
  }

  execute() {
    const manifest = this.readManifest();

    this.log('Checking outdated packages...');
    const outdated = this.checkOutdated();
    const categories = categorizeUpdates(outdated);

    let changes;
    let modeLabel;
    if (this.verify) {
      const base = this.resolveBase();
      modeLabel = `verify against ${base.ref} (${base.sha.slice(0, 7)})`;
      changes = { kind: 'lockfile', entries: this.lockfileChanges(base) };
    } else if (this.dryRun) {
      modeLabel = 'dry run';
      changes = { kind: 'patches', planned: categories.safe };
    } else {
      modeLabel = 'patch pass (manual minor/major work still to do)';
      changes = { kind: 'patches', ...this.applyPatches(categories.safe) };
    }

    // Result: what the lockfile says changed. Plan: what is pending.
    const changedPackages =
      changes.kind === 'lockfile'
        ? [...new Set(changes.entries.map((e) => e.name))]
        : [...categories.safe, ...categories.minor, ...categories.major].map((u) => u.pkg);
    const groups = matchGroups(manifest, changedPackages);
    if (groups.unmatched.length) {
      this.log(
        `Warning: no group covers ${this.verify ? 'changed' : 'pending'} ${groups.unmatched.join(', ')}`,
      );
    }
    const commands = resolveCommands({
      scripts: this.packageJson.scripts,
      manifest,
      hasTsconfig: existsSync('tsconfig.json'),
      matchedGroups: groups.matched.map((m) => m.group.name),
      include: this.include,
    });

    this.log('Running gates...');
    const peers = this.peerGate(categories.major);
    const commandGates = commands.map((c) => this.commandGate(c));
    // The hook runs before tests do, so report it in that order.
    commandGates.splice(
      commandGates.findIndex((g) => g.name === 'test'),
      0,
      this.preCommitGate(),
    );
    const audit = this.auditGate();
    const overrides = this.overrideGate();
    const gates = [peers.gate, ...commandGates, audit.gate, overrides.gate, this.typesNodeGate()];
    if (!this.verify && !this.dryRun) {
      const updates = changes.failed.length
        ? failed(
          `${changes.failed.length} patch update(s) failed`,
          changes.failed.map((change) => `${change.pkg}: ${change.error}`).join('\n'),
        )
        : passed(`${changes.applied.length} patch update(s) applied`);
      gates.unshift({ name: 'updates', ...updates });
    }

    const mode = this.verify ? 'result' : 'plan';
    const report = renderReport({
      mode,
      modeLabel,
      date: this.timestamp.formatted,
      project: this.packageJson.description || this.packageJson.name || 'Unknown Project',
      changes,
      gates,
      categories,
      peerRows: peers.rows,
      overrideFindings: overrides.findings,
      auditDetails: audit.details,
      manifest,
      groups,
    });

    const directory = join(
      'reports',
      this.timestamp.year,
      this.timestamp.monthFolder,
      'dependencies',
    );
    mkdirSync(directory, { recursive: true });
    const path = join(directory, `package-updates-${this.timestamp.short}-${mode}.md`);
    writeFileSync(path, report);

    for (const gate of gates) this.log(`${gate.name}: ${formatStatus(gate)}`);
    this.log(`Report: ${path}`);
    return exitCode(gates);
  }
}

const HELP = `
Package Update Script

Usage:
  node update-packages.mjs [options]

Modes:
  (none)         Apply safe patch updates, run all gates, write a Plan report
  --dry-run      Change nothing; run the read-only gates, write a Plan report
  --verify       After manual work: run all gates against the final state,
                 diff the lockfile against the base, write the Result report

Options:
  --base <ref>   Base for --verify (default: merge-base with origin/HEAD,
                 else main, else master)
  --include <command>
                 Run a manifest command that has "requires" (repeatable)
  --help         Show this help message

Commands come from update-packages.json ("commands") when present, otherwise
from package.json scripts. Group checks in update-packages.json run only when
a changed package matches the group. Exits non-zero if any gate fails.
`;

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help')) {
    console.log(HELP);
    return 0;
  }
  let base = null;
  const include = [];
  let dryRun = false;
  let verify = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--verify') verify = true;
    else if (arg === '--base' || arg === '--include') {
      const value = args[++i];
      if (!value || value.startsWith('--')) {
        console.error(`${arg} needs a value`);
        return 2;
      }
      if (arg === '--base') base = value;
      else include.push(value);
    } else {
      console.error(`Unknown option ${arg} (see --help)`);
      return 2;
    }
  }
  if (dryRun && verify) {
    console.error('--dry-run and --verify are mutually exclusive');
    return 2;
  }
  if (base && !verify) {
    console.error('--base only applies to --verify');
    return 2;
  }
  return new PackageUpdater({ dryRun, verify, base, include }).execute();
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error(`[update-packages] ${error.message}`);
    process.exitCode = 1;
  }
}
