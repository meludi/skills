# skills

Personal Claude Code skills, packaged like [mattpocock/skills](https://github.com/mattpocock/skills) (`skills/<bucket>/<name>/SKILL.md`, installable via [`skills`](https://www.npmjs.com/package/skills)). Not affiliated with, and not a fork of, `mattpocock/skills`.

## Buckets

- **[wip](./skills/wip/README.md)**: fresh, not yet proven across enough projects to trust as stable.

## Install into a project

```bash
npx skills add <owner>/skills --skill=<name>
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

New skills start in `wip/`. Add a one-line entry to that bucket's `README.md`.
