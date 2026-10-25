#!/usr/bin/env bash
# Read-only checkout discovery. Git lists the main worktree first.
context_error() { printf '[UNKNOWN] %s\n' "$1" >&2; return 1; }
worktree_context() {
    local listing first candidate candidate_root candidate_common
    root=$(git rev-parse --show-toplevel) || return 1
    root=$(cd "$root" && pwd -P) || return 1
    common=$(git rev-parse --path-format=absolute --git-common-dir) || return 1
    common=$(cd "$common" && pwd -P) || return 1
    if [ "$(git -C "$common" rev-parse --is-bare-repository)" != false ]; then
        context_error 'A non-bare source checkout is required.'; return 1
    fi
    listing=$(mktemp "${TMPDIR:-/tmp}/worktree-context.XXXXXX") || return 1
    if ! git worktree list --porcelain -z >"$listing"; then
        rm -f "$listing"
        context_error 'Cannot read the worktree registry.'; return 1
    fi
    first=''
    IFS= read -r -d '' first <"$listing" || true
    rm -f "$listing"
    case $first in
        'worktree '*) candidate=${first#worktree } ;;
        *) context_error 'Cannot identify the main checkout.'; return 1 ;;
    esac
    main=$(cd "$candidate" && pwd -P) || return 1
    candidate_root=$(git -C "$main" rev-parse --show-toplevel) || {
        context_error 'Registry source is not an identifiable checkout; this Git layout requires review.'; return 1
    }
    candidate_root=$(cd "$candidate_root" && pwd -P) || return 1
    candidate_common=$(git -C "$main" rev-parse --path-format=absolute --git-common-dir) || return 1
    candidate_common=$(cd "$candidate_common" && pwd -P) || return 1
    if [ "$candidate_root" != "$main" ] || [ "$candidate_common" != "$common" ]; then
        context_error 'The source checkout does not match this repository.'; return 1
    fi
    if [ "$root" != "$main" ]; then
        case "$main/" in "$root/"*) context_error 'Source and target checkouts overlap.'; return 1 ;; esac
    fi
}
