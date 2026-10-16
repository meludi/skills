# which-model

User-invoked (`/which-model`), also triggers on "which model should I use
for X" style questions. See [`SKILL.md`](./SKILL.md) for the full
instructions.

## Why this exists

Picking a model per task was ad hoc - easy to default to
"whatever I used last" instead of matching cost/strength to what the task
actually needs. This skill turns a maintained price/role catalog into an
actual per-task recommendation, and tracks which subscriptions (OpenCode Go,
OpenRouter, Claude, ChatGPT) are active so it never recommends a model you
can't actually use.

## What it does

Classifies the task (heavy/light/trivial-batch tier, work vs. review),
then picks a model from `references/catalog.md` - restricted to
providers listed as active in `state/subscriptions.local.md` (asked once,
remembered after). Output is short: pick, fallback, one-line why.

| Piece | Role |
|---|---|
| `references/catalog.md` | The bundled, manually maintained model catalog - the curated OpenCode palette (OpenRouter: GLM 5.3 Flash, DeepSeek V4.1 Flash, Ling 3.0 Flash, DeepSeek V4 Pro; Go adds Mimo V2.6 Flash and a free preview pair; active Claude/Anthropic and ChatGPT/OpenAI subscriptions add Opus 5.5, Sonnet 5, GPT-6 Astra and GPT-6 Luna), each with a tier role. |
| `state/subscriptions.local.md` | Local, personal, git-ignored - which providers (OpenCode Go, OpenRouter, Claude, ChatGPT) are active. Created on first use. |

## Modes

| Command | Does |
|---|---|
| `/which-model [flags] <task\|path>` or no command word | Work recommendation - which model should *do* the task. Default. |
| `/which-model review [flags] <task\|path>` | Review recommendation - which model should *review* work already done, per the catalog's "Review" table (light/batch work → heavy pick; DeepSeek V4 Pro work → Mimo V2.6 Flash; Mimo work → the subscription flagship when a subscription path is active, otherwise self-review; Opus/Astra work → the other flagship when both subscriptions are active, otherwise self-review). |
| `/which-model refresh` | Re-verifies `references/catalog.md` against current official sources (fully automatic web search per provider; only asks about a provider whose search comes up empty), shows a before/after diff, and updates the catalog + "Last verified" date on confirmation. |
| `/which-model subscriptions` | Asks which providers are currently active and replaces the saved provider list in `state/subscriptions.local.md`. |
| `/which-model [flags] <directory>` | Automatic (no separate command word) - a directory argument (e.g. a wayfinder `issues/` folder) scans every ticket that isn't resolved/closed, groups "needs a human, not a model" tickets (`ready-for-human`/`needs-triage`/`needs-info`) separately from ones it actually recommends for, and reports one grouped table instead of a single recommendation. |
| `/which-model help` | Read-only. Lists these modes plus the flag table below, points here for full detail. |

Argument: a task description, a path to a file describing it (e.g. a
wayfinder ticket) - read and used as the description - or a path to a
directory, which switches to the batch-tickets row above. No argument at
all: uses the task already under discussion in the conversation.

## Flags

Optional, combinable per the rules below - pin an axis instead of letting
it be inferred from the task description. Apply to both `review` and the
default mode.

| Flag | Axis | Effect |
|---|---|---|
| `--heavy` | tier (work) | Pin the tier to heavy. No-op in `review` mode. |
| `--light` | tier (work) | Pin the tier to light. No-op in `review` mode. |
| `--batch` | tier (work) | Pin the tier to batch/trivial. No-op in `review` mode. |

### Interactions

| Combination | Result |
|---|---|
| `--heavy` / `--light` / `--batch` together | Invalid - at most one; the skill asks instead of guessing. |
| `review` mode + `--heavy`/`--light`/`--batch` | Accepted but ignored - review never uses the work tiers. |

## Install

Not tied to any one project - install globally.

```bash
npx skills@1.7.0 add -g meludi/skills --skill=which-model -y
```

## Update

```bash
npx skills@1.7.0 update -g -y which-model
```

## After install or update

| When | Do this |
|---|---|
| After install | Nothing required - first `/which-model` invocation asks for active subscriptions itself. |
| After `npx skills update` | Nothing required unless the update changed the catalog in a way that invalidates your stored subscriptions (it won't on its own) - `state/subscriptions.local.md` isn't part of the versioned skill content and survives an update untouched. |

Use `/which-model subscriptions` whenever your active providers change; this updates the local list that controls eligible recommendations.

## Prerequisites

None. Works standalone; recommendations are only as good as
`references/catalog.md` - see its own "Caveats" section before relying on
it for an expensive or high-stakes call.

## Maintenance

The catalog is self-contained on purpose (see `SKILL.md`, "Maintenance")
rather than reading any other personal notes file - run `/which-model
refresh` to re-verify it against current official sources, or edit
`references/catalog.md` directly.
