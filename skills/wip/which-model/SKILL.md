---
name: which-model
description: "Recommend which model to use for a given task, from a bundled catalog mirroring the curated OpenCode palette (OpenRouter: GLM 5.3 Flash, DeepSeek V4.1 Flash, Ling 3.0 Flash, DeepSeek V4 Pro; OpenCode Go adds Mimo V2.6 Flash and a free preview pair; an active Claude/Anthropic subscription adds Opus 5.5 for heavy work and review, Sonnet 5 as escalation; an active ChatGPT/OpenAI subscription adds GPT-6 Astra for heavy work and review, GPT-6 Luna as light/batch cover). Classifies the task by tier (heavy/light/trivial-batch) and purpose (doing the work vs reviewing it), then proposes a 1st-choice model plus a fallback - only from providers the user actually has, asked once and remembered locally. `review` mode switches to a review recommendation instead of a work one; `--heavy`/`--light`/`--batch` pin the tier instead of inferring it; `refresh` mode re-verifies the bundled catalog against current official sources; a directory argument (e.g. a wayfinder issues/ folder) automatically scans every open (not resolved/closed) ticket in it and reports a grouped table instead of a single recommendation. Use when the user asks 'which model should I use for X', wants a model recommendation before starting a task, or invokes /which-model directly."
user-invocable: true
allowed-tools: Read Write Edit Glob AskUserQuestion WebSearch
---

# Which Model

Recommends a model for a task, from this skill's own bundled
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
- `/which-model subscriptions` - replace the saved active-provider list.
  See "Subscription management" below instead of continuing with the
  steps that follow.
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
  OpenCode Go, OpenRouter, Claude (Anthropic), ChatGPT (OpenAI) - via
  `AskUserQuestion` (`multiSelect: true`). Write the answer to
  `state/subscriptions.local.md`
  as a simple list, one per line. This file is local, personal state - it
  is not part of the distributable skill content; make sure it's
  git-ignored wherever this skill gets installed (this repo's own
  `.gitignore` already covers it; a target project installing this skill
  should add `*/which-model/state/` too if it tracks `.agents/` in git).
- **Present**: use it silently. If the user says something changed ("I
  canceled X", "I now also have Y"), update the file and continue.

Only ever recommend models whose subscription is listed as active.

### Subscription management

When the command is exactly `/which-model subscriptions`, ask which providers are currently active - OpenCode Go, OpenRouter, Claude (Anthropic), and ChatGPT (OpenAI) - using a multi-select question. Replace `state/subscriptions.local.md` with the selected providers, one per line; an empty selection means no active providers and should leave the file empty. Confirm the saved list briefly. Do not continue into task parsing or make a model recommendation.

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
- If nothing's left and no flag made the tier moot (`--batch`
  alone can stand without a description), use the task already under
  discussion in the conversation; ask briefly if there isn't one.

### Flags

| Flag | Axis | Effect |
|---|---|---|
| `--heavy` | tier (work) | Pin the tier to heavy, skip classifying it from the description. No-op in `review` mode. |
| `--light` | tier (work) | Pin the tier to light. No-op in `review` mode. |
| `--batch` | tier (work) | Pin the tier to batch/trivial. No-op in `review` mode. |

Constraints - ask for clarification rather than guessing if violated:

- At most one of `--heavy`/`--light`/`--batch` (mutually exclusive).
- In `review` mode, `--heavy`/`--light`/`--batch` are accepted but ignored
  (review doesn't use the work tiers) - don't reject them, just no-op.

## 3. Classify the task

Skip whichever part a flag or the mode word already pinned; otherwise,
from the task description (ask briefly if it's genuinely ambiguous, don't
guess):

- **Tier** (default mode only - moot in `review` mode): heavy
  (architecture, hard/risky bugs, has to be right the first time) vs.
  light (standard work, normal quality bar) vs. batch/trivial (mechanical
  edits - renames, formatting, one-liners, especially in volume).
- **Purpose**: doing the work vs. reviewing someone else's/another model's
  output - pinned directly by the mode word if `review` was given. Per the
  catalog's rules 2+3, a review never uses a weaker model than the one
  that did the work, and prefers a different model than the one that did
  the work - except at the Mimo tier when no subscription path (Claude,
  ChatGPT) is active, where self-review is the only valid option (see the
  catalog's "Review" table).

## 4. Recommend

**Default mode (doing the work)**: from `references/catalog.md`,
"Decision order", take the model directly mapped to the task's tier -
batch → Ling 3.0 Flash (OpenRouter) or the free preview pair (Go); light →
GLM 5.3 Flash on either path (swap to DeepSeek V4.1 Flash for long
cache-warm sessions on OpenRouter or Go off-peak windows, per the light
swap rule); heavy → Opus 5.5 (Claude sub) when that subscription is
active, GPT-6 Astra (ChatGPT sub) when ChatGPT is active and Claude is
not, otherwise DeepSeek V4 Pro (OpenRouter) or Mimo V2.6 Flash (Go).
Active flat-rate subscriptions do *not* move light/batch to Claude or
ChatGPT - those stay on the measured flash models, so the subscription
quota is spent on heavy work and reviews; Sonnet 5 / GPT-6 Luna cover
light and batch only when their subscription is the *only* active path.
The primary pick is that model; the fallback is the same role on another
active path (batch: GLM 5.3 Flash; heavy: Opus 5.5 / GPT-6 Astra when the
matching subscription is active, otherwise the other provider's heavy
model) if the primary's provider is inactive. There is no cheaper-swap
step: with one model per role, dropping to a lower tier is not a thing
here, so don't do it by default.

**`review` mode**: from the catalog's "Review" table, pick the reviewer for
the model that did the work - GLM/Ling work → the heavy-tier pick (on a
subscription path: its flagship - Opus 5.5 when Claude is active, GPT-6
Astra when ChatGPT is active and Claude is not - otherwise DeepSeek V4 Pro
or Mimo V2.6 Flash, whichever path is active); DeepSeek V4.1 Flash work →
heavy-tier pick (same flagship rule); **DeepSeek V4 Pro work → Mimo V2.6
Flash (Go), self-review without Go, the subscription flagship when a
subscription path is active**; **Mimo work → Opus 5.5 or GPT-6 Astra when
a subscription path is active, otherwise Mimo self-review** (nothing else
in the palette is at/above Mimo and a different model, so without a
subscription path self-review is the only rule-2-valid option, not a last
resort); **Opus work → GPT-6 Astra and vice versa when both subscriptions
are active, otherwise self-review**.

- Primary pick: provider + model (omit an effort/reasoning variant - none
  of the models here exposes one).
- Fallback: the same role on another active provider's path, if the
  primary's provider is inactive.
- A one-line "why" when the pick isn't the obvious default - name the actual
  reason (a flag, an escalation, a high-stakes override), not a restatement
  of the whole catalog entry.

Keep the reply short: pick, fallback, one-line why. Point to
`references/catalog.md` instead of dumping its tables if the user wants
more detail.

## Batch-tickets mode (directory argument)

Triggered automatically when the parsed argument (after flags) is a path
to a directory, not a file - no separate command word needed. Doesn't
combine with `review` mode (a directory of open tickets isn't "work
already done" to review - treat it as the default work-recommendation mode
regardless of a `review` word preceding it, and say so). `--heavy`/
`--light`/`--batch` still apply, to every ticket in the run.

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
   silently dropped - columns: Model or "-" for that group,
   Ticket (path or id + short title), one-line why. Mention a ticket's
   fallback only if it differs from the rest of its group, not on every
   row, so this stays scannable across many tickets.

## Refresh mode

Fully automatic by default - don't ask the user anything before searching;
only fall back to asking about a specific provider if its own search
genuinely comes up empty.

1. For each vendor section in `references/catalog.md` ("OpenRouter
   (per-token)", "OpenCode Go (subscription)", "Claude (Anthropic
   subscription)", "ChatGPT (OpenAI subscription)"), run
   `WebSearch` restricted to that vendor's official sources and look for
   its current model names and per-1M-token pricing:
   - OpenRouter: the live model list
     (`openrouter.ai/api/v1/models` — the authoritative per-token prices)
     and the benchmarks endpoint (`openrouter.ai/api/v1/benchmarks`)
   - OpenCode Go: `opencode.ai` (the Go bundle)
   - Claude: `anthropic.com` (current model lineup and API pricing;
     treat subscription quota terms separately from the API prices)
   - ChatGPT: `openai.com` / `developers.openai.com` (current model
     lineup and API pricing; treat subscription quota terms separately
     from the API prices)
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
5. Everything else in the catalog (Decision order, Review section, the three
   rules, glossary) is untouched by this mode - it only refreshes
   per-provider model/price data.

## Maintenance

This skill bundles its own catalog instead of reading any other personal
notes file, so it stays self-contained wherever it's installed - at the
cost of being a second place to update when prices or line-ups change.
Edit `references/catalog.md` directly, or run `/which-model refresh`;
there is no automatic sync step otherwise.
