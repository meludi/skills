# Model catalog

Self-contained snapshot, not live data. Model names and prices move fast —
re-verify before a high-stakes or expensive call. Last verified 2026-10-07.

Covers four subscriptions: three direct vendor ones (Claude, ChatGPT,
Gemini) and OpenCode, a multi-model subscription that itself bundles
several third-party models behind one plan — all four apply to anyone who
holds that subscription, regardless of setup.

Sources: Claude row is general knowledge of Anthropic's current line-up,
not independently re-verified against a live source here. ChatGPT + Gemini
rows are from a web search against official `openai.com` /
`developers.openai.com` / `ai.google.dev` / `blog.google` pages on
2026-10-07. OpenCode row reflects its catalog as of 2026-10-06 — see the
per-provider sections below for the exact source per model.

## Decision order

Not a per-subscription "pick your own default" — a single ranking across
every provider, so two co-equal-looking "1st choices" never silently tie.
Walk each list top to bottom; take the first entry whose subscription is
active (see `state/subscriptions.local.md`); only drop to the next rung
for the stated reason, never by default.

### Heavy — doing the work

| Rank | Model (provider) | Switch to the next rung when... |
|---|---|---|
| 1 | Opus 5.5 (Claude) | — default; stay here unless one of the reasons below applies |
| 2 | Grok 4.7 (OpenCode, `xhigh`) | cost pressure, Claude quota/rate limit hit, or you need an adjustable reasoning effort (`low`…`xhigh` — Opus has fixed depth) |
| 3 | GPT-6 Astra (ChatGPT) or Gemini 3.1 Pro (Gemini) | neither Claude nor OpenCode available, or a provider-specific reason (e.g. Gemini's larger context ceiling) |

### Review (any weight class — light-tier work is still reviewed at the heavy tier, per rule 2)

Per rules 2 and 3 below: review never drops under the work model's own
rung, and prefers a *different* model than the one that did the work.

**Common case — one vendor subscription (Claude/ChatGPT/Gemini) + OpenCode
Go both active.** Cross-review with the other half of the pair — this
satisfies both rules at once, no ranking needed:

| Work done with | Review with |
|---|---|
| Vendor heavy model (Opus 5.5 / GPT-6 Astra / Gemini 3.1 Pro) | OpenCode heavy model: Grok 4.7 (default), or Kimi K3 for the highest-stakes work (`max` only) |
| OpenCode heavy model (Grok 4.7 or Kimi K3) | your vendor's heavy model |
| Any light-tier model, either side | either heavy model from the pair above |

**Any other combination** (OpenCode Go not active, two or more vendor
subscriptions active instead, or just one subscription total): the pairing
table above doesn't apply - fall back to this ranked list, walk it top to
bottom, take the first active rung that's a *different* model than the one
that did the work:

| Rank | Model (provider) | Notes |
|---|---|---|
| 1 | Opus 5.5 (Claude) or Kimi K3 (OpenCode, `max` only) | treated as interchangeable top-tier reviewers; Kimi K3 is OpenCode's costliest, apex-only model, not an everyday work pick |
| 2 | Grok 4.7 (OpenCode, `xhigh`) | only acceptable if the work itself was done at Grok-or-below strength |
| 3 | GPT-6 Astra (ChatGPT) or Gemini 3.1 Pro (Gemini) | only reachable rung when neither Claude nor OpenCode is active |

Self-review (same model marking its own work) is the absolute last resort
- only when no other model from either table above is reachable with an
active subscription.

### Light — doing the work

| Rank | Model (provider) | Switch to the next rung when... |
|---|---|---|
| 1 | Sonnet 5 (Claude) | — default; stay here unless one of the reasons below applies |
| 2 | DeepSeek V4 Pro (OpenCode, `high`/`max`) | cost pressure, or Claude quota/rate limit hit |
| 3 | GLM-5.3 (OpenCode, `low`/`high`/`max`) | DeepSeek V4 Pro unavailable/unsuitable within OpenCode itself |
| 4 | GPT-6 Luna (ChatGPT) or Gemini 3 Flash (Gemini) | neither Claude nor OpenCode available |

### Batch/trivial (mechanical edits only — renames, formatting, one-liners)

No ranking needed — pick whichever of these is cheapest/available, they're
interchangeable for this tier: DeepSeek V4.1 Flash, GPT-6 Luna, GLM-5.3-Flash,
Gemini 3.5 Flash-Lite, Claude Haiku 4.5. For *interactive* mechanical edits
(not real batch volume), prefer DeepSeek V4 Pro or Sonnet 5 instead — see
the OpenCode section below for why.

## The two rules

1. **Two weight classes**, each with its own decision order above (heavy /
   light / batch). Walk a list top to bottom; only skip a rung for a
   stated reason, never by default.
2. **Review at least as strong as the work model.** Never review with a
   weaker model than the one that did the work — see "Review" above.
3. **Prefer a different model for review than the one that did the
   work**, even within the same strength tier - catches blind spots a
   model has about its own output. Self-review is the last-resort
   fallback, only when no other active-subscription model at or above the
   work model's strength is reachable.

## Claude (Anthropic)

| Model | Role | Notes |
|---|---|---|
| Opus 5.5 | heavy — 1st choice | Use when it has to land right (risky, one-shot, cost secondary). Fixed reasoning depth, no effort knob. Up to 1M context. |
| Sonnet 5 | light — 1st choice | Standard work with a quality bar. Fixed reasoning depth. |
| Haiku 4.5 | batch/trivial | Cheapest Claude tier — mechanical edits, high volume. |
| Fable 5.1 | — | Present in the current line-up; no established role yet, re-evaluate when it's been used on a real task. |

## OpenCode (multi-model catalog)

OpenCode is a subscription that bundles several third-party models behind
one plan rather than a single vendor's line-up — its catalog can change
independently of any one model's own release schedule. Per-turn cost =
10k input + 40k cache-read + 2k output, rounded. Prices in USD per 1M
tokens, as of 2026-10-06.

| Model | Vendor | Role | Cost/turn | Reasoning |
|---|---|---|---|---|
| Kimi K3 | Moonshot AI | heavy — apex (costliest, `max` only) | ≈ $0.07 | only `max` |
| Grok 4.7 | xAI | heavy — 1st choice (cheaper, newer, finer-grained) | ≈ $0.05 | `low`…`xhigh` |
| DeepSeek V4 Pro | DeepSeek | light — 1st choice / interactive batch floor | ≈ $0.01 | `high`/`max` |
| GLM-5.3 | Zhipu AI | light — 2nd choice | ≈ $0.03 | `low`/`high`/`max` |
| DeepSeek V4.1 Flash | DeepSeek | batch (many small tasks, not interactive) | ≈ $0.003 | — |
| GPT-6 Luna | OpenAI | batch, cheapest | ≈ $0.002 | — |
| GLM-5.3-Flash | Zhipu AI | batch alternative | ≈ $0.004 | — |

Interactive mechanical edits: use DeepSeek V4 Pro as the floor, not Flash —
Flash's saving (~$0.01/turn) is too small to justify the extra re-prompt
risk outside of real batch volume. This table is a snapshot of one
catalog's line-up at one point in time — re-check against your own current
OpenCode model list before relying on it, the same way the per-provider
caveat below already asks for Claude/ChatGPT/Gemini.

## ChatGPT (OpenAI)

| Model | Role | Price (per 1M tokens, in/out) | Source |
|---|---|---|---|
| GPT-6 Astra | heavy — flagship, top reasoning | $10 / $50 (cached input $1, cache-write $12.50) | [GPT-6 Astra model page](https://developers.openai.com/api/docs/models/gpt-6-astra) |
| GPT-6 Sol | mid, not the default pick | $2 / $10 | [Introducing GPT-6 Sol and Luna](https://openai.com/index/introducing-gpt-6-sol-and-luna/) |
| GPT-6 Luna | light/batch — default light pick | $0.10 / $0.50 | [Introducing GPT-6 Sol and Luna](https://openai.com/index/introducing-gpt-6-sol-and-luna/) |
| GPT-5.6 Sol | previous generation, still available | $4 / $20 (promo, through 2026-11-21) | [Previewing GPT-5.6 Sol](https://openai.com/index/previewing-gpt-5-6-sol/) |

## Gemini (Google)

| Model | Role | Price (per 1M tokens, in/out) | Source |
|---|---|---|---|
| Gemini 3.1 Pro | heavy — flagship, default pick | $2 / $12 (≤200k context), $3.60 / $21.60 (>200k) | [Gemini Developer API pricing](https://ai.google.dev/gemini-api/docs/pricing) |
| Gemini 3.7 Flash | light, intelligence-leaning alternative | $0.75 / $3.75 (introductory, through end of 2026) | [Introducing Gemini 3.7 Flash](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-3-7-flash/) |
| Gemini 3 Flash | light — default light pick | $0.50 / $3 | [Introducing Gemini 3 Flash](https://blog.google/products/gemini/gemini-3-flash/) |
| Gemini 3.5 Flash-Lite | batch, cheapest | $0.25 / $1.50 | [Gemini 3.1 Flash-Lite](https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-1-flash-lite/) |

## Glossary

- **Token** — unit of billing, roughly 4 characters.
- **Input** — what you send the model (prompt, files, history). Cheap.
- **Output** — what it writes back. 2-5x the price of input.
- **Cache-read** — recurring text (system prompt, repo content) served from
  the provider's cache instead of reprocessed — much cheaper than input.
  Lower price here is good.
- **Variant / effort** (`low`/`high`/`max`, or similar per-provider knobs) —
  how much the model reasons before answering. Doesn't change price per
  token, changes how much it produces — more reasoning = more output =
  more expensive. Not every model exposes this knob; omit it for ones that
  don't (e.g. Claude's Opus/Sonnet/Haiku line today).
- **Weight class** — heavy vs light, see "The two rules" above.

## Caveats

- Prices and model names shift fast across every provider here; this is a
  manually maintained snapshot, not a live feed.
- "Strength"/role labels are derived from price and positioning, not
  measured benchmark results, except where a source explicitly says
  otherwise.
- ChatGPT and Gemini rows only apply if the active subscription actually
  covers API/agent access to that model tier, not just the chat app — check
  your plan if a recommendation looks off.
