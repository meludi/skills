# coolify-server-update

Triggers on server maintenance, security patches, monthly full updates, or a
Docker Engine major upgrade. See [`SKILL.md`](./SKILL.md) for the full
instructions.

## Why this exists

Maintaining a single self-hosted Ubuntu + Docker + Coolify server is rare enough
that the details are forgotten between runs, and the details are where it goes
wrong: `prune -a` deletes Coolify's rollback images, "Restart Proxy" silently does
nothing on a Traefik minor jump, `reboot-required` comes from an automatic run days
ago, a deployment test skips the build and leaves the build path unverified. This
skill carries those lessons as a fixed walkthrough and writes a report each time,
so the next run starts from measured state instead of memory.

## What it does

| Piece | Role |
|---|---|
| `SKILL.md` | Walkthrough: connect, read-only reconnaissance, risk assessment with a scope recommendation (security / full / stop), snapshot, updates, reboot check, verification, Coolify and Traefik, cleanup, report |
| `references/docker-major-upgrade.md` | Dedicated procedure for a Docker Engine major upgrade: read-only pre-flight, targeted install, three-stage verification, escalating rollback |
| `references/decision-guide.md` | Situation → explanation → fix |
| `references/report-template.md` | Report structure |
| `references/simulation.md` | Simulated outputs for a dry walkthrough without a server |
| `references/project-config-template.md` | What the target project provides in `docs/agents/coolify-server-update.md` |

## Execution modes

Who runs the commands on the server. Chosen at the start of each run (or set as
`default-execution-mode` in the project config) — not a command argument.

| Mode | How |
|---|---|
| manual | You run each command in your own SSH session and paste the output |
| cmux | The agent opens an SSH pane in cmux, sends commands and reads the output itself. Read-only commands go out after announcing them; anything that changes state needs your "yes" in the chat. Requires the agent to run inside cmux and the `cmux-workspace` skill |
| simulation | No server, simulated output, real report file marked `[SIMULATION]` |

## Language

The skill files are English. The walkthrough runs in `walkthrough-language` from
the project config, or the skill asks at the start which language to use.
Reports are always English.

## Install

Per project — it reads that project's config and writes reports there.

```bash
npx skills@1.7.0 add meludi/skills --skill coolify-server-update -y
```

## Update

```bash
npx skills@1.7.0 update -p -y coolify-server-update
```

## Prerequisites

- Ubuntu LTS server with Docker, managed by Coolify (Traefik as proxy)
- SSH access through an alias in `~/.ssh/config`
- Provider snapshots (written for Hetzner Cloud; other providers work, the console
  steps differ)
- Optional: a status page (e.g. Uptime Kuma) covering the live systems; without it
  verification relies on `docker ps`, which is weaker
- Optional for `cmux` mode: cmux and its `cmux-workspace` skill

## After install

| Step | Why |
|---|---|
| Create `docs/agents/coolify-server-update.md` from `references/project-config-template.md` | The skill keeps no server facts of its own; without the file it asks for each value |
| Add one line to the project's `CLAUDE.md` pointing at that file | Makes the config discoverable without loading it every session |

## Failure and recovery reporting

The workflow distinguishes successful empty probes from failed/unknown inspection.
A known reboot flag remains required even when its package details cannot be read.
An empty upgrade search does not prove installation. Required unknown checks stop
dependent changes.

Recovery follows the decision guide: establish impact, propose a supported action
and its effects, obtain explicit approval, then verify affected functions. Snapshot
restore additionally needs an identified usable snapshot and acceptance of lost
writes since capture. Without a supported route, leave recovery pending and name
the next owner. Reports can record failed, pending, incomplete, and unknown states;
they do not assume every failed run restored a snapshot.
