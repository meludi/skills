# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.
`gh` infers the repo from `git remote -v` when run inside this clone.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket — decision types**: an issue linked to the map as a GitHub sub-issue (see **Make an issue a sub-issue of a parent**). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`). Once claimed, the ticket is assigned to the driving dev. Resolved = closed; GitHub's own open/closed state carries this, no separate status line needed.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). GitHub reports `issue_dependencies_summary.blocked_by` (open blockers only, the live gate). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Parked**: label `wayfinder:parked` on a child issue that is already sharply specified but deliberately excluded from the frontier until an external, non-ticket condition holds (data becoming available, an environment existing, etc. — not "close issue #N", which is what a blocking dependency is for). Add the label with `gh issue edit <n> --add-label wayfinder:parked`, and post a comment naming the trigger condition — a label alone carries no prose. Un-parking is manual: whoever judges the trigger met removes the label (`--remove-label wayfinder:parked`), returning the ticket to the frontier.
- **Frontier query**: list the map's open children (`gh issue list --state open`, scoped to the map's sub-issues / task list), drop any with an open blocker (`issue_dependencies_summary.blocked_by > 0`, or an open issue in a `Blocked by` line), an assignee, or the `wayfinder:parked` label; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far.
- **Task: follow-up comment** — a resolved (closed) `grilling`/`prototype` ticket only records a decision, not whether it was ever built — that's a deliberately separate, manually-triggered step (`to-tickets`/`to-spec`), never automatic. Once a human has actually checked, post a comment on the ticket (`gh issue comment <n> --body "Task: ..."`) — never edit the original resolve comment, so the check-in stays in the history — with one of:
  - `Task: #NN` — a same-repo task issue implements this decision.
  - `Task: <owner>/<repo>#NN` — a task issue in a different repo implements it (same citation style as commit messages).
  - `Task: not needed - <reason>` — the decision genuinely required no code (grounded in the ticket's own resolve comment, not guessed).
  - `Task: done (no ticket) - <evidence>` — code exists in the repo but no issue ever tracked it. `<evidence>` must name the actual artifact (file path, commit) — "implemented directly in this ticket" on its own tells a future reader nothing about *what* exists; pair it with the concrete pointer, e.g. `done (no ticket) - implemented directly, see components/Foo.tsx (commit abc123)`.
  - **No `Task:` comment at all** is the default and the actual signal: "resolved, but not yet followed up." Never post this as an automated inference from text or citations — a human adds it only after deliberately checking, at the moment they apply `to-tickets`/`to-spec` (or otherwise confirm the outcome).
  - **`prototype` tickets specifically**: their own type is defined as *throwaway* exploration, not shipped code. If the ticket's resolution work became the real, shipped implementation (not just the exploration used to decide), `Task: done (no ticket) - <evidence>` applies. If the code was only the disposable exploration and the real implementation is still pending, leave the `Task:` comment off — posting `done` here would hide that real work still hasn't happened. When resolving a `prototype`/`grilling` ticket whose answer was implemented inline (no separate task issue), check this immediately, in the same turn — it's easy to move on and let it silently fall through, which is exactly the gap this convention exists to close.
- **Child ticket — task types**: an issue created by mattpocock's own `to-tickets` skill to implement a resolved decision. `to-tickets` writes GitHub issues with the project's own 5 triage labels from `docs/agents/triage-labels.md` (`needs-triage`/`needs-info`/`ready-for-agent`/`ready-for-human`/`wontfix`) — a completely different vocabulary from the `wayfinder:<type>` decision labels above, since it tracks triage state, not a wayfinder decision.
  > **Add `wayfinder:task` immediately after publishing**: `to-tickets` never adds this label itself. Add `gh issue edit <n> --add-label wayfinder:task` to every issue it creates right after publishing, before treating the batch as done — this is the explicit marker that distinguishes a task issue from an untyped child in audit reporting, the GitHub equivalent of the local-markdown flavor's `Type: task` line. Skipping this silently breaks the audit script: with no `wayfinder:task` label (and no `wayfinder:<type>` label either), it falls through to the unknown-type path and can misreport the issue as `FRONTIER`.
  >
  > **"Done" for a task issue is just closed** — GitHub's native open/closed state already carries this; unlike the local-markdown flavor, there is no need to borrow or overwrite any status vocabulary. While open, the issue's current triage label (one of the five roles) shows where it stands; `TRIAGE` in the audit output always shows that raw label string, never relabelled `FRONTIER`/`CLAIMED`/`BLOCKED`/`PARKED` — those are wayfinder-only states with no task-ticket equivalent.
  >
  > **How this connects to the `Task:` comment**: when `to-tickets` creates task issue `NN` to implement a resolved `grilling`/`prototype` issue's decision, post `Task: #NN` (or `Task: <owner>/<repo>#NN`) as a comment on the *original* decision issue — the convention above. That's the only place this patch tracks "was this decision picked up for implementation." Issue `NN` itself is never referenced by a `Task:` comment pointing the other way; its own progress is tracked purely via open/closed state and its current triage label (`TRIAGE` in the audit output). The two mechanisms are deliberately separate: `Task:` says "a task issue exists for this decision," `TRIAGE`/closed state says "here's where that task issue currently stands" — this patch never conflates the two or tries to auto-derive one from the other.
