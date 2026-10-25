#!/usr/bin/env bash
# Apply .worktree-setup: link <relative path>, or build <marker> <command>.
# Link paths can contain internal spaces; build markers cannot contain whitespace.
# All entries are required. Markers are regular files, not freshness proofs.
# Exit 0: verified manifest/no-op in main; 3: no manifest; other nonzero: incomplete/error.
set -euo pipefail
script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
source "$script_dir/worktree-context.sh"
completed=0
entry_count=0
report_exit() {
    local status=$?
    if [ "$status" -ne 0 ] && [ "$status" -ne 3 ]; then
        printf 'Result: incomplete; %s of %s entries verified. Existing results retained.\n' "$completed" "$entry_count" >&2
    fi
}
trap report_exit EXIT
fail() { printf 'error   %s: %q\n' "$1" "$2" >&2; return 1; }
worktree_context
if [ "$root" = "$main" ]; then echo 'Main checkout, nothing to do.'; exit 0; fi
if [ ! -f "$root/.worktree-setup" ]; then echo "no .worktree-setup manifest in $root" >&2; exit 3; fi
cd "$root"

# Reject symlink parents, even links currently resolving inside the worktree.
# Only the final link may point into shared source data.
check_path() {
    local path=$1 remaining component cursor=$root
    case "$path" in ''|/*|*/|*//*|*$'\n'*|*$'\r'*) fail 'invalid relative path' "$path"; return 1 ;; esac
    remaining=$path
    while :; do
        component=${remaining%%/*}
        case "$component" in .|..|.git) fail 'unsafe path component' "$path"; return 1 ;; esac
        if [ "$remaining" = "$component" ]; then break; fi
        cursor=$cursor/$component
        if [ -L "$cursor" ]; then fail 'symlink parent requires review' "$path"; return 1; fi
        if [ -e "$cursor" ] && [ ! -d "$cursor" ]; then fail 'parent is not a directory' "$path"; return 1; fi
        remaining=${remaining#*/}
    done
}
# Compare resolved paths, not just inode identity: another hardlink may diverge
# from the intended source when one of those names is replaced later.
resolve_existing() {
    local pending=$1 target parent hops=0
    while [ -L "$pending" ]; do
        hops=$((hops + 1))
        [ "$hops" -le 40 ] || return 1
        target=$(readlink "$pending") || return 1
        case "$target" in
            /*) pending=$target ;;
            *) pending=$(dirname "$pending")/$target ;;
        esac
    done
    [ -e "$pending" ] || return 1
    if [ -d "$pending" ]; then
        resolved_path=$(cd "$pending" && pwd -P) || return 1
    else
        parent=$(cd "$(dirname "$pending")" && pwd -P) || return 1
        resolved_path=$parent/$(basename "$pending")
    fi
}
same_source() {
    local destination_path
    resolve_existing "$1" || return 1
    destination_path=$resolved_path
    resolve_existing "$2" || return 1
    [ "$destination_path" = "$resolved_path" ]
}
check_entry() {
    local kind=$1 path=$2 destination=$root/$2 source_path=$main/$2
    check_path "$path" || return 1
    if [ "$kind" = link ]; then
        if [ ! -e "$source_path" ]; then fail 'missing or inaccessible required source' "$path"; return 1; fi
        if [ -e "$destination" ]; then
            if [ ! -L "$destination" ] || ! same_source "$destination" "$source_path"; then
                fail 'existing path conflicts with intended link; preserved' "$path"; return 1
            fi
        fi
    elif [ -L "$destination" ] || { [ -e "$destination" ] && [ ! -f "$destination" ]; }; then
        fail 'build marker must be a regular file, not a symlink or directory' "$path"; return 1
    fi
}
kinds=(); paths=(); commands=()
while IFS= read -r line <&3 || [ -n "$line" ]; do
    case "$line" in ''|'#'*) continue ;; esac
    kind=''; arg=''; rest=''
    read -r kind arg rest <<<"$line"
    case "$kind" in
        link) read -r kind arg <<<"$line"; command='' ;;
        build) command=$rest; [ -n "$command" ] || { fail 'build without command' "$line"; exit 1; } ;;
        *) fail 'unknown manifest entry' "$line"; exit 1 ;;
    esac
    check_entry "$kind" "$arg"
    kinds[entry_count]=$kind; paths[entry_count]=$arg; commands[entry_count]=$command
    entry_count=$((entry_count + 1))
done 3<.worktree-setup
# Check the whole plan before mutating: a link cannot become another entry's parent.
for ((i=0; i<entry_count; i++)); do
    for ((j=0; j<i; j++)); do
        if [ "${paths[i]}" = "${paths[j]}" ]; then fail 'duplicate manifest path' "${paths[i]}"; exit 1; fi
    done
    if [ "${kinds[i]}" = link ]; then
        for ((j=0; j<entry_count; j++)); do
            case "${paths[j]}" in "${paths[i]}/"*) fail 'planned operation below a shared link' "${paths[j]}"; exit 1 ;; esac
        done
    fi
done
for ((i=0; i<entry_count; i++)); do
    kind=${kinds[i]}; path=${paths[i]}
    check_entry "$kind" "$path"
    if [ "$kind" = link ]; then
        if [ ! -e "$root/$path" ]; then
            if [ -L "$root/$path" ]; then rm "$root/$path"; fi
            mkdir -p "$(dirname "$root/$path")"
            check_path "$path"
            ln -s "$main/$path" "$root/$path"
        fi
    elif [ ! -f "$root/$path" ]; then
        printf 'build   %q\n' "$path"
        bash -e -o pipefail -c "${commands[i]}" </dev/null
        check_path "$path"
        if [ -L "$root/$path" ] || [ ! -f "$root/$path" ]; then
            fail 'build succeeded without a regular marker' "$path"; exit 1
        fi
    else
        printf 'present %q (freshness not checked)\n' "$path"
    fi
    check_entry "$kind" "$path"
    completed=$((completed + 1))
    printf 'verified %q\n' "$path"
done
# A later trusted build may change an earlier entry: verify final state too.
completed=0
for ((i=0; i<entry_count; i++)); do
    check_entry "${kinds[i]}" "${paths[i]}"
    if [ "${kinds[i]}" = build ] && [ ! -f "$root/${paths[i]}" ]; then
        fail 'required marker disappeared' "${paths[i]}"; exit 1
    fi
    if [ "${kinds[i]}" = link ] && { [ ! -L "$root/${paths[i]}" ] || ! same_source "$root/${paths[i]}" "$main/${paths[i]}"; }; then
        fail 'required link disappeared' "${paths[i]}"; exit 1
    fi
    completed=$((completed + 1))
done
if [ -L .agents ] && [ -f skills-lock.json ] && ! cmp -s skills-lock.json "$main/skills-lock.json"; then
    echo 'warning skills-lock.json differs from main; linked skills may not match it'
fi
if [ -d .claude/skills ]; then
    if ! dangling=$(find .claude/skills -type l ! -exec test -e {} \; -print); then
        fail 'cannot inspect skill links' '.claude/skills'; exit 1
    fi
    if [ -n "$dangling" ]; then fail 'dangling skill links require review' "$dangling"; exit 1; fi
fi
echo 'Result: manifest entries verified. Dependency freshness and project readiness need their own checks.'
