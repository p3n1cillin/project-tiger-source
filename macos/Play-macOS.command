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

# The same launcher window as Windows and Linux (the React screen in Qt's web engine); the text menu below is the fallback without it.
LAUNCHER="$ROOT/macos/d1-launcher.py"; [[ -f "$LAUNCHER" ]] || LAUNCHER="$ROOT/d1-launcher.py"
if [[ -f "$LAUNCHER" ]]; then
    if command -v python3 >/dev/null 2>&1 && python3 -c 'import PyQt6.QtWidgets, PyQt6.QtWebEngineWidgets' 2>/dev/null; then
        exec python3 "$LAUNCHER" "$@"
    fi
    say "The launcher window needs Python 3 with PyQt6 and PyQt6-WebEngine:  python3 -m pip install --user PyQt6 PyQt6-WebEngine"
    say "Until then this text menu does the same things."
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
play() { # $1.. = arguments of: d1-mac.sh hosted
    need_setup || { pause; return; }
    "$SH" hosted "$@"; pause
}

while true; do
    clear 2>/dev/null || true
    say "Project Tiger (macOS)"
    say ""
    say "  1) Play on our servers: Orbit"
    say "  2) Play on our servers: Mission 1 (A Guardian Rises)"
    say "  3) Play on our servers: Mission 1, then the Tower"
    say "  4) First-time setup (once): prepare, network, emulator settings"
    say "  5) Set the game folder"
    say "  6) Set the tester key"
    say "  7) Status"
    say "  q) Quit"
    read -r -p "> " c
    case "$c" in
        1) play orbit ;;
        2) play mission1 ;;
        3) play tower ;;
        4) need_setup && { "$SH" prepare hosted && "$SH" net-up && "$SH" config; }; pause ;;
        5) set_game; pause ;;
        6) set_key; pause ;;
        7) "$SH" status; pause ;;
        q|Q) exit 0 ;;
    esac
done
