#!/bin/bash
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
# app-start.sh: the program inside "Project Tiger.app" (Contents/MacOS/ProjectTiger). It opens Play-macOS.command, which sits beside the app,
# in Terminal: the same start, with the first start's progress and the text menu in view.
app="$(cd "$(dirname "$0")/../.." && pwd -P)"
# macOS runs a downloaded app from a read-only copy elsewhere (App Translocation), without the folder it came from: ask where that is.
case "$app" in */AppTranslocation/*) app="$(security translocate-original-path "$app" 2>&1 | grep -o '/.*' | tail -n 1)" ;; esac
play="$(dirname "$app")/Play-macOS.command"
if [[ ! -f "$play" ]]; then
    osascript -e 'display alert "Project Tiger cannot find its folder" message "Keep Project Tiger.app in the folder you unzipped, beside Play-macOS.command. To open it from elsewhere, drag it to the Dock or make an alias."'
    exit 1
fi
xattr -dr com.apple.quarantine "$(dirname "$app")" 2>/dev/null   # you allowed the app: Terminal would be refused the unsigned starter otherwise
exec open -a Terminal "$play"
