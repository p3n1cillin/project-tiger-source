#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-2.0-or-later
# build.sh [output folder] : libd1fsr3.so, AMD's FSR 3.1.4 upscaler for Linux, from AMD's own source (MIT). It goes beside d1native (the
# default: native/), which offers FSR 3.1 when it is there. Needs g++ (C++20), git, python3, glslangValidator (glslang-tools), the Vulkan
# headers (libvulkan-dev), and the network the first time. Nothing of what it downloads is run: no script, no program.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$(realpath "${1:-$here/..}")"
# FidelityFX SDK v1.1.4. Git checks every file against this commit
commit=c6efa6bf7f2027b3ec94f28578bb5965eabb9e55
work="$here/../build/fsr31"
sdk="$work/sdk-$commit"
if ! cmp -s "$here/sdk.patch" "$sdk/.patched"; then
    rm -rf "$sdk"; mkdir -p "$sdk"
    git -C "$sdk" init -q
    git -C "$sdk" remote add origin "${FSR_SDK_GIT:-https://github.com/GPUOpen-LibrariesAndSDKs/FidelityFX-SDK}"
    git -C "$sdk" config remote.origin.promisor true
    git -C "$sdk" sparse-checkout set --no-cone /LICENSE.txt /ffx-api/include/ /ffx-api/src/ /sdk/include/ /sdk/src/components/fsr3upscaler/ \
        /sdk/src/shared/ /sdk/src/backends/shared/ /sdk/src/backends/vk/
    for i in 1 2 3; do git -C "$sdk" fetch -q --depth 1 --filter=blob:none origin "$commit" && break; [[ $i != 3 ]] || exit 1; sleep 10; done
    git -C "$sdk" checkout -q "$commit"
    git -C "$sdk" apply "$here/sdk.patch"
    cp "$here/sdk.patch" "$sdk/.patched"
fi
jobs="${JOBS:-$(nproc)}"
mac="$here/../mac/fsr3"   # our own files are the Mac's
rm -rf "$work/obj"; mkdir -p "$work/obj" "$work/case"
ln -sfn "$sdk/sdk/include/FidelityFX" "$work/case/FidelityFx"   # two files write it so; Windows and the Mac don't mind
FFX_SDK="$sdk" GLSLANG="${GLSLANG:-glslangValidator}" python3 -I "$mac/gen_shaders.py"
s="$sdk/sdk/src"
flags=(-std=c++20 -O2 -fPIC -fvisibility=hidden -w -include "$mac/fsr3_compat.h" -DFFX_BACKEND_VK=1 -I"$here/../build/fsr3" -I"$work/case" -I"$sdk/ffx-api/include"
       -I"$sdk/ffx-api/src" -I"$sdk/sdk/include" -I"$s/shared" -I"$s/components/fsr3upscaler" -I"$s/backends/shared" -I"$s/backends/vk")
printf '%s\0' "$mac"/fsr3_{provider,vulkan}.cpp "$here/../build/fsr3/fsr3_blobs.cpp" "$sdk"/ffx-api/src/{ffx_api,backends,validation,ffx_provider_fsr3upscale}.cpp \
    "$s/components/fsr3upscaler/ffx_fsr3upscaler.cpp" "$s/backends/vk/ffx_vk.cpp" "$s"/shared/ffx_{assert,message,breadcrumbs_list,object_management}.cpp |
    (cd "$work/obj" && xargs -0 -n 1 -P "$jobs" "${CXX:-g++}" "${flags[@]}" -c)
# its own C++ library inside: the player's may be older
"${CXX:-g++}" -shared -static-libstdc++ -static-libgcc -Wl,--no-undefined -Wl,--exclude-libs,ALL -Wl,-z,relro,-z,now -s -o "$work/libd1fsr3.so" "$work"/obj/*.o
install -m 755 "$work/libd1fsr3.so" "$out/libd1fsr3.so"
install -m 644 "$sdk/LICENSE.txt" "$out/libd1fsr3.LICENSE.txt"
echo "made $out/libd1fsr3.so ($(stat -c %s "$out/libd1fsr3.so") bytes)"
