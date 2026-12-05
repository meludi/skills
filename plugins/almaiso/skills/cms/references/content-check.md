# Content check

Read-only. Runs the server tool `checkContent`, which applies the checks and returns
deterministic findings. Do not check content yourself with `find*` tools.

## Scope

Default: the whole website in all languages, so call `checkContent` without arguments. The
user may narrow it to collections, named documents (`ids`, found first with the `find*` tool)
or languages; ask only if they hint at it.

## Read

1. Call `checkContent`. The result carries `summary` (counts per check and language over all
   findings), `total`, `missingAltText`, a first page of `findings`, and `nextOffset` if more
   findings exist.
2. For details, call it again with the same arguments and `offset: nextOffset` until no
   `nextOffset` is returned, or only as far as the user wants to see.

If it returns `ok: false`, tell the user the check could not run and why, in plain words.

## Result

1. Summary first: one line per check with counts per language, the totals of errors and
   notices, and the number of media files without alt text, per language. No document
   details yet.
2. Offer details. On request, list per document: document title, field, language, problem,
   level, admin link from the finding. Group by document. Name fields in plain words, not as
   paths.
3. Say that header, footer and footer contents findings can only be fixed in the CMS admin.
4. Offer to fix what this plugin can fix: missing or weak SEO fields (workflow "Fix SEO
   fields"), missing translations in pages and apartments (workflow "Translate") and in
   casas (workflow "Accommodation data"), and missing alt texts (check `missing-alt-text`,
   listed after all documents; workflow "Alt texts"). Same text in two languages can be
   correct (brand names); ask before treating a copy-suspicion notice as a fault. Start a fix
   only after the user picks it, then follow "Writing" in SKILL.md, starting from the
   finding's path and locale; alt texts follow their own workflow.

No file export.
