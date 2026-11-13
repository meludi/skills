---
name: matt-pocock-skills-patch
description: "Apply a patch layer on top of mattpocock/skills to a project - a tracker doc (local-markdown or GitHub Issues) with Parked status and a manual Task: follow-up field, an optional Review/QA checklist addendum, a commit message ticket/ADR citation convention, and the code-review model policy. Three modes: `apply` (default, also runs with no argument), `audit [effort|map#]` to report open wayfinder work via a bundled script, and `help` to list modes. Use after /setup-matt-pocock-skills on a new project, to check an existing project for missing patches, or to run the unresolved-tickets audit."
user-invocable: true
allowed-tools: Bash Read Edit Write Glob Grep
---

# Matt Pocock Skills Patch

This is **not** part of `mattpocock/skills`. It's a portable layer
of fixes/extensions on top of it, born from real gaps found while running
wayfinder on a real, long-running project (see the "Why each patch exists"
section below for the concrete incidents). Never edit the pinned skill
files (`.agents/skills/*`, `.claude/skills/<name>/SKILL.md` symlinks into
it) to apply any of this — it belongs in project-local files instead,
exactly the way this skill writes it.

## Modes

- `/matt-pocock-skills-patch` or `/matt-pocock-skills-patch apply` — apply/check
  the patches. Continue below.
- `/matt-pocock-skills-patch audit [effort|map#] [--no-resolved|--nr] [--backlog]` — audit mode, read-only:
  detect the target project's tracker flavor first (see "Detecting the tracker
  flavor" below), then run the matching script with the target project's root
  as the working directory, and report the results, skipping everything else
  in this file.
  - **Local markdown**: `scripts/audit.py [effort] [--no-resolved|--nr] [--backlog]`.
    The no-argument scan covers every effort with a `map.md` or an `issues/`
    folder — so a ticket collection (a backlog without a map) is included;
    `--backlog` restricts it to exactly those map-less efforts. Tickets are
    files: `.scratch/<effort>/issues/NN-<slug>.md`.
  - **GitHub**: `scripts/audit_github.py [map# ...] [--no-resolved|--nr]` (no
    `--backlog` flag). The no-argument scan covers every open `wayfinder:map`
    issue plus a `BACKLOG` section: every issue that is neither a map nor a
    sub-issue of one (`[BACKLOG ]` lines, shown with the raw triage label or
    `closed`). With `map#` arguments the backlog is skipped. Tickets are GitHub issues, referenced as
    `#NN`. The script fetches all pages. An unavailable API or malformed response
    produces `UNKNOWN` and an overall `INCOMPLETE` report with exit 1. Present
    available results together with those gaps; unknown dependencies never mean
    a ticket is startable. Missing APIs require manual inspection, not an empty
    result. A complete audit exits 0.
  - Both scripts report the planning, implementation, follow-up, and classification-review categories (see their own docstrings
    for the exact shape, not a full ticket list). Re-link every reported
    ticket to its real title and identity rather than pasting the script's
    raw output: local flavor — `issue 03 (grilling) — claimed — Real Title
    (.scratch/<effort>/issues/03-real-title.md)`, keeping the `Type:`
    and file path, per wayfinder's "refer by name" convention; GitHub flavor
    — `issue #42 (grilling) — claimed — Real Title`, keeping the
    `wayfinder:<type>` label. **One line per ticket, always** — never group,
    summarize, or collapse several tickets into prose (e.g. "60+ resolved,
    not listed individually"), no matter how many the script reports; a long
    list is the correct output for a project with a lot of open/tracked
    work, not a signal to compress it. Any "blocked by" reference gets the
    same treatment — `blocked by issue 02` / `blocked by issue #17`, never a
    bare number (type and path are optional there, the number is not).
    `Type: implementation` tickets / `implementation`-labelled issues (labeled
    `TRIAGE` in the script's output) are **not** wayfinder decisions — never
    relabel them FRONTIER/CLAIMED/BLOCKED/PARKED. Present their status
    exactly as the script prints it (the project's own raw triage label,
    e.g. `ready-for-agent`, or `closed`), never inventing or guessing a label
    for it. If `docs/agents/triage-labels.md` exists in the target project,
    cross-check it to translate a canonical triage role name to the
    project's actual (possibly renamed) label string when explaining a
    `TRIAGE` ticket to the user — but always show the raw string alongside
    that translation, never silently substitute one for the other.
    `--no-resolved` (alias `--nr`) drops `TRIAGE` and `BACKLOG` tickets that are done
    (local: raw `Status: resolved`/`wontfix`; GitHub: closed, or labelled
    `wontfix`) from the report once they're no longer interesting on repeat
    runs — local flavor marks "done" by overwriting the ticket's `Status:`
    line in place (see `references/issue-tracker.md`, "Implementation operations", for why moving/archiving the file instead was tried and
    rejected); GitHub flavor needs no such borrowed vocabulary, since its
    native closed state already means "done". The flag does not hide planning, follow-up, or classification-review results.
  - Confirmed prerequisites (`Type: task` / `wayfinder:task` plus `Purpose: prerequisite`) remain planning work. Unconfirmed legacy or conflicting markers appear as `REVIEW`; inspect intent and reclassify in place using the tracker reference. Both `REVIEW` and `UNKNOWN` make the audit incomplete.
- `/matt-pocock-skills-patch help` — read-only, no side effects. Print this list
  of modes with a one-line summary of what each does, and point to this skill's
  own `README.md` for the full detail (what gets written where, prerequisites,
  the `Task:` field semantics). Skip everything else in this file.

## Prerequisites

This patch assumes `setup-matt-pocock-skills` has already been run in the
target project (i.e. `docs/agents/` exists, with at least
`triage-labels.md` and `domain.md`). If it hasn't, tell the user to run
`/setup-matt-pocock-skills` first and stop here.

This patch supports two tracker flavors: **local-markdown** (tickets as
files under `.scratch/<feature>/`) and **GitHub Issues**. If the target
project uses a third tracker (Linear, ...), the `Parked` and `Task:` field
patches don't transfer directly — they need a native equivalent (a label,
a custom field) - work that out with the user rather than silently
skipping or guessing.

### Detecting the tracker flavor

Read the first heading of the target project's `docs/agents/issue-tracker.md`:
`# Issue tracker: Local Markdown` → local-markdown flavor; `# Issue tracker:
GitHub` → GitHub flavor. Anything else is the third-tracker case above. Every
step and script choice below that says "per flavor" branches on this.

## What this applies

Read every file under this skill's own `references/` and `scripts/`
subfolders before writing anything, so you're copying current content, not
a stale mental summary.

Before any project write, inspect patch markers in both `docs/agents/issue-tracker.md`
and `CLAUDE.md`. Duplicate, unmatched, or nested markers stop the whole application
without writes until reconciled. This preflight does not provide rollback for
later failures; report any partial application.

### 1. `docs/agents/issue-tracker.md` — managed section and project conventions

Use `references/issue-tracker.md` (local-markdown) or
`references/issue-tracker-github.md` (GitHub) as the source of the shared tracker
contract. Keep the project's title and tracker-specific settings outside a
managed section delimited by:

```markdown
<!-- matt-pocock-skills-patch:tracker:start -->
> Shared tracker contract from the `matt-pocock-skills-patch` skill.
> Change the original skill repository and update the installation before
> re-applying; do not edit an installed skill copy. Keep project settings
> outside this section. Re-application updates only this section.

<matching reference content, excluding its top-level title>
<!-- matt-pocock-skills-patch:tracker:end -->
```

On first application, reconcile existing shared rules with the reference and
show the proposed migration before writing. Move project settings (tracker
paths, PR-triage flag, extra conventions) outside the section, preserving their
meaning; do not leave duplicate shared rules outside it. Project settings may
specialize reference defaults, but a conflicting behavioral rule needs an explicit
user decision before replacement. Record any approved exception outside the
section and identify the shared rule it overrides.

On re-application, preserve everything outside the section. Compare its current
content with the new reference. An identical section needs no write or replacement
question; report it unchanged. Show any proposed diff; ask about unexplained
local edits or conflicts rather than discarding them. Duplicate, unmatched, or
nested markers stop the update until reconciled. If the file is missing, create
it with the detected title and managed section. Resolve the currently invoked
skill's actual location; never assume a global installation path.

### 2. The audit script — stays here, nothing to copy

This skill's `scripts/audit.py` (local-markdown) and `scripts/audit_github.py`
(GitHub) stay here and never get copied into the target project — the right
one for the detected flavor is reached by asking this same skill for
`audit [effort|map#]` (see above), not by a path written anywhere else. One
installed copy of this skill serves every project, in both flavors.

### 3. `CLAUDE.md` — insert under `## Agent skills`

Read this skill's `references/claude-md-snippet.md` and insert its
`### Code review model policy` subsection, plus the `### Wayfinder
unresolved-tickets overview` variant matching the detected flavor (the file
carries one variant per flavor — use the matching one, not both), under the
project's `CLAUDE.md` `## Agent skills` heading (create the heading if it
doesn't exist yet). Leave identical subsections unchanged, including unmarked
legacy subsections; adding markers to legacy content is a proposed migration.
For differing existing or equivalent subsections, show the difference and ask
whether to replace or retain the project choice. Never insert a duplicate.

Wrap inserted subsections in their own paired markers using the same format:
`matt-pocock-skills-patch:code-review`, `matt-pocock-skills-patch:audit`, and
`matt-pocock-skills-patch:commit-citations` (step 5). Keep project rules outside
these sections; use the same migration, conflict, and marker checks as step 1.

The snippet offers `opus` as an unverified project preference, not an assessed
quality floor. Confirm that choice with the user before inserting it; do not
infer availability or review suitability from the name. See the snippet for the
boundary with `which-model` recommendations.

### 4. Review/QA checklist — offer, don't force

This one is **not** written automatically, and transfers between flavors
unchanged — it's a procedural rule about ticket bodies, not a tracker
feature. Ask the user: does this project have (or will it have) a
wayfinder map that overrides "Plan, don't do" — i.e. carries implementation into
the map itself, rather than staying pure decisions? Confirmed prerequisite
`task` tickets remain planning work; implementation uses its own marker. If
yes, show them this skill's `references/review-qa-block.md` and ask
whether they want it added to that map's `## Notes` (local-markdown:
`map.md`'s `## Notes`; GitHub: the map issue's body, under its own `##
Notes`). If the project's documentation language isn't English, translate
the checklist text to match before inserting it (the template itself is a
reference for the semantics, not a copy-paste demand).

### 5. `CLAUDE.md` — commit message ticket/ADR citation, under `## Git & Commits`

Read this skill's `references/commit-citation-snippet.md` and insert the
variant matching the detected flavor (the file carries one variant per
flavor — use the matching one, not both). Copy only the citation paragraph,
omitting the variant heading and selection note, under the project's `CLAUDE.md`
`## Git & Commits` heading (create the heading if it doesn't exist yet,
right after the project's own commit-message rules if any). Use step 3's
unchanged-content and migration rules for existing or equivalent subsections;
never insert a duplicate.

## Why each patch exists

Keep this section when explaining the patch to a user — it's the
justification for departing from `mattpocock/skills`' vanilla behaviour,
and matters when someone asks "why isn't this just upstream wayfinder."

- **`Parked` status**: `mattpocock/skills`' `wayfinder` has no notion of
  "already sharply specified, but blocked on something outside any
  ticket" (a person to sign up for API access, an environment to
  provision, a real-world event to occur). Without it, such tickets
  either clutter the frontier (someone tries to work them and can't) or
  get silently left out of the map (loses the fact that they're actually
  fully specified already).
- **`Task:` field**: wayfinder's own model deliberately separates
  "decided" (a resolved `grilling`/`prototype` ticket) from "built" (a
  separate `to-tickets`/`to-spec` step, with its own tracker entries that
  never have to reference back). Across a project with many maps over
  months, this means a fully "resolved" map can still have live decisions
  that were never picked up for implementation, with **no way to tell**
  short of manually checking the actual codebase against every ticket. A
  concrete example: a whole map reached its destination (a spec + ADR),
  every one of its tickets resolved - and the spec was never implemented,
  with nothing in the tracker surfacing that fact.
  The `Task:` field closes this without forcing wayfinder to build task
  tickets automatically (which would violate "Plan, don't do" for maps
  that are genuinely decision-only) - it's a manually-set record of
  "checked, and here's what I found," never an automated inference (a
  citation-matching heuristic was tried and rejected: too many false
  positives on decisions that never needed code, and false negatives on
  code that shipped without citing its ticket).
- **`audit.py` / `audit_github.py`** (reached via `audit [effort|map#]`):
  makes both of the above actually queryable at a glance ("what's still
  open, across every map, after weeks away") instead of requiring a manual
  walk through every map file or issue.
- **Review/QA checklist**: only relevant for maps using the
  execution-in-map override wayfinder already supports (implementation
  living inside the map's own `issues/` folder or linked as a sub-issue,
  per step 4 above). Pulled from a real incident: such a ticket got marked
  resolved before its live/manual verification had actually run, because
  "resolved" was read as "code compiles" rather than "verified done." A
  checklist that must be fully ticked before marking delivered code complete
  closes that gap.
- **Code review model policy**: an explicitly unverified project preference for
  `/code-review` (opus for its Standards/Spec sub-agents), independent of
  whatever model is driving the implementing session - not a wayfinder
  concern specifically, but small and generic enough to travel with this
  same patch set.
- **Commit message ticket/ADR citation**: makes `git log` itself a second
  index into "what was this decision/ticket actually for" without opening
  the tracker - a one-line, optional citation in the subject (`(#NN)` /
  `(<feature>#NN)`, `(ADR-NNNN)`) pointing the other way from the `Task:`
  field/comment, which points from the ticket to the code. Pulled from a
  working convention in a sibling project (passpunkt), not a new idea -
  this patch just gives it a GitHub-flavor equivalent and ships it
  alongside the other tracker conventions.

## Patch granularity

Not every patch below is independently removable from a project today.
This is the actual state, not an aspiration - useful when someone wants to
back one specific patch out of a project without the others.

| Patch | Where it lives | Independently removable today? |
| --- | --- | --- |
| `Parked` status | managed tracker section in `docs/agents/issue-tracker.md`, sourced from the matching flavor reference | **No** - shares a managed section with classification and `Task:` rules |
| `Task:` field/comment | same section as above, per flavor | **No** - same reason |
| `audit` script + its `TRIAGE` reporting | `scripts/audit.py` (local) / `scripts/audit_github.py` (GitHub), plus its own `SKILL.md` mode and `CLAUDE.md` subsection | **Yes** - its own file(s) and its own `CLAUDE.md` subsection |
| Review/QA checklist | `references/review-qa-block.md` (shared, both flavors) | **Yes** - already opt-in, never written automatically (see step 4 above) |
| Code review model policy | its own `CLAUDE.md` subsection | **Yes** - already its own subsection, offered/replaced independently of the audit-script one (see step 3 above) |
| Commit message ticket/ADR citation | `references/commit-citation-snippet.md`, its own `CLAUDE.md` subsection under `## Git & Commits` | **Yes** - its own file and subsection, under a different heading than the other `CLAUDE.md` insertions (see step 5 above) |

The tracker marker separates shared rules from project settings; it does not
make `Parked`, classification, and `Task:` independently removable. Removing one
requires reconciling the matching reference and audit contract first. There is
no per-feature flag system or automatic merge engine; these are agent-executed
migration instructions.

## After applying

Report back to the user exactly what was written/changed/skipped, file by
file - this mirrors what `setup-matt-pocock-skills` itself would do, and
lets them spot-check before committing.
