# matt-pocock-skills-patch

User-invoked. See [`SKILL.md`](./SKILL.md) for the full applying instructions.

**Why this exists**: vanilla wayfinder marks a ticket `resolved` the moment a decision is made — that only means "decided", never "built". On a project with many maps over months, this is a blind spot: a whole map can reach its destination (every ticket resolved) while the actual implementation never happened, with nothing in the tracker surfacing that gap short of manually checking the codebase against every ticket. Vanilla wayfinder also has no way to mark a ticket "already sharply specified, but blocked on something outside any ticket" (a person to sign up for API access, an environment to provision) — such tickets either clutter the frontier or get silently dropped. This patch layer closes both gaps (`Parked` status, `Task:` field + its audit script), plus a Review/QA checklist for maps that execute in-map and a code-review model policy. See `SKILL.md`'s "Why each patch exists" for the full reasoning, including the incident behind each one.

**Dependency**: requires [`mattpocock/skills`](https://github.com/mattpocock/skills) installed in the target project, specifically its `wayfinder` / `setup-matt-pocock-skills` flow. This skill only patches what that flow already set up — it does nothing on its own.

**What it does**: full-replaces `docs/agents/issue-tracker.md` with a patched version — adds a `Parked` ticket status, and a `Task:` follow-up field on resolved `grilling`/`prototype` tickets. A `resolved` ticket in vanilla wayfinder only means "the decision was made", not "it was built" — the `Task:` field closes that gap by recording, once a human has actually checked, one of: `Task: issues/NN` (a same-effort task ticket implements it), `Task: <effort>#NN` (a task ticket in another effort implements it), `Task: not needed - <reason>`, or `Task: done (no ticket) - <evidence>`. No `Task:` line at all is the default and the real signal — "resolved but not yet followed up" — and it's always set manually, never inferred. Also inserts a code-review model policy and a wayfinder-audit-script pointer into `CLAUDE.md`, and optionally offers a Review/QA checklist block for wayfinder maps that execute in-map.

**How to run it**: three modes on the same command — plain text arguments this skill's own `SKILL.md` parses, not separate registered commands, so no autocomplete for them.

| Command | Does |
|---|---|
| `/matt-pocock-skills-patch` or `... apply` | Apply/check the patches. Run once right after `/setup-matt-pocock-skills`, or any time later to check an existing project for missing patches. |
| `/matt-pocock-skills-patch audit [effort] [--no-resolved\|--nr]` | Read-only report of open wayfinder work, via the bundled `scripts/audit.py`. No project files touched. Params and report shape below. |
| `/matt-pocock-skills-patch help` | Read-only. Lists the three modes with a one-line summary each, points here for full detail. |

**`audit` parameters**

| Param | Meaning |
|---|---|
| `effort` | One Wayfinder planning unit: a folder under `.scratch/<effort>/` holding a `map.md` plus its `issues/<NN>-<slug>.md` tickets (see `references/issue-tracker.md`, "Wayfinding operations"). Optional — names one or more such folders to scope the scan to. Omitted → scans every effort under `.scratch/`. |
| `--no-resolved` (alias `--nr`) | Drops `TRIAGE` tickets (category 3 below) whose raw `Status:` is `resolved` from the report. Does not affect the other two categories. |

**`audit` report** — three categories per effort, not a full task list. An effort with nothing open, nothing unreviewed, and no `task` tickets is omitted entirely.

1. **`FRONTIER`/`CLAIMED`/`BLOCKED`/`PARKED`** — `research`/`prototype`/`grilling` tickets whose own `Status:` isn't `resolved` yet.
2. **`NO-TASK`** — `resolved` tickets of `Type: grilling` or `Type: prototype` with no `Task:` field yet (resolved `research`/`task` tickets excluded from this check).
3. **`TRIAGE`** — `Type: task` tickets, created by mattpocock's own `to-tickets` skill. Shown with their raw status string verbatim — `to-tickets` uses its own 5-role vocabulary (`needs-triage`/`needs-info`/`ready-for-agent`/`ready-for-human`/`wontfix`, see `docs/agents/triage-labels.md` for the project's actual label strings) instead of this patch's `claimed`/`resolved`/`parked`, so it isn't forced through wayfinder's own labels.
   - None of the five roles mean "done". This patch's accepted extension: once a `task` ticket is actually verified done, overwrite its `Status:` line with `resolved` in place (`Type: task` already disambiguates it from a wayfinder decision, so the borrowed word causes no confusion). Use `--no-resolved` (or `--nr`) to drop those from the report once they're no longer interesting.
   - `to-tickets`' own template never writes a `Type:` line at all — add `Type: task` to each ticket right after publishing, or it falls through to the wayfinder-unknown-type path and can be misreported as `FRONTIER` even once merged.

**Prerequisites**: `/setup-matt-pocock-skills` must already have run in the target project (`docs/agents/` exists, with at least `triage-labels.md` and `domain.md`). Written specifically for the "local-markdown tracker" flavor of `docs/agents/issue-tracker.md`; other trackers (GitHub Issues, Linear) need manual adaptation — see `SKILL.md`.

**After `npx skills update matt-pocock-skills-patch`**: that only refreshes this skill's own files. It does **not** touch what was already written into the target project (`docs/agents/issue-tracker.md`, the `CLAUDE.md` subsections) — those are one-time copies, not live references. Re-run `/matt-pocock-skills-patch` afterward to actually re-apply the refreshed content (it checks for and preserves project-specific additions before overwriting, so re-running is safe).
