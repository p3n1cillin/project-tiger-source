// SPDX-License-Identifier: GPL-2.0-or-later
// d1native - the Vulkan functions AMD's backend calls by name (ffx_vk.cpp). The game loads its Vulkan
// at run time, so there is nothing to link: they go through the vkGetInstanceProcAddr the game gives
// with d1fsr3_set_vulkan, which must come before the first ffxCreateContext.
#include <string.h>
#include <vulkan/vulkan.h>

static PFN_vkGetInstanceProcAddr g_get;
static VkInstance g_instance;

extern "C" __attribute__((visibility("default"))) void d1fsr3_set_vulkan(PFN_vkGetInstanceProcAddr get, VkInstance instance)
{
    g_get = get;
    g_instance = instance;
}

#define FN(name) ((PFN_##name)g_get(g_instance, #name))

extern "C" {
VkResult vkCreateBuffer(VkDevice d, const VkBufferCreateInfo* i, const VkAllocationCallbacks* a, VkBuffer* b)
{
    return FN(vkCreateBuffer)(d, i, a, b);
}
VkResult vkEnumerateDeviceExtensionProperties(VkPhysicalDevice p, const char* layer, uint32_t* n, VkExtensionProperties* e)
{
    return FN(vkEnumerateDeviceExtensionProperties)(p, layer, n, e);
}
// The backend asks for ...2KHR names when the driver has the extension, whether or not the device was made with it, and calls
// the null it gets. Those are core since Vulkan 1.1: the name without KHR answers. Used when ffxCreateBackendVKDesc has no
// vkDeviceProcAddr, so callers leave it NULL.
PFN_vkVoidFunction vkGetDeviceProcAddr(VkDevice d, const char* name)
{
    PFN_vkGetDeviceProcAddr get = FN(vkGetDeviceProcAddr);
    PFN_vkVoidFunction f = get(d, name);
    size_t n = strlen(name);
    char core[96];
    if (!f && n > 3 && n < sizeof core && !strcmp(name + n - 3, "KHR"))
    {
        memcpy(core, name, n - 3);
        core[n - 3] = 0;
        f = get(d, core);
    }
    return f;
}
void vkGetPhysicalDeviceFeatures(VkPhysicalDevice p, VkPhysicalDeviceFeatures* f) { FN(vkGetPhysicalDeviceFeatures)(p, f); }
void vkGetPhysicalDeviceFeatures2(VkPhysicalDevice p, VkPhysicalDeviceFeatures2* f) { FN(vkGetPhysicalDeviceFeatures2)(p, f); }
void vkGetPhysicalDeviceMemoryProperties(VkPhysicalDevice p, VkPhysicalDeviceMemoryProperties* m)
{
    FN(vkGetPhysicalDeviceMemoryProperties)(p, m);
}
void vkGetPhysicalDeviceProperties(VkPhysicalDevice p, VkPhysicalDeviceProperties* o) { FN(vkGetPhysicalDeviceProperties)(p, o); }
void vkGetPhysicalDeviceProperties2(VkPhysicalDevice p, VkPhysicalDeviceProperties2* o)
{
    FN(vkGetPhysicalDeviceProperties2)(p, o);
}
}
