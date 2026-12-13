#!/usr/bin/env bash
# SPDX-FileCopyrightText: Copyright 2026 D1 Reimagined contributors
# SPDX-License-Identifier: GPL-2.0-or-later
# Play-macOS.command: double-click to start Project Tiger on a Mac (Apple Silicon, or an Intel Mac that runs macOS 26: experimental).
# A small menu around macos/d1-mac.sh: your game folder once, your tester key once, then play on our servers (the VPS).
# Nothing here prints or logs your tester key or the servers' address.
set +x
ROOT="$(cd "$(dirname "$0")" && pwd)"
SH="$ROOT/macos/d1-mac.sh"
CONF_DIR="$HOME/.config/d1reimagined"
CONF="$CONF_DIR/mac.env"
KEY="$CONF_DIR/tester-key"
[[ -f "$SH" ]] || SH="$ROOT/d1-mac.sh"   # started from inside macos/
# A downloaded zip is quarantined; the program inside is not signed. Clear the mark on this folder (harmless when it is not set).
xattr -dr com.apple.quarantine "$ROOT" 2>/dev/null || true
cd "$ROOT" || exit 1
say() { printf '%s\n' "$*"; }
pause() { read -r -p "Press Return to go back to the menu. " _; }

if [[ "$(uname -s)" != Darwin ]]; then say "This starter is for macOS."; exit 1; fi
if [[ "$(uname -m)" == x86_64 ]]; then
    # an Intel Mac runs the x86_64 emulator natively (no Rosetta 2) and draws through the bundled MoltenVK
    say "Intel Mac: experimental and untested. It needs macOS 26 (not every Intel Mac can run it); graphics go through MoltenVK."
else
    # Apple Silicon: the emulator is an x86_64 program, so it runs through Rosetta 2
    if ! arch -x86_64 /usr/bin/true 2>/dev/null; then
        say "Rosetta 2 is not installed. Install it once with:  softwareupdate --install-rosetta --agree-to-license"
        read -r -p "Install it now? [y/N] " a
        [[ "$a" == y || "$a" == Y ]] && softwareupdate --install-rosetta --agree-to-license
    fi
fi

have_game() { grep -q '^D1_GAME=' "$CONF" 2>/dev/null || [[ -n "${D1_GAME:-}" ]]; }
set_game() {
    say "Drag your decrypted Destiny dump folder (the one holding eboot.bin and sce_sys) into this window, then press Return."
    read -r -p "Game folder: " g
    g="${g%\"}"; g="${g#\"}"; g="${g%\'}"; g="${g#\'}"; g="${g%% }"; g="${g//\\ / }"
    [[ -f "$g/eboot.bin" ]] || { say "No eboot.bin in that folder."; return 1; }
    mkdir -p "$CONF_DIR"; touch "$CONF"
    grep -v '^D1_GAME=' "$CONF" > "$CONF.new" || true
    printf 'D1_GAME=%q\n' "$g" >> "$CONF.new"; mv "$CONF.new" "$CONF"
    say "Saved."
}
set_key() {
    read -r -s -p "Paste your tester key (nothing is shown), then press Return: " k; echo
    [[ -n "$k" ]] || { say "Empty: nothing saved."; return 1; }
    mkdir -p "$CONF_DIR"; ( umask 077; printf '%s\n' "$k" > "$KEY" ); chmod 600 "$KEY"
    say "Saved to $KEY (only you can read it)."
}
need_setup() {
    have_game || set_game || return 1
    [[ -s "$KEY" ]] || set_key || return 1
}
# The one Play rule (linux/d1-launcher.py first_done / TowerMatcher, the Windows launcher's sessionForPlay): A Guardian Rises (mission1)
# until the marker holds a date, then Orbit. The marker is written once the run's emulator log shows, on separate lines in this order,
# A Guardian Rises asked for, the Tower asked for, then the next in_world state.
FIRST="$CONF_DIR/first-playthrough.txt"
first_done() {
    local l y m d
    l="$(head -n 1 "$FIRST" 2>/dev/null | sed $'s/^\xEF\xBB\xBF//' | tr -d '\r' | sed 's/^[ \t]*//; s/[ \t]*$//')"
    [[ "$l" =~ ^([0-9]{4})-([0-9]{2})-([0-9]{2})$ ]] || return 1
    y=$((10#${BASH_REMATCH[1]})); m=$((10#${BASH_REMATCH[2]})); d=$((10#${BASH_REMATCH[3]}))
    (( y >= 2000 && y <= 2999 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ))
}
tower_reached() { # $1 = an emulator.log
    awk -v s=0 '
        s == 0 && index($0, "activity_index=164") { s = 1; next }
        s == 1 && (index($0, "requesting activity host startup [activity HASH(0xdf283afb) (activity_index=1,") ||
                   index($0, "requesting activity host startup [activity HASH(0x6eaf0959) (activity_index=165,")) { s = 2; next }
        s == 2 && index($0, "Entering state '"'"'activity:in_world'"'"'") { s = 3; exit }
        END { exit (s == 3 ? 0 : 1) }' "$1" 2>/dev/null
}
play() {
    local session=orbit newest data
    need_setup || { pause; return; }
    first_done || session=mission1
    "$SH" hosted "$session"
    if [[ "$session" == mission1 ]]; then
        data="$( [[ -f "$CONF" ]] && . "$CONF"; printf %s "${D1_DATA:-$HOME/Library/Application Support/D1Reimagined}" )"
        newest="$(ls -1d "$data/runs/"*-hosted 2>/dev/null | tail -n 1)"
        if [[ -n "$newest" ]] && tower_reached "$newest/emulator.log"; then
            mkdir -p "$CONF_DIR"; date +%Y-%m-%d > "$FIRST"
            say "A Guardian Rises is done: Play goes to Orbit from now on."
        fi
    fi
    pause
}

while true; do
    clear 2>/dev/null || true
    say "Project Tiger (macOS)"
    say ""
    say "  1) Play"
    say "  2) First-time setup (once): prepare, network, emulator settings"
    say "  3) Set the game folder"
    say "  4) Set the tester key"
    say "  5) Status"
    say "  q) Quit"
    read -r -p "> " c
    case "$c" in
        1) play ;;
        2) need_setup && { "$SH" prepare hosted && "$SH" net-up && "$SH" config; }; pause ;;
        3) set_game; pause ;;
        4) set_key; pause ;;
        5) "$SH" status; pause ;;
        q|Q) exit 0 ;;
    esac
done
