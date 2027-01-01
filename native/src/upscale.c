// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: temporal upscaling through AMD's FSR SDK 2.4 (ffx_api.h).
//
// Its two signed DLLs lie beside the program: amd_fidelityfx_loader_vk.dll and amd_fidelityfx_upscaler_vk.dll. They are loaded when they are
// there and never needed. The second one holds FSR 4 and FSR 3.1, and decides itself which of them runs on a card; the graphics driver may
// offer a newer FSR 4 in its place. Nothing of that is overridden: what d1_up_can says is what AMD's own list says.
//
// On the Mac and on Linux it is one library, libd1fsr3, made from AMD's source of FSR 3.1.4, with the same functions.
//
// The DLL asks the card, not the device, what its shaders may use. So the device has to be made with those features on (d1_up_features).
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#undef near
#undef far
#endif
#ifndef _WIN32
#include <dlfcn.h>
#include <unistd.h>
#ifdef __APPLE__
#include <mach-o/dyld.h>
#define LIB "libd1fsr3.dylib"
#else
#define LIB "libd1fsr3.so"
#endif
#endif
#include "upscale.h"

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "d1.h"
#include "ffx_api.h"

void d1_up_jitter(uint32_t n, uint32_t w, uint32_t W, float out[2]) {
    float r = w ? (float)W / (float)w : 1;
    uint32_t phases = (uint32_t)(8 * r * r);
    if (phases < 1) phases = 1;
    static const uint32_t base[2] = {2, 3};
    for (int k = 0; k < 2; k++) {
        float f = 1, v = 0;
        for (uint32_t i = n % phases + 1; i; i /= base[k]) { f /= (float)base[k]; v += f * (float)(i % base[k]); }
        out[k] = v - 0.5f;
    }
}
float d1_up_mip_bias(uint32_t w, uint32_t W) { return w && W > w ? log2f((float)w / (float)W) - 1.0f : 0; }

static struct {
    int tried;
    void* lib;
    PfnFfxCreateContext create;
    PfnFfxDestroyContext destroy;
    PfnFfxQuery query;
    PfnFfxDispatch dispatch;
    VkDeviceContext dev;
    struct { uint64_t id; char version[32]; const char* why; } k[D1_UP_KINDS];
    void (*set_vulkan)(PFN_vkGetInstanceProcAddr, VkInstance);
    // the one in use. Two frames may still be on the graphics card when it is made again, so the old one goes later.
    ffxContext ctx;
    int kind, colour;
    uint32_t w, h, W, H;
    ffxContext old[4];
    uint32_t old_at[4], frame;
} U;

#ifdef _WIN32
static int load(void) {
    if (U.tried) return U.lib != NULL;
    U.tried = 1;
    // only from the program's own folder: whatever else calls itself that on this PC isn't meant
    static const wchar_t* const names[2] = {L"amd_fidelityfx_upscaler_vk.dll", L"amd_fidelityfx_loader_vk.dll"};
    wchar_t dir[1024], path[1200];
    DWORD n = GetModuleFileNameW(NULL, dir, 1024);
    while (n && dir[n - 1] != L'\\') n--;
    if (!n || n >= 1023) return 0;
    dir[n] = 0;
    HMODULE m = NULL;
    for (int i = 0; i < 2; i++) {
        wcscpy(path, dir);
        wcscat(path, names[i]);
        if (GetFileAttributesW(path) == INVALID_FILE_ATTRIBUTES) return 0;
    }
    m = LoadLibraryExW(path, NULL, LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (!m) { d1_log("[up] amd_fidelityfx_loader_vk.dll is there but doesn't load (error %lu)", (unsigned long)GetLastError()); return 0; }
    U.create = (PfnFfxCreateContext)(void*)GetProcAddress(m, "ffxCreateContext");
    U.destroy = (PfnFfxDestroyContext)(void*)GetProcAddress(m, "ffxDestroyContext");
    U.query = (PfnFfxQuery)(void*)GetProcAddress(m, "ffxQuery");
    U.dispatch = (PfnFfxDispatch)(void*)GetProcAddress(m, "ffxDispatch");
    if (!U.create || !U.destroy || !U.query || !U.dispatch) { d1_log("[up] amd_fidelityfx_loader_vk.dll lacks a function: not used"); return 0; }
    U.lib = m;
    return 1;
}
#else
static int load_from(const char* path) {
    if (access(path, F_OK)) { d1_log("[up] " LIB " isn't beside the program: no FSR 3.1"); return 0; }
    void* m = dlopen(path, RTLD_NOW | RTLD_LOCAL);
    if (!m) { d1_log("[up] " LIB " not loaded: %s", dlerror()); return 0; }
    U.create = (PfnFfxCreateContext)(void*)dlsym(m, "ffxCreateContext");
    U.destroy = (PfnFfxDestroyContext)(void*)dlsym(m, "ffxDestroyContext");
    U.query = (PfnFfxQuery)(void*)dlsym(m, "ffxQuery");
    U.dispatch = (PfnFfxDispatch)(void*)dlsym(m, "ffxDispatch");
    U.set_vulkan = (void (*)(PFN_vkGetInstanceProcAddr, VkInstance))dlsym(m, "d1fsr3_set_vulkan");
    if (!U.create || !U.destroy || !U.query || !U.dispatch || !U.set_vulkan) { d1_log("[up] " LIB " lacks a function: not used"); return 0; }
    U.lib = m;
    return 1;
}
static int load(void) {
    if (U.tried) return U.lib != NULL;
    U.tried = 1;
    // only from the program's own folder: our build of the SDK's FSR 3.1
    char dir[1024] = "", path[1100];
#ifdef __APPLE__
    uint32_t n = sizeof dir;
    if (_NSGetExecutablePath(dir, &n) != 0) return 0;
#else
    if (readlink("/proc/self/exe", dir, sizeof dir - 1) < 0) return 0;
#endif
    char* last = strrchr(dir, '/');
    if (!last) return 0;
    last[1] = 0;
    snprintf(path, sizeof path, "%s" LIB, dir);
    return load_from(path);
}
#endif
int d1_up_present(void) { return load() + d1_xess_present(); }

static int has(const VkExtensionProperties* e, uint32_t n, const char* name) {
    for (uint32_t i = 0; i < n; i++) if (!strcmp(e[i].extensionName, name)) return 1;
    return 0;
}
uint32_t d1_up_features(VkPhysicalDevice pd, PFN_vkGetPhysicalDeviceFeatures2 get, const VkExtensionProperties* have, uint32_t nhave,
                        VkPhysicalDeviceFeatures2* en, VkPhysicalDeviceVulkan11Features* e11, VkPhysicalDeviceVulkan12Features* e12,
                        VkPhysicalDeviceVulkan13Features* e13, D1UpFeatures* f, const char** ext, uint32_t room) {
    VkPhysicalDeviceVulkan13Features h13 = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_3_FEATURES};
    VkPhysicalDeviceVulkan12Features h12 = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_2_FEATURES, .pNext = &h13};
    VkPhysicalDeviceVulkan11Features h11 = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_1_FEATURES, .pNext = &h12};
    VkPhysicalDeviceFeatures2 h = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_FEATURES_2, .pNext = &h11};
    int coop = has(have, nhave, "VK_KHR_cooperative_matrix"), f8 = has(have, nhave, "VK_EXT_shader_float8"), slopes = has(have, nhave, "VK_KHR_compute_shader_derivatives");
    int coop1 = has(have, nhave, "VK_EXT_cooperative_matrix_maintenance1");
#ifdef __linux__
    coop = f8 = slopes = coop1 = 0;  // for FSR 4
#endif
    memset(f, 0, sizeof *f);
    f->coop.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_COOPERATIVE_MATRIX_FEATURES_KHR;
    f->float8.type = (VkStructureType)1000567000;
    f->slopes.type = (VkStructureType)1000201000;
    f->coop1.type = (VkStructureType)1000659000;
    if (coop) { f->coop.pNext = h.pNext; h.pNext = &f->coop; }
    if (f8) { f->float8.next = h.pNext; h.pNext = &f->float8; }
    if (slopes) { f->slopes.next = h.pNext; h.pNext = &f->slopes; }
    if (coop1) { f->coop1.next = h.pNext; h.pNext = &f->coop1; }
    get(pd, &h);
#define ON(to, from, what) to->what = to->what || from.what
    ON((&en->features), h.features, shaderInt16);
    ON((&en->features), h.features, shaderInt64);
    ON((&en->features), h.features, shaderImageGatherExtended);
    ON((&en->features), h.features, shaderStorageImageReadWithoutFormat);
    ON((&en->features), h.features, shaderStorageImageWriteWithoutFormat);
    ON((&en->features), h.features, shaderStorageImageExtendedFormats);
    ON((&en->features), h.features, shaderUniformBufferArrayDynamicIndexing);
    ON((&en->features), h.features, shaderSampledImageArrayDynamicIndexing);
    ON((&en->features), h.features, shaderStorageBufferArrayDynamicIndexing);
    ON((&en->features), h.features, shaderStorageImageArrayDynamicIndexing);
    ON(e11, h11, storageBuffer16BitAccess);
    ON(e11, h11, uniformAndStorageBuffer16BitAccess);
    ON(e11, h11, variablePointersStorageBuffer);
    ON(e11, h11, variablePointers);
    ON(e12, h12, storageBuffer8BitAccess);
    ON(e12, h12, uniformAndStorageBuffer8BitAccess);
    ON(e12, h12, shaderFloat16);
    ON(e12, h12, shaderInt8);
    ON(e12, h12, scalarBlockLayout);
    ON(e12, h12, vulkanMemoryModel);
    ON(e12, h12, vulkanMemoryModelDeviceScope);
    ON(e12, h12, shaderSubgroupExtendedTypes);
    ON(e12, h12, descriptorIndexing);
    ON(e12, h12, descriptorBindingPartiallyBound);
    ON(e12, h12, runtimeDescriptorArray);
    ON(e12, h12, shaderStorageBufferArrayNonUniformIndexing);
#ifdef __linux__
    ON(e12, h12, separateDepthStencilLayouts);  // SDK 1.1.4 moves the depth of a depth and stencil image by itself
#endif
    ON(e13, h13, subgroupSizeControl);
    ON(e13, h13, computeFullSubgroups);
    ON(e13, h13, synchronization2);
    ON(e13, h13, shaderIntegerDotProduct);
    ON(e13, h13, shaderDemoteToHelperInvocation);
    ON(e13, h13, maintenance4);
#undef ON
    uint32_t n = 0;
    f->coop.cooperativeMatrixRobustBufferAccess = 0;
    if (coop && f->coop.cooperativeMatrix && n < room) { ext[n++] = "VK_KHR_cooperative_matrix"; f->coop.pNext = en->pNext; en->pNext = &f->coop; }
    if (f8 && f->float8.float8 && f->float8.coop && n < room) { ext[n++] = "VK_EXT_shader_float8"; f->float8.next = en->pNext; en->pNext = &f->float8; }
    if (slopes && f->slopes.linear && n < room) { ext[n++] = "VK_KHR_compute_shader_derivatives"; f->slopes.next = en->pNext; en->pNext = &f->slopes; }
    if (coop && f->coop.cooperativeMatrix && coop1 && f->coop1.conversions && n < room) { ext[n++] = "VK_EXT_cooperative_matrix_maintenance1"; f->coop1.next = en->pNext; en->pNext = &f->coop1; }
    return n;
}

static const char* said(ffxReturnCode_t r) {
    static const char* const s[] = {"ok", "an error", "an unknown request", "an error of the graphics driver", "nothing for this card", "no memory", "a wrong value", "too old for it"};
    return r < sizeof s / sizeof *s ? s[r] : "an unknown answer";
}

// Which of the two a version is. Its number has the FSR version in 31 bits: 9 for the first figure, 10 for the second, 12 for the third.
static int kind_of(uint64_t id) {
    uint32_t major = (uint32_t)(id & 0x7FFFFFFF) >> 22;
    return major == 4 ? D1_UP_FSR4 : major == 3 ? D1_UP_FSR3 : -1;
}
#ifndef _WIN32
// macOS and Linux: the library calls Vulkan by name through the game's instance (fsr3_vulkan.cpp), before the first ffxQuery/ffxCreateContext
void d1_up_set_vulkan(PFN_vkGetInstanceProcAddr get, VkInstance inst) { if (load() && U.set_vulkan) U.set_vulkan(get, inst); }
#endif
void d1_up_start(VkInstance inst, VkDevice dev, VkPhysicalDevice pd, PFN_vkGetDeviceProcAddr gdpa) {
    d1_xess_start(inst, pd, dev, gdpa);
    for (int k = D1_UP_FSR3; k <= D1_UP_FSR4; k++) U.k[k].why = "amd_fidelityfx_loader_vk.dll and amd_fidelityfx_upscaler_vk.dll aren't beside the program";
#ifndef _WIN32
    U.k[D1_UP_FSR3].why = LIB " isn't beside the program, or doesn't load";
    U.k[D1_UP_FSR4].why = "AMD publishes FSR 4 for Windows only, with no source";
#endif
    if (!load()) return;
#ifndef _WIN32
    U.dev = (VkDeviceContext){dev, pd, NULL};  // the library answers the device's functions itself (fsr3_vulkan.cpp)
#else
    U.dev = (VkDeviceContext){dev, pd, gdpa};
#endif
    uint64_t n = 0, id[16];
    const char* name[16] = {0};
    struct ffxQueryDescGetVersions q = {{FFX_API_QUERY_DESC_TYPE_GET_VERSIONS, NULL}, FFX_API_CREATE_CONTEXT_DESC_TYPE_UPSCALE, &U.dev, &n, NULL, NULL};
    ffxReturnCode_t r = U.query(NULL, &q.header);
    if (r || !n) {
        for (int k = D1_UP_FSR3; k <= D1_UP_FSR4; k++) U.k[k].why = "the FSR DLL offers no version for this card";
        d1_log("[up] the FSR DLL offers no version for this card (%s)", said(r));
        return;
    }
    if (n > 16) n = 16;
    q.versionIds = id;
    q.versionNames = name;
    r = U.query(NULL, &q.header);
    U.k[D1_UP_FSR3].why = "the FSR DLL has no FSR 3.1";
#ifndef _WIN32
    U.k[D1_UP_FSR4].why = "AMD publishes FSR 4 for Windows only, with no source";
#else
    U.k[D1_UP_FSR4].why = "AMD's FSR 4 doesn't support this graphics card, or its driver is too old (AMD Radeon RX 6000 or later)";
#endif
    char all[200] = "";
    for (uint64_t i = 0; !r && i < n; i++) {
        size_t at = strlen(all);
        snprintf(all + at, sizeof all - at, "%s%s", i ? ", " : "", name[i] ? name[i] : "?");
        int k = kind_of(id[i]);
        if (k < 0 || U.k[k].id) continue;  // the newest comes first
        U.k[k].id = id[i];
        U.k[k].why = NULL;
        snprintf(U.k[k].version, sizeof U.k[k].version, "%s", name[i] ? name[i] : "?");
    }
    d1_log("[up] FSR for this graphics card: %s", *all ? all : "none");
    if (U.k[D1_UP_FSR4].why) d1_log("[up] FSR 4 is not offered: %s", U.k[D1_UP_FSR4].why);
}
#ifdef __APPLE__
#include <dlfcn.h>
#include <mach-o/dyld.h>
// Vulkan has no extension for MetalFX: our build of the KosmicKrisp driver exports a function for it
// (../emulator/patches/kosmickrisp-metalfx.patch). The Vulkan loader opened the driver, so it is looked up among the loaded images.
static D1MetalFx g_metalfx;
D1MetalFx d1_up_metalfx(void) {
    static int tried;
    if (tried) return g_metalfx;
    const char* e = getenv("D1_METALFX");
    if (!e || strcmp(e, "0"))
        for (uint32_t i = 0; i < _dyld_image_count() && !g_metalfx; i++) {
            const char *p = _dyld_get_image_name(i), *n = p ? strrchr(p, '/') : NULL;
            void* lib = n && !strcmp(n, "/libvulkan_kosmickrisp.dylib") ? dlopen(p, RTLD_LAZY | RTLD_NOLOAD) : NULL;
            if (lib) g_metalfx = (D1MetalFx)dlsym(lib, "kk_metalfx_upscale");
        }
    tried = 1;
    d1_log("[up] MetalFX: %s", g_metalfx ? "ready" : "not in this Vulkan driver");
    return g_metalfx;
}
void d1_up_metalfx_failed(void) {
    if (g_metalfx) d1_log("[up] MetalFX refused the picture: FSR 1 from here on");
    g_metalfx = NULL;
}
#else
D1MetalFx d1_up_metalfx(void) { return NULL; }
void d1_up_metalfx_failed(void) {}
#endif
int d1_up_can(int kind) { return kind == D1_UP_OFF || (kind == D1_UP_XESS && d1_xess_can()) || kind == D1_UP_FSR1 || (kind == D1_UP_METALFX && d1_up_metalfx()) || (kind > 0 && kind < D1_UP_KINDS && U.k[kind].id); }
const char* d1_up_why(int kind) { return kind == D1_UP_XESS ? d1_xess_why() : kind > 0 && kind < D1_UP_KINDS && U.k[kind].why ? U.k[kind].why : ""; }
const char* d1_up_version(int kind) { return kind == D1_UP_XESS ? d1_xess_version() : kind > 0 && kind < D1_UP_KINDS ? U.k[kind].version : ""; }

static void message(uint32_t type, const wchar_t* m) {
    static int lines;
    if (lines++ < 40) d1_log("[up] FSR says (%s): %ls", type ? "warning" : "error", m);
}

static void give_up(int kind, const char* why, const char* more) {  // the next best goes on (d1_upscale_kind)
    d1_log("[up] FSR %s is not used any more: %s (%s)", U.k[kind].version, why, more);
    U.k[kind].id = 0;
    U.k[kind].why = why;
}
static void drop(void) {
    if (!U.ctx) return;
    int k = 0;
    while (k < 3 && U.old[k]) k++;
    if (U.old[k]) U.destroy(&U.old[k], NULL);
    U.old[k] = U.ctx;
    U.old_at[k] = U.frame;
    U.ctx = NULL;
}
static void expire(uint32_t wait) {
    for (int k = 0; k < 4; k++)
        if (U.old[k] && U.frame - U.old_at[k] >= wait) { U.destroy(&U.old[k], NULL); U.old[k] = NULL; }
}
static int make(int kind, const D1UpFrame* f) {
    if (U.ctx && U.kind == kind && U.colour == f->colour && U.w == f->w && U.h == f->h && U.W == f->W && U.H == f->H) return 1;
    drop();
    const char* check = getenv("D1_UPSCALE_CHECK");
    int checked = check && !strcmp(check, "1");
    struct ffxOverrideVersion version = {{FFX_API_DESC_TYPE_OVERRIDE_VERSION, NULL}, U.k[kind].id};
#ifdef _WIN32
    // our own library (SDK 1.1.4) doesn't know the UPSCALE_VERSION description, so it is only in the chain on Windows
    struct ffxCreateContextDescUpscaleVersion built = {{FFX_API_CREATE_CONTEXT_DESC_TYPE_UPSCALE_VERSION, NULL}, FFX_UPSCALER_VERSION};
    version.header.pNext = &built.header;
#endif
    struct ffxCreateBackendVKDesc backend = {{FFX_API_CREATE_CONTEXT_DESC_TYPE_BACKEND_VK, &version.header}, U.dev};
#ifndef _WIN32
    backend.header.type = 0x0000003u;  // SDK 1.1.4's number for it (2.4 changed it to 0x01000003u)
#endif
    struct ffxCreateContextDescUpscale d = {
        .header = {FFX_API_CREATE_CONTEXT_DESC_TYPE_UPSCALE, &backend.header},
        .flags = FFX_UPSCALE_ENABLE_DEPTH_INVERTED | FFX_UPSCALE_ENABLE_AUTO_EXPOSURE | (f->far > 0 ? 0 : FFX_UPSCALE_ENABLE_DEPTH_INFINITE) |
                 (f->colour == D1_UP_LIGHT ? FFX_UPSCALE_ENABLE_HIGH_DYNAMIC_RANGE : f->colour == D1_UP_SCREEN ? FFX_UPSCALE_ENABLE_NON_LINEAR_COLORSPACE : 0) | (checked ? FFX_UPSCALE_ENABLE_DEBUG_CHECKING : 0),
        .maxRenderSize = {f->w, f->h}, .maxUpscaleSize = {f->W, f->H}, .fpMessage = checked ? message : NULL};
    ffxReturnCode_t r = U.create(&U.ctx, &d.header, NULL);
    if (r) {
        U.ctx = NULL;
        give_up(kind, "it can't be started", said(r));
        return 0;
    }
    U.kind = kind; U.colour = f->colour; U.w = f->w; U.h = f->h; U.W = f->W; U.H = f->H;
    FfxApiEffectMemoryUsage use = {0, 0};
    struct ffxQueryDescUpscaleGetGPUMemoryUsage mem = {{FFX_API_QUERY_DESC_TYPE_UPSCALE_GPU_MEMORY_USAGE, NULL}, &use};
    struct ffxQueryGetProviderVersion got = {{FFX_API_QUERY_DESC_TYPE_GET_PROVIDER_VERSION, NULL}, 0, NULL};
    U.query(&U.ctx, &mem.header);
    U.query(&U.ctx, &got.header);
    d1_log("[up] FSR %s: %ux%u to %ux%u, %llu MB", got.versionName ? got.versionName : U.k[kind].version, f->w, f->h, f->W, f->H,
           (unsigned long long)(use.totalUsageInBytes >> 20));
    return 2;
}

static struct FfxApiResource image(const D1UpImage* i, int write) {
    struct FfxApiResource r;
    memset(&r, 0, sizeof r);
    if (!i->img) return r;
    r.resource = (void*)i->img;
    r.state = write ? FFX_API_RESOURCE_STATE_UNORDERED_ACCESS : FFX_API_RESOURCE_STATE_COMMON;  // both are VK_IMAGE_LAYOUT_GENERAL to it
    r.description.type = FFX_API_RESOURCE_TYPE_TEXTURE2D;
    r.description.width = i->w;
    r.description.height = i->h;
    r.description.depth = r.description.mipCount = 1;
    r.description.usage = write ? FFX_API_RESOURCE_USAGE_UAV : FFX_API_RESOURCE_USAGE_READ_ONLY;
    switch (i->fmt) {
    case VK_FORMAT_R16G16B16A16_SFLOAT: r.description.format = FFX_API_SURFACE_FORMAT_R16G16B16A16_FLOAT; break;
    case VK_FORMAT_R8G8B8A8_UNORM: r.description.format = FFX_API_SURFACE_FORMAT_R8G8B8A8_UNORM; break;
    case VK_FORMAT_R8G8B8A8_SRGB: r.description.format = FFX_API_SURFACE_FORMAT_R8G8B8A8_SRGB; break;
    case VK_FORMAT_B10G11R11_UFLOAT_PACK32: r.description.format = FFX_API_SURFACE_FORMAT_R11G11B10_FLOAT; break;
    case VK_FORMAT_A2B10G10R10_UNORM_PACK32: r.description.format = FFX_API_SURFACE_FORMAT_R10G10B10A2_UNORM; break;
    case VK_FORMAT_R16G16_SFLOAT: r.description.format = FFX_API_SURFACE_FORMAT_R16G16_FLOAT; break;
    case VK_FORMAT_R8_UNORM: r.description.format = FFX_API_SURFACE_FORMAT_R8_UNORM; break;
    case VK_FORMAT_D32_SFLOAT_S8_UINT: r.description.usage |= FFX_API_RESOURCE_USAGE_STENCILTARGET;  // fall through
    case VK_FORMAT_D32_SFLOAT: r.description.usage |= FFX_API_RESOURCE_USAGE_DEPTHTARGET;  // fall through
    case VK_FORMAT_R32_SFLOAT: r.description.format = FFX_API_SURFACE_FORMAT_R32_FLOAT; break;
    default: r.resource = NULL; break;  // the caller is told below
    }
    return r;
}

int d1_up_run(int kind, VkCommandBuffer cb, const D1UpFrame* f) {
    if (kind == D1_UP_XESS) return d1_xess_run(cb, f);
    if ((kind != D1_UP_FSR3 && kind != D1_UP_FSR4) || !d1_up_can(kind)) return 0;
    U.frame++;
    expire(8);
    int made = make(kind, f);
    if (!made) return 0;
    struct ffxDispatchDescUpscale d;
    memset(&d, 0, sizeof d);
    d.header.type = FFX_API_DISPATCH_DESC_TYPE_UPSCALE;
    d.commandList = cb;
    d.color = image(&f->color, 0);
    d.depth = image(&f->depth, 0);
    d.motionVectors = image(&f->motion, 0);
    d.reactive = image(&f->mask, 0);
    d.output = image(&f->out, 1);
    if (!d.color.resource || !d.depth.resource || !d.motionVectors.resource || !d.output.resource) {
        char what[60];
        snprintf(what, sizeof what, "formats %d, %d, %d, %d", f->color.fmt, f->depth.fmt, f->motion.fmt, f->out.fmt);
        give_up(kind, "a picture has a format it isn't given here", what);
        return 0;
    }
    d.jitterOffset.x = f->jitter[0];
    d.jitterOffset.y = f->jitter[1];
    d.motionVectorScale.x = d.motionVectorScale.y = 1;
    d.renderSize = (struct FfxApiDimensions2D){f->w, f->h};
    d.upscaleSize = (struct FfxApiDimensions2D){f->W, f->H};
    d.enableSharpening = f->sharp > 0;
    d.sharpness = f->sharp;
    d.frameTimeDelta = f->ms;
    d.preExposure = 1;
    d.reset = f->reset || made == 2;
    d.cameraNear = f->near;
    d.cameraFar = f->far > 0 ? f->far : 3.4e38f;  // (it takes the smaller of the two for the near one)
    d.cameraFovAngleVertical = f->fov;
    d.viewSpaceToMetersFactor = 1;
    d.flags = f->colour == D1_UP_SCREEN ? FFX_UPSCALE_FLAG_NON_LINEAR_COLOR_SRGB : 0;
    ffxReturnCode_t r = U.dispatch(&U.ctx, &d.header);
    if (r) {
        give_up(kind, "it stopped", said(r));
        return 0;
    }
    return 1;
}

void d1_up_stop(void) {
    d1_xess_stop();
    drop();
    expire(0);
}
