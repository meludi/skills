import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  categorizeUpdates,
  checkOverrideBounds,
  checkTypesNode,
  checkInstalledPeers,
  diffLockfiles,
  evaluateAudit,
  evaluatePeers,
  evaluateOverrides,
  exitCode,
  findPeerBlockers,
  parseJsonOutput,
  planPreCommitChecks,
  renderReport,
  resolveCommands,
  toInvocation,
  satisfies,
} from '../../skills/wip/update-packages/scripts/update-packages.mjs';

test('categorizeUpdates sorts outdated packages into patch, minor and major', () => {
  const categories = categorizeUpdates({
    a: { current: '1.2.3', latest: '1.2.4' },
    b: { current: '1.2.3', latest: '1.3.0' },
    c: { current: '1.2.3', latest: '2.0.0' },
  });
  assert.deepEqual(
    categories.safe.map((u) => u.pkg),
    ['a'],
  );
  assert.deepEqual(
    categories.minor.map((u) => u.pkg),
    ['b'],
  );
  assert.deepEqual(
    categories.major.map((u) => u.pkg),
    ['c'],
  );
});

test('satisfies handles the range forms found in peerDependencies', () => {
  const cases = [
    ['5.4.2', '^5.0.0', true],
    ['6.0.0', '^5.0.0', false],
    ['0.2.5', '^0.2.3', true],
    ['0.3.0', '^0.2.3', false],
    ['1.2.9', '~1.2.3', true],
    ['1.3.0', '~1.2.3', false],
    ['9.1.0', '^8.0.0 || ^9.0.0', true],
    ['10.0.0', '^8.0.0 || ^9.0.0', false],
    ['5.9.3', '>=4.8.4 <6', true],
    ['6.0.0', '>=4.8.4 <6', false],
    ['7.0.0', '*', true],
    ['18.3.1', '18.x', true],
    ['19.0.0', '18.x', false],
    ['19.2.0', '>=18', true],
    ['2.1.0', '2.1.0', true],
    ['2.1.1', '2.1.0', false],
    ['3.5.0', '1 - 3', true],
    ['4.0.0', '1 - 3', false],
    ['19.0.0-rc.1', '^19.0.0', false],
  ];
  for (const [version, range, expected] of cases) {
    assert.equal(satisfies(version, range), expected, `${version} in ${range}`);
  }
});

test('satisfies returns null for ranges it cannot interpret', () => {
  assert.equal(satisfies('1.0.0', 'workspace:*'), null);
  assert.equal(satisfies('1.0.0', 'github:foo/bar'), null);
});

test('checkOverrideBounds flags overrides without an upper bound and suggests one', () => {
  const findings = checkOverrideBounds({
    'brace-expansion@>=1.0.0 <=1.1.11': '>=1.1.12',
    'tmp@<=0.2.3': '>=0.2.4',
    'glob@>=10.2.0 <10.5.0': '>=10.5.0 <11.0.0',
    lodash: '^4.18.0',
    'foo@1': '-',
    'react-dom': '$react',
    quux: 'npm:@myorg/quux@>=1.2.0',
    bar: '*',
  });
  assert.deepEqual(findings, [
    {
      selector: 'brace-expansion@>=1.0.0 <=1.1.11',
      value: '>=1.1.12',
      suggestion: '>=1.1.12 <2.0.0',
    },
    { selector: 'tmp@<=0.2.3', value: '>=0.2.4', suggestion: '>=0.2.4 <0.3.0' },
    {
      selector: 'quux',
      value: 'npm:@myorg/quux@>=1.2.0',
      suggestion: 'npm:@myorg/quux@>=1.2.0 <2.0.0',
    },
    { selector: 'bar', value: '*', suggestion: null },
  ]);
});

test('checkTypesNode fails when @types/node is a major ahead of the lowest supported Node', () => {
  assert.deepEqual(checkTypesNode({ typesNode: '26.6.5', enginesNode: '24.x' }), {
    status: 'failed',
    detail: '@types/node 26.6.5 (major 26) is ahead of engines.node "24.x" (lowest major 24)',
  });
  assert.deepEqual(checkTypesNode({ typesNode: '^20.19.1', enginesNode: '>=20 <25' }), {
    status: 'passed',
    detail: '@types/node ^20.19.1 (major 20) matches engines.node ">=20 <25" (lowest major 20)',
  });
  assert.deepEqual(
    checkTypesNode({ typesNode: '22.1.0', enginesNode: '^22 || ^24' }).status,
    'passed',
  );
});

test('checkTypesNode skips when either side is missing', () => {
  assert.deepEqual(checkTypesNode({ typesNode: null, enginesNode: '24.x' }), {
    status: 'skipped',
    reason: 'no @types/node dependency',
  });
  assert.deepEqual(checkTypesNode({ typesNode: '24.0.0', enginesNode: null }), {
    status: 'skipped',
    reason: 'no engines.node in package.json',
  });
});

const BASE_LOCK = `lockfileVersion: '9.0'

settings:
  autoInstallPeers: true

importers:

  .:
    dependencies:
      next:
        specifier: ^16.2.3
        version: 16.2.3(react@19.2.1)
      left-pad:
        specifier: ^1.3.0
        version: 1.3.0
    devDependencies:
      '@types/node':
        specifier: ^24.0.0
        version: 24.0.3

  packages/ui:
    dependencies:
      react:
        specifier: ^19.2.1
        version: 19.2.1

packages:

  next@16.2.3:
    resolution: {integrity: sha512-x}
`;

const HEAD_LOCK = BASE_LOCK.replace(
  'specifier: ^16.2.3\n        version: 16.2.3(react@19.2.1)',
  'specifier: ^16.2.4\n        version: 16.2.4(react@19.2.1)',
)
  .replace(
    `      left-pad:
        specifier: ^1.3.0
        version: 1.3.0
`,
    '',
  )
  .replace(
    `  packages/ui:
    dependencies:
`,
    `  packages/ui:
    dependencies:
      clsx:
        specifier: ^2.1.1
        version: 2.1.1
`,
  );

test('diffLockfiles lists changed, added and removed direct dependencies per importer', () => {
  assert.deepEqual(diffLockfiles(BASE_LOCK, HEAD_LOCK), [
    { importer: '.', name: 'left-pad', from: '1.3.0', to: null },
    { importer: '.', name: 'next', from: '16.2.3', to: '16.2.4' },
    { importer: 'packages/ui', name: 'clsx', from: null, to: '2.1.1' },
  ]);
});

test('diffLockfiles treats a missing base lockfile as everything added', () => {
  assert.equal(diffLockfiles('', BASE_LOCK).length, 4);
});

test('planPreCommitChecks picks one tracked file per glob and makes commands read-only', () => {
  const plan = planPreCommitChecks(
    {
      '*.{ts,tsx}': ['eslint --fix', 'prettier --write'],
      'src/**/*.css': 'stylelint --fix',
      '*.md': ['prettier -w', 'git add'],
      '*.py': 'ruff check --fix',
    },
    ['README.md', 'src/app/page.tsx', 'src/lib/util.ts', 'src/styles/main.css', 'main.css'],
  );
  assert.deepEqual(plan, [
    {
      glob: '*.{ts,tsx}',
      file: 'src/app/page.tsx',
      commands: ['eslint src/app/page.tsx', 'prettier --check src/app/page.tsx'],
    },
    {
      glob: 'src/**/*.css',
      file: 'src/styles/main.css',
      commands: ['stylelint src/styles/main.css'],
    },
    { glob: '*.md', file: 'README.md', commands: ['prettier --check README.md'] },
    { glob: '*.py', file: null, commands: [] },
  ]);
});

test('planPreCommitChecks quotes file paths with spaces', () => {
  const [entry] = planPreCommitChecks({ '*.ts': 'eslint' }, ['src/my file.ts']);
  assert.deepEqual(entry.commands, ["eslint 'src/my file.ts'"]);
});

test('resolveCommands auto-detects from package.json scripts', () => {
  assert.deepEqual(
    resolveCommands({
      scripts: {
        'lint:tsc': 'tsc --noEmit',
        lint: 'eslint .',
        'test:unit': 'vitest run',
        build: 'next build',
      },
      manifest: null,
      hasTsconfig: true,
    }),
    [
      { name: 'typecheck', run: 'pnpm lint:tsc' },
      { name: 'lint', run: 'pnpm lint' },
      { name: 'test', run: 'pnpm test:unit' },
      { name: 'build', run: 'pnpm build' },
    ],
  );
});

test('resolveCommands skips what it cannot find and ignores the npm placeholder test script', () => {
  assert.deepEqual(
    resolveCommands({
      scripts: { test: 'echo "Error: no test specified" && exit 1' },
      manifest: null,
      hasTsconfig: true,
    }),
    [
      { name: 'typecheck', run: 'pnpm exec tsc --noEmit' },
      { name: 'lint', skip: 'no lint script' },
      { name: 'test', skip: 'no test script' },
      { name: 'build', skip: 'no build script' },
    ],
  );
  assert.deepEqual(resolveCommands({ scripts: {}, manifest: null, hasTsconfig: false })[0], {
    name: 'typecheck',
    skip: 'no typecheck script or tsconfig.json',
  });
});

test('resolveCommands lets the manifest override, disable and add commands', () => {
  assert.deepEqual(
    resolveCommands({
      scripts: { lint: 'eslint .', build: 'next build' },
      manifest: {
        commands: {
          typecheck: 'pnpm tsc -b',
          lint: false,
          build: { run: 'pnpm build', requires: 'DATABASE_URL of a disposable database' },
          'test:int': 'pnpm vitest run --project int',
        },
      },
      hasTsconfig: false,
    }),
    [
      { name: 'typecheck', run: 'pnpm tsc -b' },
      { name: 'lint', skip: 'disabled in update-packages.json' },
      { name: 'test', skip: 'no test script' },
      { name: 'build', run: 'pnpm build', requires: 'DATABASE_URL of a disposable database' },
      { name: 'test:int', run: 'pnpm vitest run --project int' },
    ],
  );
});

test('resolveCommands rejects malformed manifest entries', () => {
  assert.throws(
    () => resolveCommands({ scripts: {}, manifest: { commands: { build: { cmd: 'x' } } } }),
    /update-packages.json: commands.build/,
  );
});

const INSTALLED = {
  eslint: '9.39.1',
  react: '19.2.1',
  vite: '7.1.0',
  '@vitejs/plugin-react': '5.0.4',
};
const DEPENDENTS = [
  { name: 'eslint-plugin-react-hooks', peerDependencies: { eslint: '^8.0.0 || ^9.0.0' } },
  {
    name: '@vitejs/plugin-react',
    peerDependencies: { vite: '^4.2.0 || ^5.0.0 || ^6.0.0 || ^7.0.0' },
  },
  { name: 'some-plugin', peerDependencies: { react: 'workspace:*' } },
];

test('findPeerBlockers reports what blocks each major before trying it', () => {
  const rows = findPeerBlockers({
    majors: [
      { pkg: 'eslint', latest: '10.0.0', peerDependencies: {} },
      { pkg: '@vitejs/plugin-react', latest: '6.0.0', peerDependencies: { vite: '^8.0.0' } },
      { pkg: 'react', latest: '20.0.0', peerDependencies: {} },
    ],
    installed: INSTALLED,
    dependents: DEPENDENTS,
  });
  assert.deepEqual(rows, [
    {
      pkg: 'eslint',
      target: '10.0.0',
      blockedBy: ['eslint-plugin-react-hooks needs eslint ^8.0.0 || ^9.0.0'],
    },
    {
      pkg: '@vitejs/plugin-react',
      target: '6.0.0',
      blockedBy: ['needs vite ^8.0.0 (installed 7.1.0)'],
    },
    { pkg: 'react', target: '20.0.0', blockedBy: [] },
  ]);
});

test('checkInstalledPeers lists unmet peer ranges among installed packages', () => {
  assert.deepEqual(
    checkInstalledPeers({ installed: { ...INSTALLED, eslint: '10.0.0' }, dependents: DEPENDENTS }),
    ['eslint-plugin-react-hooks needs eslint ^8.0.0 || ^9.0.0 (installed 10.0.0)'],
  );
  assert.deepEqual(checkInstalledPeers({ installed: INSTALLED, dependents: DEPENDENTS }), []);
});

const counts = (critical, high, moderate, low) => ({
  metadata: { vulnerabilities: { info: 0, low, moderate, high, critical } },
});

test('evaluateAudit fails only on high/critical production vulnerabilities', () => {
  assert.deepEqual(evaluateAudit({ prod: counts(0, 1, 0, 0), full: counts(0, 3, 2, 1) }), {
    status: 'failed',
    detail:
      'prod: 0 critical, 1 high, 0 moderate, 0 low; dev: 0 critical, 2 high, 2 moderate, 1 low',
  });
  assert.deepEqual(evaluateAudit({ prod: counts(0, 0, 4, 0), full: counts(1, 2, 4, 0) }), {
    status: 'passed',
    detail:
      'prod: 0 critical, 0 high, 4 moderate, 0 low; dev: 1 critical, 2 high, 0 moderate, 0 low',
  });
});

test('evaluateAudit skips instead of passing when the audit could not run', () => {
  assert.deepEqual(evaluateAudit({ prod: null, full: counts(0, 0, 0, 0) }), {
    status: 'skipped',
    reason: 'pnpm audit returned no usable result',
  });
});

const REPORT_BASE = {
  date: '10/25/2026, 10:00:00 AM',
  project: 'demo',
  categories: { safe: [], minor: [], major: [] },
  peerRows: [],
  overrideFindings: [],
  auditDetails: [],
};

test('a dry-run report is a Plan and claims no success', () => {
  const report = renderReport({
    ...REPORT_BASE,
    mode: 'plan',
    modeLabel: 'dry run',
    changes: {
      kind: 'patches',
      planned: [{ pkg: 'a', current: '1.0.0', latest: '1.0.1' }],
      applied: [],
      failed: [],
    },
    gates: [
      { name: 'typecheck', status: 'skipped', reason: 'dry run' },
      { name: 'audit', status: 'passed', detail: 'prod: 0 critical' },
    ],
  });
  assert.match(report, /^# Package Update Plan/);
  assert.match(report, /Nothing in this plan has been verified/);
  assert.match(report, /`a`: 1\.0\.0 → 1\.0\.1/);
  assert.match(report, /\| typecheck \| skipped \(dry run\) \|/);
  assert.doesNotMatch(report, /Successfully|Risk Level|QA checklist/);
});

test('a verify report is a Result with gates, lockfile changes and an open QA checklist', () => {
  const report = renderReport({
    ...REPORT_BASE,
    mode: 'result',
    modeLabel: 'verify against main (abc1234)',
    changes: {
      kind: 'lockfile',
      entries: [{ importer: '.', name: 'next', from: '16.2.3', to: '16.2.4' }],
    },
    gates: [
      { name: 'typecheck', status: 'passed', detail: 'pnpm lint:tsc' },
      {
        name: 'build',
        status: 'skipped',
        reason: 'requires DATABASE_URL of a disposable database',
      },
      { name: 'test', status: 'failed', detail: 'pnpm test' },
    ],
  });
  assert.match(report, /^# Package Update Result/);
  assert.match(report, /\| test \| failed \|/);
  assert.match(report, /`next`: 16\.2\.3 → 16\.2\.4/);
  assert.match(report, /- \[ \] Changelog impact reviewed/);
  assert.match(
    report,
    /- \[ \] `build` run manually or accepted as skipped: requires DATABASE_URL of a disposable database/,
  );
  assert.match(report, /- \[ \] Sign-off/);
  assert.doesNotMatch(report, /Risk Level/);
});

test('exitCode is non-zero when any gate failed', () => {
  assert.equal(exitCode([{ status: 'passed' }, { status: 'skipped' }]), 0);
  assert.equal(exitCode([{ status: 'passed' }, { status: 'failed' }]), 1);
});

test('parseJsonOutput tolerates pnpm warnings printed before the JSON', () => {
  const stdout =
    ' WARN  Unsupported engine: wanted: {"node":"20.x"} (current: {"node":"v24.16.0"})\n{\n  "debug": { "current": "4.3.1" }\n}\n';
  assert.deepEqual(parseJsonOutput(stdout), { debug: { current: '4.3.1' } });
  assert.equal(parseJsonOutput('not json'), null);
  assert.equal(parseJsonOutput(''), null);
});

test('checkTypesNode skips engines ranges without a lower bound instead of failing', () => {
  assert.deepEqual(checkTypesNode({ typesNode: '24.0.0', enginesNode: '<25' }), {
    status: 'skipped',
    reason: 'engines.node "<25" has no lower bound',
  });
  assert.equal(checkTypesNode({ typesNode: '24.0.0', enginesNode: '*' }).status, 'skipped');
});

const ROW_OK = { pkg: 'react', target: '20.0.0', blockedBy: [] };
const ROW_BLOCKED = { pkg: 'eslint', target: '10.0.0', blockedBy: ['x needs eslint ^9.0.0'] };

test('evaluatePeers never passes when a registry lookup failed', () => {
  assert.deepEqual(
    evaluatePeers({ verify: false, rows: [ROW_OK], lookupFailures: ['react'], unmet: [] }),
    { status: 'skipped', reason: 'registry lookup failed for react' },
  );
});

test('evaluatePeers reports blocked majors in a plan as preflight only', () => {
  assert.deepEqual(
    evaluatePeers({ verify: false, rows: [ROW_OK, ROW_BLOCKED], lookupFailures: [], unmet: [] }),
    { status: 'skipped', reason: 'preflight only: 1 of 2 major(s) blocked, see Pending updates' },
  );
  assert.deepEqual(
    evaluatePeers({ verify: false, rows: [ROW_OK], lookupFailures: [], unmet: [] }),
    {
      status: 'passed',
      detail: '1 major(s) checked, none blocked',
    },
  );
});

test('evaluatePeers fails a verify run on unmet installed peers, even if lookups failed', () => {
  assert.deepEqual(
    evaluatePeers({ verify: true, rows: [], lookupFailures: ['react'], unmet: ['a needs b ^1'] }),
    { status: 'failed', detail: 'a needs b ^1' },
  );
  assert.deepEqual(
    evaluatePeers({ verify: true, rows: [ROW_BLOCKED], lookupFailures: [], unmet: [] }),
    { status: 'passed', detail: 'installed peers satisfied; 1 of 1 pending major(s) blocked' },
  );
  assert.deepEqual(
    evaluatePeers({ verify: true, rows: [], lookupFailures: ['react'], unmet: [] }),
    {
      status: 'passed',
      detail:
        'installed peers satisfied; 0 of 0 pending major(s) blocked; registry lookup failed for react',
    },
  );
});

test('toInvocation runs binaries through pnpm exec but leaves package-manager commands alone', () => {
  assert.equal(toInvocation('eslint src/a.ts'), 'pnpm exec eslint src/a.ts');
  assert.equal(toInvocation('pnpm lint src/a.ts'), 'pnpm lint src/a.ts');
  assert.equal(
    toInvocation('npx sort-package-json --check package.json'),
    'npx sort-package-json --check package.json',
  );
  assert.equal(toInvocation('node scripts/check.mjs a.ts'), 'node scripts/check.mjs a.ts');
});

const BOUNDED = { 'lodash@<=4.17.23': '>=4.18.0 <5.0.0' };

test('evaluateOverrides fails on pnpm 11+ when overrides sit in package.json, where they are ignored', () => {
  assert.deepEqual(evaluateOverrides({ packageJson: BOUNDED, workspace: {}, pnpmMajor: 11 }).gate, {
    status: 'failed',
    detail:
      '1 override(s) in package.json are ignored by pnpm 11+, move them to pnpm-workspace.yaml; 1 override(s) bounded',
  });
  assert.deepEqual(evaluateOverrides({ packageJson: BOUNDED, workspace: {}, pnpmMajor: 10 }).gate, {
    status: 'passed',
    detail: '1 override(s) bounded',
  });
  assert.deepEqual(evaluateOverrides({ packageJson: {}, workspace: BOUNDED, pnpmMajor: 11 }).gate, {
    status: 'passed',
    detail: '1 override(s) bounded',
  });
});

test('evaluateOverrides fails on unbounded overrides and skips without any', () => {
  const result = evaluateOverrides({
    packageJson: {},
    workspace: { 'tmp@<=0.2.3': '>=0.2.4' },
    pnpmMajor: 11,
  });
  assert.deepEqual(result.gate, { status: 'failed', detail: '1 of 1 unbounded' });
  assert.equal(result.findings.length, 1);
  assert.deepEqual(evaluateOverrides({ packageJson: {}, workspace: {}, pnpmMajor: 11 }).gate, {
    status: 'skipped',
    reason: 'no overrides',
  });
});

test('evaluateOverrides checks both files when the pnpm version is unknown', () => {
  assert.deepEqual(
    evaluateOverrides({ packageJson: BOUNDED, workspace: {}, pnpmMajor: null }).gate,
    {
      status: 'passed',
      detail: '1 override(s) bounded; pnpm version unknown, override location not checked',
    },
  );
});
