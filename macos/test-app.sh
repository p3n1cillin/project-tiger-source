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
set +e
security help 2>&1 | grep -i transl
cat > "$tmp/t.c" <<'C'
#include <CoreFoundation/CoreFoundation.h>
#include <stdio.h>
#include <dlfcn.h>
int main(int c, char **v) {
  void *h = dlopen("/System/Library/Frameworks/Security.framework/Security", RTLD_LAZY);
  CFURLRef (*f)(CFURLRef, CFURLRef, CFErrorRef *) = dlsym(h, "SecTranslocateCreateSecureDirectoryForURL");
  CFErrorRef e = 0; char b[2048];
  CFURLRef u = f(CFURLCreateFromFileSystemRepresentation(0, (UInt8 *)v[1], strlen(v[1]), 1), 0, &e);
  if (!u) { CFShow(e); return 1; }
  CFURLGetFileSystemRepresentation(u, 1, (UInt8 *)b, sizeof b); puts(b); return 0;
}
C
cc -include string.h -o "$tmp/t" "$tmp/t.c" -framework CoreFoundation
quarantine
copy="$("$tmp/t" "$app")"; echo "copy: $copy"; ls "$(dirname "$copy")"
echo "--mount"; mount | grep -i transloc
echo "--jxa"; osascript -l JavaScript -e 'function run(a){ObjC.import("Foundation");ObjC.import("Security");ObjC.bindFunction("SecTranslocateCreateOriginalPathForURL",["@",["@","void *"]]);return ObjC.unwrap($.SecTranslocateCreateOriginalPathForURL($.NSURL.fileURLWithPath(a[0]),null).path)}' "$copy"
echo "--df"; df "$copy"
echo "--open as download"; xattr -l "$app"; printf '#!/bin/bash\necho "$0" > %q; mount | grep -i transloc >> %q\n' "$tmp/where" "$tmp/where" > "$app/Contents/MacOS/ProjectTiger"
open "$app"; sleep 15; cat "$tmp/where"; spctl --status
spctl --assess -vv "$app"
exit 1
