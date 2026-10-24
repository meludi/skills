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
**Reboot required**: Yes / No
**Snapshot**: Created before the update / skipped (reason)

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
| Reboot pending before run | Yes (packages) / No | |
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

- **Required**: Yes / No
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

## Outcome

Completed successfully / Completed with issues / Failed — rollback to snapshot

Open items tracked in <open-items file, relative link>.
```
