# worktree-setup

User-invoked (`/worktree-setup`). See [`SKILL.md`](./SKILL.md) for the full instructions.

**Why this exists**: `git worktree add` (and every tool built on it — Claude Code's own worktrees, and worktree-based agent workspace managers) only checks out tracked files. Gitignored state stays in the main checkout, and tracked files that point at it break: committed `.claude/skills/<name>` symlinks into a gitignored `.agents/` dangle, so project skills silently disappear; hooks calling `.venv/bin/...` fail. Fixing this by hand per worktree gets repeated and forgotten.

**What it does**: the skill holds the logic, the project holds a committed `.worktree-setup` manifest in its root listing what to restore — `link <path>` (symlink to the main checkout) and `build <marker> <command>` (run unless the marker file exists). `scripts/setup.sh` applies it idempotently. If a project has no manifest yet, the skill diffs gitignored paths between the main checkout and the worktree (`scripts/missing-ignored.sh`), proposes link/build/skip per path, and writes the manifest after confirmation. It also checks for dangling skill symlinks and for symlinks showing up as untracked (directory-only `foo/` ignore patterns don't match symlinks).

**Install**: globally, not per project — a project-local install lives in the gitignored `.agents/`, the thing that's missing in a fresh worktree.

```bash
npx skills add -g meludi/skills --skill=worktree-setup
```

**Without an agent** (e.g. a worktree tool's setup hook): run `scripts/setup.sh` from inside the worktree, at the path the global install put it (for Claude Code, `~/.claude/skills/worktree-setup/scripts/setup.sh`).

**Prerequisites**: a non-bare main checkout (the main worktree is the parent of the git common dir). Bash.
