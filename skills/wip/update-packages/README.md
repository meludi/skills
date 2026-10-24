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

## What it does

| Piece | Role |
|---|---|
| `scripts/update-packages.mjs` | Self-contained script - runs `pnpm outdated`/`pnpm audit`, categorizes updates (patch/minor/major/security), auto-applies safe patches, validates with a typecheck command, writes a Markdown report to `reports/`. Works standalone in any pnpm project; no dependency on anything else in this skill or the target project. |
| `SKILL.md` | Step-by-step workflow for everything the script doesn't do: fixing misplaced `pnpm-workspace.yaml` overrides, caret/tilde/exact version choices, updating dependency groups together, minimizing overrides, fixing TypeScript errors the updates introduced. |
| `references/reference.md` | Worked examples (illustrative, not instructions) from past update cycles. |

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

pnpm. TypeScript validation and the dependency-group step are optional - the
script detects a project's typecheck script (`lint:tsc` or `typecheck`) and
falls back to `pnpm exec tsc --noEmit`, or skips validation entirely if the
project has none.

## Wiring the script into a project (optional)

If you want `pnpm packages:check`/`pnpm packages:update` to work directly
(without naming the skill's install path), add to the project's
`package.json`:

```json
"scripts": {
  "packages:check": "node <path-to-skill>/scripts/update-packages.mjs --dry-run",
  "packages:update": "node <path-to-skill>/scripts/update-packages.mjs"
}
```

Not required - `SKILL.md` Step 0 covers running the script directly when a
project hasn't wired this up.
