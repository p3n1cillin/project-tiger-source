// SPDX-License-Identifier: GPL-2.0-or-later
// d1native - the small MSVC pieces the FidelityFX SDK sources use; force-included
// into every SDK translation unit (like mac/mac_compat.h for the game's code).
#pragma once

// wchar_t stays 4 bytes on macOS (no -fshort-wchar): the SDK's resource-name
// comparisons (ffx_fsr3upscaler.cpp) and std::wstring expect that size. The
// SDK's default context size was tuned for the 2-byte build, so every TU of
// the library gets the larger one from here.
#ifdef __cplusplus
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <cstring>
#include <FidelityFX/host/ffx_types.h>
// std::wstring_convert (ffx_vk.cpp) lives in <locale>, with <codecvt>
#include <codecvt>
#include <locale>
// g++: without this lanczos2() calls C's int abs(int) and the history is blurred (the SDK's issue 205)
using std::abs;

#undef FFX_SDK_DEFAULT_CONTEXT_SIZE
#define FFX_SDK_DEFAULT_CONTEXT_SIZE (1024 * 256)

// the SDK marks its API entry points __declspec(dllexport); nothing to export here
#ifdef __APPLE__
#define __declspec(x)
#else
#define __declspec(x) __attribute__((visibility("default")))
#endif

#ifdef __linux__  // g++
#include <bit>  // std::popcount in ffx_util.h; the suffix below is in clang's -fms-extensions
#pragma GCC diagnostic ignored "-Wliteral-suffix"
constexpr unsigned long long operator""ui64(unsigned long long v) { return v; }
#endif

#ifndef _countof
#define _countof(a) (sizeof(a) / sizeof((a)[0]))
#endif

#ifndef FFX_UNUSED
#define FFX_UNUSED(x) ((void)(x))
#endif

// 3-argument form (dest, count, src)
static inline int wcscpy_s(wchar_t* dest, size_t count, const wchar_t* src)
{
    if (!dest || !src || !count)
        return -1;
    size_t i = 0;
    for (; i < count - 1 && src[i]; ++i)
        dest[i] = src[i];
    dest[i] = L'\0';
    return src[i] ? -1 : 0;
}

// 2-argument form (dest, src); the callers pass fixed size buffers
static inline int wcscpy_s(wchar_t* dest, const wchar_t* src)
{
    return wcscpy_s(dest, static_cast<size_t>(-1), src);
}

// (dest, count, src), as ffx_vk.cpp ConvertUTF16ToUTF8 calls it
static inline int strcpy_s(char* dest, size_t count, const char* src)
{
    if (!dest || !src || !count)
        return -1;
    size_t i = 0;
    for (; i < count - 1 && src[i]; ++i)
        dest[i] = src[i];
    dest[i] = '\0';
    return src[i] ? -1 : 0;
}

// (dest, count, format, ...), as the FFX_BREADCRUMBS macros call it; the
// callers read the return as the written length, like sprintf_s
template <typename... Args>
static inline int sprintf_s(char* dest, size_t count, const char* format, Args... args)
{
    return snprintf(dest, count, format, args...);
}
#endif
