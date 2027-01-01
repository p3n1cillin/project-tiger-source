// SPDX-License-Identifier: GPL-2.0-or-later
// The few Intel intrinsics the sources use, on Apple Silicon.
#pragma once
#include <arm_neon.h>
#include <stdint.h>
uint64_t d1m_rdtsc(void);  // jit_glue.cpp: the counter the game's own rdtsc reads
#define __rdtsc() d1m_rdtsc()
static inline void _mm_pause(void) { __asm__ volatile("yield"); }
