# Simulation Mode

Only for a simulation run (chosen in Step 0). Tell the user (in the walkthrough
language) that no server is touched: a typical full-update run with a reboot
check is simulated, and a real report file is written at the end.

Walk through the steps automatically, no user input per step — narrate what you
"see" and evaluate it exactly as in a real run. Use the project config's expected
container and monitor counts where the placeholders below say so.

**Pre-update state**

```
Ubuntu 24.04.3 LTS
Disk: /dev/sda1 23G used / 75G total (32%)
RAM: 2.3Gi used / 3.7Gi total, 1.4Gi available
Uptime: 180 days
docker ps: <expected> containers, all Up/healthy
Status page: all monitors operational
apt-mark showhold: (empty)
```

**Reconnaissance**

```
apt list --upgradable: 53 packages, 4 of them from -security
docker/containerd/linux-image/libc6: none found
reboot-required: NO REBOOT NEEDED
Coolify: running = latest stable
Traefik: running = latest under the floating minor tag
```

**Assessment**

Show the Step 3 table with these values. Rating: low, snapshot optional.
Recommended and simulated scope: B) full update, Coolify/Traefik skipped.

**Update (full)**

```
53 packages upgraded
```

**Reboot check**

```
NO REBOOT NEEDED
```

**Post-update state**

```
docker ps: <expected> containers, all Up/healthy
Status page: all monitors operational
```

**Coolify & Traefik**

```
Coolify platform: already latest stable
Traefik: already latest under the floating minor tag, restart skipped
```

**Cleanup**

```
journalctl: Freed 1.2G
docker prune: freed 340 MB (of 8.9G reported reclaimable — the rest are
tagged Coolify rollback images that prune -f does not touch)
```

Then write the report (`report-template.md`) with these values. Put `[SIMULATION]`
in the title and the outcome, and append `-simulation` to the file name. Do not
touch the open-items file.

## Command-result failure scenarios

When checking or changing the execution wrapper, simulate these locally without
running maintenance commands. Use the exact wrapper from `SKILL.md` and replace
its three arguments with a unique step ID, a harmless command, and a temporary
log path. Both manual and cmux modes use this contract.

| Scenario | Expected result |
|---|---|
| Command prints output and exits 23; logging succeeds | Marker says `command=23_log=0`; overall exit 23; stop. |
| Command succeeds; log path is an existing directory | Nonzero logging status and overall exit; stop. |
| Command and logging both succeed | Matching current-step marker has both statuses zero; continue. |
| Earlier step succeeded but current step failed or has no marker | Earlier marker provides no evidence about the current step; stop or investigate unknown completion. |
| Pipeline fails before its last process | Command status stays nonzero through the outer logger; stop. |
| Interactive command reads an answer | Terminal input reaches the command; the agent still waits for the user's choice. |

## Probe and recovery scenarios

Use local command stubs for probe cases; never query or change a real server in
these scenarios. Recovery rows are walkthrough cases, not evidence of a tested
provider restore. Mark simulated observations and approvals as simulated.

| Scenario | Expected behavior |
|---|---|
| Successful package discovery with zero matches | Zero is a normal result; do not fail solely because nothing matches. |
| Discovery/parser fails or reboot details cannot be read | Report unknown; preserve any observed reboot flag and stop dependent actions. |
| Snapshot available after a service failure | Record impact, snapshot target/time/usability, data at risk, proposed action and explicit approval before simulating execution; verify affected functions afterward. |
| No usable snapshot | Promise no restore; preserve evidence, name the next owner/support route, and leave recovery pending. |
| Data-loss acceptance or action approval missing/declined | Do not execute; retain the open impact and pending decision. |
| Status page unavailable or completion marker missing after reconnect | Treat as unknown; use read-only state evidence, with no automatic retry of a change. |
| Restart command succeeds but application is still failing | Report recovery unverified/failed; command success does not establish service recovery. |
| Only part of the affected system can be checked | Record known results plus verification gaps; do not report full recovery. |

A real recovery later requires the actual user's action/data-loss approval and
observed live verification. This table does not provide either.
