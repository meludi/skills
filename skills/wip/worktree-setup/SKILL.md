---
name: worktree-setup
description: "Make a linked git worktree usable: restore everything `git worktree add` leaves out because it is gitignored (agent skill payloads behind dangling `.claude/skills` symlinks, local agent settings, venvs, node_modules, local data). Applies the project's committed `.worktree-setup` manifest via this skill's `scripts/setup.sh`; if the project has none yet, finds what's missing against the main checkout, proposes link/build/skip per path, and writes the manifest. Use when project skills are missing in a worktree, tests or hooks fail there for missing tools, or right after creating a worktree."
user-invocable: true
allowed-tools: Bash Read Edit Write Glob Grep
---

# Worktree Setup

A linked worktree only gets tracked files. Everything gitignored stays behind in the main checkout — and some tracked files point at it: a committed `.claude/skills/<name>` symlink into a gitignored `.agents/skills/<name>` dangles, so the project's skills silently vanish; a pre-commit hook calling `.venv/bin/...` fails. This skill closes that gap, per project, repeatably.

Split of responsibilities: this skill holds the *how* (`scripts/setup.sh`); the project holds the *what* — a committed `.worktree-setup` manifest in its root, created once (step 3), then only read. Every worktree branched after that commit carries the manifest.

Install it per project like any skill, with `.agents/` committed — then every worktree checks out the skill along with everything else. Only a project that still gitignores `.agents/` needs a global install (`npx skills add -g`): there, a project-local copy is exactly what's missing in a fresh worktree.

## 1. Run the manifest

Run this skill's `scripts/setup.sh` from the worktree (the script documents the manifest format in its header). Relay its output. By exit code:

- **0**: done — or this is the main checkout, nothing to do. Continue with step 2.
- **1**: error (bare repo, bad manifest entry, failed build command, dangling skill symlinks). Report it and stop.
- **3**: the project has no `.worktree-setup` yet. Go to step 3.

## 2. Check for gaps

Run `scripts/missing-ignored.sh` (this skill's folder). It lists gitignored paths present in the main checkout but absent here, caches/build output filtered out. Report what's still missing, but don't act on it unasked — the manifest is the project's decision about what belongs in a worktree; leftovers are usually deliberate (scratch dirs, pipeline output). If one looks like a real gap, suggest a manifest entry. Then step 4.

## 3. No manifest → write one

Run `scripts/missing-ignored.sh` and classify every path, showing the result as a table (path, action, reason) before touching anything:

| Action | For | Why |
|---|---|---|
| **link** | read-mostly shared state: agent skill payloads (`.agents`), local agent settings (`.claude/settings.local.json`), large local data/fixtures, downloaded model weights | one source of truth, no copy drift, no disk cost |
| **build** with the project's documented install command | virtualenvs, `node_modules`, anything holding absolute paths or editable installs | a symlinked venv's editable install imports the *main* checkout's source — tests pass against the wrong code; lockfiles may differ per branch |
| **ask** | `.env` and other secrets | link vs. per-worktree values is the user's call |
| **skip** | scratch/output dirs (`tmp/`, `out/`, experiments) | per-worktree by nature; no entry |

Take build commands from the project's `README.md`/contributing docs, not guesses. For each build entry, pick a marker the command writes late (`.venv/bin/<a dev tool>`, `node_modules/.package-lock.json`), not the directory itself, so a half-finished build is redone.

After the user confirms, write `.worktree-setup` to the worktree root — a short header comment, then one entry per line, e.g.:

```
# Worktree setup, applied by the worktree-setup skill
# (/worktree-setup, or .claude/skills/worktree-setup/scripts/setup.sh).
link data
build .venv/bin/pytest python3 -m venv .venv && .venv/bin/pip install -e .
build node_modules/.package-lock.json npm ci
```

Add `link .agents` only in a project that still gitignores `.agents/`; with the skills committed, the worktree already has them.

Run step 1 again. Then suggest committing the manifest to the main branch, plus a one-line README note on running `/worktree-setup` in a new worktree. If the skill isn't installed in the project yet, suggest installing it there. Don't commit unasked.

## 4. Verify

- `git status --short` shows no new untracked entries. If a symlink shows up, its ignore pattern has a trailing slash (`fixtures/`) — directory-only patterns don't match a symlink. Propose dropping the slash in `.gitignore`; for a data dir that must never be committed this is not optional.
- For a built venv with an editable install, the package imports from the worktree, not the main checkout.
- Where the project documents a quick test command, run it.

## 5. Report

One line per path (linked / built / skipped / still missing). If skills were restored and don't show up in the session, the user needs to restart it — skills are usually loaded at session start.

## Rules

- Never modify the main checkout — it's the source, not the target.
- Never delete or overwrite an existing, non-dangling path in the worktree; a dangling symlink may be replaced.
- Never commit the manifest or `.gitignore` changes unasked — follow the user's commit rules.
