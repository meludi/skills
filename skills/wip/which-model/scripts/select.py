#!/usr/bin/env python3
"""Apply the catalog policy after the agent classifies a task.

No network calls or state writes. Provider availability is a user-confirmed
input; catalog verification establishes offerings, not account entitlement.
"""

import argparse
import json
import re
import sys
from pathlib import Path

SKILL = Path(__file__).resolve().parent.parent


def load_catalog(path):
    match = re.search(r"<!-- selection-data -->\s*```json\s*(.*?)\s*```", path.read_text(), re.S)
    if not match:
        raise ValueError("Catalog selection data is missing")
    data = json.loads(match[1])
    providers, models = data["providers"], data["models"]
    ids = [p["id"] for p in providers]
    keys = [m["id"] for m in models]
    if len(set(ids)) != len(ids) or len(set(keys)) != len(keys):
        raise ValueError("Duplicate catalog identity")
    aliases = {}
    for provider in providers:
        for alias in [provider["id"], *provider.get("aliases", [])]:
            normalized = alias.strip().casefold()
            if normalized in aliases and aliases[normalized] != provider["id"]:
                raise ValueError("Conflicting provider alias")
            aliases[normalized] = provider["id"]
    for model in models:
        if model["verification"] not in {"verified", "unverified", "removed"}:
            raise ValueError("Invalid model verification")
        if not set(model["priority"]).issubset({"batch", "light", "heavy"}):
            raise ValueError("Unknown task tier")
        if any(type(rank) is not int or rank < 0 for rank in model["priority"].values()):
            raise ValueError("Invalid tier priority")
        if not set(model["reviews"]).issubset(keys):
            raise ValueError("Review rule refers to a missing model")
        if model["verification"] == "verified" and not (model.get("sources") and model.get("verifiedOn")):
            raise ValueError("Verified models require sources and a verification date")
        for offer in model["offers"]:
            if offer["provider"] not in ids or offer["verification"] not in {"verified", "unverified", "removed"}:
                raise ValueError("Invalid provider offering")
            if offer["verification"] == "verified" and not (offer.get("sources") and offer.get("verifiedOn")):
                raise ValueError("Verified offerings require sources and a verification date")
    return data, aliases


def provider_list(value, aliases):
    # A wholly blank value is a deliberate empty selection (an unset profile
    # field, or an unset filter - the latter still rejected downstream for
    # requiring at least one provider). A nonempty value with any blank
    # element (leading/trailing/repeated commas) is malformed input, not a
    # deliberate empty one, and must not silently lose that element.
    if not value.strip():
        return []
    result = []
    for item in value.split(","):
        name = item.strip().casefold()
        if not name:
            raise ValueError("Empty provider value in a nonempty provider filter")
        if name not in aliases:
            raise ValueError(f"Unknown provider: {item.strip()}")
        if aliases[name] not in result:
            result.append(aliases[name])
    return result


def load_profile(path, aliases):
    if not path.exists():
        raise ValueError("Provider profile missing; ask for defaults, on-request providers, and available access")
    text = path.read_text()
    if not text.strip():
        return {"default": [], "on-request": [], "available": []}
    fields = {}
    for line in text.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        key, separator, value = line.partition(":")
        key = key.strip().casefold()
        if not separator or key not in {"default", "on-request", "available"} or key in fields:
            raise ValueError("Legacy or invalid profile; confirm migration before rewriting personal state")
        fields[key] = provider_list(value, aliases)
    if set(fields) != {"default", "on-request", "available"}:
        raise ValueError("Profile requires Default, On-request, and Available fields")
    if set(fields["default"]) & set(fields["on-request"]):
        raise ValueError("A provider cannot be both default and on-request")
    if not set(fields["available"]).issubset(set(fields["default"]) | set(fields["on-request"])):
        raise ValueError("Available providers require an explicit default or on-request preference")
    return fields


def select(data, profile, providers=None, tier="light", review=None):
    allowed = providers if providers is not None else profile["default"]
    known = {m["id"]: m for m in data["models"]}
    if review is not None and review not in known:
        raise ValueError("Unknown work model; establish its catalog identity before review selection")
    order = list(dict.fromkeys([*profile["default"], *profile["on-request"], *allowed]))
    candidates = []
    for model in known.values():
        if model["verification"] != "verified":
            continue
        if review is None and tier not in model["priority"]:
            continue
        if review is not None and review not in model["reviews"]:
            continue
        for offer in model["offers"]:
            provider = offer["provider"]
            if provider not in allowed or provider not in profile["available"] or offer["verification"] != "verified":
                continue
            candidates.append({"provider": provider, "model": model["id"], "name": model["name"],
                               "selfReview": review == model["id"],
                               "priority": model["priority"].get(tier, 0)})
    candidates.sort(key=lambda c: (c["selfReview"], order.index(c["provider"]), c["priority"], c["model"]))
    # Another route to the same model is not an independent fallback/reviewer.
    unique = []
    seen = set()
    for candidate in candidates:
        if candidate["model"] not in seen:
            seen.add(candidate["model"])
            unique.append({k: v for k, v in candidate.items() if k != "priority"})
    return {"status": "recommendation" if unique else "no-match", "allowedProviders": allowed,
            "unavailableProviders": [p for p in allowed if p not in profile["available"]],
            "primary": unique[0] if unique else None,
            "fallback": unique[1] if len(unique) > 1 else None,
            "reason": "Only verified, suitable models on permitted, confirmed access paths are eligible"
                      if unique else "No verified, suitable model is available inside the provider selection"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=SKILL / "references/catalog.md")
    parser.add_argument("--state", type=Path, default=SKILL / "state/subscriptions.local.md")
    parser.add_argument("--provider", action="append", help="Exclusive comma-separated provider IDs; repeatable")
    parser.add_argument("--tier", choices=["batch", "light", "heavy"], default="light")
    parser.add_argument("--review", help="Catalog ID of the model that produced the work")
    args = parser.parse_args()
    try:
        data, aliases = load_catalog(args.catalog)
        profile = load_profile(args.state, aliases)
        providers = None if args.provider is None else provider_list(",".join(args.provider), aliases)
        if providers == []:
            raise ValueError("--provider requires at least one provider")
        result = select(data, profile, providers, args.tier, args.review)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        print(json.dumps({"status": "needs-confirmation", "reason": str(error)}))
        return 2
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
