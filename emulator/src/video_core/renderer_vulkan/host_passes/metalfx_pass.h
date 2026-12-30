//  SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
//  SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include "common/types.h"
#include "video_core/renderer_vulkan/vk_common.h"
#include "video_core/texture_cache/image.h"

namespace Vulkan::HostPasses {

/// Apple's MetalFX spatial upscaler. Vulkan has no extension for it: our build of the KosmicKrisp
/// driver exports a function that records it into a command buffer. Not available with another
/// driver. D1_METALFX=0 turns it off.
class MetalFxPass {
public:
    void Create(vk::Device device, VmaAllocator allocator, u32 num_images);

    /// True when the driver has it and nothing has failed.
    [[nodiscard]] bool IsAvailable() const {
        return upscale != nullptr;
    }

    /// Scales `input`, whose previous writes are visible to compute and transfer reads, to
    /// `output_size`. Returns a view of the result ready to be sampled by a fragment shader, or
    /// null with nothing recorded when it does not apply.
    vk::ImageView Render(vk::CommandBuffer cmdbuf, vk::Image input, vk::Format format,
                         vk::Extent2D input_size, vk::Extent2D output_size);

private:
    using PFN_Upscale = bool (*)(VkCommandBuffer, VkImage, VkImage);

    struct Img {
        VideoCore::UniqueImage image;
        vk::UniqueImageView view;
        vk::Extent2D size{};
        vk::Format format{};
    };

    vk::Device device{};
    PFN_Upscale upscale{};
    std::vector<Img> images;
    u32 current{};
};

} // namespace Vulkan::HostPasses
