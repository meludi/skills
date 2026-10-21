# matt-pocock-skills-patch

User-invoked. See [`SKILL.md`](./SKILL.md) for the full applying instructions.

## Why this exists

Vanilla wayfinder marks a ticket `resolved` once a decision is made — never "built". Nothing in the tracker surfaces a map where every ticket is resolved but the implementation never happened. It also has no status for "specified, but blocked on something outside any ticket" (API access, an environment to provision) — such tickets either clutter the frontier or get silently dropped. This patch adds a `Parked` status, a `Task:` follow-up field plus its audit script, an optional Review/QA checklist for maps that execute in-map, and a code-review model policy. Full reasoning and incidents: `SKILL.md`, "Why each patch exists".

## Dependency

[`mattpocock/skills`](https://github.com/mattpocock/skills) must already be installed in the target project (`wayfinder` / `setup-matt-pocock-skills`). This skill only patches what that flow set up — it does nothing on its own.

## What it does

Full-replaces `docs/agents/issue-tracker.md` with a patched version, and inserts a code-review model policy plus a wayfinder-audit-script pointer into `CLAUDE.md`.

| Addition | Meaning |
|---|---|
| `Parked` status | A ticket specified but blocked on something outside any ticket. |
| `Task:` field | Set manually, once a human has checked, on a resolved `grilling`/`prototype` ticket: `Task: issues/NN` (same-effort task ticket implements it), `Task: <effort>#NN` (task ticket in another effort), `Task: not needed - <reason>`, or `Task: done (no ticket) - <evidence>`. No line at all is the default — "resolved but not yet followed up". |
| Review/QA checklist | Optional addendum for wayfinder maps that execute in-map. |

## Modes

Same command, plain text arguments this skill's own `SKILL.md` parses, not separate registered commands, so no autocomplete for them.

| Command | Does |
|---|---|
| `/matt-pocock-skills-patch` or `... apply` | Apply/check the patches. Run once right after `/setup-matt-pocock-skills`, or any time later to check an existing project for missing patches. |
| `/matt-pocock-skills-patch audit [effort] [--no-resolved\|--nr] [--backlog]` | Read-only report of open wayfinder work, via the bundled `scripts/audit.py`. No project files touched. Params and report shape below. |
| `/matt-pocock-skills-patch help` | Read-only. Lists the three modes with a one-line summary each, points here for full detail. |

## `audit` parameters

| Param | Meaning |
|---|---|
| `effort` | One Wayfinder planning unit: a folder under `.scratch/<effort>/` holding a `map.md` plus its `issues/<NN>-<slug>.md` tickets, or a map-less ticket collection such as a backlog (see `references/issue-tracker.md`, "Wayfinding operations"). Optional — names one or more such folders to scope the scan to. Omitted → scans every effort under `.scratch/` that has a `map.md` or an `issues/` folder. |
| `--no-resolved` (alias `--nr`) | Drops `TRIAGE` tickets (category 3 below) whose raw `Status:` is `resolved` or `wontfix` from the report. `wontfix` means closed as out of scope. Does not affect the other two categories. |
| `--backlog` | Restricts the scan to efforts without a `map.md` (ticket collections, not wayfinder maps). |

## `audit` report

Three categories per effort, not a full task list. An effort with nothing open, nothing unreviewed, and no `task` tickets is omitted entirely.

1. **`FRONTIER`/`CLAIMED`/`BLOCKED`/`PARKED`** — `research`/`prototype`/`grilling` tickets whose own `Status:` isn't `resolved` yet.
2. **`NO-TASK`** — `resolved` tickets of `Type: grilling` or `Type: prototype` with no `Task:` field yet (resolved `research`/`task` tickets excluded from this check).
3. **`TRIAGE`** — `Type: task` tickets, created by mattpocock's own `to-tickets` skill. Shown with their raw status string verbatim — `to-tickets` uses its own 5-role vocabulary (`needs-triage`/`needs-info`/`ready-for-agent`/`ready-for-human`/`wontfix`, see `docs/agents/triage-labels.md` for the project's actual label strings) instead of this patch's `claimed`/`resolved`/`parked`.
   - None of the five roles mean "done". This patch's accepted extension: once a `task` ticket is verified done, overwrite its `Status:` line with `resolved` in place. Use `--no-resolved` (or `--nr`) to drop those from the report afterward.
   - `to-tickets`' own template never writes a `Type:` line — add `Type: task` to each ticket right after publishing, or it falls through to the wayfinder-unknown-type path and can be misreported as `FRONTIER`.

## Install

Per project.

```bash
npx skills@1.7.0 add meludi/skills --skill=matt-pocock-skills-patch -y
```

## Update

```bash
npx skills@1.7.0 update -p -y matt-pocock-skills-patch
```

## After install or update

| When | Do this |
|---|---|
| After install | Run `/matt-pocock-skills-patch` (`apply` mode) to apply the patches into the target project. |
| After `npx skills update` | Re-run `/matt-pocock-skills-patch` to re-apply the refreshed `docs/agents/issue-tracker.md` and `CLAUDE.md` content — `npx skills update` only refreshes this skill's own files, not those one-time copies. Safe to re-run: it checks for and preserves project-specific additions before overwriting. |

## Prerequisites

`/setup-matt-pocock-skills` must already have run in the target project (`docs/agents/` exists, with at least `triage-labels.md` and `domain.md`). Written specifically for the "local-markdown tracker" flavor of `docs/agents/issue-tracker.md`; other trackers (GitHub Issues, Linear) need manual adaptation — see `SKILL.md`.
