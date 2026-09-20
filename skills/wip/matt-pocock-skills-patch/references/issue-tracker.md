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
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`).
- **Status vocabulary — `research`/`prototype`/`grilling` tickets only**: a plain `Status:` line records `claimed`/`resolved`/`parked` — this patch's own vocabulary, defined in the bullets below. It applies **only** to these three decision-ticket types.
- **Status vocabulary — `task` tickets**: `Type: task` tickets are not wayfinder decisions. They're created by mattpocock's own `to-tickets` skill, which writes to this *exact same* path convention (`.scratch/<effort>/issues/NN-<slug>.md`) but with a completely different, unrelated status model: a bold `**Status:**` line (not plain `Status:`) carrying one of the project's 5 canonical triage roles — `needs-triage`/`needs-info`/`ready-for-agent`/`ready-for-human`/`wontfix` — as mapped to the project's actual label strings in `docs/agents/triage-labels.md` (that mapping is reliable only in the common "accepted defaults" case; if labels were renamed during `/setup-matt-pocock-skills`, defer to whatever `triage-labels.md` actually says over these role names). Never read or write `claimed`/`resolved`/`parked` on a `task` ticket, and never invent a new vocabulary for it here — always defer to `to-tickets`'/`triage-labels.md`'s own vocabulary, whatever it currently is. None of the five roles mean "done" — completion in that system is tracked by ticket closure/archival, not by a status label, so a `task` ticket still present under `issues/` isn't necessarily open work still to do.

  > **`to-tickets` never writes the `Type:` line itself**: its own local-file template (`What to build:`/`Blocked by:`/`Status:`/acceptance criteria) has no `Type:` field at all — that line only exists for this patch's classification purposes and has to be added by hand. Add `Type: task` to every ticket `to-tickets` creates immediately after publishing it, before treating the batch as done. Skipping this silently breaks the audit script: with no `Type:` (and to-tickets tickets carry no plain `Status:` either), `audit.py` falls through to the wayfinder-unknown-type path and can misreport a ticket as `FRONTIER` even when it's long since merged.
  >
  > **Numbering-collision caveat**: `to-tickets` and wayfinder both write to the identical `.scratch/<slug>/issues/NN-<slug>.md` path convention, with no collision protection between them upstream. If a `to-tickets` run targets a feature-slug matching an existing wayfinder effort's directory name, its `task` tickets land in that same `issues/` folder and can collide in number with wayfinder's own `research`/`prototype`/`grilling` tickets. Avoid reusing an existing wayfinder effort name as a `to-tickets` feature-slug; treat a ticket's `Type:` as the disambiguator if a collision ever does happen, never assume the number alone is unique within the folder.
  >
  > **How this connects to the `Task:` field**: when `to-tickets` creates task ticket `NN` to implement a resolved `grilling`/`prototype` ticket's decision, set `Task: issues/NN` (or `Task: <effort>#NN`) on the *original* decision ticket — the existing, unchanged convention below. That's the only place this patch tracks "was this decision picked up for implementation." Ticket `NN` itself is never referenced by a `Task:` field pointing the other way; its own progress is tracked purely via its triage status (`TRIAGE` in the audit output) until the project's own workflow closes/archives it (see "Closing a task ticket" below). The two mechanisms are deliberately separate: `Task:` says "a task ticket exists for this decision," `TRIAGE` status says "here's where that task ticket currently stands" — this patch never conflates the two or tries to auto-derive one from the other.
  >
  > Confirmed there's nothing native to reuse instead: `to-tickets`' local-file ticket template (`What to build:`/`Blocked by:`/`Status:`/acceptance criteria) carries no backward-reference field at all — no `Source:`/`From:`/`Spec:`. Its real-tracker template has an optional `Parent` field, but only when the source was itself an existing tracked issue, and it doesn't exist in the local-file template we target. So `Task:` stays necessary — nothing in mattpocock's own tooling already provides this traceability for the local-markdown flavor.
  >
  > **Closing a task ticket**: since none of the 5 triage roles mean "done" and this patch never writes `resolved`/`claimed`/`parked` on a `task` ticket's `Status:` line, "done" is marked by moving the file to `.scratch/<effort>/issues/archive/<same-filename>` instead — never by editing its `Status:` line. `audit.py`'s scan (`issues_dir.glob("*.md")`) isn't recursive, so a ticket under `issues/archive/` stops appearing in the audit report on its own, no script change needed. If any decision ticket's `Task: issues/NN` (or `Task: <effort>#NN`) points at the file being archived, update that reference to `Task: issues/archive/NN` (or `Task: <effort>#archive/NN`) in the same edit, so it stays a valid, navigable path instead of going stale.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Parked**: `Status: parked` marks a ticket that is already sharply specified but deliberately excluded from the frontier until an external, non-ticket condition holds (data becoming available, an environment existing, etc. — not "resolve ticket NN", which is what `Blocked by` is for). The body names the trigger condition. Un-parking is manual: whoever judges the trigger met removes the `Status: parked` line, returning the ticket to the frontier.
- **Frontier**: scan `.scratch/<effort>/issues/` for `research`/`prototype`/`grilling` files that are open, unblocked, unclaimed, and not `parked`; first by number wins. (`task` tickets aren't part of wayfinder's frontier — see the Status-vocabulary bullets above.)
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
- **Task field**: a resolved `grilling`/`prototype` ticket only records a decision, not whether it was ever built — that's a deliberately separate, manually-triggered step (`to-tickets`/`to-spec`), never automatic. A `Task:` line near the top (alongside `Type:`/`Status:`) records the outcome once a human has actually checked, one of:
  - `Task: issues/NN` — a same-effort task ticket implements this decision.
  - `Task: <effort>#NN` — a task ticket in a different effort's map implements it (same citation style as commit messages).
  - `Task: not needed - <reason>` — the decision genuinely required no code (grounded in the ticket's own Answer, not guessed).
  - `Task: done (no ticket) - <evidence>` — code exists in the repo but no ticket ever tracked it. `<evidence>` must name the actual artifact (file path, commit) — "implemented directly in this ticket" on its own tells a future reader nothing about *what* exists; pair it with the concrete pointer, e.g. `done (no ticket) - implemented directly, see components/Foo.tsx (commit abc123)`.
  - **No `Task:` line at all** is the default and the actual signal: "resolved, but not yet followed up." Never write this line as an automated inference from text or citations — a human adds it only after deliberately checking, at the moment they apply `to-tickets`/`to-spec` (or otherwise confirm the outcome).
  - **`prototype` tickets specifically**: their own type is defined as *throwaway* exploration, not shipped code. If the ticket's resolution work became the real, shipped implementation (not just the exploration used to decide), `Task: done (no ticket) - <evidence>` applies. If the code was only the disposable exploration and the real implementation is still pending, leave the `Task:` line off — setting `done` here would hide that real work still hasn't happened. When resolving a `prototype`/`grilling` ticket whose answer was implemented inline (no separate task ticket), check this immediately, in the same turn — it's easy to move on and let it silently fall through, which is exactly the gap this field exists to close.
