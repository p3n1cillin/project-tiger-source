#!/bin/sh
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
#
# Optimised Apple Silicon builds, each in its own folder (build-arm64 is left alone):
#   macos-optimised-build.sh lto       link-time optimisation only       -> build-arm64-lto
#   macos-optimised-build.sh record    writes a profile while it runs    -> build-arm64-record
#   macos-optimised-build.sh merge     profiles in pgo/raw               -> pgo/arm64.profdata
#   macos-optimised-build.sh pgo       optimised with that profile (LTO) -> build-arm64-pgo
#
# To record, run build-arm64-record/shadps4 with
#   LLVM_PROFILE_FILE=<emulator>/pgo/raw/%c%p.profraw
# (%c: the counters are in the file all along, so a killed emulator leaves them too). A profile fits
# the sources it was recorded with; functions changed since are built without it.
set -eu
cd "$(dirname "$0")/.."

build() {
    folder=$1
    shift
    cmake -S . -B "$folder" -G Ninja -DCMAKE_BUILD_TYPE=Release \
        -DCMAKE_OSX_ARCHITECTURES=arm64 -DCMAKE_OSX_DEPLOYMENT_TARGET=26.0 \
        -DENABLE_SYSTEM_VULKAN=ON -DCMAKE_BUILD_RPATH=@executable_path \
        -DCMAKE_DISABLE_FIND_PACKAGE_LibUSB=ON -DCMAKE_DISABLE_FIND_PACKAGE_PortAudio=ON \
        "-DCMAKE_IGNORE_PREFIX_PATH=/opt/homebrew;/usr/local" \
        "-DCMAKE_SYSTEM_IGNORE_PREFIX_PATH=/opt/homebrew;/usr/local" "$@"
    [ -n "${CONFIGURE_ONLY:-}" ] || ninja -C "$folder" -j "${JOBS:-8}" shadps4
}

case "${1:-}" in
lto)
    build build-arm64-lto -DCMAKE_INTERPROCEDURAL_OPTIMIZATION=ON
    ;;
record)
    mkdir -p pgo/raw
    build build-arm64-record -DD1_PGO=generate
    ;;
merge)
    xcrun llvm-profdata merge -o pgo/arm64.profdata pgo/raw/*.profraw
    xcrun llvm-profdata show pgo/arm64.profdata
    ;;
pgo)
    [ -f pgo/arm64.profdata ] || { echo "no pgo/arm64.profdata: record and merge first" >&2; exit 1; }
    build build-arm64-pgo -DCMAKE_INTERPROCEDURAL_OPTIMIZATION=ON "-DD1_PGO=$PWD/pgo/arm64.profdata"
    ;;
*)
    sed -n '5,14p' "$0"
    exit 1
    ;;
esac
