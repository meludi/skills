---
name: matt-pocock-skills-patch
description: Apply my personal patches on top of mattpocock/skills to a project - a local-markdown tracker doc with Parked status and a manual Task: follow-up field, a wayfinder-unresolved audit script, an optional Review/QA checklist addendum, and the code-review model policy. Use after `/setup-matt-pocock-skills` on a new project, or to check an existing project for missing patches.
user-invocable: true
allowed-tools: Bash Read Edit Write Glob Grep
---

# Matt Pocock Skills Patch

This is **not** part of `mattpocock/skills`. It's a personal, portable layer
of fixes/extensions on top of it, born from real gaps found while running
wayfinder on a real, long-running project (see the "Why each patch exists"
section below for the concrete incidents). Never edit the pinned skill
files (`.agents/skills/*`, `.claude/skills/<name>/SKILL.md` symlinks into
it) to apply any of this — it belongs in project-local files instead,
exactly the way this skill writes it.

## Prerequisites

This patch assumes `setup-matt-pocock-skills` has already been run in the
target project (i.e. `docs/agents/` exists, with at least
`triage-labels.md` and `domain.md`). If it hasn't, tell the user to run
`/setup-matt-pocock-skills` first and stop here.

This patch is written for the **local-markdown tracker** flavor
(`docs/agents/issue-tracker.md` naming "Local Markdown", tickets as files
under `.scratch/<feature>/`). If the target project uses a different
tracker (GitHub Issues, Linear, ...), the `Parked` and `Task:` field
patches don't transfer directly — they need a native equivalent (a label,
a custom field) - work that out with the user rather than silently
skipping or guessing.

## What this applies

Read every file in this skill's own directory (alongside this `SKILL.md`)
before writing anything, so you're copying current content, not a stale
mental summary.

### 1. `docs/agents/issue-tracker.md` — full replacement, not a diff

Copy this skill's `issue-tracker.md` over the project's existing
`docs/agents/issue-tracker.md`, prefixed with this maintenance note right
after the `# Issue tracker: Local Markdown` title:

```markdown
> Maintained by the `matt-pocock-skills-patch` skill
> (`~/.claude/skills/matt-pocock-skills-patch/`). To change anything below,
> edit that skill's `issue-tracker.md` and re-run the skill here
> — don't hand-edit this file, the next re-run will overwrite it.
```

Before overwriting, check the existing file for anything project-specific
that isn't in the template (a customized tracker path, extra conventions
someone added) and preserve it by merging rather than blindly clobbering.
If the file doesn't exist yet, just write it (with the note).

### 2. The audit script — reference, don't copy

This skill's `wayfinder_unresolved.py` stays here. Do **not** copy it
into the target project. Instead, add one line to the `CLAUDE.md` snippet
(step 3) that tells future sessions to run it by its path here, e.g.:

```
python3 ~/.claude/skills/matt-pocock-skills-patch/wayfinder_unresolved.py [effort]
```

run with the target project's root as the working directory. One copy
serves every project; nothing to keep in sync.

### 3. `CLAUDE.md` — insert under `## Agent skills`

Read this skill's `claude-md-snippet.md` and insert its two subsections
(`### Code review model policy`, `### Wayfinder unresolved-tickets
overview`) under the project's `CLAUDE.md` `## Agent skills` heading
(create the heading if it doesn't exist yet). The snippet file's script
line is a placeholder path — replace `~/.claude/skills/matt-pocock-skills-patch/`
with wherever this skill is actually installed on the current machine if
it differs. If either subsection already exists (re-running this skill,
or the user already has an equivalent), don't duplicate it — ask the user
whether to replace it.

The model choice in the snippet (`opus`) is a default, not a mandate —
confirm with the user whether that's what they actually want for this
project before writing it in.

### 4. Review/QA checklist — offer, don't force

This one is **not** written automatically. Ask the user: does this
project have (or will it have) a wayfinder map that overrides "Plan,
don't do" — i.e. carries execution into the map itself via task tickets,
rather than staying pure decisions? If yes, show them this skill's
`review-qa-block.md` and ask whether they want it added to
that map's `## Notes`. If the project's documentation language isn't
English, translate the checklist text to match before inserting it (the
template itself is a reference for the semantics, not a copy-paste
demand).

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
- **`wayfinder_unresolved.py`**: makes both of the above actually
  queryable at a glance ("what's still open, across every map, after
  weeks away") instead of requiring a manual walk through every map file.
- **Review/QA checklist**: only relevant for maps using the
  execution-in-map override wayfinder already supports. Pulled from a
  real incident: a `task` ticket was marked `Status: resolved` before its
  live/manual verification had actually run, because "resolved" was read
  as "code compiles" rather than "verified done." A checklist that must
  be fully ticked before resolving closes that gap.
- **Code review model policy**: a reasoning-quality floor for
  `/code-review` (opus for its Standards/Spec sub-agents) independent of
  whatever model is driving the implementing session - not a wayfinder
  concern specifically, but small and generic enough to travel with this
  same patch set.

## After applying

Report back to the user exactly what was written/changed/skipped, file by
file - this mirrors what `setup-matt-pocock-skills` itself would do, and
lets them spot-check before committing.
