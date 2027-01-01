# Credits and notices

d1native is licensed GPL-2.0-or-later (see `LICENSE`).

- **shadPS4** (GPL-2.0-or-later, Copyright shadPS4 Emulator Project): the idea of replacing the game's
  `mov reg, fs:[0]` thread-block reads on Windows with reads of a Win32 TLS slot through the TEB comes
  from `src/core/cpu_patches.cpp` (`RetrieveTcbPointer`) and `src/core/tls.cpp`. `src/loader.c`
  (`patch_tls_reads`) is written after it and says so. The emulator's behaviour also guided the HLE.
- **stb_truetype** (public domain / MIT, Sean Barrett and contributors): `third_party/stb_truetype.h`.
- **Project Golden Age**, the Destiny 1 Preservation Project (GPL-2.0-or-later): the number of the game's job threads,
  `src/d1jobs.c`, from its native client.
- **AMD FidelityFX FSR 1** (MIT, Copyright (c) 2021 Advanced Micro Devices, Inc.): the upscaling and
  sharpening algorithm in `src/fsr.c`. Permission notice: the MIT licence text, reproduced in the header
  of `src/fsr.c`: permission is granted, free of charge, to use, copy, modify, merge, publish,
  distribute, sublicense and sell the software, provided the copyright and permission notice are kept in
  all copies; the software is provided "as is", without warranty of any kind.
- **AMD FSR SDK 2.4.0** (MIT, Copyright (C) 2026 Advanced Micro Devices, Inc.): the definitions of its programming interface in `src/ffx_api.h`; the
  copyright and permission notice are in that file. Its two DLLs (FSR 3.1 and FSR 4) are loaded when they are beside the program. They aren't in this
  repository; the tester zip can have them (`tools/release/New-TesterRelease.ps1 -FsrDir`), as AMD signed them.
- **AMD FidelityFX SDK 1.1.4** (MIT, Copyright (C) 2024 Advanced Micro Devices, Inc.): FSR 3.1.4's upscaler, its Vulkan part and its shaders, for the Mac and Linux. Not in this
  repository: `fsr31/build.sh` downloads them by commit, applies `fsr31/sdk.patch` and makes `libd1fsr3.so` for Linux. AMD's licence lies beside that file as
  `libd1fsr3.LICENSE.txt`, in the Linux release as well. `fsr31/sdk.patch` holds a few lines of AMD's source, under the same licence.
- **RubiconVR** (MIT, Copyright (c) 2026 endynamoo): the way the buttons of other controllers are drawn in `src/d1padart.h`, from its
  `src/ui/ButtonArt.h`. The copyright and permission notice are in that file.
- **SDL3** (zlib licence), used at run time through `dlopen`/`LoadLibrary`, not shipped here.
