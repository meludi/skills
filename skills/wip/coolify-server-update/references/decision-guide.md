# Decision Guide

| Situation | Explanation | Fix |
|---|---|---|
| A container is missing/unhealthy after update or reboot | Restart policy did not apply | `docker start <name>` or restart via the Coolify dashboard |
| Status page: only the Coolify dashboard is red | Isolated control-plane problem, live sites unaffected | `docker logs coolify`, `docker restart coolify` — no time pressure |
| Status page: live sites / app backends red | Traefik or live containers affected — serious | After a Traefik change: reset the image tag (SKILL.md Step 6b). Otherwise restore the snapshot right away, don't debug at length |
| Package conflict during update | Inconsistent dependencies | `sudo dpkg --configure -a && sudo apt --fix-broken install` |
| `unattended-upgrade` reports `InstCount=0` although `apt update` showed security packages | The automatic timer was faster — normal | Prove it with `apt list --upgradable \| grep <package>`; no output = installed |
| `reboot-required` lists `libc6` although the run installed nothing | Flag comes from an earlier automatic run | Reboot — the glibc patch is not effective until then |
| "Restart Proxy" does not change the Traefik version | Minor jump — the floating tag still points at the old minor | Edit the image tag, Save, then Restart (Step 6b) |
| `docker system prune -f` frees far less than "RECLAIMABLE" | The difference is tagged, unused images (Coolify rollback images), not dangling ones | Expected. **Do not** add `-a` — see Step 7 |
| `containerd.io` jumped to a new major despite a hold attempt | `containerd.io` is a separate package and was not in the hold list | Check `docker ps` and the status page immediately; if clean, document and fix the hold list |
| `E: Held packages were changed and -y was used without --allow-change-held-packages` | A previous `apt-mark unhold` had no effect | **Do not** add the flag. Check `apt-mark showhold`, repeat unhold and verify in the same command |
| Deployment reports `Build step skipped` | Coolify found an image with a matching commit SHA | For a real build test: Advanced → **Force deploy (without cache)** |
| Dashboard shows "The latest configuration has not been applied" | Pending config changes exist | Don't redeploy blindly — pick another target or clarify what is pending |
| The update broke something that can't be fixed otherwise | Critical failure | Restore the provider snapshot (web console), a few minutes |

**Never** use `sudo rm -rf /var/lib/docker` as a "fix" — it deletes all images,
containers and volumes, live data included.
