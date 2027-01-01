// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <cstdlib>

#include "common/arch.h"

namespace Common {

/// The optimisations made for the native Apple Silicon build, and only measured there, are on by
/// default in that build alone. Everywhere else the renderer works as it did without them.
#if defined(__APPLE__) && defined(ARCH_ARM64)
inline constexpr bool D1AppleSilicon = true;
#else
inline constexpr bool D1AppleSilicon = false;
#endif

/// Such an optimisation's environment variable: 0 is off, anything else is on on any platform.
inline bool D1Switch(const char* name) {
    const char* v = std::getenv(name);
    return v ? v[0] != '0' : D1AppleSilicon;
}

} // namespace Common
