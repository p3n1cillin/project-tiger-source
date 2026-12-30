// SPDX-FileCopyrightText: Copyright 2024-2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include <algorithm>
#include <chrono>
#include <cstdlib>
#include <limits>
#include <optional>
#include <xxhash.h>

#include "common/assert.h"
#include "common/d1_lot3_stats.h"
#include "common/d1_play_stats.h"
#include "common/d1_switch.h"
#include "common/d1_trace.h"
#include "common/debug.h"
#include "common/div_ceil.h"
#include "common/hash.h"
#include "core/emulator_settings.h"
#include "core/memory/kernel.h"
#include "video_core/amdgpu/liverpool.h"
#include "video_core/buffer_cache/buffer_cache.h"
#include "video_core/page_manager.h"
#include "video_core/renderer_vulkan/d1_device_fault.h"
#include "video_core/renderer_vulkan/liverpool_to_vk.h"
#include "video_core/renderer_vulkan/vk_instance.h"
#include "video_core/renderer_vulkan/vk_runtime.h"
#include "video_core/renderer_vulkan/vk_scheduler.h"
#include "video_core/texture_cache/host_compatibility.h"
#include "video_core/texture_cache/texture_cache.h"
#include "video_core/texture_cache/tile_manager.h"

#include <unordered_set>
#include <vulkan/vulkan_format_traits.hpp>

namespace VideoCore {

// D1 diagnostics: D1_TRACE_IMAGE=<hex address> traces lookups, creation, expansion and freeing
// of images at that address.
static VAddr D1TraceAddr() {
    static const VAddr a = [] {
        const char* v = std::getenv("D1_TRACE_IMAGE");
        return v ? static_cast<VAddr>(std::strtoull(v, nullptr, 16)) : VAddr{0};
    }();
    return a;
}
static bool D1Traced(VAddr addr) {
    static u32 n = 0;
    return D1TraceAddr() && addr == D1TraceAddr() && g_d1_dump_live.load() && ++n < 3000;
}

// D1_LUT_ONCE=1: the colour-grading LUT's 2D array is created at the volume's full layer count, so
// the per-slice requests of a frame find it instead of growing it one layer at a time.
static bool D1LutOnce() {
    static const bool on = [] {
        const char* v = std::getenv("D1_LUT_ONCE");
        return v && v[0] == '1';
    }();
    return on;
}

// D1: counts LUT array expansions (and full-size creations with D1_LUT_ONCE) and logs them every
// 10 s, so a run with the knob off can be compared with one that has it on.
static void D1LutNote(bool expansion) {
    // Diagnostics only: with D1_LUT_ONCE or D1_DRAW_STATS (default builds stay silent).
    static const bool enabled = D1LutOnce() || [] {
        const char* v = std::getenv("D1_DRAW_STATS");
        return v != nullptr && *v == '1';
    }();
    if (!enabled) {
        return;
    }
    using Clock = std::chrono::steady_clock;
    static u32 expansions = 0;
    static u32 once_creates = 0;
    static Clock::time_point window = Clock::now();
    if (expansion) {
        ++expansions;
    } else {
        ++once_creates;
    }
    const auto now = Clock::now();
    if (now - window >= std::chrono::seconds(10)) {
        LOG_INFO(Render_Vulkan, "D1 LUT: {} expansions in 10 s ({} full-size creations)",
                 expansions, once_creates);
        expansions = 0;
        once_creates = 0;
        window = now;
    }
}

// D1 diagnostics: D1_TRACE_WIDTH=<n> logs (at error level, past the lab filter), once per guest
// address, every new image n texels wide
// (the render-size work: which images stay 2048 wide when the game renders wider).
static void D1TraceWidth(const ImageInfo& info) {
    static const u32 w = [] {
        const char* v = std::getenv("D1_TRACE_WIDTH");
        return v ? static_cast<u32>(std::strtoul(v, nullptr, 10)) : 0u;
    }();
    static std::unordered_set<VAddr> seen;
    if (w == 0 || info.size.width != w || !seen.insert(info.guest_address).second) {
        return;
    }
    LOG_ERROR(Render_Vulkan,
              "D1 width {}: {:#x} type {} {}x{}x{} pitch {} format {} tiling {} L{} M{}", w,
              info.guest_address, u32(info.type), info.size.width, info.size.height,
              info.size.depth, info.pitch, u32(info.pixel_format), u32(info.tile_mode),
              info.resources.layers, info.resources.levels);
}

static constexpr u32 MAX_IMAGES = std::numeric_limits<u16>::max();
static constexpr u32 MAX_IMAGE_VIEWS = std::numeric_limits<u16>::max();
static constexpr u32 MAX_SAMPLERS = std::numeric_limits<u16>::max();

static u64 HashBackingMemory(VAddr virtual_addr, u64 size) {
    static constexpr std::array<u8, Core::GUEST_PAGE_SIZE> zeros{};
    auto* state = XXH3_createState();
    const auto& backing_pages = Core::Memory::Instance()->GetAddressSpace().BackingPages();
    XXH3_64bits_reset(state);
    while (size) {
        const u64 page = virtual_addr >> Core::GUEST_PAGE_BITS;
        const u64 offset_in_page = virtual_addr & (Core::GUEST_PAGE_SIZE - 1);
        const u64 hash_size = std::min<u64>(Core::GUEST_PAGE_SIZE - offset_in_page, size);
        if (auto* entry = backing_pages.find(page); entry && *entry) {
            XXH3_64bits_update(state, *entry + offset_in_page, hash_size);
        } else {
            XXH3_64bits_update(state, zeros.data(), hash_size);
        }
        size -= hash_size;
        virtual_addr += hash_size;
    }
    const u64 hash = XXH3_64bits_digest(state);
    XXH3_freeState(state);
    return hash;
}

TextureCache::TextureCache(const Vulkan::Instance& instance_, Vulkan::Scheduler& scheduler_,
                           Vulkan::Runtime& runtime_, AmdGpu::Liverpool* liverpool_,
                           BufferCache& buffer_cache_, PageManager& page_manager_)
    : instance{instance_}, scheduler{scheduler_}, runtime{runtime_}, liverpool{liverpool_},
      buffer_cache{buffer_cache_}, page_manager{page_manager_}, slot_images{MAX_IMAGES},
      slot_image_views{MAX_IMAGE_VIEWS}, slot_samplers{MAX_SAMPLERS},
      blit_helper{instance, scheduler},
      tile_manager{instance, scheduler, runtime, buffer_cache.GetStreamBuffer()},
      readback_linear_images{EmulatorSettings.IsReadbackLinearImagesEnabled()} {

    u32 max_samplers = instance.GetMaxSamplerAllocationCount();
    trigger_gc_samplers = max_samplers * 3 / 4;
    pressure_gc_samplers = max_samplers * 7 / 8;
    critical_gc_samplers = max_samplers * 15 / 16;

    // Set up garbage collection parameters.
    if (!instance.CanReportMemoryUsage()) {
        trigger_gc_memory = 0;
        pressure_gc_memory = DEFAULT_PRESSURE_GC_MEMORY;
        critical_gc_memory = DEFAULT_CRITICAL_GC_MEMORY;
        return;
    }

    const s64 device_local_memory = static_cast<s64>(instance.GetTotalMemoryBudget());
    const s64 min_spacing_expected = device_local_memory - 1_GB;
    const s64 min_spacing_critical = device_local_memory - 512_MB;
    const s64 mem_threshold = std::min<s64>(device_local_memory, TARGET_GC_THRESHOLD);
    const s64 min_vacancy_expected = (6 * mem_threshold) / 10;
    const s64 min_vacancy_critical = (2 * mem_threshold) / 10;
    const s64 min_pressure_floor =
        std::clamp<s64>(device_local_memory / 4, 256_MB, DEFAULT_PRESSURE_GC_MEMORY);
    const s64 min_critical_floor =
        std::clamp<s64>(device_local_memory / 2, 512_MB, DEFAULT_CRITICAL_GC_MEMORY);
    pressure_gc_memory = static_cast<u64>(
        std::max<s64>(std::min(device_local_memory - min_vacancy_expected, min_spacing_expected),
                      min_pressure_floor));
    critical_gc_memory = static_cast<u64>(
        std::max<s64>(std::min(device_local_memory - min_vacancy_critical, min_spacing_critical),
                      min_critical_floor));
    trigger_gc_memory = static_cast<u64>((device_local_memory - mem_threshold) / 2);
}

TextureCache::~TextureCache() {
    UniqueImage::D1ClosePool(); // before the allocator goes
}

void TextureCache::ProcessDownloadImages() {
    std::unique_lock lk{download_images_mutex};
    if (download_images.empty()) {
        return;
    }
    for (const ImageId image_id : download_images) {
        DownloadImageMemory(image_id);
    }
    download_images.clear();
    scheduler.Finish();
    scheduler.PopPendingOperations();
}

void TextureCache::DownloadImageMemory(ImageId image_id, DownloadMemoryFlags flags) {
    Image& image = slot_images[image_id];
    if (False(image.flags & ImageFlagBits::GpuModified)) {
        return;
    }
    const auto image_addr = image.info.guest_address;
    const auto image_size = image.info.guest_size;
    const auto image_mips = image.info.resources.levels;
    const auto is_sync = True(flags & DownloadMemoryFlags::Sync);
    const auto is_priority = True(flags & DownloadMemoryFlags::Priority);
    const auto discard_buffer_cache = True(flags & DownloadMemoryFlags::DiscardBufferCache);
    const auto d1_save = True(flags & DownloadMemoryFlags::D1Save);
    ASSERT(!(is_sync && is_priority));

    u32 copy_size = 0;
    boost::container::small_vector<vk::BufferImageCopy, 8> buffer_copies;
    for (u32 mip = 0; mip < image_mips; ++mip) {
        const u32 width = std::max(image.info.size.width >> mip, 1u);
        const u32 height = std::max(image.info.size.height >> mip, 1u);
        const u32 depth =
            image.info.props.is_volume ? std::max(image.info.size.depth >> mip, 1u) : 1u;
        const auto [mip_size, mip_pitch, mip_height, mip_offset] = image.info.mips_layout[mip];
        const u32 extent_width = mip_pitch ? std::min<u32>(mip_pitch, width) : width;
        const u32 extent_height = mip_height ? std::min<u32>(mip_height, height) : height;
        buffer_copies.push_back(vk::BufferImageCopy{
            .bufferOffset = mip_offset,
            .bufferRowLength = mip_pitch,
            .bufferImageHeight = mip_height,
            .imageSubresource{
                .aspectMask = image.aspect_mask & ~vk::ImageAspectFlagBits::eStencil,
                .mipLevel = mip,
                .baseArrayLayer = 0,
                .layerCount = image.info.resources.layers,
            },
            .imageOffset = {0, 0, 0},
            .imageExtent = {extent_width, extent_height, depth},
        });
        copy_size += mip_size;
    }
    if (buffer_copies.empty()) {
        return;
    }
    ASSERT(copy_size <= image.info.guest_size);
    const auto download =
        runtime.GetStagingPool().Request(copy_size, MemoryType::HostCached, 16, !is_sync);

    tile_manager.TileImage(image, buffer_copies, download.buffer, download.offset);

    const auto write_data = [this, image_id, image_addr, copy_size, download, discard_buffer_cache,
                             is_sync, d1_save, d1_writes = image.d1_gpu_writes] {
        download.Invalidate();
        Image& image = slot_images[image_id];
        // (a saved image drawn again or freed since: guest memory may already hold other data)
        if (!d1_save || (image.IsRegistered() && image.d1_gpu_writes == d1_writes &&
                         image.gpu_hash == 0 && image.head_hash == 0 && image.tail_hash == 0)) {
            std::scoped_lock lk{image.mutex};
            MarkDirtyIfEdgesModified(image);
            if (False(image.flags & ImageFlagBits::Dirty)) {
                image.d1_saved = d1_save ? d1_writes : image.d1_saved;
                Core::Memory::Instance()->TryWriteBacking(std::bit_cast<u8*>(image_addr),
                                                          download.mapped, copy_size);
                if (discard_buffer_cache) {
                    buffer_cache.UnmarkRegionAsGpuModified(image_addr, copy_size, true);
                }
            }
        }
        if (!is_sync) {
            runtime.GetStagingPool().FreeDeferred(download);
        }
    };

    if (is_priority) {
        scheduler.DeferPriorityOperation(std::move(write_data));
    } else if (is_sync) {
        scheduler.Finish();
        write_data();
    } else {
        scheduler.DeferOperation(std::move(write_data));
    }
}

bool TextureCache::D1Saved(const Image& image) const {
    // (gpu_hash: a buffer over the same memory was written by the GPU)
    return image.d1_saved == image.d1_gpu_writes && image.HasGpuValidData() && image.gpu_hash == 0;
}

// Writes what the GPU drew in an image back to guest memory once the GPU is done, without waiting.
// The image stays the reference meanwhile: a cleaning frees it only if nothing was drawn since.
bool TextureCache::D1SaveForCleaning(Image& image) {
    // (with an edge hash, writing the page it shares would look like a write of the game's)
    if (image.gpu_hash != 0 || image.head_hash != 0 || image.tail_hash != 0 ||
        !image.CanBeDownloaded() || image.d1_saving == image.d1_gpu_writes) {
        return false;
    }
    image.d1_saving = image.d1_gpu_writes;
    const auto image_id = slot_images.GetSlotId(image);
    buffer_cache.ReadEdgeImagePages(image);
    DownloadImageMemory(image_id, DownloadMemoryFlags::D1Save);
    return true;
}

void TextureCache::MarkAsMaybeDirty(ImageId image_id, Image& image) {
    if (image.cpu_hash == 0) {
        // Initialize hash
        const u8* addr = std::bit_cast<u8*>(image.info.guest_address);
        image.cpu_hash = XXH3_64bits(addr, image.info.guest_size);
    }
    image.flags |= ImageFlagBits::MaybeCpuDirty;
    UntrackImage(image_id);
}

void TextureCache::InvalidateMemory(VAddr addr, size_t size) {
    const auto pages_start = PageManager::GetPageAddr(addr);
    const auto pages_end = PageManager::GetNextPageAddr(addr + size - 1);

    SmallVector<ImageId, 8> image_ids;
    ForEachImageInRegion(pages_start, pages_end - pages_start,
                         [&](ImageId image_id, Image&) { image_ids.push_back(image_id); });

    for (const auto image_id : image_ids) {
        Image& image = slot_images[image_id];
        std::scoped_lock lk{image.mutex};

        const auto image_begin = image.info.guest_address;
        const auto image_end = image.info.guest_address + image.info.guest_size;
        if (image.Overlaps(addr, size)) {
            // Modified region overlaps image, so the image was definitely accessed by this fault.
            // Untrack the image, so that the range is unprotected and the guest can write freely.
            image.flags |= ImageFlagBits::CpuDirty;
            UntrackImage(image_id);
        } else if (pages_end < image_end) {
            // This page access may or may not modify the image.
            // We should not mark it as dirty now. If it really was modified
            // it will receive more invalidations on its other pages.
            // Remove tracking from this page only.
            UntrackImageHead(image_id);
        } else if (image_begin < pages_start) {
            // This page access does not modify the image but the page should be untracked.
            // We should not mark this image as dirty now. If it really was modified
            // it will receive more invalidations on its other pages.
            UntrackImageTail(image_id);
        } else {
            // Image begins and ends on this page so it can not receive any more invalidations.
            // We will check it's hash later to see if it really was modified.
            MarkAsMaybeDirty(image_id, image);
        }
    }
}

void TextureCache::InvalidateMemoryFromGPU(VAddr address, size_t max_size) {
    // Mark the image at the written address, then follow images stored right after it
    // (e.g. the chroma planes after a luma plane).
    const VAddr end = address + max_size;
    VAddr next = address;
    while (next < end) {
        VAddr next_end = 0;
        ForEachImageWithAddress(next, [&](ImageId image_id, Image& image) {
            if (image.info.guest_address != next) {
                return;
            }
            // Ensure image is reuploaded when accessed again.
            image.flags |= ImageFlagBits::GpuDirty;
            next_end = std::max<VAddr>(next_end, next + image.info.guest_size);
        });
        next = next_end > next ? next_end : end;
    }
}

void TextureCache::MarkAsMaybeGpuDirty(VAddr addr, size_t size) {
    ForEachImageInRegion(addr, size, [&](ImageId image_id, Image& image) {
        if (image.gpu_hash == 0) {
            // Read backing pages directly, without faulting through the guest readback path.
            image.gpu_hash = HashBackingMemory(image.info.guest_address, image.info.guest_size);
        }
    });
}

void TextureCache::UnmapMemory(VAddr cpu_addr, size_t size) {
    SmallVector<ImageId, 16> deleted_images;
    ForEachImageInRegion(cpu_addr, size, [&](ImageId id, Image&) { deleted_images.push_back(id); });
    for (const ImageId id : deleted_images) {
        // TODO: Download image data back to host.
        FreeImage(id);
    }
}

ImageId TextureCache::ResolveDepthOverlap(const ImageInfo& requested_info, BindingType binding,
                                          ImageId cache_image_id) {
    auto& cache_image = slot_images[cache_image_id];

    if (!cache_image.info.props.is_depth && !requested_info.props.is_depth) {
        return {};
    }

    const bool stencil_match =
        requested_info.props.has_stencil == cache_image.info.props.has_stencil;
    const bool bpp_match = requested_info.num_bits == cache_image.info.num_bits;

    // If an image in the cache has less slices we need to expand it
    bool recreate = !cache_image.info.resources.Contains(requested_info.resources);

    switch (binding) {
    case BindingType::Texture:
        // The guest requires a depth sampled texture, but cache can offer only Rxf. Need to
        // recreate the image.
        recreate |= requested_info.props.is_depth && !cache_image.info.props.is_depth;
        break;
    case BindingType::Storage:
        // If the guest is going to use previously created depth as storage, the image needs to be
        // recreated. (TODO: Probably a case with linear rgba8 aliasing is legit)
        recreate |= cache_image.info.props.is_depth;
        break;
    case BindingType::RenderTarget:
        // Render target can have only Rxf format. If the cache contains only Dx[S8] we need to
        // re-create the image.
        ASSERT(!requested_info.props.is_depth);
        recreate |= cache_image.info.props.is_depth;
        break;
    case BindingType::DepthTarget:
        // The guest has requested previously allocated texture to be bound as a depth target.
        // In this case we need to convert Rx float to a Dx[S8] as requested
        recreate |= !cache_image.info.props.is_depth;

        // The guest is trying to bind a depth target and cache has it. Need to be sure that aspects
        // and bpp match
        recreate |= cache_image.info.props.is_depth && !(stencil_match && bpp_match);
        break;
    default:
        break;
    }

    if (recreate) {
        auto new_info = requested_info;
        new_info.resources = std::max(requested_info.resources, cache_image.info.resources);
        new_info.UpdateSize();
        const auto new_image_id = slot_images.Insert(instance, runtime, slot_image_views, new_info);
        RegisterImage(new_image_id);

        // Inherit image usage
        auto& new_image = slot_images[new_image_id];
        new_image.usage = cache_image.usage;
        if (new_info.num_samples == 1 &&
            (new_info.resources.layers > cache_image.info.resources.layers ||
             new_info.resources.levels > cache_image.info.resources.levels)) {
            RefreshImage(new_image);
        }
        new_image.flags &= ~ImageFlagBits::Dirty;
        // When creating a depth buffer through overlap resolution don't clear it on first use.
        new_image.info.meta_info.htile_clear_mask = 0;
        runtime.CopyColorAndDepth(&cache_image, &new_image);

        // Free the cache image.
        FreeImage(cache_image_id);
        return new_image_id;
    }

    // Will be handled by view
    return cache_image_id;
}

std::tuple<ImageId, int, int> TextureCache::ResolveOverlap(const ImageInfo& image_info,
                                                           BindingType binding,
                                                           ImageId cache_image_id,
                                                           ImageId merged_image_id) {
    static constexpr u64 NUM_FRAMES_BEFORE_REMOVAL = 32;

    auto& cache_image = slot_images[cache_image_id];
    const bool safe_to_delete =
        scheduler.CurrentTick() - cache_image.tick_accessed_last > NUM_FRAMES_BEFORE_REMOVAL;

    // Equal address
    if (image_info.guest_address == cache_image.info.guest_address) {
        const u32 lhs_block_size = image_info.num_bits * image_info.num_samples;
        const u32 rhs_block_size = cache_image.info.num_bits * cache_image.info.num_samples;
        if (image_info.BlockDim() != cache_image.info.BlockDim() ||
            lhs_block_size != rhs_block_size) {
            // Very likely this kind of overlap is caused by allocation from a pool.
            if (safe_to_delete) {
                FreeImage(cache_image_id);
            }
            return {merged_image_id, -1, -1};
        }

        if (const auto depth_image_id = ResolveDepthOverlap(image_info, binding, cache_image_id)) {
            return {depth_image_id, -1, -1};
        }

        // Compressed view of uncompressed image with same block size.
        if (image_info.props.is_block && !cache_image.info.props.is_block) {
            return {ExpandImage(image_info, cache_image_id), -1, -1};
        }

        if (image_info.guest_size == cache_image.info.guest_size &&
            (image_info.type == AmdGpu::ImageType::Color3D ||
             cache_image.info.type == AmdGpu::ImageType::Color3D)) {
            return {ExpandImage(image_info, cache_image_id), -1, -1};
        }

        const bool guest_size_only =
            image_info.tile_mode == cache_image.info.tile_mode &&
            image_info.size == cache_image.info.size &&
            image_info.pitch == cache_image.info.pitch && image_info.resources.levels == 1 &&
            cache_image.info.resources.levels == 1 && image_info.resources.layers == 1 &&
            cache_image.info.resources.layers == 1;

        // Size and resources are less than or equal, use image view.
        if (image_info.pixel_format != cache_image.info.pixel_format ||
            image_info.guest_size <= cache_image.info.guest_size || guest_size_only) {
            auto result_id = merged_image_id ? merged_image_id : cache_image_id;
            const auto& result_image = slot_images[result_id];
            const bool is_compatible =
                IsVulkanFormatCompatible(result_image.info.pixel_format, image_info.pixel_format);
            return {is_compatible ? result_id : ImageId{}, -1, -1};
        }

        // Size and resources are greater, expand the image.
        if (image_info.type == cache_image.info.type &&
            !cache_image.info.resources.Contains(image_info.resources)) {
            return {ExpandImage(image_info, cache_image_id), -1, -1};
        }

        // Size is greater but resources are not, because the tiling mode is different.
        // Likely the address is reused for a image with a different tiling mode.
        if (image_info.tile_mode != cache_image.info.tile_mode) {
            if (safe_to_delete) {
                FreeImage(cache_image_id);
            }
            return {merged_image_id, -1, -1};
        }

        // D1-PRESERVATION FORK-LOCAL CHANGE: the same address reused for an image of a different
        // TYPE with a larger footprint (Destiny 56578 loading pvp_moonbase: same format, tile mode
        // and resources, 16x the size). Treat it like the tile-mode reuse above instead of
        // aborting.
        if (image_info.type != cache_image.info.type) {
            if (safe_to_delete) {
                FreeImage(cache_image_id);
            }
            return {merged_image_id, -1, -1};
        }

        // Enhanced debug logging for unreachable case
        // Calculate expected size based on format and dimensions
        u64 expected_size =
            (static_cast<u64>(image_info.size.width) * static_cast<u64>(image_info.size.height) *
             static_cast<u64>(image_info.size.depth) * static_cast<u64>(image_info.num_bits) / 8);
        LOG_ERROR(Render_Vulkan,
                  "Unresolvable image overlap with equal memory address:\n"
                  "=== OLD IMAGE (cached) ===\n"
                  "  Address:        {:#x}\n"
                  "  Size:           {:#x} bytes\n"
                  "  Format:         {}\n"
                  "  Type:           {}\n"
                  "  Width:          {}\n"
                  "  Height:         {}\n"
                  "  Depth:          {}\n"
                  "  Pitch:          {}\n"
                  "  Mip levels:     {}\n"
                  "  Array layers:   {}\n"
                  "  Samples:        {}\n"
                  "  Tile mode:      {:#x}\n"
                  "  Block size:     {} bits\n"
                  "  Is block-comp:  {}\n"
                  "  Guest size:     {:#x}\n"
                  "  Last accessed:  tick {}\n"
                  "  Safe to delete: {}\n"
                  "  isPow2:         {}\n"
                  "  Alt tile:       {}\n"
                  "\n"
                  "=== NEW IMAGE (requested) ===\n"
                  "  Address:        {:#x}\n"
                  "  Size:           {:#x} bytes\n"
                  "  Format:         {}\n"
                  "  Type:           {}\n"
                  "  Width:          {}\n"
                  "  Height:         {}\n"
                  "  Depth:          {}\n"
                  "  Pitch:          {}\n"
                  "  Mip levels:     {}\n"
                  "  Array layers:   {}\n"
                  "  Samples:        {}\n"
                  "  Tile mode:      {:#x}\n"
                  "  Block size:     {} bits\n"
                  "  Is block-comp:  {}\n"
                  "  Guest size:     {:#x}\n"
                  "  isPow2:         {}\n"
                  "  Alt tile:       {}\n"
                  "\n"
                  "=== COMPARISON ===\n"
                  "  Same format:           {}\n"
                  "  Same type:             {}\n"
                  "  Same tile mode:        {}\n"
                  "  Same block size:       {}\n"
                  "  Same BlockDim:         {}\n"
                  "  Same pitch:            {}\n"
                  "  Same pow2:             {}\n"
                  "  Same alt tile:         {}\n"
                  "  Old resources <= new:  {} (old: {}, new: {})\n"
                  "  Old size <= new size:  {}\n"
                  "  Expected size (calc):  {} bytes\n"
                  "  Size ratio (new/expected): {:.2f}x\n"
                  "  Size ratio (new/old):  {:.2f}x\n"
                  "  Old vs expected diff:  {} bytes ({:+.2f}%)\n"
                  "  New vs expected diff:  {} bytes ({:+.2f}%)\n"
                  "  Merged image ID:       {}\n"
                  "  Binding type:          {}\n"
                  "  Current tick:          {}\n"
                  "  Age (ticks since last access): {}",

                  // Old image details
                  cache_image.info.guest_address, cache_image.info.guest_size,
                  vk::to_string(cache_image.info.pixel_format),
                  static_cast<int>(cache_image.info.type), cache_image.info.size.width,
                  cache_image.info.size.height, cache_image.info.size.depth, cache_image.info.pitch,
                  cache_image.info.resources.levels, cache_image.info.resources.layers,
                  cache_image.info.num_samples, static_cast<u32>(cache_image.info.tile_mode),
                  cache_image.info.num_bits, +cache_image.info.props.is_block,
                  cache_image.info.guest_size, cache_image.tick_accessed_last, safe_to_delete,
                  bool(cache_image.info.props.is_pow2), cache_image.info.alt_tile,

                  // New image details
                  image_info.guest_address, image_info.guest_size,
                  vk::to_string(image_info.pixel_format), static_cast<int>(image_info.type),
                  image_info.size.width, image_info.size.height, image_info.size.depth,
                  image_info.pitch, image_info.resources.levels, image_info.resources.layers,
                  image_info.num_samples, static_cast<u32>(image_info.tile_mode),
                  image_info.num_bits, image_info.props.is_block, image_info.guest_size,
                  bool(image_info.props.is_pow2), image_info.alt_tile,

                  // Comparison
                  (image_info.pixel_format == cache_image.info.pixel_format),
                  (image_info.type == cache_image.info.type),
                  (image_info.tile_mode == cache_image.info.tile_mode),
                  (image_info.num_bits == cache_image.info.num_bits),
                  (image_info.BlockDim() == cache_image.info.BlockDim()),
                  (image_info.pitch == cache_image.info.pitch),
                  (image_info.props.is_pow2 == cache_image.info.props.is_pow2),
                  (image_info.alt_tile == cache_image.info.alt_tile),
                  (cache_image.info.resources <= image_info.resources),
                  cache_image.info.resources.levels, image_info.resources.levels,
                  (cache_image.info.guest_size <= image_info.guest_size), expected_size,

                  // Size ratios
                  static_cast<double>(image_info.guest_size) / expected_size,
                  static_cast<double>(image_info.guest_size) / cache_image.info.guest_size,

                  // Difference between actual and expected sizes with percentages
                  static_cast<s64>(cache_image.info.guest_size) - static_cast<s64>(expected_size),
                  (static_cast<double>(cache_image.info.guest_size) / expected_size - 1.0) * 100.0,

                  static_cast<s64>(image_info.guest_size) - static_cast<s64>(expected_size),
                  (static_cast<double>(image_info.guest_size) / expected_size - 1.0) * 100.0,

                  merged_image_id.index, static_cast<int>(binding), scheduler.CurrentTick(),
                  scheduler.CurrentTick() - cache_image.tick_accessed_last);

        UNREACHABLE_MSG("Encountered unresolvable image overlap with equal memory address.");
    }

    // Right overlap, the image requested is a possible subresource of the image from cache.
    if (image_info.guest_address > cache_image.info.guest_address) {
        if (auto mip = image_info.MipOf(cache_image.info); mip >= 0) {
            if (auto slice = image_info.SliceOf(cache_image.info, mip); slice >= 0) {
                return {cache_image_id, mip, slice};
            }
        }

        // Image isn't a subresource but a chance overlap.
        if (safe_to_delete) {
            FreeImage(cache_image_id);
        }

        return {{}, -1, -1};
    } else {
        // Left overlap, the image from cache is a possible subresource of the image requested
        if (auto mip = cache_image.info.MipOf(image_info); mip >= 0) {
            if (auto slice = cache_image.info.SliceOf(image_info, mip); slice >= 0) {
                // We have a larger image created and a separate one, representing a subres of it
                // bound as render target. In this case we need to rebind render target.
                if (cache_image.binding.is_target) {
                    if (merged_image_id) {
                        GetImage(merged_image_id).binding.is_target = 1u;
                    }

                    FreeImage(cache_image_id);
                    return {merged_image_id, -1, -1};
                }

                // If we don't have an allocated image, we create one here
                // Otherwise it's later created from guest memory and the GPU data is lost
                // And reads/writes go to different images.
                if (!merged_image_id) {
                    merged_image_id =
                        slot_images.Insert(instance, runtime, slot_image_views, image_info);
                    RegisterImage(merged_image_id);
                    RefreshImage(slot_images[merged_image_id]);
                    TrackImage(merged_image_id);
                }
                auto& merged_image = slot_images[merged_image_id];
                runtime.CopyMip(&cache_image, &merged_image, mip, slice);
                FreeImage(cache_image_id);
            }
        }
    }

    return {merged_image_id, -1, -1};
}

// D1_LUT_INPLACE=1 (with D1_LUT_FAST): the colour-grading LUT's grow chain (one array layer more
// per draw, every frame) made a new image and copied the old layers in at each step: a copy, its
// layout transitions and a render pass break each (~20,000 transitions a second in the Tower).
// The new image is now made with room for as many layers as it is wide (the LUT is 32x32x32), and
// the next steps grow it in place: same Vulkan image, larger info, re-registered, no copy. The
// chain's matching (one layer more than the predecessor, same footprint per layer) is unchanged.
static bool D1LutInPlace() {
    static const bool enabled = [] {
        const char* v = std::getenv("D1_LUT_INPLACE");
        return v && v[0] == '1';
    }();
    return enabled;
}

// D1_LUT_READY: on by default on Apple Silicon only (d1_switch.h). The layers the colour-grading
// array has yet to grow into are made ready to be drawn to at once, when it is created. Done one by
// one, each was a barrier between two of its 32 draws, which are independent: the GPU finished each
// before it started the next.
static bool D1LutReady() {
    static const bool enabled = Common::D1Switch("D1_LUT_READY");
    return enabled;
}

ImageId TextureCache::ExpandImage(const ImageInfo& info, ImageId image_id, bool d1_from_copy) {
    D1Trace::SlowScope d1_trace{"image_expand", true};
    if (d1_from_copy && D1LutInPlace()) {
        auto& src = slot_images[image_id];
        const auto& o = src.info;
        if (src.d1_layer_capacity >= info.resources.layers && o.type == info.type &&
            o.pixel_format == info.pixel_format && o.size == info.size &&
            o.resources.levels == info.resources.levels &&
            o.resources.layers < info.resources.layers && o.tile_mode == info.tile_mode) {
            const bool tracked = !src.IsUntracked();
            if (tracked) {
                UntrackImage(image_id);
            }
            UnregisterImage(image_id);
            const u32 old_layers = o.resources.layers;
            auto& states = src.backing->subresource_states;
            if (!states.empty()) {
                // per-subresource states are indexed mip * layers + layer: re-index; the new
                // layers start undefined (the draw that grew it writes them whole)
                std::vector<Image::State> grown(info.resources.levels * info.resources.layers);
                const Image::State fresh =
                    D1LutReady() && info.resources.levels == 1
                        ? Image::State{.pl_stage =
                                           vk::PipelineStageFlagBits2::eColorAttachmentOutput,
                                       .access_mask = vk::AccessFlagBits2::eColorAttachmentWrite |
                                                      vk::AccessFlagBits2::eColorAttachmentRead,
                                       .layout = vk::ImageLayout::eColorAttachmentOptimal}
                        : Image::State{};
                for (u32 mip = 0; mip < info.resources.levels; ++mip) {
                    for (u32 layer = 0; layer < info.resources.layers; ++layer) {
                        grown[mip * info.resources.layers + layer] =
                            layer < old_layers ? states[mip * old_layers + layer] : fresh;
                    }
                }
                states = std::move(grown);
            }
            const u32 capacity = src.d1_layer_capacity;
            src.info = info;
            src.d1_layer_capacity = capacity;
            RegisterImage(image_id);
            if (tracked) {
                TrackImage(image_id);
            }
            // (same image and Vulkan image, still registered: bindings stay valid)
            return image_id;
        }
    }
    u32 d1_capacity = 0;
    ImageInfo d1_alloc_info = info;
    if (d1_from_copy && D1LutInPlace() && info.type == AmdGpu::ImageType::Color2D &&
        info.size.width <= 64 && info.size.width > info.resources.layers) {
        d1_capacity = info.size.width;
        d1_alloc_info.resources.layers = d1_capacity;
    }
    const auto new_image_id =
        slot_images.Insert(instance, runtime, slot_image_views, d1_capacity ? d1_alloc_info : info);
    if (d1_capacity) {
        slot_images[new_image_id].info = info; // registered and matched by its real layers
        slot_images[new_image_id].d1_layer_capacity = d1_capacity;
    }
    RegisterImage(new_image_id);
    if (D1Traced(info.guest_address)) {
        const auto& o = slot_images[image_id].info;
        LOG_WARNING(Render_Vulkan, "D1 trace expand #{} type {} d{} L{} -> #{} type {} d{} L{}",
                    image_id.index, u32(o.type), o.size.depth, o.resources.layers,
                    new_image_id.index, u32(info.type), info.size.depth, info.resources.layers);
    }

    auto& src_image = slot_images[image_id];
    auto& new_image = slot_images[new_image_id];

    // Only carry over the old contents when they hold GPU-written data that guest memory lacks.
    // A CPU-dirty source is stale (e.g. a streamed texture rewritten in a reused pool slot);
    // copying it would overwrite the fresh upload with old data.
    const bool src_has_gpu_data = src_image.HasGpuValidData();

    if (d1_from_copy) {
        // D1_LUT_FAST: no upload of guest memory the copy and the next draw overwrite.
        new_image.flags &= ~ImageFlagBits::Dirty;
        new_image.flags |= src_image.flags & ImageFlagBits::GpuModified;
    } else {
        RefreshImage(new_image);
    }

    TrackImage(new_image_id);
    new_image.flags &= ~ImageFlagBits::Dirty;
    if (src_has_gpu_data || d1_from_copy) {
        runtime.CopyImage(&src_image, &new_image);
    }
    if (d1_capacity > info.resources.layers && info.resources.levels == 1 && D1LutReady()) {
        runtime.D1ReadyLayers(new_image.GetImage(), info.resources.layers,
                              d1_capacity - info.resources.layers);
    }
    FreeImage(image_id);

    return new_image_id;
}

ImageId TextureCache::FindImage(ImageDesc& desc, bool exact_fmt, bool* d1_perfect) {
    D1Trace::SlowScope d1_slow{"image_find"};
    if (d1_perfect) {
        *d1_perfect = false;
    }
    const auto& info = desc.info;

    ASSERT(info.guest_address != 0);
    // D1 diagnostics: D1_TRACE_IMAGE=<hex address> logs every lookup of that address.
    static const VAddr d1_trace = [] {
        const char* v = std::getenv("D1_TRACE_IMAGE");
        return v ? static_cast<VAddr>(std::strtoull(v, nullptr, 16)) : VAddr{0};
    }();
    static u32 d1_traced = 0;
    if (d1_trace && info.guest_address == d1_trace && g_d1_dump_live.load() && d1_traced < 3000) {
        ++d1_traced;
        LOG_WARNING(Render_Vulkan,
                    "D1 trace {:#x}: type {} {}x{}x{} L{} bind {} view base {} n {} size {:#x}",
                    info.guest_address, static_cast<u32>(info.type), info.size.width,
                    info.size.height, info.size.depth, info.resources.layers,
                    static_cast<u32>(desc.type), desc.view_info.range.base.layer,
                    desc.view_info.range.extent.layers, info.guest_size);
    }

    SmallVector<ImageId, 8> image_ids;
    ForEachImageInRegion(info.guest_address, info.guest_size,
                         [&](ImageId image_id, Image& image) { image_ids.push_back(image_id); });

    ImageId image_id{};

    ImageId subrect_source{};
    // D1 FORK-LOCAL CHANGE: a render target that grows a 2D array by one layer per draw (Destiny
    // builds its 32^3 colour-grading LUT this way: layers 0..z, view slice z) must extend the
    // array it grew last time. The LUT's memory is a pooled allocation that other targets reuse
    // within the frame (a 32x32 target with an 8-layer footprint, a 12x18 UI target), and their
    // images used to be merged into the chain instead: the 8-layer request "perfectly matched" the
    // other 32x32 image, two chains then grew side by side, and the LUT kept the wrong one, with
    // stale memory in its darkest slices (black, blue-tinted shadows). Extend the predecessor
    // (same format and size, one layer fewer, most recently used) and drop the other images at
    // this address.
    const auto& grow = desc.view_info.range;
    if (desc.type == BindingType::RenderTarget && info.type == AmdGpu::ImageType::Color2D &&
        info.resources.layers > 1 && grow.extent.layers == 1 &&
        grow.base.layer == info.resources.layers - 1) {
        ImageId pred{};
        for (const auto& cache_id : image_ids) {
            const auto& c = slot_images[cache_id];
            if (c.info.guest_address == info.guest_address && c.info.type == info.type &&
                c.info.pixel_format == info.pixel_format && c.info.size == info.size &&
                c.info.resources.levels == info.resources.levels &&
                c.info.resources.layers + 1 == info.resources.layers &&
                // its footprint is exactly the first L-1 layers (the other 32x32 target at
                // this address also has one layer, but an 8-layer footprint)
                u64(c.info.guest_size) * info.resources.layers ==
                    u64(info.guest_size) * c.info.resources.layers &&
                (!pred || c.tick_accessed_last > slot_images[pred].tick_accessed_last)) {
                pred = cache_id;
            }
        }
        if (pred) {
            for (const auto& cache_id : image_ids) {
                if (cache_id != pred &&
                    slot_images[cache_id].info.guest_address == info.guest_address) {
                    FreeImage(cache_id);
                }
            }
            D1LutNote(true);
            // D1_LUT_FAST=1: layers 0..L-2 come from the copy and layer L-1 from this draw.
            static const bool d1_lut_fast = [] {
                const char* v = std::getenv("D1_LUT_FAST");
                return v && v[0] == '1';
            }();
            image_id = ExpandImage(info, pred, d1_lut_fast);
            Image& image = slot_images[image_id];
            image.tick_accessed_last = scheduler.CurrentTick();
            TouchImage(image);
            return image_id;
        }
    }

    // Check for a perfect match first
    for (const auto& cache_id : image_ids) {
        auto& cache_image = slot_images[cache_id];
        if (cache_image.info.guest_address != info.guest_address) {
            continue;
        }
        if (desc.IsSubrectTexture(cache_image.info) && cache_image.HasGpuValidData()) {
            subrect_source = cache_id;
        }
        if (cache_image.info.guest_size != info.guest_size) {
            continue;
        }
        if (cache_image.info.size != info.size) {
            continue;
        }
        if (!IsVulkanFormatCompatible(cache_image.info.pixel_format, info.pixel_format) ||
            (cache_image.info.type != info.type && info.size != Extent3D{1, 1, 1})) {
            continue;
        }
        if (exact_fmt && info.pixel_format != cache_image.info.pixel_format) {
            continue;
        }
        image_id = cache_id;
    }
    const ImageId d1_perfect_id = image_id; // D1_TEX_MEMO

    if (!image_id) {
        image_id = subrect_source;
    }

    // Try to resolve overlaps (if any)
    int view_mip{-1};
    int view_slice{-1};
    if (!image_id) {
        for (const auto& cache_id : image_ids) {
            view_mip = -1;
            view_slice = -1;

            const auto& merged_info = image_id ? slot_images[image_id].info : info;
            auto [overlap_image_id, overlap_view_mip, overlap_view_slice] =
                ResolveOverlap(merged_info, desc.type, cache_id, image_id);
            if (overlap_image_id) {
                image_id = overlap_image_id;
                view_mip = overlap_view_mip;
                view_slice = overlap_view_slice;
            }
        }
    }

    std::optional<ImageInfo> lut_full_info;
    // D1 FORK-LOCAL CHANGE (D1_VOLUME_SLICES=3): a render target never writes into a 3D image
    // through a slice view. Destiny renders its 32^3 colour-grading LUT one slice per draw into
    // a 2D array (layers 0..z, view slice z) and then samples it as 3D; the 3D request copies the
    // array into a volume (ResolveOverlap -> ExpandImage -> 2D array -> 3D copy). Next frame
    // slice 0 resolved to that volume as a "view", and slice 1 then dropped it and re-created the
    // array from stale guest memory, so the LUT lost its darkest slice every frame (crushed,
    // blue-tinted shadows). Give the target a fresh 2D image instead.
    if (image_id) {
        static const int d1_volume_mode = [] {
            const char* v = std::getenv("D1_VOLUME_SLICES");
            return v ? v[0] - '0' : 3;
        }();
        Image& candidate = slot_images[image_id];
        if (d1_volume_mode == 3 && candidate.info.props.is_volume &&
            desc.type == BindingType::RenderTarget && info.type != AmdGpu::ImageType::Color3D) {
            // D1_LUT_ONCE=1: create the array at the volume's full depth. The frame's slice
            // requests (layers 0..z) are then contained in it, so nothing is expanded and the
            // one image keeps the slices rendered earlier in the frame.
            if (D1LutOnce() && candidate.info.size.depth > info.resources.layers &&
                candidate.info.size.width == info.size.width &&
                candidate.info.size.height == info.size.height &&
                candidate.info.pixel_format == info.pixel_format &&
                candidate.info.resources.levels == info.resources.levels) {
                auto full_info = info;
                full_info.resources.layers = candidate.info.size.depth;
                full_info.UpdateSize();
                if (full_info.guest_size == candidate.info.guest_size) {
                    static bool logged_once = false;
                    if (!logged_once) {
                        logged_once = true;
                        LOG_INFO(Render_Vulkan,
                                 "D1_LUT_ONCE: colour-grading LUT array created with {} layers",
                                 full_info.resources.layers);
                    }
                    D1LutNote(false);
                    lut_full_info = std::move(full_info);
                }
            }
            FreeImage(image_id);
            image_id = {};
        }
    }
    if (image_id) {
        Image& image_resolved = slot_images[image_id];
        if (exact_fmt && info.pixel_format != image_resolved.info.pixel_format) {
            // Cannot reuse this image as we need the exact requested format.
            image_id = {};
        } else if (!image_resolved.info.resources.Contains(info.resources)) {
            // D1 FORK-LOCAL CHANGE: a view asking for MORE layers/levels of the same image (Destiny
            // 56578 grows 32-layer arrays one layer at a time, ~10k times per session) used to free
            // the cached image and re-create it from guest memory, discarding everything the GPU
            // had written into it. Expand it instead, as ResolveOverlap does, so the old layers
            // are copied into the new image.
            // D1 FORK-LOCAL CHANGE: a render target over a 3D image's depth slices (Destiny
            // builds its 32^3 colour-grading volume slice by slice; the CB view names slices
            // [slice_start, slice_max]) must render INTO the volume. The 3D image is created
            // 2D-array compatible, so the target's 2D(-array) view selects those slices.
            // D1_VOLUME_SLICES=1 enables it (default 3, see above; 0 = upstream behaviour).
            // D1_VOLUME_SLICES=2: the render target only ALIASES the volume's memory (measured on
            // Destiny 56578: always a 32x32 2-layer target writing slice 1 at the colour-grading
            // LUT's address, a pooled allocation). Keep the volume and give the target its own
            // image.
            static const int volume_mode = [] {
                const char* v = std::getenv("D1_VOLUME_SLICES");
                return v ? v[0] - '0' : 3;
            }();
            const bool volume_slices = volume_mode == 1;
            const bool volume_alias = volume_mode == 2;
            const auto& vr = desc.view_info.range;
            const bool slice_of_volume =
                image_resolved.info.props.is_volume && desc.type == BindingType::RenderTarget &&
                image_resolved.info.size.width == info.size.width &&
                image_resolved.info.size.height == info.size.height &&
                vr.base.layer + vr.extent.layers <= image_resolved.info.size.depth &&
                IsVulkanFormatCompatible(image_resolved.info.pixel_format, info.pixel_format);
            if (image_resolved.info.type == info.type &&
                image_resolved.info.pixel_format == info.pixel_format &&
                image_resolved.info.size == info.size) {
                D1LutNote(true);
                image_id = ExpandImage(info, image_id);
            } else if (volume_slices && slice_of_volume) {
                // Keep the volume; the render target view writes its slices.
            } else if (volume_alias && image_resolved.info.props.is_volume &&
                       desc.type == BindingType::RenderTarget) {
                // Leave the volume registered. Reuse the one target image at this address (or
                // replace it if it is too small), so images do not pile up on the same pages.
                image_id = {};
                for (const auto& other_id : image_ids) {
                    Image& other = slot_images[other_id];
                    if (other.info.props.is_volume ||
                        other.info.guest_address != info.guest_address) {
                        continue;
                    }
                    if (!image_id && other.info.type == info.type &&
                        other.info.pixel_format == info.pixel_format &&
                        other.info.size == info.size &&
                        other.info.resources.Contains(info.resources)) {
                        image_id = other_id;
                    } else {
                        FreeImage(other_id);
                    }
                }
            } else {
                // The image was clearly picked up wrong.
                static u32 logged = 0;
                if (logged < 200) {
                    ++logged;
                    LOG_WARNING(
                        Render_Vulkan,
                        "Image overlap resolve failed: cached type {} fmt {} {}x{}x{} L{} M{}"
                        " vol {} -> wanted type {} fmt {} {}x{}x{} L{} M{} bind {} view "
                        "base {} n {} @ {:#x}",
                        static_cast<u32>(image_resolved.info.type),
                        static_cast<u32>(image_resolved.info.pixel_format),
                        image_resolved.info.size.width, image_resolved.info.size.height,
                        image_resolved.info.size.depth, image_resolved.info.resources.layers,
                        image_resolved.info.resources.levels,
                        image_resolved.info.props.is_volume ? 1 : 0, static_cast<u32>(info.type),
                        static_cast<u32>(info.pixel_format), info.size.width, info.size.height,
                        info.size.depth, info.resources.layers, info.resources.levels,
                        static_cast<u32>(desc.type), vr.base.layer, vr.extent.layers,
                        info.guest_address);
                }
                FreeImage(image_id);
                image_id = {};
            }
        }
    }
    // Create and register a new image
    if (!image_id) {
        image_id = slot_images.Insert(instance, runtime, slot_image_views,
                                      lut_full_info ? *lut_full_info : info);
        RegisterImage(image_id);
        D1TraceWidth(info);
        if (D1Traced(info.guest_address)) {
            LOG_WARNING(Render_Vulkan, "D1 trace new #{} type {} {}x{}x{} L{} (from guest memory)",
                        image_id.index, u32(info.type), info.size.width, info.size.height,
                        info.size.depth, info.resources.layers);
        }
    } else if (D1Traced(info.guest_address)) {
        const auto& r = slot_images[image_id].info;
        LOG_WARNING(Render_Vulkan, "D1 trace -> #{} type {} {}x{}x{} L{} view base {}",
                    image_id.index, u32(r.type), r.size.width, r.size.height, r.size.depth,
                    r.resources.layers, view_slice);
    }

    Image& image = slot_images[image_id];
    image.tick_accessed_last = scheduler.CurrentTick();
    TouchImage(image);

    // If the image requested is a subresource of the image from cache record its location.
    if (view_mip > 0) {
        desc.view_info.range.base.level = view_mip;
    }
    if (view_slice > 0) {
        desc.view_info.range.base.layer = view_slice;
    }
    if (d1_perfect) {
        // The perfect match itself, kept as it was (not expanded, replaced or re-created).
        *d1_perfect = d1_perfect_id && image_id == d1_perfect_id && !exact_fmt &&
                      !(image.info.resources < info.resources) && view_mip <= 0 && view_slice <= 0;
    }

    return image_id;
}

bool TextureCache::D1AnyImageOnPages(VAddr address, size_t size) {
    const auto pages_start = PageManager::GetPageAddr(address);
    const auto pages_end = PageManager::GetNextPageAddr(address + size - 1);
    bool any = false;
    ForEachImageInRegion(pages_start, pages_end - pages_start, [&](ImageId, Image&) {
        any = true;
        return true;
    });
    return any;
}

ImageId TextureCache::FindImageFromRange(VAddr address, size_t size, bool ensure_valid) {
    SmallVector<ImageId, 4> image_ids;
    ForEachImageWithAddress(address, [&](ImageId image_id, Image& image) {
        if (ensure_valid && !image.HasGpuValidData()) {
            return;
        }
        image_ids.push_back(image_id);
    });
    if (image_ids.size() == 1) {
        // Sometimes image size might not exactly match with requested buffer size
        // If we only found 1 candidate image use it without too many questions.
        Image& image = slot_images[image_ids[0]];
        TouchImage(image);
        return image_ids.back();
    }
    if (!image_ids.empty()) {
        for (s32 i = 0; i < image_ids.size(); ++i) {
            Image& image = slot_images[image_ids[i]];
            if (image.info.guest_size == size) {
                TouchImage(image);
                return image_ids[i];
            }
        }
        LOG_WARNING(Render_Vulkan,
                    "Failed to find exact image match for copy addr={:#x}, size={:#x}", address,
                    size);
    }
    return {};
}

static Common::D1Lot3::ImageKey D1KeyOf(const ImageInfo& info) {
    return {
        .address = info.guest_address,
        .width = info.size.width,
        .height = info.size.height,
        .depth = info.size.depth,
        .layers = u32(info.resources.layers),
        .levels = u32(info.resources.levels),
        .format = u32(info.pixel_format),
        .bytes = info.guest_size,
    };
}

u64 TextureCache::D1SampleContent(const Image& image) {
    const VAddr begin = image.info.guest_address;
    const u64 size = image.info.guest_size;
    if (size == 0 || buffer_cache.IsRegionGpuModified(begin, size)) {
        return 0;
    }
    // 64 pieces of 64 bytes, spread over the image: 4 KB read however large it is.
    constexpr u64 Pieces = 64, Piece = 64;
    std::array<u8, Pieces * Piece> data{};
    const auto& backing_pages = Core::Memory::Instance()->GetAddressSpace().BackingPages();
    for (u64 i = 0; i < Pieces; ++i) {
        const u64 at = (size * i / Pieces) & ~(Piece - 1); // (images start on 256 bytes)
        const VAddr address = begin + at;
        if (auto* entry = backing_pages.find(address >> Core::GUEST_PAGE_BITS); entry && *entry) {
            std::memcpy(&data[i * Piece], *entry + (address & (Core::GUEST_PAGE_SIZE - 1)),
                        std::min(Piece, size - at));
        }
    }
    return XXH3_64bits(data.data(), data.size()) | 1;
}

void TextureCache::D1NoteFreed(const Image& image, u32 line) {
    if (Common::D1Lot3::g_enabled) [[unlikely]] {
        Common::D1Lot3::Images().NoteFreed(D1KeyOf(image.info), line, Common::D1Lot3::Now());
    }
}

void TextureCache::D1NoteCleaned(const Image& image) {
    if (Common::D1Lot3::g_enabled) [[unlikely]] {
        const bool dirty = True(image.flags & ImageFlagBits::Dirty);
        Common::D1Lot3::Images().NoteCleaned(D1KeyOf(image.info),
                                             dirty ? 0 : D1SampleContent(image), image.SizeBytes(),
                                             Common::D1Lot3::Now());
    }
}

void TextureCache::D1NoteUpload(Image& image, u32 dirty) {
    const auto origin = std::exchange(image.d1_uploaded, true)
                            ? Common::D1Lot3::Origin::None
                            : Common::D1Lot3::Origin(image.d1_origin);
    Common::D1Lot3::Images().NoteUpload(D1KeyOf(image.info), origin, dirty, D1SampleContent(image),
                                        Common::D1Lot3::Now());
    image.d1_unused_upload = true;
}

void TextureCache::D1NoteFirstUse(Image& image, const ImageDesc& desc) {
    using Common::D1Lot3::Use;
    image.d1_unused_upload = false;
    const auto& info = desc.info;
    const u32 slice = desc.view_info.range.base.layer;
    Use use = Use::Sampled;
    if (desc.type == BindingType::Storage) {
        use = Use::Storage;
    } else if (desc.type == BindingType::DepthTarget) {
        use = info.meta_info.htile_addr && IsMetaCleared(info.meta_info.htile_addr, slice)
                  ? Use::DepthClear
                  : Use::Depth;
    } else if (desc.type == BindingType::RenderTarget) {
        // (the cache does not see the draw itself: this goes by its registers)
        const auto& regs = liverpool->RenderRegs();
        const auto& scissor = regs.GetCombinedScissor();
        const auto& viewport = regs.viewports[0];
        const auto covers = [&](u32 cb) {
            const u32 parts = (1u << vk::componentCount(info.pixel_format)) - 1;
            const auto same = [](float a, float b) { return std::abs(a - b) <= 1.0f; };
            return regs.color_buffers[cb].Address() == info.guest_address &&
                   !regs.blend_control[cb].enable &&
                   (regs.color_target_mask.GetMask(cb) & parts) == parts && regs.num_indices <= 4 &&
                   scissor.top_left_x <= 0 && scissor.top_left_y <= 0 &&
                   scissor.bottom_right_x >= s32(image.info.size.width) &&
                   scissor.bottom_right_y >= s32(image.info.size.height) &&
                   same(std::abs(viewport.xscale) * 2, image.info.size.width) &&
                   same(std::abs(viewport.yscale) * 2, image.info.size.height) &&
                   image.info.resources.layers == 1 && image.info.resources.levels == 1;
        };
        use = Use::Target;
        if (info.meta_info.cmask_addr && IsMetaCleared(info.meta_info.cmask_addr, slice)) {
            use = Use::TargetClear;
        } else {
            for (u32 cb = 0; cb < AmdGpu::NUM_COLOR_BUFFERS; ++cb) {
                use = covers(cb) ? Use::TargetCovered : use;
            }
        }
    }
    Common::D1Lot3::Images().NoteUse(D1KeyOf(image.info), use);
}

ImageView& TextureCache::FindTexture(ImageId image_id, const ImageDesc& desc) {
    Image& image = slot_images[image_id];
    if (desc.type == BindingType::Storage) {
        image.flags |= ImageFlagBits::GpuModified;
        ++image.d1_gpu_writes;
        if (readback_linear_images && (!image.info.props.is_tiled || image.info.size.width <= 8) &&
            image.info.guest_address != 0) {
            std::unique_lock lk{download_images_mutex};
            download_images.emplace(image_id);
        }
    }
    UpdateImage(image_id);
    if (image.d1_unused_upload) [[unlikely]] {
        D1NoteFirstUse(image, desc);
    }
    return image.FindView(desc.view_info);
}

void TextureCache::RegisterMeta(VAddr address, MetaDataInfo info) {
    const auto it = surface_metas.find(address);
    if (it == surface_metas.end()) {
        surface_metas.emplace(address, info);
        return;
    }

    auto& registered = it->second;
    if (registered.type != info.type || registered.owner_uid != info.owner_uid) {
        registered = info;
        return;
    }

    // Preserve the current clear state when the same render target is rebound.
    registered.owner_id = info.owner_id;
    registered.num_samples = info.num_samples;
}

void TextureCache::UnregisterMeta(VAddr address, u64 owner_uid) {
    const auto it = surface_metas.find(address);
    if (it != surface_metas.end() && it->second.owner_uid == owner_uid) {
        surface_metas.erase(address);
    }
}

ImageView& TextureCache::FindRenderTarget(ImageId image_id, const ImageDesc& desc) {
    Image& image = slot_images[image_id];
    image.flags |= ImageFlagBits::GpuModified;
    ++image.d1_gpu_writes;
    if (readback_linear_images && (!image.info.props.is_tiled || image.info.size.width <= 8)) {
        std::unique_lock lk{download_images_mutex};
        download_images.emplace(image_id);
    }
    image.usage.render_target = 1u;
    UpdateImage(image_id);
    if (image.d1_unused_upload) [[unlikely]] {
        D1NoteFirstUse(image, desc);
    }

    // Register meta data for this color buffer
    const VAddr cmask_addr = desc.info.meta_info.cmask_addr;
    if (image.info.meta_info.cmask_addr != cmask_addr) {
        UnregisterMeta(image.info.meta_info.cmask_addr, image.image_uid);
        image.info.meta_info.cmask_addr = cmask_addr;
    }
    if (cmask_addr) {
        RegisterMeta(cmask_addr, MetaDataInfo{
                                     .type = MetaType::CMask,
                                     .owner_id = image_id,
                                     .owner_uid = image.image_uid,
                                     .num_samples = image.info.num_samples,
                                 });
    }

    const VAddr fmask_addr = desc.info.meta_info.fmask_addr;
    if (image.info.meta_info.fmask_addr != fmask_addr) {
        UnregisterMeta(image.info.meta_info.fmask_addr, image.image_uid);
        image.info.meta_info.fmask_addr = fmask_addr;
    }
    if (fmask_addr) {
        RegisterMeta(fmask_addr, MetaDataInfo{
                                     .type = MetaType::FMask,
                                     .owner_id = image_id,
                                     .owner_uid = image.image_uid,
                                     .num_samples = image.info.num_samples,
                                 });
    }

    return image.FindView(desc.view_info, false);
}

ImageView& TextureCache::FindDepthTarget(ImageId image_id, const ImageDesc& desc) {
    Image& image = slot_images[image_id];
    image.flags |= ImageFlagBits::GpuModified;
    ++image.d1_gpu_writes;
    image.usage.depth_target = 1u;
    UpdateImage(image_id);
    if (image.d1_unused_upload) [[unlikely]] {
        D1NoteFirstUse(image, desc);
    }

    // Register meta data for this depth buffer
    const VAddr htile_addr = desc.info.meta_info.htile_addr;
    if (image.info.meta_info.htile_addr != htile_addr) {
        UnregisterMeta(image.info.meta_info.htile_addr, image.image_uid);
        image.info.meta_info.htile_addr = htile_addr;
    }
    if (htile_addr) {
        RegisterMeta(htile_addr, MetaDataInfo{
                                     .type = MetaType::HTile,
                                     .owner_id = image_id,
                                     .owner_uid = image.image_uid,
                                     .num_samples = image.info.num_samples,
                                     .clear_mask = image.info.meta_info.htile_clear_mask,
                                 });
    }

    AssociateStencil(image_id, desc.info);

    return image.FindView(desc.view_info, false);
}

void TextureCache::AssociateStencil(ImageId depth_id, const ImageInfo& depth_info) {
    if (depth_info.stencil_addr == 0 || depth_info.stencil_addr == depth_info.guest_address ||
        !depth_info.props.has_stencil || depth_info.stencil_size == 0) {
        return;
    }
    ImageId stencil_id{};
    ForEachImageInRegion(
        depth_info.stencil_addr, depth_info.stencil_size, [&](ImageId image_id, Image& image) {
            if (image.info.guest_address != depth_info.stencil_addr) {
                return;
            }
            if (image.info.pixel_format == vk::Format::eUndefined ||
                Vulkan::LiverpoolToVK::IsFormatStencilCompatible(image.info.pixel_format)) {
                stencil_id = image_id;
            }
        });
    if (!stencil_id) {
        ImageInfo info{};
        info.guest_address = depth_info.stencil_addr;
        info.guest_size = depth_info.stencil_size;
        info.size = depth_info.size;
        stencil_id = slot_images.Insert(instance, runtime, slot_image_views, info);
        RegisterImage(stencil_id);
    }
    Image& stencil_image = slot_images[stencil_id];
    TouchImage(stencil_image);
    stencil_image.AssociateDepth(depth_id, slot_images[depth_id].image_uid);
}

// D1_PLAY_STATS=1: which images are uploaded again and again, and why (1 maybe written by the CPU,
// 2 written by the CPU, 4 written by the GPU), logged every 5 s.
static void D1NoteUploaded(const Image& image, u32 dirty) {
    struct Entry {
        u32 count;
        std::string what;
    };
    static std::unordered_map<u64, Entry> images;
    static auto last = std::chrono::steady_clock::now();
    static u64 total = 0;
    ++total;
    auto& entry = images[(image.info.guest_address << 3) | (dirty & 7)];
    if (++entry.count == 2) {
        entry.what = fmt::format(
            "{:x} {}x{}x{} L{} M{} {} {} KB why {}", image.info.guest_address,
            image.info.size.width, image.info.size.height, image.info.size.depth,
            u32(image.info.resources.layers), u32(image.info.resources.levels),
            vk::to_string(image.info.pixel_format), image.info.guest_size / 1024, dirty);
    }
    const auto now = std::chrono::steady_clock::now();
    if (now - last < std::chrono::seconds(5)) {
        return;
    }
    last = now;
    std::vector<const Entry*> top;
    for (const auto& [key, e] : images) {
        if (e.count > 1) {
            top.push_back(&e);
        }
    }
    std::ranges::sort(top, [](const Entry* a, const Entry* b) { return a->count > b->count; });
    std::string line;
    for (size_t i = 0; i < top.size() && i < 16; ++i) {
        line += fmt::format(" | {}x {}", top[i]->count, top[i]->what);
    }
    LOG_INFO(Lib_VideoOut, "D1 uploads in 5 s: {}, of {} images, {} more than once:{}", total,
             images.size(), top.size(), line);
    images.clear();
    total = 0;
}

bool TextureCache::D1UploadEarly(Image& image, std::span<vk::BufferImageCopy> copies) {
    static const bool enabled = Common::D1Switch("D1_UPLOAD_EARLY");
    const auto& info = image.info;
    auto& backing = *image.backing;
    if (!enabled || info.props.is_depth || info.num_samples != 1 ||
        image.backing_images.size() != 1 || backing.num_samples != 1 ||
        backing.state.layout != vk::ImageLayout::eUndefined ||
        !backing.subresource_states.empty() || Vulkan::D1Fault::Step() ||
        buffer_cache.IsRegionGpuModified(info.guest_address, info.guest_size)) {
        return false;
    }
    const auto [in_buffer, in_offset] =
        buffer_cache.ObtainBufferForImage(info.guest_address, info.guest_size);
    TileManager::D1Detile detile{in_buffer, in_offset, {}};
    if (info.props.is_tiled) {
        detile = tile_manager.D1PrepareDetile(in_buffer, in_offset, info);
    }
    for (auto& copy : copies) {
        copy.bufferOffset += detile.offset;
    }

    constexpr auto final_layout = vk::ImageLayout::eShaderReadOnlyOptimal;
    const vk::ImageSubresourceRange range{
        .aspectMask = image.aspect_mask,
        .levelCount = VK_REMAINING_MIP_LEVELS,
        .layerCount = VK_REMAINING_ARRAY_LAYERS,
    };
    Vulkan::D1Cmd{scheduler}.Run(
        [early = scheduler.UploadCommandBuffer(), detile = std::move(detile.record),
         source = detile.buffer->Handle(), dest = image.GetImage(), range,
         list = std::vector<vk::BufferImageCopy>(copies.begin(), copies.end())](vk::CommandBuffer) {
            using Stage = vk::PipelineStageFlagBits2;
            using Access = vk::AccessFlagBits2;
            // The detiled data goes to scratch memory that is reused freely, by the commands of the
            // last submit and of this one too: wait for whatever used it before, and hold back
            // whatever comes after.
            const vk::MemoryBarrier2 before{
                .srcStageMask = Stage::eAllCommands,
                .srcAccessMask = Access::eMemoryRead | Access::eMemoryWrite,
                .dstStageMask = Stage::eComputeShader | Stage::eCopy,
                .dstAccessMask = Access::eMemoryRead | Access::eMemoryWrite,
            };
            const vk::ImageMemoryBarrier2 to_copy{
                .srcStageMask = Stage::eAllCommands,
                .dstStageMask = Stage::eCopy,
                .dstAccessMask = Access::eTransferWrite,
                .oldLayout = vk::ImageLayout::eUndefined,
                .newLayout = vk::ImageLayout::eTransferDstOptimal,
                .srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
                .dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
                .image = dest,
                .subresourceRange = range,
            };
            early.pipelineBarrier2(vk::DependencyInfo{
                .memoryBarrierCount = 1,
                .pMemoryBarriers = &before,
                .imageMemoryBarrierCount = 1,
                .pImageMemoryBarriers = &to_copy,
            });
            if (detile) {
                detile(early);
                const vk::MemoryBarrier2 detiled{
                    .srcStageMask = Stage::eComputeShader,
                    .srcAccessMask = Access::eShaderWrite,
                    .dstStageMask = Stage::eCopy,
                    .dstAccessMask = Access::eTransferRead,
                };
                early.pipelineBarrier2(vk::DependencyInfo{
                    .memoryBarrierCount = 1,
                    .pMemoryBarriers = &detiled,
                });
            }
            early.copyBufferToImage(source, dest, vk::ImageLayout::eTransferDstOptimal, list);
            const vk::MemoryBarrier2 after{
                .srcStageMask = Stage::eComputeShader | Stage::eCopy,
                .srcAccessMask = Access::eMemoryRead | Access::eMemoryWrite,
                .dstStageMask = Stage::eAllCommands,
                .dstAccessMask = Access::eMemoryRead | Access::eMemoryWrite,
            };
            const vk::ImageMemoryBarrier2 to_read{
                .srcStageMask = Stage::eCopy,
                .srcAccessMask = Access::eTransferWrite,
                .dstStageMask = Stage::eAllCommands,
                .dstAccessMask = Access::eShaderRead,
                .oldLayout = vk::ImageLayout::eTransferDstOptimal,
                .newLayout = final_layout,
                .srcQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
                .dstQueueFamilyIndex = VK_QUEUE_FAMILY_IGNORED,
                .image = dest,
                .subresourceRange = range,
            };
            early.pipelineBarrier2(vk::DependencyInfo{
                .memoryBarrierCount = 1,
                .pMemoryBarriers = &after,
                .imageMemoryBarrierCount = 1,
                .pImageMemoryBarriers = &to_read,
            });
        });
    backing.state = {
        .pl_stage = vk::PipelineStageFlagBits2::eAllCommands,
        .access_mask = vk::AccessFlagBits2::eShaderRead,
        .layout = final_layout,
    };
    return true;
}

void TextureCache::RefreshImage(Image& image) {
    if (False(image.flags & ImageFlagBits::Dirty) || image.info.num_samples > 1) {
        return;
    }

    D1Trace::Scope d1_trace{"image_upload", image.info.guest_size};
    RENDERER_TRACE;
    TRACE_HINT(fmt::format("{:x}:{:x}", image.info.guest_address, image.info.guest_size));
    const u32 d1_dirty = static_cast<u32>(image.flags & ImageFlagBits::Dirty);

    if (True(image.flags & ImageFlagBits::MaybeCpuDirty) &&
        False(image.flags & ImageFlagBits::CpuDirty)) {
        // The image size should be less than page size to be considered MaybeCpuDirty
        // So this calculation should be very uncommon and reasonably fast
        // For now we'll just check up to 64 first pixels
        const auto addr = std::bit_cast<u8*>(image.info.guest_address);
        const u32 w = std::min(image.info.size.width, u32(8));
        const u32 h = std::min(image.info.size.height, u32(8));

        const u32 s_w = image.info.props.is_block ? Common::DivCeil(w, 4u) : w;
        const u32 s_h = image.info.props.is_block ? Common::DivCeil(h, 4u) : h;
        const u32 size = s_w * s_h * (image.info.num_bits / 8);
        const u64 hash = XXH3_64bits(addr, size);
        if (image.cpu_hash == hash) {
            image.flags &= ~ImageFlagBits::MaybeCpuDirty;
            return;
        }
        image.cpu_hash = hash;
    }

    image.gpu_hash = 0;

    const u32 num_layers = image.info.resources.layers;
    const u32 num_mips = image.info.resources.levels;

    SmallVector<vk::BufferImageCopy, 14> image_copies;
    for (u32 m = 0; m < num_mips; m++) {
        const u32 width = std::max(image.info.size.width >> m, 1u);
        const u32 height = std::max(image.info.size.height >> m, 1u);
        const u32 depth =
            image.info.props.is_volume ? std::max(image.info.size.depth >> m, 1u) : 1u;
        const auto [mip_size, mip_pitch, mip_height, mip_offset] = image.info.mips_layout[m];
        const u32 extent_width = mip_pitch ? std::min<u32>(mip_pitch, width) : width;
        const u32 extent_height = mip_height ? std::min<u32>(mip_height, height) : height;
        image_copies.push_back({
            .bufferOffset = mip_offset,
            .bufferRowLength = mip_pitch,
            .bufferImageHeight = mip_height,
            .imageSubresource{
                .aspectMask = image.aspect_mask & ~vk::ImageAspectFlagBits::eStencil,
                .mipLevel = m,
                .baseArrayLayer = 0,
                .layerCount = num_layers,
            },
            .imageOffset = {0, 0, 0},
            .imageExtent = {extent_width, extent_height, depth},
        });
    }

    if (image_copies.empty()) {
        image.flags &= ~ImageFlagBits::Dirty;
        return;
    }

    {
        // D1: cleared before guest memory is read, so a guest write during the upload stays marked.
        // Clearing it after lost that write, and new letters in the text atlas with it.
        std::scoped_lock lk{image.mutex};
        image.flags &= ~ImageFlagBits::Dirty;
    }

    if (D1UploadEarly(image, image_copies)) {
        if (Common::D1PlayStats::g_enabled) {
            Common::D1PlayStats::NoteUpload(image.info.guest_size);
            D1NoteUploaded(image, d1_dirty);
        }
        if (Common::D1Lot3::g_enabled) [[unlikely]] {
            D1NoteUpload(image, d1_dirty);
        }
        return;
    }

    scheduler.EndRendering();

    const auto [in_buffer, in_offset] =
        buffer_cache.ObtainBufferForImage(image.info.guest_address, image.info.guest_size);
    if (Vulkan::D1Fault::Step()) {
        const auto& i = image.info;
        auto& out = Vulkan::D1Fault::upload;
        out = fmt::format("  before the upload of {:#x} size {:#x} {} {}x{}x{} pitch {} layers {} "
                          "tiling {} from {:#x}\n",
                          i.guest_address, i.guest_size, vk::to_string(i.pixel_format),
                          i.size.width, i.size.height, i.size.depth, i.pitch, i.resources.layers,
                          u32(i.tile_mode), in_offset);
        for (const auto& mip : i.mips_layout) {
            out += fmt::format("    mip pitch {} height {} size {:#x} at {:#x}\n", mip.pitch,
                               mip.height, mip.size, mip.offset);
        }
        scheduler.Finish();
        out.replace(2, 6, "detile");
    }
    const auto [buffer, offset] = tile_manager.DetileImage(in_buffer, in_offset, image.info);
    for (auto& copy : image_copies) {
        copy.bufferOffset += offset;
    }
    if (Vulkan::D1Fault::Step()) {
        scheduler.Finish();
        Vulkan::D1Fault::upload.replace(2, 6, "copyin");
    }

    runtime.UploadImage(&image, buffer, image_copies);
    if (Common::D1PlayStats::g_enabled) {
        Common::D1PlayStats::NoteUpload(image.info.guest_size);
        D1NoteUploaded(image, d1_dirty);
    }
    if (Common::D1Lot3::g_enabled) [[unlikely]] {
        D1NoteUpload(image, d1_dirty);
    }
    if (Vulkan::D1Fault::Step()) {
        scheduler.Finish();
        Vulkan::D1Fault::upload.clear();
    }
}

vk::Sampler TextureCache::GetSampler(const AmdGpu::Sampler& sharp,
                                     AmdGpu::BorderColorBuffer border_color_base,
                                     const bool is_depth) {
    // Compare and plain uses of one S# need separate samplers.
    const u64 hash = HashCombine(XXH3_64bits(&sharp, sizeof(sharp)), is_depth);
    const auto [it, new_sampler] = samplers.try_emplace(hash);
    if (new_sampler) {
        it->second = slot_samplers.Insert(instance, sharp, border_color_base, is_depth);
        Sampler& sampler = slot_samplers[it->second];
        sampler.hash = hash;
        sampler_lru_cache.Insert(sampler, gc_tick);
    }

    Sampler& sampler = slot_samplers[it->second];
    sampler_lru_cache.Touch(sampler, gc_tick);
    return sampler.Handle();
}

void TextureCache::D1MarkFound(ImageId image_id) {
    // The LRU touch FindImage also does comes with the image's UpdateImage (FindTexture,
    // FindRenderTarget, FindDepthTarget), which every remembered lookup goes on to.
    slot_images[image_id].tick_accessed_last = scheduler.CurrentTick();
}

void TextureCache::RegisterImage(ImageId image_id) {
    Image& image = slot_images[image_id];
    ASSERT_MSG(False(image.flags & ImageFlagBits::Registered),
               "Trying to register an already registered image");
    image.flags |= ImageFlagBits::Registered;
    D1ImagesChanged(image.info.guest_address); // D1_TEX_MEMO
    image.memory_usage_counter = &total_used_memory;
    total_used_memory += Common::AlignUp(image.SizeBytes(), 1024);
    image_lru_cache.Insert(image, gc_tick);
    const auto& info = image.info;
    if (Common::D1Lot3::g_enabled && image.d1_origin == 0) [[unlikely]] {
        image.d1_origin =
            u8(Common::D1Lot3::Images().NoteMade(D1KeyOf(info), Common::D1Lot3::Now()));
    }
    ASSERT_MSG((info.guest_address & 0xff) == 0, "Trying to register an unaligned image");
    ForEachPage(info.guest_address, info.guest_size, [this, image_id, info](u64 page) {
        page_table[page].entries.emplace_back(BucketEntry{
            .key = u32(info.guest_address >> 8),
            .size = info.guest_size,
            .id = image_id,
        });
    });
}

void TextureCache::UnregisterImage(ImageId image_id) {
    if (D1Traced(slot_images[image_id].info.guest_address)) {
        const auto& r = slot_images[image_id].info;
        LOG_WARNING(Render_Vulkan, "D1 trace free #{} type {} {}x{}x{} L{}", image_id.index,
                    u32(r.type), r.size.width, r.size.height, r.size.depth, r.resources.layers);
    }
    Image& image = slot_images[image_id];
    ASSERT_MSG(True(image.flags & ImageFlagBits::Registered),
               "Trying to unregister an already unregistered image");
    image.flags &= ~ImageFlagBits::Registered;
    D1ImagesChanged(image.info.guest_address); // D1_TEX_MEMO
    image.memory_usage_counter = nullptr;
    image_lru_cache.Free(image);
    total_used_memory -= Common::AlignUp(image.SizeBytes(), 1024);
    ForEachPage(image.info.guest_address, image.info.guest_size, [this, image_id](u64 page) {
        const auto page_it = page_table.find(page);
        ASSERT_MSG(page_it, "Unregistering unregistered page={:#x}", page << Traits::PAGE_BITS);
        auto& entries = page_it->entries;
        const auto vector_it = std::ranges::find(entries, image_id, &BucketEntry::id);
        ASSERT_MSG(vector_it != entries.end(), "Unregistering unregistered image in page={:#x}",
                   page << Traits::PAGE_BITS);
        entries.erase(vector_it);
    });
}

void TextureCache::TrackImage(ImageId image_id) {
    auto& image = slot_images[image_id];
    if (False(image.flags & ImageFlagBits::Registered)) {
        return;
    }
    const auto image_begin = image.info.guest_address;
    const auto image_end = image.info.guest_address + image.info.guest_size;
    if (image_begin == image.track_addr && image_end == image.track_addr_end) {
        return;
    }
    D1Trace::SlowScope d1_trace{"image_track"};

    std::scoped_lock lk{image.mutex};
    if (image.IsUntracked()) {
        page_manager.UpdatePageWatchers(image_begin, image.info.guest_size, PageOp::Track);
    } else {
        if (image_begin < image.track_addr) {
            page_manager.UpdatePageWatchers(image_begin, image.track_addr - image_begin,
                                            PageOp::Track);
        }
        if (image.track_addr_end < image_end) {
            page_manager.UpdatePageWatchers(image.track_addr_end, image_end - image.track_addr_end,
                                            PageOp::Track);
        }
    }
    image.track_addr = image_begin;
    image.track_addr_end = image_end;
    MarkDirtyIfEdgesModified(image);
    image.head_hash = 0;
    image.tail_hash = 0;
}

void TextureCache::UntrackImage(ImageId image_id) {
    auto& image = slot_images[image_id];
    if (image.IsUntracked()) {
        return;
    }
    const auto addr = image.track_addr;
    const auto size = image.track_addr_end - image.track_addr;
    if (size != 0) {
        page_manager.UpdatePageWatchers(addr, size, PageOp::Untrack);
    }
    image.track_addr = 0;
    image.track_addr_end = 0;
}

void TextureCache::UntrackImageHead(ImageId image_id) {
    auto& image = slot_images[image_id];
    const auto image_begin = image.info.guest_address;
    if (image.IsUntracked() || image_begin < image.track_addr) {
        return;
    }
    const auto addr = page_manager.GetNextPageAddr(image_begin);
    const auto size = addr - image_begin;
    image.head_hash = HashBackingMemory(image_begin, size);
    page_manager.UpdatePageWatchers(image_begin, size, PageOp::Untrack);

    image.track_addr = addr;
    if (image.track_addr == image.track_addr_end) {
        // This image spans only 2 pages and both are modified,
        // but the image itself was not directly affected.
        // Cehck its hash later.
        MarkAsMaybeDirty(image_id, image);
    }
}

void TextureCache::UntrackImageTail(ImageId image_id) {
    auto& image = slot_images[image_id];
    const auto image_end = image.info.guest_address + image.info.guest_size;
    if (image.IsUntracked() || image.track_addr_end < image_end) {
        return;
    }
    ASSERT(image.track_addr_end != 0);
    const auto addr = page_manager.GetPageAddr(image_end);
    const auto size = image_end - addr;
    image.tail_hash = HashBackingMemory(addr, size);
    image.track_addr_end = addr;
    if (image.track_addr == image.track_addr_end) {
        // This image spans only 2 pages and both are modified,
        // but the image itself was not directly affected.
        // Cehck its hash later.
        MarkAsMaybeDirty(image_id, image);
    }
    page_manager.UpdatePageWatchers(addr, size, PageOp::Untrack);
}

void TextureCache::MarkDirtyIfEdgesModified(Image& image) {
    const auto image_begin = image.info.guest_address;
    const auto image_end = image.info.guest_address + image.info.guest_size;
    if (image.head_hash != 0) {
        const auto head_end = page_manager.GetNextPageAddr(image_begin);
        if (HashBackingMemory(image_begin, head_end - image_begin) != image.head_hash) {
            image.flags |= ImageFlagBits::CpuDirty;
        }
    }
    if (image.tail_hash != 0) {
        const auto tail_begin = page_manager.GetPageAddr(image_end);
        if (HashBackingMemory(tail_begin, image_end - tail_begin) != image.tail_hash) {
            image.flags |= ImageFlagBits::CpuDirty;
        }
    }
}

void TextureCache::GarbageCollectImages() {
    if (instance.CanReportMemoryUsage()) {
        total_used_memory = instance.GetDeviceMemoryUsage();
    }
    if (total_used_memory < trigger_gc_memory) {
        return;
    }
    D1Trace::SlowScope d1_trace{"gc_images", true};
    bool pressured = false;
    bool aggresive = false;
    u64 memory_usage = total_used_memory;
    u64 ticks_to_destroy = 0;
    size_t num_deletions = 0;
    [[maybe_unused]] u32 num_saves = 4; // a frame: each is a copy on the GPU
    boost::container::small_vector<ImageId, 8> download_queue;
    boost::container::small_vector<ImageId, 8> maybe_download;

    const auto configure = [&](bool allow_aggressive) {
        pressured = memory_usage >= pressure_gc_memory;
        aggresive = allow_aggressive && memory_usage >= critical_gc_memory;
        ticks_to_destroy = aggresive ? 160 : pressured ? 80 : 16;
        ticks_to_destroy = std::min(ticks_to_destroy, gc_tick);
        num_deletions = aggresive ? 40 : pressured ? 20 : 10;
    };
    const auto clean_up = [&](Image& image) {
        if (num_deletions == 0) {
            return true;
        }
        if (True(image.flags & ImageFlagBits::Collected)) {
            return false;
        }
        MarkDirtyIfEdgesModified(image);
        const bool d1_saved = D1Saved(image);
        const bool download = image.HasGpuValidData() && !d1_saved;
        // D1: writing an image back waited for the whole GPU, 13 to 32 ms each time. On a Mac the
        // image is saved while it stays in use, and freed by a later cleaning; waiting is left for
        // when memory really runs out.
#ifdef __APPLE__
        const bool may_download = aggresive && memory_usage >= critical_gc_memory + 1536_MB;
        if (download && aggresive && !may_download) {
            if (num_saves != 0 && D1SaveForCleaning(image)) {
                --num_saves;
            }
            return false;
        }
#else
        const bool may_download = pressured;
#endif
        if (download && (!may_download || !image.CanBeDownloaded())) {
            return false;
        }
        --num_deletions;
        memory_usage -= Common::AlignUp(image.SizeBytes(), 1024);
        image.flags |= ImageFlagBits::Collected;
        const auto image_id = slot_images.GetSlotId(image);
        if (download) {
            if (image.gpu_hash != 0) {
                buffer_cache.ReadMemory(image.info.guest_address, image.info.guest_size, false,
                                        true, true);
                maybe_download.push_back(image_id);
            } else {
                download_queue.push_back(image_id);
            }
        } else {
            if (d1_saved) {
                buffer_cache.UnmarkRegionAsGpuModified(image.info.guest_address,
                                                       image.info.guest_size, true);
            }
            D1NoteCleaned(image);
            FreeImage(image_id);
        }
        if (memory_usage < critical_gc_memory) {
            if (aggresive) {
                num_deletions >>= 2;
                aggresive = false;
                return false;
            }
            if (pressured && memory_usage < pressure_gc_memory) {
                num_deletions >>= 1;
                pressured = false;
            }
        }
        return false;
    };

    // Try to remove anything old enough and not high priority.
    configure(false);
    image_lru_cache.ForEachItemBelow(gc_tick - ticks_to_destroy, clean_up);

    if (memory_usage >= critical_gc_memory) {
        // If we are still over the critical limit, run an aggressive GC
        configure(true);
        image_lru_cache.ForEachItemBelow(gc_tick - ticks_to_destroy, clean_up);
    }

    if (!maybe_download.empty()) {
        // wait for memory reads to finish
        scheduler.Finish();
        scheduler.PopPendingOperations();

        for (const auto& image_id : maybe_download) {
            const auto& image = slot_images[image_id];
            const u64 hash = HashBackingMemory(image.info.guest_address, image.info.guest_size);
            if (image.gpu_hash == hash) {
                download_queue.push_back(image_id);
            } else {
                D1NoteCleaned(image);
                FreeImage(image_id);
            }
        }
    }

    for (const auto& image_id : download_queue) {
        buffer_cache.ReadEdgeImagePages(slot_images[image_id]);
    }
    for (const auto& image_id : download_queue) {
        DownloadImageMemory(image_id, DownloadMemoryFlags::DiscardBufferCache);
    }

    if (!download_queue.empty()) {
        // We need to make downloads synchronous. It is possible that the contents
        // of the image are requested before they are downloaded in which case
        // outdated buffer cache contents are used instead.
        scheduler.Finish();
        scheduler.PopPendingOperations();
    }

    for (const auto& image_id : download_queue) {
        D1NoteCleaned(slot_images[image_id]);
        FreeImage(image_id);
    }

    if (Common::D1PlayStats::g_enabled) {
        static u64 waits = 0;
        static auto last = std::chrono::steady_clock::now();
        waits += !download_queue.empty() || !maybe_download.empty();
        if (const auto now = std::chrono::steady_clock::now();
            now - last > std::chrono::seconds(10)) {
            LOG_INFO(Lib_VideoOut,
                     "D1 GPU memory: {} MB used, cleaned hard from {} MB, waited for {} times",
                     total_used_memory / 1_MB, critical_gc_memory / 1_MB, waits);
            waits = 0;
            last = now;
        }
    }

    ASSERT(memory_usage == total_used_memory);
}

void TextureCache::GarbageCollectSamplers() {
    total_used_samplers = samplers.size();
    if (total_used_samplers < trigger_gc_samplers) {
        return;
    }
    bool pressured = false;
    bool aggresive = false;
    u64 ticks_to_destroy = 0;
    size_t num_deletions = 0;

    const auto configure = [&](bool allow_aggressive) {
        pressured = total_used_samplers >= pressure_gc_samplers;
        aggresive = allow_aggressive && total_used_samplers >= critical_gc_samplers;
        ticks_to_destroy = aggresive ? 160 : pressured ? 80 : 16;
        ticks_to_destroy = std::min(ticks_to_destroy, gc_tick);
        num_deletions = aggresive ? 40 : pressured ? 20 : 10;
    };
    const auto clean_up = [&](Sampler& sampler) {
        if (num_deletions == 0) {
            return true;
        }
        --num_deletions;
        sampler_lru_cache.Free(sampler);
        samplers.erase(sampler.hash);
        const auto sampler_id = slot_samplers.GetSlotId(sampler);
        slot_samplers.Erase(sampler_id);
        return false;
    };

    // Try to remove anything old enough and not high priority.
    configure(false);
    sampler_lru_cache.ForEachItemBelow(gc_tick - ticks_to_destroy, clean_up);

    if (total_used_samplers >= critical_gc_samplers) {
        // If we are still over the critical limit, run an aggressive GC
        configure(true);
        sampler_lru_cache.ForEachItemBelow(gc_tick - ticks_to_destroy, clean_up);
    }
}

void TextureCache::RunGarbageCollector() {
    GarbageCollectImages();
    GarbageCollectSamplers();
    ++gc_tick;
    if (Common::D1Lot3::g_enabled) [[unlikely]] {
        Common::D1Lot3::Images().LogIfDue(
            Common::D1Lot3::Now(), total_used_memory, critical_gc_memory,
            [](u32 format) { return vk::to_string(vk::Format(format)); });
    }
}

void TextureCache::TouchImage(Image& image) {
    image_lru_cache.Touch(image, gc_tick);
}

void TextureCache::DeleteImage(ImageId image_id) {
    Image& image = slot_images[image_id];
    ASSERT_MSG(image.IsUntracked(), "Image was not untracked");
    ASSERT_MSG(False(image.flags & ImageFlagBits::Registered), "Image was not unregistered");

    // Remove any registered meta areas.
    const auto& meta_info = image.info.meta_info;
    if (meta_info.cmask_addr) {
        UnregisterMeta(meta_info.cmask_addr, image.image_uid);
    }
    if (meta_info.fmask_addr) {
        UnregisterMeta(meta_info.fmask_addr, image.image_uid);
    }
    if (meta_info.htile_addr) {
        UnregisterMeta(meta_info.htile_addr, image.image_uid);
    }

    {
        std::unique_lock lk{download_images_mutex};
        if (download_images.contains(image_id)) {
            download_images.erase(image_id);
        }
    }

    // Reclaim image and any image views it references.
    scheduler.DeferOperation([this, image_id] {
        Image& image = slot_images[image_id];
        for (auto& backing : image.backing_images) {
            for (const ImageViewId image_view_id : backing.image_view_ids) {
                slot_image_views.Erase(image_view_id);
            }
        }
        slot_images.Erase(image_id);
    });
}

} // namespace VideoCore
