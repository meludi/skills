# Review/QA checklist block (optional addendum)

For a wayfinder effort whose map overrides "Plan, don't do" (execution
carried into the map itself, per the Notes-override mechanism the
`wayfinder` skill already provides) — add this to that map's `## Notes`:

> Every ticket that delivers real, remaining code — regardless of its
> type, including a `prototype` ticket whose code stays in the repo,
> not just `implementation` tickets — gets this block copied into
> its body and fully checked off before it's marked resolved (local-markdown:
> `Status: resolved`; GitHub: the issue is closed):
>
> ```markdown
> ## Review
>
> - [ ] Code-review skill run (Standards + Spec axis)
> - [ ] Findings fixed, or deliberately deferred with a reason in the ticket
>
> ## QA
>
> - [ ] Automatable parts verified (e.g. a script run against real fixtures)
> - [ ] Manually-checkable parts (GUI/live interaction) confirmed by a human — who, what, when
> - [ ] The ticket's own acceptance criterion checked word-for-word, not just "the code looks done"
> ```
>
> Tickets with no code staying in the repo (a pure decision, research, or
> a genuinely throwaway prototype branch) don't need the block — what
> matters is whether code is committed, not the `Type:` label.

## Why this exists

Pulled from a real incident (not a hypothetical): an implementation ticket got
marked resolved before its live/manual verification actually ran, because
"resolved" was read as "the code compiles" rather than "the work described
is genuinely done and checked." A checklist that must be fully ticked
before resolving closes that gap — cheap insurance against the single most
common way a wayfinder ticket lies about its own state.

## When to add this

Only relevant if the target map already carries execution in itself
(Notes-override active — see `wayfinder`'s own "Plan, don't do" section).
A pure decision-only map doesn't need this at all; it never produces code
directly, so there's nothing for the checklist to gate.

Translate the checklist text to match whatever language the target
project's documentation already uses (see its own `CLAUDE.md`/style) —
the checklist item semantics matter, not the exact wording above.
