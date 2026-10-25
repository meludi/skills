# which-model

Recommend a work or review model using a bundled catalog and personal provider preferences. Recommendations do not switch the running agent's model. See [SKILL.md](SKILL.md) for the workflow and [catalog.md](references/catalog.md) for the authoritative selection policy and verification state.

## Commands

| Command | Purpose |
|---|---|
| `/which-model <task or file>` | Work recommendation |
| `/which-model review <task or file>` | Reviewer for a known work model |
| `/which-model <directory>` | Grouped open-ticket recommendations |
| `/which-model subscriptions` | Edit default order, on-request providers, and confirmed access |
| `/which-model refresh` | Propose a sourced catalog and routing update; apply after confirmation |
| `/which-model help` | Read-only command help |

Use one of `--heavy`, `--light`, or `--batch` to fix the work tier. Review ignores these tier flags. `--provider chatgpt` exclusively restricts both primary and fallback to ChatGPT. `--provider claude,openrouter` permits exactly those two. Repeated filters are combined; unknown or empty values require clarification. A filter never changes saved preferences or grants access.

## Personal state

`state/subscriptions.local.md` is ignored personal state. Default provider order resolves preference among suitable choices; on-request providers remain in the catalog but require an explicit filter. Confirmed available access is a separate field. First use asks for these choices; legacy subscription lists are migrated in place only after confirmation. An empty profile is valid and yields no recommendation.

Keep `*/which-model/state/` ignored if an installation tracks its skill directory. The distributable skill does not contain a user's profile.

## Selection helper and verification

Python 3 runs `scripts/select.py` after the agent classifies the task. It reads the JSON selection data inside the catalog, applies the profile and exclusive filter, and returns JSON without network calls or state writes. `--tier heavy` selects work; `--review <catalog-model-id>` selects a reviewer. `--catalog` and `--state` can point to explicit files. Exit 2 requests clarification or data repair; a valid empty eligible set returns `no-match` with no recommendation.

Unverified or removed catalog entries cannot produce recommendations. The [source check](references/provider-research.md) supports a partial refresh of work offerings; unsupported historical roles and review relationships remain unavailable. Public offering verification does not establish account-specific model entitlement. A refresh includes routing and review rules as well as names and prices; source evidence and dates belong to the records actually checked.

## Install and update

Install globally:

```bash
npx skills@1.7.0 add -g meludi/skills --skill which-model -y
```

Update:

```bash
npx skills@1.7.0 update -g -y which-model
```

Skill updates should preserve ignored personal state; use `subscriptions` when access or preferences change. Python 3 is required for deterministic selection.
