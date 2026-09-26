---
name: worktree-setup
description: "Make a linked git worktree usable: restore everything `git worktree add` leaves out because it is gitignored (agent skill payloads behind dangling `.claude/skills` symlinks, local agent settings, venvs, node_modules, local data). Runs the project's own `scripts/worktree-setup.sh` if it has one; otherwise finds what's missing against the main checkout, proposes symlink/rebuild/skip per path, and offers to turn that into such a script. Use when project skills are missing in a worktree, tests or hooks fail there for missing tools, or right after creating a worktree."
user-invocable: true
allowed-tools: Bash Read Edit Write Glob Grep
---

# Worktree Setup

A linked worktree only gets tracked files. Everything gitignored stays behind in the main checkout — and some tracked files point at it: a committed `.claude/skills/<name>` symlink into a gitignored `.agents/skills/<name>` dangles, so the project's skills silently vanish; a pre-commit hook calling `.venv/bin/...` fails. This skill closes that gap, per project, repeatably.

Lives globally (`~/.claude/skills`), not in the project: in a broken worktree, a project-local skill is exactly what's missing.

## 1. Confirm the situation

Run `scripts/missing-ignored.sh` (this skill's folder) from the worktree. Exit 2 means this is the main checkout — say so and stop; nothing to set up. Exit 1 means a bare repo — no main checkout to restore from; say so and stop. Otherwise its output is the list of gitignored paths present in the main checkout but absent here (caches/build output already filtered out).

## 2. Project script exists → run it

Look for `scripts/worktree-setup.sh` in the worktree root; if absent, grep the project's `README.md`/`CLAUDE.md`/`docs/` for "worktree" in case it documents a differently named one. Read it before running it, then run it and relay its output.

Afterwards rerun `missing-ignored.sh`. Report what's still missing, but don't act on it unasked — the script is the project's decision about what belongs in a worktree; leftovers are usually deliberate (scratch dirs, pipeline output). If one looks like a real gap, suggest extending the script.

Skip to step 4.

## 3. No project script → propose one

Classify every path from `missing-ignored.sh`, and show the result as a table (path, action, reason) before touching anything:

| Action | For | Why |
|---|---|---|
| **symlink** to the main checkout | read-mostly shared state: agent skill payloads (`.agents/`), local agent settings (`.claude/settings.local.json`), large local data/fixtures, downloaded model weights | one source of truth, no copy drift, no disk cost |
| **rebuild** with the project's documented install command | virtualenvs, `node_modules`, anything holding absolute paths or editable installs | a symlinked venv's editable install imports the *main* checkout's source — tests pass against the wrong code; lockfiles may differ per branch |
| **ask** | `.env` and other secrets | symlink vs. copy vs. per-worktree values is the user's call |
| **skip** | scratch/output dirs (`tmp/`, `out/`, experiments) | per-worktree by nature |

Find install commands in `README.md`/contributing docs, not by guessing. After the user confirms, do the setup, then offer to write it as a committed, idempotent `scripts/worktree-setup.sh` (skip anything already present, only then create) — committed on the main branch, so every future worktree has it. Model it on the checks in step 4.

## 4. Verify

- No dangling symlinks left: `find .claude/skills -type l ! -exec test -e {} \; -print` (and any other skill dir the project uses) prints nothing.
- `git status --short` shows no new untracked entries. If a symlink shows up, its ignore pattern has a trailing slash (`fixtures/`) — directory-only patterns don't match a symlink. Propose dropping the slash in `.gitignore`; for a data dir that must never be committed this is not optional.
- For a rebuilt venv with an editable install, the package imports from the worktree, not the main checkout.
- Where the project documents a quick test command, run it.

## 5. Report

One line per path (linked / created / skipped / still missing). If skills were restored and don't show up in the session, the user needs to restart it — skills are usually loaded at session start.

## Rules

- Never modify the main checkout — it's the source, not the target.
- Never delete or overwrite an existing, non-dangling path in the worktree; a dangling symlink may be replaced.
- Never commit the resulting script or `.gitignore` changes unasked — follow the user's commit rules.
