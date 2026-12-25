#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# Copyright 2026 Project Tiger contributors
# The folders the Linux and macOS launchers keep: which one is used, and the one-time move from the old names.
# Sourced by d1-linux.sh, d1-mac.sh and Play-macOS.command; run directly (the Python launchers) it only moves.
# Works with bash 3.2 under set -euo pipefail.

# d1_folder NEW OLD: NEW if it is there, else OLD if that is, else NEW (tools/ps4_setup/d1paths.py user_folder).
d1_folder() { if [[ -d "$1" || ! -d "$2" ]]; then printf '%s\n' "$1"; else printf '%s\n' "$2"; fi; }

d1_device() { stat -c %d "$1" 2>/dev/null || stat -f %d "$1" 2>/dev/null || true; }
d1_link() { ln -s "$1" "$2" 2>/dev/null; }

# Renames OLD to NEW and leaves a link at OLD, so saved paths and an older launcher keep working on the same data. Only a rename on one
# drive: nothing is copied, merged or deleted. An OLD that is itself a link (or another drive's mount point) stays as it is.
d1_move_folder() { # OLD NEW
    local old="$1" new="$2" parent
    [[ -d "$old" && ! -L "$old" ]] || return 0
    if [[ -e "$new" || -L "$new" ]]; then d1_moved+=("both $old and $new exist: $new is used, $old is left as it is"); return 0; fi
    parent="$(dirname "$new")"
    if ! mkdir -p "$parent" 2>/dev/null || [[ "$(d1_device "$old")" != "$(d1_device "$parent/.")" ]] || ! mv "$old" "$new" 2>/dev/null; then
        d1_moved+=("$old could not be moved, so it stays in use")
    elif d1_link "$new" "$old"; then
        d1_moved+=("moved $old to $new and left a link at the old name")
    elif [[ ! -e "$old" && ! -L "$old" ]] && mv "$new" "$old" 2>/dev/null; then
        d1_moved+=("$old could not be linked, so it stays in use")
    else
        d1_moved+=("moved $old to $new; no link could be left at the old name")
    fi
}

d1_move_old_folders() {
    local share="${XDG_DATA_HOME:-${HOME:-}/.local/share}" data base log line
    # Not as another user (sudo): the folders would end up owned by it. Not under Git Bash: its ln copies instead of linking.
    [[ -n "${HOME:-}" && -O "$HOME" && "${OSTYPE:-}" != msys* && "${OSTYPE:-}" != cygwin* ]] || return 0
    d1_moved=()
    for base in "$HOME/.config" "${XDG_CONFIG_HOME:-}"; do
        [[ -z "$base" ]] || d1_move_folder "$base/d1reimagined" "$base/ProjectTiger"
    done
    data="$share"; [[ "${OSTYPE:-}" != darwin* ]] || data="$HOME/Library/Application Support"
    d1_move_folder "$data/D1Reimagined" "$data/ProjectTiger/data"
    for base in "$HOME/.local/share" "$share"; do d1_move_folder "$base/d1reimagined" "$base/ProjectTiger/launcher"; done
    d1_move_folder "$HOME/.d1reimagined" "$HOME/.project-tiger"
    [[ ${#d1_moved[@]} -gt 0 ]] || return 0
    # The launcher's event log; each thing is written once.
    log="$(d1_folder "$share/ProjectTiger/launcher" "$share/d1reimagined")"
    mkdir -p "$log" 2>/dev/null || return 0
    log="$log/launcher-events.log"
    for line in "${d1_moved[@]}"; do
        grep -qF -- "$line" "$log" 2>/dev/null && continue
        printf 'folders: %s\n' "$line" >&2
        printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$line" >>"$log" || true
    done
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
    set -euo pipefail
    d1_move_old_folders
fi
