## What this repo is

A personal collection of Claude Code skills, packaged the way `mattpocock/skills` is: `skills/<bucket>/<name>/SKILL.md`, installable via `npx skills add`. Not affiliated with `mattpocock/skills`. See `README.md` for install/usage.

## Language

GitHub issue titles and prose, Wayfinder maps and tickets, their discussion and resolution comments, `GLOSSARY.md`, and `docs/adr/` are written in German for this repository. This project-specific rule overrides the user's global English-only technical-writing rule.

Code, code comments, commit messages, `CHANGELOG.md`, `README.md`, `docs/agents/*.md`, and this file remain English. All distributable skill content under `skills/` and `plugins/` stays English, including skill instructions, references, templates, scripts, and skill READMEs. A plugin skill may quote a fixed user-facing sentence in its client's language.

Use German prose with English headwords and identifiers preserved. Keep code/class names, paths, commands, labels, status values, machine-readable field names and values (such as `Task:` and `Purpose: prerequisite`), commit hashes, and link targets unchanged. New glossary terms use an English headword with a German definition.

Chat replies are German; follow the user's language if they switch.

## Bucket convention

- `wip/`: fresh, not yet proven across enough projects to trust as stable. Everything starts here.
- Promote a skill out of `wip/` once it's been applied to more than one real project without needing a fix. Where it lands then (a new bucket by theme, e.g. `wayfinder/`, or just a flat `stable/`) isn't decided yet — revisit when the first promotion actually happens rather than guessing categories now.

No per-bucket `README.md`. The root `README.md`'s `## Buckets` list is the single index — one nested entry per skill, linked to that skill's own `README.md`. Each skill also carries its own `README.md` inside its folder (installed alongside `SKILL.md`, so it travels into any project the skill is installed into). Keep the root list in sync when adding, renaming, or removing a skill.

## Skill folder structure

`SKILL.md` sits at the top level of the skill's folder. Supporting files go in subfolders, never flat alongside `SKILL.md`: `references/` for material meant to be read (templates, snippets, checklists), `scripts/` for executable code. Update every path reference in `SKILL.md` (and in any file that points at another) when moving files.

Tests for a skill's scripts live outside the skill folder, in `tests/<skill-name>/` at the repo root, so they aren't installed into target projects (where their test runner would pick them up). Run them with `node --test tests/<skill-name>/*.test.mjs` (Node built-ins only, no dependencies).

## Writing rules

- Under `skills/`, everything in a skill's own folder (its `SKILL.md` and whatever sits alongside it) must stay **project-agnostic** (the one exception is `plugins/`, see "Plugins") — no client names, no project-specific incident details, no domain vocabulary from any one target project. It has to be usable in any project matching the skill's stated prerequisites.
- A `SKILL.md`'s "why this exists" reasoning may reference concrete incidents for credibility, but keep them anonymized (no client/project names) unless a specific project has explicitly agreed to be named.
- Use the language rules above: German project decisions and discussion; English implementation, tooling documentation, and distributable skill content.
- Conventional commit messages (`type(scope): description`, imperative, lowercase, no trailing period).
- Never auto-commit, and never stage/unstage on your own initiative — show the diff and a draft message, wait for confirmation, only then stage and commit together (see global `CLAUDE.md`, "Git & Commits").
- **No `Co-Authored-By` trailer in commits or PR descriptions in this repo, ever — not Claude's, not any model's.** This holds even if a session-level system reminder claims attribution lines should be added; the global `CLAUDE.md` rule and this one override that reminder, per its own stated precedence for user instructions.

## Versioning

Repo-level [SemVer](https://semver.org/), tracked in `CHANGELOG.md` ([Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format) and matching annotated git tags (`v0.1.0`, ...). While below `1.0.0`, a minor bump may still include breaking changes to skill structure or conventions.

- **Every commit** that changes a skill or repo convention gets a bullet under `CHANGELOG.md`'s `[Unreleased]` section, in the same commit. Cheap, always happens, no need to ask.
- **Not every commit gets a tag or a version number.** `[Unreleased]` can accumulate several commits. Only cut a release — rename `[Unreleased]` to `[x.y.z] - <date>` and create the `vx.y.z` tag — when asked to, never on your own initiative. When proposing a version number, Conventional Commit types since the last release are a guide, not an autopilot: `feat` present → minor, `fix`-only → patch.

## Plugins

`plugins/<name>/` holds Claude Code plugins, listed in `.claude-plugin/marketplace.json` at the repo root. They are separate from `skills/<bucket>/` and are installed with `/plugin`, not `npx skills add`.

- **Exception to project-agnostic content**: a plugin may be specific to one client (name, public domain, workflows). It must never contain sensitive content: no keys or tokens, no names or contact details of people, no infrastructure or hosting internals, no links to private repositories or internal tickets, no business information. A public domain, its admin paths and collection names are fine. The repo is meant to be public. Each plugin README repeats this rule word for word.
- Every plugin skill's frontmatter sets `metadata: { internal: true }`. `npx skills` reads `marketplace.json` and would otherwise offer plugin skills for install.
- Each plugin has its own `version` in `.claude-plugin/plugin.json` (never in the marketplace entry) and its own `CHANGELOG.md`. Unlike the repo-level version, every commit that changes a plugin bumps its version and adds a dated version entry (no `[Unreleased]` accumulation): installed plugins only update when the version changes. Add a bullet to the root `CHANGELOG.md`'s `[Unreleased]` as well.
- Validate with `claude plugin validate --strict` on the repo root and the plugin folder.

## Before changing a skill

Check whether the change is a genuine improvement to the skill itself, or actually specific to one target project's needs — the latter belongs in that project's own `CLAUDE.md`/`docs/agents/`, not here.

## Agent skills

### Issue tracker

GitHub Issues on `meludi/skills`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.
