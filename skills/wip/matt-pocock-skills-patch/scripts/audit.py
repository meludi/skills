#!/usr/bin/env python3
"""Audit local Wayfinder planning work, implementation triage, and follow-up.

Run from the target project root: audit.py [--no-resolved|--nr] [--backlog]
[effort ...]. Prerequisites use Type: task plus Purpose: prerequisite;
implementation uses Type: implementation. Legacy or conflicting classifications
are REVIEW, never inferred from formatting or folder placement. REVIEW and
unknown dependencies make the audit incomplete (exit 1). --no-resolved hides
completed implementation tickets only; paths and Task: links remain unchanged.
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

# Documented `Task:` forms (references/issue-tracker.md, "Implementation
# follow-up"): a same-ticket implementation link, a cross-effort link, or
# one of the two no-ticket resolutions. Anything else is a malformed marker,
# not a deliberate follow-up check.
TASK_FORM_RE = re.compile(
    r"^(?:issues/\d+|[A-Za-z0-9][A-Za-z0-9_-]*#\d+|not needed - .+|done \(no ticket\) - .+)$"
)

PLANNING_TYPES = {"research", "prototype", "grilling", "task"}
IMPLEMENTATION_TYPE = "implementation"
TRIAGE_STATUSES = {"needs-triage", "needs-info", "ready-for-agent", "ready-for-human", "wontfix"}


def ticket_kind(ticket: dict) -> str:
    if ticket["classification_conflict"]:
        return "review"
    if ticket["type"] == IMPLEMENTATION_TYPE:
        return "implementation"
    if ticket["type"] == "task":
        if ticket["purpose"] != "prerequisite" or ticket["status"] in TRIAGE_STATUSES:
            return "review"
    return "planning" if ticket["type"] in PLANNING_TYPES else "review"


def ticket_order(ticket: dict) -> tuple:
    number = ticket["number"]
    return (0, int(number)) if number.isdigit() else (1, number)


def _extract_field(text: str, field_name: str) -> str | None:
    """Match a `Field:` line in either wayfinder's plain form (`Field:`) or
    to-tickets' bold markdown form (`**Field:**`), tolerating stray
    asterisks immediately around the value too. Returns None if the field
    is missing entirely; returns "" if the line is present but blank (both
    are treated as "no usable value" by callers).
    """
    pattern = re.compile(
        rf"^\**{re.escape(field_name)}:\**[ \t]*(.*?)[ \t]*$", re.MULTILINE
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
    # `Task:` and its value must share one line - a blank marker followed by
    # an unrelated paragraph (or another field) must never read as a value.
    task_match = re.search(r"^Task:[ \t]*(.*)$", text, re.MULTILINE)
    task_value = task_match.group(1).strip() if task_match else None
    if task_value == "":
        task_value = None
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
        "purpose": _extract_field(text, "Purpose"),
        "classification_conflict": any(
            len(re.findall(rf"^\**{field}:\**", text, re.MULTILINE)) > 1
            for field in ("Type", "Purpose", "Status")
        ),
        "blocked_by": blocked_by,
        "task_field": task_value,
        "task_field_valid": task_value is None or bool(TASK_FORM_RE.match(task_value)),
    }


def report_effort(
    effort_name: str, tickets: dict[str, dict], hide_resolved: bool = False
) -> bool:
    kinds = {n: ticket_kind(t) for n, t in tickets.items()}
    planning = {n: t for n, t in tickets.items() if kinds[n] == "planning"}
    implementations = [t for n, t in tickets.items() if kinds[n] == "implementation"]
    review = [t for n, t in tickets.items() if kinds[n] == "review"]
    if hide_resolved:
        implementations = [t for t in implementations if t["status"].lower() not in {"resolved", "wontfix"}]
    unresolved = [t for t in planning.values() if t["status"] != "resolved"]
    needs_follow_up = [t for t in planning.values() if t["status"] == "resolved"
                        and t["type"] in NEEDS_TASK_FIELD_TYPES]
    follow_up = [t for t in needs_follow_up if t["task_field"] is None]
    malformed = [t for t in needs_follow_up if t["task_field"] is not None and not t["task_field_valid"]]
    if not unresolved and not follow_up and not malformed and not implementations and not review:
        return True
    print(f"\n== {effort_name} ==")
    complete = not review
    for t in sorted(review, key=ticket_order):
        print(f"[REVIEW  ] issue {t['number']} - {t['name']} - ambiguous or unsupported type; confirm classification in place")
    for t in sorted(unresolved, key=ticket_order):
        unknown = [b for b in t["blocked_by"] if b not in tickets or kinds[b] == "review"]
        blockers = [tickets[b] for b in t["blocked_by"] if b in tickets and kinds[b] != "review"
                    and tickets[b]["status"].lower() not in {"resolved", "wontfix"}]
        if unknown:
            label = "UNKNOWN"
            complete = False
        elif t["status"] == "parked":
            label = "PARKED"
        elif t["status"] == "claimed":
            label = "CLAIMED"
        elif blockers:
            label = "BLOCKED"
        elif t["status"] == "open":
            label = "FRONTIER"
        else:
            label = "REVIEW"
            complete = False
        line = f"[{label:8}] issue {t['number']:<4} - {t['name']} ({t['type']})"
        if unknown:
            line += " - unknown blockers: " + ", ".join(unknown)
        if blockers:
            line += " - waits on " + ", ".join(f"issue {b['number']}" for b in blockers)
        print(line)
    for t in sorted(follow_up, key=ticket_order):
        print(f"[NO-TASK ] issue {t['number']:<4} - {t['name']} ({t['type']}) - resolved decision, no Task: field set yet")
    for t in sorted(malformed, key=ticket_order):
        print(f"[NO-TASK ] issue {t['number']:<4} - {t['name']} ({t['type']}) - resolved decision, Task: value {t['task_field']!r} doesn't match a supported form")
    for t in sorted(implementations, key=ticket_order):
        print(f"[TRIAGE  ] issue {t['number']:<4} - {t['name']} - {t['status_raw'] or '(no Status field found)'}")
    return complete


def main() -> int:
    args = sys.argv[1:]
    hide_resolved = "--no-resolved" in args or "--nr" in args
    backlogs_only = "--backlog" in args
    requested = [a for a in args if a not in ("--no-resolved", "--nr", "--backlog")]
    if requested:
        efforts = [SCRATCH / name for name in requested]
    else:
        efforts = sorted(
            d
            for d in (SCRATCH.iterdir() if SCRATCH.is_dir() else [])
            if d.is_dir() and ((d / "map.md").exists() or (d / "issues").is_dir())
        )
    if backlogs_only:
        efforts = [d for d in efforts if not (d / "map.md").exists()]

    complete = True
    for effort_dir in efforts:
        issues_dir = effort_dir / "issues"
        if not issues_dir.is_dir():
            if requested:
                print(f"[UNKNOWN ] Issues directory unavailable: {issues_dir}")
                complete = False
            continue
        tickets = {}
        for path in sorted(issues_dir.glob("*.md")):
            ticket = parse_ticket(path)
            number = ticket["number"]
            if number in tickets:
                print(f"[REVIEW  ] Duplicate issue {number}: {tickets[number]['path']} and {path}")
                tickets[number]["classification_conflict"] = True
                complete = False
            else:
                tickets[number] = ticket
        if not report_effort(effort_dir.name, tickets, hide_resolved=hide_resolved):
            complete = False
    print("\nAudit complete." if complete else "\nAudit INCOMPLETE: REVIEW/UNKNOWN results are not actionable.")
    return 0 if complete else 1


if __name__ == "__main__":
    sys.exit(main())
