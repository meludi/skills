---
name: which-model
description: "Recommend a model for work or review from a maintained catalog and personal provider preferences. Supports exclusive provider filters, task tiers, ticket-directory reports, subscription preferences, and catalog refresh. Use when the user asks which model to use or invokes /which-model."
user-invocable: true
allowed-tools: Bash Read Write Edit Glob AskUserQuestion WebSearch
---

# Which Model

Classify the task, then apply [the catalog](references/catalog.md), the sole source for model identities, suitability, routing, and review rules. Run `python3 <skill>/scripts/select.py` to enforce the selection. Report primary, fallback (or none), and one short reason. A recommendation is advice; it does not switch the running agent's model.

## Modes and arguments

- `/which-model [flags] <task|path>`: recommend a work model. Without a task, use the task in the conversation; ask if absent.
- `/which-model review [flags] <task|path>`: recommend a reviewer. Establish the catalog ID of the work model first; ask if unknown.
- A file argument supplies the task description. A directory switches to the ticket report below, using work mode even if `review` was supplied; state that interpretation.
- `/which-model subscriptions`: manage the provider profile below, then stop.
- `/which-model refresh`: use Refresh below, then stop.
- `/which-model help`: show modes and flags, link README, then stop without reading/writing personal state.

| Flag | Behavior |
|---|---|
| `--heavy`, `--light`, `--batch` | At most one; fixes the work tier. Accepted but ignored in review mode. |
| `--provider <id[,id...]>` | Exclusive provider filter for primary and fallback; may be repeated. Use the catalog's provider IDs or aliases. |

Accept `--provider=value` as well. Reject unknown/empty provider values and conflicting tier flags with a concise clarification. A filter applies to this invocation only. For example `--provider chatgpt` excludes every other provider; `--provider claude,openrouter` permits exactly those two, subject to access and suitability. The helper's `--tier` is an internal argument, not an additional user-facing tier flag.

## Provider profile

Read `state/subscriptions.local.md` relative to this skill. It is local, personal, and git-ignored. It records separate ordered preferences and confirmed access:

```text
Default: <ordered provider IDs, or empty>
On-request: <provider IDs, or empty>
Available: <providers with confirmed usable access, or empty>
```

`Default` order is the preference among suitable models. `On-request` keeps a provider in the catalog without routine recommendations or automatic fallback. An explicit filter can select it. `Available` records confirmed access independently of preference; do not assume that a rarely used provider is still accessible. Ask about model/account-specific limits when relevant; an available provider alone does not establish entitlement to every offering.

If missing, ask for the default providers in priority order, providers used only on request, and confirmed access. When asking, list every provider ID currently in the catalog's `providers` array as an option (plus free text for anything not yet cataloged) — never a hardcoded subset. An empty selection is valid. Save only the user's answers. If the existing file is a legacy one-provider-per-line list, retain it and ask which are defaults versus on-request and in what order; migrate in place after confirmation, preserving its provider choices. Do not infer preferences from catalog order. Malformed/conflicting profiles require clarification, not guessed defaults.

`subscriptions` explicitly updates these fields. A provider filter never writes personal state. Help and refresh do not need this profile.

## Work and review selection

1. Classify work as batch, light, or heavy using the catalog definitions, unless a tier flag pins it. For review, establish the work model's exact catalog ID instead.
2. Read the catalog's Selection policy and verification state. Use the helper with `--tier <tier>` for work or `--review <work-model-id>` for review. Pass the exclusive `--provider` values unchanged if supplied. The helper reads the profile; optionally pass its path with `--state`.
3. Present the helper's eligible primary and distinct fallback. Explain unavailable providers or unverified catalog data when there is no match. State self-review explicitly. A missing suitable fallback is acceptable; never invent one outside the selection or drop to an unsuitable tier.
4. A helper error means clarification or catalog repair is required. A `no-match` is an explicit outcome, not permission to bypass the filter, verification, or access requirements. Do not refresh vendor facts automatically during an ordinary recommendation.

## Ticket directory report

Read Markdown tickets recursively, recognizing both plain and bold `Status:`/`Type:` fields. Skip files with neither field. Drop resolved/done/closed/wontfix tickets. Group ready-for-human/needs-triage/needs-info tickets as requiring a human rather than recommending a model for them. For other tickets (including blocked or parked ones), classify the described work and run selection with the same profile and provider filter; recommending a model does not make blocked work ready to execute.

Return one table grouped by primary model, with ticket path/title and one-line reason. Keep no-match, ambiguous ticket classification, and human-required rows visible. Apply tier flags to every row. Include a fallback once per group unless it varies. Unconfirmed legacy `Type: task` tickets from the patch must be shown as requiring classification review, not silently treated as implementation; follow the project's tracker conventions.

## Refresh

Research only official provider sources for the catalog providers, without loading personal state. Search current offerings, their exact access paths, and pricing separately from subscription quota. The catalog lists the facts and selection rules that must be reconciled.

Compare findings with every affected catalog record, role, offering, alias, review edge, and policy rule. Missing/contradictory evidence leaves a record unverified; removed offerings are marked removed. Do not preserve unsupported routing just because a name remains in a table. Distinguish factual offering verification from judgment about task or reviewer suitability.

Show the complete proposed diff with source links, dates, routing changes, and unresolved evidence. Apply only after the user confirms that diff. Date only verified records; never give an incomplete refresh a global fresh verification date. Validate the catalog with the helper and check that every routing/review reference resolves after the update. Leave personal preferences unchanged.
