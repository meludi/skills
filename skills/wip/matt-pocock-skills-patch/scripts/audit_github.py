#!/usr/bin/env python3
"""List unresolved wayfinder work across GitHub issues (the `wayfinder:map` flavor).

GitHub counterpart to `audit.py` (local-markdown flavor). Reports the same
three categories, since a closed decision issue only means "the decision was
made" - not "it was implemented":

  1. Issues labelled `wayfinder:research`/`wayfinder:prototype`/`wayfinder:grilling`
     that aren't yet closed (frontier/claimed/blocked/parked), same as before.
  2. Closed `wayfinder:grilling`/`wayfinder:prototype` issues with no `Task:`
     comment anywhere in their comment history. Per
     references/issue-tracker-github.md, that comment is posted manually,
     only once a human has actually checked whether/where the decision was
     implemented - never inferred automatically. Its absence is the real
     signal: this decision hasn't been reviewed for follow-up yet.
  3. Issues labelled `wayfinder:task`. These are NOT wayfinder decisions -
     they're created by mattpocock's own `to-tickets` skill, carrying the
     project's own 5-role triage labels (needs-triage/needs-info/
     ready-for-agent/ready-for-human/wontfix - see the project's own
     docs/agents/triage-labels.md for the actual label strings) instead of
     wayfinder's own decision labels. This script never relabels them
     FRONTIER/CLAIMED/BLOCKED/PARKED - it shows the raw triage label
     verbatim, plus open/closed state. Unlike the local-markdown flavor,
     "done" needs no borrowed status string: GitHub's own closed state
     already carries it. `--no-resolved` hides closed task issues and ones
     carrying the `wontfix` label, once they're no longer interesting on
     repeat runs.

Usage: normally reached via `/matt-pocock-skills-patch audit [map ...]`
(see that skill's SKILL.md), which runs this script for you when the target
project's docs/agents/issue-tracker.md is the GitHub flavor. To run it
directly instead, from the target project's root directory (so `gh` infers
the right repo from `git remote -v`):
    python3 <path-to-this-skill>/scripts/audit_github.py [--no-resolved|--nr] [map# ...]

Without arguments, scans every open issue labelled `wayfinder:map`. Passing
one or more map issue numbers scopes the scan to those maps only.

This script lives only in this skill's repo - it is NOT copied into target
projects. It shells out to `gh`, so it must run with the target project's
clone as the current working directory (or anywhere `gh` resolves to the
right repo).
"""

from __future__ import annotations

import json
import re
import subprocess
import sys

DECISION_TYPES = {"research", "prototype", "grilling"}
NEEDS_TASK_FIELD_TYPES = {"grilling", "prototype"}
TASK_LABEL = "wayfinder:task"
PARKED_LABEL = "wayfinder:parked"
MAP_LABEL = "wayfinder:map"

TASK_COMMENT_RE = re.compile(r"^Task:\s*(.+)$", re.MULTILINE)


def gh_json(*args: str) -> object:
    result = subprocess.run(
        ["gh", *args], capture_output=True, text=True, check=True
    )
    return json.loads(result.stdout)


def wayfinder_type(labels: list[str]) -> str | None:
    for label in labels:
        if label.startswith("wayfinder:") and label not in (MAP_LABEL, TASK_LABEL, PARKED_LABEL):
            return label.split(":", 1)[1]
    return None


def fetch_map_numbers(requested: list[str]) -> list[int]:
    if requested:
        return [int(n.lstrip("#")) for n in requested]
    data = gh_json(
        "issue", "list", "--state", "open", "--label", MAP_LABEL,
        "--json", "number",
    )
    return [item["number"] for item in data]


def fetch_children(map_number: int) -> list[dict]:
    # Sub-issues API; falls back to an empty list where sub-issues aren't
    # enabled (task-list-based children aren't machine-readable here - the
    # project's own issue-tracker-github.md documents the manual fallback).
    try:
        data = gh_json(
            "api", f"repos/{{owner}}/{{repo}}/issues/{map_number}/sub_issues",
            "--jq", "[.[] | {number, title, state, labels: [.labels[].name], assignees: [.assignees[].login]}]",
        )
    except subprocess.CalledProcessError:
        return []
    if not isinstance(data, list):
        return []
    # The REST sub_issues endpoint reports state lowercase ("open"/"closed"),
    # unlike `gh issue view --json state` (GraphQL-backed, uppercase) used
    # elsewhere in this script - normalize here so every comparison below
    # can assume the same casing.
    for item in data:
        item["state"] = item["state"].upper()
    return data


def fetch_detail(number: int) -> dict:
    return gh_json(
        "issue", "view", str(number),
        "--json", "number,title,state,labels,assignees,comments,body",
    )


def has_task_comment(detail: dict) -> bool:
    text = detail.get("body") or ""
    for c in detail.get("comments", []):
        text += "\n" + (c.get("body") or "")
    return bool(TASK_COMMENT_RE.search(text))


def open_blocker_count(number: int) -> int:
    # issue_dependencies_summary.blocked_by is a count of open blockers, not
    # a list of their numbers - good enough to gate FRONTIER vs BLOCKED here.
    try:
        count = gh_json(
            "api", f"repos/{{owner}}/{{repo}}/issues/{number}",
            "--jq", ".issue_dependencies_summary.blocked_by // 0",
        )
    except subprocess.CalledProcessError:
        return 0
    return int(count) if isinstance(count, int) else 0


def report_map(map_number: int, hide_resolved: bool) -> None:
    children = fetch_children(map_number)
    if not children:
        return

    decision_children = [c for c in children if wayfinder_type([l for l in c["labels"]]) in DECISION_TYPES]
    task_children = [c for c in children if TASK_LABEL in c["labels"]]

    if hide_resolved:
        task_children = [
            c for c in task_children
            if not (c["state"] == "CLOSED" or "wontfix" in c["labels"])
        ]

    unresolved_lines = []
    no_task_lines = []
    for c in decision_children:
        ttype = wayfinder_type(c["labels"])
        if c["state"] != "CLOSED":
            if PARKED_LABEL in c["labels"]:
                label = "PARKED"
            elif c.get("assignees"):
                label = "CLAIMED"
            elif open_blocker_count(c["number"]) > 0:
                label = "BLOCKED"
            else:
                label = "FRONTIER"
            unresolved_lines.append(
                f"[{label:8}] issue #{c['number']} - {c['title']} ({ttype})"
            )
        elif ttype in NEEDS_TASK_FIELD_TYPES:
            detail = fetch_detail(c["number"])
            if not has_task_comment(detail):
                no_task_lines.append(
                    f"[NO-TASK ] issue #{c['number']} - {c['title']} ({ttype}) "
                    "- resolved decision, no Task: comment set yet"
                )

    if not unresolved_lines and not no_task_lines and not task_children:
        return

    print(f"\n== map #{map_number} ==")
    for line in unresolved_lines:
        print(line)
    for line in no_task_lines:
        print(line)

    if task_children:
        print("-- task issues (to-tickets triage vocabulary, not wayfinder) --")
        for c in sorted(task_children, key=lambda c: c["number"]):
            triage_labels = [l for l in c["labels"] if l != TASK_LABEL]
            status_display = triage_labels[0] if triage_labels else "(no triage label found)"
            state_display = "closed" if c["state"] == "CLOSED" else status_display
            print(f"[{'TRIAGE':8}] issue #{c['number']:<4} - {c['title']} - {state_display}")


def main() -> None:
    args = sys.argv[1:]
    hide_resolved = "--no-resolved" in args or "--nr" in args
    requested = [a for a in args if a not in ("--no-resolved", "--nr")]

    for map_number in fetch_map_numbers(requested):
        report_map(map_number, hide_resolved)


if __name__ == "__main__":
    main()
