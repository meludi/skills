# Issue tracker: GitHub

Issues and specs live in GitHub issues. Use `gh` in the target repository. Use temporary UTF-8 body files with `--body-file` for multiline content; check each command succeeds before a dependent write. Validate a fetched map body before replacing it, and read the result back after an update.

## Ticket identity and migration

| Work | Representation | Reporting |
|---|---|---|
| Decision or exploration | `wayfinder:research`, `wayfinder:prototype`, or `wayfinder:grilling` | Wayfinder planning states |
| Work required before a decision | `wayfinder:task` and `Purpose: prerequisite` in the issue body | Wayfinder planning states |
| Delivery of an agreed change | `implementation` label | Raw implementation triage label and native open/closed state |

The purpose field confirms the upstream meaning of `wayfinder:task`; the old patch also used that label for implementation. Add the field to new prerequisites and confirm it for legacy prerequisites after reviewing intent. Planning issues carry no implementation triage labels.

Keep issue numbers, history, parent relationships, and links. For confirmed implementation work replace the old `wayfinder:task` label with `implementation`. Do not automatically reclassify an issue from label, formatting, or parent alone. Missing/unsupported or conflicting type markers, a prerequisite carrying implementation triage labels, and unconfirmed legacy tasks are `REVIEW`. Unavailable classification data is `UNKNOWN`. Both make the audit incomplete (exit 1); `--no-resolved` never hides ambiguous legacy issues, including closed ones.

## Wayfinding operations

- **Map**: an issue labelled `wayfinder:map`; its body holds the Wayfinder index.
- **Children**: use native sub-issues. Use the installed CLI's supported sub-issue command, or the GitHub API `POST repos/<owner>/<repo>/issues/<map>/sub_issues` with the child's database ID. If unavailable, record explicit parent/child links and inspect manually; unavailable API data is not an empty map.
- **Blocking**: native issue dependencies. Add with `POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by`, using the blocker's database ID as `issue_id`. Fetch the complete blocker list; an issue is unblocked when all blockers are closed. Missing dependency data is `UNKNOWN`.
- **Parked**: `wayfinder:parked` plus a comment naming the external trigger. Remove the label manually when met.
- **Frontier**: open, unblocked, unassigned, non-parked planning children, including confirmed prerequisites; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me` before work.
- **Resolve**: post a resolution comment, close the issue, then append a context pointer by title to the map. Native open/closed state carries completion.

## Implementation operations

For issues published by `to-tickets`, add `implementation` immediately; its upstream template does not supply this patch's marker. Keep the project's triage labels from `docs/agents/triage-labels.md`. The audit displays raw triage labels and native closed state in `TRIAGE`, not planning frontier states. `--no-resolved` hides closed implementation issues and implementations labelled `wontfix`.

## Implementation follow-up

A closed `grilling`/`prototype` issue records a decision. Only after a human deliberately checks implementation, post a separate comment on that decision:

- `Task: #NN` or `Task: <owner>/<repo>#NN` links the implementation issue.
- `Task: not needed - <reason>` records why no implementation is required.
- `Task: done (no ticket) - <file or commit evidence>` identifies existing implementation without a separate issue.

Keep these comment names and targets unchanged during migration. Absence is `NO-TASK`, not proof that implementation is missing. Retain resolution history; append follow-up instead of replacing the resolution. Throwaway prototype code does not prove production completion.
