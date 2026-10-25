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

The previous catalog claimed a 2026-10-08 verification date without carrying source evidence for each offering or review comparison. Entries below retain those names, intended roles, and illustrative cost snapshots as **unverified historical data**. This change performs no vendor research. It does not endorse these model names, availability, prices, context sizes, quotas, or comparative claims today. Unverified and removed records are excluded from recommendations.

A verified model requires official source links and a verification date. Verify each provider offering and its access path separately. A refresh must reconcile model IDs, aliases, roles, offerings, review edges, and every affected recommendation rule together. Removed IDs cannot remain in review edges. Clear unsupported review claims rather than asserting equal capability.

Date only the records actually checked; a partial refresh leaves other records unverified with their original dates. User confirmation of access does not verify a vendor offering or a comparative strength claim. Present the full proposed data/routing diff for approval before applying a refresh. Current vendor verification is a separate scoped research task.

Cost snapshots below came from the old illustrative turn (10k input, 40k cached input, 2k output); they are not current prices. Subscription quota and API billing are separate access paths. Re-verify pricing inputs and calculations before using them for cost advice.

## Selection data

`priority` maps eligible work tiers to within-provider ordering. `reviews` contains model IDs that this model may review, including itself only when self-review is assessed as suitable. Empty review lists mean no established review eligibility. Provider aliases normalize spelling; unknown providers require clarification.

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
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.0005,
          "verifiedOn": null,
          "sources": []
        }
      ]
    },
    {
      "id": "glm-5.3-flash",
      "name": "GLM 5.3 Flash",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "light": 0,
        "batch": 10
      },
      "reviews": [],
      "offers": [
        {
          "provider": "openrouter",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.0037,
          "verifiedOn": null,
          "sources": []
        },
        {
          "provider": "opencode-go",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.0037,
          "verifiedOn": null,
          "sources": []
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
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.0056,
          "verifiedOn": null,
          "sources": []
        },
        {
          "provider": "opencode-go",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.0056,
          "verifiedOn": null,
          "sources": []
        }
      ]
    },
    {
      "id": "deepseek-v4-pro",
      "name": "DeepSeek V4 Pro",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "heavy": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "openrouter",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.005,
          "verifiedOn": null,
          "sources": []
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
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.0021,
          "verifiedOn": null,
          "sources": []
        }
      ]
    },
    {
      "id": "step-5-preview",
      "name": "Step 5 Preview Free",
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
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0,
          "verifiedOn": null,
          "sources": []
        }
      ]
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
      ]
    },
    {
      "id": "opus-5.5",
      "name": "Opus 5.5",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "heavy": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "claude",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.088,
          "verifiedOn": null,
          "sources": []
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
      ]
    },
    {
      "id": "gpt-6-astra",
      "name": "GPT-6 Astra",
      "verification": "unverified",
      "verifiedOn": null,
      "sources": [],
      "priority": {
        "heavy": 0
      },
      "reviews": [],
      "offers": [
        {
          "provider": "chatgpt",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.24,
          "verifiedOn": null,
          "sources": []
        }
      ]
    },
    {
      "id": "gpt-6-luna",
      "name": "GPT-6 Luna",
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
          "provider": "chatgpt",
          "verification": "unverified",
          "snapshotCostPerTurnUSD": 0.006,
          "verifiedOn": null,
          "sources": []
        }
      ]
    }
  ]
}
```
