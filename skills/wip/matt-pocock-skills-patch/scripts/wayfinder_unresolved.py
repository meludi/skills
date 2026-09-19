#!/usr/bin/env python3
"""List unresolved wayfinder work across .scratch/*/map.md efforts.

Reports two distinct things, since "Status: resolved" on a grilling/prototype
ticket only means "the decision was made" - not "it was implemented":

  1. Tickets whose own Status isn't yet "resolved" (frontier/claimed/blocked/
     parked), same as before.
  2. Resolved grilling/prototype tickets with no `Task:` field. Per
     docs/agents/issue-tracker.md, that field is set manually, only once a
     human has actually checked whether/where the decision was implemented
     - never inferred automatically. Its absence is the real signal: this
     decision hasn't been reviewed for follow-up yet.

Usage: normally reached via `/matt-pocock-skills-patch wayfinder-unresolved [effort]`
(see that skill's SKILL.md), which runs this script for you. To run it
directly instead, from the target project's root directory:
    python3 <path-to-this-skill>/scripts/wayfinder_unresolved.py [effort ...]
Without arguments, scans every effort under .scratch/ that has a map.md.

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


def humanize(slug: str) -> str:
    words = slug.split("-")
    out = []
    for w in words:
        out.append(w.upper() if w.lower() in ACRONYMS else w.capitalize())
    return " ".join(out)


def parse_ticket(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    status_match = re.search(r"^Status:\s*(\S*)", text, re.MULTILINE)
    type_match = re.search(r"^Type:\s*(\S*)", text, re.MULTILINE)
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
        "status": (status_match.group(1) if status_match else "") or "open",
        "type": type_match.group(1) if type_match else "?",
        "blocked_by": blocked_by,
        "task_field": task_match.group(1).strip() if task_match else None,
    }


def report_effort(effort_name: str, tickets: dict[str, dict]) -> None:
    unresolved = [t for t in tickets.values() if t["status"] != "resolved"]
    not_followed_up = [
        t
        for t in tickets.values()
        if t["status"] == "resolved"
        and t["type"] in NEEDS_TASK_FIELD_TYPES
        and t["task_field"] is None
    ]
    if not unresolved and not not_followed_up:
        return

    print(f"\n== {effort_name} ==")
    for t in sorted(unresolved, key=lambda t: int(t["number"])):
        blockers = [tickets[b] for b in t["blocked_by"] if b in tickets]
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


def main() -> None:
    requested = sys.argv[1:]
    if requested:
        efforts = [SCRATCH / name for name in requested]
    else:
        efforts = sorted(d for d in SCRATCH.iterdir() if (d / "map.md").exists())

    for effort_dir in efforts:
        issues_dir = effort_dir / "issues"
        if not issues_dir.is_dir():
            continue
        tickets = {
            (t := parse_ticket(f))["number"]: t for f in sorted(issues_dir.glob("*.md"))
        }
        report_effort(effort_dir.name, tickets)


if __name__ == "__main__":
    main()
