---
name: worktree-setup
description: "Make a linked git worktree usable: restore everything `git worktree add` leaves out because it is gitignored (agent skill payloads behind dangling `.claude/skills` symlinks, local agent settings, venvs, node_modules, local data). Applies the project's committed `.worktree-setup` manifest via this skill's `scripts/setup.sh`; if the project has none yet, finds what's missing against the main checkout, proposes link/build/skip per path, and writes the manifest. Also checks, before a worktree is removed, that no work would be lost (`check`), walks through merging and removing it with confirmation at each step (`finish`), and lists its modes (`help`). Use when project skills are missing in a worktree, tests or hooks fail there for missing tools, right after creating a worktree, or when the user wants to know whether a worktree can go, or to merge and close it."
user-invocable: true
allowed-tools: Bash Read Edit Write Glob Grep
---

# Worktree Setup

A linked worktree only gets tracked files. Everything gitignored stays behind in the main checkout — and some tracked files point at it: a committed `.claude/skills/<name>` symlink into a gitignored `.agents/skills/<name>` dangles, so the project's skills silently vanish; a pre-commit hook calling `.venv/bin/...` fails. This skill closes that gap, per project, repeatably.

Split of responsibilities: this skill holds the *how* (`scripts/setup.sh`); the project holds the *what* — a committed `.worktree-setup` manifest in its root, created once (step 3), then only read. Every worktree branched after that commit carries the manifest.

Install it per project like any skill, with `.agents/` committed — then every worktree checks out the skill along with everything else. Only a project that still gitignores `.agents/` needs a global install (`npx skills add -g`): there, a project-local copy is exactly what's missing in a fresh worktree.

## Modes

- no argument: set the worktree up, steps 1-5 below.
- `check`: only report whether the worktree can be removed without losing work, see "Check before removing". Changes nothing.
- `finish`: merge, check and remove, confirmed step by step, see "Finish a worktree".
- `help`: read-only, no side effects. Print this list of modes with a one-line summary of what each does, and point to this skill's own `README.md` for full detail. Skip everything else in this file.

## 1. Run the manifest

Run this skill's `scripts/setup.sh` from the worktree (the script documents the manifest format in its header). Relay its output. By exit code:

- **0**: declared manifest outcomes verified — or this is the main checkout, nothing to do. This does not verify dependency freshness or overall project readiness. Continue with step 2.
- **3**: the project has no `.worktree-setup` yet. Go to step 3.
- **Other nonzero status**: incomplete/error (unknown checkout, unsafe path, conflict, missing source/marker, failed build or inspection). Report completed entries and the named problem, then stop.

## 2. Check for gaps

Run `scripts/missing-ignored.sh` (this skill's folder). It lists missing ignored candidates with setup noise filtered out and reports that filter. Use `--all` to inspect excluded candidates. Its shell-escaped output is advisory, not proof of completeness; preserve unusual path names when presenting it. A failed discovery is unknown and stops this step. Report what's still missing, but don't act on it unasked — the manifest is the project's decision about what belongs in a worktree; leftovers are usually deliberate (scratch dirs, pipeline output). If one looks like a real gap, suggest a manifest entry. Then step 4.

## 3. No manifest → write one

Run `scripts/missing-ignored.sh --all` and classify every reported path, showing the result as a table (path, action, reason) before touching anything:

| Action | For | Why |
|---|---|---|
| **link** | read-mostly shared state: agent skill payloads (`.agents`), local agent settings (`.claude/settings.local.json`), large local data/fixtures, downloaded model weights | one source of truth, no copy drift, no disk cost |
| **build** with the project's documented install command | virtualenvs, `node_modules`, anything holding absolute paths or editable installs | a symlinked venv's editable install imports the *main* checkout's source — tests pass against the wrong code; lockfiles may differ per branch |
| **ask** | `.env` and other secrets | link vs. per-worktree values is the user's call |
| **skip** | scratch/output dirs (`tmp/`, `out/`, experiments) | per-worktree by nature; no entry |

Take build commands from the project's `README.md`/contributing docs, not guesses. For each build entry, pick a marker the command writes late (`.venv/bin/<a dev tool>`, `node_modules/.package-lock.json`), not the directory itself, so a half-finished build is redone.

All manifest entries are required. Link paths are relative to the target root;
absolute paths, `.`/`..` components, Git metadata, and symlink parents are rejected.
The link itself stays in the worktree; its source target may be in the main
checkout. Do not place another entry beneath a shared link. Existing non-dangling
conflicts are preserved and reported, not automatically repaired.

The script validates the plan before mutation and rechecks entries during and
after execution. Markers must be regular files; successful build exit and marker
presence are separate conditions. Existing markers skip builds with an explicit
freshness limitation. Build commands run with Bash error/pipeline failure
preservation and no stdin; expected nonzero probes need explicit handling.
Arbitrary approved project commands are trusted code, not sandboxed by path
validation. Avoid concurrent changes to the checkout while setup runs; these
checks are not an adversarial filesystem sandbox or an automatic rollback.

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

One line per path (verified / present with freshness unverified / conflict / failed / still missing). A partial run is not complete; preserve and report completed work rather than automatically rolling it back. If skills were restored and don't show up in the session, the user needs to restart it — skills are usually loaded at session start.

## Check before removing (`check`)

Run this skill's `scripts/finish-check.sh` from the worktree (pass `--base <branch>` if the work belongs somewhere other than `main`/`master`/`origin/HEAD`'s branch). It is read-only and prints one line per finding - `[ok]`, `[LOSS]` (work or files whose preservation/reproducibility is unverified), `[BLOCKED]` (a fast-forward merge can't run as is), `[UNKNOWN]` (inspection failed), `[note]` - and a result line. Exit 0 safe to remove, 1 error, 2 run in the main checkout, 3 not safe yet.

Relay it in plain sentences in the user's language, as a state, not an action: "your 2 commits are already in main" - never phrasing that reads as if this skill just merged something. Name every `[LOSS]` path and what the user could do about it (commit, merge, preserve elsewhere, or explicitly accept its removal). All ignored paths require review, including caches, generated directories, and symlinks. A build marker proves neither ownership of adjacent files nor reproducibility; adding a build entry does not waive a loss. For links, distinguish losing the link itself from whether its target survives. If enumeration fails, report safety as unknown and stop. Change nothing.

## Finish a worktree (`finish`)

Merging and removing, each only after the user confirms it in the conversation. Stop at the first step that fails and say why.

1. **Check.** Run `scripts/finish-check.sh` as in `check`. An error or unknown result stops the workflow. A `[LOSS]` on Changes stops here: uncommitted work gets committed first, following the user's commit rules - not by this skill. Mention any stash note.
2. **Merge, if Commits shows `[LOSS]`.**
   - Merge line `[ok]`: show the fast-forward command it prints and how many commits it brings in, wait for confirmation, run it, then run the check again.
   - Merge line `[BLOCKED]`: stop and explain. If the base moved on, the options are rebasing the branch (rewrites its history) or a merge commit - the user picks; never choose or run either unasked. If the base's checkout has uncommitted changes, someone may be working there; leave it alone.
   - Only fast-forwards, never pushes.
3. **Untracked files.** List every remaining `[LOSS]` path and ask whether it may go. Don't copy or delete anything on your own.
4. **Remove.** Only once the check reports "safe to remove", or the user accepted every remaining loss. Offer two ways:
   - Here: show `git -C <main checkout> worktree remove <worktree>` and `git -C <main checkout> branch -d <branch>`, run both after confirmation - from the main checkout, never with `--force` or `-D`. Afterwards this session's working directory is gone: tell the user to end it.
   - In the tool that created the worktree (an IDE or workspace manager that tracks its worktrees): stop and tell the user everything is saved and they can remove it there, so the tool's own state stays consistent.

## Rules

- Never modify the main checkout — it's the source, not the target. Sole exception: `finish`'s confirmed fast-forward merge and worktree removal.
- Never delete or overwrite an existing, non-dangling path in the worktree; a dangling symlink may be replaced.
- Never commit the manifest or `.gitignore` changes unasked — follow the user's commit rules.
- `check` never changes anything; `finish` never pushes, rebases, creates merge commits, or forces a removal or branch deletion.
