# Issue tracker: Local Markdown

Issues and specs live in `.scratch/<effort>/`. The spec is `spec.md`, the Wayfinder map is `map.md`, and each ticket is `issues/NN-<slug>.md`. Append discussion under `## Comments`.

## Ticket identity and migration

| Work | Fields | Reporting |
|---|---|---|
| Decision or exploration | `Type: research`, `prototype`, or `grilling` | Wayfinder planning states |
| Work required before a decision | `Type: task` and `Purpose: prerequisite` | Wayfinder planning states |
| Delivery of an agreed change | `Type: implementation` | Raw implementation triage status |

`Purpose: prerequisite` confirms that a `task` marker has its upstream Wayfinder meaning. It disambiguates it from the old patch convention, which used the same marker for implementation. Add it to new prerequisites and to existing prerequisites only after checking their purpose.

For legacy tickets, preserve numbers, paths, history, and links. After review, reclassify clear implementation work as `Type: implementation`; confirm prerequisites with `Purpose: prerequisite`. A `task` without that confirmation, a task carrying a triage status, or an unsupported/missing type is `REVIEW`. Formatting, filename, and the presence of a map do not prove intent. The audit exits 1 while classification or required dependencies remain unknown, even for closed legacy tickets; `--no-resolved` does not hide these review cases.

Create a separate effort slug for implementation collections where possible. When adding tickets to an existing directory, inspect existing numbers and choose unused ones. Never overwrite or renumber a ticket to resolve a collision.

## Wayfinding operations

- **Map**: `.scratch/<effort>/map.md`, with Destination, Notes, Decisions so far, Not yet specified, and Out of scope.
- **Child**: a ticket file with its question in the body and one of the planning types above.
- **Planning status**: absent `Status:` means open. Use `Status: claimed`, `Status: parked`, or `Status: resolved` as appropriate. These rules include confirmed prerequisites.
- **Blocking**: `Blocked by: NN, NN`. A blocker is complete when its status is `resolved` (or an implementation ticket is `wontfix`). Unknown/missing or unclassified blockers produce `UNKNOWN`, never `FRONTIER`; inspect cancelled blockers before assuming their prerequisite was fulfilled.
- **Parked**: a specified question waiting on an external condition. Record the trigger in the body. Remove `Status: parked` manually when the condition is met.
- **Frontier**: open, unblocked, unclaimed, non-parked planning tickets, including prerequisites; first by number wins.
- **Claim**: set `Status: claimed` before work.
- **Resolve**: append an `## Answer`, set `Status: resolved`, and link the answer by ticket title from the map's Decisions so far.

## Implementation operations

Tickets produced by `to-tickets` deliver implementation. Add `Type: implementation` immediately after publishing, because its upstream template does not supply a type. Use the project's triage role strings from `docs/agents/triage-labels.md`; raw `Status:` values are shown in `TRIAGE`. Both plain and bold Markdown status fields are accepted.

After implementation and verification, set the status to `resolved` in place. `--no-resolved` hides implementations with `resolved` or `wontfix`; it does not change planning reports. Keep files in place so existing citations remain valid.

## Implementation follow-up

A resolved `grilling`/`prototype` decision does not mean it was implemented. Only after a human deliberately checks the outcome, add one `Task:` field to that original decision:

- `Task: issues/NN` or `Task: <effort>#NN` links the implementation ticket.
- `Task: not needed - <reason>` records a decision needing no implementation.
- `Task: done (no ticket) - <file or commit evidence>` records existing implementation without a separate ticket.

Absence means follow-up has not been checked; the audit reports `NO-TASK`. Preserve the field name and existing targets during migration. Disposable prototype code does not establish that production implementation is done. The implementation ticket itself tracks progress through its triage/completion status, not a reverse `Task:` link.
