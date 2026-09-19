# matt-pocock-skills-patch

User-invoked. See [`SKILL.md`](./SKILL.md) for the full applying instructions.

**Dependency**: requires [`mattpocock/skills`](https://github.com/mattpocock/skills) installed in the target project, specifically its `wayfinder` / `setup-matt-pocock-skills` flow. This skill only patches what that flow already set up — it does nothing on its own.

**What it does**: full-replaces `docs/agents/issue-tracker.md` with a patched version — adds a `Parked` ticket status, and a `Task:` follow-up field on resolved `grilling`/`prototype` tickets. A `resolved` ticket in vanilla wayfinder only means "the decision was made", not "it was built" — the `Task:` field closes that gap by recording, once a human has actually checked, one of: `Task: issues/NN` (a same-effort task ticket implements it), `Task: <effort>#NN` (a task ticket in another effort implements it), `Task: not needed - <reason>`, or `Task: done (no ticket) - <evidence>`. No `Task:` line at all is the default and the real signal — "resolved but not yet followed up" — and it's always set manually, never inferred. Also inserts a code-review model policy and a wayfinder-audit-script pointer into `CLAUDE.md`, and optionally offers a Review/QA checklist block for wayfinder maps that execute in-map.

**How to run it**: two modes on the same command —
- `/matt-pocock-skills-patch` — apply/check the patches. Run once right after `/setup-matt-pocock-skills` on a new project, or any time later to check an existing project for missing patches.
- `/matt-pocock-skills-patch wayfinder-unresolved [effort]` — audit mode: runs the bundled `scripts/wayfinder_unresolved.py` and reports open wayfinder work, without touching any project files. An **effort** is one Wayfinder planning unit: a folder under `.scratch/<effort>/` holding a `map.md` plus its `issues/<NN>-<slug>.md` tickets (see `references/issue-tracker.md`, "Wayfinding operations"). `[effort]` names one or more of these folders to scope the scan to; scans every effort under `.scratch/` if omitted. Reports, per effort, two things — not a full task list:
  1. tickets whose `Status:` isn't `resolved` yet, labeled `FRONTIER`/`CLAIMED`/`BLOCKED`/`PARKED`;
  2. `resolved` tickets of `Type: grilling` or `Type: prototype` that have no `Task:` field yet, labeled `NO-TASK` (resolved `research`/`task` tickets are excluded from this check).

  An effort with nothing open and nothing unreviewed is omitted from the output entirely.

**Prerequisites**: `/setup-matt-pocock-skills` must already have run in the target project (`docs/agents/` exists, with at least `triage-labels.md` and `domain.md`). Written specifically for the "local-markdown tracker" flavor of `docs/agents/issue-tracker.md`; other trackers (GitHub Issues, Linear) need manual adaptation — see `SKILL.md`.
