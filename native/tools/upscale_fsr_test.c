// SPDX-License-Identifier: GPL-2.0-or-later
// FSR 3.1 on Linux (src/upscale.c with libd1fsr3.so). Without the library, with a broken one and on a card it doesn't support, FSR 3.1 isn't
// offered and the log says why. With the library (fsr31/build.sh; a skip without it) it runs on a Vulkan device (lavapipe works): a made-up
// scene, at rest and moving, has to come out nearer to the finely drawn one than a smooth stretch.
//   upscale_fsr_test [libd1fsr3.so]
#include <vulkan/vulkan.h>
#include "../src/upscale.c"

#include <assert.h>
#include <stdarg.h>

static char g_said[4000];
void d1_log(const char* f, ...) {
    size_t n = strlen(g_said);
    va_list a;
    va_start(a, f);
    vsnprintf(g_said + n, sizeof g_said - n, f, a);
    va_end(a);
    puts(g_said + n);
}
static void again(void) { memset(&U, 0, sizeof U); *g_said = 0; }

static uint64_t g_versions;
static ffxReturnCode_t fake_query(ffxContext* c, ffxApiHeader* h) {
    (void)c;
    if (h->type != FFX_API_QUERY_DESC_TYPE_GET_VERSIONS) return FFX_API_RETURN_ERROR;
    struct ffxQueryDescGetVersions* q = (void*)h;
    *q->outputCount = g_versions;
    if (q->versionIds) { q->versionIds[0] = 3u << 22 | 1u << 12 | 4; q->versionNames[0] = "3.1.4"; }
    return FFX_API_RETURN_OK;
}
static ffxReturnCode_t fake_create(ffxContext* c, ffxApiHeader* h, const void* m) { (void)c; (void)h; (void)m; return FFX_API_RETURN_ERROR_RUNTIME_ERROR; }
static void fake(uint64_t versions) { again(); U.tried = 1; U.lib = &U; U.query = fake_query; U.create = fake_create; g_versions = versions; }

static void without(void) {
    again();
    U.tried = 1;
    assert(!load_from("/nonexistent/libd1fsr3.so") && strstr(g_said, "[up] libd1fsr3.so isn't beside the program"));
    assert(!d1_up_present());
    d1_up_start(NULL, NULL, NULL, NULL);
    assert(!d1_up_can(D1_UP_FSR3) && !d1_up_can(D1_UP_FSR4) && d1_up_can(D1_UP_FSR1) && strstr(d1_up_why(D1_UP_FSR3), "libd1fsr3.so"));

    char path[] = "/tmp/upscale_fsr_testXXXXXX";
    int fd = mkstemp(path);
    assert(fd >= 0 && write(fd, "not a library", 13) == 13);
    close(fd);
    again();
    assert(!load_from(path) && strstr(g_said, "[up] libd1fsr3.so not loaded"));
    unlink(path);

    fake(0);  // a card it doesn't support
    d1_up_start(NULL, NULL, NULL, NULL);
    assert(!d1_up_can(D1_UP_FSR3) && strstr(g_said, "[up] the FSR DLL offers no version for this card"));

    fake(1);  // offered, but it can't be started: FSR 1 from then on
    d1_up_start(NULL, NULL, NULL, NULL);
    assert(d1_up_can(D1_UP_FSR3) && !d1_up_can(D1_UP_FSR4) && strstr(d1_up_why(D1_UP_FSR4), "Windows only"));
    D1UpFrame f = {.w = 64, .h = 36, .W = 128, .H = 72};
    assert(!d1_up_run(D1_UP_FSR3, NULL, &f) && !d1_up_can(D1_UP_FSR3) && strstr(g_said, "is not used any more"));
}

#define CK(x) do { VkResult r_ = (x); if (r_) { fprintf(stderr, "%s failed: %d (line %d)\n", #x, r_, __LINE__); exit(1); } } while (0)
enum { w = 320, h = 180, W = 640, H = 360, FRAMES = 40 };
static VkPhysicalDevice pd;
static VkDevice dev;
static VkQueue queue;
static uint32_t family;
static uint32_t memory(uint32_t bits, VkMemoryPropertyFlags want) {
    VkPhysicalDeviceMemoryProperties mp;
    vkGetPhysicalDeviceMemoryProperties(pd, &mp);
    for (uint32_t i = 0; i < mp.memoryTypeCount; i++) if (bits >> i & 1 && (mp.memoryTypes[i].propertyFlags & want) == want) return i;
    abort();
}
static VkImage image_of(VkFormat f, uint32_t iw, uint32_t ih) {
    VkImageCreateInfo ii = {VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO, NULL, 0, VK_IMAGE_TYPE_2D, f, {iw, ih, 1}, 1, 1, VK_SAMPLE_COUNT_1_BIT, VK_IMAGE_TILING_OPTIMAL,
                            VK_IMAGE_USAGE_SAMPLED_BIT | (f == VK_FORMAT_D32_SFLOAT_S8_UINT ? VK_IMAGE_USAGE_DEPTH_STENCIL_ATTACHMENT_BIT : VK_IMAGE_USAGE_STORAGE_BIT) | VK_IMAGE_USAGE_TRANSFER_SRC_BIT | VK_IMAGE_USAGE_TRANSFER_DST_BIT, 0, 0, NULL, VK_IMAGE_LAYOUT_UNDEFINED};
    VkImage i;
    CK(vkCreateImage(dev, &ii, NULL, &i));
    VkMemoryRequirements mr;
    vkGetImageMemoryRequirements(dev, i, &mr);
    VkMemoryAllocateInfo ai = {VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO, NULL, mr.size, memory(mr.memoryTypeBits, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT)};
    VkDeviceMemory m;
    CK(vkAllocateMemory(dev, &ai, NULL, &m));
    CK(vkBindImageMemory(dev, i, m, 0));
    return i;
}
static VkBuffer buffer_of(size_t n, void** at) {
    VkBufferCreateInfo bi = {VK_STRUCTURE_TYPE_BUFFER_CREATE_INFO, NULL, 0, n, VK_BUFFER_USAGE_TRANSFER_SRC_BIT | VK_BUFFER_USAGE_TRANSFER_DST_BIT, 0, 0, NULL};
    VkBuffer b;
    CK(vkCreateBuffer(dev, &bi, NULL, &b));
    VkMemoryRequirements mr;
    vkGetBufferMemoryRequirements(dev, b, &mr);
    VkMemoryAllocateInfo ai = {VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO, NULL, mr.size, memory(mr.memoryTypeBits, VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT)};
    VkDeviceMemory m;
    CK(vkAllocateMemory(dev, &ai, NULL, &m));
    CK(vkBindBufferMemory(dev, b, m, 0));
    CK(vkMapMemory(dev, m, 0, n, 0, at));
    return b;
}
static void all(VkCommandBuffer cb) {
    VkMemoryBarrier m = {VK_STRUCTURE_TYPE_MEMORY_BARRIER, NULL, VK_ACCESS_MEMORY_WRITE_BIT, VK_ACCESS_MEMORY_READ_BIT | VK_ACCESS_MEMORY_WRITE_BIT};
    vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, 0, 1, &m, 0, NULL, 0, NULL);
}

// the scene, x and y in pixels of the large picture: rings that get finer and slanted bars
static float scene(float x, float y) {
    float dx = x - 200, dy = y - 180, r = sqrtf(dx * dx + dy * dy);
    float v = r < 150 ? 0.5f + 0.4f * sinf(r * r * 0.0035f) : fmodf(x * 0.94f + y * 0.34f + 4000, 14) < 5 ? 0.85f : 0.15f;
    return v;
}
static float fine(float x, float y) {  // the mean over one pixel of the large picture
    float s = 0;
    for (int i = 0; i < 16; i++) s += scene(x + (i % 4 + 0.5f) / 4, y + (i / 4 + 0.5f) / 4);
    return s / 16;
}
static float from_half(uint16_t v) {
    int e = v >> 10 & 31;
    float m = (float)(v & 1023) / 1024;
    return (v & 0x8000 ? -1.0f : 1.0f) * (e ? ldexpf(1 + m, e - 15) : ldexpf(m, -14));
}
static double decibels(double sum, int n) { return -10 * log10(sum / n); }

static void run(const float speed[2], float sharp) {  // pixels of the small picture in one frame
    enum { COLOR, DEPTH, MOTION, OUT };
    VkImage img[4] = {image_of(VK_FORMAT_R8G8B8A8_UNORM, w, h), image_of(VK_FORMAT_D32_SFLOAT_S8_UINT, w, h), image_of(VK_FORMAT_R16G16_SFLOAT, w, h), image_of(VK_FORMAT_R16G16B16A16_SFLOAT, W, H)};
    uint8_t* up;
    uint16_t* down;
    VkBuffer from = buffer_of(w * h * 4, (void**)&up), to = buffer_of(W * H * 8, (void**)&down);
    VkCommandPoolCreateInfo ci = {VK_STRUCTURE_TYPE_COMMAND_POOL_CREATE_INFO, NULL, VK_COMMAND_POOL_CREATE_RESET_COMMAND_BUFFER_BIT, family};
    VkCommandPool pool;
    CK(vkCreateCommandPool(dev, &ci, NULL, &pool));
    VkCommandBufferAllocateInfo ca = {VK_STRUCTURE_TYPE_COMMAND_BUFFER_ALLOCATE_INFO, NULL, pool, VK_COMMAND_BUFFER_LEVEL_PRIMARY, 1};
    VkCommandBuffer cb;
    CK(vkAllocateCommandBuffers(dev, &ca, &cb));
    const float large = (float)W / w;
    float at[2] = {0, 0};
    for (uint32_t n = 0; n < FRAMES; n++) {
        float j[2];
        d1_up_jitter(n, w, W, j);
        for (int k = 0; k < 2; k++) at[k] = speed[k] * (float)n * large;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++) memset(up + (y * w + x) * 4, (int)(scene(((float)x + 0.5f - j[0]) * large - at[0], ((float)y + 0.5f - j[1]) * large - at[1]) * 255 + 0.5f), 4);
        VkCommandBufferBeginInfo bi = {VK_STRUCTURE_TYPE_COMMAND_BUFFER_BEGIN_INFO};
        CK(vkBeginCommandBuffer(cb, &bi));
        const VkImageSubresourceRange whole = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1}, both = {VK_IMAGE_ASPECT_DEPTH_BIT | VK_IMAGE_ASPECT_STENCIL_BIT, 0, 1, 0, 1};  // as the game's
        if (!n) {
            VkImageMemoryBarrier b[4];
            for (int i = 0; i < 4; i++) b[i] = (VkImageMemoryBarrier){VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER, NULL, 0, VK_ACCESS_TRANSFER_WRITE_BIT, VK_IMAGE_LAYOUT_UNDEFINED, VK_IMAGE_LAYOUT_GENERAL,
                                                                      VK_QUEUE_FAMILY_IGNORED, VK_QUEUE_FAMILY_IGNORED, img[i], i == DEPTH ? both : whole};
            vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT, VK_PIPELINE_STAGE_TRANSFER_BIT, 0, 0, NULL, 0, NULL, 4, b);
            const VkClearDepthStencilValue depth = {0.01f, 0};
            const VkClearColorValue moved = {.float32 = {-speed[0], -speed[1]}};
            vkCmdClearDepthStencilImage(cb, img[DEPTH], VK_IMAGE_LAYOUT_GENERAL, &depth, 1, &both);
            vkCmdClearColorImage(cb, img[MOTION], VK_IMAGE_LAYOUT_GENERAL, &moved, 1, &whole);
        }
        VkBufferImageCopy c = {0, 0, 0, {VK_IMAGE_ASPECT_COLOR_BIT, 0, 0, 1}, {0, 0, 0}, {w, h, 1}};
        vkCmdCopyBufferToImage(cb, from, img[COLOR], VK_IMAGE_LAYOUT_GENERAL, 1, &c);
        all(cb);
        D1UpFrame f = {.color = {img[COLOR], VK_FORMAT_R8G8B8A8_UNORM, w, h}, .depth = {img[DEPTH], VK_FORMAT_D32_SFLOAT_S8_UINT, w, h}, .motion = {img[MOTION], VK_FORMAT_R16G16_SFLOAT, w, h},
                       .out = {img[OUT], VK_FORMAT_R16G16B16A16_SFLOAT, W, H}, .w = w, .h = h, .W = W, .H = H, .jitter = {j[0], j[1]}, .near = 0.15f, .far = 56000, .fov = 0.9f, .ms = 16.7f, .sharp = sharp,
                       .colour = D1_UP_LINEAR, .reset = !n};
        assert(d1_up_run(D1_UP_FSR3, cb, &f));
        all(cb);
        c.imageExtent = (VkExtent3D){W, H, 1};
        vkCmdCopyImageToBuffer(cb, img[OUT], VK_IMAGE_LAYOUT_GENERAL, to, 1, &c);
        all(cb);
        CK(vkEndCommandBuffer(cb));
        VkSubmitInfo si = {.sType = VK_STRUCTURE_TYPE_SUBMIT_INFO, .commandBufferCount = 1, .pCommandBuffers = &cb};
        CK(vkQueueSubmit(queue, 1, &si, VK_NULL_HANDLE));
        CK(vkQueueWaitIdle(queue));
    }
    double fsr = 0, stretch = 0;
    int n = 0;
    for (int y = 40; y < H - 40; y++)
        for (int x = 40; x < W - 40; x++, n++) {
            float want = fine((float)x - at[0], (float)y - at[1]), sx = ((float)x + 0.5f) / large - 0.5f, sy = ((float)y + 0.5f) / large - 0.5f, px = floorf(sx), py = floorf(sy), got = 0;
            for (int i = 0; i < 4; i++) {
                float qx = px + (float)(i & 1), qy = py + (float)(i >> 1);
                got += (1 - fabsf(sx - qx)) * (1 - fabsf(sy - qy)) * scene((qx + 0.5f) * large - at[0], (qy + 0.5f) * large - at[1]);
            }
            float have = from_half(down[(y * W + x) * 4]);
            fsr += (have - want) * (have - want);
            stretch += (got - want) * (got - want);
        }
    printf("moving %.2f, %.2f pixels a frame, sharpening %.2f: FSR 3.1 %.1f dB, a smooth stretch %.1f dB\n", speed[0], speed[1], sharp, decibels(fsr, n), decibels(stretch, n));
    assert(decibels(fsr, n) > decibels(stretch, n) + 1);
}

static int with(const char* path) {
    again();
    U.tried = 1;
    if (access(path, F_OK)) { printf("upscale_fsr_test: SKIP the pictures, no %s (fsr31/build.sh makes it)\n", path); return 0; }
    assert(load_from(path) && d1_up_present());
    VkApplicationInfo app = {.sType = VK_STRUCTURE_TYPE_APPLICATION_INFO, .apiVersion = VK_API_VERSION_1_3};
    VkInstanceCreateInfo ici = {.sType = VK_STRUCTURE_TYPE_INSTANCE_CREATE_INFO, .pApplicationInfo = &app};
    VkInstance inst;
    CK(vkCreateInstance(&ici, NULL, &inst));
    uint32_t one = 1, nq = 16, nx = 512;
    VkResult r = vkEnumeratePhysicalDevices(inst, &one, &pd);
    assert((r == VK_SUCCESS || r == VK_INCOMPLETE) && one);
    VkQueueFamilyProperties q[16];
    vkGetPhysicalDeviceQueueFamilyProperties(pd, &nq, q);
    while (!(q[family].queueFlags & VK_QUEUE_COMPUTE_BIT)) assert(++family < nq);
    static VkExtensionProperties have[512];
    vkEnumerateDeviceExtensionProperties(pd, NULL, &nx, have);
    VkPhysicalDeviceVulkan13Features e13 = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_3_FEATURES};
    VkPhysicalDeviceVulkan12Features e12 = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_2_FEATURES, .pNext = &e13};
    VkPhysicalDeviceVulkan11Features e11 = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_VULKAN_1_1_FEATURES, .pNext = &e12};
    VkPhysicalDeviceFeatures2 en = {.sType = VK_STRUCTURE_TYPE_PHYSICAL_DEVICE_FEATURES_2, .pNext = &e11};
    D1UpFeatures up;
    const char* ext[8];
    assert(d1_up_features(pd, vkGetPhysicalDeviceFeatures2, have, nx, &en, &e11, &e12, &e13, &up, ext, 8) == 0);  // no extension: those are FSR 4's
    float prio = 1;
    VkDeviceQueueCreateInfo qi = {VK_STRUCTURE_TYPE_DEVICE_QUEUE_CREATE_INFO, NULL, 0, family, 1, &prio};
    VkDeviceCreateInfo di = {.sType = VK_STRUCTURE_TYPE_DEVICE_CREATE_INFO, .pNext = &en, .queueCreateInfoCount = 1, .pQueueCreateInfos = &qi};
    CK(vkCreateDevice(pd, &di, NULL, &dev));
    vkGetDeviceQueue(dev, family, 0, &queue);
    d1_up_set_vulkan(vkGetInstanceProcAddr, inst);
    d1_up_start(inst, dev, pd, vkGetDeviceProcAddr);
    assert(d1_up_can(D1_UP_FSR3) && !d1_up_can(D1_UP_FSR4) && !strcmp(d1_up_version(D1_UP_FSR3), "3.1.4"));
    run((const float[2]){0, 0}, 0);
    run((const float[2]){1.3f, -0.6f}, 0);
    run((const float[2]){1.3f, -0.6f}, 0.875f);  // what F10 has at first
    d1_up_stop();
    return 1;
}

int main(int n, char** arg) {
    without();
    with(n > 1 ? arg[1] : "./libd1fsr3.so");
    puts("upscale_fsr_test: PASS");
    return 0;
}
