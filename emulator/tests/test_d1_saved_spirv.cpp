// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later

// Standalone: clang++ -std=c++20 -Isrc tests/test_d1_saved_spirv.cpp
#include <cassert>
#include <vector>
#include "video_core/d1_saved_spirv.h"

int main() {
    using VideoCore::IsWholeSpirv;
    // The header, then instructions of two, three and one words.
    const std::vector<u32> whole{0x07230203, 0x00010300, 0,       8, 0, 0x00020011, 1,
                                 0x0003000E, 0,          1,       0x000100FD};
    assert(IsWholeSpirv(whole));
    assert(!IsWholeSpirv({}));
    assert(!IsWholeSpirv(std::vector<u32>(whole.size(), 0))); // all zero
    auto cut = whole;
    cut.resize(9); // in the middle of an instruction
    assert(!IsWholeSpirv(cut));
    auto zero_tail = whole;
    zero_tail.back() = 0;
    assert(!IsWholeSpirv(zero_tail));
    return 0;
}
