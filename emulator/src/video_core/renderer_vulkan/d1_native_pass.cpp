// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include <algorithm>
#include <cstdlib>
#include <mutex>
#include <unordered_map>

#include "common/d1_switch.h"
#include "common/logging/log.h"
#include "video_core/host_shaders/d1_native_check_comp.h"
#include "video_core/renderer_vulkan/d1_async_pipelines.h"
#include "video_core/renderer_vulkan/d1_native_pass.h"
#include "video_core/renderer_vulkan/vk_instance.h"
#include "video_core/renderer_vulkan/vk_platform.h"
#include "video_core/renderer_vulkan/vk_scheduler.h"
#include "video_core/renderer_vulkan/vk_shader_util.h"

namespace Vulkan {

namespace {

using Shader::Backend::SPIRV::D1ComputeShader;

/// Above the bindings of any draw that is replaced.
constexpr u32 FirstTargetBinding = 28;
constexpr u32 GroupSize = Shader::Backend::SPIRV::D1ComputeGroupSize;

struct CheckPush {
    u32 width;
    u32 height;
    float absolute;
    float relative;
};

struct Kept {
    std::mutex mutex;
    std::unordered_map<VkShaderModule, D1ComputeShader> shaders; ///< (their addresses stay)
};

Kept& GetKept() {
    static Kept kept;
    return kept;
}

constexpr u32 NumGroups(u32 size) {
    return (size + GroupSize - 1) / GroupSize;
}

} // namespace

bool D1NativePass::Enabled() {
    static const bool enabled = Common::D1Switch("D1_NATIVE_PASSES");
    return enabled;
}

void D1NativePass::Keep(vk::ShaderModule module, std::span<const u32> code) {
    if (!Enabled() || !module) {
        return;
    }
    auto shader = Shader::Backend::SPIRV::D1FragmentToCompute(code, FirstTargetBinding);
    if (!shader || shader->num_targets > MaxTargets) {
        return;
    }
    auto& kept = GetKept();
    std::scoped_lock lock{kept.mutex};
    kept.shaders.try_emplace(module, std::move(*shader));
}

const D1ComputeShader* D1NativePass::Find(vk::ShaderModule module) {
    auto& kept = GetKept();
    std::scoped_lock lock{kept.mutex};
    const auto it = kept.shaders.find(module);
    return it != kept.shaders.end() ? &it->second : nullptr;
}

std::optional<std::array<float, 2>> D1NativePass::Tolerance(vk::Format format) {
    constexpr float Step = 1.01f; // of rounding
    switch (format) {
    case vk::Format::eR8Unorm:
    case vk::Format::eR8G8Unorm:
    case vk::Format::eR8G8B8A8Unorm:
        return {{Step / 255.f, 0.f}};
    case vk::Format::eR16Unorm:
    case vk::Format::eR16G16Unorm:
    case vk::Format::eR16G16B16A16Unorm:
        return {{Step / 65535.f, 0.f}};
    case vk::Format::eA2B10G10R10UnormPack32:
        return {{Step / 1023.f, 0.f}};
    case vk::Format::eR16Sfloat:
    case vk::Format::eR16G16Sfloat:
    case vk::Format::eR16G16B16A16Sfloat:
        return {{Step / 16777216.f, Step / 1024.f}};
    case vk::Format::eB10G11R11UfloatPack32:
        return {{Step / 524288.f, Step / 32.f}};
    case vk::Format::eR32Sfloat:
    case vk::Format::eR32G32Sfloat:
    case vk::Format::eR32G32B32A32Sfloat:
        return {{0.f, 4.f / 8388608.f}};
    default:
        return std::nullopt;
    }
}

D1NativePass::D1NativePass(const Instance& instance_)
    : instance{instance_}, results{instance, 0, NumResults * sizeof(Result),
                                   VideoCore::MemoryType::HostCached, "D1 native pass results"} {
    if (instance.MaxPushDescriptors() < FirstTargetBinding + MaxTargets ||
        results.mapped_data.empty()) {
        LOG_WARNING(Lib_VideoOut, "D1 native passes: not supported by this driver");
        return;
    }
    const vk::Device device = instance.GetDevice();
    const auto binding = [](u32 index, vk::DescriptorType type) {
        return vk::DescriptorSetLayoutBinding{
            .binding = index,
            .descriptorType = type,
            .descriptorCount = 1,
            .stageFlags = vk::ShaderStageFlagBits::eCompute,
        };
    };
    const std::array bindings{
        binding(0, vk::DescriptorType::eSampledImage),
        binding(1, vk::DescriptorType::eSampledImage),
        binding(2, vk::DescriptorType::eStorageBuffer),
    };
    check_desc_layout =
        Check<"create D1 native check set layout">(device.createDescriptorSetLayoutUnique({
            .flags = vk::DescriptorSetLayoutCreateFlagBits::ePushDescriptor,
            .bindingCount = u32(bindings.size()),
            .pBindings = bindings.data(),
        }));
    const vk::PushConstantRange push_range{
        .stageFlags = vk::ShaderStageFlagBits::eCompute,
        .offset = 0,
        .size = sizeof(CheckPush),
    };
    check_layout = Check<"create D1 native check layout">(device.createPipelineLayoutUnique({
        .setLayoutCount = 1,
        .pSetLayouts = &check_desc_layout.get(),
        .pushConstantRangeCount = 1,
        .pPushConstantRanges = &push_range,
    }));
    const auto module = CompileSPV(D1_NATIVE_CHECK_COMP, device);
    check_pipeline = Check<"create D1 native check pipeline">(
        device.createComputePipelineUnique({}, vk::ComputePipelineCreateInfo{
                                                   .stage{
                                                       .stage = vk::ShaderStageFlagBits::eCompute,
                                                       .module = module,
                                                       .pName = "main",
                                                   },
                                                   .layout = *check_layout,
                                               }));
    device.destroyShaderModule(module);
    supported = true;
    LOG_INFO(Lib_VideoOut, "D1 native passes: on, {} shaders known", GetKept().shaders.size());
}

D1NativePass::~D1NativePass() {
    D1AsyncPipelines::Drain(); // their programs are this object's
}

void D1NativePass::Build(Program& program, const D1ComputeShader& code,
                         std::span<const vk::WriteDescriptorSet> writes) {
    std::vector<vk::DescriptorSetLayoutBinding> bindings;
    const auto add = [&](u32 index, vk::DescriptorType type, u32 count) {
        bindings.push_back({
            .binding = index,
            .descriptorType = type,
            .descriptorCount = count,
            .stageFlags = vk::ShaderStageFlagBits::eCompute,
        });
    };
    for (const auto& write : writes) {
        if (write.dstArrayElement != 0 ||
            write.dstBinding + write.descriptorCount > FirstTargetBinding) {
            return;
        }
        add(write.dstBinding, write.descriptorType, write.descriptorCount);
    }
    for (u32 i = 0; i < program.num_targets; ++i) {
        add(FirstTargetBinding + i, vk::DescriptorType::eStorageImage, 1);
    }
    const vk::Device device = instance.GetDevice();
    program.desc_layout =
        Check<"create D1 native pass set layout">(device.createDescriptorSetLayoutUnique({
            .flags = vk::DescriptorSetLayoutCreateFlagBits::ePushDescriptor,
            .bindingCount = u32(bindings.size()),
            .pBindings = bindings.data(),
        }));
    const vk::PushConstantRange push_range{
        .stageFlags = vk::ShaderStageFlagBits::eCompute,
        .offset = 0,
        .size = sizeof(Shader::PushData),
    };
    program.layout = Check<"create D1 native pass layout">(device.createPipelineLayoutUnique({
        .setLayoutCount = 1,
        .pSetLayouts = &program.desc_layout.get(),
        .pushConstantRangeCount = 1,
        .pPushConstantRanges = &push_range,
    }));
    // The driver takes a few milliseconds, which the game's frame need not wait for.
    D1AsyncPipelines::Submit([&program, &code, device] {
        const auto module = CompileSPV(code.code, device);
        auto [result, pipeline] = device.createComputePipelineUnique(
            {}, vk::ComputePipelineCreateInfo{
                    .stage{
                        .stage = vk::ShaderStageFlagBits::eCompute,
                        .module = module,
                        .pName = "main",
                    },
                    .layout = *program.layout,
                });
        device.destroyShaderModule(module);
        if (result != vk::Result::eSuccess) {
            LOG_WARNING(Lib_VideoOut, "D1 native pass {:016x}: not built ({})", program.hash,
                        vk::to_string(result));
            return;
        }
        program.pipeline = std::move(pipeline);
        program.ready.store(true, std::memory_order_release);
    });
}

D1NativePass::Shape& D1NativePass::GetShape(const Key& key, u64 hash, const D1ComputeShader& code,
                                            std::span<const vk::Format> formats,
                                            std::span<const vk::WriteDescriptorSet> writes) {
    const auto [it, is_new] = shapes.try_emplace(key);
    auto& shape = it->second;
    if (is_new) {
        const auto [program, new_program] = programs.try_emplace(key.pipeline);
        if (new_program) {
            program->second.hash = hash;
            program->second.num_targets = code.num_targets;
            std::ranges::copy(formats, program->second.formats.begin());
            if (supported) {
                Build(program->second, code, writes);
            }
        }
        shape.key = &it->first;
        shape.program = &program->second;
    }
    return shape;
}

bool D1NativePass::CheckDue(Shape& shape) {
    const bool due = !shape.Trusted() || shape.draws % 64 == 0;
    ++shape.draws;
    return due && !result_used[next_result];
}

void D1NativePass::Record(const Scheduler& scheduler, const Shape& shape,
                          std::span<const vk::WriteDescriptorSet> writes,
                          const Shader::PushData& push_data,
                          std::span<const vk::ImageView> targets) const {
    const auto& program = *shape.program;
    std::array<vk::DescriptorImageInfo, MaxTargets> target_infos;
    std::vector<vk::WriteDescriptorSet> sets(writes.begin(), writes.end());
    for (u32 i = 0; i < program.num_targets; ++i) {
        target_infos[i] = {
            .imageView = targets[i],
            .imageLayout = vk::ImageLayout::eGeneral,
        };
        sets.push_back({
            .dstBinding = FirstTargetBinding + i,
            .descriptorCount = 1,
            .descriptorType = vk::DescriptorType::eStorageImage,
            .pImageInfo = &target_infos[i],
        });
    }
    const D1Cmd cmdbuf{scheduler};
    cmdbuf.bindPipeline(vk::PipelineBindPoint::eCompute, *program.pipeline);
    cmdbuf.pushConstants(*program.layout, vk::ShaderStageFlagBits::eCompute, 0, sizeof(push_data),
                         &push_data);
    cmdbuf.pushDescriptorSetKHR(vk::PipelineBindPoint::eCompute, *program.layout, 0, sets);
    cmdbuf.Run([x = NumGroups(shape.key->width),
                y = NumGroups(shape.key->height)](vk::CommandBuffer c) { c.dispatch(x, y, 1); });
}

D1NativePass::Spare& D1NativePass::GetSpare(const SpareKey& key) {
    const auto [it, is_new] = spares.try_emplace(key);
    auto& spare = it->second;
    if (is_new) {
        const vk::Device device = instance.GetDevice();
        const auto format = vk::Format(key[0]);
        spare.image = VideoCore::UniqueImage{device, instance.GetAllocator()};
        spare.image.Create(vk::ImageCreateInfo{
            .imageType = vk::ImageType::e2D,
            .format = format,
            .extent = {key[1], key[2], 1},
            .mipLevels = 1,
            .arrayLayers = 1,
            .samples = vk::SampleCountFlagBits::e1,
            .usage = vk::ImageUsageFlagBits::eSampled | vk::ImageUsageFlagBits::eStorage,
            .initialLayout = vk::ImageLayout::eUndefined,
        });
        spare.view = Check<"create D1 native check view">(device.createImageViewUnique({
            .image = spare.image,
            .viewType = vk::ImageViewType::e2D,
            .format = format,
            .subresourceRange{vk::ImageAspectFlagBits::eColor, 0, 1, 0, 1},
        }));
    }
    return spare;
}

void D1NativePass::RecordCheck(Scheduler& scheduler, Shape& shape,
                               std::span<const vk::WriteDescriptorSet> writes,
                               const Shader::PushData& push_data,
                               std::span<const vk::ImageView> drawn) {
    const u32 slot = next_result;
    next_result = (next_result + 1) % NumResults;
    result_used[slot] = true;
    ResultAt(slot) = {};
    results.Flush(slot * sizeof(Result), sizeof(Result));

    const auto& key = *shape.key;
    const auto& program = *shape.program;
    const D1Cmd cmdbuf{scheduler};
    std::array<vk::ImageView, MaxTargets> views{};
    std::array<vk::ImageMemoryBarrier2, MaxTargets> before{}, after{};
    for (u32 i = 0; i < program.num_targets; ++i) {
        const auto& spare = GetSpare({u32(program.formats[i]), key.width, key.height, i});
        views[i] = *spare.view;
        before[i] = {
            .srcStageMask = vk::PipelineStageFlagBits2::eComputeShader,
            .srcAccessMask = vk::AccessFlagBits2::eShaderRead,
            .dstStageMask = vk::PipelineStageFlagBits2::eComputeShader,
            .dstAccessMask = vk::AccessFlagBits2::eShaderWrite,
            .oldLayout = vk::ImageLayout::eUndefined,
            .newLayout = vk::ImageLayout::eGeneral,
            .srcQueueFamilyIndex = vk::QueueFamilyIgnored,
            .dstQueueFamilyIndex = vk::QueueFamilyIgnored,
            .image = spare.image,
            .subresourceRange{vk::ImageAspectFlagBits::eColor, 0, 1, 0, 1},
        };
        after[i] = before[i];
        after[i].srcAccessMask = vk::AccessFlagBits2::eShaderWrite;
        after[i].dstAccessMask = vk::AccessFlagBits2::eShaderRead;
        after[i].oldLayout = vk::ImageLayout::eGeneral;
        after[i].newLayout = vk::ImageLayout::eShaderReadOnlyOptimal;
    }
    cmdbuf.pipelineBarrier2(vk::DependencyInfo{
        .imageMemoryBarrierCount = program.num_targets,
        .pImageMemoryBarriers = before.data(),
    });
    Record(scheduler, shape, writes, push_data, views);
    cmdbuf.pipelineBarrier2(vk::DependencyInfo{
        .imageMemoryBarrierCount = program.num_targets,
        .pImageMemoryBarriers = after.data(),
    });

    cmdbuf.bindPipeline(vk::PipelineBindPoint::eCompute, *check_pipeline);
    const vk::DescriptorBufferInfo result_info{
        .buffer = results.Handle(),
        .offset = slot * sizeof(Result),
        .range = sizeof(Result),
    };
    for (u32 i = 0; i < program.num_targets; ++i) {
        const std::array image_infos{
            vk::DescriptorImageInfo{
                .imageView = drawn[i],
                .imageLayout = vk::ImageLayout::eShaderReadOnlyOptimal,
            },
            vk::DescriptorImageInfo{
                .imageView = views[i],
                .imageLayout = vk::ImageLayout::eShaderReadOnlyOptimal,
            },
        };
        const std::array sets{
            vk::WriteDescriptorSet{
                .dstBinding = 0,
                .descriptorCount = 1,
                .descriptorType = vk::DescriptorType::eSampledImage,
                .pImageInfo = &image_infos[0],
            },
            vk::WriteDescriptorSet{
                .dstBinding = 1,
                .descriptorCount = 1,
                .descriptorType = vk::DescriptorType::eSampledImage,
                .pImageInfo = &image_infos[1],
            },
            vk::WriteDescriptorSet{
                .dstBinding = 2,
                .descriptorCount = 1,
                .descriptorType = vk::DescriptorType::eStorageBuffer,
                .pBufferInfo = &result_info,
            },
        };
        const auto tolerance = *Tolerance(program.formats[i]);
        const CheckPush push{key.width, key.height, tolerance[0], tolerance[1]};
        cmdbuf.pushConstants(*check_layout, vk::ShaderStageFlagBits::eCompute, 0, sizeof(push),
                             &push);
        cmdbuf.pushDescriptorSetKHR(vk::PipelineBindPoint::eCompute, *check_layout, 0, sets);
        cmdbuf.Run([x = NumGroups(key.width), y = NumGroups(key.height)](vk::CommandBuffer c) {
            c.dispatch(x, y, 1);
        });
    }
    const vk::MemoryBarrier2 to_host{
        .srcStageMask = vk::PipelineStageFlagBits2::eComputeShader,
        .srcAccessMask = vk::AccessFlagBits2::eShaderWrite,
        .dstStageMask = vk::PipelineStageFlagBits2::eHost,
        .dstAccessMask = vk::AccessFlagBits2::eHostRead,
    };
    cmdbuf.pipelineBarrier2(vk::DependencyInfo{
        .memoryBarrierCount = 1,
        .pMemoryBarriers = &to_host,
    });
    // (the scheduler may outlive this)
    scheduler.DeferOperation([weak = weak_from_this(), &shape, slot] {
        if (const auto self = weak.lock()) {
            self->Finish(shape, slot);
        }
    });
}

void D1NativePass::Finish(Shape& shape, u32 slot) {
    results.Invalidate(slot * sizeof(Result), sizeof(Result));
    const Result result = ResultAt(slot);
    result_used[slot] = false;
    const auto& key = *shape.key;
    auto& program = *shape.program;
    const u32 expected = key.width * key.height * program.num_targets;
    if (result.compared == expected && result.different == 0) {
        if (++shape.passed == Shape::NumToTrust) {
            LOG_INFO(Lib_VideoOut, "D1 native pass {:016x} {}x{} {}: same as drawn, in use",
                     program.hash, key.width, key.height, vk::to_string(program.formats[0]));
        }
        return;
    }
    if (!program.off.exchange(true)) {
        LOG_WARNING(Lib_VideoOut,
                    "D1 native pass {:016x} {}x{} {}: {} of {} texels differ from the game's draw; "
                    "it stays drawn",
                    program.hash, key.width, key.height, vk::to_string(program.formats[0]),
                    result.different, result.compared);
    }
}

D1NativePass::Result& D1NativePass::ResultAt(u32 slot) {
    return *reinterpret_cast<Result*>(results.mapped_data.data() + slot * sizeof(Result));
}

} // namespace Vulkan
