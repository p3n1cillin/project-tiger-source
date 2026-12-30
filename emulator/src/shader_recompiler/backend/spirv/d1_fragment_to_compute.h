// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <optional>
#include <span>
#include <vector>

#include "common/types.h"

namespace Shader::Backend::SPIRV {

struct D1ComputeShader {
    std::vector<u32> code;
    u32 num_targets;       ///< colour outputs, at locations 0 to num_targets - 1
    bool implicit_samples; ///< had samples without a level of detail; they now read level 0
};

constexpr u32 D1ComputeGroupSize = 8;

/// Rewrites a pixel shader that depends on nothing but its position as a compute shader which
/// writes target N as the storage image at `first_target_binding` + N of set 0. Its other bindings
/// and push constants stay the same. None when the shader uses anything a compute shader has not:
/// interpolated inputs, depth, derivatives, discard, writes to memory. None either for a plain
/// fill, which is cheaper drawn.
std::optional<D1ComputeShader> D1FragmentToCompute(std::span<const u32> code,
                                                   u32 first_target_binding);

} // namespace Shader::Backend::SPIRV
