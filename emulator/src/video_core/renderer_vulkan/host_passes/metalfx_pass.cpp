//  SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
//  SPDX-License-Identifier: GPL-2.0-or-later

#include "video_core/renderer_vulkan/host_passes/metalfx_pass.h"

#include <cstdlib>
#include <string_view>
#ifdef __APPLE__
#include <dlfcn.h>
#include <mach-o/dyld.h>
#endif
#include "common/assert.h"
#include "common/logging/log.h"
#include "video_core/renderer_vulkan/vk_platform.h"

namespace Vulkan::HostPasses {

namespace {

/// The Vulkan loader opened the driver privately, so its symbols are not in the global table.
void* FindInDriver([[maybe_unused]] const char* symbol) {
#ifdef __APPLE__
    for (u32 i = 0; i < _dyld_image_count(); ++i) {
        const char* path = _dyld_get_image_name(i);
        if (path && std::string_view{path}.ends_with("libvulkan_kosmickrisp.dylib")) {
            if (void* library = dlopen(path, RTLD_LAZY | RTLD_NOLOAD)) {
                return dlsym(library, symbol);
            }
        }
    }
#endif
    return nullptr;
}

} // namespace

void MetalFxPass::Create(vk::Device device_, VmaAllocator allocator, u32 num_images) {
    device = device_;
    const char* v = std::getenv("D1_METALFX");
    if (v && std::string_view{v} == "0") {
        return;
    }
    upscale = reinterpret_cast<PFN_Upscale>(FindInDriver("kk_metalfx_upscale"));
    if (!upscale) {
        return;
    }
    LOG_INFO(Lib_VideoOut, "MetalFX: available");
    images.resize(num_images);
    for (auto& img : images) {
        img.image = VideoCore::UniqueImage(device, allocator);
    }
}

vk::ImageView MetalFxPass::Render(vk::CommandBuffer cmdbuf, vk::Image input, vk::Format format,
                                  vk::Extent2D input_size, vk::Extent2D output_size) {
    if (!upscale ||
        (input_size.width >= output_size.width && input_size.height >= output_size.height) ||
        (format != vk::Format::eB8G8R8A8Srgb && format != vk::Format::eR8G8B8A8Srgb)) {
        return {};
    }

    auto& img = images[current];
    current = (current + 1) % images.size();
    constexpr vk::ImageSubresourceRange range{
        .aspectMask = vk::ImageAspectFlagBits::eColor,
        .levelCount = 1,
        .layerCount = 1,
    };
    if (img.size != output_size || img.format != format) {
        img.view.reset();
        img.image.Destroy();
        img.image.Create(vk::ImageCreateInfo{
            .imageType = vk::ImageType::e2D,
            .format = format,
            .extent = {output_size.width, output_size.height, 1},
            .mipLevels = 1,
            .arrayLayers = 1,
            .samples = vk::SampleCountFlagBits::e1,
            .usage = vk::ImageUsageFlagBits::eSampled | vk::ImageUsageFlagBits::eTransferDst,
            .initialLayout = vk::ImageLayout::eUndefined,
        });
        SetObjectName(device, static_cast<vk::Image>(img.image), "MetalFX Output Image");
        img.view = Check<"create metalfx output view">(device.createImageViewUnique({
            .image = img.image,
            .viewType = vk::ImageViewType::e2D,
            .format = format,
            .subresourceRange = range,
        }));
        img.size = output_size;
        img.format = format;
        LOG_INFO(Lib_VideoOut, "MetalFX: {}x{} to {}x{}", input_size.width, input_size.height,
                 output_size.width, output_size.height);
    }

    if (!upscale(cmdbuf, input, static_cast<vk::Image>(img.image))) {
        LOG_ERROR(Lib_VideoOut, "MetalFX: the driver refused, turned off");
        upscale = nullptr;
        return {};
    }

    const vk::ImageMemoryBarrier2 barrier{
        .srcStageMask = vk::PipelineStageFlagBits2::eAllCommands,
        .srcAccessMask = vk::AccessFlagBits2::eMemoryWrite,
        .dstStageMask = vk::PipelineStageFlagBits2::eFragmentShader,
        .dstAccessMask = vk::AccessFlagBits2::eShaderRead,
        // The driver has one layout for every use; this only names the one the view is read in.
        .oldLayout = vk::ImageLayout::eShaderReadOnlyOptimal,
        .newLayout = vk::ImageLayout::eShaderReadOnlyOptimal,
        .image = img.image,
        .subresourceRange = range,
    };
    cmdbuf.pipelineBarrier2({
        .imageMemoryBarrierCount = 1,
        .pImageMemoryBarriers = &barrier,
    });
    return *img.view;
}

} // namespace Vulkan::HostPasses
