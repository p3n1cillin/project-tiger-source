// SPDX-License-Identifier: GPL-2.0-or-later
// d1native - picture test for build/fsr3/libd1fsr3.dylib (AMD's FSR 3.1.4 behind
// the ffx_api 1.1.4 interface): the 4 ffx functions resolve, an upscale context
// can be created, and 8 dispatches upscale a synthetic frame (two flat colours
// with an edge at the middle) 640x360 to 1280x720. The output is checked for
// NaN, for the quarter means, and for the edge position. Without Vulkan it
// skips (the dylib is still loaded).
#include <dlfcn.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#include <vulkan/vulkan.h>
#include <ffx_api/ffx_api.h>
#include <ffx_api/ffx_upscale.h>
#include <ffx_api/vk/ffx_api_vk.h>

typedef ffxReturnCode_t (*PfnCreateContext)(ffxContext*, ffxCreateContextDescHeader*, const ffxAllocationCallbacks*);
typedef ffxReturnCode_t (*PfnDestroyContext)(ffxContext*, const ffxAllocationCallbacks*);
typedef ffxReturnCode_t (*PfnQuery)(ffxContext*, ffxQueryDescHeader*);
typedef ffxReturnCode_t (*PfnDispatch)(ffxContext*, const ffxDispatchDescHeader*);

static void* s_vulkan;

static void die(const char* what, ffxReturnCode_t rc)
{
    fprintf(stderr, "fsr3_mac_test: %s failed with 0x%x\n", what, rc);
    exit(1);
}

// DEBUG_CHECKING's message callback
static void msg(uint32_t type, const wchar_t* m)
{
    printf("fsr3 message %u: %ls\n", type, m);
}

static float hf(uint16_t h)  // IEEE half to float
{
    uint32_t sign = (uint32_t)(h & 0x8000) << 16, exp = (h >> 10) & 0x1f, man = h & 0x3ff, bits;
    if (!exp) bits = sign;  // zero (denormals are rounded away)
    else if (exp == 31) bits = sign | 0x7f800000u | (man << 13);
    else bits = sign | ((exp - 15 + 127) << 23) | (man << 13);
    float f; memcpy(&f, &bits, 4); return f;
}

static uint16_t fh(float f)  // float to IEEE half
{
    uint32_t x; memcpy(&x, &f, 4);
    uint32_t sign = (x >> 16) & 0x8000;
    int e = (int)((x >> 23) & 0xff) - 127 + 15;
    uint32_t man = x & 0x7fffff;
    if (e >= 31) return (uint16_t)(sign | 0x7c00);
    if (e <= 0) return (uint16_t)sign;
    return (uint16_t)(sign | ((uint32_t)e << 10) | (man >> 13));
}

struct Img { VkImage img; VkDeviceMemory mem; };

static VkImageMemoryBarrier ibar(VkImage img, VkImageLayout from, VkImageLayout to)
{
    VkImageMemoryBarrier b = { VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER, NULL,
        VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT | VK_ACCESS_TRANSFER_READ_BIT | VK_ACCESS_TRANSFER_WRITE_BIT,
        VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT | VK_ACCESS_TRANSFER_READ_BIT | VK_ACCESS_TRANSFER_WRITE_BIT,
        from, to, VK_QUEUE_FAMILY_IGNORED, VK_QUEUE_FAMILY_IGNORED, img,
        { VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1 } };
    return b;
}

int main(void)
{
    // the log is a pipe: lose nothing on a crash
    setvbuf(stdout, NULL, _IONBF, 0);

    // the driver the game uses, before the loader opens (only if unset)
    if (!getenv("VK_DRIVER_FILES")) {
        const char* home = getenv("HOME");
        if (home) {
            char path[512];
            snprintf(path, sizeof path, "%s/ProjectTiger-emulateur-test/natif/emu/kosmickrisp_mesa_icd.json", home);
            if (access(path, R_OK) == 0) setenv("VK_DRIVER_FILES", path, 0);
        }
    }

    void* lib = dlopen("build/fsr3/libd1fsr3.dylib", RTLD_NOW | RTLD_LOCAL);
    if (!lib) {
        fprintf(stderr, "fsr3_mac_test: dlopen failed: %s\n", dlerror());
        return 1;
    }

    PfnCreateContext     ffxCreateContext  = (PfnCreateContext)dlsym(lib, "ffxCreateContext");
    PfnDestroyContext    ffxDestroyContext = (PfnDestroyContext)dlsym(lib, "ffxDestroyContext");
    PfnQuery             ffxQuery          = (PfnQuery)dlsym(lib, "ffxQuery");
    PfnDispatch          ffxDispatch       = (PfnDispatch)dlsym(lib, "ffxDispatch");
    if (!ffxCreateContext || !ffxDestroyContext || !ffxQuery || !ffxDispatch) {
        fprintf(stderr, "fsr3_mac_test: missing ffx functions\n");
        return 1;
    }

    // the dylib links no loader: it gets this one through d1fsr3_set_vulkan
    const char* names[] = {"/opt/homebrew/lib/libvulkan.1.dylib", "/opt/homebrew/lib/libMoltenVK.dylib",
                           "libvulkan.1.dylib", "libMoltenVK.dylib", NULL};
    for (const char** p = names; *p; p++) {
        s_vulkan = dlopen(*p, RTLD_NOW | RTLD_LOCAL);
        if (s_vulkan)
            break;
    }
    if (!s_vulkan) {
        printf("skipped: no Vulkan loader\n");
        return 0;
    }

    PFN_vkGetInstanceProcAddr vkGetInstanceProcAddr = (PFN_vkGetInstanceProcAddr)dlsym(s_vulkan, "vkGetInstanceProcAddr");
    if (!vkGetInstanceProcAddr) {
        printf("skipped: no vkGetInstanceProcAddr\n");
        return 0;
    }
#define VK_LOAD(inst, name) ((PFN_##name)vkGetInstanceProcAddr(inst, #name))
    // vkGetInstanceProcAddr(NULL) only hands over the instance-independent
    // functions; the rest comes from the created instance
    PFN_vkCreateInstance vkCreateInstance = VK_LOAD(VK_NULL_HANDLE, vkCreateInstance);
    if (!vkCreateInstance) {
        printf("skipped: no vkCreateInstance\n");
        return 0;
    }

    VkInstance instance;
    VkApplicationInfo app = { VK_STRUCTURE_TYPE_APPLICATION_INFO, NULL, "d1fsr3test", 0, NULL, 0, VK_API_VERSION_1_3 };
    VkInstanceCreateInfo ici = { VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO, NULL, 0, &app, 0, NULL, 0, NULL };
    if (vkCreateInstance(&ici, NULL, &instance) != VK_SUCCESS) {
        printf("skipped: vkCreateInstance failed\n");
        return 0;
    }

    PFN_vkEnumeratePhysicalDevices     vkEnumeratePhysicalDevices     = VK_LOAD(instance, vkEnumeratePhysicalDevices);
    PFN_vkGetPhysicalDeviceProperties  vkGetPhysicalDeviceProperties  = VK_LOAD(instance, vkGetPhysicalDeviceProperties);
    PFN_vkGetPhysicalDeviceQueueFamilyProperties vkGetPhysicalDeviceQueueFamilyProperties = VK_LOAD(instance, vkGetPhysicalDeviceQueueFamilyProperties);
    PFN_vkGetPhysicalDeviceFeatures2   vkGetPhysicalDeviceFeatures2   = VK_LOAD(instance, vkGetPhysicalDeviceFeatures2);
    PFN_vkGetPhysicalDeviceMemoryProperties vkGetPhysicalDeviceMemoryProperties = VK_LOAD(instance, vkGetPhysicalDeviceMemoryProperties);
    PFN_vkEnumerateDeviceExtensionProperties vkEnumerateDeviceExtensionProperties = VK_LOAD(instance, vkEnumerateDeviceExtensionProperties);
    PFN_vkCreateDevice                 vkCreateDevice                 = VK_LOAD(instance, vkCreateDevice);
    PFN_vkGetDeviceProcAddr            vkGetDeviceProcAddr            = VK_LOAD(instance, vkGetDeviceProcAddr);
    PFN_vkDestroyDevice                vkDestroyDevice                = VK_LOAD(instance, vkDestroyDevice);
    PFN_vkDestroyInstance              vkDestroyInstance              = VK_LOAD(instance, vkDestroyInstance);
    if (!vkEnumeratePhysicalDevices || !vkCreateDevice || !vkGetPhysicalDeviceFeatures2 || !vkGetPhysicalDeviceMemoryProperties) {
        printf("skipped: incomplete instance functions\n");
        return 0;
    }
    printf("instance ok\n");

    uint32_t nphys = 0;
    if (vkEnumeratePhysicalDevices(instance, &nphys, NULL) != VK_SUCCESS || nphys == 0) {
        printf("skipped: no Vulkan device\n");
        return 0;
    }
    VkPhysicalDevice* phys = (VkPhysicalDevice*)malloc(nphys * sizeof(VkPhysicalDevice));
    vkEnumeratePhysicalDevices(instance, &nphys, phys);

    // a queue family with graphics, for the device the backend description hands over
    VkPhysicalDevice chosen = VK_NULL_HANDLE;
    uint32_t graphicsFamily = 0;
    for (uint32_t i = 0; i < nphys && !chosen; i++) {
        uint32_t nq = 0;
        vkGetPhysicalDeviceQueueFamilyProperties(phys[i], &nq, NULL);
        VkQueueFamilyProperties* qf = (VkQueueFamilyProperties*)malloc(nq * sizeof(VkQueueFamilyProperties));
        vkGetPhysicalDeviceQueueFamilyProperties(phys[i], &nq, qf);
        for (uint32_t q = 0; q < nq; q++) {
            if (qf[q].queueFlags & VK_QUEUE_GRAPHICS_BIT) {
                chosen = phys[i];
                graphicsFamily = q;
                break;
            }
        }
        free(qf);
    }
    free(phys);
    if (!chosen) {
        printf("skipped: no Vulkan device\n");
        return 0;
    }

    VkPhysicalDeviceProperties props;
    vkGetPhysicalDeviceProperties(chosen, &props);
    printf("device ok\n");

    // what d1_up_features in upscale.c asks the shaders to have: the same
    // feature chain, enabled as the device reports it
    VkPhysicalDeviceVulkan13Features f13 = { VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_3_FEATURES };
    VkPhysicalDeviceVulkan12Features f12 = { VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_2_FEATURES, &f13 };
    VkPhysicalDeviceVulkan11Features f11 = { VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_1_FEATURES, &f12 };
    VkPhysicalDeviceFeatures2 f2 = { VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_FEATURES_2, &f11 };
    vkGetPhysicalDeviceFeatures2(chosen, &f2);
#define ON(to, what) to.what = to.what || VK_TRUE
    ON(f2.features, shaderInt16);
    ON(f2.features, shaderInt64);
    ON(f2.features, shaderImageGatherExtended);
    ON(f2.features, shaderStorageImageReadWithoutFormat);
    ON(f2.features, shaderStorageImageWriteWithoutFormat);
    ON(f2.features, shaderStorageImageExtendedFormats);
    ON(f2.features, shaderUniformBufferArrayDynamicIndexing);
    ON(f2.features, shaderSampledImageArrayDynamicIndexing);
    ON(f2.features, shaderStorageBufferArrayDynamicIndexing);
    ON(f2.features, shaderStorageImageArrayDynamicIndexing);
    ON(f11, storageBuffer16BitAccess);
    ON(f11, uniformAndStorageBuffer16BitAccess);
    ON(f11, variablePointersStorageBuffer);
    ON(f11, variablePointers);
    ON(f12, storageBuffer8BitAccess);
    ON(f12, uniformAndStorageBuffer8BitAccess);
    ON(f12, shaderFloat16);
    ON(f12, shaderInt8);
    ON(f12, scalarBlockLayout);
    ON(f12, vulkanMemoryModel);
    ON(f12, vulkanMemoryModelDeviceScope);
    ON(f12, shaderSubgroupExtendedTypes);
    ON(f12, descriptorIndexing);
    ON(f12, descriptorBindingPartiallyBound);
    ON(f12, runtimeDescriptorArray);
    ON(f12, shaderStorageBufferArrayNonUniformIndexing);
    ON(f13, subgroupSizeControl);
    ON(f13, computeFullSubgroups);
    ON(f13, synchronization2);
    ON(f13, shaderIntegerDotProduct);
    ON(f13, shaderDemoteToHelperInvocation);
    ON(f13, maintenance4);
#undef ON

    // the extensions the shaders may use, only as the device has them
    uint32_t next = 0;
    const char* ext[8] = {0};
    const char* want[] = { "VK_KHR_cooperative_matrix", "VK_EXT_shader_float8",
                           "VK_KHR_compute_shader_derivatives", "VK_EXT_cooperative_matrix_maintenance1", NULL };
    uint32_t nhave = 0;
    vkEnumerateDeviceExtensionProperties(chosen, NULL, &nhave, NULL);
    if (nhave) {
        VkExtensionProperties* have = (VkExtensionProperties*)malloc(nhave * sizeof(VkExtensionProperties));
        vkEnumerateDeviceExtensionProperties(chosen, NULL, &nhave, have);
        for (const char** w = want; *w && next < 8; w++)
            for (uint32_t i = 0; i < nhave; i++)
                if (!strcmp(have[i].extensionName, *w)) { ext[next++] = *w; break; }
        free(have);
    }

    float prio = 1.0f;
    VkDeviceQueueCreateInfo qci = { VK_STRUCTURE_TYPE_DEVICE_QUEUE_CREATE_INFO, NULL, 0, graphicsFamily, 1, &prio };
    VkDeviceCreateInfo dci = { VK_STRUCTURE_TYPE_DEVICE_CREATE_INFO, &f11, 0, 1, &qci, 0, NULL, next, ext, NULL };
    VkDevice device;
    if (vkCreateDevice(chosen, &dci, NULL, &device) != VK_SUCCESS) {
        printf("skipped: no Vulkan device with the shader features\n");
        return 0;
    }
#define VK_DEV(name) ((PFN_##name)vkGetDeviceProcAddr(device, #name))
    PFN_vkGetDeviceQueue            vkGetDeviceQueue            = VK_DEV(vkGetDeviceQueue);
    PFN_vkCreateImage               vkCreateImage               = VK_DEV(vkCreateImage);
    PFN_vkDestroyImage              vkDestroyImage              = VK_DEV(vkDestroyImage);
    PFN_vkGetImageMemoryRequirements vkGetImageMemoryRequirements = VK_DEV(vkGetImageMemoryRequirements);
    PFN_vkAllocateMemory            vkAllocateMemory            = VK_DEV(vkAllocateMemory);
    PFN_vkFreeMemory                vkFreeMemory                = VK_DEV(vkFreeMemory);
    PFN_vkBindImageMemory           vkBindImageMemory           = VK_DEV(vkBindImageMemory);
    PFN_vkCreateBuffer              vkCreateBuffer              = VK_DEV(vkCreateBuffer);
    PFN_vkDestroyBuffer             vkDestroyBuffer             = VK_DEV(vkDestroyBuffer);
    PFN_vkGetBufferMemoryRequirements vkGetBufferMemoryRequirements = VK_DEV(vkGetBufferMemoryRequirements);
    PFN_vkBindBufferMemory          vkBindBufferMemory          = VK_DEV(vkBindBufferMemory);
    PFN_vkMapMemory                 vkMapMemory                 = VK_DEV(vkMapMemory);
    PFN_vkUnmapMemory               vkUnmapMemory               = VK_DEV(vkUnmapMemory);
    PFN_vkCreateCommandPool         vkCreateCommandPool         = VK_DEV(vkCreateCommandPool);
    PFN_vkDestroyCommandPool        vkDestroyCommandPool        = VK_DEV(vkDestroyCommandPool);
    PFN_vkAllocateCommandBuffers    vkAllocateCommandBuffers    = VK_DEV(vkAllocateCommandBuffers);
    PFN_vkResetCommandBuffer        vkResetCommandBuffer        = VK_DEV(vkResetCommandBuffer);
    PFN_vkBeginCommandBuffer        vkBeginCommandBuffer        = VK_DEV(vkBeginCommandBuffer);
    PFN_vkEndCommandBuffer          vkEndCommandBuffer          = VK_DEV(vkEndCommandBuffer);
    PFN_vkCmdPipelineBarrier        vkCmdPipelineBarrier        = VK_DEV(vkCmdPipelineBarrier);
    PFN_vkCmdClearColorImage        vkCmdClearColorImage        = VK_DEV(vkCmdClearColorImage);
    PFN_vkCmdCopyBufferToImage      vkCmdCopyBufferToImage      = VK_DEV(vkCmdCopyBufferToImage);
    PFN_vkCmdCopyImageToBuffer      vkCmdCopyImageToBuffer      = VK_DEV(vkCmdCopyImageToBuffer);
    PFN_vkCmdResetQueryPool         vkCmdResetQueryPool         = VK_DEV(vkCmdResetQueryPool);
    PFN_vkCmdWriteTimestamp         vkCmdWriteTimestamp         = VK_DEV(vkCmdWriteTimestamp);
    PFN_vkCreateQueryPool           vkCreateQueryPool           = VK_DEV(vkCreateQueryPool);
    PFN_vkDestroyQueryPool          vkDestroyQueryPool          = VK_DEV(vkDestroyQueryPool);
    PFN_vkGetQueryPoolResults       vkGetQueryPoolResults       = VK_DEV(vkGetQueryPoolResults);
    PFN_vkQueueSubmit               vkQueueSubmit               = VK_DEV(vkQueueSubmit);
    PFN_vkQueueWaitIdle             vkQueueWaitIdle             = VK_DEV(vkQueueWaitIdle);

    // version query: the provider must answer with at least one version
    uint64_t count = 0;
    ffxQueryDescGetVersions qd = {
        { FFX_API_QUERY_DESC_TYPE_GET_VERSIONS, NULL }, FFX_API_EFFECT_ID_UPSCALE, NULL, &count, NULL, NULL
    };
    ffxReturnCode_t rc = ffxQuery(NULL, (ffxQueryDescHeader*)&qd);
    if (rc != FFX_API_RETURN_OK || count == 0)
        die("version query", rc);
    printf("versions ok\n");

    void (*d1fsr3_set_vulkan)(PFN_vkGetInstanceProcAddr, VkInstance) =
        (void (*)(PFN_vkGetInstanceProcAddr, VkInstance))dlsym(lib, "d1fsr3_set_vulkan");
    if (!d1fsr3_set_vulkan)
        die("d1fsr3_set_vulkan missing", 0);
    d1fsr3_set_vulkan(vkGetInstanceProcAddr, instance);

    // upscale context: the game's flags, 640x360 rendered to 1280x720
    ffxCreateBackendVKDesc backend = {
        { FFX_API_CREATE_CONTEXT_DESC_TYPE_BACKEND_VK, NULL }, device, chosen, NULL /* the library's own, through d1fsr3_set_vulkan */
    };
    ffxCreateContextDescUpscale up = {
        { FFX_API_CREATE_CONTEXT_DESC_TYPE_UPSCALE, &backend.header },
        FFX_UPSCALE_ENABLE_DEPTH_INVERTED | FFX_UPSCALE_ENABLE_AUTO_EXPOSURE |
        FFX_UPSCALE_ENABLE_HIGH_DYNAMIC_RANGE | FFX_UPSCALE_ENABLE_DEBUG_CHECKING,
        { 640, 360 }, { 1280, 720 }, msg
    };
    ffxContext context = NULL;
    rc = ffxCreateContext(&context, &up.header, NULL);
    if (rc != FFX_API_RETURN_OK)
        die("context create", rc);
    printf("context ok\n");

    // the 4 pictures, all VK_IMAGE_LAYOUT_GENERAL once filled
    VkQueue queue;
    vkGetDeviceQueue(device, graphicsFamily, 0, &queue);
    VkPhysicalDeviceMemoryProperties mp;
    vkGetPhysicalDeviceMemoryProperties(chosen, &mp);
#define MEM_TYPE(req, want) ({ uint32_t t = UINT32_MAX; for (uint32_t i = 0; i < mp.memoryTypeCount; i++) \
        if (((req).memoryTypeBits & (1u << i)) && (mp.memoryTypes[i].propertyFlags & (want)) == (want)) { t = i; break; } t; })

    VkImageCreateInfo ici2 = { VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO };
    ici2.imageType = VK_IMAGE_TYPE_2D;
    ici2.mipLevels = ici2.arrayLayers = 1;
    ici2.tiling = VK_IMAGE_TILING_OPTIMAL;
    ici2.initialLayout = VK_IMAGE_LAYOUT_UNDEFINED;
    ici2.usage = VK_IMAGE_USAGE_STORAGE_BIT | VK_IMAGE_USAGE_SAMPLED_BIT | VK_IMAGE_USAGE_TRANSFER_SRC_BIT | VK_IMAGE_USAGE_TRANSFER_DST_BIT;
    ici2.samples = VK_SAMPLE_COUNT_1_BIT;
    ici2.sharingMode = VK_SHARING_MODE_EXCLUSIVE;

    struct { VkImage img; VkDeviceMemory mem; } imgs[4];
    VkFormat fmts[4]; uint32_t ws[4], hs[4];
    fmts[0] = VK_FORMAT_R16G16B16A16_SFLOAT; ws[0] = 640; hs[0] = 360;
    fmts[1] = VK_FORMAT_R32_SFLOAT;          ws[1] = 640; hs[1] = 360;
    fmts[2] = VK_FORMAT_R16G16_SFLOAT;       ws[2] = 640; hs[2] = 360;
    fmts[3] = VK_FORMAT_R16G16B16A16_SFLOAT; ws[3] = 1280; hs[3] = 720;
    for (int i = 0; i < 4; i++) {
        ici2.format = fmts[i];
        ici2.extent = (VkExtent3D){ ws[i], hs[i], 1 };
        if (vkCreateImage(device, &ici2, NULL, &imgs[i].img) != VK_SUCCESS)
            die("image create", (ffxReturnCode_t)1);
        VkMemoryRequirements req;
        vkGetImageMemoryRequirements(device, imgs[i].img, &req);
        uint32_t t = MEM_TYPE(req, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT);
        VkMemoryAllocateInfo ai = { VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO, NULL, req.size, t };
        if (t == UINT32_MAX || vkAllocateMemory(device, &ai, NULL, &imgs[i].mem) != VK_SUCCESS)
            die("image memory", (ffxReturnCode_t)1);
        vkBindImageMemory(device, imgs[i].img, imgs[i].mem, 0);
    }

    // a staging buffer for the colour, a host buffer for the readback
    VkBufferCreateInfo bci = { VK_STRUCTURE_TYPE_BUFFER_CREATE_INFO, NULL, 0,
        640 * 360 * 8, VK_BUFFER_USAGE_TRANSFER_SRC_BIT, VK_SHARING_MODE_EXCLUSIVE, 0 };
    VkBuffer staging;
    if (vkCreateBuffer(device, &bci, NULL, &staging) != VK_SUCCESS)
        die("staging buffer", (ffxReturnCode_t)1);
    bci.size = 1280 * 720 * 8;
    bci.usage = VK_BUFFER_USAGE_TRANSFER_DST_BIT;
    VkBuffer readback;
    if (vkCreateBuffer(device, &bci, NULL, &readback) != VK_SUCCESS)
        die("readback buffer", (ffxReturnCode_t)1);
    VkDeviceMemory smem = VK_NULL_HANDLE, rmem = VK_NULL_HANDLE;
    {
        VkMemoryRequirements req;
        vkGetBufferMemoryRequirements(device, staging, &req);
        uint32_t t = MEM_TYPE(req, VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT);
        VkMemoryAllocateInfo ai = { VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO, NULL, req.size, t };
        if (t == UINT32_MAX || vkAllocateMemory(device, &ai, NULL, &smem) != VK_SUCCESS)
            die("staging memory", (ffxReturnCode_t)1);
        vkBindBufferMemory(device, staging, smem, 0);
        vkGetBufferMemoryRequirements(device, readback, &req);
        t = MEM_TYPE(req, VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT);
        ai.allocationSize = req.size; ai.memoryTypeIndex = t;
        if (t == UINT32_MAX || vkAllocateMemory(device, &ai, NULL, &rmem) != VK_SUCCESS)
            die("readback memory", (ffxReturnCode_t)1);
        vkBindBufferMemory(device, readback, rmem, 0);
        uint8_t* p;
        if (vkMapMemory(device, smem, 0, VK_WHOLE_SIZE, 0, (void**)&p) != VK_SUCCESS)
            die("staging map", (ffxReturnCode_t)1);
        for (uint32_t y = 0; y < 360; y++)
            for (uint32_t x = 0; x < 640; x++) {
                uint16_t* px = (uint16_t*)(p + y * 640 * 8 + x * 8);
                px[0] = fh(x < 320 ? 0.8f : 0.1f);
                px[1] = fh(x < 320 ? 0.2f : 0.3f);
                px[2] = fh(x < 320 ? 0.1f : 0.9f);
                px[3] = fh(1.0f);
            }
        vkUnmapMemory(device, smem);
    }

    VkCommandPoolCreateInfo pci = { VK_STRUCTURE_TYPE_COMMAND_POOL_CREATE_INFO, NULL, 0, graphicsFamily };
    VkCommandPool pool;
    if (vkCreateCommandPool(device, &pci, NULL, &pool) != VK_SUCCESS)
        die("command pool", (ffxReturnCode_t)1);
    VkCommandBufferAllocateInfo cai = { VK_STRUCTURE_TYPE_COMMAND_BUFFER_ALLOCATE_INFO, NULL, pool, VK_COMMAND_BUFFER_LEVEL_PRIMARY, 1 };
    VkCommandBuffer cb;
    if (vkAllocateCommandBuffers(device, &cai, &cb) != VK_SUCCESS)
        die("command buffer", (ffxReturnCode_t)1);

    VkQueryPoolCreateInfo qpi = { VK_STRUCTURE_TYPE_QUERY_POOL_CREATE_INFO, NULL, 0, VK_QUERY_TYPE_TIMESTAMP, 16, 0 };
    VkQueryPool qpool = VK_NULL_HANDLE;
    if (vkCreateQueryPool(device, &qpi, NULL, &qpool) != VK_SUCCESS)
        qpool = VK_NULL_HANDLE;  // the time is left out when the device has no timestamps

    // the library's jitter sequence (jitter cancellation is off, as in the game)
    int32_t phase = 0;
    struct ffxQueryDescUpscaleGetJitterPhaseCount pc = {
        { FFX_API_QUERY_DESC_TYPE_UPSCALE_GETJITTERPHASECOUNT, NULL }, 640, 1280, &phase };
    ffxQuery(&context, (ffxQueryDescHeader*)&pc);
    if (phase <= 0) phase = 1;
    float jx = 0, jy = 0;
    struct ffxQueryDescUpscaleGetJitterOffset jo = {
        { FFX_API_QUERY_DESC_TYPE_UPSCALE_GETJITTEROFFSET, NULL }, 0, phase, &jx, &jy };
    ffxQuery(&context, (ffxQueryDescHeader*)&jo);

    VkImageSubresourceRange range = { VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1 };
    VkBufferImageCopy bcopy = { 0, 0, 0, { VK_IMAGE_ASPECT_COLOR_BIT, 0, 0, 1 }, { 0, 0, 0 }, { 1280, 720, 1 } };

    for (int i = 0; i < 8; i++) {
        vkResetCommandBuffer(cb, 0);
        VkCommandBufferBeginInfo bi = { VK_STRUCTURE_TYPE_COMMAND_BUFFER_BEGIN_INFO, NULL, VK_COMMAND_BUFFER_USAGE_ONE_TIME_SUBMIT_BIT, NULL };
        if (vkBeginCommandBuffer(cb, &bi) != VK_SUCCESS)
            die("begin", (ffxReturnCode_t)1);
        if (i == 0) {
            VkImageMemoryBarrier togen[4];
            for (int k = 0; k < 4; k++) togen[k] = ibar(imgs[k].img, VK_IMAGE_LAYOUT_UNDEFINED, VK_IMAGE_LAYOUT_GENERAL);
            vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, 0, 0, NULL, 0, NULL, 4, togen);
            float half[4] = { 0.5f, 0.5f, 0.5f, 0.5f };
            vkCmdClearColorImage(cb, imgs[1].img, VK_IMAGE_LAYOUT_GENERAL, (VkClearColorValue*)half, 1, &range);
            float zero[4] = { 0, 0, 0, 0 };
            vkCmdClearColorImage(cb, imgs[2].img, VK_IMAGE_LAYOUT_GENERAL, (VkClearColorValue*)zero, 1, &range);
            vkCmdClearColorImage(cb, imgs[3].img, VK_IMAGE_LAYOUT_GENERAL, (VkClearColorValue*)zero, 1, &range);
            VkImageMemoryBarrier dst = ibar(imgs[0].img, VK_IMAGE_LAYOUT_GENERAL, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL);
            vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, VK_PIPELINE_STAGE_TRANSFER_BIT, 0, 0, NULL, 0, NULL, 1, &dst);
            VkBufferImageCopy ccopy = { 0, 0, 0, { VK_IMAGE_ASPECT_COLOR_BIT, 0, 0, 1 }, { 0, 0, 0 }, { 640, 360, 1 } };
            vkCmdCopyBufferToImage(cb, staging, imgs[0].img, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, 1, &ccopy);
            VkImageMemoryBarrier back = ibar(imgs[0].img, VK_IMAGE_LAYOUT_TRANSFER_DST_OPTIMAL, VK_IMAGE_LAYOUT_GENERAL);
            vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, 0, 0, NULL, 0, NULL, 1, &back);
            if (qpool) vkCmdResetQueryPool(cb, qpool, 0, 16);
        }
        if (qpool) vkCmdWriteTimestamp(cb, VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT, qpool, 2 * i);

        // one dispatch, the same fields as d1_up_run() in upscale.c
        struct ffxDispatchDescUpscale d;
        memset(&d, 0, sizeof d);
        d.header.type = FFX_API_DISPATCH_DESC_TYPE_UPSCALE;
        d.commandList = cb;
        d.color = (struct FfxApiResource){ (void*)imgs[0].img,
            { FFX_API_RESOURCE_TYPE_TEXTURE2D, FFX_API_SURFACE_FORMAT_R16G16B16A16_FLOAT, 640, 360, 1, 1, 0, FFX_API_RESOURCE_USAGE_READ_ONLY },
            FFX_API_RESOURCE_STATE_COMMON };
        d.depth = (struct FfxApiResource){ (void*)imgs[1].img,
            { FFX_API_RESOURCE_TYPE_TEXTURE2D, FFX_API_SURFACE_FORMAT_R32_FLOAT, 640, 360, 1, 1, 0, FFX_API_RESOURCE_USAGE_READ_ONLY | FFX_API_RESOURCE_USAGE_DEPTHTARGET },
            FFX_API_RESOURCE_STATE_COMMON };
        d.motionVectors = (struct FfxApiResource){ (void*)imgs[2].img,
            { FFX_API_RESOURCE_TYPE_TEXTURE2D, FFX_API_SURFACE_FORMAT_R16G16_FLOAT, 640, 360, 1, 1, 0, FFX_API_RESOURCE_USAGE_READ_ONLY },
            FFX_API_RESOURCE_STATE_COMMON };
        d.output = (struct FfxApiResource){ (void*)imgs[3].img,
            { FFX_API_RESOURCE_TYPE_TEXTURE2D, FFX_API_SURFACE_FORMAT_R16G16B16A16_FLOAT, 1280, 720, 1, 1, 0, FFX_API_RESOURCE_USAGE_UAV },
            FFX_API_RESOURCE_STATE_UNORDERED_ACCESS };
        jo.index = i % phase;
        ffxQuery(&context, (ffxQueryDescHeader*)&jo);
        d.jitterOffset = (struct FfxApiFloatCoords2D){ jx, jy };
        d.motionVectorScale = (struct FfxApiFloatCoords2D){ 1, 1 };
        d.renderSize = (struct FfxApiDimensions2D){ 640, 360 };
        d.upscaleSize = (struct FfxApiDimensions2D){ 1280, 720 };
        d.frameTimeDelta = 16.6f;
        d.preExposure = 1;
        d.reset = i == 0;
        d.cameraNear = 0.1f;
        d.cameraFar = 1000.0f;
        d.cameraFovAngleVertical = 1.0f;
        d.viewSpaceToMetersFactor = 1;
        rc = ffxDispatch(&context, &d.header);
        if (rc != FFX_API_RETURN_OK)
            die("dispatch", rc);
        if (qpool) vkCmdWriteTimestamp(cb, VK_PIPELINE_STAGE_BOTTOM_OF_PIPE_BIT, qpool, 2 * i + 1);
        if (i == 7) {
            VkImageMemoryBarrier src = ibar(imgs[3].img, VK_IMAGE_LAYOUT_GENERAL, VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL);
            vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, VK_PIPELINE_STAGE_TRANSFER_BIT, 0, 0, NULL, 0, NULL, 1, &src);
            vkCmdCopyImageToBuffer(cb, imgs[3].img, VK_IMAGE_LAYOUT_TRANSFER_SRC_OPTIMAL, readback, 1, &bcopy);
        }
        if (vkEndCommandBuffer(cb) != VK_SUCCESS)
            die("end", (ffxReturnCode_t)1);
        VkSubmitInfo si = { VK_STRUCTURE_TYPE_SUBMIT_INFO, NULL, 0, NULL, NULL, 1, &cb, 0, NULL };
        if (vkQueueSubmit(queue, 1, &si, VK_NULL_HANDLE) != VK_SUCCESS)
            die("submit", (ffxReturnCode_t)1);
        vkQueueWaitIdle(queue);
        printf("dispatch %d ok (jitter %+.3f, %+.3f)\n", i, jx, jy);
    }

    uint64_t ticks[16] = {0};
    float period = props.limits.timestampPeriod;
    int have_time = qpool &&
        vkGetQueryPoolResults(device, qpool, 0, 16, sizeof ticks, ticks, sizeof(uint64_t), VK_QUERY_RESULT_64_BIT) == VK_SUCCESS;
    if (have_time)
        for (int i = 0; i < 8; i++)
            printf("dispatch %d: %.3f ms\n", i, (double)(ticks[2 * i + 1] - ticks[2 * i]) * period / 1e6);

    // the checks
    uint8_t* base;
    if (vkMapMemory(device, rmem, 0, VK_WHOLE_SIZE, 0, (void**)&base) != VK_SUCCESS)
        die("readback map", (ffxReturnCode_t)1);
    double sl[3] = { 0 }, sr[3] = { 0 };
    uint32_t nl = 0, nr = 0, nan = 0, edge_sum = 0, edge_rows = 0;
    for (uint32_t y = 0; y < 720; y++) {
        const uint16_t* row = (const uint16_t*)(base + y * 1280 * 8);
        uint32_t e = UINT32_MAX;
        for (uint32_t x = 0; x < 1280; x++) {
            float r = hf(row[x * 4 + 0]), g = hf(row[x * 4 + 1]), b = hf(row[x * 4 + 2]);
            if (isnan(r) || isnan(g) || isnan(b)) nan++;
            if (x < 320) { sl[0] += r; sl[1] += g; sl[2] += b; nl++; }
            if (x >= 960) { sr[0] += r; sr[1] += g; sr[2] += b; nr++; }
            if (x >= 560 && x <= 720 && e == UINT32_MAX) {
                float dl = fabsf(r - 0.8f) + fabsf(g - 0.2f) + fabsf(b - 0.1f);
                float dr = fabsf(r - 0.1f) + fabsf(g - 0.3f) + fabsf(b - 0.9f);
                if (dr < dl) e = x;
            }
        }
        if (e != UINT32_MAX) { edge_sum += e; edge_rows++; }
    }
    vkUnmapMemory(device, rmem);
    float ml[3] = { (float)(sl[0] / nl), (float)(sl[1] / nl), (float)(sl[2] / nl) };
    float mr[3] = { (float)(sr[0] / nr), (float)(sr[1] / nr), (float)(sr[2] / nr) };
    float mean_edge = edge_rows ? (float)edge_sum / edge_rows : -1.0f;
    printf("left quarter mean: (%.4f, %.4f, %.4f)\n", ml[0], ml[1], ml[2]);
    printf("right quarter mean: (%.4f, %.4f, %.4f)\n", mr[0], mr[1], mr[2]);
    printf("edge at x = %.1f (rows %u), NaN pixels: %u\n", mean_edge, edge_rows, nan);

    int bad = 0;
    if (nan) { printf("FAIL: %u NaN pixels\n", nan); bad = 1; }
    const float wl[3] = { 0.8f, 0.2f, 0.1f }, wr[3] = { 0.1f, 0.3f, 0.9f };
    for (int c = 0; c < 3; c++) {
        if (fabsf(ml[c] - wl[c]) > 0.05f) { printf("FAIL: left channel %d off by %.4f\n", c, fabsf(ml[c] - wl[c])); bad = 1; }
        if (fabsf(mr[c] - wr[c]) > 0.05f) { printf("FAIL: right channel %d off by %.4f\n", c, fabsf(mr[c] - wr[c])); bad = 1; }
    }
    if (edge_rows == 0 || fabsf(mean_edge - 640.0f) > 8.0f) { printf("FAIL: edge at %.1f, not within 8 of 640\n", mean_edge); bad = 1; }

    if (qpool) vkDestroyQueryPool(device, qpool, NULL);
    vkDestroyCommandPool(device, pool, NULL);
    vkDestroyBuffer(device, staging, NULL);
    vkDestroyBuffer(device, readback, NULL);
    vkFreeMemory(device, smem, NULL);
    vkFreeMemory(device, rmem, NULL);
    for (int i = 0; i < 4; i++) {
        vkDestroyImage(device, imgs[i].img, NULL);
        vkFreeMemory(device, imgs[i].mem, NULL);
    }
    rc = ffxDestroyContext(&context, NULL);
    if (rc != FFX_API_RETURN_OK)
        die("context destroy", rc);
    vkDestroyDevice(device, NULL);
    vkDestroyInstance(instance, NULL);
    if (bad) return 1;
    printf("passed (%s, %llu version%s)\n", props.deviceName, (unsigned long long)count, count == 1 ? "" : "s");
    return 0;
}
