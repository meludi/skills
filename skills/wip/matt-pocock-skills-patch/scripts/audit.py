#!/usr/bin/env python3
"""List unresolved wayfinder work across .scratch/* efforts (map.md or issues/ folder).

Reports three distinct things, since "Status: resolved" on a grilling/prototype
ticket only means "the decision was made" - not "it was implemented":

  1. Tickets of Type: research/prototype/grilling whose own Status isn't yet
     "resolved" (frontier/claimed/blocked/parked), same as before.
  2. Resolved grilling/prototype tickets with no `Task:` field. Per
     docs/agents/issue-tracker.md, that field is set manually, only once a
     human has actually checked whether/where the decision was implemented
     - never inferred automatically. Its absence is the real signal: this
     decision hasn't been reviewed for follow-up yet.
  3. Type: task tickets. These are NOT wayfinder decisions - they're created
     by mattpocock's own `to-tickets` skill, which writes to the same
     `.scratch/<effort>/issues/NN-<slug>.md` path convention but with an
     unrelated status vocabulary: a bold `**Status:**` field carrying one of
     5 canonical triage roles (needs-triage/needs-info/ready-for-agent/
     ready-for-human/wontfix - see the project's own
     docs/agents/triage-labels.md for the actual label strings). This script
     never relabels them FRONTIER/CLAIMED/BLOCKED/PARKED - it shows the raw
     triage status verbatim. None of the 5 roles mean "done", so once a task
     ticket is actually verified done, this patch's own accepted extension
     is to overwrite that line with `resolved` in place (see
     docs/agents/issue-tracker.md, "Status vocabulary - task tickets", for
     why moving/archiving the file instead was tried and rejected - it
     breaks path references project-wide with no reliable way to find them
     all). This script treats that raw "resolved" string as the stop
     condition for the `--no-resolved` flag below, same as it would for any
     other case-insensitive match on the literal word.

Usage: normally reached via `/matt-pocock-skills-patch audit [effort]`
(see that skill's SKILL.md), which runs this script for you. To run it
directly instead, from the target project's root directory:
    python3 <path-to-this-skill>/scripts/audit.py [--no-resolved|--nr] [--backlog] [effort ...]
Without arguments, scans every effort under .scratch/ that has a map.md or an
`issues/` folder (a wayfinder map, or a ticket collection such as a backlog).
`--backlog` restricts that scan to efforts without a `map.md`.

`--no-resolved` (alias `--nr`) drops `Type: task` tickets whose raw `Status:` is
"resolved" from the TRIAGE section (case-insensitive match on the raw
string, not a canonical triage role - see NEEDS_TASK_FIELD_TYPES/TASK_TYPE
comments below for why this script can't otherwise tell a task ticket is
"done"). It has no effect on the FRONTIER/CLAIMED/BLOCKED/PARKED or
NO-TASK sections, since those already exclude/require resolved by
definition.

This script lives only in this skill's repo - it is NOT copied into target
projects. It resolves `.scratch/` relative to the current working
directory (not its own file location), so one copy serves every project;
just run it with the project root as your cwd.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

SCRATCH = Path.cwd() / ".scratch"

ACRONYMS = {
    "gui", "pdf", "utm", "api", "ocr", "e2e", "ui", "vm", "svg", "faq",
    "adr", "css", "icp", "dof", "url", "cli", "dsgvo",
}

NEEDS_TASK_FIELD_TYPES = {"grilling", "prototype"}

# `Type: task` tickets are created by mattpocock's `to-tickets` skill, not
# wayfinder itself - they use a completely different status vocabulary
# (the project's own triage roles from docs/agents/triage-labels.md), plus
# this patch's own accepted "resolved" extension for closing one (see
# docs/agents/issue-tracker.md). Never claimed/parked, though - those
# wayfinder-only states have no task-ticket equivalent. Keep task tickets
# out of every wayfinder-only code path below.
TASK_TYPE = "task"


def _extract_field(text: str, field_name: str) -> str | None:
    """Match a `Field:` line in either wayfinder's plain form (`Field:`) or
    to-tickets' bold markdown form (`**Field:**`), tolerating stray
    asterisks immediately around the value too. Returns None if the field
    is missing entirely; returns "" if the line is present but blank (both
    are treated as "no usable value" by callers).
    """
    pattern = re.compile(
        rf"^\**{re.escape(field_name)}:\**\s*(.*?)\s*$", re.MULTILINE
    )
    m = pattern.search(text)
    if not m:
        return None
    return m.group(1).strip("* ").strip()


def humanize(slug: str) -> str:
    words = slug.split("-")
    out = []
    for w in words:
        out.append(w.upper() if w.lower() in ACRONYMS else w.capitalize())
    return " ".join(out)


def parse_ticket(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    status_raw = _extract_field(text, "Status")
    type_raw = _extract_field(text, "Type")
    blocked_match = re.search(r"^Blocked by:\s*(.+)$", text, re.MULTILINE)
    task_match = re.search(r"^Task:\s*(.+)$", text, re.MULTILINE)
    m = re.match(r"(\d+)-(.+)\.md$", path.name)
    number, slug = (m.group(1), m.group(2)) if m else (path.stem, path.stem)
    blocked_by = []
    if blocked_match:
        blocked_by = [b.strip() for b in blocked_match.group(1).split(",") if b.strip()]
    return {
        "path": path,
        "number": number,
        "name": humanize(slug),
        "status": status_raw or "open",
        "status_raw": status_raw,
        "type": type_raw or "?",
        "blocked_by": blocked_by,
        "task_field": task_match.group(1).strip() if task_match else None,
    }


def report_effort(
    effort_name: str, tickets: dict[str, dict], hide_resolved: bool = False
) -> None:
    decision_tickets = {n: t for n, t in tickets.items() if t["type"] != TASK_TYPE}
    task_tickets = [t for t in tickets.values() if t["type"] == TASK_TYPE]
    if hide_resolved:
        task_tickets = [
            t for t in task_tickets if (t["status_raw"] or "").lower() != "resolved"
        ]

    unresolved = [t for t in decision_tickets.values() if t["status"] != "resolved"]
    not_followed_up = [
        t
        for t in decision_tickets.values()
        if t["status"] == "resolved"
        and t["type"] in NEEDS_TASK_FIELD_TYPES
        and t["task_field"] is None
    ]
    if not unresolved and not not_followed_up and not task_tickets:
        return

    print(f"\n== {effort_name} ==")
    for t in sorted(unresolved, key=lambda t: int(t["number"])):
        blockers = [decision_tickets[b] for b in t["blocked_by"] if b in decision_tickets]
        open_blockers = [b for b in blockers if b["status"] != "resolved"]

        if t["status"] == "parked":
            label = "PARKED"
        elif t["status"] == "claimed":
            label = "CLAIMED"
        elif open_blockers:
            label = "BLOCKED"
        else:
            label = "FRONTIER"

        line = f"[{label:8}] issue {t['number']:<4} - {t['name']} ({t['type']})"
        if open_blockers:
            waits = ", ".join(f"issue {b['number']}" for b in open_blockers)
            line += f" - waits on {waits}"
        print(line)

    for t in sorted(not_followed_up, key=lambda t: int(t["number"])):
        print(
            f"[NO-TASK ] issue {t['number']:<4} - {t['name']} ({t['type']}) "
            "- resolved decision, no Task: field set yet"
        )

    if task_tickets:
        print("-- task tickets (to-tickets triage vocabulary, not wayfinder) --")
        for t in sorted(task_tickets, key=lambda t: int(t["number"])):
            status_display = t["status_raw"] or "(no Status field found)"
            print(f"[{'TRIAGE':8}] issue {t['number']:<4} - {t['name']} - {status_display}")


def main() -> None:
    args = sys.argv[1:]
    hide_resolved = "--no-resolved" in args or "--nr" in args
    backlogs_only = "--backlog" in args
    requested = [a for a in args if a not in ("--no-resolved", "--nr", "--backlog")]
    if requested:
        efforts = [SCRATCH / name for name in requested]
    else:
        efforts = sorted(
            d
            for d in SCRATCH.iterdir()
            if d.is_dir() and ((d / "map.md").exists() or (d / "issues").is_dir())
        )
    if backlogs_only:
        efforts = [d for d in efforts if not (d / "map.md").exists()]

    for effort_dir in efforts:
        issues_dir = effort_dir / "issues"
        if not issues_dir.is_dir():
            continue
        tickets = {
            (t := parse_ticket(f))["number"]: t for f in sorted(issues_dir.glob("*.md"))
        }
        report_effort(effort_dir.name, tickets, hide_resolved=hide_resolved)


if __name__ == "__main__":
    main()
