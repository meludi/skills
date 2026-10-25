# Model catalog

## Selection policy

This file is the single authority for model identities, task roles, within-provider priorities, offerings, verification, and review eligibility. The skill describes how to apply it. The selection helper reads only the JSON block below; update that block when changing routing.

1. Restrict providers to the explicit filter, or the profile's ordered Default list when no filter is given. On-request providers require an explicit filter. A filter never adds access or modifies the profile.
2. Intersect that set with confirmed Available access. Provider access does not imply every model offering is included in that subscription or account. Mark an offer verified only for the documented access path; ask about account-specific restrictions before recommending a restricted offer.
3. For work, keep verified models with a priority entry for the requested tier and verified offerings on those access paths. Lower priority numbers win within a provider. Profile order sets provider precedence after suitability is established.
4. For review, keep verified models whose `reviews` list explicitly includes the work model's ID. Each edge asserts assessed suitability at least equal to that work model for this use; establish evidence before adding it. Prefer a different model, then apply profile/provider order. A self-edge permits clearly labelled self-review, never independent review.
5. Return the first eligible model and the next distinct eligible model as fallback. Reaching the same model through another provider is not a distinct fallback. All choices stay inside the permitted providers; no eligible choice means no recommendation. A missing fallback is a valid explicit result.

Task tiers: `batch` is mechanical editing, `light` is ordinary bounded work, and `heavy` is architecture or difficult/risky work. Review uses explicit eligibility edges rather than assuming a global strength ranking from names, prices, or one benchmark.

## Verification and refresh

The previous catalog claimed a 2026-10-08 verification date without per-offering evidence. A partial source check is documented in [Provider catalog source check](provider-research.md). Verification dates and sources belong to individual records and offerings; this is not a whole-catalog verification claim. Work priorities are repository policy judgments based on the cited task descriptions, not measured quality guarantees. Public product support does not establish entitlement for a particular account; check each offering's access notes. Historical cost snapshots and unsupported work roles remain unverified, and no review eligibility is asserted by this refresh. Unverified and removed records are excluded from recommendations.

A verified model requires official source links and a verification date. Verify each provider offering and its access path separately. A refresh must reconcile model IDs, aliases, roles, offerings, review edges, and every affected recommendation rule together. Removed IDs cannot remain in review edges. Clear unsupported review claims rather than asserting equal capability.

Date only the records actually checked; a partial refresh leaves other records unverified with their original dates. User confirmation of access does not verify a vendor offering or a comparative strength claim. Present the full proposed data/routing diff for approval before applying a refresh. Current vendor verification is a separate scoped research task.

Cost snapshots below came from the old illustrative turn (10k input, 40k cached input, 2k output); they are not current prices. Subscription quota and API billing are separate access paths. Re-verify pricing inputs and calculations before using them for cost advice.

## Selection data

`priority` maps eligible work tiers to within-provider ordering. `reviews` contains model IDs that this model may review, including itself only when self-review is assessed as suitable. Empty review lists mean no established review eligibility. Provider aliases normalize spelling; unknown providers require clarification. Internal model IDs identify models; `modelId` on an offering records the exact provider-facing identifier without turning a second route into a distinct model. `accessNotes` record restrictions to confirm before using that route.

<!-- selection-data -->
```json
{
  "schemaVersion": 1,
  "snapshotDate": "2026-10-08",
  "providers": [
    {
      "id": "claude",
      "aliases": [
        "anthropic",
        "Claude (Anthropic)"
      ]
    },
    {
      "id": "chatgpt",
      "aliases": [
        "openai",
        "ChatGPT (OpenAI)"
      ]
    },
    {
      "id": "opencode-go",
      "aliases": [
        "go",
        "OpenCode Go"
      ]
    },
    {
      "id": "openrouter",
      "aliases": []
    }
  ],
  "models": [
    {
      "id": "ling-3.0-flash",
      "name": "Ling 3.0 Flash",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "batch": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "openrouter",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.0005,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://openrouter.ai/inclusionai/ling-3.0-flash"
          ],
          "modelId": "inclusionai/ling-3.0-flash",
          "accessNotes": "Requires configured, funded OpenRouter access; not covered by Claude/ChatGPT subscriptions."
        }
      ],
      "verificationNotes": "Offering identity has sources, but the retained work-role assignment remains unverified; excluded from recommendations."
    },
    {
      "id": "glm-5.3-flash",
      "name": "GLM 5.3 Flash",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://openrouter.ai/z-ai/glm-5.3-flash"
      ],
      "priority": {
        "light": 0,
        "batch": 10
      },
      "reviews": [],
      "offers": [
        {
          "provider": "openrouter",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.0037,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://openrouter.ai/z-ai/glm-5.3-flash"
          ],
          "modelId": "z-ai/glm-5.3-flash",
          "accessNotes": "Requires configured, funded OpenRouter access; not covered by Claude/ChatGPT subscriptions."
        },
        {
          "provider": "opencode-go",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.0037,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://opencode.ai/v2/docs/console/go/"
          ],
          "modelId": "glm-5.3-flash",
          "accessNotes": "Requires active Go access; optional Extra Usage may spend separate credits."
        }
      ]
    },
    {
      "id": "deepseek-v4.1-flash",
      "name": "DeepSeek V4.1 Flash",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "light": 10
      },
      "reviews": [],
      "offers": [
        {
          "provider": "openrouter",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.0056,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://openrouter.ai/deepseek/deepseek-v4.1-flash"
          ],
          "modelId": "deepseek/deepseek-v4.1-flash",
          "accessNotes": "Requires configured, funded OpenRouter access; not covered by Claude/ChatGPT subscriptions."
        },
        {
          "provider": "opencode-go",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.0056,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://opencode.ai/v2/docs/console/go/"
          ],
          "modelId": "deepseek-v4.1-flash",
          "accessNotes": "Requires active Go access; optional Extra Usage may spend separate credits. Global regions must be enabled; confirm that setting before use."
        }
      ],
      "verificationNotes": "Offering identity has sources, but the retained work-role assignment remains unverified; excluded from recommendations."
    },
    {
      "id": "deepseek-v4-pro",
      "name": "DeepSeek V4 Pro",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://openrouter.ai/deepseek/deepseek-v4-pro"
      ],
      "priority": {
        "heavy": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "openrouter",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.005,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://openrouter.ai/deepseek/deepseek-v4-pro"
          ],
          "modelId": "deepseek/deepseek-v4-pro",
          "accessNotes": "Requires configured, funded OpenRouter access; not covered by Claude/ChatGPT subscriptions."
        }
      ]
    },
    {
      "id": "mimo-v2.6-flash",
      "name": "Mimo V2.6 Flash",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "heavy": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "opencode-go",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.0021,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://opencode.ai/v2/docs/console/go/"
          ],
          "modelId": "mimo-v2.6-flash",
          "accessNotes": "Requires active Go access; optional Extra Usage may spend separate credits."
        }
      ],
      "verificationNotes": "Offering identity has sources, but the retained work-role assignment remains unverified; excluded from recommendations."
    },
    {
      "id": "step-5-preview",
      "name": "Step 5 Preview",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "batch": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "opencode-go",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://opencode.ai/v2/docs/console/go/"
          ],
          "modelId": "step-5-preview",
          "accessNotes": "Requires active Go access; optional Extra Usage may spend separate credits."
        }
      ],
      "verificationNotes": "Current Go documentation lists a paid preview; historical zero-cost data is not current pricing or evidence of work suitability."
    },
    {
      "id": "longcat-2.5-preview",
      "name": "Longcat 2.5 Preview Free",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "batch": 1
      },
      "reviews": [],
      "offers": [
        {
          "provider": "opencode-go",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0,
          "verifiedOn": null,
          "sources": []
        }
      ],
      "verificationNotes": "Not found on the opened current Go list. Absence alone does not establish removal; keep unverified."
    },
    {
      "id": "claude-opus-5-5",
      "name": "Claude Opus 5.5",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://www.anthropic.com/claude/opus",
        "https://support.claude.com/en/articles/11940350-claude-code-model-configuration"
      ],
      "priority": {
        "heavy": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "claude",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.088,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://support.claude.com/en/articles/11940350-claude-code-model-configuration",
            "https://www.anthropic.com/claude/opus"
          ],
          "modelId": "claude-opus-5-5",
          "accessNotes": "Paid plan and target model availability must be confirmed for the account."
        }
      ]
    },
    {
      "id": "sonnet-5",
      "name": "Sonnet 5",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "light": 0,
        "batch": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "claude",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.048,
          "verifiedOn": null,
          "sources": []
        }
      ],
      "verificationNotes": "Historical internal shorthand retained without silently identifying it as Sonnet 5.5. Older versions are not part of this refreshed default policy."
    },
    {
      "id": "gpt-6-astra",
      "name": "GPT-6 Astra",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://developers.openai.com/api/docs/models/gpt-6-astra",
        "https://learn.chatgpt.com/docs/models"
      ],
      "priority": {
        "heavy": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "chatgpt",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.24,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://learn.chatgpt.com/docs/models"
          ],
          "modelId": "gpt-6-astra",
          "accessNotes": "Work/Codex availability depends on plan, client, rollout, and workspace policy; separate from API billing."
        }
      ]
    },
    {
      "id": "gpt-6-luna",
      "name": "GPT-6 Luna",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://developers.openai.com/api/docs/models/gpt-6-luna",
        "https://learn.chatgpt.com/docs/models"
      ],
      "priority": {
        "light": 0,
        "batch": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "chatgpt",
          "verification": "verified",
          "snapshotCostPerTurnUSD": 0.006,
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://learn.chatgpt.com/docs/models"
          ],
          "modelId": "gpt-6-luna",
          "accessNotes": "Work/Codex availability depends on plan, client, rollout, and workspace policy; separate from API billing."
        }
      ]
    },
    {
      "id": "claude-sonnet-5-5",
      "name": "Claude Sonnet 5.5",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://www.anthropic.com/claude-sonnet-5-5",
        "https://support.claude.com/en/articles/11940350-claude-code-model-configuration"
      ],
      "priority": {
        "light": 0,
        "batch": 10
      },
      "reviews": [],
      "offers": [
        {
          "provider": "claude",
          "modelId": "claude-sonnet-5-5",
          "verification": "verified",
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://support.claude.com/en/articles/11940350-claude-code-model-configuration"
          ],
          "accessNotes": "Public product support verified; confirm exact model access in the account/client before use."
        }
      ]
    },
    {
      "id": "claude-haiku-5-5",
      "name": "Claude Haiku 5.5",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://www.anthropic.com/claude-haiku-5-5",
        "https://support.claude.com/en/articles/11940350-claude-code-model-configuration"
      ],
      "priority": {
        "batch": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "claude",
          "modelId": "claude-haiku-5-5",
          "verification": "verified",
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://support.claude.com/en/articles/11940350-claude-code-model-configuration"
          ],
          "accessNotes": "Public product support verified; confirm exact model access in the account/client before use."
        }
      ]
    },
    {
      "id": "gpt-6.1-sol",
      "name": "GPT-6.1 Sol",
      "verification": "verified",
      "verifiedOn": "2026-10-25",
      "sources": [
        "https://developers.openai.com/api/docs/models/gpt-6.1-sol",
        "https://learn.chatgpt.com/docs/models"
      ],
      "priority": {
        "heavy": 10,
        "light": 10
      },
      "reviews": [],
      "offers": [
        {
          "provider": "chatgpt",
          "modelId": "gpt-6.1-sol",
          "verification": "verified",
          "verifiedOn": "2026-10-25",
          "sources": [
            "https://learn.chatgpt.com/docs/models"
          ],
          "accessNotes": "Public product support verified; confirm exact model access in the account/client before use."
        }
      ]
    }
  ]
}
```
