---
name: which-model
description: "Recommend which model (and reasoning/effort level, where the provider has one) to use for a given task, from a bundled catalog covering Claude, OpenCode, ChatGPT and Gemini. Classifies the task by weight (heavy/light/trivial-batch) and purpose (doing the work vs reviewing it), then proposes a 1st-choice model + effort plus a fallback - only from subscriptions the user actually has, asked once and remembered locally. `review` mode switches to a review recommendation instead of a work one; flags pin weight class or cost/strength preference instead of inferring them; `refresh` mode re-verifies the bundled catalog against current official sources; a directory argument (e.g. a wayfinder issues/ folder) automatically scans every open (not resolved/closed) ticket in it and reports a grouped table instead of a single recommendation. Use when the user asks 'which model should I use for X', wants a model/effort recommendation before starting a task, or invokes /which-model directly."
user-invocable: true
allowed-tools: Read Write Edit Glob AskUserQuestion WebSearch
---

# Which Model

Recommends a model + effort level for a task, from this skill's own bundled
catalog (`references/catalog.md`) - not from any file outside this skill
folder. The catalog is a manually maintained snapshot; see its own
"Caveats" section before trusting it for a high-stakes or expensive call.

## Modes

- `/which-model [flags] <task|path>` or no command word (default) - work
  recommendation: which model should *do* the task. Continue below.
- `/which-model review [flags] <task|path>` - review recommendation: which
  model should *review* work already done, per the catalog's "Review"
  section. Same argument/flag parsing as the default mode, just a
  different branch of the catalog at step 4.
- `/which-model refresh` - re-verify the bundled catalog against current
  official sources and propose updates. See "Refresh mode" below instead
  of continuing with the steps that follow.
- `/which-model [flags] <directory>` - automatic, no separate command word:
  if the argument resolves to a directory rather than a file, scan every
  open ticket in it and report a grouped table. See "Batch-tickets mode"
  below instead of continuing with the steps that follow.
- `/which-model help` - read-only, no side effects. Print this list of
  modes plus the flag table below, and point to this skill's own
  `README.md` for full detail. Skip everything else in this file.

## 1. Load active subscriptions

Read `state/subscriptions.local.md` (path relative to this skill's own
folder, i.e. next to this `SKILL.md`).

- **Missing** (first use): ask which of these are currently active -
  Claude, OpenCode, ChatGPT, Gemini - via `AskUserQuestion`
  (`multiSelect: true`). Write the answer to `state/subscriptions.local.md`
  as a simple list, one per line. This file is local, personal state - it
  is not part of the distributable skill content; make sure it's
  git-ignored wherever this skill gets installed (this repo's own
  `.gitignore` already covers it; a target project installing this skill
  should add `*/which-model/state/` too if it tracks `.agents/` in git).
- **Present**: use it silently. If the user says something changed ("I
  canceled X", "I now also have Y"), update the file and continue.

Only ever recommend models whose subscription is listed as active.

## 2. Parse the argument

After the mode word (`review` or none, see "Modes"), the rest may carry
flags (any order, `--` prefixed, see "Flags" below) plus the task
description or a path. After stripping recognized flags from it:

- If what's left looks like a path and a directory exists there, switch to
  "Batch-tickets mode" below instead of continuing with steps 3-4.
- If what's left looks like a path and a file exists there (e.g. a
  wayfinder ticket), `Read` it and use its content as the task
  description.
- Otherwise treat the remainder as the task description itself.
- If nothing's left and no flag made the weight class moot (`--batch`
  alone can stand without a description), use the task already under
  discussion in the conversation; ask briefly if there isn't one.

### Flags

| Flag | Axis | Effect |
|---|---|---|
| `--heavy` | weight class (work) | Pin weight class to heavy, skip classifying it from the description. No-op in `review` mode. |
| `--light` | weight class (work) | Pin weight class to light. No-op in `review` mode. |
| `--batch` | weight class (work) | Pin weight class to batch/trivial. No-op in `review` mode. |
| `--cheap` | rung within the list | Force the cheapest rung still valid for the applicable list (work: drop below rank 1 even without a reason in the description; review: the cheapest rung rule 2 still allows). |
| `--critical` | rung within the list | Force rank 1 of the applicable list, suppressing any rung-drop reason the description would otherwise justify. In `review` mode this is equivalent to no flag at all - review's default already picks the strongest rule-2-valid rung, there's no text-inferred downgrade path to suppress. Accept it as valid input, not an error. |

Constraints - ask for clarification rather than guessing if violated:

- At most one of `--heavy`/`--light`/`--batch` (mutually exclusive).
- At most one of `--cheap`/`--critical` (mutually exclusive, opposite
  directions).
- In `review` mode, `--heavy`/`--light`/`--batch` are accepted but ignored
  (review doesn't use the work lists) - don't reject them, just no-op.

## 3. Classify the task

Skip whichever part a flag or the mode word already pinned; otherwise,
from the task description (ask briefly if it's genuinely ambiguous, don't
guess):

- **Weight class** (default mode only - moot in `review` mode): heavy
  (architecture, hard/risky bugs, has to be right the first time) vs.
  light (standard work, normal quality bar) vs. trivial/batch (mechanical
  edits - renames, formatting, one-liners, especially in volume).
- **Purpose**: doing the work vs. reviewing someone else's/another model's
  output - pinned directly by the mode word if `review` was given. Per the
  catalog's rules 2+3, a review never uses a weaker model than the one
  that did the work, and prefers a different model than the one that did
  the work.

## 4. Recommend

**Default mode (doing the work)**: from `references/catalog.md`,
"Decision order", pick the matching list (heavy-work / light-work / batch)
and walk it top to bottom - the primary pick is the first rung whose
subscription is active; the fallback is the next active rung down. Only
skip a rung for the reason stated next to it (cost pressure, quota/rate
limit, missing subscription, a stated provider-specific reason), unless
`--cheap`/`--critical` pins the rung directly - never default to a lower
rung just because it's cheaper or "good enough".

**`review` mode**: from the catalog's "Review" section - if exactly one
vendor subscription (Claude/ChatGPT/Gemini) and OpenCode are both active,
use the pairing table (review with the other half of the pair). Otherwise
walk the ranked review list top to bottom, taking the first active rung
that's a *different* model than the one that did the work; same-model
self-review only if nothing else qualifies. `--cheap`/`--critical` pin the
rung within whichever path applies, same as above.

- Primary pick: provider + model + effort/reasoning variant if that model
  exposes one (omit the field for ones that don't, e.g. Claude's current
  Opus/Sonnet/Haiku line).
- Fallback: the next active rung in the same list.
- A one-line "why", naming the actual switch reason (including a flag, if
  that's what decided it) if the primary pick isn't rank 1 - not a
  restatement of the whole catalog entry.

Keep the reply short: pick, fallback, one-line why. Point to
`references/catalog.md` instead of dumping its tables if the user wants
more detail.

## Batch-tickets mode (directory argument)

Triggered automatically when the parsed argument (after flags) is a path
to a directory, not a file - no separate command word needed. Doesn't
combine with `review` mode (a directory of open tickets isn't "work
already done" to review - treat it as the default work-recommendation mode
regardless of a `review` word preceding it, and say so). `--heavy`/
`--light`/`--batch`/`--cheap`/`--critical` still apply, to every ticket in
the run.

1. `Glob` `**/*.md` under the directory.
2. For each file, `Read` it and look for a `Status` field - a line
   containing `Status:`, whether plain (`Status: resolved`) or wrapped in
   markdown emphasis (`**Status:** resolved`) - don't match only a literal
   line-start `Status:`, both forms are used across tickets (the
   wayfinder/matt-pocock-skills-patch convention; `to-tickets`-generated
   `Type: task` tickets commonly use the bold form). A file with neither a
   `Status` field nor a `Type:` field isn't a ticket - skip it.
3. Sort each remaining ticket into one of three buckets by its `Status`
   value (case-insensitive):
   - **Closed** - `resolved`, `done`, `closed`, `wontfix`. Drop entirely,
     not shown in the report.
   - **Needs a human, not a model** - `ready-for-human`, `needs-triage`,
     `needs-info` (the `to-tickets` triage vocabulary). Keep in the
     report, but skip classification/recommendation for it - a model
     recommendation doesn't apply here.
   - **Open, recommend normally** - everything else: `ready-for-agent`,
     `claimed`, `blocked`, `parked`, or no `Status` field at all (a
     wayfinder research/grilling/prototype ticket with no field yet
     typically means "frontier", i.e. open).
4. For each "open, recommend normally" ticket, classify and recommend
   exactly as in steps 3-4 above, using the ticket file's own content as
   the task description - best-effort, no interactive back-and-forth per
   ticket. If a ticket is genuinely ambiguous, make the closest reasonable
   call and note the uncertainty in that row instead of stopping to ask.
5. Report one markdown table, rows grouped by primary model recommended
   (same-model rows adjacent, not interleaved), with the "needs a human"
   tickets from step 3 collected in their own group (no model column
   value, just the status that routed them there) rather than mixed in or
   silently dropped - columns: Model (+ effort) or "-" for that group,
   Ticket (path or id + short title), one-line why. Mention a ticket's
   fallback only if it differs from the rest of its group, not on every
   row, so this stays scannable across many tickets.

Fully automatic by default - don't ask the user anything before searching;
only fall back to asking about a specific provider if its own search
genuinely comes up empty.

1. For each provider section in `references/catalog.md` ("Claude
   (Anthropic)", "OpenCode (multi-model catalog)", "ChatGPT (OpenAI)",
   "Gemini (Google)"), run `WebSearch` restricted to that provider's
   official domains and look for its current heavy/light (and batch,
   where listed) model names and per-1M-token pricing:
   - Claude: `anthropic.com`, `claude.com`, `docs.claude.com`
   - OpenCode: `opencode.ai`
   - ChatGPT: `openai.com`, `developers.openai.com`
   - Gemini: `ai.google.dev`, `blog.google`, `cloud.google.com`
2. Compare each result to that provider's current table. If a provider's
   search comes back empty, contradictory, or backed only by third-party
   SEO-style pages with no official source - mark it **unverified** rather
   than guessing or silently keeping the old row; don't invent a
   plausible-sounding name or price.
3. Report a before/after diff per provider that actually changed, plus the
   list of any providers marked unverified (ask about those specifically,
   if any - this is the only point where the user is needed).
4. Only after the user confirms the diff: apply it to the affected tables
   in `references/catalog.md` and bump the "Last verified" date at the top
   to today. Bump the date only if every provider ended up either verified
   or explicitly confirmed by the user - never partially.
5. Everything else in the catalog (Decision order, Review section, the two
   rules, glossary) is untouched by this mode - it only refreshes
   per-provider model/price data.

## Maintenance

This skill bundles its own catalog instead of reading any other personal
notes file, so it stays self-contained wherever it's installed - at the
cost of being a second place to update when prices or line-ups change.
Edit `references/catalog.md` directly, or run `/which-model refresh`;
there is no automatic sync step otherwise.
