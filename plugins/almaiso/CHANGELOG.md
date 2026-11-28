# Changelog

All notable changes to the `almaiso` plugin. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [SemVer](https://semver.org/). Independent of the repo-level version in the root `CHANGELOG.md`.

## [0.1.0] - 2026-11-28

### Added
- MCP server `almaiso` for `https://payload.almaiso.es/api/mcp`; the key is asked for as a sensitive user setting and sent as a bearer header.
- Skill `/almaiso:cms`: connection handling, no deploy, no role or environment logic. Write guardrails are prepared for later writing workflows (schema lookup before the first write, preview and confirmation, no workaround on refusals, one deploy note per session, closing summary with admin links) and do not apply yet, since this version only reads.
- Read-only content check over `find*` (missing meta data, SEO lengths, copy suspicion) with summary first and details on request.
- Read-only text search across content collections, header and footer.
