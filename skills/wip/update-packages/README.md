# update-packages

Triggers on package updates, failing security audits, or after running the
bundled check script. See [`SKILL.md`](./SKILL.md) for the full instructions.

## Why this exists

Updating pnpm packages safely needs two different kinds of work: mechanical
checks (what's outdated, what's vulnerable, apply safe patches) and judgment
calls (where did `pnpm audit --fix` put that override, does this family of
packages need to move together, is this TypeScript error from the update or
something else). Mixing both into one ad-hoc pass each time is slow and
inconsistent. This skill splits them: a bundled script does the mechanical
part, the skill instructions carry the agent through the judgment part.

A typecheck alone is not verification. Real update cycles shipped breakage
that only showed up in the build, the pre-commit hook, at runtime, or after
an unbounded override jumped a major - while the report said "passed". So
the script now runs every gate it can find, says plainly which ones it
could not run, and leaves the final sign-off to a human checklist.

## What it does

| Piece | Role |
|---|---|
| `scripts/update-packages.mjs` | Self-contained script - runs `pnpm outdated`/`pnpm audit`, categorizes updates (patch/minor/major), auto-applies safe patches, and runs every verification gate (peer blockers, typecheck, lint, pre-commit checks with known write options removed, tests, build, prod/dev audit, override bounds, `@types/node` vs `engines.node`). Writes a **Plan** report (`--dry-run` or patch pass) or, with `--verify` after the manual work, a **Result** report with the lockfile diff and a QA checklist. Skipped gates are reported as skipped, never as passed; exits non-zero if discovery, a patch update, or any gate fails. Discovery failures stop before mutation; successful patches are retained for review if a later update fails. Verification writes a report and may run commands that write files; it does not automatically update dependencies. No dependency on anything else in this skill or the target project. |
| `SKILL.md` | Step-by-step workflow for everything the script doesn't do: fixing misplaced `pnpm-workspace.yaml` overrides, caret/tilde/exact version choices, updating dependency groups together, resolving peer blockers before majors, removing overrides one at a time, fixing TypeScript errors the updates introduced, and the PR sign-off. |
| `references/reference.md` | Worked examples (illustrative, not instructions) from past update cycles. |
| `references/update-packages.schema.json` | JSON schema for a project's optional `update-packages.json` (commands, groups, always). |

## Install

Not tied to any one project - install globally, or per-project if you want
the bundled script version-pinned alongside a specific codebase.

```bash
npx skills@1.7.0 add -g meludi/skills --skill update-packages -y
```

## Update

```bash
npx skills@1.7.0 update -g -y update-packages
```

## Prerequisites

pnpm, git (for `--verify`) and npm (for the peer pre-flight registry
lookup). Everything else is optional: the script detects typecheck, lint,
test and build commands from `package.json` scripts and lint-staged from its
JSON config, and reports a gate as `skipped (reason)` when the project has
no such command. An optional `update-packages.json` at the project root
(JSON schema in `references/update-packages.schema.json`) pins commands,
disables gates, marks commands that need external prerequisites so they
only run with `--include`, and groups packages into project areas whose
checks run and whose QA items land in the checklist only when one of their
packages changed (see `SKILL.md` Step 0).

## Wiring the script into a project (optional)

If you want `pnpm packages:check`/`pnpm packages:update` to work directly
(without naming the skill's install path), add to the project's
`package.json`:

```json
"scripts": {
  "packages:check": "node <path-to-skill>/scripts/update-packages.mjs --dry-run",
  "packages:update": "node <path-to-skill>/scripts/update-packages.mjs",
  "packages:verify": "node <path-to-skill>/scripts/update-packages.mjs --verify"
}
```

Not required - `SKILL.md` Step 0 covers running the script directly when a
project hasn't wired this up.
