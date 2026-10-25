# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use temporary UTF-8 files with `--body-file` for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

For manual dependency inspection when native dependencies are unavailable, retain
the repository's `Blocked by: #<n>, #<n>` fallback in the issue body. Check every
referenced blocker explicitly; this fallback does not make an API-based audit
complete or authorize treating unavailable dependency data as an empty list.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

<!-- matt-pocock-skills-patch:tracker:start -->
> Shared tracker contract from
> `skills/wip/matt-pocock-skills-patch/references/issue-tracker-github.md`.
> Edit that original source and refresh this section together. Installed skill
> copies are not the source. Repository conventions stay outside this section.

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
<!-- matt-pocock-skills-patch:tracker:end -->
