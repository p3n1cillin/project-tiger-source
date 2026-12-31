// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: temporal upscaling. The renderer gives the small picture, its depth, how it moved and the frame's jitter; what makes the
// large picture of them can be exchanged. Here it is AMD's FSR SDK: FSR 3.1 for every card, FSR 4 for those AMD supports.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#if !defined VK_NO_PROTOTYPES && !defined VULKAN_H_
#define VK_NO_PROTOTYPES  // as vk_int.h
#endif
#include <vulkan/vulkan.h>
#include "d1.h"
#include "settings.h"  // D1_UP_*

// Before the device is made: which device extensions and features the upscalers want. 0: their DLLs aren't there, and nothing changes.
int d1_up_present(void);
typedef struct {
    // what the device has; d1_up_features asks for all of it that the card knows
    VkPhysicalDeviceCooperativeMatrixFeaturesKHR coop;
    // by number, because older headers don't have them: VK_EXT_shader_float8, VK_KHR_compute_shader_derivatives, VK_EXT_cooperative_matrix_maintenance1
    struct { VkStructureType type; void* next; VkBool32 float8, coop; } float8;
    struct { VkStructureType type; void* next; VkBool32 quads, linear; } slopes;
    struct { VkStructureType type; void* next; VkBool32 properties2, reductions, conversions, per_element, coordinate; } coop1;
} D1UpFeatures;
// Adds to en (whose Vulkan 1.1, 1.2 and 1.3 parts must be in its chain already) and to ext, at most room of them. How many were added.
uint32_t d1_up_features(VkPhysicalDevice pd, PFN_vkGetPhysicalDeviceFeatures2 get, const VkExtensionProperties* have, uint32_t nhave,
                        VkPhysicalDeviceFeatures2* en, VkPhysicalDeviceVulkan11Features* e11, VkPhysicalDeviceVulkan12Features* e12,
                        VkPhysicalDeviceVulkan13Features* e13, D1UpFeatures* f, const char** ext, uint32_t room);

// With the device: loads them and asks which versions run on this card.
void d1_up_start(VkInstance inst, VkDevice dev, VkPhysicalDevice pd, PFN_vkGetDeviceProcAddr gdpa);
#ifdef __APPLE__
void d1_up_set_vulkan(PFN_vkGetInstanceProcAddr get, VkInstance inst);  // before the first ffxQuery/ffxCreateContext
#endif
int d1_up_can(int kind);           // 0: not on this card, or not here at all
const char* d1_up_why(int kind);   // in a few words, for the log
const char* d1_up_version(int kind);

typedef struct { VkImage img; VkFormat fmt; uint32_t w, h; } D1UpImage;  // all in VK_IMAGE_LAYOUT_GENERAL, before and after
enum { D1_UP_LIGHT, D1_UP_LINEAR, D1_UP_SCREEN };
typedef struct {
    D1UpImage color, depth, motion, mask, out;  // mask: may have no image. motion: pixels of the small picture, from here to where it was
    uint32_t w, h, W, H;   // the part of the images in use; the large picture's size
    float jitter[2];       // as d1_up_jitter gave it
    float near, far;       // far 0: endless
    float fov;             // up and down, radians
    float ms;              // since the last frame
    float sharp;           // 0 (none) to 1
    int colour;            // D1_UP_LIGHT: linear, above 1 too; D1_UP_LINEAR: linear, 0 to 1 (what an sRGB image reads as); D1_UP_SCREEN: as it goes to the screen
    int reset;             // nothing before this frame belongs to it
} D1UpFrame;
int d1_up_run(int kind, VkCommandBuffer cb, const D1UpFrame* f);  // 1: recorded. The caller sees to the barriers around it
// MetalFX, where the driver has it (macOS): the whole of src to the whole of dst, both 8 bits a channel, in VK_IMAGE_LAYOUT_GENERAL, their barriers recorded
typedef bool (*D1MetalFx)(VkCommandBuffer cb, VkImage src, VkImage dst);
D1MetalFx d1_up_metalfx(void);
void d1_up_metalfx_failed(void);
void d1_up_stop(void);    // the device is idle: gives everything back

// Intel's XeSS (upscale_xess.c), behind the same calls
int d1_xess_present(void);
// Adds what it wants of the device to en's chain and to ext, which has next of room already. How many were added
uint32_t d1_xess_device(VkInstance inst, VkPhysicalDevice pd, const VkExtensionProperties* have, uint32_t nhave, VkPhysicalDeviceFeatures2* en,
                        const char** ext, uint32_t next, uint32_t room);
void d1_xess_start(VkInstance inst, VkPhysicalDevice pd, VkDevice dev, PFN_vkGetDeviceProcAddr gdpa);
int d1_xess_can(void);
const char* d1_xess_why(void);
const char* d1_xess_version(void);
int d1_xess_run(VkCommandBuffer cb, const D1UpFrame* f);
void d1_xess_stop(void);

// The picture's shift in frame n, in its own pixels, -0.5 to 0.5: Halton 2, 3, as FSR wants it. The projection moves by 2 x / w and -2 y / h.
void d1_up_jitter(uint32_t n, uint32_t w, uint32_t W, float out[2]);
float d1_up_mip_bias(uint32_t w, uint32_t W);
