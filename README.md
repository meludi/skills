# skills

Personal Claude Code skills (`skills/<bucket>/<name>/SKILL.md`, installable via [`skills`](https://www.npmjs.com/package/skills)).

## Buckets

- **wip**: fresh, not yet proven across enough projects to trust as stable.
  - **[which-model](./skills/wip/which-model/README.md)**: recommends which model to use for a task, from a bundled Claude (Opus, Sonnet) + OpenCode Go/OpenRouter flash (GLM-5.3-Flash, DeepSeek V4.1 Flash) catalog — restricted to subscriptions actually active, asked once and remembered locally. `review` mode switches to a review recommendation, `refresh` re-verifies the catalog against current official sources; flags (`--heavy`/`--light`/`--batch`) pin the tier instead of inferring it.
  - **[matt-pocock-skills-patch](./skills/wip/matt-pocock-skills-patch/README.md)**: a patch layer on top of `mattpocock/skills`'s wayfinder flow (Parked status, Task: follow-up field, unresolved-tickets audit, Review/QA checklist, code-review model policy) — closes the gap where vanilla wayfinder marks a ticket "resolved" the moment it's *decided*, with no way to tell whether it was ever actually *built*.
  - **[worktree-setup](./skills/wip/worktree-setup/README.md)**: makes a linked git worktree usable by restoring the gitignored state `git worktree add` leaves out (agent skill payloads behind dangling `.claude/skills` symlinks, venvs, `node_modules`, local data) — by applying the project's committed `.worktree-setup` manifest, or by proposing and writing one. Also checks before removal that no work would be lost, and walks through merging and removing a finished worktree.
  - **[update-packages](./skills/wip/update-packages/README.md)**: safely updates pnpm packages in any project — a bundled, self-contained script (`pnpm outdated`/`pnpm audit`, safe patch auto-apply, verification gates for peers, typecheck, lint, pre-commit, tests, build, audit, override bounds and `@types/node`, Plan/Result reports with a QA checklist built from optional per-project package groups) handles the mechanical part, the skill instructions cover the judgment part (misplaced `pnpm-workspace.yaml` overrides, caret/tilde/exact choices, updating a package family together, peer blockers before majors, removing overrides one at a time, fixing TypeScript errors the updates introduce, PR sign-off).
  - **[coolify-server-update](./skills/wip/coolify-server-update/README.md)**: guided maintenance of an Ubuntu + Docker + Coolify server (security/full updates, reboot check, Coolify and Traefik upgrades, cleanup without destroying rollback images, Docker Engine major upgrades) with a report per run. Commands run manually by the user (output pasted into the chat) or by the agent through a cmux SSH pane with per-command approval; server facts and the walkthrough language come from the project's `docs/agents/coolify-server-update.md`.

## Install into a project

```bash
npx skills@1.7.0 add meludi/skills --skill <name> -y
```

Write `--skill <name>` with a space. The CLI silently ignores `--skill=<name>` and installs **every** skill in this repo.

Works the same for a private repo as a public one, using your existing Git/`gh` credentials. Puts the skill's files in `.agents/skills/<name>` (read directly by most agents — Codex, Cursor, Gemini CLI, ...), a `.claude/skills/<name>` symlink into it for Claude Code (which only reads `.claude/skills`), and an entry in that project's `skills-lock.json`.

**Commit all three** — don't gitignore `.agents/`. A clone, worktree or CI checkout then has exactly the committed skill state, with no restore step. `npx skills experimental_install` is not a reliable restore: it fetches the source's current upstream state rather than what the lock recorded (its `computedHash` is never checked), and rewrites every hash when the CLI version changes.

**Pin the CLI version** (`skills@1.7.0`, bump deliberately): a bare `npx skills` can run a stale cached release with different commands.

Don't edit files under `.agents/` — the next update overwrites them. Project-specific deltas to a skill's behaviour go in the project's `CLAUDE.md`.

## Update an installed skill

```bash
npx skills@1.7.0 update -p -y <name>
git diff .agents skills-lock.json
```

Run from the project the skill was installed into. Pulls the current state of that skill from this repo. Omit `<name>` to update every skill installed from any source. Review the diff — it's the upstream change about to take effect — then commit it. Use `-g` instead of `-p` for a skill installed globally (`npx skills add -g ...`); reserve global installs for skills not tied to any one project.

This only refreshes the skill definition itself. Some skills (e.g. `matt-pocock-skills-patch`) write copies of their content into the target project's own files (`CLAUDE.md`, `docs/agents/...`) — those copies don't stay live-linked, so after updating, re-invoke the skill (e.g. `/matt-pocock-skills-patch`) to actually re-apply the refreshed content. Check that skill's own `README.md`/`SKILL.md` for whether it writes files or only gives instructions.

## Working on this repo yourself

```bash
git clone <this-repo> ~/Work/projects/libraries/skills
ln -s ~/Work/projects/libraries/skills/skills/<bucket>/<name> ~/.claude/skills/<name>
```

Picks up changes immediately everywhere, no reinstall needed (`mattpocock/skills` does the same for its own dev, see its `scripts/link-skills.sh`).

## Adding a skill

```bash
mkdir -p skills/<bucket>/<name> && npx skills init <name>
```

New skills start in `wip/`. Add a one-line entry to this file's `## Buckets` list, and write the skill's own `README.md` inside its folder.
