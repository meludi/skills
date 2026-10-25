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

Required map, child, dependency and comment lists are paginated. Unavailable or
malformed data is UNKNOWN, never an empty map or an unblocked issue. The audit
keeps other available results and exits 1 if any required data is unknown.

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


class AuditError(Exception):
    """A required part of the audit could not be established."""


def gh_json(*args: str) -> object:
    try:
        result = subprocess.run(
            ["gh", *args], capture_output=True, text=True, check=True
        )
        return json.loads(result.stdout)
    except subprocess.CalledProcessError as error:
        detail = " ".join((error.stderr or "GitHub request failed").splitlines())
        raise AuditError(detail) from error
    except (OSError, ValueError) as error:
        raise AuditError(f"Cannot read GitHub response: {error}") from error


def paged_items(endpoint: str) -> list[dict]:
    pages = gh_json("api", endpoint, "--paginate", "--slurp")
    if not isinstance(pages, list) or not pages or any(
        not isinstance(page, list) or any(not isinstance(item, dict) for item in page)
        for page in pages
    ):
        raise AuditError(f"Unexpected paginated response for {endpoint}")
    return [item for page in pages for item in page]


def issue_number(item: dict) -> int:
    number = item.get("number")
    if type(number) is not int or number <= 0:
        raise AuditError("Issue response has no valid number")
    return number


def issue_state(item: dict) -> str:
    state = item.get("state")
    if state not in ("open", "closed"):
        raise AuditError("Issue response has no valid state")
    return state.upper()


def wayfinder_type(labels: list[str]) -> str | None:
    for label in labels:
        if label.startswith("wayfinder:") and label not in (MAP_LABEL, TASK_LABEL, PARKED_LABEL):
            return label.split(":", 1)[1]
    return None


def fetch_map_numbers(requested: list[str]) -> list[int]:
    if requested:
        try:
            numbers = [int(n.lstrip("#")) for n in requested]
        except ValueError as error:
            raise AuditError("Map arguments must be positive issue numbers") from error
        if any(n <= 0 for n in numbers):
            raise AuditError("Map arguments must be positive issue numbers")
        return numbers
    data = paged_items(
        f"repos/{{owner}}/{{repo}}/issues?state=open&labels={MAP_LABEL}&per_page=100"
    )
    return [issue_number(item) for item in data if "pull_request" not in item]


def fetch_children(map_number: int) -> list[dict]:
    data = paged_items(
        f"repos/{{owner}}/{{repo}}/issues/{map_number}/sub_issues?per_page=100"
    )
    children = []
    for item in data:
        labels, assignees = item.get("labels"), item.get("assignees")
        if (
            not isinstance(item.get("title"), str)
            or not isinstance(labels, list)
            or not isinstance(assignees, list)
        ):
            raise AuditError("Incomplete child issue metadata")
        if any(
            not isinstance(label, dict) or not isinstance(label.get("name"), str)
            for label in labels
        ):
            raise AuditError("Invalid child issue labels")
        if any(
            not isinstance(user, dict) or not isinstance(user.get("login"), str)
            for user in assignees
        ):
            raise AuditError("Invalid child issue assignees")
        children.append({
            "number": issue_number(item), "title": item["title"],
            "state": issue_state(item), "labels": [label["name"] for label in labels],
            "assignees": [user["login"] for user in assignees],
        })
    return children


def fetch_detail(number: int) -> dict:
    detail = gh_json("api", f"repos/{{owner}}/{{repo}}/issues/{number}")
    if (
        not isinstance(detail, dict) or "body" not in detail
        or not isinstance(detail["body"], (str, type(None)))
    ):
        raise AuditError("Invalid issue body")
    comments = paged_items(f"repos/{{owner}}/{{repo}}/issues/{number}/comments?per_page=100")
    if any(not isinstance(comment.get("body"), str) for comment in comments):
        raise AuditError("Invalid issue comment")
    return {**detail, "comments": comments}


def has_task_comment(detail: dict) -> bool:
    text = detail.get("body") or ""
    for c in detail.get("comments", []):
        text += "\n" + (c.get("body") or "")
    return bool(TASK_COMMENT_RE.search(text))


def open_blocker_count(number: int) -> int:
    blockers = paged_items(
        f"repos/{{owner}}/{{repo}}/issues/{number}/dependencies/blocked_by?per_page=100"
    )
    return sum(issue_state(blocker) == "OPEN" for blocker in blockers)


def report_map(map_number: int, hide_resolved: bool) -> bool:
    try:
        children = fetch_children(map_number)
    except AuditError as error:
        print(f"\n== map #{map_number} ==\n[UNKNOWN ] Children unavailable: {error}")
        return False
    if not children:
        return True
    complete = True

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
            dependency_error = ""
            if PARKED_LABEL in c["labels"]:
                label = "PARKED"
            elif c.get("assignees"):
                label = "CLAIMED"
            else:
                try:
                    label = "BLOCKED" if open_blocker_count(c["number"]) > 0 else "FRONTIER"
                except AuditError as error:
                    label = "UNKNOWN"
                    complete = False
                    dependency_error = f" - dependencies unavailable: {error}"
            unresolved_lines.append(
                f"[{label:8}] issue #{c['number']} - {c['title']} ({ttype}){dependency_error}"
            )
        elif ttype in NEEDS_TASK_FIELD_TYPES:
            try:
                detail = fetch_detail(c["number"])
            except AuditError as error:
                complete = False
                no_task_lines.append(f"[UNKNOWN ] Follow-up for issue #{c['number']} - {c['title']}: {error}")
                continue
            if not has_task_comment(detail):
                no_task_lines.append(
                    f"[NO-TASK ] issue #{c['number']} - {c['title']} ({ttype}) "
                    "- resolved decision, no Task: comment set yet"
                )

    if not unresolved_lines and not no_task_lines and not task_children:
        return complete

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

    return complete


def main() -> int:
    args = sys.argv[1:]
    hide_resolved = "--no-resolved" in args or "--nr" in args
    requested = [a for a in args if a not in ("--no-resolved", "--nr")]

    try:
        maps = fetch_map_numbers(requested)
    except AuditError as error:
        print(f"[UNKNOWN ] Map listing unavailable: {error}")
        print("Audit INCOMPLETE: required data unavailable.")
        return 1
    complete = True
    for map_number in maps:
        if not report_map(map_number, hide_resolved):
            complete = False
    print("\nAudit complete." if complete else "\nAudit INCOMPLETE: UNKNOWN results are not actionable.")
    return 0 if complete else 1


if __name__ == "__main__":
    sys.exit(main())
