# Package Update Reference

Worked examples from real update cycles, kept here (not in `SKILL.md`) since
they're illustrative, not instructions - the skill itself stays
project-agnostic.

## Example: Direct dependency bumps + override cleanup (Next.js frontend)

**Before:**
```json
"next": "16.0.7",
"motion": "^12.23.25",
"pnpm": {
  "overrides": {
    "brace-expansion@>=1.0.0 <=1.1.11": ">=1.1.12",
    "glob@>=10.2.0 <10.5.0": ">=10.5.0",
    "tar-fs@>=3.0.0 <3.1.1": ">=3.1.1",
    "tmp@<=0.2.3": ">=0.2.4",
    "jws@<3.2.3": ">=3.2.3"
  }
}
```

**After:**
```json
"next": "^16.2.4",
"motion": "^12.38.0",
"pnpm": {
  "overrides": {
    "lodash@<=4.17.23": ">=4.18.0",
    "dompurify@<3.4.0": ">=3.4.0",
    "postcss@<8.5.10": ">=8.5.10",
    "tmp@<=0.2.3": ">=0.2.4",
    "brace-expansion@>=2.0.0 <2.0.3": ">=2.0.3",
    "uuid@<14.0.0": ">=14.0.0"
  }
}
```

**Result:** 65 → 0 vulnerabilities.

---

## Example: Updating a dependency group together (CMS plugin family)

**Critical vulnerability fixed:**
- A CMS core package had a **Pre-Authentication Account Takeover** (CRITICAL)
- SQL Injection, SSRF, Stored XSS in its Admin Panel
- Fix: update ALL of the CMS's own packages to the same patched version
  simultaneously - updating only the core package while leaving its plugins
  behind caused a version mismatch at runtime.

**Before:**
```json
"@cms/db-adapter": "3.66.0",
"@cms/next-integration": "3.66.0",
"cms-core": "3.66.0",
"next": "^16.0.7",
"react": "19.2.1"
```

**After:**
```json
"@cms/db-adapter": "^3.84.1",
"@cms/next-integration": "^3.84.1",
"cms-core": "^3.84.1",
"next": "^16.2.4",
"react": "^19.2.1"
```

**Result:** 59 → 0 vulnerabilities (2 moderate remained in transitive deps,
outside the project's control).

This is the general shape referenced in the skill's Step 3 - applies to any
family of packages published together (e.g. Payload CMS's own packages, a
design system split across multiple npm packages).

---

## Common pnpm audit --fix Bug

`pnpm audit --fix` can incorrectly write overrides to `pnpm-workspace.yaml`:

```yaml
# WRONG - pnpm-workspace.yaml should NOT have this:
overrides:
  lodash@<=4.17.23: '>=4.18.0'
  dompurify@<3.4.0: '>=3.4.0'
```

**Always move to `package.json` after running `pnpm audit --fix`** (see the
skill's Step 1).

---

## Example: Animation library TypeScript errors after a React/Next.js bump

After a React or Next.js update, `MotionValue`-typed props can start
failing to type-check:

```
Type '{ [x: string]: MotionValue<any>; }' is not assignable to type 'MotionValueHelper<...>'
```

**Fix:** add an explicit `as any` cast at the JSX call site, scoped to the
affected props only:
```tsx
<motion.div style={{ y: y as any, opacity: opacity as any }}>
```

Treat this as an example of the general pattern in the skill's Step 8:
read the actual compiler error, then apply the narrowest fix that satisfies
it - don't blanket-cast unrelated props.

---

## Why Some Overrides Are Unavoidable

| Package | Pulled In By | Why Can't Fix Directly |
|---------|-------------|------------------------|
| `lodash` | `commitizen` | commitizen uses old lodash, no update yet |
| `dompurify` | a CMS admin UI → `monaco-editor` | Monaco bundles its own dompurify |
| `tmp` | `commitizen` → `inquirer` → `external-editor` | Deep transitive dep |
| `postcss` | `next` internal | Next.js bundles postcss internally |

These are examples, not a checklist - the actual unavoidable overrides
depend on the project's own dependency tree at the time.

---

## Caret vs Tilde vs Exact

| Notation | Example | Updates To | Use When |
|----------|---------|-----------|----------|
| `^` caret | `^1.2.3` | `1.x.x` | Most packages |
| `~` tilde | `~1.2.3` | `1.2.x` | Unstable minor API (e.g. a pre-1.0 animation library) |
| exact | `1.2.3` | nothing | Locked deps (avoid where possible) |

---

## Script Commands

```bash
node <skill>/scripts/update-packages.mjs --dry-run   # Dry-run - see what would update
node <skill>/scripts/update-packages.mjs              # Apply safe patch updates only
pnpm audit              # Check security vulnerabilities
pnpm audit --fix        # Auto-fix (check pnpm-workspace.yaml after!)
pnpm lint:tsc           # Validate TypeScript (or the project's own typecheck script)
rm -rf .next            # Clear Next.js cache (fixes .next/types errors) - if using Next.js
rm -rf node_modules pnpm-lock.yaml && pnpm install  # Clean install
```
