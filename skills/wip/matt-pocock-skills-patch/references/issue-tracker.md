# Issue tracker: Local Markdown

Issues and specs for this repo live as markdown files in `.scratch/`.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed).

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`/`parked`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Parked**: `Status: parked` marks a ticket that is already sharply specified but deliberately excluded from the frontier until an external, non-ticket condition holds (data becoming available, an environment existing, etc. — not "resolve ticket NN", which is what `Blocked by` is for). The body names the trigger condition. Un-parking is manual: whoever judges the trigger met removes the `Status: parked` line, returning the ticket to the frontier.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, unclaimed, and not `parked`; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
- **Task field**: a resolved `grilling`/`prototype` ticket only records a decision, not whether it was ever built — that's a deliberately separate, manually-triggered step (`to-tickets`/`to-spec`), never automatic. A `Task:` line near the top (alongside `Type:`/`Status:`) records the outcome once a human has actually checked, one of:
  - `Task: issues/NN` — a same-effort task ticket implements this decision.
  - `Task: <effort>#NN` — a task ticket in a different effort's map implements it (same citation style as commit messages).
  - `Task: not needed - <reason>` — the decision genuinely required no code (grounded in the ticket's own Answer, not guessed).
  - `Task: done (no ticket) - <evidence>` — code exists in the repo but no ticket ever tracked it. `<evidence>` must name the actual artifact (file path, commit) — "implemented directly in this ticket" on its own tells a future reader nothing about *what* exists; pair it with the concrete pointer, e.g. `done (no ticket) - implemented directly, see components/Foo.tsx (commit abc123)`.
  - **No `Task:` line at all** is the default and the actual signal: "resolved, but not yet followed up." Never write this line as an automated inference from text or citations — a human adds it only after deliberately checking, at the moment they apply `to-tickets`/`to-spec` (or otherwise confirm the outcome).
  - **`prototype` tickets specifically**: their own type is defined as *throwaway* exploration, not shipped code. If the ticket's resolution work became the real, shipped implementation (not just the exploration used to decide), `Task: done (no ticket) - <evidence>` applies. If the code was only the disposable exploration and the real implementation is still pending, leave the `Task:` line off — setting `done` here would hide that real work still hasn't happened. When resolving a `prototype`/`grilling` ticket whose answer was implemented inline (no separate task ticket), check this immediately, in the same turn — it's easy to move on and let it silently fall through, which is exactly the gap this field exists to close.
