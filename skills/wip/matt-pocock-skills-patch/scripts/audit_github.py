#!/usr/bin/env python3
"""Audit GitHub Wayfinder planning work, implementation triage, and follow-up.

Run from the target project root: audit_github.py [--no-resolved|--nr] [map# ...].
Without map arguments it also lists the backlog: every issue that is neither a
map nor a sub-issue of one (--nr drops closed and wontfix ones).
All required collections are paginated; unavailable data is UNKNOWN (exit 1).
Prerequisites use wayfinder:task plus Purpose: prerequisite in the issue body;
implementation uses the implementation label. Ambiguous legacy types are
REVIEW (exit 1), including closed issues even with --no-resolved.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

DECISION_TYPES = {"research", "prototype", "grilling", "task"}
NEEDS_TASK_FIELD_TYPES = {"grilling", "prototype"}
TASK_LABEL = "wayfinder:task"
IMPLEMENTATION_LABEL = "implementation"
PARKED_LABEL = "wayfinder:parked"
MAP_LABEL = "wayfinder:map"


def triage_roles() -> dict[str, str]:
    roles = {role: role for role in ("needs-triage", "needs-info", "ready-for-agent", "ready-for-human", "wontfix")}
    path = Path("docs/agents/triage-labels.md")
    if path.is_file():
        for line in path.read_text().splitlines():
            cells = [cell.strip().strip("` ") for cell in line.split("|")]
            if len(cells) > 3 and cells[1] in roles and cells[2]:
                roles[cells[1]] = cells[2]
    return roles

# `Task:` and its value must share one line - a blank marker followed by an
# unrelated paragraph (or another field) must never read as a value.
TASK_COMMENT_RE = re.compile(r"^Task:[ \t]*(.*)$", re.MULTILINE)

# Documented `Task:` forms (references/issue-tracker-github.md, "Implementation
# follow-up"): an issue link in this or another repo, or one of the two
# no-ticket resolutions. Anything else is a malformed marker, not a
# deliberate follow-up check.
TASK_FORM_RE = re.compile(
    r"^(?:#\d+|[\w.-]+/[\w.-]+#\d+|not needed - .+|done \(no ticket\) - .+)$"
)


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
    types = [label.split(":", 1)[1] for label in labels
             if label.startswith("wayfinder:") and label not in (MAP_LABEL, PARKED_LABEL)]
    return types[0] if len(types) == 1 and types[0] in DECISION_TYPES else None


def child_kind(child: dict) -> str:
    labels = child["labels"]
    ttype = wayfinder_type(labels)
    if IMPLEMENTATION_LABEL in labels:
        return "review" if any(label.startswith("wayfinder:") for label in labels) else "implementation"
    if set(labels) & set(triage_roles().values()):
        return "review"
    if ttype == "task":
        detail = gh_json("api", f"repos/{{owner}}/{{repo}}/issues/{child['number']}")
        if not isinstance(detail, dict) or not isinstance(detail.get("body"), str):
            raise AuditError("Prerequisite classification body unavailable")
        purposes = re.findall(r"^\**Purpose:\**[ \t]*(.*?)[ \t]*$", detail["body"], re.MULTILINE)
        if [purpose.strip("* ") for purpose in purposes] != ["prerequisite"]:
            return "review"
    return "planning" if ttype in DECISION_TYPES else "review"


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


def find_task_marker(detail: dict) -> str | None:
    """The most recent same-line `Task:` value from a comment - never the
    issue body, which predates any deliberate follow-up check. "Most
    recent" (not first) because the tracker's own convention is to append a
    correction rather than edit an earlier comment in place - a later
    comment supersedes an earlier one. Returns None if no comment sets a
    nonblank value."""
    value = None
    for c in detail.get("comments", []):
        for m in TASK_COMMENT_RE.finditer(c.get("body") or ""):
            v = m.group(1).strip()
            if v:
                value = v
    return value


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

    decision_children, task_children, review_lines = [], [], []
    for child in children:
        try:
            kind = child_kind(child)
        except AuditError as error:
            complete = False
            review_lines.append(f"[UNKNOWN ] Classification for issue #{child['number']} - {child['title']}: {error}")
            continue
        if kind == "planning":
            decision_children.append(child)
        elif kind == "implementation":
            task_children.append(child)
        else:
            complete = False
            review_lines.append(f"[REVIEW  ] issue #{child['number']} - {child['title']} - ambiguous or unsupported type; confirm classification in place")
    if hide_resolved:
        task_children = [c for c in task_children if not (c["state"] == "CLOSED" or triage_roles()["wontfix"] in c["labels"])]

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
            value = find_task_marker(detail)
            if value is None:
                no_task_lines.append(
                    f"[NO-TASK ] issue #{c['number']} - {c['title']} ({ttype}) "
                    "- resolved decision, no Task: comment set yet"
                )
            elif not TASK_FORM_RE.match(value):
                no_task_lines.append(
                    f"[NO-TASK ] issue #{c['number']} - {c['title']} ({ttype}) "
                    f"- resolved decision, Task: value {value!r} doesn't match a supported form"
                )

    if not unresolved_lines and not no_task_lines and not task_children and not review_lines:
        return complete

    print(f"\n== map #{map_number} ==")
    for line in review_lines:
        print(line)
    for line in unresolved_lines:
        print(line)
    for line in no_task_lines:
        print(line)

    if task_children:
        print("-- implementation issues (triage vocabulary) --")
        for c in sorted(task_children, key=lambda c: c["number"]):
            triage_labels = [l for l in c["labels"] if l in triage_roles().values()]
            status_display = ", ".join(triage_labels) if triage_labels else "(no triage label found)"
            state_display = "closed" if c["state"] == "CLOSED" else status_display
            print(f"[{'TRIAGE':8}] issue #{c['number']:<4} - {c['title']} - {state_display}")

    return complete


def report_backlog(hide_resolved: bool) -> bool:
    """List issues outside every map. Maps of any state are excluded together
    with their sub-issues, so a closed map's tickets never read as backlog."""
    try:
        state = "open" if hide_resolved else "all"
        maps = paged_items(
            f"repos/{{owner}}/{{repo}}/issues?state=all&labels={MAP_LABEL}&per_page=100"
        )
        in_map = set()
        for item in maps:
            number = issue_number(item)
            in_map.add(number)
            if item.get("sub_issues_summary", {}).get("total", 1):
                in_map.update(child["number"] for child in fetch_children(number))
        items = paged_items(f"repos/{{owner}}/{{repo}}/issues?state={state}&per_page=100")
        lines = []
        wontfix = triage_roles()["wontfix"]
        for item in items:
            number = issue_number(item)
            if "pull_request" in item or number in in_map:
                continue
            title, labels = item.get("title"), item.get("labels")
            if not isinstance(title, str) or not isinstance(labels, list) or any(
                not isinstance(label, dict) or not isinstance(label.get("name"), str)
                for label in labels
            ):
                raise AuditError(f"Incomplete metadata for issue #{number}")
            names = [label["name"] for label in labels]
            closed = issue_state(item) == "CLOSED"
            if hide_resolved and (closed or wontfix in names):
                continue
            triage = [n for n in names if n in triage_roles().values()]
            status = "closed" if closed else (", ".join(triage) or "(no triage label found)")
            lines.append((number, f"[{'BACKLOG':8}] issue #{number:<4} - {title} - {status}"))
    except AuditError as error:
        print(f"\n== backlog (no map) ==\n[UNKNOWN ] Backlog unavailable: {error}")
        return False
    if lines:
        print("\n== backlog (no map) ==")
        for _, line in sorted(lines, reverse=True):
            print(line)
    return True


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
    if not requested and not report_backlog(hide_resolved):
        complete = False
    print("\nAudit complete." if complete else "\nAudit INCOMPLETE: REVIEW/UNKNOWN results are not actionable.")
    return 0 if complete else 1


if __name__ == "__main__":
    sys.exit(main())
