# matt-pocock-skills-patch

User-invoked. See [`SKILL.md`](./SKILL.md) for the full applying instructions.

## Why this exists

Vanilla wayfinder marks a ticket `resolved` once a decision is made — never "built". Nothing in the tracker surfaces a map where every ticket is resolved but the implementation never happened. It also has no status for "specified, but blocked on something outside any ticket" (API access, an environment to provision) — such tickets either clutter the frontier or get silently dropped. This patch adds a `Parked` status, a `Task:` follow-up field plus its audit script, an optional Review/QA checklist for maps that execute in-map, a commit message ticket/ADR citation convention, and a code-review model policy. Full reasoning and incidents: `SKILL.md`, "Why each patch exists".

## Dependency

[`mattpocock/skills`](https://github.com/mattpocock/skills) must already be installed in the target project (`wayfinder` / `setup-matt-pocock-skills`). This skill only patches what that flow set up — it does nothing on its own.

## What it does

Maintains a marked section of `docs/agents/issue-tracker.md` for the target
tracker flavor (local-markdown or GitHub Issues), preserving project settings
outside it. Separate marked sections in `CLAUDE.md` hold an unverified project
reviewer preference, an audit pointer, and optional commit citations. The source
skill repository owns shared rules; the target project owns settings and explicit
exceptions. First application reconciles existing content; re-application shows
the proposed diff and asks about unexplained edits or conflicts. See `SKILL.md`
for migration and marker checks.

| Addition | Local-markdown | GitHub |
|---|---|---|
| `Parked` status | `Status: parked` line on the ticket file | `wayfinder:parked` label on the issue, plus a comment naming the trigger condition |
| `Task:` field | Set manually, once a human has checked, on a resolved `grilling`/`prototype` ticket: `Task: issues/NN`, `Task: <effort>#NN`, `Task: not needed - <reason>`, or `Task: done (no ticket) - <evidence>`. No line at all is the default — "resolved but not yet followed up". | Same four forms, posted as a `Task: ...` comment on the closed issue instead of a file field (`Task: #NN`, `Task: <owner>/<repo>#NN`, ...). No comment at all is the same default. |
| Task-ticket marker | `Type: implementation` line, added to every `to-tickets`-created ticket | `implementation` label, added to every `to-tickets`-created issue |
| Review/QA checklist | Optional addendum for wayfinder maps that execute in-map — identical text and trigger in both flavors (see `references/review-qa-block.md`) | |
| Commit message citation | `(<feature>#NN)` / `(ADR-NNNN)` in the subject line, optional | `(#NN)` / `(<owner>/<repo>#NN)` / `(ADR-NNNN)`, optional — no feature-qualifier needed, GitHub issue numbers are already unique per repo |

## Classification compatibility

Wayfinder prerequisites keep `Type: task` / `wayfinder:task` and add `Purpose: prerequisite` after intent is confirmed. Implementation uses the separate markers above. Legacy ambiguous or conflicting classifications appear as `REVIEW` and make the audit incomplete; preserve file paths, issue numbers, and `Task:` links when migrating. See the tracker references for the full contract.

## Modes

Same command, plain text arguments this skill's own `SKILL.md` parses, not separate registered commands, so no autocomplete for them.

| Command | Does |
|---|---|
| `/matt-pocock-skills-patch` or `... apply` | Apply/check the patches. Run once right after `/setup-matt-pocock-skills`, or any time later to check an existing project for missing patches. |
| `/matt-pocock-skills-patch audit [effort\|map#] [--no-resolved\|--nr] [--backlog]` | Read-only report of open wayfinder work, via the bundled `scripts/audit.py` (local-markdown) or `scripts/audit_github.py` (GitHub) — picked by detecting the target project's tracker flavor. No project files touched. Params and report shape below. |
| `/matt-pocock-skills-patch help` | Read-only. Lists the three modes with a one-line summary each, points here for full detail. |

## `audit` parameters

| Param | Meaning |
|---|---|
| `effort` (local-markdown only) | One Wayfinder planning unit: a folder under `.scratch/<effort>/` holding a `map.md` plus its `issues/<NN>-<slug>.md` tickets, or a map-less ticket collection such as a backlog (see `references/issue-tracker.md`, "Wayfinding operations"). Optional — names one or more such folders to scope the scan to. Omitted → scans every effort under `.scratch/` that has a `map.md` or an `issues/` folder. |
| `map#` (GitHub only) | One or more `wayfinder:map`-labelled issue numbers to scope the scan to. Omitted → scans every open `wayfinder:map` issue and also lists the backlog: every issue that is neither a map nor a sub-issue of one (`BACKLOG` lines, raw triage label or `closed`). With `map#` the backlog is skipped. |
| `--no-resolved` (alias `--nr`) | Drops `TRIAGE` and `BACKLOG` tickets (category 3 below) that are done — local-markdown: raw `Status:` is `resolved` or `wontfix`; GitHub: closed, or labelled `wontfix` — from the report. `wontfix` means closed as out of scope. Does not hide planning, follow-up, or classification-review results. |
| `--backlog` (local-markdown only) | Restricts the scan to efforts without a `map.md` (ticket collections, not wayfinder maps). GitHub has no such flag; its map-less issues are always listed in the `BACKLOG` section of the no-argument scan. |

## `audit` report

GitHub audits fetch all pages of maps, children, blockers, and follow-up comments. Failed or malformed responses appear as `UNKNOWN`; other available results remain visible, but the overall audit is `INCOMPLETE` and exits 1. Unknown dependencies do not qualify as `FRONTIER`. A complete audit exits 0. Unsupported APIs require manual inspection.

Four categories per effort/map, not a full task list. An effort/map with nothing open, nothing unreviewed, and no task tickets is omitted entirely.

1. **`FRONTIER`/`CLAIMED`/`BLOCKED`/`PARKED`** — `research`/`prototype`/`grilling` and confirmed prerequisite `task` tickets (local) or `wayfinder:research`/`wayfinder:prototype`/`wayfinder:grilling`-labelled issues (GitHub) that aren't resolved yet (local: own `Status:` isn't `resolved`; GitHub: not closed).
2. **`NO-TASK`** — resolved/closed tickets of type `grilling` or `prototype` with no `Task:` field (local) or `Task:` comment (GitHub) yet (resolved `research`/task tickets excluded from this check).
3. **`TRIAGE`** — `Type: implementation` tickets (local) or `implementation`-labelled issues (GitHub), created by mattpocock's own `to-tickets` skill. Shown with their raw status string/label verbatim — `to-tickets` uses its own 5-role vocabulary (`needs-triage`/`needs-info`/`ready-for-agent`/`ready-for-human`/`wontfix`, see `docs/agents/triage-labels.md` for the project's actual label strings) instead of this patch's `claimed`/`resolved`/`parked`.
   - None of the five roles mean "done". Local-markdown's accepted extension: once an implementation ticket is verified done, overwrite its `Status:` line with `resolved` in place. GitHub needs no such extension — its native closed state already means "done". Use `--no-resolved` (or `--nr`) to drop those from the report afterward.
   - `to-tickets`' own template never writes the marker itself — add `Type: implementation` (local) or the `implementation` label (GitHub) to each ticket right after publishing. Missing markers now require classification review.

4. **`REVIEW`/`UNKNOWN`** — ambiguous legacy or conflicting types and unavailable required data. These remain visible, including closed legacy tickets with `--no-resolved`; the audit exits 1 until resolved.

## Install

Per project.

```bash
npx skills@1.7.0 add meludi/skills --skill matt-pocock-skills-patch -y
```

## Update

```bash
npx skills@1.7.0 update -p -y matt-pocock-skills-patch
```

## After install or update

| When | Do this |
|---|---|
| After install | Run `/matt-pocock-skills-patch` (`apply` mode) to apply the patches into the target project. |
| After `npx skills update` | Re-run `/matt-pocock-skills-patch` to review and refresh its managed sections — the update only refreshes the installed skill, not project copies. Unmarked legacy content needs reconciliation first; project settings outside managed sections are preserved. |

## Prerequisites

`/setup-matt-pocock-skills` must already have run in the target project (`docs/agents/` exists, with at least `triage-labels.md` and `domain.md`). Supports the "local-markdown" and "GitHub Issues" flavors of `docs/agents/issue-tracker.md` (detected automatically); other trackers (Linear, ...) need manual adaptation — see `SKILL.md`.
