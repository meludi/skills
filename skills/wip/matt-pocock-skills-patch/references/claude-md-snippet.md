### Code review model policy

Spawn `/code-review`'s Standards and Spec sub-agents with `model: opus` by default, regardless of the model driving the invoking (implementing) session — a reasoning-quality floor that, in the common case, also reviews with a different model than the one that wrote the code. If the user names a different model when invoking review (e.g. "review with sonnet"), use that instead — Claude family only (sonnet/opus/haiku/fable); other providers are out of scope. No cost/latency gate before spawning. This convention lives here, not in the pinned `.agents/skills/code-review/SKILL.md` — see `docs/agents/skills-overview.md`, "Overriding a pinned skill", for why.

### Wayfinder unresolved-tickets overview — local-markdown flavor

Use this variant for the Local Markdown tracker. Run `/matt-pocock-skills-patch audit [effort] [--no-resolved]` from the target root. It reports planning states (including confirmed `Type: task` prerequisites), unchecked implementation follow-up (`NO-TASK`), implementation triage (`Type: implementation`), and classification gaps (`REVIEW`/`UNKNOWN`). See `docs/agents/issue-tracker.md` for identity and in-place migration rules. New prerequisite tasks require `Purpose: prerequisite`; add `Type: implementation` to `to-tickets` output. Unconfirmed legacy markers require review rather than automatic reinterpretation. A review/unknown result makes the audit incomplete; `--no-resolved` hides completed implementations only.

Present every reported ticket by its real title, number, type, and file link, one line per ticket. Keep raw triage statuses; consult `docs/agents/triage-labels.md` for renamed roles. Preserve existing paths and `Task:` follow-up links. Add follow-up only after a human deliberately checks the outcome; the script never infers implementation from a closed decision.

### Wayfinder unresolved-tickets overview — GitHub flavor

Use this variant for the GitHub tracker. Run `/matt-pocock-skills-patch audit [map#] [--no-resolved]`. It paginates map children, dependencies, and follow-up comments. It reports planning states (including confirmed `wayfinder:task` prerequisites), unchecked follow-up (`NO-TASK`), implementation triage (`implementation` label), and classification/data gaps (`REVIEW`/`UNKNOWN`). See `docs/agents/issue-tracker.md` for identity and in-place migration rules. New prerequisites require `Purpose: prerequisite` in the body; add `implementation` to `to-tickets` output. Unconfirmed legacy or conflicting labels require review. Missing API data never means an empty map or an unblocked issue. Incomplete audits exit 1; `--no-resolved` hides completed implementations only.

Present each reported issue by its real title, number, type, and link, one line per ticket. Keep raw triage labels or native closed state. Preserve issue identities and `Task:` links; post follow-up only after deliberate human checking. Insert only the variant matching the project's tracker.
