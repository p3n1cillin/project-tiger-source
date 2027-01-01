<!--
SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
SPDX-License-Identifier: GPL-2.0-or-later
-->

## Build the native Apple Silicon emulator (experimental)

The usual macOS build is x86-64 and runs under Rosetta. This one is arm64: `src/core/arm64/` translates
the game's x86-64 code to ARM64. The x86-64 build is still the default one.

Install the tools listed in [building-macos.md](building-macos.md), then from the repository root:

```
git submodule update --init --recursive
git -C emulator/externals/sdl3 apply ../../patches/sdl3-macos-raw-mouse.patch
cd emulator
cmake -S . -B build-arm64 -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_OSX_ARCHITECTURES=arm64
ninja -C build-arm64 shadps4
```

Next to `shadps4` go an arm64 `libvulkan.dylib` (the loader), `libvulkan_kosmickrisp.dylib` (the driver) and
`kosmickrisp_mesa_icd.json`. Build both libraries with `MACOSX_DEPLOYMENT_TARGET=26.0` and Apple's compiler, or
they only load on the macOS they were built on.

The emulator needs an arm64 KosmicKrisp Vulkan driver. For MetalFX upscaling, build the driver from
[shadexternals/mesa-kosmickrisp](https://github.com/shadexternals/mesa-kosmickrisp) with
`patches/kosmickrisp-metalfx.patch` applied.

Two more patches go on top of that one, in this order (both after Project Golden Age's Mac client):

- `patches/kosmickrisp-shader-cache.patch` keeps compiled shaders on disk between starts.
- `patches/kosmickrisp-barriers.patch` puts the wait between two encoders at the start of the second. Golden Age
  measured about 48 frames a second before and 52 after, in its own client.

They apply to the Mesa this repository pins. Nobody has run this project's clients with them yet: if something
flickers or crashes, build the driver without them first and say which one it was.

### Known gaps

- Tested on one Mac only: M5, 16 GB, macOS 27.3, game build 56578, local server.
- Not translated exactly: strict memory order of vector accesses, unaligned 16-byte atomics, x87 in 64
  bits instead of 80, SSE4a, some ymm forms, code changed after its translation.
- Some callbacks into the game are not routed through the translator yet: avplayer files, ime, font,
  http, ngs2, fiber.
- Image compression (`D1_COMPRESS=1`) is off by default: the GPU device was lost once with it on.
