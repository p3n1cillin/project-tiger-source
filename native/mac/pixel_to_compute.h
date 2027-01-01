// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <stddef.h>
#include <stdint.h>
#define PIXEL_COMPUTE_GROUP 8
#ifdef __cplusplus
extern "C" {
#endif
// A pixel shader that depends on nothing but its position, as a compute shader that writes target N as the storage image
// at binding first_target + N of set 0; its other bindings and push constants stay. malloc'd words, or NULL: it uses what
// a compute shader has not (interpolated inputs, depth, derivatives, discard), or is a plain fill, cheaper drawn.
// implicit: it had samples without a level of detail, which now read level 0.
uint32_t* d1_pixel_to_compute(const uint32_t* code, size_t words, uint32_t first_target,
                              size_t* out_words, uint32_t* targets, int* implicit);
#ifdef __cplusplus
}
#endif
