// SPDX-License-Identifier: GPL-2.0-or-later
// d1native - provider list for the Mac FSR 3 library. The DLL's ffx_provider.cpp
// also registers the FSR 2, frame generation and swapchain providers and needs
// d3d12.h; this build carries the FSR 3 upscale provider only. It also holds the
// shader blob lookup the VK backend reads (AMD's ffx_shader_blobs.cpp serves the
// offline compiled tables; ours reads the glslang compiled fsr3_blobs.cpp).
#include <ffx_api/ffx_api.hpp>
#include <ffx_api/ffx_api_types.h>
#include <FidelityFX/host/ffx_types.h>
#include <ffx_shader_blobs.h>

#include <string.h>

#include "ffx_provider.h"
#include "ffx_provider_fsr3upscale.h"
#include "fsr3_blobs.h"

static ffxProvider* const providers[] = {
    &ffxProvider_FSR3Upscale::Instance,
};

// the VK backend sets this frame-generation hook in its interface table; we
// offer no frame generation on the Mac, so the symbol only reports it is not
// implemented (the swapchain side of SDK 1.1.4 is left out of the build)
struct FfxFrameGenerationConfig;
extern "C" FfxErrorCode ffxSetFrameGenerationConfigToSwapchainVK(FfxFrameGenerationConfig const*)
{
    return FFX_ERROR_INCOMPLETE_INTERFACE;
}

const ffxProvider* GetffxProvider(ffxStructType_t descType, uint64_t overrideId, void* device)
{
    (void)device;
    if (overrideId)
    {
        for (size_t i = 0; i < _countof(providers); ++i)
        {
            if (providers[i]->GetId() == overrideId && providers[i]->CanProvide(descType))
                return providers[i];
        }
        return nullptr;
    }
    for (size_t i = 0; i < _countof(providers); ++i)
    {
        if (providers[i]->CanProvide(descType))
            return providers[i];
    }
    return nullptr;
}

const ffxProvider* GetAssociatedProvider(ffxContext* context)
{
    const InternalContextHeader* hdr = (const InternalContextHeader*)(*context);
    return hdr->provider;
}

#ifdef __linux__
// Graphics cards of every kind: does this one do what the shaders use (their OpCapability) and AMD's code takes for granted?
#include <vulkan/vulkan.h>
static bool runs_on(void* device)
{
    struct Device { VkDevice device; VkPhysicalDevice pd; PFN_vkGetDeviceProcAddr get; };  // VkDeviceContext in ../../src/ffx_api.h
    VkPhysicalDevice pd = static_cast<Device*>(device)->pd;
    VkPhysicalDeviceFeatures f = {};
    VkPhysicalDeviceSubgroupProperties sub = {VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_SUBGROUP_PROPERTIES};
    VkPhysicalDeviceProperties2 p = {VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_PROPERTIES_2, &sub};
    vkGetPhysicalDeviceFeatures(pd, &f);
    vkGetPhysicalDeviceProperties2(pd, &p);
    return f.shaderStorageImageExtendedFormats && f.shaderStorageImageWriteWithoutFormat &&
           (sub.supportedStages & VK_SHADER_STAGE_COMPUTE_BIT) && (sub.supportedOperations & VK_SUBGROUP_FEATURE_QUAD_BIT);
}
#else
static bool runs_on(void*) { return true; }
#endif

uint64_t GetProviderCount(ffxStructType_t descType, void* device)
{
    return GetProviderVersions(descType, device, UINT64_MAX, nullptr, nullptr);
}

uint64_t GetProviderVersions(ffxStructType_t descType, void* device, uint64_t capacity, uint64_t* versionIds, const char** versionNames)
{
    uint64_t count = 0;
    if (device && !runs_on(device))
        return 0;
    for (size_t i = 0; i < _countof(providers); ++i)
    {
        if (count >= capacity)
            break;
        if (providers[i]->CanProvide(descType))
        {
            if (versionIds)
                versionIds[count] = providers[i]->GetId();
            if (versionNames)
                versionNames[count] = providers[i]->GetVersionName();
            count++;
        }
    }
    return count;
}

// The tables are wave 32 and 32 bit only; the component also sets these two
// permutation bits (FORCE_WAVE64, ALLOW_FP16), which select no shader here.
static const uint32_t kMaskedPermutationBits = (1u << 6) | (1u << 7);

FfxErrorCode ffxGetPermutationBlobByIndex(FfxEffect effectId,
    FfxPass passId,
    FfxBindStage bindStage,
    uint32_t permutationOptions,
    FfxShaderBlob* outBlob)
{
    (void)effectId;
    (void)bindStage;
    if (!outBlob)
        return FFX_ERROR_INVALID_POINTER;
    permutationOptions &= ~kMaskedPermutationBits;
    for (uint32_t i = 0; i < fsr3UpscalerBlobCount; ++i)
    {
        if (fsr3UpscalerBlobs[i].pass == passId && fsr3UpscalerBlobs[i].options == permutationOptions)
        {
            memcpy(outBlob, fsr3UpscalerBlobs[i].blob, sizeof(FfxShaderBlob));
            return FFX_OK;
        }
    }
    return FFX_ERROR_INVALID_ARGUMENT;
}

FfxErrorCode ffxIsWave64(FfxEffect effectId, uint32_t permutationOptions, bool& isWave64)
{
    (void)effectId;
    (void)permutationOptions;
    isWave64 = false;
    return FFX_OK;
}
