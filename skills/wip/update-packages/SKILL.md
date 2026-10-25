---
name: update-packages
description: Safely update npm/pnpm packages in any pnpm project - fixes security vulnerabilities, increments version numbers explicitly, keeps overrides bounded, checks peer blockers before majors, and verifies the final state with gates (typecheck, lint, pre-commit, tests, build, audit) plus a QA checklist. Use when packages need updating, a security audit fails, or after running the bundled check script.
user-invocable: true
allowed-tools: Bash Read Edit Write
---

# Package Update Skill

Follow this workflow step-by-step when updating packages in a pnpm project.
It is project-agnostic: it assumes pnpm, git (for `--verify`) and npm (for the
registry lookup of peer ranges); TypeScript, lint-staged and test/build
scripts are optional.

## Step 0: Locate or run the check script

This skill bundles `scripts/update-packages.mjs` - a self-contained script
(no dependency on anything else in the target project). It has three modes:

| Mode | Changes | Report |
|---|---|---|
| `--dry-run` | writes a report; command gates are skipped, discovery and read-only gates run | **Plan** |
| (none) | applies safe patch updates, then runs every gate | **Plan** (manual work still to do) |
| `--verify [--base <ref>]` | does not apply dependency updates; writes a report and runs every gate against the final state, lists changed packages from the lockfile diff against the base (default: merge-base with `origin/HEAD`, else `main`/`master`) | **Result** with QA checklist |

- If the target project already wires it up (e.g. `packages:check`/
  `packages:update`/`packages:verify` scripts in `package.json` pointing at
  this script), use those.
- Otherwise, run the bundled script directly from the project root, with
  the project as the working directory:
  ```bash
  node <path-to-this-skill>/scripts/update-packages.mjs --dry-run
  node <path-to-this-skill>/scripts/update-packages.mjs
  node <path-to-this-skill>/scripts/update-packages.mjs --verify
  ```
  (`<path-to-this-skill>` is wherever this skill was installed, e.g.
  `.claude/skills/update-packages`.)

`--include <name>` (repeatable, any mode) runs a manifest command that has
`requires` - see below.

Discovery must return a valid dependency report before any update or verification
command runs. An unavailable command, malformed report, or unexpected exit status
stops the run with a nonzero exit; it does not mean no packages are outdated.
A failed patch update makes the whole run fail even if every later gate passes.
Successful patches are left in place for review; there is no automatic rollback.
Verification commands run as configured and may write caches, generated files, or
source changes. Review their side effects and the working-tree diff; `--verify`
promises no automatic dependency updates, not a read-only working tree.

After successful discovery, every mode runs all gates, records each as `passed` / `failed` /
`skipped (reason)`, and exits non-zero if any failed. A gate that could not
run is `skipped`, never `passed` - don't describe a skipped gate as verified.

| Gate | Fails when |
|---|---|
| `peers` | `--verify`: an installed direct dependency's peer range is unmet. Otherwise it is a preflight for pending majors: `passed` only when none is blocked, `skipped` when one is blocked or the registry lookup failed |
| `typecheck`, `lint`, `test`, `build` | the command exits non-zero |
| `pre-commit` | a lint-staged command fails, run read-only (`--fix`/`--write` removed, `prettier --check`) on one tracked file per glob. Never stages. A tool that writes without such a flag still writes - check `git status` afterwards |
| `audit` | high/critical vulnerabilities in **production** dependencies (dev counts are reported only) |
| `override-bounds` | an override has no upper bound (see Step 5), or - on pnpm 11+ - overrides still sit in `package.json`, where pnpm ignores them (see Step 1) |
| `types-node` | the `@types/node` major is above the lowest major allowed by `engines.node` |

Commands are auto-detected from `package.json` scripts (`lint:tsc`/
`typecheck`/`type-check`, `lint`, `test:unit`/`test`, `build`) and run as
they are. A project configures the rest in an optional
`update-packages.json` at its root (schema:
[`references/update-packages.schema.json`](references/update-packages.schema.json);
the script validates the same rules and stops on an invalid file). The
`$schema` path below assumes the default project install under
`.agents/skills/`; adjust it if the skill lives elsewhere:

```json
{
  "$schema": "./.agents/skills/update-packages/references/update-packages.schema.json",
  "commands": {
    "typecheck": "pnpm tsc -b",
    "lint": false,
    "build": { "run": "pnpm build", "requires": "a disposable database in DATABASE_URL" },
    "test:int": { "run": "pnpm test:int", "requires": "the local storage adapter" },
    "test:e2e": "pnpm test:e2e"
  },
  "groups": [
    {
      "name": "image pipeline",
      "match": ["sharp", "@img/*"],
      "surfaces": ["media upload", "generated image sizes"],
      "checks": ["test:int"],
      "qa": ["Upload a JPG and a PNG, check all generated sizes"]
    }
  ],
  "always": { "checks": ["test:e2e"], "qa": ["Log in to the admin panel"] }
}
```

- **`commands`**: a string replaces the detected command, `false` disables
  the gate, other keys add gates. A command with `requires` (an external
  prerequisite) never runs automatically: it is `skipped (requires ...)` and
  a QA item, unless the run names it with `--include <name>` - an explicit
  include runs it even when no group asked for it.
  If a detected `test` or `build` reaches an external service (database,
  storage, mail, payment) - common for integration tests and some framework
  builds - pin a safe command or add `requires` before the first run.
- **`groups`**: areas of the project. A group matches when a changed package
  (lockfile diff under `--verify`, pending updates in a Plan) matches one of
  its `match` names or globs. In a glob, `*` stops at `/`, so a scope needs
  its own segment: `@typescript-eslint/*`, or `@*/*` for every scoped
  package. `checks` names keys of `commands` only. A command named in some group's `checks` runs only when that
  group matched (it is reported as `skipped (not needed ...)` otherwise); a
  command no group names always runs. The Result report's QA checklist gets
  one section per matched group with its surfaces and `qa` items; a Plan
  lists the affected groups as a preview.
- **`always`**: `checks` and `qa` that apply to every run.
- Changed packages no group matches are listed as a warning, never a
  failure. Add them to a group, or accept that only the general checks apply.

Read the generated report in `reports/` and identify:
- Safe patch updates (applied, or planned in a dry run)
- Changed direct dependencies (`--verify`; transitive changes such as those
  an override causes are not listed - use `pnpm why` for those)
- Minor updates (apply individually)
- Major updates and what blocks them (see Step 3b)
- Security vulnerabilities (prod vs dev)
- Failing gates

## Step 1: Fix Override Location

Where overrides belong depends on the pnpm major. Check it first, along
with both files that can hold overrides:

```bash
pnpm --version
cat pnpm-workspace.yaml
grep -A20 '"pnpm"' package.json
```

**pnpm 11 and later:** pnpm no longer reads the `pnpm` field of
`package.json` at all - overrides there are silently ignored, and the
vulnerability they were meant to fix is back. Overrides belong in
`pnpm-workspace.yaml`:

```yaml
overrides:
  'lodash@<=4.17.23': '>=4.18.0 <5.0.0'
```

If `package.json` still has a `pnpm.overrides` block (or other `pnpm`
settings), move them to `pnpm-workspace.yaml` and delete the `pnpm` field.

**pnpm 10 and earlier:** keep overrides in `package.json`. `pnpm audit
--fix` sometimes writes them to `pnpm-workspace.yaml` instead; move them:

```json
"pnpm": {
  "overrides": {
    "lodash@<=4.17.23": ">=4.18.0 <5.0.0"
  }
}
```

and leave `pnpm-workspace.yaml` with only the fields that version reads
there (e.g. `packages`, `ignoredBuiltDependencies`).

Either way, keep each project's overrides in exactly one file - an entry in
both makes it unclear which one pnpm applied.

## Step 2: Update Direct Dependencies with Carets

For critical security packages, ensure they use `^` (caret) instead of exact versions:

```json
// Before (no auto-updates):
"next": "16.0.7"

// After (allows minor updates):
"next": "^16.2.4"
```

**Rules:**
- Use `^` for most packages (allows minor + patch updates)
- Use `~` for unstable packages with breaking changes (e.g. a library still on 0.x, or one with a history of minor-version breakage)
- Use exact version only for very critical locked dependencies

## Step 3: Update Dependency Groups Together

Some packages only work correctly if every package in a family is on the
same version (a CMS plugin family, a monorepo's own published packages, a
UI kit split into multiple npm packages). If the project has such a group,
identify all its members (search `package.json` for the shared scope/prefix)
and update them in a single `pnpm install` call to the same target version -
never one at a time, which can leave the group on mismatched versions
mid-way through.

```bash
pnpm install @scope/pkg-a@^X.X.X @scope/pkg-b@^X.X.X @scope/pkg-c@^X.X.X
```

See [reference.md](references/reference.md) for a worked example (Payload CMS).

## Step 3b: Check Peer Blockers Before Each Major

Before attempting a major update, read the "Blocked by" column of the
report's Major table. It lists peers the new version needs that the
installed tree doesn't satisfy, and installed packages whose peer range
excludes the new version (for example a linter major that its plugins don't
support yet, or a build-tool plugin that needs the next major of the build
tool itself). The column is recomputed on every run from the registry and
`node_modules`; nothing is cached.

- Blocked: either update the blocker in the same step, or defer the major
  and say why in the PR. Don't install it to "see what happens".
- `nothing found` only covers the root package's direct dependencies and
  ranges the matcher understands - still read the major's release notes.

## Step 4: Apply Minor Updates Explicitly

Update version numbers explicitly in package.json (not just in node_modules):

```bash
pnpm install package-name@specific-version
```

This ensures `package.json` reflects the actual installed version.

## Step 5: Handle Security Overrides

**Goal: Minimize overrides** - they are a workaround for slow third-party maintainers.

**Every override is bounded:** `>=X <nextMajor` (on 0.x: `<0.(minor+1).0`),
never a bare `>=X`. An unbounded override lets pnpm resolve the newest major
of the transitive package, which silently breaks the packages that depend on
the old one. The `override-bounds` gate fails on unbounded overrides and
suggests the bounded form.

**Strategy - remove overrides one at a time:**
1. Remove a single override and run `pnpm install`
2. Run `pnpm why <package>` and compare the resolved versions with what the
   override forced. If a version went *down* (an exact pin somewhere in the
   tree is now exposed), or a vulnerable version is back, restore the
   override
3. Run `pnpm audit`; keep the removal only if nothing regressed
4. Repeat for the next override, keeping the lockfile in place so each
   `pnpm install` changes only what that one removal affects - a clean
   reinstall re-resolves everything at once and hides which removal caused
   a downgrade

**Do NOT add overrides for:**
- Packages you can update directly (use caret instead)
- Dev-only dependencies with low severity vulnerabilities
- Packages where the parent will soon update

See [reference.md](references/reference.md) for real-world override examples.

## Step 6: Run pnpm audit --fix (if needed)

```bash
pnpm audit --fix
pnpm install
```

**After running**, check that the overrides landed in the file your pnpm
version reads (see Step 1), and add an upper bound to every override it wrote - `pnpm audit
--fix` writes bare `>=X` values (see Step 5).

## Step 7: Clear Stale Build/Type Caches

If TypeScript errors mention a framework's generated types (e.g. Next.js's
`.next/types/`), the cache is stale:

```bash
rm -rf .next   # or the project's equivalent build cache
pnpm lint:tsc  # or the project's typecheck command
```

## Step 8: Fix TypeScript Errors from Updates

Updates to UI/animation libraries sometimes need a type assertion after a
React or framework major bump. Diagnose from the actual error message - see
[reference.md](references/reference.md) for a worked example (Motion/Framer).

## Step 9: Verify the Final State

After all manual work (minors, majors, override cleanup), run:

```bash
node <path-to-this-skill>/scripts/update-packages.mjs --verify
```

The Result report is the only one that describes the final state; Plan
reports and commit messages don't replace it. Then:

1. Fix every `failed` gate, or explain it in the PR.
2. For every `skipped` gate, either run it by hand or say why skipping is
   acceptable.
3. Copy the report's QA checklist into the PR description. It covers
   changelog impact, a runtime smoke test of the surfaces the changed
   packages touch (types and tests miss runtime-only breakage), and skipped
   gates. The items stay open until the user confirms them - never tick
   them on the user's behalf.

**External services** (storage, mail, payment, ...) without an isolated test
environment are never tested automatically against production. Put them in
`update-packages.json` as a command with `requires`, or leave them as a QA
item for the user.

## Decision Guide: What NOT to update automatically

| Situation | Risk | Reason |
|---|---|---|
| A core language/tooling major bump (e.g. TypeScript 5→6) | 🔴 HIGH | Strict breaking changes across the whole codebase |
| A CSS/build-engine major bump (e.g. Tailwind 3→4) | 🔴 HIGH | New engine, complete config rewrite needed |
| A linter major bump (e.g. ESLint 9→10) | 🟡 MEDIUM | Config format changes |
| A test-tooling plugin major bump | 🟡 MEDIUM | Test the suite thoroughly before trusting it |

## Priority Order for Security

1. 🔴 **Critical/High Production** - Fix immediately
2. 🟡 **Moderate Production** - Fix within days
3. 🟢 **High Dev-only** - Fix in next update cycle
4. ⚪ **Low any** - Can wait

See [reference.md](references/reference.md) for detailed examples from past updates.
