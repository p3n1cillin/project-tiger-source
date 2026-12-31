// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: temporal upscaling through Intel's XeSS (libxess.dll, SDK 3.0.2), which runs on the cards of every maker.
//
// Only the few names used here are written down, after Intel's published interface (github.com/intel/xess, inc/xess). The DLL lies beside the
// program and is loaded when it is there; without it nothing changes. It says itself what it wants of the Vulkan device.
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#undef near
#undef far
#endif
#include "upscale.h"

#include <stdio.h>
#include <string.h>

#include "d1.h"

typedef struct { uint16_t major, minor, patch, reserved; } XeVersion;
typedef struct { uint32_t x, y; } Xe2;
typedef struct { VkImageView view; VkImage img; VkImageSubresourceRange range; VkFormat fmt; uint32_t w, h; } XeImage;
typedef struct {
    XeImage color, motion, depth, exposure, mask, out;
    float jx, jy, exposure_scale;
    uint32_t reset, w, h;
    Xe2 color_at, motion_at, depth_at, mask_at, reserved, out_at;
} XeRun;
typedef struct {
    Xe2 out;
    int quality;
    uint32_t flags, create_node, see_node;
    VkDeviceMemory buffers;
    uint64_t buffers_at;
    VkDeviceMemory textures;
    uint64_t textures_at;
    VkPipelineCache cache;
} XeInit;
_Static_assert(sizeof(XeImage) == 48 && sizeof(XeRun) == 6 * 48 + 72 && sizeof(XeInit) == 64, "as in xess_vk.h");
enum { XE_FASTEST = 100, XE_PERFORMANCE, XE_BALANCED, XE_QUALITY, XE_ULTRA, XE_ULTRA_PLUS, XE_AA };
enum { XE_INVERTED_DEPTH = 1 << 1, XE_LDR = 1 << 6 };

#ifdef _WIN32
static struct {
    int tried, kept;
    HMODULE lib;
    int32_t (*version)(XeVersion*);
    int32_t (*extensions)(VkInstance, VkPhysicalDevice, uint32_t*, const char* const**);
    int32_t (*features)(VkInstance, VkPhysicalDevice, void**);
    int32_t (*create)(VkInstance, VkPhysicalDevice, VkDevice, void**);
    int32_t (*init)(void*, const XeInit*);
    int32_t (*run)(void*, VkCommandBuffer, const XeRun*);
    int32_t (*destroy)(void*);
    VkDevice dev;
    PFN_vkCreateImageView view;
    PFN_vkDestroyImageView unview;
    PFN_vkCmdPipelineBarrier barrier;
    PFN_vkDeviceWaitIdle idle;
    void* ctx;
    uint32_t W, H, at;
    int quality, colour;
    // the pictures' views: the game goes round a few of them. One that hasn't been asked for in a while goes
    struct { VkImage img; VkFormat fmt; VkImageView v; uint32_t used; } views[24];
    char name[32];
    const char* why;
} X = {.why = "libxess.dll isn't beside the program"};

static int load(void) {
    if (X.tried) return X.lib != NULL;
    X.tried = 1;
    wchar_t path[1100];
    DWORD n = GetModuleFileNameW(NULL, path, 1024);
    while (n && path[n - 1] != L'\\') n--;
    if (!n || n >= 1023) return 0;
    wcscpy(path + n, L"libxess.dll");  // only the program's own folder
    if (GetFileAttributesW(path) == INVALID_FILE_ATTRIBUTES) return 0;
    HMODULE m = LoadLibraryExW(path, NULL, LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (!m) { X.why = "libxess.dll is there but doesn't load"; d1_log("[up] %s (error %lu)", X.why, (unsigned long)GetLastError()); return 0; }
#define GET(to, name) if (!(*(FARPROC*)&X.to = GetProcAddress(m, name))) { X.why = "libxess.dll lacks a function"; d1_log("[up] libxess.dll lacks %s: not used", name); return 0; }
    GET(version, "xessGetVersion")
    GET(extensions, "xessVKGetRequiredDeviceExtensions")
    GET(features, "xessVKGetRequiredDeviceFeatures")
    GET(create, "xessVKCreateContext")
    GET(init, "xessVKInit")
    GET(run, "xessVKExecute")
    GET(destroy, "xessDestroyContext")
#undef GET
    X.lib = m;
    return 1;
}
int d1_xess_present(void) { return load(); }

uint32_t d1_xess_device(VkInstance inst, VkPhysicalDevice pd, const VkExtensionProperties* have, uint32_t nhave, VkPhysicalDeviceFeatures2* en,
                        const char** ext, uint32_t next, uint32_t room) {
    if (!load()) return 0;
    uint32_t n = 0, added = 0;
    const char* const* want = NULL;
    X.why = "this graphics card or its driver lacks what XeSS needs";
    if (X.extensions(inst, pd, &n, &want) < 0) return 0;
    for (uint32_t i = 0; i < n; i++) {
        uint32_t k = 0;
        while (k < nhave && strcmp(have[k].extensionName, want[i])) k++;
        if (k == nhave) { d1_log("[up] XeSS is not offered: this card has no %s", want[i]); return 0; }
    }
    for (uint32_t i = 0; i < n; i++) {
        uint32_t k = 0;
        while (k < next + added && strcmp(ext[k], want[i])) k++;
        if (k < next + added) continue;
        if (next + added >= room) return 0;
        ext[next + added++] = want[i];
    }
    void* chain = en;
    if (X.features(inst, pd, &chain) < 0 || chain != en) { d1_log("[up] XeSS is not offered: %s", X.why); return 0; }
    X.kept = 1;
    return added;
}

void d1_xess_start(VkInstance inst, VkPhysicalDevice pd, VkDevice dev, PFN_vkGetDeviceProcAddr gdpa) {
    if (!X.kept) return;
    X.dev = dev;
    X.view = (PFN_vkCreateImageView)gdpa(dev, "vkCreateImageView");
    X.unview = (PFN_vkDestroyImageView)gdpa(dev, "vkDestroyImageView");
    X.barrier = (PFN_vkCmdPipelineBarrier)gdpa(dev, "vkCmdPipelineBarrier");
    X.idle = (PFN_vkDeviceWaitIdle)gdpa(dev, "vkDeviceWaitIdle");
    int32_t r = X.create(inst, pd, dev, &X.ctx);
    if (r < 0 || !X.ctx) {
        X.ctx = NULL;
        d1_log("[up] XeSS is not offered: it doesn't take this graphics card (%d)", r);
        return;
    }
    XeVersion v = {0};
    X.version(&v);
    snprintf(X.name, sizeof X.name, "%u.%u.%u", v.major, v.minor, v.patch);
    X.why = NULL;
    d1_log("[up] XeSS %s is ready", X.name);
}
int d1_xess_can(void) { return X.ctx && !X.why; }
const char* d1_xess_why(void) { return X.why ? X.why : ""; }
const char* d1_xess_version(void) { return X.name; }

static void give_up(const char* what, int32_t r) {  // the next best goes on (d1_upscale_kind)
    d1_log("[up] XeSS is not used any more: %s (%d)", what, r);
    X.why = what;
}
static int image(const D1UpImage* i, XeImage* to) {
    const VkImageAspectFlags a = i->fmt == VK_FORMAT_D32_SFLOAT || i->fmt == VK_FORMAT_D32_SFLOAT_S8_UINT ? VK_IMAGE_ASPECT_DEPTH_BIT : VK_IMAGE_ASPECT_COLOR_BIT;
    const VkImageSubresourceRange range = {a, 0, 1, 0, 1};
    int at = 0;
    for (int k = 0; k < 24; k++) {
        if (X.views[k].v && X.views[k].img == i->img && X.views[k].fmt == i->fmt) { at = k; goto have; }
        if (X.at - X.views[k].used > X.at - X.views[at].used || (!X.views[k].v && X.views[at].v)) at = k;
    }
    if (X.views[at].v) {
        if (X.at - X.views[at].used < 8) return 0;
        X.unview(X.dev, X.views[at].v, NULL);
        X.views[at].v = VK_NULL_HANDLE;
    }
    const VkImageViewCreateInfo ci = {VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO, NULL, 0, i->img, VK_IMAGE_VIEW_TYPE_2D, i->fmt, {0}, range};
    if (X.view(X.dev, &ci, NULL, &X.views[at].v)) return 0;
    X.views[at].img = i->img;
    X.views[at].fmt = i->fmt;
have:
    X.views[at].used = X.at;
    *to = (XeImage){X.views[at].v, i->img, range, i->fmt, i->w, i->h};
    return 1;
}
static void turn(VkCommandBuffer cb, const XeImage* const* i, int n, int back) {  // it reads from another layout than ours
    VkImageMemoryBarrier b[3];
    for (int k = 0; k < n; k++) {
        VkImageSubresourceRange r = i[k]->range;
        if (i[k]->fmt == VK_FORMAT_D32_SFLOAT_S8_UINT) r.aspectMask |= VK_IMAGE_ASPECT_STENCIL_BIT;
        b[k] = (VkImageMemoryBarrier){VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER, NULL, VK_ACCESS_MEMORY_WRITE_BIT, VK_ACCESS_MEMORY_READ_BIT | VK_ACCESS_MEMORY_WRITE_BIT,
                                      back ? VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL : VK_IMAGE_LAYOUT_GENERAL, back ? VK_IMAGE_LAYOUT_GENERAL : VK_IMAGE_LAYOUT_SHADER_READ_ONLY_OPTIMAL,
                                      VK_QUEUE_FAMILY_IGNORED, VK_QUEUE_FAMILY_IGNORED, i[k]->img, r};
    }
    X.barrier(cb, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, 0, 0, NULL, 0, NULL, (uint32_t)n, b);
}
int d1_xess_run(VkCommandBuffer cb, const D1UpFrame* f) {
    if (!d1_xess_can()) return 0;
    X.at++;
    // which of its settings fits how much smaller the picture is
    const float by = (float)f->H / (float)f->h;
    const int q = by < 1.01f ? XE_AA : by < 1.4f ? XE_ULTRA_PLUS : by < 1.6f ? XE_ULTRA : by < 1.85f ? XE_QUALITY : by < 2.15f ? XE_BALANCED : by < 2.65f ? XE_PERFORMANCE : XE_FASTEST;
    int fresh = 0;
    if (X.W != f->W || X.H != f->H || X.quality != q || X.colour != f->colour) {
        X.idle(X.dev);  // shortcut: the game waits here once for each change of size, as for FSR (#2342)
        const XeInit in = {.out = {f->W, f->H}, .quality = q, .flags = XE_INVERTED_DEPTH | (f->colour == D1_UP_LIGHT ? 0 : XE_LDR)};
        int32_t r = X.init(X.ctx, &in);
        if (r < 0) { give_up("it doesn't take this size", r); return 0; }
        X.W = f->W; X.H = f->H; X.quality = q; X.colour = f->colour;
        fresh = 1;
        d1_log("[up] XeSS %s: %ux%u to %ux%u (setting %d)", X.name, f->w, f->h, f->W, f->H, q);
    }
    XeRun run = {.jx = f->jitter[0], .jy = f->jitter[1], .exposure_scale = 1, .reset = f->reset || fresh, .w = f->w, .h = f->h};
    if (!image(&f->color, &run.color) || !image(&f->depth, &run.depth) || !image(&f->motion, &run.motion) || !image(&f->out, &run.out)) {
        give_up("a picture couldn't be handed over", 0);
        return 0;
    }
    const XeImage* const in[3] = {&run.color, &run.depth, &run.motion};
    turn(cb, in, 3, 0);
    int32_t r = X.run(X.ctx, cb, &run);
    turn(cb, in, 3, 1);
    if (r < 0) { give_up("it stopped", r); return 0; }
    return 1;
}
void d1_xess_stop(void) {
    if (X.ctx) X.destroy(X.ctx);
    X.ctx = NULL;
    for (int k = 0; k < 24; k++)
        if (X.views[k].v) { X.unview(X.dev, X.views[k].v, NULL); X.views[k].v = VK_NULL_HANDLE; }
}
#else  // Intel has it for Windows only
int d1_xess_present(void) { return 0; }
uint32_t d1_xess_device(VkInstance inst, VkPhysicalDevice pd, const VkExtensionProperties* have, uint32_t nhave, VkPhysicalDeviceFeatures2* en,
                        const char** ext, uint32_t next, uint32_t room) {
    (void)inst; (void)pd; (void)have; (void)nhave; (void)en; (void)ext; (void)next; (void)room;
    return 0;
}
void d1_xess_start(VkInstance inst, VkPhysicalDevice pd, VkDevice dev, PFN_vkGetDeviceProcAddr gdpa) { (void)inst; (void)pd; (void)dev; (void)gdpa; }
int d1_xess_can(void) { return 0; }
const char* d1_xess_why(void) { return "Intel has it for Windows only"; }
const char* d1_xess_version(void) { return ""; }
int d1_xess_run(VkCommandBuffer cb, const D1UpFrame* f) { (void)cb; (void)f; return 0; }
void d1_xess_stop(void) {}
#endif
