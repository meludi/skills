# Changelog

All notable changes to this repo are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning follows [SemVer](https://semver.org/) — while below `1.0.0`, a minor bump may still include breaking changes to skill structure or conventions.

## [Unreleased]

### Added
- `almaiso` plugin 0.4.0: maintain alt texts of media files with `setAltText`; the content check lists media files without alt text; layout blocks can be inserted on apartments too.
- `almaiso` plugin 0.3.0: Support creating content entries, inserting page blocks, assigning existing media and editing footer content entries.
- Claude Code marketplace `meludi-skills` (`.claude-plugin/marketplace.json`) with the client plugin `almaiso` in `plugins/almaiso/` (own version and changelog). Plugin skills set `metadata.internal: true` so `npx skills add` does not pick them up.
- Repository convention: `plugins/` is the documented exception to project-agnostic content; plugins may be client-specific but must not contain sensitive content.
- `almaiso` plugin 0.2.0: writing workflows over `patchDocument` (SEO fields, translations, FAQ, accommodation data) and the content check over `checkContent`.
- MIT `LICENSE` for the original work in this repository and `THIRD_PARTY_NOTICES.md` for the skills copied from `mattpocock/skills` under `.agents/skills/`, in preparation for making the repository public.

### Changed
- `which-model`: document `--heavy`/`--light`/`--batch` tier flags and `--provider` values as tables in the README instead of inline prose.
- `which-model`: the onboarding question for default/on-request providers now lists every catalog provider ID as an option instead of leaving the choice set to the agent.

## [0.7.0] - 2026-10-25

### Changed
- `matt-pocock-skills-patch`: separate managed tracker and policy sections from project settings, leave identical content unchanged on re-application, require reconciliation of legacy content and local conflicts, and identify the original skill repository as the source of shared changes. Treat reviewer defaults as unverified project preferences and reserve assessed recommendations for `which-model`.
- Repository tracker documentation: adopt prerequisite and implementation classification, parked planning states, explicit follow-up, and incomplete-audit rules while preserving repository-specific conventions. Shorten the root skill index and clarify package-check write limitations.
- `worktree-setup`: verify checkout identity, preflight required manifest entries and write boundaries, preserve conflicting paths, require successful builds and regular markers, and make gap discovery NUL-safe with an explicit `--all` mode.
- `coolify-server-update`: distinguish empty probes from failed inspection, preserve known reboot requirements, and gate recovery on evidence, explicit action/data-loss approval, and verified outcomes; reports retain pending and unknown states.
- Repository language policy: use German for GitHub issue prose, Wayfinder decisions, glossary definitions, and ADRs; retain English identifiers, implementation, tooling documentation, and distributable skill content.
- `which-model`: apply a sourced partial work-catalog refresh for current Claude models and GPT-6.1 Sol, with record-level verification and provider-specific identifiers. Unsupported historical work roles and review relationships remain unavailable.
- `matt-pocock-skills-patch`: distinguish confirmed Wayfinder prerequisites from implementation triage; report ambiguous legacy classifications for in-place review without changing ticket identities or links.
- `which-model`: centralize routing in the catalog, enforce exclusive provider filters through a local selector, and separate ordered defaults, on-request providers, and confirmed access. Historical unsupported catalog claims are unverified until sourced research establishes them.

### Fixed
- `worktree-setup`: removal checks require review of all ignored paths, including build output and symlinks; build markers and filename patterns no longer imply reproducibility. Failed enumeration reports unknown safety, and path output escapes embedded newlines.
- `worktree-setup`: a failed commit-inspection query (`git cherry`) no longer reports a false "safe to remove"; the pipeline output is captured separately from its exit status, and a failed query reports unknown safety and stops the workflow.
- `update-packages`: distinguish a confirmed-missing baseline lockfile (legitimately new since the compared commit) from any other `git show` failure, and reject malformed or unsupported-format lockfile text on either side of the diff; both now stop verification instead of silently reporting no dependency changes.
- `coolify-server-update`: use a Bash command/logging wrapper with separate exit statuses and unique completion markers in manual and cmux mode; failed commands, failed logs, and missing completion evidence stop progression.
- `update-packages`: reject failed or malformed package discovery before mutation, retain failed patch commands in the overall exit status, and clarify that verification commands and reports may write files.
- `matt-pocock-skills-patch`: paginate GitHub maps, children, dependencies, and comments; unavailable or malformed data produces visible unknown results and a nonzero, incomplete audit instead of false empty or actionable results.
- `update-packages`: reject a missing, malformed, or inconsistent `pnpm audit` report (missing or mistyped severity counters, or a full-audit count narrower than its prod-only counterpart) as a failed audit gate instead of defaulting counters to zero or skipping with no effect on exit status; command exit status is surfaced only alongside invalid evidence, never used to decide validity.
- `matt-pocock-skills-patch`: restrict `Task:` follow-up markers to a single line and to the documented forms, so a blank marker followed by an unrelated paragraph, or arbitrary same-line text, no longer counts as a deliberate follow-up check; a malformed-but-present value is still reported, distinguishably, as `NO-TASK`. The GitHub audit now requires the marker in a comment, never the issue body.
- `which-model`: reject an empty provider value inside an otherwise nonempty `--provider` filter or profile field (leading/trailing/repeated commas, or a blank repeated flag beside a valid one) instead of silently dropping it; a wholly blank filter or profile field remains a valid, deliberate empty selection.
- `worktree-setup`: a failed stash enumeration in `finish-check.sh` no longer reads as "nothing stashed"; it reports `[UNKNOWN]` on the stash line and continues the report, since removal safety does not depend on it and a stash is never touched by removal - unlike the commit/untracked-path checks, this failure never blocks an otherwise-safe result.

### Added
- Regression tests for worktree removal safety, maintenance logging, package-update CLI failure paths, and GitHub audit completeness. All executable scenarios use temporary fixtures or command stubs.

## [0.6.0] - 2026-10-25

### Added
- `update-packages` skill (`wip/`): project-agnostic pnpm package updates — a self-contained script (`pnpm outdated`/`pnpm audit`, safe patch auto-apply, Markdown report) plus `SKILL.md`, `README.md` and `references/reference.md` for the judgment steps (override placement, caret/tilde/exact choices, dependency groups, TypeScript fixes after updates).
- `matt-pocock-skills-patch`: GitHub Issues flavor, auto-detected from the target project's `docs/agents/issue-tracker.md` heading — Parked becomes a `wayfinder:parked` label plus trigger comment, the `Task:` field a comment on the closed issue, the task-ticket marker a `wayfinder:task` label; bundled `scripts/audit_github.py`.
- `matt-pocock-skills-patch`: optional commit-message citation convention (`(<feature>#NN)` / `(#NN)` / `(ADR-NNNN)` in the subject line), inserted under the target project's `CLAUDE.md` `## Git & Commits` heading; snippet in `references/commit-citation-snippet.md`.
- `update-packages`: manifest groups. `update-packages.json` takes `groups` (`name`, `match` names/globs, `surfaces`, `checks` naming keys of `commands`, `qa`) and an `always` section; a group's checks run only when one of its packages changed, and the Result report's QA checklist gets one section per matched group (a Plan previews the affected groups). Changed packages no group covers are listed as a warning, not a failure. `requires` commands run with `--include <name>`. JSON schema in `references/update-packages.schema.json`; the script validates the manifest itself and stops on an invalid one.
- `update-packages`: the script runs every verification gate itself and records each as `passed` / `failed` / `skipped (reason)`; it exits non-zero when any gate fails. Gates: peer pre-flight, typecheck, lint, read-only pre-commit, unit tests, build, audit, override bounds, `@types/node` vs `engines.node`.
- `update-packages`: `--verify [--base <ref>]` writes the **Result** report against the final state, with changed direct dependencies from the lockfile diff (base: merge-base with `origin/HEAD`, else `main`/`master`) and a QA checklist (changelog impact, runtime smoke test, skipped gates, sign-off in the PR description).
- `update-packages`: optional `update-packages.json` with `commands` — pin, disable (`false`) or add gate commands; a command with `requires` (external prerequisites) is never run automatically and becomes a QA item.
- `update-packages`: `SKILL.md` Step 3b — check the report's "Blocked by" column before each major. Tests in `tests/update-packages/` (`node --test`).
- Repo tooling: installed the 27 `mattpocock/skills` engineering and productivity skills project-locally (`.agents/skills/`, `.claude/skills/` symlinks, `skills-lock.json`) so work on this repo can use the same workflow (implement, tdd, code-review, wayfinder, …) as the projects it serves. Content matches the set pinned in almaiso at `mattpocock/skills@5beb35b`; this repo's own skills under `skills/` are not installed into it.
- Repo tooling: ran `setup-matt-pocock-skills` — `CLAUDE.md` gained an `## Agent skills` block pointing at new `docs/agents/issue-tracker.md` (GitHub Issues via `gh`), `docs/agents/triage-labels.md` (default five-label vocabulary, labels created on GitHub) and `docs/agents/domain.md` (single-context `GLOSSARY.md` + `docs/adr/`, created lazily).
- `coolify-server-update` skill (`wip/`): guided maintenance of a single Ubuntu + Docker + Coolify server — scopes security / full / check / simulation, snapshot, pre-update state with disk-trend check, reboot check (including flags left by automatic `unattended-upgrades` runs), Coolify and Traefik upgrades (patch vs. minor tag handling), cleanup that keeps Coolify rollback images, and a report per run. Docker Engine major upgrades, the decision guide, report template and simulation outputs live in `references/`. Three execution modes: `manual` (user runs commands and pastes the output), `cmux` (agent drives an SSH pane via `cmux send`/`read-screen`, read-only commands after announcing, state changes only after explicit approval, long output via `tee` log), and `simulation`. Server facts and the walkthrough language are read from the project's `docs/agents/coolify-server-update.md` (template in `references/project-config-template.md`); the skill asks for the language when none is configured. Reports are always English.
- `which-model`: added `/which-model subscriptions` to replace the locally saved active-provider list after subscriptions change.
- `which-model`: Claude (Anthropic subscription) re-added to the catalog as a third selectable path — Opus 5.5 for heavy work and as reviewer for everything when the subscription is active, Sonnet 5 as light escalation (and light/batch cover only when Claude is the only active path). Path precedence made explicit: light/batch stay on the measured flash models even with Claude active, so the 5-h Claude quota is reserved for heavy work and reviews. Claude rows are positioning-based (no τ-bench measured) and flagged for re-verification in refresh mode; subscription question and refresh vendor list extended accordingly.
- `which-model`: ChatGPT (OpenAI subscription) added as a fourth selectable path — GPT-6 Astra for heavy work and as reviewer when ChatGPT is active and Claude is not, GPT-6 Luna as light/batch cover only when ChatGPT is the only active path; Opus/Astra cross-review when both subscriptions are active. Rows carried over from the 2026-10-07 snapshot (verified against openai.com / developers.openai.com at the time), positioning-based and flagged for re-verification in refresh mode.

### Changed
- `update-packages`: unknown command-line options now fail (exit 2) instead of being ignored.
- `update-packages`: the `override-bounds` gate checks `pnpm --version` and fails on pnpm 11+ when overrides are still in `package.json`, where pnpm ignores them; previously it counted them as bounded and passed.
- `update-packages`: `--dry-run` and the default patch pass write a **Plan** report without success claims; the "Risk Level" line is gone. The peers gate is `passed` only when nothing is blocked, and `skipped` on a blocked major or a failed registry lookup. Audit fails on high/critical production vulnerabilities only (dev reported). Pre-commit runs lint-staged's commands without `--fix`/`--write` on one tracked file per glob and never stages. `SKILL.md` Step 5 removes overrides one at a time and checks `pnpm why` for exposed pins instead of deleting the lockfile; every override is bounded (`>=X <nextMajor`), including the examples in `SKILL.md` and `references/reference.md`; Step 9 runs `--verify` and moves sign-off to the PR. Report timestamps are `YYYY-MM-DD HH:MM:SS` (was a 24-hour time with an AM/PM suffix).
- Repo convention: tests for a skill's scripts live in `tests/<skill-name>/` at the repo root, outside the installed skill folder.
- `coolify-server-update`: added findings from a real full-update run — a full `apt upgrade` can trigger `keyboard-configuration` debconf dialogs unrelated to Docker/Coolify (confirm the pre-highlighted default on a headless server); driving the Coolify "Upgrade" dashboard button via browser automation can register the click server-side without the confirmation dialog rendering visibly, so verify via `docker inspect` before assuming it opened rather than re-clicking blindly; `ping` is explicitly disallowed for polling whether a server is back after a reboot (cloud providers commonly filter ICMP) in favour of retrying `ssh` or checking the status page; and the Workflow section now asks for a one- or two-sentence description plus risk level before each step, not only before state-changing ones.
- `coolify-server-update`: the update scope is no longer chosen blind at the start. Step 0 now only asks language, real run vs. simulation, and execution mode; a new read-only reconnaissance step (system state plus pending packages, Docker/kernel/glibc in scope, pending reboot flag, Coolify/Traefik versions) feeds an assessment step that rates the risk (low / medium / high / stop), recommends a scope, and states whether the snapshot is optional, recommended or required. The snapshot moved after the assessment; "check only" became "stop after the assessment". Steps renumbered (0–9), `apt update` classified as allowed without approval in cmux mode, report template and simulation extended accordingly.

### Fixed
- `matt-pocock-skills-patch`: `wontfix` tickets are hidden from the audit output.
- `matt-pocock-skills-patch`: `audit_github.py` compared issue state from the REST `sub_issues` endpoint (lowercase `closed`) against uppercase `CLOSED`, so closed decision tickets were misreported as frontier instead of dropped or flagged.
- `update-packages`: `SKILL.md` Step 1 told agents to move overrides from `pnpm-workspace.yaml` into `package.json` unconditionally. Since pnpm 11, the `pnpm` field of `package.json` is no longer read, so moved overrides were silently ignored. Step 1 (and the `pnpm audit --fix` notes in `SKILL.md` Step 6 and `references/reference.md`) now depend on the pnpm major: `pnpm-workspace.yaml` on 11+, `package.json` on 10 and earlier, never both.
- Install commands in the root `README.md` and every skill `README.md` used `--skill=<name>`, which `skills@1.7.0` silently ignores — so each install pulled every skill in this repo. Changed to `--skill <name>` and added a warning to the root install section.

## [0.5.0] - 2026-10-08

### Changed
- `which-model`: updated catalog to the current OpenCode palette — removed Claude (Opus/Sonnet), added Ling 3.0 Flash, DeepSeek V4 Pro, and Mimo V2.6 Flash; review rules, decision order, pricing, and τ-bench figures updated to match.

### Added
- `which-model`: automatic batch-tickets mode when the argument is a directory (e.g. a wayfinder `issues/` folder) - scans every ticket, sorts each into closed (dropped), "needs a human, not a model" (`ready-for-human`/`needs-triage`/`needs-info`, kept in the report but not classified), or open (classified and recommended), and reports one table grouped by recommended model. `Status` field detection handles both the plain (`Status:`) and markdown-bold (`**Status:**`) forms seen across real tickets.

## [0.4.0] - 2026-10-07

### Added
- `which-model` skill (`wip/`): recommends a model + effort/reasoning level for a task from a bundled catalog (`references/catalog.md`) covering Claude, OpenCode, ChatGPT and Gemini, each with a heavy and a light default pick, plus a cross-provider "Decision order" ranking (not per-subscription silos) with explicit rung-switch reasons, and a two-tier review policy (cross-model pairing for the common one-vendor+OpenCode case, a ranked fallback list otherwise, self-review as last resort). Four modes: default (work recommendation), `review` (review recommendation, same catalog branch regardless of the work's own weight class), `refresh` (re-verifies the catalog against current official sources via automatic web search per provider, asking the user only about a provider whose search comes up empty, then applies the diff on confirmation), and `help`. Only recommends from subscriptions the user has confirmed active (asked once, remembered in a git-ignored `state/subscriptions.local.md`), and accepts a task description or a path to a ticket file as its argument. Flags `--heavy`/`--light`/`--batch` and `--cheap`/`--critical` pin an axis instead of inferring it. Self-contained on purpose — no reference to any file outside the skill folder.
- `--backlog` on `/matt-pocock-skills-patch audit`: restricts the scan to map-less efforts (ticket collections); without arguments the scan now also includes those efforts (previously required a `map.md`).
- `--nr` as a short alias for `--no-resolved` on `/matt-pocock-skills-patch audit`.
- `help` mode on `/worktree-setup`: lists all modes with a one-line summary and points to the skill's `README.md` for detail. Read-only, no side effects.
- `worktree-setup`: `check` mode (`scripts/finish-check.sh`) reports, read-only, whether a linked worktree can be removed without losing work - uncommitted changes, commits not yet in the base branch (rebased copies count as merged), gitignored paths no manifest `link`/`build` entry covers, stash entries from the branch - and whether a fast-forward merge is possible.
- `worktree-setup`: `finish` mode walks through closing a worktree, each step only after confirmation: fast-forward merge, the check, then `git worktree remove` + `git branch -d` from the main checkout, or a hand-off to the tool that created the worktree. Never pushes, rebases, creates merge commits or forces anything.

### Changed
- `worktree-setup/README.md`: restructured the manifest-entry table and the mode descriptions (default/`check`/`finish`/`help`) into tables, replacing dense nested prose.
- `matt-pocock-skills-patch/README.md`: restructured the "How to run it" section into a command table, an `audit`-parameters table, and a numbered report-category list, replacing dense nested prose.
- `worktree-setup/README.md` and `matt-pocock-skills-patch/README.md`: converted every section label (`Why this exists`, `What it does`, `Modes`, `` `audit` parameters ``, `` `audit` report ``, `Install`, `Prerequisites`, ...) from inline bold text to proper `##` headings; added an `Install` passage (where missing) and a matching `Update` passage with the full `npx skills update` command, placed right before `Prerequisites`; added an "After install or update" table spelling out the manual follow-up step each requires (if any).

## [0.3.0] - 2026-09-26

### Added
- `worktree-setup` skill (`wip/`): restores gitignored state missing from a linked git worktree (local agent settings, venvs, `node_modules`, local data). The skill holds the logic (`scripts/setup.sh`); a project commits only a `.worktree-setup` manifest (`link <path>` to symlink to the main checkout, `build <marker> <command>` to run unless the marker exists). Without a manifest, it diffs gitignored paths against the main checkout (`scripts/missing-ignored.sh`), proposes link/build/skip per path, and writes one. Installed per project like any other skill; only projects that still gitignore `.agents/` need a global install.
- "Update an installed skill" section in root `README.md` documenting `npx skills update <name>`.
- Explicit `apply` mode on `/matt-pocock-skills-patch`, as a named alias for the no-argument default — makes both modes (`apply`, `wayfinder-unresolved`) equally discoverable without renaming the skill itself.
- "Why this exists" section in `matt-pocock-skills-patch/README.md` summarizing the core problem the patch layer solves.
- `help` mode on `/matt-pocock-skills-patch`: lists all modes with a one-line summary and points to the skill's `README.md` for detail. Read-only, no side effects.
- One-sentence "why" clause on the `matt-pocock-skills-patch` entry in root `README.md`'s bucket list, explaining why the patch exists (not just what it does).
- `wayfinder-unresolved` now reports a third category: `Type: task` tickets, created by mattpocock's own `to-tickets` skill, shown under a `TRIAGE` label with their raw triage status (`needs-triage`/`needs-info`/`ready-for-agent`/`ready-for-human`/`wontfix`, per the project's `docs/agents/triage-labels.md`) instead of being forced through wayfinder's own vocabulary.
- "Patch granularity" section in `SKILL.md`: a table of which patches are independently removable from a project today (only the audit script, Review/QA checklist, and code review model policy are; `Parked` status and the `Task:` field are fused into one `issue-tracker.md` replacement), plus two not-yet-built ways to split `Parked`/`Task:` apart (marker comments for manual removal, or a full true/false flag config read by `apply`).
- `--no-resolved` flag on `audit.py` (`audit [effort] [--no-resolved]`): drops `TRIAGE` tickets whose raw `Status:` is "resolved" from the report, cutting repeat-run noise from already-reviewed `to-tickets` tickets. Only affects the `TRIAGE` category — `FRONTIER`/`CLAIMED`/`BLOCKED`/`PARKED` and `NO-TASK` are unaffected.
- `references/issue-tracker.md`, `README.md`, `SKILL.md`, and `references/claude-md-snippet.md` now document a gap found via real-world use: `to-tickets` never writes the `Type:` line itself, so it has to be added by hand right after publishing, or its tickets misclassify as unknown-type wayfinder tickets and can show as `FRONTIER` even once merged.
- `references/issue-tracker.md` now documents this patch's accepted extension for closing a `task` ticket: overwrite its `Status:` line with `resolved` in place once verified done (`Type: task` already disambiguates it from a wayfinder decision, so the borrowed word causes no ambiguity), paired with `--no-resolved` to drop it from the audit report afterward. Moving/archiving the file instead was tried and rejected: a real-world dry run on a project with 75 finished task tickets needed 250+ path-reference fixes across the repo (`Task:` fields, wayfinder map "Decisions so far" links, prose citations) with no reliable way to guarantee every reference was found, since the path changing breaks anything that names it.

### Changed
- Root `README.md` install/update sections now recommend committing `.agents/` together with the `.claude/skills` symlinks and `skills-lock.json`, pinning the `skills` CLI version, and reviewing the diff after `update`, instead of gitignoring `.agents/` and restoring it via `npx skills experimental_install` (which fetches upstream HEAD rather than the locked state and never checks `computedHash`).
- Documented the versioning convention (SemVer + `CHANGELOG.md` + annotated tags) in `CLAUDE.md`.
- Clarified in root `README.md` and `matt-pocock-skills-patch/README.md` that `npx skills update` only refreshes the skill definition itself — skills that write copies into the target project (like `matt-pocock-skills-patch`) need re-invoking afterward to actually re-apply the refreshed content.
- Removed first-person ("my personal patches") phrasing from `SKILL.md` and root `README.md` — this content ships into other people's projects, not just the author's own.
- Sharpened the "never auto-commit" rule in `CLAUDE.md`: staging (`git add`) and unstaging are never done on their own initiative either, only together with an explicitly confirmed commit.
- Renamed the `wayfinder-unresolved` mode to `audit` (`/matt-pocock-skills-patch audit [effort]`), and its bundled script `scripts/wayfinder_unresolved.py` to `scripts/audit.py`, for a shorter command name.

### Fixed
- `wayfinder-unresolved` presentation instructions now explicitly forbid grouping/summarizing tickets into prose (e.g. "60+ resolved, not listed individually") — real-world use on a project with 80+ task tickets showed the agent collapsing most of them into a summary sentence and dropping their paths, once the list got long, despite the per-ticket format already being specified.
- `wayfinder-unresolved` presentation instructions (in `SKILL.md` and `references/claude-md-snippet.md`) now require keeping the issue number alongside the re-linked title, and the same for "blocked by" references — real-world use showed both silently dropping to bare numbers/names, making tickets hard to actually open.
- Same instructions now also require the ticket's actual relative file path, not just number + title — "re-link ... to its file" was implying it without ever saying to print the path, so real-world output had no way to actually open the file.
- Same instructions now also require the ticket's `Type:` (`research`/`prototype`/`grilling`/`task`) alongside number/title/path, e.g. `issue 03 (grilling) — claimed — Real Title (.scratch/<effort>/issues/03-real-title.md)`.
- `references/issue-tracker.md`'s `Task: done (no ticket)` semantics now require the evidence to name the actual artifact, not just "implemented directly in this ticket" with nothing to point at. Also adds an explicit prototype-is-throwaway distinction (real shipped code vs. disposable exploration) and a same-turn reminder to check the `Task:` field right when a `prototype`/`grilling` ticket's answer gets implemented inline — found missing during real-world use, where it silently didn't get set until pointed out.
- `wayfinder_unresolved.py` no longer mislabels `to-tickets`-created `Type: task` tickets as `FRONTIER`. Its regexes only matched wayfinder's plain `Status:`/`Type:` fields; `to-tickets` writes bold `**Status:**`/`**Type:**` fields carrying an unrelated triage vocabulary, which silently fell through to a fabricated `"open"`/`"?"` default and got labeled as if it were open wayfinder decision-work. The parser now recognizes both field formats, and `Type: task` tickets are reported separately (label `TRIAGE`) with their status shown verbatim, never relabeled with wayfinder's own vocabulary. `references/issue-tracker.md`, `SKILL.md`, `references/claude-md-snippet.md`, and this skill's `README.md` updated to match, plus a numbering-collision caveat (`to-tickets` and wayfinder share the same `.scratch/<slug>/issues/NN-*.md` path convention with no collision protection upstream).
- `audit.py`'s own docstring and `TASK_TYPE` comment still described the rejected "move to `issues/archive/`" convention as the only way to close a `task` ticket, left stale after that convention was dropped in favor of `Status: resolved` in place. Updated to match.

## [0.2.0] - 2026-09-19

### Added
- `matt-pocock-skills-patch/README.md`: skill-local documentation that travels with the skill into any project it's installed into.
- `wayfinder-unresolved [effort]` mode on `/matt-pocock-skills-patch`: runs the bundled audit script directly, without needing a hardcoded path written into the target project's `CLAUDE.md`.

### Changed
- `matt-pocock-skills-patch`'s supporting files moved into `references/` (read material) and `scripts/` (executable code) subfolders — new repo-wide skill folder convention, documented in `CLAUDE.md`.
- Root `README.md` is now the single bucket + skill index (nested list under `## Buckets`); removed the per-bucket `README.md` in favor of each skill's own `README.md`.
- `references/claude-md-snippet.md`'s wayfinder-unresolved section now points at the `wayfinder-unresolved` skill mode instead of a hardcoded script path.
- Filled in the real GitHub owner (`meludi`) in the install command in root `README.md`.

## [0.1.2] - 2026-09-19

### Fixed
- Removed a stale `templates/` path reference left over from the bucket restructuring in `matt-pocock-skills-patch`.

## [0.1.1] - 2026-09-19

### Fixed
- Quoted the `description` field in `matt-pocock-skills-patch/SKILL.md`'s YAML frontmatter to fix a parse error.

## [0.1.0] - 2026-09-19

### Added
- Initial skills repo structure (`skills/<bucket>/<name>/SKILL.md`, installable via `npx skills add`).
- `matt-pocock-skills-patch` skill in the `wip` bucket.
