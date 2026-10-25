---
name: coolify-server-update
description: Interactively guide through maintenance of a single Ubuntu server running Docker and Coolify (apt security/full updates, reboot check, Coolify and Traefik upgrades, disk cleanup, Docker Engine major upgrades) and write a structured report. Commands run either by the user pasting output, or by the agent through a cmux SSH pane with per-command approval; a simulation mode needs no server. Use when a server needs maintenance, security patches, a monthly full update, or a Docker major upgrade.
user-invocable: true
allowed-tools: Bash Read Write Edit AskUserQuestion
---

# Coolify Server Update

Step-by-step maintenance for one production server: Ubuntu LTS, Docker, Coolify
(with its Traefik proxy), optionally an external status page. Explain what each
command does, evaluate its output, and write a report at the end.

Supporting files in this skill's folder:

- `references/project-config-template.md`: what the project must provide
- `references/docker-major-upgrade.md`: dedicated Docker Engine major-upgrade procedure
- `references/decision-guide.md`: situation → explanation → fix table
- `references/report-template.md`: report structure
- `references/simulation.md`: simulated outputs for mode D

## Project configuration

Server facts live in the target project, never in this skill. Read
`docs/agents/coolify-server-update.md` in the project root before Step 0. Expected fields
are listed in `references/project-config-template.md` (SSH host, status page,
expected container count, report path, open-items file, walkthrough language,
known false alarms).

If the file is missing: say so, offer to create it from the template by asking
for each value, and do not guess values. A value the project leaves empty means
"not applicable" — skip the steps that depend on it (e.g. no status page → rely
on `docker ps` and say that this is weaker evidence).

Project-specific facts in that file override the defaults stated here (e.g. an
expected package hold, a container count, a known false alarm).

## Language

- **Walkthrough language**: use `walkthrough-language` from the project config.
  If it is not set, ask in Step 0 which language to use for the update, before
  anything else. Keep that language for every explanation and question until the
  report is written.
- **Report and `OPEN_ITEMS` edits**: English, regardless of the walkthrough
  language.
- Commands, file paths and quoted output stay verbatim.

## Execution modes

Ask in Step 0 (the project config may set a default).

| Mode | Who runs commands | How output reaches the agent |
|---|---|---|
| **manual** | User, in their own terminal | User pastes it into the chat |
| **cmux** | Agent, via `cmux send` into an SSH pane | `cmux read-screen`, or a log file for long output |
| **simulation** | Nobody | Simulated, see `references/simulation.md` |

### cmux mode rules

Requires the agent itself to run inside cmux (`CMUX_SURFACE_ID` set). If it is
not, say so and fall back to manual mode. Follow the `cmux-workspace` skill for
pane handling (no focus changes, explicit `--surface` refs).

1. **Open the pane once**, to the right of the caller, already connected:
   `cmux new-pane --workspace "$CMUX_WORKSPACE_ID" --type terminal --direction right --focus false --command "ssh <ssh-host>"`.
   Then send `tmux new-session -A -s server-update`. Record the surface ref and
   reuse it for the whole run.
2. **Announce every command before sending it**: the command, what it does,
   and whether it changes anything. Read-only commands (status, listing, `df`,
   `free`, `docker ps`, `apt list`, and `apt update`, which only refreshes the
   package lists) may be sent right after announcing.
   **Anything that changes state** (`apt upgrade`, `shutdown`, `prune`,
   `apt-mark`, config edits, container restarts) needs an explicit "yes" from the
   user in the chat first. The tool permission prompt does not replace that:
   it shows a string, not a judgment.
3. **Never** add an allow rule for `cmux send` to any settings file. It would
   pre-approve arbitrary commands in a root shell.
4. **Command completion and logging**: use the Bash wrapper below for each
   server command after connecting, in both manual and cmux mode. Give each
   attempt a fresh step ID (letters, digits, hyphens only); reuse that ID in
   its log path. Pass the exact approved command as one shell-quoted argument. Bash receives command text via
   `-c`, leaving terminal input available for interactive prompts.

   <!-- maintenance-command-wrapper -->
   ```bash
   bash -c '
     set +e
     bash -e -o pipefail -c "$2" 2>&1 | tee "$3"
     step_status=("${PIPESTATUS[@]}")
     printf "\n__DONE_%s_command=%s_log=%s__\n" "$1" "${step_status[0]}" "${step_status[1]}"
     if [ "${step_status[0]}" -ne 0 ]; then exit "${step_status[0]}"; fi
     exit "${step_status[1]}"
   ' server-update '<unique-step-id>' '<approved-command>' '/tmp/server-update-<unique-step-id>.log'
   ```
   <!-- /maintenance-command-wrapper -->

   Both statuses must be zero before continuing. A successful `tee` does not
   make a failed command successful; a logging failure also stops the workflow.
   Keep each command focused, and treat expected nonzero probes explicitly
   (for example, no matches from `grep`) rather than suppressing arbitrary errors.
5. **Read the result**: in cmux mode, poll
   `cmux read-screen --surface <ref> --lines 60` for the complete marker with
   the current step ID and numeric statuses. An older marker or the echoed
   wrapper text does not establish completion. Use `tail -n 80` on that step's
   log for long output; tmux history is not available through outer scrollback.
   In manual mode, ask for the marker and relevant log output. A missing marker
   (including a disconnected session or reboot) means completion is unknown:
   inspect the server state after reconnecting before deciding what to do next.
   Do not retry a state-changing command merely because its marker is missing.
6. **Interactive prompts** (needrestart, dpkg config questions): stop polling,
   show the prompt to the user, and let them decide. Send the answer with
   `cmux send-key` only after they did.
7. **Reboots**: the SSH session and tmux die. After the server is back, send
   `ssh <ssh-host>` again into the same pane and recreate the tmux session.
   **Do not poll with `ping`** to decide when the server is back — cloud
   providers commonly filter ICMP, so ping can report down for a server that is
   already reachable over SSH (or never come back even though it is up). Retry
   the `ssh` connection itself on an interval, or check the status page.
8. The user can always type into the pane themselves or press Ctrl-C there.
   Treat anything on screen you did not send as theirs.

In manual mode, use the same command/logging wrapper and completion criteria
from rules 4–5 above. Wherever this file says "evaluate the output", ask the user
to paste the current marker and relevant output first.

---

## Workflow

**Before each step below**, briefly state in the walkthrough language what the
step is about to do and its risk (read-only / reversible / carries downtime —
and for what, roughly how long). Keep it to one or two sentences; this is
orientation for the user watching the pane, not a repeat of this file's prose.
A step that changes state still needs the explicit "yes" described under
execution modes — this announcement is not a substitute for that.

### Step 0: Language, run type, mode

1. Language (see above), if not configured.
2. Real run or **simulation** (no server, ~2 min): full walkthrough with
   simulated output, writes a real report file marked `[SIMULATION]`.
3. Execution mode (manual / cmux), unless simulation.

Do **not** ask for the update scope yet. It is chosen in Step 3, once the
server's actual state is known; asking earlier means deciding blind.

If simulation: skip Steps 1–8 and follow `references/simulation.md`, then Step 9.

Wait for the answers before continuing.

### Step 1: Connect

Manual mode: user runs `ssh <ssh-host>` and then
`tmux new-session -A -s server-update`. cmux mode: see the mode rules above.

Explain tmux: if SSH drops, the update keeps running and
`tmux attach -t server-update` resumes it. A full **reboot** kills the tmux
server too — "no sessions" after a reboot is expected, just create a new one.

Recommend keeping the provider's web console open as an out-of-band fallback.

### Step 2: Reconnaissance (read-only)

Nothing in this step changes the server. It collects what Step 3 needs to rate
the risk and recommend a scope.

**System and containers**

```bash
lsb_release -a && echo "---" && df -h / && echo "---" && free -h && echo "---" && uptime
```

Ubuntu version, disk, RAM ("available" is the relevant column, not "free" —
Linux keeps cache full on purpose), uptime (very long uptime hints at a pending
kernel update).

```bash
docker ps --format "table {{.Names}}\t{{.Status}}"
```

Compare against the expected container count from the project config.
`healthy` only appears for images that define a healthcheck (typically the
Coolify containers, the proxy, databases); app containers often show just `Up`,
which means "process runs", not "app responds". That is why the status page is
the more reliable signal.

On a Coolify host, databases and the reverse proxy run as containers.
`systemctl is-active mongodb nginx` (or similar) reports "inactive" — a known
false alarm, not a problem.

```bash
apt-mark showhold
```

Compare against the expected holds in the project config (default: none). Any
unexpected hold needs a stated reason before the update runs.

Then record the status page as a baseline (all monitors green?).

**Disk trend**: compare with the previous report, not just the absolute value.
Coolify hosts grow noticeably through retained deployment images. On unusual
growth:

```bash
sudo du -sh /var/log/journal && docker system df
```

This separates journal logs from Docker usage. For the "RECLAIMABLE" column see
Step 8.

**Pending updates**

Refresh metadata with the separately approved `sudo apt update`, then run this
probe through the command/logging wrapper. An empty successful query is a normal
result; a failed producer or parser is unknown and stops dependent actions.

<!-- maintenance-package-probe -->
```bash
if packages=$(LC_ALL=C apt list --upgradable); then
  :
else
  echo "[UNKNOWN] Package discovery failed." >&2
  exit 1
fi
if summary=$(printf '%s\n' "$packages" | awk '
  /^[[:space:]]*$/ || /^Listing\.\.\./ { next }
  index($1, "/") && NF >= 3 {
    total++
    if (index($0, "-security")) security++
    if ($1 ~ /^(docker|containerd|linux-image|linux-headers|libc6)/) relevant = relevant $0 "\n"
    next
  }
  { malformed = 1 }
  END {
    if (malformed) exit 2
    printf "Pending packages: %d\nSecurity packages: %d\n", total, security
    if (relevant == "") print "Relevant packages: none"
    else printf "%s", relevant
  }'); then
  printf '%s\n' "$summary"
else
  echo "[UNKNOWN] Package inspection failed." >&2
  exit 1
fi
```
<!-- /maintenance-package-probe -->

`apt update` only refreshes the package lists; installed software stays as it
is. The counts give total and security packages; the last line shows whether
Docker Engine, containerd, the kernel or glibc are in scope.

If Docker/containerd show a **major version jump**: treat it as its own
dedicated action, not part of a routine run — see
`references/docker-major-upgrade.md`. Do **not** reflexively recommend
`apt-mark hold`: held packages receive no updates at all, security fixes
included. To defer the Docker upgrade, simply don't run `apt upgrade` in this
window; that needs no hold.

**Reboot already pending**

<!-- maintenance-reboot-probe -->
```bash
reboot_dir=/var/run
if [ ! -d "$reboot_dir" ] || [ ! -r "$reboot_dir" ] || [ ! -x "$reboot_dir" ]; then
  echo "[UNKNOWN] Cannot inspect reboot state." >&2
  exit 1
fi
if [ -L "$reboot_dir/reboot-required" ]; then
  echo "[UNKNOWN] Unexpected reboot flag symlink." >&2
  exit 1
elif [ -f "$reboot_dir/reboot-required" ]; then
  echo "REBOOT REQUIRED:"
  if [ ! -f "$reboot_dir/reboot-required.pkgs" ] || ! cat "$reboot_dir/reboot-required.pkgs"; then
    echo "[UNKNOWN] Reboot is required; package details are unavailable." >&2
    exit 1
  fi
elif [ -e "$reboot_dir/reboot-required" ]; then
  echo "[UNKNOWN] Unexpected reboot flag type." >&2
  exit 1
else
  echo "NO REBOOT NEEDED"
fi
```
<!-- /maintenance-reboot-probe -->

A flag here predates this run (see Step 6) and means a reboot is due whatever
scope is chosen.

**Coolify and Traefik**

```bash
docker inspect coolify --format '{{.Config.Image}}' && docker exec coolify-proxy traefik version
```

Compare with the latest stable Coolify release and the newest Traefik release
under the configured floating tag (Step 7b). Look them up if web access is
available; otherwise ask the user to read them from the dashboard. These
values are also the before-state for the report.

### Step 3: Assessment and scope

Before anything changes, summarize Step 2 as a table:

| Item | Finding |
|---|---|
| Pending packages | total / of which security |
| Docker / containerd | none / patch / minor / major jump |
| Kernel, glibc | in scope or not |
| Reboot already pending | yes (which packages) / no |
| Coolify / Traefik | running vs. latest: none / patch / minor |
| Disk, RAM, containers, status page | ok, or what is flagged |

Then rate the risk and say why:

| Rating | Typical findings | Snapshot |
|---|---|---|
| **Low** | Only userland packages, no kernel/glibc/Docker, no pending reboot | optional |
| **Medium** | Kernel or glibc update, or a reboot already pending — means planned downtime (~2 min) | recommended |
| **High** | Docker/containerd major jump, or a Traefik minor jump | required |
| **Stop** | Disk > 80 %, very low available RAM, a missing container, or a status page that is not fully green | — |

On **Stop**: don't update on top of a degraded system. Understand the flagged
item first (`references/decision-guide.md`), then decide with the user whether
to continue.

Recommend one scope and explain the trade-off:

- **A) Security only** (~2 min): security patches only. If
  `unattended-upgrades` is active on the server, this usually installs nothing
  (`InstCount=0`); its real value is the reboot check in Step 6, because the
  timer patches but never reboots. Also the safe choice when a Docker major
  jump is pending: the timer's origin rules exclude Docker packages.
- **B) Full update** (recommended monthly, ~5–10 min): all packages, higher
  risk, reboot more likely. Not with a pending Docker major jump — that goes
  through `references/docker-major-upgrade.md` in its own window.
- **C) Stop here**: nothing changes. Go to Step 9 and write the assessment as
  the report.

Coolify and Traefik (Step 7b) are a separate yes/no on top of A or B.

Wait for the scope choice before continuing.

### Step 4: Snapshot (safety net)

Skip for C.

Explain the provider snapshot and record its capture point. Confirm the actual
restore procedure and timing with the provider; do not assume that a backup
restore is interchangeable. Whether it is optional, recommended or required follows from the
rating in Step 3; say which applies. Record the snapshot identifier, capture time,
and server when one is created. If skipped, record that snapshot recovery may
not be available. Before any later restore, confirm usability and the target,
explain potential loss of writes since capture, and obtain separate approval.
Use the recovery decision guide if no usable snapshot exists.

Hetzner Cloud: Console → server → **Snapshots** → **Create snapshot**, wait
~1–2 min. Old snapshots can be deleted after a few days of clean operation;
they are independent images.

Wait for confirmation.

### Step 5: Run updates

If more than about an hour passed since Step 2, run `sudo apt update` again.

By scope:

**A) Security only**

```bash
sudo unattended-upgrade -d
```

`InstCount=0` / "All upgrades installed" is the normal case when the timer got
there first. The end of the debug output lists packages "checking if it is from
an allowed origin" — those are the **rejected** ones. Expected there: `docker-*`
(origin `download.docker.com` is not allowed) and packages from `*-updates`
(e.g. `tzdata`), which is not a security pocket.

To inspect matching pending upgrades, preserve the query status first:

<!-- maintenance-security-probe -->
```bash
if packages=$(LC_ALL=C apt list --upgradable); then
  if matches=$(printf '%s\n' "$packages" | awk '
    /^[[:space:]]*$/ || /^Listing\.\.\./ { next }
    index($1, "/") && NF >= 3 {
      if ($1 ~ /^(openssl|libssl)/) { print; found = 1 }
      next
    }
    { malformed = 1 }
    END {
      if (malformed) exit 2
      if (!found) print "No matching upgrade listed; installation not established."
    }'); then
    printf '%s\n' "$matches"
  else
    echo "[UNKNOWN] Package inspection failed." >&2
    exit 1
  fi
else
  echo "[UNKNOWN] Package discovery failed." >&2
  exit 1
fi
```
<!-- /maintenance-security-probe -->

A successful query with no matching upgrade does not prove installation or
freshness. Confirm installation/version separately with `dpkg-query -s` for the
exact package names present on this host. A failed query remains unknown.

Note for the report: host patches such as OpenSSL do **not** reach containers.
Each image ships its own libraries and needs a rebuild against an updated base.

**B) Full update**

```bash
sudo apt upgrade -y && sudo apt autoremove -y && sudo apt autoclean
```

Evaluate: count updated packages, note errors and warnings. If `needrestart`
mentions restarting `containerd.service`, check `docker ps` immediately before
continuing.

**Interactive prompts to expect**: a full update frequently triggers debconf
dialogs unrelated to Docker or Coolify — `keyboard-configuration` (country, then
layout) is the common one on Ubuntu/Debian hosts. Per the cmux mode rules, stop
polling and show the prompt to the user rather than guessing. On a headless
server the safe answer is almost always the pre-highlighted default (e.g.
"English (US)"); confirm that unless the user says otherwise.

### Step 6: Reboot requirement

Run the exact reboot probe from Step 2 through the command/logging wrapper.
Missing or unreadable details do not clear an observed reboot requirement.

The flag is **not** tied to this run — it can come from an automatic
`unattended-upgrades` run days earlier. `libc6` listed after an `InstCount=0`
run is therefore not a contradiction.

`libc6` (glibc) affects nearly every running process; `needrestart` deliberately
asks for a full reboot instead of service restarts. Until then the system runs
the unpatched version from memory.

If a reboot is required, explain: a full reboot restarts the Docker daemon,
networks and all containers; restart policies bring them back, typically within
~2 min. A short reboot may slip between status-page checks and register no
outage — still plan it as downtime. Side effect: accumulated swap pressure resets.

```bash
sudo shutdown -r +1 "Reboot after update"
```

Cancel with `sudo shutdown -c`. Verify right after the reboot, not later.

### Step 7: Post-update verification

```bash
uname -r
docker ps --format "table {{.Names}}\t{{.Status}}"
```

All containers back, none missing; then the status page — all monitors green.
A green status page covers only its configured monitors. Verify any affected
function it does not monitor separately. Failed or unavailable verification stays
unknown. On any red or unknown required check, use `references/decision-guide.md`
before proceeding.

### Step 7b: Coolify and Traefik

Both are updated through the Coolify dashboard, not apt.

**Coolify platform**

- Current version: bottom left in the dashboard sidebar. Compare with
  https://github.com/coollabsio/coolify/releases, checking for "Breaking Changes"
  between the running and the latest stable version (usually relevant only for
  direct API/MCP use).
- Sidebar → **Upgrade** goes to the latest stable release. For an exact version
  via SSH: `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash -s <version>`.
- **If driving the browser via automation** (e.g. Claude in Chrome) rather than
  the user clicking directly: the confirmation dialog ("Upgrade Available") has
  been observed to not render reliably after an automated click, even though the
  click registers server-side — with no visible error and no upgrade actually
  starting. Verify via `docker inspect coolify --format '{{.Config.Image}}'`
  before assuming the dialog is open; if the image tag hasn't changed and no
  dialog is found, ask the user to click the button themselves rather than
  retrying blindly (repeated clicks risk queuing redundant jobs).
- Afterwards: inspect the expected control-plane containers and their health.
  Healthy container status alone does not prove migration or application success;
  inspect relevant logs and affected functions when verifying the upgrade.
- Inspect control-plane logs and live-service health separately. A red dashboard
  does not establish the cause or prove that applications are unaffected. Propose
  a specific restart or recovery only with supporting findings and user approval;
  use `references/decision-guide.md`. A snapshot restore requires a usable
  identified snapshot and explicit acceptance of potential lost writes.

**Traefik proxy**

- Dashboard: **Servers → localhost → Proxy → Configuration**. The image tag is
  floating (e.g. `traefik:v3.7`).
- The "test before switching production version" warning has no test function
  behind it; it is a direct cutover.
- Record the running version first — it is the rollback reference:
  `docker exec coolify-proxy traefik version`.

| Case | Action |
|---|---|
| **Patch** within the minor (v3.7.9 → v3.7.12) | **Restart Proxy** only — the floating tag pulls the newest patch |
| **Minor jump** (v3.6 → v3.7) | Edit the image tag manually, Save, **then** Restart Proxy. Restart alone changes nothing |

Before a minor jump, check https://doc.traefik.io/traefik/migrate/v3/ and filter
out Kubernetes-only items (Gateway API, CRDs) — for a pure Docker provider most
of them are irrelevant. Don't dismiss it as risky, don't wave it through
unchecked either.

Risk is higher than for the Coolify platform: Traefik carries all live traffic.
Plan downtime for a minor jump; timing depends on the host. If recovery is
needed, confirm the recorded version/configuration and propose a concrete tag
rollback for approval. Do not repeat a restart merely because its completion is
unknown. Follow `references/decision-guide.md` for prerequisites and verification.

Afterwards run `traefik version` again. The pulled version can be **newer** than
the one Coolify announced; record the actual one. Then check the status page.

Record Coolify and Traefik before/after for the report.

### Step 8: Cleanup

Primarily for B. For A only if Step 2 showed unusual disk growth —
then announce it as a deliberate extra, don't append it silently.

```bash
sudo journalctl --vacuum-time=30d
docker system prune -f
```

`prune -f` (without `-a`) removes dangling images and build cache; images of
running containers stay. Cost: the next build is slower once.

**Set expectations correctly.** `RECLAIMABLE` in `docker system df` counts every
image not attached to a running container — tagged ones included. `prune -f`
removes only **dangling** ones, so the real gain is usually far below the
reported value (one observed run: ~9.5 GB "reclaimable", ~1 GB freed).

**`docker system prune -a` is not an option on a Coolify host.** It deletes the
tagged images Coolify keeps for rolling back to an earlier deployment.

Build cache separately: `docker builder prune -f`. After a cache-free build the
reported cache can grow by many GB while freeing almost nothing — the records
likely reference layers already counted under Images. Check whether the disk
actually grew by that amount before treating it as recoverable space.

If the disk keeps growing despite prune, the cause is Coolify's image retention
(Servers → localhost → Configuration → Docker Cleanup), not the cleanup step. That
is a config change that trades disk for rollback depth — it does **not** belong
at the end of a maintenance run; record it as an open item.

### Step 9: Report

Path from the project config (default
`reports/YYYY/MM-monthname/server/server-update-YYYY-MM-DD-HHMM.md`, month folder
like `05-may`). Create the directory if needed and fill
`references/report-template.md`.

Then update the project's open-items file (if configured): move resolved items to
its "Resolved" table, add new findings, extend measurement tables (RAM/swap,
disk) with this run's values.

If this run revealed a **project fact** that was wrong or missing in
`docs/agents/coolify-server-update.md` (container count, a hold, a new false alarm),
propose the edit to that file. If it revealed something that applies to any
Coolify server, say so — it belongs in this skill, not in the project.

---

## Recovery after failure or unknown completion

Pause dependent changes and follow `references/decision-guide.md`: establish the
state, propose a supported action with its effects, obtain approval, and verify
the affected functions afterward. Keep symptoms and hypotheses separate. A
missing/unusable snapshot or unavailable status page must not produce a promised
restore or an assumed healthy state. Record pending, incomplete, and unknown
outcomes in the report; no automatic restart, retry, or snapshot restore.

## Maintenance schedule

If `unattended-upgrades` is active, a weekly manual security run usually installs
nothing. What it never does is reboot.

| Frequency | Type | How |
|---|---|---|
| Automatic | Security patches | `unattended-upgrades` timer, `-security` pocket only |
| Every 1–2 weeks | Timer check | `systemctl status unattended-upgrades.timer` plus the reboot check from Step 6 |
| Monthly | Full update | this skill, scope B — also picks up `*-updates` packages like `tzdata` |
| Dedicated window | Docker Engine / containerd major | `references/docker-major-upgrade.md` |

What the timer never covers:

- packages from `*-updates` — only `-security`
- Docker packages — origin `download.docker.com` is not allowed
- container contents — each image ships its own libraries, needs a rebuild
- reboots

**Never** suggest `sudo rm -rf /var/lib/docker` as a fix — it deletes all images,
containers and volumes, live data included.
