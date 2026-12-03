# Changelog

All notable changes to the `almaiso` plugin. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [SemVer](https://semver.org/). Independent of the repo-level version in the root `CHANGELOG.md`.

## [0.3.0] - 2026-12-03

### Added
- Support creating content entries, inserting page blocks, assigning existing media and editing footer content entries.

## [0.2.0] - 2026-11-28

### Added
- Writing workflows over `patchDocument`: fix SEO fields (pages, apartments), translate texts of existing modules, maintain FAQ entries including adding and removing entries, and maintain accommodation data (price, facts, amenities). Each looks up the collection with `describeCollection` before its first write, reads the latest draft, previews old and new values, and writes only after an explicit "yes".
- Refusal handling per `patchDocument` reason in plain words, without automatic retry; on a conflict the skill reads again, previews again and asks again.

### Changed
- The content check runs on the server tool `checkContent` instead of `find*`, now also covering missing translations and the count of images without alt text, and ends by offering to fix SEO fields and translations.
- Accommodation price is changed in its single price field only. Casa texts are translated within the accommodation data workflow; footer contents stay admin-only.
- Write guardrails (preview and confirmation, deploy note, closing summary) now apply.

### Removed
- The transitional content check over `find*` and its meta field paths.

## [0.1.0] - 2026-11-28

### Added
- MCP server `almaiso` for `https://payload.almaiso.es/api/mcp`; the key is asked for as a sensitive user setting and sent as a bearer header.
- Skill `/almaiso:cms`: connection handling, no deploy, no role or environment logic. Write guardrails are prepared for later writing workflows (schema lookup before the first write, preview and confirmation, no workaround on refusals, one deploy note per session, closing summary with admin links) and do not apply yet, since this version only reads.
- Read-only content check over `find*` (missing meta data, SEO lengths, copy suspicion) with summary first and details on request.
- Read-only text search across content collections, header and footer.
