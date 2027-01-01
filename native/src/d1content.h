// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the game's table of loaded content and what lives in it (build 56578; the way 0x6DD90 looks things up).
#pragma once
#include <string.h>

#include "d1.h"

static inline int d1_read(u64 at, void* out, u64 n) {
    if (!d1_mem_valid(at, n)) return 0;
    memcpy(out, (const void*)(uintptr_t)at, n);
    return 1;
}

// Where the thing with this handle lies. image: where the game's executable is
static inline int d1_content(u64 image, u32 handle, u64* out) {
    u64 table, pages, base, link;
    u32 stride;
    s32 mask;
    if (!handle || handle == 0xFFFFFFFFu || !d1_read(image + 0x1A238A0, &table, 8) || !d1_read(table, &pages, 8)) return 0;
    u64 page = pages + (u64)(handle >> 13 & (handle >> 31 ? 0x3FFF : 0x3FF)) * 0x40;
    if (!d1_read(page + 0x10, &base, 8) || !base || !d1_read(page + 0x30, &stride, 4) || !d1_read(page + 0x34, &mask, 4)) return 0;
    u64 at = base + (u64)(handle & 0x1FFF) * stride;
    if (!d1_read(at + 8, &link, 8)) return 0;
    *out = at - ((u64)(s64)mask & link);
    return 1;
}
