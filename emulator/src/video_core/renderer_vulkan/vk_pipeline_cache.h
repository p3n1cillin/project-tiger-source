// SPDX-FileCopyrightText: Copyright 2024 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <variant>
#include <tsl/robin_map.h>
#include "shader_recompiler/profile.h"
#include "shader_recompiler/recompiler.h"
#include "shader_recompiler/specialization.h"
#include "video_core/amdgpu/cb_db_extent.h"
#include "video_core/renderer_vulkan/vk_compute_pipeline.h"
#include "video_core/renderer_vulkan/vk_graphics_pipeline.h"
#include "video_core/renderer_vulkan/vk_resource_pool.h"
#include "vulkan/vulkan.hpp"

template <>
struct std::hash<vk::ShaderModule> {
    std::size_t operator()(const vk::ShaderModule& module) const noexcept {
        return std::hash<size_t>{}(reinterpret_cast<size_t>((VkShaderModule)module));
    }
};

namespace AmdGpu {
union Regs;
class Liverpool;
} // namespace AmdGpu

namespace Serialization {
struct Archive;
}

namespace Shader {
struct Info;
}

namespace Vulkan {

class Instance;
class Scheduler;
class ShaderCache;

struct Program {
    struct Module {
        vk::ShaderModule module;
        Shader::StageSpecialization spec;
    };
    static constexpr size_t MaxPermutations = 8;
    using ModuleList = boost::container::small_vector<Module, MaxPermutations>;

    Shader::Info info;
    ModuleList modules{};
    size_t last_perm{}; ///< the permutation the last draw used, tried first

    Program() = default;
    Program(Shader::HwStage stage, Shader::SwStage l_stage, Shader::ShaderParams params)
        : info{stage, l_stage, params} {}

    void AddPermut(vk::ShaderModule module, Shader::StageSpecialization&& spec) {
        modules.emplace_back(module, std::move(spec));
    }

    void InsertPermut(vk::ShaderModule module, Shader::StageSpecialization&& spec,
                      size_t perm_idx) {
        modules.resize(std::max(modules.size(), perm_idx + 1)); // <-- beware of realloc
        modules[perm_idx] = {module, std::move(spec)};
    }
};

struct DrawIndirectParams {
    u16 vertex_sgpr_offset;
    u32 instance_sgpr_offset;
    bool is_indirect;
    bool is_auto; ///< a direct draw without an index buffer
};

/// How a rectangle or quad list is drawn without tessellation. Drivers that emulate tessellation
/// with compute (Metal) split the render pass for every such draw.
enum class DirectPrimitive : u8 {
    None,
    Rect, ///< six vertices a rectangle, the vertex shader computes the 4th corner
    Quad, ///< a triangle list through a fixed index pattern
};

/// D1_KEEP_TARGET: the targets of a draw into one or two colour buffers.
struct D1KeptTarget {
    AmdGpu::ColorBuffer first;
    AmdGpu::ColorBuffer second;
    bool has_second;
    AmdGpu::CbDbExtent first_extent;
    AmdGpu::CbDbExtent second_extent;
    u64 depth_address;
};

class PipelineCache {
public:
    explicit PipelineCache(const Instance& instance, Scheduler& scheduler,
                           AmdGpu::Liverpool* liverpool, u32 sparse_page_shift);
    ~PipelineCache();

    void WarmUp();
    void Sync();

    bool LoadComputePipeline(Serialization::Archive& ar);
    bool LoadGraphicsPipeline(Serialization::Archive& ar);
    bool LoadPipelineStage(Serialization::Archive& ar, size_t stage);

    const GraphicsPipeline* GetGraphicsPipeline(const DrawIndirectParams params = {});

    /// D1_PIPELINE_AHEAD: the GPU command decoder looks pipelines up on its own registers (the
    /// execution thread's are behind); null restores the execution thread's.
    /// D1_DRAW_REPEAT: remembers what the programs of the draw just drawn were chosen by.
    void D1RememberStages(const GraphicsPipeline& pipeline);
    /// D1_DRAW_REPEAT: reads the next draw's user data for the same programs. False if it may need
    /// another version of one (the draw must then go the whole way).
    bool D1RepeatStages(const GraphicsPipeline& pipeline);

    /// D1_KEEP_TARGET: the target the draw last looked up leaves bound at index 1 without writing
    /// it, or null.
    const D1KeptTarget* KeptTarget() const noexcept {
        return d1_keep ? &d1_last_targets : nullptr;
    }
    /// D1_KEEP_DEPTH: the draw writes no colour at all, both of KeptTarget()'s stay bound.
    bool KeptAll() const noexcept {
        return d1_keep && d1_keep_all;
    }

    void D1SetRegs(const AmdGpu::Regs* regs) {
        d1_regs = regs;
    }

    /// How the last looked up graphics pipeline expects its primitives.
    DirectPrimitive GetDirectPrimitive() const {
        return direct_primitive;
    }

    const ComputePipeline* GetComputePipeline();

    using Result = std::tuple<const Shader::Info*, vk::ShaderModule, u64>;
    Result GetProgram(Shader::HwStage hw_stage, Shader::SwStage sw_stage,
                      const Shader::ShaderParams& params, Shader::Backend::Bindings& binding);

    std::optional<vk::ShaderModule> ReplaceShader(vk::ShaderModule module,
                                                  std::span<const u32> spv_code);

    static std::string GetShaderName(Shader::HwStage stage, u64 hash,
                                     std::optional<size_t> perm = {});

    auto& GetProfile() const {
        return profile;
    }

private:
    bool RefreshGraphicsKey();
    void D1FindKeepCandidate(bool skip_cb_binding);
    void D1KeepTarget(bool skip_cb_binding);
    bool D1CanKeepAll() const;
    bool D1Samples(const AmdGpu::ColorBuffer& target) const;
    bool RefreshGraphicsStages();
    bool RefreshComputeKey();

    void DumpShader(std::span<const u32> code, u64 hash, Shader::HwStage stage, size_t perm_idx,
                    std::string_view ext);
    std::optional<std::vector<u32>> GetShaderPatch(u64 hash, Shader::HwStage stage, size_t perm_idx,
                                                   std::string_view ext);
    vk::ShaderModule CompileModule(Shader::Info& info, Shader::RuntimeInfo& runtime_info,
                                   const std::span<const u32>& code, size_t perm_idx,
                                   Shader::Backend::Bindings& binding);
    const Shader::RuntimeInfo& BuildRuntimeInfo(Shader::HwStage stage, Shader::SwStage l_stage);

    [[nodiscard]] bool IsPipelineCacheDirty() const {
        return num_new_pipelines > 0;
    }

private:
    const Instance& instance;
    Scheduler& scheduler;
    AmdGpu::Liverpool* liverpool;
    const AmdGpu::Regs* d1_regs{}; ///< D1_PIPELINE_AHEAD
    /// D1_DRAW_REPEAT: the descriptors a program of the last draw was chosen by.
    struct D1RepeatStage {
        boost::container::static_vector<AmdGpu::Buffer, 96> buffers; ///< no addresses or sizes
        /// The vertex program's are whole, the fragment program's are without address and size.
        boost::container::static_vector<AmdGpu::Image, 32> images;
        boost::container::static_vector<AmdGpu::Sampler, 32> samplers;
    };
    static void D1CollectStage(const Shader::Info& info, const GraphicsPipeline& pipeline,
                               D1RepeatStage& out);
    std::array<D1RepeatStage, MaxShaderStages> d1_repeat_stages;
    D1RepeatStage d1_repeat_next;
    std::array<u32, 64> d1_repeat_fetch{};
    bool d1_local_read{};           ///< D1_LOCAL_READ
    bool d1_keep_target{};          ///< D1_KEEP_TARGET
    D1KeptTarget d1_last_targets{}; ///< D1_KEEP_TARGET: the last colour targets
    bool d1_last_targets_valid{};
    bool d1_keep_candidate{}; ///< D1_KEEP_TARGET: this draw has the same colour and depth
    bool d1_keep{};           ///< D1_KEEP_TARGET: this draw leaves the second target bound
    bool d1_keep_depth{};     ///< D1_KEEP_DEPTH
    bool d1_keep_all{};       ///< D1_KEEP_DEPTH: this draw only writes depth or stencil
    const AmdGpu::Regs& D1Regs() const;
    DescriptorHeap desc_heap;
    vk::UniquePipelineCache pipeline_cache;
    vk::UniquePipelineLayout pipeline_layout;
    Shader::Profile profile{};
    Shader::Pools pools;
    DrawIndirectParams draw_indirect_params{};
    DirectPrimitive direct_primitive{};
    tsl::robin_map<size_t, std::unique_ptr<Program>> program_cache;
    tsl::robin_map<ComputePipelineKey, std::unique_ptr<ComputePipeline>> compute_pipelines;
    tsl::robin_map<GraphicsPipelineKey, std::unique_ptr<GraphicsPipeline>> graphics_pipelines;
    std::array<Shader::RuntimeInfo, MaxShaderStages> runtime_infos{};
    std::array<const Shader::Info*, MaxShaderStages> infos{};
    std::array<vk::ShaderModule, MaxShaderStages> modules{};
    Shader::Gcn::FetchShaderData* fetch_shader{};
    GraphicsPipelineKey graphics_key{};
    // D1 (D1_DRAW_FAST): the last graphics key and its pipeline, checked before the hash map.
    GraphicsPipelineKey d1_last_key{};
    const GraphicsPipeline* d1_last_pipeline{};
    ComputePipelineKey compute_key{};
    u32 num_new_pipelines{}; // new pipelines added to the cache since the game start

    // Only if Config::collectShadersForDebug()
    tsl::robin_map<vk::ShaderModule,
                   std::vector<std::variant<GraphicsPipelineKey, ComputePipelineKey>>>
        module_related_pipelines;
};

} // namespace Vulkan
