#!/usr/bin/env bash
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
# test-app.sh <unpacked macOS zip>: on a Mac, "Project Tiger.app" is a valid bundle and opens the Play-macOS.command beside it, also as a
# quarantined download and from an App Translocation copy. A stand-in takes the starter's place: nothing is installed or played.
set -euo pipefail
tmp="$(cd "$(mktemp -d)" && pwd -P)/a folder"; mkdir "$tmp"
app="$tmp/Project Tiger.app"; opened="$tmp/opened"
cp -R "$1/Project Tiger.app" "$app"
plutil -lint "$app/Contents/Info.plist"
iconutil -c iconset -o "$tmp/icon.iconset" "$app/Contents/Resources/icon.icns"
printf '#!/bin/bash\ntouch %q\n' "$opened" > "$tmp/Play-macOS.command"; chmod 755 "$tmp/Play-macOS.command"
quarantine() { xattr -w com.apple.quarantine "0081;00000000;Safari;" "$app"; xattr -w com.apple.quarantine "0081;00000000;Safari;" "$tmp/Play-macOS.command"; }
expect() { # what was done
    for _ in $(seq 60); do [[ ! -e "$opened" ]] || { echo "ok: $1"; rm "$opened"; return; }; sleep 1; done
    echo "::error::Play-macOS.command did not open: $1"; exit 1
}
open "$app"; expect "opened"
quarantine
security translocate-create "$app" || true
mount | grep -i transloc || true
copy="$(security translocate-create "$app" 2>&1 | grep -o '/.*AppTranslocation/.*' | tail -n 1)"
security translocate-original-path "$copy"
"$copy/Contents/MacOS/ProjectTiger"; expect "from the App Translocation copy $copy"
! xattr "$tmp/Play-macOS.command" | grep quarantine
quarantine; open "$app"; expect "opened as a download"
