# Content check (transitional)

Read-only. Checks the SEO meta data of pages and apartments and flags copy suspicion.

Transitional: this check runs on the plain `find*` tools until the server offers a dedicated
check tool, which replaces it. The two meta field names below (`meta.title`,
`meta.description`) are the only field paths this plugin uses; they go away with that switch.

Not covered yet: missing translations in other fields and modules, and missing alt texts.
Say so when presenting the result.

## Scope

Only pages and apartments carry SEO meta data, so the check covers those two collections.
Default: all pages and apartments, languages `en`, `de` and `es`. The user may narrow it to
named documents or languages; ask only if they hint at it.

## Read

For `findPages` and `findApartments`, call:

```json
{
  "locale": "all",
  "depth": 0,
  "limit": 100,
  "page": 1,
  "select": { "title": true, "meta": { "title": true, "description": true } }
}
```

Increase `page` until the result reports the last page. Each document then carries every
language under each localized field, e.g. `"title": {"en": "...", "de": "...", "es": "..."}`.
A missing key, `null`, or a string that is empty after trimming counts as missing.

## Checks

| Check | Level |
| --- | --- |
| Meta title missing in a language | error |
| Meta description missing in a language | error |
| Meta title present but longer than 60 characters | hint |
| Meta description present but outside 100–150 characters | hint |
| Same meta title in the same language on more than one document | hint |
| Identical meta title or description in two languages of one document | hint |

Count characters as the user sees them (Unicode characters, not bytes), after trimming.
Identical text across languages can be correct (brand names); it is a hint, not an error.

## Result

1. Summary first: one line per check with counts per language, plus totals of errors and
   hints. No document details yet.
2. Offer details. On request, list per document: document title, field, language, problem,
   level, admin link (see SKILL.md). Group by document.
3. Close with what can be fixed: SEO fields are changed in the CMS admin for now. Do not
   offer to change them over this connection in this version.

No file export.
