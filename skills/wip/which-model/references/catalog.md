# Model catalog

Self-contained snapshot, not live data. Model names and prices move fast —
re-verify before a high-stakes or expensive call. Last verified 2026-10-08.

Three vendors, eight models — nothing else is in scope for this skill. The
palette mirrors the curated lists in `opencode/opencode.json` plus the
Anthropic subscription:

- **OpenRouter** (per-token; the `openrouter-meludi` provider) —
  `GLM 5.3 Flash`, `DeepSeek V4.1 Flash`, `Ling 3.0 Flash`,
  `DeepSeek V4 Pro`.
- **OpenCode Go** (flat-rate bundle) — the same `GLM 5.3 Flash` and
  `DeepSeek V4.1 Flash`, plus `Mimo V2.6 Flash` and the free preview pair
  (`Step 5 Preview Free`, `Longcat 2.5 Preview Free`, time-limited).
- **Claude** (Anthropic subscription, flat-rate) — `Opus 5.5` and
  `Sonnet 5`.

A model reachable through both paths is **one entry, not a ranked pair** —
pick whichever path you already pay for (Go budget windows vs. OpenRouter
credits). τ-bench figures are measured (OpenRouter benchmarks API,
2026-10-08, n ≈ 50 per model).

## Decision order (doing the work)

One model per role — a direct mapping, not a ranked list to walk.

| Tier | OpenRouter | OpenCode Go | Claude (sub) | τ-bench | Notes |
|---|---|---|---|---|---|
| Batch/trivial | Ling 3.0 Flash | free preview pair | – | 68.7 % | Mechanical edits — renames, formatting, one-liners, especially in volume. Sonnet 5 on the Claude path only if it is the *only* active path. |
| Light (default) | GLM 5.3 Flash | GLM 5.3 Flash | – | 70.0 % | The everyday driver and coding workhorse; also the configured OpenCode default and coding subagent. Sonnet 5 only if the Claude subscription is the only active path. |
| Heavy / quality | DeepSeek V4 Pro | Mimo V2.6 Flash | Opus 5.5 | 76.4 % / 79.3 % / unmeasured | Architecture, hard/risky bugs, work that has to land right the first time; also the reviewer for light work. Opus preferred when the Claude subscription is active. |

**Path precedence:** an active Claude subscription does *not* move light or
batch work to Claude — those stay on the measured flash models, so the
5-h-window Claude quota is spent where it counts. Opus 5.5 takes heavy
(and review) whenever Claude is active. Only when the Claude subscription
is the *only* active path does Sonnet 5 cover light and batch.

There is no cheaper-swap step: dropping below the batch tier is not a thing
here, so don't do it by default.

**Light swap rule:** for long, cache-warm sessions (OpenRouter — DeepSeek's
2 % cache rate beats GLM's once cache reads pile up) or Go off-peak windows
(half price; off-peak = 01:00–04:00 and 06:00–10:00 UTC, Mo–Fr, so daytime
Central Europe is mostly peak), swap GLM for DeepSeek V4.1 Flash
(τ 76.2 %). Cold prompts or Go peak hours → GLM is cheaper and the default
stands.

## Review (any tier)

Per rules 2 and 3 below: never review with a model weaker than the one that
did the work, and prefer a *different* model than the one that did it.

| Work done with | Review with | Why |
|---|---|---|
| GLM 5.3 Flash / Ling 3.0 Flash | Heavy-tier pick | Different, stronger (76.4 % / 79.3 % vs 70.0 % / 68.7 %). Opus 5.5 instead when the Claude subscription is active. |
| DeepSeek V4.1 Flash | Heavy-tier pick | Different, stronger — marginal on OpenRouter (76.4 % vs 76.2 %), clear on Go (79.3 %). Opus 5.5 instead when the Claude subscription is active. |
| DeepSeek V4 Pro | Mimo V2.6 Flash (Go) | Stronger (79.3 % vs 76.4 %) and different. Without an active Go subscription: self-review. Opus 5.5 when the Claude subscription is active. |
| Mimo V2.6 Flash | Opus 5.5 (Claude sub) | With Claude active: different and the strongest model in the palette (positioning-based — no τ-bench measured). Without it: nothing is at or above Mimo *and* different, so self-review is the only rule-2-valid option, the deliberate default. |
| Free preview models | Heavy-tier pick | Treat as light work. |

Self-review (the same model marking its own work) is rule-3-violating but
rule-2-valid; at the Mimo tier without an active Claude subscription it is
the only valid option — not a last resort here, the deliberate default.

## The three rules

1. **Three tiers**: heavy / light / batch, each mapped directly above. No
   ranked list, no rung-skipping.
2. **Review at least as strong as the work model.** Never review with a
   weaker model than the one that did the work.
3. **Prefer a different model for review than the one that did the work** —
   catches blind spots a model has about its own output. When no
   different model at or above the work model's strength exists (Mimo,
   without an active Claude subscription), self-review is the only valid
   option.

## OpenRouter (per-token)

Cost/turn = 10k new input + 40k cache-read + 2k output, from the same
pricing snapshot as the Go rows below.

| Model | in $ | out $ | cache $ | Cost/turn | Notes |
|---|---|---|---|---|---|
| Ling 3.0 Flash | 0.021 | 0.063 | 0.0042 | ≈ $0.0005 | Batch tier. Only one healthy provider — availability risk. 262k context. |
| GLM 5.3 Flash | 0.15 | 0.50 | 0.03 | ≈ $0.0037 | Light default. 1M context. |
| DeepSeek V4.1 Flash | 0.30 | 1.20 | 0.006 | ≈ $0.0056 | Light swap-in for warm-cache sessions. 1M context. |
| DeepSeek V4 Pro | 0.287 | 0.575 | 0.024 | ≈ $0.0050 | Heavy tier. 1M context. |

## OpenCode Go (subscription)

Fixed monthly plan ($10 Go / $40 Go Plus); each model draws down a monthly
budget, split 5 h = 20 %, week = 50 %, month = 100 %. An empty budget
blocks the model — or falls back to paid balance if "Use balance" is on in
the Console. Go peak/off-peak applies only to the DeepSeek-V4 family.

| Model | in $ | out $ | cache $ | Budget | Cost/turn | Notes |
|---|---|---|---|---|---|---|
| free preview pair (`step-5`, `longcat`) | 0 | 0 | – | unlimited (time-limited) | ≈ $0 | Batch tier on Go; no benchmarks measured. |
| Mimo V2.6 Flash | 0.14 | 0.28 | 0.0028 | $60 | ≈ $0.0021 | Heavy tier on Go; strongest τ-bench in the palette. |
| GLM 5.3 Flash | 0.15 | 0.50 | 0.03 | $60 | ≈ $0.0037 | Light default. |
| DeepSeek V4.1 Flash | 0.15 / 0.30 (off-peak / peak) | 0.60 / 1.20 | 0.003 / 0.006 | $60 | ≈ $0.0028 / $0.0056 | Peak = 01:00–04:00 and 06:00–10:00 UTC, Mo–Fr; everything else (incl. weekends) is off-peak. |

## Claude (Anthropic subscription)

Flat-rate (Claude Pro / Max). Within the subscription, a call's cost is
quota — rolling 5-h usage windows — not money. The prices below are the
API rates: the fallback billing path and the honest "expensive" benchmark.

Cost/turn = 10k new input + 40k cache-read + 2k output, API pricing.

| Model | Role | Cost/turn | Notes |
|---|---|---|---|
| Opus 5.5 | heavy — Claude path | ≈ $0.088 | Fixed reasoning depth, no effort knob. Up to 1M context. Role positioning-based — no τ-bench measured for Claude in this snapshot. |
| Sonnet 5 | light escalation; light/batch cover when Claude is the only active path | ≈ $0.048 | Fixed reasoning depth, no effort knob. |

## Glossary

- **Token** — unit of billing, roughly 4 characters.
- **Input** — what you send the model (prompt, files, history). Cheap.
- **Output** — what it writes back. 2-5x the price of input.
- **Cache-read** — recurring text (system prompt, repo content) served from
  the provider's cache instead of reprocessed — much cheaper than input.
  Lower price here is good.
- **Effort / reasoning variant** (`low`/`high`/`max`, or a per-provider
  equivalent) — how much the model reasons before answering. None of the
  models here exposes this knob; omit the field.
- **Tier / weight class** — heavy vs light vs batch, see "The three rules".

## Caveats

- Prices and model names shift fast; this is a manually maintained
  snapshot, not a live feed. τ-bench sample is small (n ≈ 50).
- Ling 3.0 Flash has only one healthy provider on OpenRouter — if its
  routing is down, fall back to GLM for batch work.
- Role labels come from measured τ-bench plus price, not positioning —
  except the Claude rows: Opus/Sonnet are carried over from the 2026-10-08
  snapshot and positioned by price/strength only, no τ-bench measured.
  Re-verify (refresh mode, anthropic.com) before a high-stakes call.
- The OpenRouter and Go picks only work if the matching provider is
  configured/authenticated in OpenCode (`openrouter-meludi`,
  `opencode-go`); the Claude picks only work if the Anthropic subscription
  is listed as active in `state/subscriptions.local.md` — check before
  relying on any path.
