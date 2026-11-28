# skills

Personal Claude Code skills (`skills/<bucket>/<name>/SKILL.md`, installable via [`skills`](https://www.npmjs.com/package/skills)).

## Buckets

- **wip**: fresh, not yet proven across enough projects to trust as stable.
  - **[which-model](./skills/wip/which-model/README.md)**: recommends work or review models using a maintained catalog and personal provider preferences.
  - **[matt-pocock-skills-patch](./skills/wip/matt-pocock-skills-patch/README.md)**: adds tracker conventions, implementation follow-up audits, and optional review and commit policies to the `mattpocock/skills` flow.
  - **[worktree-setup](./skills/wip/worktree-setup/README.md)**: restores declared ignored state in linked worktrees and guides checks, merging, and removal.
  - **[update-packages](./skills/wip/update-packages/README.md)**: updates pnpm dependencies with verification gates, reports, and project-specific QA.
  - **[coolify-server-update](./skills/wip/coolify-server-update/README.md)**: guides Ubuntu, Docker, and Coolify maintenance using project-owned server configuration.

## Plugins

Claude Code plugins in `plugins/`, served by the marketplace `meludi-skills` (`.claude-plugin/marketplace.json`). Install with `/plugin marketplace add meludi/skills`, then `/plugin install <plugin>@meludi-skills`; `npx skills add` does not pick them up.

- **[almaiso](./plugins/almaiso/README.md)**: guided content workflows for one client's CMS over its MCP server.

Plugins are the one place where client-specific content is allowed, and nothing sensitive goes in; see the content rule in each plugin's README.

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

## License

MIT, see [LICENSE](./LICENSE). The skills under `.agents/skills/` come from `mattpocock/skills` and keep their own MIT license, see [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
