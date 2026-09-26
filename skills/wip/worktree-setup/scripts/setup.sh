#!/usr/bin/env bash
# Applies the project's committed `.worktree-setup` manifest to the current
# linked worktree, restoring gitignored state `git worktree add` leaves out.
# Idempotent - anything already set up is left alone.
#
# Manifest format, one entry per line, `#` comment lines and blank lines
# ignored, paths relative to the worktree root:
#
#   link <path>                  symlink <path> to the same path in the main
#                                checkout (shared, read-mostly state)
#   build <marker> <command...>  run <command> through bash from the worktree
#                                root unless <marker> exists; pick a file the
#                                command writes late, so a run that failed
#                                halfway is redone rather than reported "ok"
#
# Built in, no entry needed: a warning when .agents is linked (not
# committed) and skills-lock.json differs from the main checkout's, and a
# final check for dangling .claude/skills symlinks.
#
# Run from anywhere inside the worktree. Exit codes: 0 done (or main
# checkout, nothing to do), 1 error or bare repo, 3 no manifest.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
root=$(cd "$root" && pwd -P)
common=$(git rev-parse --path-format=absolute --git-common-dir)
main=$(cd "$common/.." && pwd -P)

if [ "$(git -C "$common" rev-parse --is-bare-repository)" = true ]; then
    echo "bare repository: no main checkout to link to" >&2
    exit 1
fi
if [ "$root" = "$main" ]; then
    echo "Main checkout, nothing to do."
    exit 0
fi
if [ ! -f "$root/.worktree-setup" ]; then
    echo "no .worktree-setup manifest in $root" >&2
    exit 3
fi
cd "$root"
echo "Worktree: $root"
echo "Main:     $main"

link_to_main() {
    local path=$1
    if [ -e "$path" ]; then
        echo "ok      $path"
    elif [ ! -e "$main/$path" ]; then
        echo "missing $path (not in main checkout either, skipped)"
    else
        [ -L "$path" ] && rm "$path" # dangling symlink from an older main path
        mkdir -p "$(dirname "$path")"
        ln -s "$main/$path" "$path"
        echo "linked  $path"
    fi
}

build() {
    local marker=$1 command=$2
    if [ -e "$marker" ]; then
        echo "ok      $marker"
    else
        echo "build   $marker"
        bash -c "$command" </dev/null
    fi
}

# The manifest is read on fd 3 so build commands can't swallow its lines.
while IFS= read -r line <&3 || [ -n "$line" ]; do
    case $line in '' | '#'*) continue ;; esac
    read -r kind arg rest <<<"$line"
    case $kind in
        link) link_to_main "$arg${rest:+ $rest}" ;;
        build)
            if [ -z "$rest" ]; then
                echo "error   build without command: $line" >&2
                exit 1
            fi
            build "$arg" "$rest"
            ;;
        *)
            echo "error   unknown manifest entry: $line" >&2
            exit 1
            ;;
    esac
done 3<.worktree-setup

if [ -L .agents ] && [ -f skills-lock.json ] && ! cmp -s skills-lock.json "$main/skills-lock.json"; then
    echo "warning skills-lock.json differs from the main checkout's -" \
        "a linked .agents/ may not match it"
fi

if [ -d .claude/skills ]; then
    dangling=$(find .claude/skills -type l ! -exec test -e {} \; -print)
    if [ -n "$dangling" ]; then
        echo "error   dangling skill symlinks:" >&2
        echo "$dangling" >&2
        exit 1
    fi
fi
echo "Done. Restart the agent session if restored skills don't show up."
