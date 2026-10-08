# Model catalog

Self-contained snapshot, not live data. Model names and prices move fast —
re-verify before a high-stakes or expensive call. Last verified 2026-10-08.

Two vendors, four models — nothing else is in scope for this skill:

- **Claude** (Anthropic) — direct subscription. `Opus 5.5`, `Sonnet 5`.
- **OpenCode Go / OpenRouter** — the two flash models, reachable either
  through the OpenCode Go flat-rate bundle or billed per token against your
  own OpenRouter credits (the `openrouter-meludi` provider in
  `opencode/opencode.json`). `GLM-5.3-Flash`, `DeepSeek V4.1 Flash`.

The two access paths to a flash model are **one entry each, not a ranked
pair** — pick whichever path you already pay for. Prices below are the
direct-OpenRouter per-token rates; the Go bundle's flat rate is close to
them, so the choice is about billing, not cost per call.

## Decision order (doing the work)

One model per role — a direct mapping, not a ranked list to walk.

| Tier | Model | Notes |
|---|---|---|
| Heavy | Claude Opus 5.5 | Architecture, hard/risky bugs, work that has to land right the first time. The only heavy-tier model in the palette. |
| Light | GLM-5.3-Flash or DeepSeek V4.1 Flash | The everyday driver. The two flashes are interchangeable — pick either (DeepSeek is marginally cheaper). |
| Light, escalated | Claude Sonnet 5 | Step up from the flashes when the task has a real quality bar, or flash output keeps needing rework. |
| Batch/trivial | GLM-5.3-Flash or DeepSeek V4.1 Flash | Mechanical edits — renames, formatting, one-liners, especially in volume. Same models as light. |

Light and batch deliberately share the same two models: for this palette the
cheap tier *is* the everyday light driver, so there is no separate cheaper
batch model to drop to. The tier only changes the bar for escalating to
Sonnet (light) or for accepting the cheapest available (batch).

## Review (any tier)

Per rules 2 and 3 below: never review with a model weaker than the one that
did the work, and prefer a *different* model than the one that did it.

| Work done with | Review with | Why |
|---|---|---|
| Claude Opus 5.5 | Claude Opus 5.5 | Self-review — nothing in the palette is at or above Opus *and* a different model, so Opus is the only rule-2-valid reviewer. |
| Claude Sonnet 5 | Claude Opus 5.5 | Different model, stronger. Both rules satisfied. |
| GLM-5.3-Flash / DeepSeek V4.1 Flash | Claude Sonnet 5 | Different model, stronger than either flash; use Opus instead for high-stakes work. |

Self-review (the same model marking its own work) is rule-3-violating but
rule-2-valid, and at the Opus tier it is the *only* valid option — not a
last resort here, the deliberate default.

## The three rules

1. **Three tiers**: heavy / light / batch, each mapped directly above. No
   ranked list, no rung-skipping.
2. **Review at least as strong as the work model.** Never review with a
   weaker model than the one that did the work.
3. **Prefer a different model for review than the one that did the work** —
   catches blind spots a model has about its own output. When no
   different model at or above the work model's strength exists (Opus),
   self-review is the only valid option.

## Claude (Anthropic)

| Model | Role | Cost/turn | Notes |
|---|---|---|---|
| Opus 5.5 | heavy — only heavy pick | ≈ $0.088 | Fixed reasoning depth, no effort knob. Up to 1M context. |
| Sonnet 5 | light — escalation pick | ≈ $0.048 | Fixed reasoning depth, no effort knob. |

Cost/turn = 10k new input + 40k cache-read + 2k output, from the same
pricing snapshot as the flash rows below.

## Flash models (OpenCode Go / OpenRouter)

| Model | Vendor | Role | Cost/turn | Notes |
|---|---|---|---|---|
| GLM-5.3-Flash | Zhipu AI | light default / batch | ≈ $0.0037 | Interchangeable with DeepSeek V4.1 Flash. |
| DeepSeek V4.1 Flash | DeepSeek | light default / batch | ≈ $0.0028 | Marginally cheaper; 1M context. |

Both are registered under the custom provider `openrouter-meludi` in
`opencode/opencode.json` (modelIDs `z-ai/glm-5.3-flash` and
`deepseek/deepseek-v4.1-flash`), and are also available through the
`opencode-go` subscription. No other model from either catalog is in scope
for this skill.

## Glossary

- **Token** — unit of billing, roughly 4 characters.
- **Input** — what you send the model (prompt, files, history). Cheap.
- **Output** — what it writes back. 2-5x the price of input.
- **Cache-read** — recurring text (system prompt, repo content) served from
  the provider's cache instead of reprocessed — much cheaper than input.
  Lower price here is good.
- **Effort / reasoning variant** (`low`/`high`/`max`, or a per-provider
  equivalent) — how much the model reasons before answering. None of the
  four models here exposes this knob; omit the field.
- **Tier / weight class** — heavy vs light vs batch, see "The three rules".

## Caveats

- Prices and model names shift fast across both vendors; this is a manually
  maintained snapshot, not a live feed.
- Role labels are derived from price and positioning, not measured
  benchmarks.
- The flash models are only useful if your setup actually reaches OpenCode
  Go or OpenRouter — check that both `opencode-go` and `openrouter-meludi`
  are configured/authenticated before relying on a light or batch pick.
