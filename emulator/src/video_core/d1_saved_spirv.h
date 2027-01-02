// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <cstddef>
#include <span>

#include "common/types.h"

namespace VideoCore {

/// Whether a saved shader is whole: its header, then instructions that end where the file does. A PC
/// that lost power leaves files cut off or partly zero, and a driver fed one of those refused it at
/// every start of the game.
inline bool IsWholeSpirv(std::span<const u32> code) {
    constexpr u32 Magic = 0x07230203;
    constexpr size_t HeaderWords = 5;
    if (code.size() <= HeaderWords || code[0] != Magic) {
        return false;
    }
    size_t at = HeaderWords;
    while (at < code.size()) {
        const u32 words = code[at] >> 16;
        if (words == 0) {
            return false;
        }
        at += words;
    }
    return at == code.size();
}

} // namespace VideoCore
