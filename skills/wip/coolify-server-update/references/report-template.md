# Report Template

Write in English, regardless of the walkthrough language. Replace `<…>` with values
from the project config.

```markdown
# Server Update Report — YYYY-MM-DD

**Server**: <server description> | Ubuntu LTS
**Update type**: Security only / Full update / Assessment only (stopped after Step 3)
**Risk rating**: Low / Medium / High / Stop — one-line reason
**Execution mode**: manual / cmux
**Duration**: ~X minutes
**Reboot required**: Yes / No / Unknown
**Snapshot**: Created (identifier, server, capture time) / skipped (reason) / availability unknown

---

## Pre-Update State

| Check | Value | Assessment |
|-------|-------|------------|
| Ubuntu version | | |
| Disk usage | | compare against previous report — note the delta, not just the value |
| Memory (available) | | |
| Swap used | | |
| Uptime | | |
| Docker containers | X/<expected> Up | |
| Package holds | none (expected) / list | any unexpected hold needs a stated reason |
| Status page | All operational / issues found | |
| Pending packages | X total / Y security | |
| Docker / containerd / kernel / glibc | none / list | major jump → dedicated window |
| Reboot pending before run | Yes (packages known/unknown) / No / Unknown | |
| Coolify / Traefik | running → latest | |

## Updates Applied

**Packages available**: X — list which were installed and which were rejected, with the reason

| Package | Change | Installed? |
|---------|--------|------------|
| | | Yes / No — on hold / not a security origin |

**Already applied by the automatic timer**: list or none — do not silently
attribute these to the manual run

**Scope limit**: host patches do not reach containers (each image ships its own
libraries) — note when relevant, e.g. for OpenSSL

## Reboot

- **Required**: Yes / No / Unknown
- **Packages requiring reboot**: list or n/a
- **Origin**: this run / a prior automatic unattended-upgrades run
- **Downtime**: measured against the status page — state "no outage registered"
  only if it actually showed none

## Post-Update Verification

| Check | Status |
|-------|--------|
| Kernel version | |
| Docker containers | X/X Up-healthy |
| Status page | All operational / issues found |

## Coolify & Traefik

| Component | Before | After | Status |
|-----------|--------|-------|--------|
| Coolify platform | vX.X.X | vX.X.X | updated / already current |
| Traefik proxy | vX.X.X | vX.X.X | updated / already current |
| Traefik downtime | n/a | ~X sec | |

For Traefik, record the version reported by `traefik version` — not the one
Coolify announced. State whether it was a patch (restart only) or a minor jump
(tag edit required), and summarise the breaking-changes assessment.

## Cleanup

| Metric | Before | After |
|--------|--------|-------|
| Disk used | | |
| Images | | |
| Build cache | | |

**Freed**: X — if this differs materially from what `docker system df` reported as
reclaimable, explain why rather than leaving the discrepancy unexplained.

## Issues & Notes

- None / describe any problems and steps taken
- Include corrections: if an estimate made during the run turned out wrong, record
  the corrected diagnosis, not just the final numbers

## Recovery, if needed

- **Observed impact**: confirmed affected functions / still working / unknown
- **Evidence and suspected cause**: separate observations from hypotheses
- **Proposed action and effects**: target, supporting evidence, disruption, risks
- **Approval**: who approved which concrete action; pending / declined if applicable
- **Snapshot, if proposed**: exact target, usable snapshot identifier and capture time
- **Potential data loss**: writes at risk since capture; explicit acceptance or unknown
- **Executed action**: actual action / none; do not infer execution from a proposal
- **Verification**: affected functions checked, evidence, and remaining gaps
- **Next owner/action**: follow-up or escalation, including no usable recovery route

## Outcome

Completed successfully / Completed with issues / Failed / Recovery pending /
Verification incomplete / State unknown

State whether recovery was actually performed and verified. A failed run does not
mean a snapshot was restored. Preserve known requirements when details are unknown.

Open items tracked in <open-items file, relative link>.
```
