# skills

Personal Claude Code skills (`skills/<bucket>/<name>/SKILL.md`, installable via [`skills`](https://www.npmjs.com/package/skills)).

## Buckets

- **wip**: fresh, not yet proven across enough projects to trust as stable.
  - **[matt-pocock-skills-patch](./skills/wip/matt-pocock-skills-patch/README.md)**: personal patches on top of `mattpocock/skills`'s wayfinder flow (Parked status, Task: follow-up field, unresolved-tickets audit, Review/QA checklist, code-review model policy).

## Install into a project

```bash
npx skills add meludi/skills --skill=<name>
```

Works the same for a private repo as a public one, using your existing Git/`gh` credentials. Creates a project-local `.claude/skills/<name>` symlink into `.agents/skills/<name>`, recorded in that project's `skills-lock.json` — restore later with `npx skills experimental_install`.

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
