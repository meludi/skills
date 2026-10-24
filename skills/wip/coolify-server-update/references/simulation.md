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
