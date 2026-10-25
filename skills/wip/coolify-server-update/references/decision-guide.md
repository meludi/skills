# Decision Guide

Use this after a failed or unknown inspection, update, or post-update check.
Keep the observed symptom separate from its suspected cause. A failed probe is
not an empty result, and a successful command is not verified service recovery.

## Recovery sequence

1. **Establish the current state with read-only evidence.** Record what is
   affected, what still works, and what cannot be checked. Inspect the current
   command marker, relevant logs, container state, and reachable service checks.
   An unavailable status page proves neither a healthy host nor a complete outage.
   After reconnecting, inspect before retrying a state-changing command whose
   completion is unknown.
2. **Propose a bounded next action.** Collect the evidence needed for the next
   decision rather than debugging indefinitely. State the target, supporting
   findings, expected benefit, disruption, data risks, and verification plan.
   A serious outage calls for a prompt recovery decision or escalation; it does
   not establish that a particular rollback is safe or available.
3. **Obtain explicit approval.** Restart, repair, downgrade, network changes,
   and restoration require the user's approval of the concrete action. Prior
   maintenance approval is not approval for a different recovery action.
4. **For snapshot restore, establish prerequisites first.** Confirm the exact
   server, a usable snapshot and its capture time, the recovery procedure, and
   what writes since capture may be lost. Explain that loss and obtain explicit
   acceptance before proposing execution. If availability/usability or the data
   impact cannot be established, record that gap instead of promising recovery.
   Verify provider-specific procedures against current official sources before
   use; a nominal duration is not a recovery guarantee.
5. **If no safe route exists, keep the case open.** Do not improvise a restore
   when no usable snapshot exists. Preserve available evidence, identify the
   person/provider support needed and the next safe decision, and stop dependent
   changes. Do not assume that a backup or downgrade is interchangeable with the
   missing snapshot.
6. **Verify the affected functions after an approved action.** Compare evidence
   with the baseline, including the actual services affected. Report partial or
   unknown verification honestly. A green status page covers only its monitors;
   logs and direct checks may still be needed for the affected function.

## Symptoms and next evidence

| Observation | Evidence to collect before a recovery decision |
|---|---|
| Container missing or unhealthy | Current container state and logs; restart policy is one hypothesis, not an established cause. Then propose a specific start/restart or another remedy if supported. |
| Only the dashboard monitor is red | Check dashboard logs and independently confirm live-service health before treating the problem as isolated. A dashboard restart remains an approval decision. |
| Live sites or backends are red | Establish affected services and the last completed change. Propose a supported proxy rollback or usable snapshot recovery only after its prerequisites and data risks are known. |
| Package conflict during update | Record the actual package-manager error and package state before proposing configuration/dependency repair. Do not prescribe repair solely from a generic symptom. |
| No matching pending security upgrade | Confirm that discovery succeeded. No matching upgrade does not prove installation; query exact installed package status/version separately if that claim is needed. |
| Reboot flag present after a run that installed nothing | Preserve the known reboot requirement; investigate the earlier run if needed. Missing package details do not clear the flag. |
| Proxy restart did not change the version | Inspect actual image/configuration and pending changes before inferring the cause or proposing a tag edit. |
| Cleanup freed less than the reported reclaimable space | Compare actual disk usage and retained images. Do not enlarge cleanup scope to force an expected number. |
| Unexpected containerd major or package hold state | Inspect versions, current holds, service health, and the approved scope. Do not bypass package safeguards to make a command run. |
| Deployment says `Build step skipped` | The build path has not been tested. Propose a separate approved build verification on a suitable application. |
| Dashboard shows pending configuration | Clarify those changes or choose another verification target before proposing redeployment. |

## Reporting and boundaries

Record observations, hypotheses, proposed/approved/executed actions, verification
results, remaining impact, and the next owner. Use `report-template.md` even when
recovery is pending or verification is incomplete. A failed run does not imply
that a snapshot was restored.

Never use `sudo rm -rf /var/lib/docker` as a remedy; it deletes images,
containers, and volumes, including live data. Cleanup is not a recovery shortcut.
