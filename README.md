# skills

Personal Claude Code skills (`skills/<bucket>/<name>/SKILL.md`, installable via [`skills`](https://www.npmjs.com/package/skills)).

## Buckets

- **wip**: fresh, not yet proven across enough projects to trust as stable.
  - **[matt-pocock-skills-patch](./skills/wip/matt-pocock-skills-patch/README.md)**: a patch layer on top of `mattpocock/skills`'s wayfinder flow (Parked status, Task: follow-up field, unresolved-tickets audit, Review/QA checklist, code-review model policy) — closes the gap where vanilla wayfinder marks a ticket "resolved" the moment it's *decided*, with no way to tell whether it was ever actually *built*.
  - **[worktree-setup](./skills/wip/worktree-setup/README.md)**: makes a linked git worktree usable by restoring the gitignored state `git worktree add` leaves out (agent skill payloads behind dangling `.claude/skills` symlinks, venvs, `node_modules`, local data) — by applying the project's committed `.worktree-setup` manifest, or by proposing and writing one.

## Install into a project

```bash
npx skills add meludi/skills --skill=<name>
```

Works the same for a private repo as a public one, using your existing Git/`gh` credentials. Creates a project-local `.claude/skills/<name>` symlink into `.agents/skills/<name>`, recorded in that project's `skills-lock.json` — restore later with `npx skills experimental_install`.

## Update an installed skill

```bash
npx skills update <name>
```

Run from the project the skill was installed into. Pulls the current state of that skill from this repo. Omit `<name>` to update every skill installed from any source. Add `-g` if it was installed globally (`npx skills add -g ...`) instead of project-local.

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
