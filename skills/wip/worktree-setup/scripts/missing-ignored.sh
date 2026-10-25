#!/usr/bin/env bash
# Advisory gap discovery; --all includes paths hidden by the setup noise filter.
# Output is shell-escaped, never a proof of setup completeness or disposal safety.
set -euo pipefail
script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
source "$script_dir/worktree-context.sh"
all=false
case "${1:-}" in '') ;; --all) all=true ;; *) echo 'usage: missing-ignored.sh [--all]' >&2; exit 1 ;; esac
[ "$#" -le 1 ] || { echo 'too many arguments' >&2; exit 1; }
worktree_context
if [ "$root" = "$main" ]; then echo 'not a linked worktree' >&2; exit 2; fi
listing=$(mktemp "${TMPDIR:-/tmp}/worktree-gaps.XXXXXX")
trap 'rm -f "$listing"' EXIT
if ! git -C "$main" ls-files --others --ignored --exclude-standard --directory -z >"$listing"; then
    echo '[UNKNOWN] Cannot enumerate ignored paths; discovery is incomplete.' >&2; exit 1
fi
noise='(^|/)(__pycache__|\.pytest_cache|\.ruff_cache|\.mypy_cache|\.DS_Store|\.claude/worktrees|dist|build|coverage|test-results|\.next|\.turbo|\.cache)(/|$)|\.(pyc|log|lock)$'
while IFS= read -r -d '' path; do
    if ! "$all" && [[ "$path" =~ $noise ]]; then continue; fi
    if [ ! -e "$root/${path%/}" ] && [ ! -L "$root/${path%/}" ]; then printf '%q\n' "$path"; fi
done <"$listing"
if ! "$all"; then echo 'Note: setup noise filtered; use --all to inspect excluded candidates.' >&2; fi
