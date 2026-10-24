---
name: update-packages
description: Safely update npm/pnpm packages in any pnpm project - fixes security vulnerabilities, increments version numbers explicitly, cleans up overrides, validates TypeScript. Use when packages need updating, a security audit fails, or after running the bundled check script.
user-invocable: true
allowed-tools: Bash Read Edit Write
---

# Package Update Skill

Follow this workflow step-by-step when updating packages in a pnpm project.
It is project-agnostic: it only assumes pnpm and (optionally) TypeScript.

## Step 0: Locate or run the check script

This skill bundles `scripts/update-packages.mjs` - a self-contained script
(no dependency on anything else in the target project) that queries
`pnpm outdated`/`pnpm audit`, auto-applies safe patch updates, validates
with a typecheck command, and writes a Markdown report to `reports/`.

- If the target project already wires it up (e.g. a `packages:check`/
  `packages:update` script in `package.json` pointing at a copy of this
  script), use that: `pnpm packages:check` (dry run) / `pnpm packages:update`.
- Otherwise, run the bundled script directly from the project root, with
  the project as the working directory:
  ```bash
  node <path-to-this-skill>/scripts/update-packages.mjs --dry-run
  node <path-to-this-skill>/scripts/update-packages.mjs
  ```
  (`<path-to-this-skill>` is wherever this skill was installed, e.g.
  `.claude/skills/update-packages`.)

Read the generated report in `reports/` and identify:
- Safe patch updates (auto-applied)
- Minor updates (apply individually)
- Major updates (review carefully)
- Security vulnerabilities (categorize prod vs dev)

## Step 1: Fix Override Location

**IMPORTANT**: `pnpm audit --fix` sometimes writes overrides to `pnpm-workspace.yaml` instead of `package.json`. Always check:

```bash
cat pnpm-workspace.yaml
```

If overrides are in `pnpm-workspace.yaml`, move them to `package.json`:
```json
"pnpm": {
  "overrides": {
    "lodash@<=4.17.23": ">=4.18.0"
  }
}
```

And clean `pnpm-workspace.yaml` to only contain valid fields like `ignoredBuiltDependencies`.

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

## Step 4: Apply Minor Updates Explicitly

Update version numbers explicitly in package.json (not just in node_modules):

```bash
pnpm install package-name@specific-version
```

This ensures `package.json` reflects the actual installed version.

## Step 5: Handle Security Overrides

**Goal: Minimize overrides** - they are a workaround for slow third-party maintainers.

**Strategy:**
1. Remove ALL old overrides
2. Run clean install: `rm -rf node_modules pnpm-lock.yaml && pnpm install`
3. Run `pnpm audit`
4. Only add back overrides for remaining transitive dependency issues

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

**After running**, always check if overrides landed in the wrong file (see Step 1).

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

## Step 9: Validate

Use whatever typecheck/lint and audit commands the project defines, e.g.:

```bash
pnpm lint:tsc    # or: pnpm typecheck / pnpm exec tsc --noEmit
pnpm audit       # Should show 0 or only low-severity dev vulnerabilities
```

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
