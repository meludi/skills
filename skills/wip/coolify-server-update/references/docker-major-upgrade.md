# Docker Engine Major Upgrade

Only for a **dedicated window**, never appended to a routine run. Distilled from a
completed 27 → 29 upgrade on a Coolify host.

## Pre-flight checks (read-only, do these first)

Each one turns assumed risk into measured risk. In the run this is based on, all
four came back clean, which lowered the assessment from medium to low risk, and two
of them produced artefacts that would have been valuable under pressure.

```bash
cat /etc/docker/daemon.json 2>/dev/null || echo "NO daemon.json"
```

Non-standard options are the most common cause of "daemon won't start after a major
upgrade". The Coolify default (`log-driver`, `log-opts`, `default-address-pools`) is
unproblematic.

```bash
dpkg -l | grep -E "docker-ce|docker-buildx|docker-compose-plugin|containerd" | awk '{print $2, $3}'
```

Record the **exact** version strings including the `5:` epoch — without it `apt`
will not find the version. This turns a downgrade into copy-paste instead of a
search under pressure.

```bash
sudo iptables -S | grep -vE "DOCKER|^-N|^-P" | head -30
```

Docker 29 switches to nftables. Only custom rules are at risk; if everything listed
references `docker0` or `br-*`, the point is moot.

```bash
docker ps --format "{{.Names}}\t{{.Image}}" | grep coolify
```

Coolify and Traefik should be current first — the documented fix order for
[coollabsio/coolify#7216](https://github.com/coollabsio/coolify/issues/7216).

## Execution

1. **Fresh snapshot** immediately before — not one from earlier the same day.
   Explain the real cost of a restore: the whole disk reverts, so anything written
   since (database content, form submissions, status-page history) is lost.
2. `sudo apt update`, then check what is actually upgradable. **Do not trust a
   version delta recorded days earlier** — in the reference run `containerd.io` was
   already current, while `docker-compose-plugin` jumped 2.39 → 5.3, which nobody
   had listed.
3. If holds exist, remove them and **verify in the same command**:
   ```bash
   sudo apt-mark unhold docker-ce docker-ce-cli docker-ce-rootless-extras \
     docker-buildx-plugin docker-compose-plugin containerd.io \
     && echo "--- remaining holds:" && apt-mark showhold
   ```
   A first unhold attempt once silently did nothing; it only surfaced because
   `apt` refused with `E: Held packages were changed and -y was used without
   --allow-change-held-packages`. **Do not respond by adding that flag** —
   re-establish the assumed state instead.
4. **Targeted install, not `apt upgrade`**:
   ```bash
   sudo apt install -y docker-ce docker-ce-cli docker-ce-rootless-extras docker-buildx-plugin docker-compose-plugin
   ```
   In a Docker window, an unrelated package must not become a suspect. Leave the
   rest for the next full update.
5. Expect **30–60 s downtime**: the daemon restart cycles all containers, even on
   success.

## Verification — three stages, all of them

Stage 3 is the one that gets skipped and the one that matters most.

| Stage | Command / action | Covers |
|---|---|---|
| 1 Parsing | `for f in /data/coolify/applications/*/docker-compose.yaml; do echo "=== $f"; docker compose -f "$f" config -q && echo "OK"; done` | Compose can read Coolify's files |
| 2 Deployment | Redeploy a non-critical Application in the dashboard | Container start, network, Traefik routing |
| 3 Build | **Advanced → Force deploy (without cache)** on the same app | Buildx, BuildKit, the actual build path |

The file extension is `.yaml`, not `.yml`.

Stage 2 usually reports `Build step skipped` — Coolify reuses an image with a
matching commit SHA. That leaves Buildx and Compose's build path untested. **A
Compose or Buildx regression does not surface during the window**: containers run,
status page green, and a deployment breaks days later without the upgrade being an
obvious suspect. Stage 3 costs a few minutes and closes that gap; the old container
keeps running if the build fails, so it is safe.

Only *Applications* have a Redeploy button; *Service Stacks* offer only Restart.

**Before clicking Redeploy**: check for the banner "The latest configuration has not
been applied". If present, a redeploy also rolls out pending changes that are not
yours. Pick a different app or clarify what is pending first.

## Rollback, in escalating order

1. **Targeted fix** — diagnose first: does the *daemon* fail
   (`sudo journalctl -u docker -n 100 --no-pager`, usually a `daemon.json` option
   the new version rejects, named in the log) or do *containers* fail
   (`invalid endpoint settings` → remove the network and let Coolify recreate it)?
2. **Downgrade without snapshot** — `apt-cache madison docker-ce` for the exact
   strings, then install all `docker-ce*` packages together with
   `--allow-downgrades`. Leave `containerd.io` alone: a 2.x → 1.x downgrade is not
   state-compatible.
3. **Snapshot restore** — minutes, but everything since the snapshot is gone.

**Hard boundary**: if *live sites* are down (not just the dashboard), stage 1 is
over — restore, debug afterwards. The status page is the discriminator.

## Messages that look alarming but are not

| Message | Reality |
|---|---|
| `needrestart`: "No containers need to be restarted" | Checks for outdated binaries *inside* containers, not whether the daemon restart cycled them. They did restart — check uptime in `docker ps`. |
| `NIXPACKS_NODE_VERSION not set ... Node.js 18 ... EOL` | Coolify's generic pre-check. The resolved plan may still use a current Node. Check the plan, not the warning. |
| `Found orphan containers` | Normal for Coolify's rolling update — old and new container coexist briefly. |
| `Your kernel does not support memory swappiness` | cgroup v2 has no per-container swappiness; the setting is discarded. Pre-existing. |
| `Flag --time has been deprecated` | Coolify calls `docker stop --time`. Harmless now, breaks when the flag is removed. Track, don't act. |
