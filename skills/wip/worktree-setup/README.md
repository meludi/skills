# worktree-setup

User-invoked (`/worktree-setup`). See [`SKILL.md`](./SKILL.md) for the full instructions.

## Why this exists

`git worktree add` (and every tool built on it — Claude Code's own worktrees, and worktree-based agent workspace managers) only checks out tracked files. Gitignored state stays in the main checkout, and tracked files that point at it break: committed `.claude/skills/<name>` symlinks into a gitignored `.agents/` dangle, so project skills silently disappear; hooks calling `.venv/bin/...` fail. Fixing this by hand per worktree gets repeated and forgotten.

## What it does

The skill holds the logic; the project holds a committed `.worktree-setup` manifest in its root listing what to restore. `scripts/setup.sh` validates all entries before applying them and verifies their final outcomes.

| Manifest entry | Meaning |
|---|---|
| `link <path>` | Symlink `<path>` to the main checkout. |
| `build <marker> <command>` | Run `<command>` with error/pipeline failure preservation unless a regular `<marker>` already exists; require it after a successful build. Existing markers do not prove freshness. |

If a project has no manifest yet, the skill diffs gitignored paths between the main checkout and the worktree (`scripts/missing-ignored.sh`), proposes link/build/skip per path, and writes the manifest after confirmation. It also checks for dangling skill symlinks and for symlinks showing up as untracked (directory-only `foo/` ignore patterns don't match symlinks).

## Setup safety and completion

All manifest entries are required. Missing sources, wrong existing links, unsafe
paths, failed builds, and missing markers make the run incomplete. Existing
conflicting data is preserved. Only a dangling final link at a safe destination
may be replaced. Paths through symlink parents, traversal/absolute paths, Git
metadata, and entries below another planned shared link are rejected before
mutation. Final link targets may still point into the main checkout.

Checkout discovery uses Git's registry and verifies repository identity rather
than assuming the parent of `.git` is the source. Ambiguous/unsupported layouts
stop instead of guessing. Builds are trusted project commands, not sandboxed;
avoid concurrent filesystem changes during setup.

Gap discovery is advisory and shell-escapes unusual paths. Its default noise
filter is explicit; `scripts/missing-ignored.sh --all` includes excluded
candidates when writing a manifest. Inspection failure is not an empty result.
A verified manifest is not a guarantee of dependency freshness, project readiness,
or safe disposal of ignored files. Partial work remains for review, not rollback.

## Modes

Same command, plain text arguments this skill's own `SKILL.md` parses, not separate registered commands, so no autocomplete for them.

| Command | Does |
|---|---|
| `/worktree-setup` | Set up the worktree: apply the `.worktree-setup` manifest, or find what's missing and write one if the project has none yet. |
| `/worktree-setup check` | Read-only (`scripts/finish-check.sh`). Reports whether the worktree can be removed without losing work: uncommitted changes, commits not yet in the base branch, all gitignored paths, including links and generated output whose preservation or reproducibility needs human review, stash entries from the branch. |
| `/worktree-setup finish` | Walks the whole close-out, each step only after confirmation: fast-forward merge into the base branch, the check above, then removing the worktree and branch here, or handing off to the tool that created it. Never pushes, rebases or forces anything. |
| `/worktree-setup help` | Read-only, no side effects. Lists these modes with a one-line summary each, points here for full detail. |

## Install

Per project, with `.agents/` committed (see the root `README.md`) — every worktree then checks out the skill itself.

```bash
npx skills@1.7.0 add meludi/skills --skill worktree-setup -y
```

Only a project that still gitignores `.agents/` needs `-g` instead: there, a project-local copy is the very thing missing in a fresh worktree.

**Without an agent** (e.g. a worktree tool's setup hook): run `.claude/skills/worktree-setup/scripts/setup.sh` from the worktree root (or `~/.claude/skills/...` for a global install); `scripts/finish-check.sh` the same way before removing one.

## Update

```bash
npx skills@1.7.0 update -p -y worktree-setup
```

## After install or update

| When | Do this |
|---|---|
| After install | Run `/worktree-setup` in each worktree that needs it — applies the manifest, or finds what's missing and writes one if the project has none yet. |
| After `npx skills update` | Nothing — `npx skills update` only refreshes this skill's own files, and nothing is copied into project files; the `.worktree-setup` manifest is user-authored and the skill never overwrites it once written. |

## Prerequisites

A non-bare source checkout that Git can identify unambiguously, Bash, and Git with NUL-delimited worktree listing support. Unsupported layouts fail without writes. Run the documented project checks separately to establish readiness.
