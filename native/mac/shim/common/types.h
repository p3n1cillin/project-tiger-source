// SPDX-License-Identifier: GPL-2.0-or-later
// What the emulator's translator (emulator/src/core/arm64) includes, cut down to what it uses.
#pragma once
#include <cstdint>
#include <cstddef>
using u8 = std::uint8_t; using u16 = std::uint16_t; using u32 = std::uint32_t; using u64 = std::uint64_t;
using s8 = std::int8_t; using s16 = std::int16_t; using s32 = std::int32_t; using s64 = std::int64_t;
using f32 = float; using f64 = double;
using VAddr = u64;
