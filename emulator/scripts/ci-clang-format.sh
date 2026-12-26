#!/bin/bash -ex

# SPDX-FileCopyrightText: 2023 Citra Emulator Project
# SPDX-License-Identifier: GPL-2.0-or-later

# D1: check only the lines a pull request changes (run from the repository root). Upstream itself has
# trailing whitespace and unformatted lines in files we don't touch, so whole-tree checks would fail.
base="${COMMIT_RANGE%%..*}"
# the pull request that brings emulator/ in has no earlier emulator to compare with
git cat-file -e "$base:emulator" 2>/dev/null || exit 0

if git diff -U0 "$base" HEAD -- emulator/src 'emulator/*.yml' 'emulator/*.md' 'emulator/*.txt' | grep -n '^+[^+].*\s$'; then
    echo Trailing whitespace found in changed lines, aborting
    exit 1
fi

# Default clang-format points to default 3.5 version one
CLANG_FORMAT=clang-format-23
$CLANG_FORMAT --version

out="$(git-clang-format-19 --binary "$CLANG_FORMAT" --diff --extensions cpp,h "$base" -- emulator/src || true)"
case "$out" in
    "" | *"no modified files to format"* | *"did not modify any files"*) ;;
    *)
        echo "!!! changed lines not compliant to coding style, here is the fix:"
        echo "$out"
        exit 1
        ;;
esac
