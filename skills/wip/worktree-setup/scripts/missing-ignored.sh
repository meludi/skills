#!/usr/bin/env bash
# Lists gitignored paths that exist in the main checkout but not in the
# current linked worktree - the candidates a fresh `git worktree add` leaves
# out. One path per line, directories with a trailing slash. Caches and build
# output are filtered out as noise; they get regenerated, not carried over.
#
# Run from anywhere inside the worktree. Exits 0 with no output when nothing
# is missing, 2 when run in the main checkout itself, 1 for a bare repo.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
root=$(cd "$root" && pwd -P)
common=$(git rev-parse --path-format=absolute --git-common-dir)
main=$(cd "$common/.." && pwd -P)

if [ "$(git -C "$common" rev-parse --is-bare-repository)" = true ]; then
    echo "bare repository: no main checkout to compare against" >&2
    exit 1
fi
if [ "$root" = "$main" ]; then
    echo "not a linked worktree: $root is the main checkout" >&2
    exit 2
fi

# Setup-only noise filter. Removal safety in finish-check.sh examines all ignored paths.
noise='(^|/)(__pycache__|\.pytest_cache|\.ruff_cache|\.mypy_cache|\.DS_Store|\.claude/worktrees|dist|build|coverage|test-results|\.next|\.turbo|\.cache)(/|$)|\.(pyc|log|lock)$'

git -C "$main" ls-files --others --ignored --exclude-standard --directory |
    { grep -Ev "$noise" || true; } |
    while IFS= read -r path; do
        [ -e "$root/${path%/}" ] || [ -L "$root/${path%/}" ] || echo "$path"
    done
