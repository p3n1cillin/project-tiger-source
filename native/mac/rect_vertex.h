// SPDX-License-Identifier: GPL-2.0-or-later
#pragma once
#include <stddef.h>
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
// A rect list's vertex shader (three corners a rectangle, no index buffer) as one that is drawn as a triangle list with six
// vertices a rectangle: it runs the shader for the three corners and works out the fourth, as rect_gs() in draw.c does.
// malloc'd words, or NULL when the shader is not of the shape the translator makes.
uint32_t* d1_rect_vertex(const uint32_t* code, size_t words, size_t* out_words);
#ifdef __cplusplus
}
#endif
