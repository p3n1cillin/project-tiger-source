# shellcheck shell=bash
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
# Read by macos/d1-mac.sh and linux/d1-linux.sh.
# The voices follow the game language (D1_LAUNCHER_LANGUAGE, a PS4 system language id): the game opens only the packages the local server
# lists, and `prepare` lists the neutral ones plus English. For another language its own list is built once, beside the English one, and MANIFEST
# becomes it. No packages of that language in this copy, or a failed build: English voices, as before.
voice_manifest() {
    local id out pkg
    case "${D1_LAUNCHER_LANGUAGE:-}" in
        0) id=jpn ;; 2) id=fr ;; 3) id=sp ;; 4) id=de ;; 5) id=it ;; 17) id=pt ;;
        *) return 0 ;;
    esac
    out="${MANIFEST%.bin}-$id.bin"; pkg="$(bin_dir)/d1-pkg"
    if [[ ! -s "$out" || "$MANIFEST" -nt "$out" ]]; then
        if ! compgen -G "$D1_GAME/packages/*_${id}_[0-9]*.pkg" >/dev/null && ! compgen -G "${D1_UPDATE:-$D1_GAME}/packages/*_${id}_[0-9]*.pkg" >/dev/null; then
            say "voices: this copy of the game has none in the chosen language; they stay in English"; return 0
        fi
        # --allow-overflow: as in prepare (the tool's limit is an older version of the game's)
        if ! "$pkg" --dir "$D1_GAME/packages" --dir "${D1_UPDATE:-$D1_GAME}/packages" manifest --lang "$id" --allow-overflow -o "$out.tmp" >/dev/null ||
           ! mv "$out.tmp" "$out"; then
            rm -f "$out.tmp"; say "voices: the package list could not be built; they stay in English"; return 0
        fi
    fi
    MANIFEST="$out"
    say "voices: $id"
}
