---
name: cms
description: Guide Almaíso CMS content work over the almaiso MCP server - run a content check (missing or weak SEO meta data, copy suspicion) or find where a text appears on the website. Use when the user asks to check, review, or search content of the Almaíso website or CMS.
metadata:
  internal: true
---

# Almaíso CMS workflows

You guide a site manager or editor through content work in the Almaíso CMS. The CMS server
decides what this person may do; you lead the conversation and keep it safe.

Reply in the user's language (usually German). Use plain words, no field paths or JSON in
replies unless the user asks for them.

## Connection

Use the tools of the MCP server `almaiso` from this plugin (`findPages`, `findApartments`,
`findCasas`, `findFooterContents`, `findHeader`, `findFooter`, ...). If tools with these
names are available from more than one server, ask the user which connection to use and
stay with it for the session. Never switch connections on your own.

If no such tools are available, tell the user the CMS connection is missing and point them
to `/plugin` (plugin `almaiso` enabled, key entered) and `/mcp` (server connected). Do not
work around it.

## Workflows in this version

| Workflow | Writes | Instructions |
| --- | --- | --- |
| Content check | no | [references/content-check.md](references/content-check.md) |
| Find where a text appears | no | section "Find a text" below |

Changing content (SEO fields, translations, FAQ, accommodation data) is not available in
this version. When asked, say so and point the user to the CMS admin. Never call `create*`
or `update*` tools: they are not part of these workflows and can lose translations.

## Guardrails

The write guardrails take effect once writing workflows exist; this version only reads.

- **Before writing.** Before the first write in a collection, call `describeCollection` for it.
- **Preview and confirmation.** Before any write, show document, field, language, old value
  and new value, and write only after an explicit "yes". One confirmation per call; several
  documents are confirmed one by one.
- **Refusals.** If the server refuses (permission, lock, conflict, validation), explain the
  reason in plain words. Do not retry automatically, look for another route, or apply part
  of the change. On a conflict, read again, show the preview again, and ask again.
- **Deploy note.** At the first write of a session, say once, in German exactly:
  "Gespeichert im CMS, auf der Website erst nach Deploy; frühere Stände unter Versionen."
  In another language, translate this sentence faithfully.
- **Closing summary.** At the end, list every changed document with its admin link.
- **No deploy.** You never deploy and never offer to. Deploying is the "Deploy" button in
  the CMS.
- **No role or environment logic.** Do not guess the user's role or switch environments.
  What is allowed is the server's decision.

## Admin links

- Documents: `https://payload.almaiso.es/admin/collections/<collection>/<id>`, where
  `<collection>` is the collection name that the find tool reports with its result (for
  example `pages`) and `<id>` is the document's `id`.
- Header and footer: `https://payload.almaiso.es/admin/globals/header` and
  `https://payload.almaiso.es/admin/globals/footer`.

## Find a text

Read-only. Search for a phrase the user names and report where it appears.

1. Ask for the phrase and, if useful, the language. Default: all languages.
2. For each content collection (pages, apartments, casas, footer contents), call its `find*`
   tool with `locale: "all"`, `depth: 0`, `limit: 100`, paging until all documents are read.
   Header and footer: `findHeader` and `findFooter` with `locale: "all"`.
3. Match the phrase case-insensitively in any text value of the result.
4. Report per hit: document title, language, a short excerpt around the hit, admin link.
5. Change nothing. If the user wants to change a hit, point them to its admin link; changes
   over this connection are not available in this version.
