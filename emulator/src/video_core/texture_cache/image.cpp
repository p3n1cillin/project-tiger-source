// SPDX-FileCopyrightText: Copyright 2024 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include <algorithm>
#include <cstdlib>
#include <memory>
#include <mutex>
#include <set>
#include <vector>
#include "common/alignment.h"
#include "common/assert.h"
#include "common/d1_switch.h"
#include "common/d1_trace.h"
#include "common/types.h"
#include "video_core/renderer_vulkan/liverpool_to_vk.h"
#include "video_core/renderer_vulkan/vk_instance.h"
#include "video_core/renderer_vulkan/vk_runtime.h"
#include "video_core/renderer_vulkan/vk_scheduler.h"
#include "video_core/texture_cache/blit_helper.h"
#include "video_core/texture_cache/image.h"

#include <vk_mem_alloc.h>

namespace VideoCore {

using namespace Vulkan;

Common::IncrementalIdProvider<u64> Image::global_image_uid{};

static vk::ImageUsageFlags ImageUsageFlags(const Vulkan::Instance& instance,
                                           const ImageInfo& info) {
    vk::ImageUsageFlags usage = vk::ImageUsageFlagBits::eTransferSrc |
                                vk::ImageUsageFlagBits::eTransferDst |
                                vk::ImageUsageFlagBits::eSampled;
    if (!info.props.is_block) {
        if (info.props.is_depth) {
            usage |= vk::ImageUsageFlagBits::eDepthStencilAttachment;
        } else {
            usage |= vk::ImageUsageFlagBits::eColorAttachment;
            if (instance.IsAttachmentFeedbackLoopLayoutSupported()) {
                usage |= vk::ImageUsageFlagBits::eAttachmentFeedbackLoopEXT;
            }
            // Always create images with storage flag to avoid needing re-creation in case of e.g
            // compute clears This sacrifices a bit of performance but is less work. ExtendedUsage
            // flag is also used. The exception here is for multisample images when storage is not
            // supported, where even with ExtendedUsage we may get only one supported sample back.
            if (info.num_samples == 1 || instance.IsMultisampleStorageImageSupported())
                usage |= vk::ImageUsageFlagBits::eStorage;
        }
    } else {
        // Similarly to above, we specify storage usage. This is typically not supported by
        // compressed formats, but may be used for uncompressed views. In order to satisfy this,
        // we will also specify the extended usage bit.
        usage |= vk::ImageUsageFlagBits::eStorage;
    }

    return usage;
}

static vk::ImageType ConvertImageType(AmdGpu::ImageType type) noexcept {
    switch (type) {
    case AmdGpu::ImageType::Color1D:
    case AmdGpu::ImageType::Color1DArray:
    case AmdGpu::ImageType::Color2D:
    case AmdGpu::ImageType::Color2DMsaa:
    case AmdGpu::ImageType::Color2DArray:
    case AmdGpu::ImageType::Cube:
        return vk::ImageType::e2D;
    case AmdGpu::ImageType::Color3D:
        return vk::ImageType::e3D;
    default:
        UNREACHABLE();
    }
}

static vk::FormatFeatureFlags2 FormatFeatureFlags(const vk::ImageUsageFlags usage_flags) {
    vk::FormatFeatureFlags2 feature_flags{};
    if (usage_flags & vk::ImageUsageFlagBits::eTransferSrc) {
        feature_flags |= vk::FormatFeatureFlagBits2::eTransferSrc;
    }
    if (usage_flags & vk::ImageUsageFlagBits::eTransferDst) {
        feature_flags |= vk::FormatFeatureFlagBits2::eTransferDst;
    }
    if (usage_flags & vk::ImageUsageFlagBits::eSampled) {
        feature_flags |= vk::FormatFeatureFlagBits2::eSampledImage;
    }
    if (usage_flags & vk::ImageUsageFlagBits::eColorAttachment) {
        feature_flags |= vk::FormatFeatureFlagBits2::eColorAttachment;
    }
    if (usage_flags & vk::ImageUsageFlagBits::eDepthStencilAttachment) {
        feature_flags |= vk::FormatFeatureFlagBits2::eDepthStencilAttachment;
    }
    // Note: StorageImage is intentionally ignored for now since it is always set, and can mess up
    // compatibility checks.
    return feature_flags;
}

// D1_IMAGE_POOL: on by default on Apple Silicon only (d1_switch.h). Destiny draws its small targets
// (the colour-grading slices, the bloom and shadow masks) one after another in the same memory, so
// each took the place of the one before and was created again every frame: about five images, each
// a call into the driver for its memory. A small image nothing uses any more is kept, and given to
// the next one made just like it. (Its contents are undefined then, as those of a new one are.)
namespace {
struct Spare {
    VmaAllocator allocator;
    VmaAllocation allocation;
    vk::Image image;
    vk::ImageCreateInfo image_ci;
    vk::DeviceSize size_bytes;
};
constexpr size_t MaxSpares = 24;
constexpr vk::DeviceSize MaxSpareSize = 2_MB;
std::mutex spares_mutex;
std::vector<Spare> spares; ///< oldest first
bool spares_closed = !Common::D1Switch("D1_IMAGE_POOL");
} // namespace

void UniqueImage::D1ClosePool() {
    std::scoped_lock lock{spares_mutex};
    for (const Spare& spare : spares) {
        vmaDestroyImage(spare.allocator, spare.image, spare.allocation);
    }
    spares.clear();
    spares_closed = true;
}

UniqueImage::~UniqueImage() {
    if (!image) {
        return;
    }
    if (size_bytes <= MaxSpareSize && image_ci.pNext == nullptr) {
        std::scoped_lock lock{spares_mutex};
        if (!spares_closed) {
            if (spares.size() == MaxSpares) {
                const Spare& oldest = spares.front();
                vmaDestroyImage(oldest.allocator, oldest.image, oldest.allocation);
                spares.erase(spares.begin());
            }
            spares.push_back({allocator, allocation, image, image_ci, size_bytes});
            return;
        }
    }
    vmaDestroyImage(allocator, image, allocation);
}

void UniqueImage::Destroy() {
    if (image) {
        vmaDestroyImage(allocator, image, allocation);
        image = vk::Image{};
        allocation = {};
    }
}

void UniqueImage::Create(const vk::ImageCreateInfo& image_ci) {
    this->image_ci = image_ci;
    ASSERT(!image);
    if (image_ci.pNext == nullptr) {
        std::scoped_lock lock{spares_mutex};
        const auto it = std::ranges::find_if(spares, [&](const Spare& spare) {
            return spare.allocator == allocator && spare.image_ci == image_ci;
        });
        if (it != spares.end()) {
            image = it->image;
            allocation = it->allocation;
            size_bytes = it->size_bytes;
            spares.erase(it);
            return;
        }
    }
    D1Trace::Scope d1_trace{"image_create"};
    VmaAllocationCreateInfo alloc_ci = {
        .flags = VMA_ALLOCATION_CREATE_WITHIN_BUDGET_BIT,
        .usage = VMA_MEMORY_USAGE_AUTO_PREFER_DEVICE,
        .requiredFlags = 0,
        .preferredFlags = 0,
        .pool = VK_NULL_HANDLE,
        .pUserData = nullptr,
    };

    const VkImageCreateInfo image_ci_unsafe = static_cast<VkImageCreateInfo>(image_ci);
    VkImage unsafe_image{};
    VmaAllocationInfo alloc_info{};
    VkResult result = vmaCreateImage(allocator, &image_ci_unsafe, &alloc_ci, &unsafe_image,
                                     &allocation, &alloc_info);
    if (result == VK_ERROR_OUT_OF_DEVICE_MEMORY) {
        alloc_ci.flags &= ~VMA_ALLOCATION_CREATE_WITHIN_BUDGET_BIT;
        LOG_WARNING(Render_Vulkan, "Allocating image of size {} bytes over budget.",
                    alloc_info.size);
        result = vmaCreateImage(allocator, &image_ci_unsafe, &alloc_ci, &unsafe_image, &allocation,
                                &alloc_info);
    }
    ASSERT_MSG(result == VK_SUCCESS, "Failed allocating image with error {}",
               vk::to_string(vk::Result{result}));
    image = vk::Image{unsafe_image};
    size_bytes = alloc_info.size;
}

// D1_COMPRESS=1 (or the settings panel) turns this on. Off by default: the one mission played with
// it ended in a GPU error (device lost) of unknown cause, with no clear gain in speed. Metal only
// compresses a texture (losslessly, which spares memory traffic) when it was created without the
// right to view it in another format, and KosmicKrisp turns it off for attachment feedback loops.
// Every image asked for both. Images of a render target's size now start without them; the few that
// turn out to need either are given ordinary storage at that moment (Runtime::D1Decompress), and
// later images like them start with it.
D1Compression d1_compression;

struct D1ImageKind {
    VAddr address; // (one buffer's needs say nothing of the others of its size)
    vk::Format format;
    u32 width, height;
    auto operator<=>(const D1ImageKind&) const = default;
};
static std::mutex d1_plain_kinds_mutex;
static std::set<D1ImageKind> d1_plain_kinds;

void D1NotePlainKind(const ImageInfo& info) {
    std::scoped_lock lk{d1_plain_kinds_mutex};
    d1_plain_kinds.insert(
        {info.guest_address, info.pixel_format, info.size.width, info.size.height});
}

static bool D1CanCompress(const Vulkan::Instance& instance, const ImageInfo& info) {
    static const bool enabled = [] {
        const char* v = std::getenv("D1_COMPRESS");
        return v ? v[0] != '0' : d1_compression.enabled.load();
    }();
    if (!enabled || instance.GetDriverID() != vk::DriverId::eMesaKosmickrisp ||
        info.props.is_block || info.props.is_volume || info.num_samples != 1 ||
        info.resources.levels != 1 || info.size.width < 256 || info.size.height < 128) {
        return false;
    }
    std::scoped_lock lk{d1_plain_kinds_mutex};
    return !d1_plain_kinds.contains(
        {info.guest_address, info.pixel_format, info.size.width, info.size.height});
}

Image::Image(const Vulkan::Instance& instance, Vulkan::Runtime& runtime_,
             Common::SlotVector<ImageView>& slot_image_views_, const ImageInfo& info_)
    : runtime{&runtime_}, slot_image_views{&slot_image_views_}, info{info_} {
    if (info.pixel_format == vk::Format::eUndefined) {
        return;
    }

    image_uid = global_image_uid.Next();
    vk::ImageCreateFlags flags{vk::ImageCreateFlagBits::eMutableFormat |
                               vk::ImageCreateFlagBits::eExtendedUsage};
    if (info.props.is_volume) {
        flags |= vk::ImageCreateFlagBits::e2DArrayCompatible;
        if (instance.Is2dViewOf3dSupported()) {
            flags |= vk::ImageCreateFlagBits::e2DViewCompatibleEXT;
        }
    }
    if (info.props.is_block && instance.IsBlockTexelViewSupported()) {
        flags |= vk::ImageCreateFlagBits::eBlockTexelViewCompatible;
    }

    usage_flags = ImageUsageFlags(instance, info);
    d1_compressed = D1CanCompress(instance, info);
    if (d1_compressed) {
        ++d1_compression.compressed;
        flags &= ~vk::ImageCreateFlagBits::eMutableFormat;
        usage_flags &= ~vk::ImageUsageFlagBits::eAttachmentFeedbackLoopEXT;
    }
    format_features = FormatFeatureFlags(usage_flags);
    if (info.props.is_depth) {
        aspect_mask = vk::ImageAspectFlagBits::eDepth;
        if (info.props.has_stencil) {
            aspect_mask |= vk::ImageAspectFlagBits::eStencil;
        }
    }

    constexpr auto tiling = vk::ImageTiling::eOptimal;
    auto supported_format = instance.GetSupportedFormat(info.pixel_format, format_features);
    vk::PhysicalDeviceImageFormatInfo2 format_info{
        .format = supported_format,
        .type = ConvertImageType(info.type),
        .tiling = tiling,
        .usage = usage_flags,
        .flags = flags,
    };
    auto image_format_properties =
        instance.GetPhysicalDevice().getImageFormatProperties2(format_info);
    if (image_format_properties.result == vk::Result::eErrorFormatNotSupported) {
        // D1: some drivers (AMD) reject storage usage on block-compressed formats even with
        // ExtendedUsage. Retry with progressively fewer features and use the first that works.
        struct Attempt {
            vk::ImageUsageFlags drop_usage;
            vk::ImageCreateFlags drop_flags;
            const char* dropped;
        };
        constexpr Attempt attempts[] = {
            {vk::ImageUsageFlagBits::eStorage, {}, "storage usage"},
            {vk::ImageUsageFlagBits::eStorage, vk::ImageCreateFlagBits::eExtendedUsage,
             "storage usage and extended usage"},
            {vk::ImageUsageFlagBits::eStorage,
             vk::ImageCreateFlagBits::eExtendedUsage |
                 vk::ImageCreateFlagBits::eBlockTexelViewCompatible,
             "storage usage, extended usage and block texel view"},
        };
        for (const auto& attempt : attempts) {
            const auto try_usage = usage_flags & ~attempt.drop_usage;
            const auto try_flags = flags & ~attempt.drop_flags;
            const auto try_features = FormatFeatureFlags(try_usage);
            const auto try_format = instance.GetSupportedFormat(info.pixel_format, try_features);
            const vk::PhysicalDeviceImageFormatInfo2 try_info{
                .format = try_format,
                .type = format_info.type,
                .tiling = tiling,
                .usage = try_usage,
                .flags = try_flags,
            };
            const auto try_properties =
                instance.GetPhysicalDevice().getImageFormatProperties2(try_info);
            if (try_properties.result != vk::Result::eSuccess) {
                continue;
            }
            static std::mutex fallback_mutex;
            static std::set<std::pair<vk::Format, vk::ImageType>> fallback_logged;
            {
                std::scoped_lock lock{fallback_mutex};
                if (fallback_logged.emplace(try_format, try_info.type).second) {
                    LOG_INFO(
                        Render_Vulkan, "D1 image: {} {} not supported with {}; created without it",
                        vk::to_string(try_format), vk::to_string(try_info.type), attempt.dropped);
                }
            }
            usage_flags = try_usage;
            flags = try_flags;
            format_features = try_features;
            supported_format = try_format;
            format_info = try_info;
            image_format_properties = try_properties;
            break;
        }
    }
    if (image_format_properties.result == vk::Result::eErrorFormatNotSupported) {
        LOG_ERROR(Render_Vulkan, "image format {} type {} is not supported (flags {}, usage {})",
                  vk::to_string(supported_format), vk::to_string(format_info.type),
                  vk::to_string(format_info.flags), vk::to_string(format_info.usage));
    }
    supported_samples = image_format_properties.result == vk::Result::eSuccess
                            ? image_format_properties.value.imageFormatProperties.sampleCounts
                            : vk::SampleCountFlagBits::e1;

    const vk::ImageCreateInfo image_ci = {
        .flags = flags,
        .imageType = ConvertImageType(info.type),
        .format = supported_format,
        .extent{
            .width = info.size.width,
            .height = info.size.height,
            .depth = info.size.depth,
        },
        .mipLevels = static_cast<u32>(info.resources.levels),
        .arrayLayers = static_cast<u32>(info.resources.layers),
        .samples = LiverpoolToVK::NumSamples(info.num_samples, supported_samples),
        .tiling = tiling,
        .usage = usage_flags,
        .initialLayout = vk::ImageLayout::eUndefined,
    };

    backing = &AddBacking(image_ci, info.num_samples);
}

Image::~Image() {
    if (d1_compressed) {
        --d1_compression.compressed;
    }
}

Image::BackingImage& Image::AddBacking(const vk::ImageCreateInfo& create_info, u32 num_samples) {
    const auto previous_size = memory_usage_counter ? Common::AlignUp(SizeBytes(), 1024) : 0;
    const bool is_extra_backing = !backing_images.empty();
    const size_t backing_index = backing ? backing - backing_images.data() : 0;
    auto& added_backing = backing_images.emplace_back();
    backing = &backing_images[backing_index];

    const auto& instance = runtime->GetInstance();
    added_backing.num_samples = num_samples;
    added_backing.image = UniqueImage{instance.GetDevice(), instance.GetAllocator()};
    added_backing.image.Create(create_info);
    Vulkan::SetObjectName(instance.GetDevice(), added_backing.image.image,
                          "Image {}x{}x{} {} {} {:#x}:{:#x} L:{} M:{} S:{}{}",
                          create_info.extent.width, create_info.extent.height,
                          create_info.extent.depth, AmdGpu::NameOf(info.tile_mode),
                          vk::to_string(info.pixel_format), info.guest_address, info.guest_size,
                          info.resources.layers, info.resources.levels, num_samples,
                          is_extra_backing ? " (backing)" : "");
    if (memory_usage_counter) {
        *memory_usage_counter += Common::AlignUp(SizeBytes(), 1024) - previous_size;
    }
    return added_backing;
}

ImageView& Image::FindView(const ImageViewInfo& view_info, bool ensure_guest_samples) {
    if (ensure_guest_samples && backing->num_samples > 1 != info.num_samples > 1) {
        runtime->SetBackingSamples(this, info.num_samples);
    }
    return FindView(view_info, *backing);
}

Image::BackingImage& Image::FindBacking(vk::Extent3D extent, u32 num_samples) {
    const auto it = std::ranges::find_if(backing_images, [&](const BackingImage& candidate) {
        return candidate.image.image_ci.extent == extent && candidate.num_samples == num_samples;
    });
    if (it != backing_images.end()) {
        return *it;
    }
    auto create_info = backing->image.image_ci;
    create_info.flags |= vk::ImageCreateFlagBits::eMutableFormat; // (D1_COMPRESS: main one only)
    create_info.extent = extent;
    create_info.samples = LiverpoolToVK::NumSamples(num_samples, supported_samples);
    return AddBacking(create_info, num_samples);
}

bool Image::D1Reinterprets(vk::Format view_format) const {
    if ((aspect_mask & vk::ImageAspectFlagBits::eDepth &&
         LiverpoolToVK::IsFormatDepthCompatible(view_format)) ||
        (aspect_mask & vk::ImageAspectFlagBits::eStencil &&
         LiverpoolToVK::IsFormatStencilCompatible(view_format))) {
        return false; // see ImageView
    }
    // Metal reads the other transfer function of the same format without a format view.
    const auto linear = [](vk::Format format) {
        switch (format) {
        case vk::Format::eR8G8B8A8Srgb:
            return vk::Format::eR8G8B8A8Unorm;
        case vk::Format::eB8G8R8A8Srgb:
            return vk::Format::eB8G8R8A8Unorm;
        default:
            return format;
        }
    };
    const auto format = runtime->GetInstance().GetSupportedFormat(view_format, format_features);
    return linear(format) != linear(backing_images[0].image.image_ci.format);
}

ImageView& Image::FindView(const ImageViewInfo& view_info, BackingImage& view_backing) {
    if (d1_compressed && &view_backing == &backing_images[0] && D1Reinterprets(view_info.format)) {
        runtime->D1Decompress(this, view_info.format);
    }
    const auto& view_infos = view_backing.image_view_infos;
    const auto it = std::ranges::find(view_infos, view_info);
    if (it != view_infos.end()) {
        const auto view_id = view_backing.image_view_ids[std::distance(view_infos.begin(), it)];
        return (*slot_image_views)[view_id];
    }
    const auto view_id = slot_image_views->Insert(runtime->GetInstance(), view_info, *this,
                                                  view_backing.image.image);
    view_backing.image_view_infos.emplace_back(view_info);
    view_backing.image_view_ids.emplace_back(view_id);
    return (*slot_image_views)[view_id];
}

void Image::GetBarriers(Barriers& barriers, BackingImage& image_backing, vk::ImageLayout dst_layout,
                        vk::AccessFlags2 dst_mask, vk::PipelineStageFlags2 dst_stage,
                        std::optional<SubresourceRange> subres_range) {
    // D1 FORK-LOCAL CHANGE: a 3D image has one array layer; a 2D view of one of its depth slices
    // (a render target writing slice z of a colour-grading volume) still transitions the whole
    // image. Without this the slice index is taken as a layer index and overruns the state table.
    if (info.props.is_volume && subres_range) {
        subres_range->base.layer = 0;
        subres_range->extent.layers = info.resources.layers;
    }
    auto& last_state = image_backing.state;
    auto& subresource_states = image_backing.subresource_states;

    const bool needs_partial_transition =
        subres_range &&
        (subres_range->base != SubresourceBase{} || subres_range->extent != info.resources);
    const bool partially_transited = !subresource_states.empty();

    if (needs_partial_transition || partially_transited) {
        if (!partially_transited) {
            subresource_states.resize(info.resources.levels * info.resources.layers);
            std::fill(subresource_states.begin(), subresource_states.end(), last_state);
        }

        // In case of partial transition, we need to change the specified subresources only.
        // Otherwise all subresources need to be set to the same state so we can use a full
        // resource transition for the next time.
        const u32 start_mip = needs_partial_transition ? subres_range->base.level : u16{0};
        const u32 end_mip = needs_partial_transition
                                ? subres_range->base.level + subres_range->extent.levels
                                : info.resources.levels;
        const u32 start_layer = needs_partial_transition ? subres_range->base.layer : u16{0};
        const u32 end_layer = needs_partial_transition
                                  ? subres_range->base.layer + subres_range->extent.layers
                                  : info.resources.layers;
        for (u32 mip = start_mip; mip < end_mip; ++mip) {
            for (u32 layer = start_layer; layer < end_layer; ++layer) {
                // NOTE: these loops may produce a lot of small barriers.
                // If this becomes a problem, we can optimize it by merging adjacent barriers.
                const auto subres_idx = mip * info.resources.layers + layer;
                ASSERT(subres_idx < subresource_states.size());
                auto& state = subresource_states[subres_idx];

                constexpr auto write_flags = vk::AccessFlagBits2::eTransferWrite |
                                             vk::AccessFlagBits2::eShaderWrite |
                                             vk::AccessFlagBits2::eMemoryWrite;
                const bool is_write = static_cast<bool>(state.access_mask & write_flags);
                if (state.layout != dst_layout || state.access_mask != dst_mask || is_write) {
                    barriers.emplace_back(vk::ImageMemoryBarrier2{
                        .srcStageMask = state.pl_stage,
                        .srcAccessMask = state.access_mask,
                        .dstStageMask = dst_stage,
                        .dstAccessMask = dst_mask,
                        .oldLayout = state.layout,
                        .newLayout = dst_layout,
                        .srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
                        .dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
                        .image = image_backing.image.image,
                        .subresourceRange{
                            .aspectMask = aspect_mask,
                            .baseMipLevel = mip,
                            .levelCount = 1,
                            .baseArrayLayer = layer,
                            .layerCount = 1,
                        },
                    });
                    state.layout = dst_layout;
                    state.access_mask = dst_mask;
                    state.pl_stage = dst_stage;
                }
            }
        }

        if (!needs_partial_transition) {
            subresource_states.clear();
        }
    } else { // Full resource transition
        constexpr auto write_flags = vk::AccessFlagBits2::eTransferWrite |
                                     vk::AccessFlagBits2::eShaderWrite |
                                     vk::AccessFlagBits2::eMemoryWrite;
        const bool is_write = static_cast<bool>(last_state.access_mask & write_flags);
        if (last_state.layout == dst_layout && last_state.access_mask == dst_mask && !is_write) {
            return;
        }
        barriers.emplace_back(vk::ImageMemoryBarrier2{
            .srcStageMask = last_state.pl_stage,
            .srcAccessMask = last_state.access_mask,
            .dstStageMask = dst_stage,
            .dstAccessMask = dst_mask,
            .oldLayout = last_state.layout,
            .newLayout = dst_layout,
            .srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
            .dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
            .image = image_backing.image.image,
            .subresourceRange{
                .aspectMask = aspect_mask,
                .baseMipLevel = 0,
                .levelCount = VK_REMAINING_MIP_LEVELS,
                .baseArrayLayer = 0,
                .layerCount = VK_REMAINING_ARRAY_LAYERS,
            },
        });
    }

    last_state.layout = dst_layout;
    last_state.access_mask = dst_mask;
    last_state.pl_stage = dst_stage;
}

} // namespace VideoCore
