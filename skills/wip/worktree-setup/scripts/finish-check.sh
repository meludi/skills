#!/usr/bin/env bash
# Reports whether the current linked worktree can be removed without losing
# work. Read-only: it never merges, commits or deletes anything - the skill's
# `check` and `finish` modes act on its report.
#
# Usage: finish-check.sh [--base <branch>]
# <branch> is what the work should end up in; defaults to the branch
# origin/HEAD points at, else main, else master.
#
# One line per finding, prefixed [ok], [LOSS] (removing the worktree now
# would lose it), [BLOCKED] (a fast-forward merge can't run as is) or [note]:
#
#   Changes    uncommitted edits or untracked, not ignored files
#   Commits    commits on HEAD that <base> does not contain. Copies with the
#              same patch (e.g. after a rebase) count as contained; a squash
#              merge can't be told apart and shows as not merged
#   Merge      only while commits are missing: whether <base> can be
#              fast-forwarded to HEAD, and the exact command to do it
#   Untracked  gitignored paths removal would delete. Not counted: symlinks
#              (only the link goes, e.g. manifest `link` entries), paths a
#              manifest `build` entry recreates, caches and build output
#   Stash      stash entries made on this branch - the stash is shared by all
#              worktrees and survives removal, but is easy to forget
#
# Run from anywhere inside the worktree. Exit codes: 0 safe to remove,
# 1 error or bare repo, 2 main checkout (nothing to remove), 3 not safe yet.
set -euo pipefail

base=
while [ $# -gt 0 ]; do
    case $1 in
        --base)
            base=${2:?--base needs a branch name}
            shift 2
            ;;
        *)
            echo "unknown argument: $1" >&2
            exit 1
            ;;
    esac
done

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
cd "$root"

if [ -z "$base" ]; then
    base=$(git symbolic-ref --short -q refs/remotes/origin/HEAD 2>/dev/null || true)
    base=${base#origin/}
    for candidate in "$base" main master; do
        if [ -n "$candidate" ] && git show-ref --verify -q "refs/heads/$candidate"; then
            base=$candidate
            break
        fi
        base=
    done
fi
if [ -z "$base" ] || ! git show-ref --verify -q "refs/heads/$base"; then
    echo "no local base branch found - pass --base <branch>" >&2
    exit 1
fi

branch=$(git symbolic-ref --short -q HEAD || git rev-parse --short HEAD)
losses=0

# count 1 commit -> "1 commit", count 2 commit -> "2 commits"; irregular
# plural as a third argument.
count() { if [ "$1" = 1 ]; then echo "1 $2"; else echo "$1 ${3:-${2}s}"; fi; }

loss() {
    echo "[LOSS]    $1"
    losses=$((losses + 1))
}

echo "Can $root be removed without losing work?"
echo "Branch: $branch, base: $base"
echo

changes=$(git status --porcelain | wc -l | tr -d ' ')
if [ "$changes" = 0 ]; then
    echo "[ok]      Changes: nothing uncommitted"
else
    loss "Changes: $(count "$changes" file) with uncommitted changes - commit them first"
fi

ahead=$(git rev-list --count "$base..HEAD")
missing=$(git cherry "$base" HEAD | grep -c '^+' || true)
if [ "$ahead" = 0 ]; then
    echo "[ok]      Commits: everything on $branch is already in $base"
elif [ "$missing" = 0 ]; then
    echo "[ok]      Commits: all $(count "$ahead" commit) of $branch are in $base as rebased copies"
else
    loss "Commits: $(count "$missing" commit) of $branch not in $base yet - merge first"

    # Where the fast-forward has to run: the worktree that has <base>
    # checked out (git won't move a checked-out branch from elsewhere), or,
    # if none has, directly on the ref.
    target=$(git worktree list --porcelain | awk -v ref="refs/heads/$base" '
        /^worktree / { path = substr($0, 10) }
        $0 == "branch " ref { print path }')
    if ! git merge-base --is-ancestor "$base" HEAD; then
        echo "[BLOCKED] Merge: $base has moved on since $branch branched off -" \
            "no fast-forward possible; rebase or merge commit needed"
    elif [ -z "$target" ]; then
        echo "[ok]      Merge: fast-forward possible:" \
            "git -C $(printf %q "$root") fetch . $branch:$base"
    elif [ -n "$(git -C "$target" status --porcelain --untracked-files=no)" ]; then
        echo "[BLOCKED] Merge: $target (where $base is checked out) has" \
            "uncommitted changes"
    else
        echo "[ok]      Merge: fast-forward possible:" \
            "git -C $(printf %q "$target") merge --ff-only $branch"
    fi
fi

# Keep in sync with missing-ignored.sh.
noise='(^|/)(__pycache__|\.pytest_cache|\.ruff_cache|\.mypy_cache|\.DS_Store|\.claude/worktrees|dist|build|coverage|test-results|\.next|\.turbo|\.cache)(/|$)|\.(pyc|log|lock)$'

markers=()
if [ -f .worktree-setup ]; then
    while IFS= read -r line || [ -n "$line" ]; do
        read -r kind arg _ <<<"$line"
        [ "$kind" = build ] && markers+=("$arg")
    done <.worktree-setup
fi

rebuilt() {
    local path=$1 marker
    for marker in "${markers[@]+"${markers[@]}"}"; do
        case $marker in "$path" | "$path"/*) return 0 ;; esac
    done
    return 1
}

untracked_lost=0
while IFS= read -r shown; do
    path=${shown%/}
    [ -L "$path" ] && continue
    rebuilt "$path" && continue
    loss "Untracked: $shown would be deleted (ignored by git, not linked or rebuilt by .worktree-setup)"
    untracked_lost=$((untracked_lost + 1))
done < <(git ls-files --others --ignored --exclude-standard --directory |
    { grep -Ev "$noise" || true; })
if [ "$untracked_lost" = 0 ]; then
    echo "[ok]      Untracked: nothing ignored by git would be lost"
fi

stashes=$(git stash list --format='%gs' |
    grep -cE "^(WIP on|On) $branch: " || true)
if [ "$stashes" = 0 ]; then
    echo "[ok]      Stash: nothing stashed from $branch"
else
    echo "[note]    Stash: $(count "$stashes" entry entries) from $branch - kept after removal, but check whether still needed"
fi

echo
if [ "$losses" = 0 ]; then
    echo "Result: safe to remove - no work would be lost."
    exit 0
fi
echo "Result: NOT safe yet - $(count "$losses" thing) would be lost."
exit 3
