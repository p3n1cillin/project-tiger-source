// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <array>
#include <atomic>
#include <map>
#include <memory>
#include <optional>
#include <span>
#include <vector>

#include "common/types.h"
#include "shader_recompiler/backend/spirv/d1_fragment_to_compute.h"
#include "shader_recompiler/resource.h"
#include "video_core/buffer_cache/buffer.h"
#include "video_core/renderer_vulkan/vk_common.h"
#include "video_core/texture_cache/image.h"

namespace Vulkan {

class GraphicsPipeline;
class Instance;
class Scheduler;

/// D1_NATIVE_PASSES (on unless 0). Destiny draws many full-screen triangles whose pixels depend on
/// nothing but their position: it shrinks its shadow depth bounds to one texel, fills 32 slices of
/// a colour table, blurs, scales. On a tile-based GPU a render pass costs the same however small
/// it is, and most of these have one of their own. The same shader as a compute dispatch
/// (D1FragmentToCompute) has none.
///
/// A kind of draw (Key) is first drawn as usual and compared on the GPU; compute takes over after
/// enough equal results, and one draw in 64 is still compared. One difference turns it off.
class D1NativePass : public std::enable_shared_from_this<D1NativePass> {
public:
    static constexpr u32 MaxTargets = 4;

    struct Key {
        const GraphicsPipeline* pipeline;
        u32 width;
        u32 height;
        std::array<u32, 4> viewport; ///< the floats' bits
        auto operator<=>(const Key&) const = default;
    };

    /// The compute form of one graphics pipeline.
    struct Program {
        vk::UniqueDescriptorSetLayout desc_layout;
        vk::UniquePipelineLayout layout;
        vk::UniquePipeline pipeline;
        std::array<vk::Format, MaxTargets> formats{};
        u32 num_targets{};
        u64 hash{};
        std::atomic<bool> ready{};
        std::atomic<bool> off{};
    };

    class Shape {
    public:
        bool Ready() const {
            return program->ready.load(std::memory_order_acquire) && !program->off;
        }
        bool Trusted() const {
            return passed >= NumToTrust;
        }
        u32 NumTargets() const {
            return program->num_targets;
        }

    private:
        friend class D1NativePass;
        static constexpr u32 NumToTrust = 16;
        const Key* key{};
        Program* program{};
        u32 draws{};
        std::atomic<u32> passed{};
    };

    explicit D1NativePass(const Instance& instance);
    ~D1NativePass();

    static bool Enabled();
    /// Remembers a pixel shader's compute form, if it has one.
    static void Keep(vk::ShaderModule module, std::span<const u32> code);
    static const Shader::Backend::SPIRV::D1ComputeShader* Find(vk::ShaderModule module);

    /// The absolute and relative size of a format's steps; none for formats not handled.
    static std::optional<std::array<float, 2>> Tolerance(vk::Format format);

    /// `writes`: the draw's descriptors.
    Shape& GetShape(const Key& key, u64 hash, const Shader::Backend::SPIRV::D1ComputeShader& code,
                    std::span<const vk::Format> formats,
                    std::span<const vk::WriteDescriptorSet> writes);
    /// Counts the draw; true when it should be drawn and compared.
    bool CheckDue(Shape& shape);

    /// Outside a render pass, barriers done.
    void Record(const Scheduler& scheduler, const Shape& shape,
                std::span<const vk::WriteDescriptorSet> writes, const Shader::PushData& push_data,
                std::span<const vk::ImageView> targets) const;
    void RecordCheck(Scheduler& scheduler, Shape& shape,
                     std::span<const vk::WriteDescriptorSet> writes,
                     const Shader::PushData& push_data, std::span<const vk::ImageView> drawn);

private:
    static constexpr u32 NumResults = 256;
    struct Result {
        u32 compared;
        u32 different;
        std::array<u32, 62> pad; ///< to the largest descriptor alignment
    };
    static_assert(sizeof(Result) == 256);
    struct Spare { ///< where a compared compute pass writes
        VideoCore::UniqueImage image;
        vk::UniqueImageView view;
    };
    using SpareKey = std::array<u32, 4>; ///< format, width, height, target

    void Build(Program& program, const Shader::Backend::SPIRV::D1ComputeShader& code,
               std::span<const vk::WriteDescriptorSet> writes);
    Spare& GetSpare(const SpareKey& key);
    void Finish(Shape& shape, u32 slot);
    Result& ResultAt(u32 slot);

    const Instance& instance;
    vk::UniqueDescriptorSetLayout check_desc_layout;
    vk::UniquePipelineLayout check_layout;
    vk::UniquePipeline check_pipeline;
    VideoCore::Buffer results;
    std::array<std::atomic<bool>, NumResults> result_used{};
    u32 next_result{};
    std::map<const GraphicsPipeline*, Program> programs; ///< (their addresses stay)
    std::map<Key, Shape> shapes;
    std::map<SpareKey, Spare> spares;
    bool supported{};
};

} // namespace Vulkan
