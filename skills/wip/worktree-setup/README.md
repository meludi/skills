# worktree-setup

User-invoked (`/worktree-setup`). See [`SKILL.md`](./SKILL.md) for the full instructions.

**Why this exists**: `git worktree add` (and every tool built on it — Claude Code's own worktrees, and worktree-based agent workspace managers) only checks out tracked files. Gitignored state stays in the main checkout, and tracked files that point at it break: committed `.claude/skills/<name>` symlinks into a gitignored `.agents/` dangle, so project skills silently disappear; hooks calling `.venv/bin/...` fail. Fixing this by hand per worktree gets repeated and forgotten.

**What it does**: if the project has a `scripts/worktree-setup.sh`, runs it. Otherwise diffs gitignored paths between the main checkout and the worktree (`scripts/missing-ignored.sh`), proposes per path whether to symlink (shared, read-mostly state), rebuild (venvs, `node_modules`) or skip (scratch/output), applies it after confirmation, and offers to capture it as a committed, idempotent `scripts/worktree-setup.sh` so the next worktree needs one command. Verifies no dangling skill symlinks and no symlink showing up as untracked (directory-only `foo/` ignore patterns don't match symlinks).

**Install**: globally, not per project — in a broken worktree a project-local skill is the thing that's missing.

```bash
npx skills add -g meludi/skills --skill=worktree-setup
```

**Prerequisites**: a non-bare main checkout (the main worktree is the parent of the git common dir). Bash.
