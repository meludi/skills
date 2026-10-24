# Project Config Template

Copy to `docs/agents/coolify-server-update.md` in the target project and fill in. Leave a
value empty when it does not apply; the skill then skips the dependent step.

```markdown
# Coolify Server Update — Project Config

Read by the `coolify-server-update` skill.

## Settings

| Key | Value |
|---|---|
| walkthrough-language | <e.g. de — empty: ask at the start of each run> |
| default-execution-mode | <manual / cmux — empty: ask> |
| ssh-host | <SSH config alias, e.g. myserver — never an IP plus key path here> |
| server | <provider, plan, e.g. Hetzner CPX21> |
| status-page | <URL, and what it covers> |
| coolify-dashboard | <URL> |
| expected-containers | <count, and which of them report `healthy`> |
| expected-holds | <none / package list with reason> |
| unattended-upgrades | <active / not installed> |
| report-path | <default: reports/YYYY/MM-monthname/server/server-update-YYYY-MM-DD-HHMM.md> |
| open-items | <path, e.g. OPEN_ITEMS.md — empty: none> |

## Known false alarms on this server

- <e.g. `systemctl is-active mongodb` reports inactive — MongoDB runs as a container>

## Project-specific notes

- <anything that overrides or extends the skill's defaults for this server,
  e.g. "do not stop container X during business hours">
```

Keep secrets out of this file. The SSH key belongs in `~/.ssh/config`, referenced by
the alias.
