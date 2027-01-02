#!/usr/bin/env bash
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
# test-app.sh <unpacked macOS zip>: on a Mac, "Project Tiger.app" is a valid bundle and opens the Play-macOS.command beside it, also as a
# download, which macOS runs from elsewhere (App Translocation). A stand-in takes the starter's place: nothing is installed or played.
set -euo pipefail
tmp="$(cd "$(mktemp -d)" && pwd -P)/a folder"; mkdir "$tmp"
app="$tmp/Project Tiger.app"; opened="$tmp/opened"
cp -R "$1/Project Tiger.app" "$app"
plutil -lint "$app/Contents/Info.plist"
iconutil -c iconset -o "$tmp/icon.iconset" "$app/Contents/Resources/icon.icns"
printf '#!/bin/bash\ntouch %q\n' "$opened" > "$tmp/Play-macOS.command"; chmod 755 "$tmp/Play-macOS.command"
expect() { # what was done
    for _ in $(seq 60); do [[ ! -e "$opened" ]] || { echo "ok: $1"; rm "$opened"; return; }; sleep 1; done
    echo "::error::Play-macOS.command did not open: $1"; mount | grep AppTranslocation || true; exit 1
}
open "$app"; expect "opened"
# 00c1: downloaded, and allowed by the user (Open Anyway). Without that, Gatekeeper's question waits for an answer here.
xattr -w com.apple.quarantine "00c1;00000000;Safari;" "$app"
xattr -w com.apple.quarantine "0081;00000000;Safari;" "$tmp/Play-macOS.command"
security translocate-policy-check "$app"
open "$app" & expect "opened as a download"
mount | grep AppTranslocation   # macOS did run it from elsewhere
if xattr "$tmp/Play-macOS.command" | grep quarantine; then echo "::error::the download mark is still on the package"; exit 1; fi
