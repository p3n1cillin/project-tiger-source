// SPDX-FileCopyrightText: Copyright 2024 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <vector>
#include <boost/container/set.hpp>
#include <boost/container/small_vector.hpp>
#include "common/arch.h"
#include "common/types.h"

namespace Serialization {
struct Archive;
}

namespace Shader {

using PFN_SrtWalker = void PS4_SYSV_ABI (*)(const u32* /*user_data*/, u32* /*flat_dst*/);
PFN_SrtWalker RegisterWalkerCode(const u8* ptr, size_t size);

#ifdef ARCH_ARM64
/// An SRT walker decoded into steps that need no guest code translation (srt_native.cpp).
class SrtNative {
public:
    enum class Kind : u8 { Push, Pop, Follow, Copy };
    struct Step {
        Kind kind;
        u32 dst{};
        u32 count{};
        s32 disp{};
    };

    SrtNative(const u8* code, size_t size);
    void Run(PFN_SrtWalker walker, const u32* user_data, u32* flat, size_t flat_size);
    static void RegisterFaultHandler();
    /// Whether this thread is in ReadPatched() (for the fault handlers).
    static bool InPatchedRead();

    /// D1_SHADOW_AHEAD: called after each read from guest memory, to correct what was read.
    using PFN_Patch = bool (*)(void* context, u64 address, u32* data, u64 dwords);
    /// Run() with corrected reads. False if a read failed or the walker cannot be run this way.
    bool RunPatched(const u32* user_data, u32* flat, PFN_Patch patch, void* context) const;
    /// One such read. False if the memory is not readable or the correction failed.
    /// Memory the GPU holds newer contents of counts as not readable: fetching them is for the
    /// thread that runs the caches.
    static bool ReadPatched(u64 address, u32* dst, u64 dwords, PFN_Patch patch, void* context);

private:
    std::vector<Step> steps;
    bool native{};
};
#endif

struct PersistentSrtInfo {
    // Special case when fetch shader uses step rates.
    struct SrtSharpReservation {
        u32 sgpr_base;
        u32 dword_offset;
        u32 num_dwords;
    };

    PFN_SrtWalker walker_func{};
    size_t walker_func_size{};
    u32 flattened_bufsize_dw = 16; // NumUserDataRegs

    void Serialize(Serialization::Archive& ar) const;
    bool Deserialize(Serialization::Archive& ar);
};

} // namespace Shader
