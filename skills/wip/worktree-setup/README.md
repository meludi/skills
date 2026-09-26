# worktree-setup

User-invoked (`/worktree-setup`). See [`SKILL.md`](./SKILL.md) for the full instructions.

**Why this exists**: `git worktree add` (and every tool built on it — Claude Code's own worktrees, and worktree-based agent workspace managers) only checks out tracked files. Gitignored state stays in the main checkout, and tracked files that point at it break: committed `.claude/skills/<name>` symlinks into a gitignored `.agents/` dangle, so project skills silently disappear; hooks calling `.venv/bin/...` fail. Fixing this by hand per worktree gets repeated and forgotten.

**What it does**: the skill holds the logic, the project holds a committed `.worktree-setup` manifest in its root listing what to restore — `link <path>` (symlink to the main checkout) and `build <marker> <command>` (run unless the marker file exists). `scripts/setup.sh` applies it idempotently. If a project has no manifest yet, the skill diffs gitignored paths between the main checkout and the worktree (`scripts/missing-ignored.sh`), proposes link/build/skip per path, and writes the manifest after confirmation. It also checks for dangling skill symlinks and for symlinks showing up as untracked (directory-only `foo/` ignore patterns don't match symlinks).

**Closing a worktree**: `/worktree-setup check` reports whether the worktree can be removed without losing work: uncommitted changes, commits not yet in the base branch, gitignored files that neither a manifest `link` nor `build` entry covers, stash entries from the branch. Read-only, via `scripts/finish-check.sh`. `/worktree-setup finish` walks through the whole close-out, each step only after confirmation: fast-forward merge into the base branch, the check, then removing the worktree and branch here, or handing off to the tool that created it. Never pushes, rebases or forces anything.

**Install**: per project, with `.agents/` committed (see the root `README.md`) — every worktree then checks out the skill itself.

```bash
npx skills@1.7.0 add meludi/skills --skill=worktree-setup -y
```

Only a project that still gitignores `.agents/` needs `-g` instead: there, a project-local copy is the very thing missing in a fresh worktree.

**Without an agent** (e.g. a worktree tool's setup hook): run `.claude/skills/worktree-setup/scripts/setup.sh` from the worktree root (or `~/.claude/skills/...` for a global install); `scripts/finish-check.sh` the same way before removing one.

**Prerequisites**: a non-bare main checkout (the main worktree is the parent of the git common dir). Bash.
