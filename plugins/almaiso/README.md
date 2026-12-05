# almaiso

Claude Code plugin for content work in the Almaíso CMS. It connects Claude Code to the CMS
MCP server at `https://payload.almaiso.es/api/mcp` and adds the skill `/almaiso:cms`, which
guides the workflows: content check and find a text (read-only), and fixing SEO fields,
translating texts of existing modules, maintaining FAQ entries and accommodation data. It also guides content creation, layout block insertion on pages and apartments, media assignment, footer content edits and alt texts of media files. Each write requires a preview and confirmation.

The skill names no modules or field paths: they come from the server's
`describeCollection`, and the server decides what each key may do.

## Install

Requires a Claude plan with Claude Code and a personal CMS key.

```text
/plugin marketplace add meludi/skills
/plugin install almaiso@meludi-skills
```

Claude Code asks for the key during install and keeps it in the system credential store,
not in a file. Change it later with `/plugin configure almaiso@meludi-skills`.

Turn on auto-update once: `/plugin` > Marketplaces > `meludi-skills` > enable auto-update.

## Content rule

This folder is public. It must never contain sensitive content: no keys or tokens, no names
or contact details of people, no infrastructure or hosting internals, no links to private
repositories or internal tickets, no business information. A public domain, its admin paths
and collection names are fine.

## Versioning

Every change bumps `version` in `.claude-plugin/plugin.json` and adds an entry to the
[CHANGELOG](./CHANGELOG.md); see the repo's `CLAUDE.md`, section "Plugins".

## Local development

```text
/plugin marketplace add <path-to-clone>
/plugin install almaiso@meludi-skills
```

Edits take effect after `/reload-plugins`. Validate
with `claude plugin validate --strict` on the repo root and on `plugins/almaiso`.
