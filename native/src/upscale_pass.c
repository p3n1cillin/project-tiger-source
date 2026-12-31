// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: recording the upscaling (upscale_pass.h). The draw lock is held for all of it, by one thread at a time.
#include "upscale_pass.h"

#include <math.h>

#include "fsr.h"
#include "settings.h"
#include "upscale_motion.h"

enum { SETS = 8 };  // more frames than the game is ever ahead of the graphics card
typedef struct { VkImage img; VkDeviceMemory mem; VkImageView view; } Img;
typedef struct { VkDescriptorSetLayout dsl; VkPipelineLayout pl; VkPipeline pipe[3]; VkDescriptorSet set[SETS][2]; int sampled, stored; } Pass;
static struct {
    int state;  // 0 not tried, 1 ready, -1 failed
    Pass move, spatial;  // move: the three steps of upscale_motion.comp, with one set for all
    VkDescriptorPool pool;
    Img motion, mask, means[2], found, big[2], fx[2];  // fx: what MetalFX reads and writes
    u32 w, h, W, H, frame, fx_w, fx_h, fx_W, fx_H;
    VkFormat fx_fmt;
    int have_last;   // the other means and cam are the last frame's
    D1UpCam cam;
    struct { Img i; u32 at; } old[16];
    u32 said_kind;
} S;

static void unmake(Img* i) {
    if (i->view) vkDestroyImageView(d1vk_device(), i->view, NULL);
    if (i->img) vkDestroyImage(d1vk_device(), i->img, NULL);
    if (i->mem) vkFreeMemory(d1vk_device(), i->mem, NULL);
    *i = (Img){0};
}
static void retire(Img* i) {  // the graphics card may still read it
    if (!i->img) return;
    int k = 0;
    while (k < 15 && S.old[k].i.img) k++;
    if (S.old[k].i.img) { vkDeviceWaitIdle(d1vk_device()); unmake(&S.old[k].i); }
    S.old[k].i = *i;
    S.old[k].at = S.frame;
    *i = (Img){0};
}
static int make_for(Img* i, VkFormat f, u32 w, u32 h, VkImageUsageFlags usage) {
    VkDevice dev = d1vk_device();
    VkImageCreateInfo ii = {VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO, NULL, 0, VK_IMAGE_TYPE_2D, f, {w, h, 1}, 1, 1, VK_SAMPLE_COUNT_1_BIT, VK_IMAGE_TILING_OPTIMAL,
                            usage | VK_IMAGE_USAGE_SAMPLED_BIT | VK_IMAGE_USAGE_TRANSFER_SRC_BIT | VK_IMAGE_USAGE_TRANSFER_DST_BIT, VK_SHARING_MODE_EXCLUSIVE};
    if (vkCreateImage(dev, &ii, NULL, &i->img)) return 0;
    VkMemoryRequirements mr;
    vkGetImageMemoryRequirements(dev, i->img, &mr);
    VkMemoryAllocateInfo ai = {VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO, NULL, mr.size, d1vk_find_mem(mr.memoryTypeBits, VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT)};
    if (vkAllocateMemory(dev, &ai, NULL, &i->mem) || vkBindImageMemory(dev, i->img, i->mem, 0)) return 0;
    VkImageViewCreateInfo vi = {VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO, NULL, 0, i->img, VK_IMAGE_VIEW_TYPE_2D, f, {0}, {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1}};
    return !vkCreateImageView(dev, &vi, NULL, &i->view);
}
static int make(Img* i, VkFormat f, u32 w, u32 h) { return make_for(i, f, w, h, VK_IMAGE_USAGE_STORAGE_BIT); }
static void clear(VkCommandBuffer cb, Img* i) {  // from nothing to the layout it keeps, black
    VkImageMemoryBarrier b = {VK_STRUCTURE_TYPE_IMAGE_MEMORY_BARRIER, NULL, 0, VK_ACCESS_TRANSFER_WRITE_BIT, VK_IMAGE_LAYOUT_UNDEFINED, VK_IMAGE_LAYOUT_GENERAL,
                              VK_QUEUE_FAMILY_IGNORED, VK_QUEUE_FAMILY_IGNORED, i->img, {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1}};
    vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_TOP_OF_PIPE_BIT, VK_PIPELINE_STAGE_TRANSFER_BIT, 0, 0, NULL, 0, NULL, 1, &b);
    VkClearColorValue black = {{0}};
    vkCmdClearColorImage(cb, i->img, VK_IMAGE_LAYOUT_GENERAL, &black, 1, &b.subresourceRange);
}

static VkPipeline compute(VkPipelineLayout pl, const uint32_t* code, size_t bytes, s32 step) {
    VkShaderModuleCreateInfo mi = {VK_STRUCTURE_TYPE_SHADER_MODULE_CREATE_INFO, NULL, 0, bytes, code};
    VkShaderModule m;
    VkPipeline p = VK_NULL_HANDLE;
    const VkSpecializationMapEntry e = {0, 0, 4};
    const VkSpecializationInfo sp = {1, &e, 4, &step};
    if (vkCreateShaderModule(d1vk_device(), &mi, NULL, &m)) return p;
    VkComputePipelineCreateInfo ci = {VK_STRUCTURE_TYPE_COMPUTE_PIPELINE_CREATE_INFO, NULL, 0,
                                      {VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO, NULL, 0, VK_SHADER_STAGE_COMPUTE_BIT, m, "main", step < 0 ? NULL : &sp}, pl, VK_NULL_HANDLE, 0};
    if (vkCreateComputePipelines(d1vk_device(), VK_NULL_HANDLE, 1, &ci, NULL, &p)) p = VK_NULL_HANDLE;
    vkDestroyShaderModule(d1vk_device(), m, NULL);
    return p;
}
static int pass_make(Pass* p, int sampled, int stored, u32 push, int each) {
    VkDescriptorSetLayoutBinding b[10];
    for (int i = 0; i < sampled + stored; i++)
        b[i] = (VkDescriptorSetLayoutBinding){(u32)i, i < sampled ? VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE : VK_DESCRIPTOR_TYPE_STORAGE_IMAGE, 1, VK_SHADER_STAGE_COMPUTE_BIT, NULL};
    VkDescriptorSetLayoutCreateInfo di = {VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO, NULL, 0, (u32)(sampled + stored), b};
    VkPushConstantRange pr = {VK_SHADER_STAGE_COMPUTE_BIT, 0, push};
    if (vkCreateDescriptorSetLayout(d1vk_device(), &di, NULL, &p->dsl)) return 0;
    VkPipelineLayoutCreateInfo pi = {VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO, NULL, 0, 1, &p->dsl, 1, &pr};
    if (vkCreatePipelineLayout(d1vk_device(), &pi, NULL, &p->pl)) return 0;
    for (int f = 0; f < SETS; f++)
        for (int i = 0; i < each; i++) {
            VkDescriptorSetAllocateInfo ai = {VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO, NULL, S.pool, 1, &p->dsl};
            if (vkAllocateDescriptorSets(d1vk_device(), &ai, &p->set[f][i])) return 0;
        }
    p->sampled = sampled;
    p->stored = stored;
    return 1;
}
static int init(void) {
    if (S.state) return S.state > 0;
    S.state = -1;
    VkDescriptorPoolSize ps[2] = {{VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE, SETS * 8}, {VK_DESCRIPTOR_TYPE_STORAGE_IMAGE, SETS * 6}};
    VkDescriptorPoolCreateInfo dpi = {VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO, NULL, 0, SETS * 3, 2, ps};
    size_t n;
    u32* code;
    if (vkCreateDescriptorPool(d1vk_device(), &dpi, NULL, &S.pool) || !pass_make(&S.move, 6, 4, 112, 1) || !pass_make(&S.spatial, 1, 1, 48, 2)) goto fail;
    code = fsr_easu_spirv(&n);
    S.spatial.pipe[0] = compute(S.spatial.pl, code, n * 4, -1);
    free(code);
    code = fsr_rcas_spirv(&n);
    S.spatial.pipe[1] = compute(S.spatial.pl, code, n * 4, -1);
    free(code);
    // (it writes two- and one-channel images: only with the features d1_up_features asks for)
    if (d1_up_can(D1_UP_FSR3) || d1_up_can(D1_UP_FSR4) || d1_up_can(D1_UP_XESS)) {
        for (int i = 0; i < 3; i++) if (!(S.move.pipe[i] = compute(S.move.pl, upscale_motion_spv, sizeof upscale_motion_spv, i))) goto fail;
    }
    if (!S.spatial.pipe[0] || !S.spatial.pipe[1]) goto fail;
    S.state = 1;
    return 1;
fail:
    d1_log("[up] the graphics driver doesn't take the upscaling passes: the game's own scaling stays");
    return 0;
}

static int images(VkCommandBuffer cb, int temporal, u32 w, u32 h, u32 W, u32 H) {
    int fresh = 0;
    if (S.W != W || S.H != H || !S.big[0].img) {
        for (int i = 0; i < 2; i++) {
            retire(&S.big[i]);
            if (!make(&S.big[i], VK_FORMAT_R16G16B16A16_SFLOAT, W, H)) { S.state = -1; return 0; }
            clear(cb, &S.big[i]);
        }
        S.W = W; S.H = H;
        fresh = 1;
    }
    if (temporal && (S.w != w || S.h != h || !S.motion.img)) {
        Img* all[5] = {&S.motion, &S.mask, &S.means[0], &S.means[1], &S.found};
        static const VkFormat f[5] = {VK_FORMAT_R16G16_SFLOAT, VK_FORMAT_R8_UNORM, VK_FORMAT_R16G16B16A16_SFLOAT, VK_FORMAT_R16G16B16A16_SFLOAT, VK_FORMAT_R16G16B16A16_SFLOAT};
        for (int i = 0; i < 5; i++) {
            retire(all[i]);
            if (!make(all[i], f[i], i < 4 ? w : (w + 7) / 8, i < 4 ? h : (h + 7) / 8)) { S.state = -1; return 0; }
            clear(cb, all[i]);
        }
        S.w = w; S.h = h;
        fresh = 1;
    }
    if (fresh) S.have_last = 0;
    return 1;
}
static void order(VkCommandBuffer cb) {
    VkMemoryBarrier m = {VK_STRUCTURE_TYPE_MEMORY_BARRIER, NULL, VK_ACCESS_SHADER_WRITE_BIT | VK_ACCESS_TRANSFER_WRITE_BIT, VK_ACCESS_SHADER_READ_BIT | VK_ACCESS_SHADER_WRITE_BIT};
    vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT | VK_PIPELINE_STAGE_TRANSFER_BIT, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT, 0, 1, &m, 0, NULL, 0, NULL);
}
static void fill(const Pass* p, VkDescriptorSet set, const VkImageView* v) {
    VkDescriptorImageInfo ii[10];
    VkWriteDescriptorSet wr[10];
    int n = p->sampled + p->stored;
    for (int i = 0; i < n; i++) {
        ii[i] = (VkDescriptorImageInfo){VK_NULL_HANDLE, v[i], VK_IMAGE_LAYOUT_GENERAL};
        wr[i] = (VkWriteDescriptorSet){VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, NULL, set, (u32)i, 0, 1,
                                       i < p->sampled ? VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE : VK_DESCRIPTOR_TYPE_STORAGE_IMAGE, &ii[i], NULL, NULL};
    }
    vkUpdateDescriptorSets(d1vk_device(), (u32)n, wr, 0, NULL);
}
static void dispatch(VkCommandBuffer cb, const Pass* p, int which, VkDescriptorSet set, const void* push, u32 bytes, u32 w, u32 h) {
    vkCmdBindPipeline(cb, VK_PIPELINE_BIND_POINT_COMPUTE, p->pipe[which]);
    vkCmdBindDescriptorSets(cb, VK_PIPELINE_BIND_POINT_COMPUTE, p->pl, 0, 1, &set, 0, NULL);
    vkCmdPushConstants(cb, p->pl, VK_SHADER_STAGE_COMPUTE_BIT, 0, bytes, push);
    vkCmdDispatch(cb, (w + 7) / 8, (h + 7) / 8, 1);
    order(cb);
}

static void full_barrier(VkCommandBuffer cb) {
    VkMemoryBarrier m = {VK_STRUCTURE_TYPE_MEMORY_BARRIER, NULL, VK_ACCESS_MEMORY_WRITE_BIT, VK_ACCESS_MEMORY_READ_BIT | VK_ACCESS_MEMORY_WRITE_BIT};
    vkCmdPipelineBarrier(cb, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, VK_PIPELINE_STAGE_ALL_COMMANDS_BIT, 0, 1, &m, 0, NULL, 0, NULL);
}
// Into big[0]. It takes and gives whole images, so the part in use is copied out first
static int metalfx(VkCommandBuffer cb, const D1UpTarget* color, u32 w, u32 h, u32 W, u32 H) {
    D1MetalFx run = d1_up_metalfx();
    if (!run || (color->fmt != VK_FORMAT_R8G8B8A8_UNORM && color->fmt != VK_FORMAT_R8G8B8A8_SRGB)) return 0;
    if (!S.fx[0].img || S.fx_w != w || S.fx_h != h || S.fx_W != W || S.fx_H != H || S.fx_fmt != color->fmt) {
        for (int i = 0; i < 2; i++) {
            retire(&S.fx[i]);
            if (!make_for(&S.fx[i], color->fmt, i ? W : w, i ? H : h, 0)) { d1_up_metalfx_failed(); return 0; }
            clear(cb, &S.fx[i]);
        }
        S.fx_w = w; S.fx_h = h; S.fx_W = W; S.fx_H = H; S.fx_fmt = color->fmt;
        full_barrier(cb);
        d1_log("[up] MetalFX: %ux%u to %ux%u", w, h, W, H);
    }
    const VkImageSubresourceLayers l = {VK_IMAGE_ASPECT_COLOR_BIT, 0, 0, 1};
    const VkImageCopy c = {l, {0, 0, 0}, l, {0, 0, 0}, {w, h, 1}};
    vkCmdCopyImage(cb, color->img, VK_IMAGE_LAYOUT_GENERAL, S.fx[0].img, VK_IMAGE_LAYOUT_GENERAL, 1, &c);
    full_barrier(cb);
    if (!run(cb, S.fx[0].img, S.fx[1].img)) { d1_up_metalfx_failed(); return 0; }
    full_barrier(cb);
    // (a blit from an sRGB image gives linear light, as FSR 1 writes it)
    const VkImageBlit b = {l, {{0, 0, 0}, {(s32)W, (s32)H, 1}}, l, {{0, 0, 0}, {(s32)W, (s32)H, 1}}};
    vkCmdBlitImage(cb, S.fx[1].img, VK_IMAGE_LAYOUT_GENERAL, S.big[0].img, VK_IMAGE_LAYOUT_GENERAL, 1, &b, VK_FILTER_NEAREST);
    full_barrier(cb);
    return 1;
}

void d1_up_picture_missed(void) { S.have_last = 0; }

static int asked(const char* name) {  // on, unless it is 0: for trying
    const char* e = getenv(name);
    return !e || strcmp(e, "0");
}
int d1_up_picture(VkCommandBuffer cb, int kind, const D1UpTarget* color, const D1UpTarget* depth, u32 w, u32 h, u32 W, u32 H, u32 id, D1UpResult* out) {
    int temporal = d1_up_temporal(kind);
    if (!init()) return 0;
    S.frame++;
    for (int i = 0; i < 16; i++) if (S.old[i].i.img && S.frame - S.old[i].at >= SETS) unmake(&S.old[i].i);
    D1UpCam cam;
    D1UpMotion m;
    if (temporal && (!depth || !depth->view || !S.move.pipe[0] || !d1_upscale_cam(id, &cam) || cam.w != w || cam.h != h)) temporal = 0;  // no camera: a frame of a menu's
    if (!images(cb, temporal, w, h, W, H)) return 0;
    order(cb);
    if (temporal) {
        int last = S.have_last && S.cam.id != cam.id && S.cam.w == w && S.cam.h == h;
        if (!d1_upscale_motion(&cam, last ? &S.cam : &cam, &m)) temporal = 0;
        else {
            if (m.cut) last = 0;
            struct { float world[4][4], held[4], size[4], look[4]; } u;
            memcpy(u.world, m.world, sizeof u.world);
            memcpy(u.held, m.held, sizeof u.held);
            // FSR 4 (and XeSS, which was learned as well) finds its own way where a motion is missing, takes no mask, and gets worse with motion that was only found
            static int want_mask = -1, want_search;
            if (want_mask < 0) want_mask = asked("D1_UPSCALE_MASK"), want_search = asked("D1_UPSCALE_SEARCH");
            int mask = want_mask && kind == D1_UP_FSR3, search = want_search && kind == D1_UP_FSR3;
            const float size[4] = {(float)w, (float)h, depth->stencil ? 1.0f : 0.0f, last ? 1.0f : 0.0f}, look[4] = {cam.jitter[0], cam.jitter[1], search ? 1.0f : 0.0f, kind != D1_UP_FSR3 ? 1.0f : 0.0f};
            memcpy(u.size, size, sizeof size);
            memcpy(u.look, look, sizeof look);
            const Img *now = &S.means[S.frame & 1], *before = &S.means[~S.frame & 1];
            const VkImageView v[10] = {color->view, depth->view, depth->stencil ? depth->stencil : depth->no_stencil, before->view, now->view, S.found.view,
                                       S.motion.view, S.mask.view, now->view, S.found.view};
            VkDescriptorSet set = S.move.set[S.frame % SETS][0];
            fill(&S.move, set, v);
            dispatch(cb, &S.move, 0, set, &u, sizeof u, w, h);
            if (search && last && depth->stencil) dispatch(cb, &S.move, 1, set, &u, sizeof u, w, h);
            dispatch(cb, &S.move, 2, set, &u, sizeof u, w, h);
            D1UpFrame f = {.color = {color->img, color->fmt, color->w, color->h}, .depth = {depth->img, depth->fmt, depth->w, depth->h},
                           .motion = {S.motion.img, VK_FORMAT_R16G16_SFLOAT, w, h}, .out = {S.big[0].img, VK_FORMAT_R16G16B16A16_SFLOAT, W, H},
                           .w = w, .h = h, .W = W, .H = H, .jitter = {cam.jitter[0], cam.jitter[1]}, .near = m.near, .far = m.far, .fov = m.fov,
                           .ms = last ? fminf((float)(cam.ns - S.cam.ns) * 1e-6f, 100) : 16.7f, .sharp = fmaxf(0, 1 - g_set.fsr_sharp / 2),
                           .colour = color->fmt == VK_FORMAT_R8G8B8A8_SRGB ? D1_UP_LINEAR : D1_UP_SCREEN, .reset = !last};
            if (mask) f.mask = (D1UpImage){S.mask.img, VK_FORMAT_R8_UNORM, w, h};
            if (d1_up_run(kind, cb, &f)) {
                S.cam = cam;
                S.have_last = 1;
                *out = (D1UpResult){S.big[0].img, S.big[0].view};
                return 1;
            }
            temporal = 0;
        }
    }
    S.have_last = 0;
    if (kind == D1_UP_METALFX && metalfx(cb, color, w, h, W, H)) {
        *out = (D1UpResult){S.big[0].img, S.big[0].view};
        return 1;
    }
    float c[12];
    fsr_easu_consts(c, w, h, W, H);
    VkDescriptorSet* set = S.spatial.set[S.frame % SETS];
    fill(&S.spatial, set[0], (VkImageView[2]){color->view, S.big[1].view});
    fill(&S.spatial, set[1], (VkImageView[2]){S.big[1].view, S.big[0].view});
    dispatch(cb, &S.spatial, 0, set[0], c, 48, W, H);
    fsr_rcas_consts(c, W, H, g_set.fsr_sharp > 0 ? g_set.fsr_sharp : 0, 1);
    dispatch(cb, &S.spatial, 1, set[1], c, 48, W, H);
    *out = (D1UpResult){S.big[0].img, S.big[0].view};
    return 1;
}
