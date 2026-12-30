// SPDX-License-Identifier: GPL-2.0-or-later
// Part of draw.c, on Apple only: full-screen draws as compute dispatches.
//
// The game draws many full-screen triangles whose pixels depend on nothing but their position: it shrinks its shadow
// depth bounds to one texel, fills the 32 slices of a colour table, blurs, scales. On a GPU that draws in tiles a render
// pass costs about the same however small it is, and most of these have one of their own. The same shader as a dispatch
// has none, and dispatches that don't read each other's results need nothing between them.
//
// A kind of draw (CpKey) is first drawn as usual and compared on the GPU (pass_check.comp); the dispatch takes over after
// CP_TRUST equal results, and one draw in 64 is still compared. One difference turns that kind off for good.
// D1_COMPUTE_PASSES=0: off.
#include "pixel_to_compute.h"
#include "pass_check.h"

#define CP_TARGETS 4
#define CP_FIRST BIND_COUNT  // the targets' bindings come after the draw's own
#define CP_SETS 1024         // dispatches in a batch; past that they are drawn
#define CP_CHECKS 256
#define CP_TRUST 16

typedef struct {
    const u32* code;  // the pixel shader's words: they stay for the renderer's lifetime
    u32 *spv, targets;
    size_t words;
    int implicit;
    _Atomic int state;  // 0 being built, 1 ready, -1 can't
    VkPipeline pipe;
} CpProg;
typedef struct {
    const u32 *vs, *ps;
    u32 w, h, vp[4];
    u32 prim, count;  // the same shaders with other vertices need not cover the same part
    VkFormat fmt[CP_TARGETS];
} CpKey;
typedef struct {
    CpKey k;
    CpProg* p;
    u32 draws, passed;
    int off;
} CpShape;
typedef struct { VkFormat fmt; u32 w, h, n; VkImage img; VkDeviceMemory mem; VkImageView view; } CpSpare;  // where a compared dispatch writes

static struct {
    int ok;  // 0 not made yet, -1 can't
    VkDescriptorSetLayout dsl, check_dsl;
    VkPipelineLayout pl, check_pl;
    VkPipeline check;
    VkDescriptorPool pool[NSLOT];
    CpProg* prog[1024];
    CpShape* shape[2048];
    CpSpare spare[32];
    u32 nspare;
    u8* res;  // CP_CHECKS results of 256 bytes: compared, different
    VkBuffer res_buf;
    struct { CpShape* s; int slot; } check_of[CP_CHECKS];
    u32 next_check;
    // the dispatches since the last full barrier: what they read and wrote
    int open, nread, nwrite;
    u64 read[64];
    struct { const Target* t; u32 slice; } write[32];
    u64 runs, joined, checks, hoisted;
} g_cp;
static int g_cp_turn = 1;  // D1_AB=compute

static void cp_barrier_done(void) { g_cp.open = g_cp.nread = g_cp.nwrite = 0; }

static int cp_on(void) {
    static int on = -1;
    if (on < 0) { const char* e = getenv("D1_COMPUTE_PASSES"); on = (!e || strcmp(e, "0")) && d1vk_storage_write(); }
    return on && g_cp_turn && g_cp.ok >= 0;
}
// How far two equal values of a format may be apart (one step of rounding), and the channels it has. 0: not handled.
static int cp_format(VkFormat f, float tol[2]) {
    const float step = 1.01f;
    tol[0] = tol[1] = 0;
    switch (f) {
    case VK_FORMAT_R8_UNORM: tol[0] = step / 255; return 1;
    case VK_FORMAT_R8G8_UNORM: tol[0] = step / 255; return 3;
    case VK_FORMAT_R8G8B8A8_UNORM: tol[0] = step / 255; return 15;
    case VK_FORMAT_R16_UNORM: tol[0] = step / 65535; return 1;
    case VK_FORMAT_R16G16_UNORM: tol[0] = step / 65535; return 3;
    case VK_FORMAT_R16G16B16A16_UNORM: tol[0] = step / 65535; return 15;
    case VK_FORMAT_A2B10G10R10_UNORM_PACK32: tol[0] = step / 1023; return 15;
    case VK_FORMAT_R16_SFLOAT: tol[0] = step / 16777216; tol[1] = step / 1024; return 1;
    case VK_FORMAT_R16G16_SFLOAT: tol[0] = step / 16777216; tol[1] = step / 1024; return 3;
    case VK_FORMAT_R16G16B16A16_SFLOAT: tol[0] = step / 16777216; tol[1] = step / 1024; return 15;
    case VK_FORMAT_B10G11R11_UFLOAT_PACK32: tol[0] = step / 524288; tol[1] = step / 32; return 7;
    case VK_FORMAT_R32_SFLOAT: tol[1] = 4.f / 8388608; return 1;
    case VK_FORMAT_R32G32_SFLOAT: tol[1] = 4.f / 8388608; return 3;
    case VK_FORMAT_R32G32B32A32_SFLOAT: tol[1] = 4.f / 8388608; return 15;
    default: return 0;
    }
}
static VkPipeline cp_pipeline(const u32* code, size_t words, VkPipelineLayout pl) {
    VkShaderModule mod = make_module(code, words);
    if (!mod) return VK_NULL_HANDLE;
    VkComputePipelineCreateInfo ci = {.sType = VK_STRUCTURE_TYPE_COMPUTE_PIPELINE_CREATE_INFO,
        .stage = {VK_STRUCTURE_TYPE_PIPELINE_SHADER_STAGE_CREATE_INFO, NULL, 0, VK_SHADER_STAGE_COMPUTE_BIT, mod, "main", NULL}, .layout = pl};
    VkPipeline p = VK_NULL_HANDLE;
    if (vkCreateComputePipelines(D.dev, D.pcache, 1, &ci, NULL, &p)) p = VK_NULL_HANDLE;
    vkDestroyShaderModule(D.dev, mod, NULL);
    return p;
}
static int cp_make(void) {
    VkDescriptorSetLayoutBinding b[BIND_COUNT + CP_TARGETS];
    for (u32 i = 0; i < BIND_COUNT + CP_TARGETS; i++)
        b[i] = (VkDescriptorSetLayoutBinding){i, i < 32 ? VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE : i < CP_FIRST ? VK_DESCRIPTOR_TYPE_SAMPLER : VK_DESCRIPTOR_TYPE_STORAGE_IMAGE,
                                              1, VK_SHADER_STAGE_COMPUTE_BIT, NULL};
    VkDescriptorSetLayoutCreateInfo dl = {VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO, NULL, 0, BIND_COUNT + CP_TARGETS, b};
    CK(vkCreateDescriptorSetLayout(D.dev, &dl, NULL, &g_cp.dsl));
    VkPushConstantRange pcr = {VK_SHADER_STAGE_COMPUTE_BIT, 0, GCN_PUSH_SIZE};
    VkPipelineLayoutCreateInfo pli = {VK_STRUCTURE_TYPE_PIPELINE_LAYOUT_CREATE_INFO, NULL, 0, 1, &g_cp.dsl, 1, &pcr};
    CK(vkCreatePipelineLayout(D.dev, &pli, NULL, &g_cp.pl));
    VkDescriptorSetLayoutBinding c[3];
    for (u32 i = 0; i < 3; i++)
        c[i] = (VkDescriptorSetLayoutBinding){i, i < 2 ? VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE : VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, 1, VK_SHADER_STAGE_COMPUTE_BIT, NULL};
    dl.bindingCount = 3; dl.pBindings = c;
    CK(vkCreateDescriptorSetLayout(D.dev, &dl, NULL, &g_cp.check_dsl));
    pcr.size = 16; pli.pSetLayouts = &g_cp.check_dsl;
    CK(vkCreatePipelineLayout(D.dev, &pli, NULL, &g_cp.check_pl));
    if (!(g_cp.check = cp_pipeline(pass_check_spv, sizeof pass_check_spv / 4, g_cp.check_pl))) return -1;
    VkDescriptorPoolSize ps[4] = {{VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE, CP_SETS * 32}, {VK_DESCRIPTOR_TYPE_SAMPLER, CP_SETS * 32},
                                  {VK_DESCRIPTOR_TYPE_STORAGE_IMAGE, CP_SETS * CP_TARGETS}, {VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, CP_SETS}};
    VkDescriptorPoolCreateInfo dpi = {VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO, NULL, 0, CP_SETS, 4, ps};
    for (int i = 0; i < NSLOT; i++) CK(vkCreateDescriptorPool(D.dev, &dpi, NULL, &g_cp.pool[i]));
    VkBufferCreateInfo bi = {VK_STRUCTURE_TYPE_BUFFER_CREATE_INFO, NULL, 0, CP_CHECKS * 256, VK_BUFFER_USAGE_STORAGE_BUFFER_BIT, VK_SHARING_MODE_EXCLUSIVE};
    CK(vkCreateBuffer(D.dev, &bi, NULL, &g_cp.res_buf));
    VkMemoryRequirements mr;
    vkGetBufferMemoryRequirements(D.dev, g_cp.res_buf, &mr);
    VkMemoryAllocateInfo ai = {VK_STRUCTURE_TYPE_MEMORY_ALLOCATE_INFO, NULL, mr.size,
                               d1vk_find_mem(mr.memoryTypeBits, VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT | VK_MEMORY_PROPERTY_HOST_COHERENT_BIT)};
    VkDeviceMemory mem;
    CK(vkAllocateMemory(D.dev, &ai, NULL, &mem));
    CK(vkBindBufferMemory(D.dev, g_cp.res_buf, mem, 0));
    CK(vkMapMemory(D.dev, mem, 0, VK_WHOLE_SIZE, 0, (void**)&g_cp.res));
    return 0;
}
static void* cp_build(void* arg) {
    CpProg* p = arg;
    p->pipe = cp_pipeline(p->spv, p->words, g_cp.pl);
    atomic_store_explicit(&p->state, p->pipe ? 1 : -1, memory_order_release);
    return NULL;
}
static CpProg* cp_prog(const ShaderEnt* ps) {
    ps = ps->canon ? ps->canon : ps;
    u64 at = ((u64)(uintptr_t)ps->spirv >> 4) * 0x9E3779B97F4A7C15ull >> 54;
    for (int i = 0; i < 1024; i++, at = (at + 1) & 1023) {
        CpProg* p = g_cp.prog[at];
        if (p && p->code == ps->spirv) return p;
        if (p) continue;
        if (i > 512 || !(p = calloc(1, sizeof *p))) return NULL;
        p->code = ps->spirv;
        p->spv = d1_pixel_to_compute(ps->spirv, ps->spirv_words, CP_FIRST, &p->words, &p->targets, &p->implicit);
        static const char* dump;
        if (!dump && !(dump = getenv("D1_COMPUTE_PASS_DUMP"))) dump = "";
        if (*dump) {  // the shaders asked about, to see why one can't be converted
            char f[1024];
            snprintf(f, sizeof f, "%s/ps_%010lx_%s.spv", dump, ps->addr, p->spv ? "yes" : "no");
            FILE* o = fopen(f, "wb");
            if (o) { fwrite(ps->spirv, 4, ps->spirv_words, o); fclose(o); }
        }
        pthread_t th;
        if (!p->spv || p->targets > CP_TARGETS) atomic_store(&p->state, -1);
        else if (pthread_create(&th, NULL, cp_build, p)) atomic_store(&p->state, -1);
        else pthread_detach(th);
        return g_cp.prog[at] = p;
    }
    return NULL;
}
static CpShape* cp_shape_of(const CpKey* k, CpProg* p) {
    u64 at = hash_bytes(k, sizeof *k) & 2047;
    for (int i = 0; i < 1024; i++, at = (at + 1) & 2047) {
        CpShape* s = g_cp.shape[at];
        if (s && !memcmp(&s->k, k, sizeof *k)) return s;
        if (s) continue;
        if (!(s = calloc(1, sizeof *s))) return NULL;
        s->k = *k; s->p = p;
        for (u32 i2 = 0; i2 < p->targets; i2++) {
            VkFormatProperties fp;
            vkGetPhysicalDeviceFormatProperties(d1vk_physical(), k->fmt[i2], &fp);
            if (!(fp.optimalTilingFeatures & VK_FORMAT_FEATURE_STORAGE_IMAGE_BIT)) s->off = 1;
        }
        return g_cp.shape[at] = s;
    }
    return NULL;
}
static u64 cp_base(const u32* t) { return (((u64)t[0] | (u64)(t[1] & 0xff) << 32) << 8) & ((1ull << 40) - 1); }

// The kind of draw this is, when a dispatch can do it. blend: blend_state_word's words. tex: its images' T#s (VS, then PS).
static CpShape* cp_shape(const u32* ctx, u32 prim, u32 count, Target* const* col, const ShaderEnt* vs, const ShaderEnt* ps, const u32* blend, u32 mask,
                         const u32* const* tex, int nvs, int ntex) {
    if (g_cp_turn && cp_on() && !g_cp.ok && (g_cp.ok = cp_make() ? -1 : 1) < 0) d1_log("[draw] no compute passes: can't be set up here");
    if (!cp_on() || g_cap_on || !col[0]) return NULL;
    u32 w = col[0]->w, h = col[0]->h;
    int n = 0;
    CpKey k;
    memset(&k, 0, sizeof k);
    for (int i = 0; i < 8; i++) {
        if (!col[i]) continue;
        float tol[2];
        int ch = cp_format(col[i]->fmt, tol);
        if (i != n || i >= CP_TARGETS || !ch || col[i]->depth || (blend[i] >> 30 & 1) || (mask >> (i * 4) & ch) != (u32)ch || col[i]->w != w || col[i]->h != h) return NULL;
        k.fmt[n++] = col[i]->fmt;
    }
    if (D.dep_clamp && (D.dep_clamp->w < w || D.dep_clamp->h < h)) return NULL;
    u32 tl = ctx[0x090], br = ctx[0x091];
    if ((tl & 0x7fff7fff) || ((br & 0x7fff) && (br & 0x7fff) < w) || ((br >> 16 & 0x7fff) && (br >> 16 & 0x7fff) < h)) return NULL;
    CpProg* p = cp_prog(ps);
    if (!p || p->targets != (u32)n || atomic_load_explicit(&p->state, memory_order_acquire) != 1) return NULL;
    for (int i = 0; i < ntex; i++) {
        for (int j = 0; j < n; j++) if (cp_base(tex[i]) == col[j]->addr) return NULL;
        // a sample without a level of detail becomes one of the only level there is
        if (p->implicit && i >= nvs && (tex[i][3] >> 16 & 0xf)) return NULL;
    }
    k.vs = (vs->canon ? vs->canon : vs)->spirv;
    k.ps = p->code;
    k.w = w; k.h = h;
    k.prim = prim; k.count = count;
    memcpy(k.vp, &ctx[0x10F], 16);
    CpShape* s = cp_shape_of(&k, p);
    return s && !s->off ? s : NULL;
}

static void cp_dispatch(const CpShape* s, VkDescriptorSet set, const u32* bind, const VkDescriptorType* type, const VkDescriptorImageInfo* ii, int nw,
                        const VkImageView* to, const u8* push) {
    VkWriteDescriptorSet wr[BIND_COUNT + CP_TARGETS];
    VkDescriptorImageInfo ti[CP_TARGETS];
    for (int i = 0; i < nw; i++)
        wr[i] = (VkWriteDescriptorSet){VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, NULL, set, bind[i], 0, 1, type[i], &ii[i], NULL, NULL};
    for (u32 i = 0; i < s->p->targets; i++) {
        ti[i] = (VkDescriptorImageInfo){VK_NULL_HANDLE, to[i], VK_IMAGE_LAYOUT_GENERAL};
        wr[nw++] = (VkWriteDescriptorSet){VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, NULL, set, CP_FIRST + i, 0, 1, VK_DESCRIPTOR_TYPE_STORAGE_IMAGE, &ti[i], NULL, NULL};
    }
    vkUpdateDescriptorSets(D.dev, (u32)nw, wr, 0, NULL);
    vkCmdBindPipeline(D.cb, VK_PIPELINE_BIND_POINT_COMPUTE, s->p->pipe);
    vkCmdBindDescriptorSets(D.cb, VK_PIPELINE_BIND_POINT_COMPUTE, g_cp.pl, 0, 1, &set, 0, NULL);
    vkCmdPushConstants(D.cb, g_cp.pl, VK_SHADER_STAGE_COMPUTE_BIT, 0, GCN_PUSH_SIZE, push);
    vkCmdDispatch(D.cb, (s->k.w + PIXEL_COMPUTE_GROUP - 1) / PIXEL_COMPUTE_GROUP, (s->k.h + PIXEL_COMPUTE_GROUP - 1) / PIXEL_COMPUTE_GROUP, 1);
}
static VkDescriptorSet cp_set(VkDescriptorSetLayout l) {
    VkDescriptorSetAllocateInfo ai = {VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO, NULL, g_cp.pool[D.cur], 1, &l};
    VkDescriptorSet set = VK_NULL_HANDLE;
    return vkAllocateDescriptorSets(D.dev, &ai, &set) ? VK_NULL_HANDLE : set;
}

// Instead of the draw. 0: it has to be drawn.
static int cp_run(CpShape* s, Target* const* col, const u32* slice, const u32* bind, const VkDescriptorType* type, const VkDescriptorImageInfo* ii, int nw,
                  const u8* push, const u32* const* tex, int ntex) {
    VkDescriptorSet set = cp_set(g_cp.dsl);
    if (!set) return 0;
    int n = (int)s->p->targets;
    for (int i = 0; i < n; i++)
        if (cs_storage_usage(col[i])) { s->off = 1; return 0; }
    int wait = !g_cp.open || g_cp.nread + ntex > 64 || g_cp.nwrite + n > 32 || D.npend + n > 32;
    for (int i = 0; i < n && !wait; i++) {
        for (int j = 0; j < g_cp.nwrite; j++) wait |= g_cp.write[j].t == col[i] && g_cp.write[j].slice == slice[i];
        for (int j = 0; j < g_cp.nread; j++) wait |= g_cp.read[j] == col[i]->addr;
    }
    // The open pass isn't in the command buffer yet and has nothing to do with this: the dispatch goes before it, with those
    // already there, instead of between it and the next one.
    int before = D.rendering && pass_waits() && !D.nlab;
    for (int i = 0; i < n && before; i++) before = !target_in_pass(col[i]) && !pass_reads(col[i]) && !pass_draws_to(col[i]->addr);
    for (int i = 0; i < ntex && before; i++) before = !pass_draws_to(cp_base(tex[i]));
    if (D.rendering && !before) end_rendering();
    else if (wait && !D.bar_tail) memory_barrier();
    else if (!wait) g_cp.joined++;
    g_cp.hoisted += (u64)before;
    for (int i = 0; i < n; i++) if (col[i]->fresh) { image_barrier(col[i]->img, 0); col[i]->fresh = 0; }
    VkImageView to[CP_TARGETS];
    for (int i = 0; i < n; i++) to[i] = col[i]->layers > 1 ? col[i]->lview[slice[i]] : col[i]->view;
    gp_copy(14);
    cp_dispatch(s, set, bind, type, ii, nw, to, push);
    gp_mark(0);
    // Like a pass that ended without its full barrier: whoever needs what was written here adds it.
    g_cp.open = 1;
    for (int i = 0; i < ntex; i++) g_cp.read[g_cp.nread++] = cp_base(tex[i]);
    u64 sync = D.pass_sync;
    D.pass_sync = g_sync;
    for (int i = 0; i < n; i++) {
        g_cp.write[g_cp.nwrite].t = col[i]; g_cp.write[g_cp.nwrite++].slice = slice[i];
        pend_add(col[i]);
        // The pass that stays open brings no full barrier with it, as a new one would: whoever samples this asks for it.
        for (int j = 0; j < D.npend && before; j++) if (D.pend[j].t == col[i]) D.pend[j].sync = g_sync - 1;
    }
    if (before) D.pass_sync = sync;  // still the open pass's
    D.pass_pend = 1;
    D.bar_tail = 0;
    g_cp.runs++;
    return 1;
}

static VkImageView cp_spare(VkFormat fmt, u32 w, u32 h, u32 n) {
    for (u32 i = 0; i < g_cp.nspare; i++) {
        CpSpare* s = &g_cp.spare[i];
        if (s->fmt == fmt && s->w == w && s->h == h && s->n == n) return s->view;
    }
    if (g_cp.nspare == 32) {  // the oldest goes, once the batches that use it are done
        retire_image(g_cp.spare[0].img, g_cp.spare[0].mem, g_cp.spare[0].view);
        memmove(&g_cp.spare[0], &g_cp.spare[1], 31 * sizeof g_cp.spare[0]);
        g_cp.nspare--;
    }
    CpSpare s = {fmt, w, h, n, VK_NULL_HANDLE, VK_NULL_HANDLE, VK_NULL_HANDLE};
    VkImageCreateInfo ii = {VK_STRUCTURE_TYPE_IMAGE_CREATE_INFO, NULL, 0, VK_IMAGE_TYPE_2D, fmt, {w, h, 1}, 1, 1, VK_SAMPLE_COUNT_1_BIT,
                            VK_IMAGE_TILING_OPTIMAL, VK_IMAGE_USAGE_SAMPLED_BIT | VK_IMAGE_USAGE_STORAGE_BIT, VK_SHARING_MODE_EXCLUSIVE};
    if (vkCreateImage(D.dev, &ii, NULL, &s.img)) return VK_NULL_HANDLE;
    if (image_memory(s.img, &s.mem, NULL)) { vkDestroyImage(D.dev, s.img, NULL); return VK_NULL_HANDLE; }
    VkImageViewCreateInfo vi = {VK_STRUCTURE_TYPE_IMAGE_VIEW_CREATE_INFO, NULL, 0, s.img, VK_IMAGE_VIEW_TYPE_2D, fmt, {0}, {VK_IMAGE_ASPECT_COLOR_BIT, 0, 1, 0, 1}};
    if (vkCreateImageView(D.dev, &vi, NULL, &s.view)) { retire_image(s.img, s.mem, VK_NULL_HANDLE); return VK_NULL_HANDLE; }
    image_barrier(s.img, 0);
    g_cp.spare[g_cp.nspare++] = s;
    return s.view;
}
// The game's own draw is in the targets: compares it with what the dispatch gives.
static void cp_check(CpShape* s, Target* const* col, const u32* slice, const u32* bind, const VkDescriptorType* type, const VkDescriptorImageInfo* ii, int nw,
                     const u8* push) {
    u32 at = g_cp.next_check % CP_CHECKS;
    if (g_cp.check_of[at].s) return;  // all in use
    end_rendering();
    u32 n = s->p->targets;
    VkImageView to[CP_TARGETS];
    VkDescriptorSet set = cp_set(g_cp.dsl), cs[CP_TARGETS];
    if (!set) return;
    for (u32 i = 0; i < n; i++)
        if (!(to[i] = cp_spare(s->k.fmt[i], s->k.w, s->k.h, i)) || !(cs[i] = cp_set(g_cp.check_dsl))) return;
    g_cp.next_check++;
    memset(g_cp.res + at * 256, 0, 8);
    cp_dispatch(s, set, bind, type, ii, nw, to, push);
    memory_barrier();
    vkCmdBindPipeline(D.cb, VK_PIPELINE_BIND_POINT_COMPUTE, g_cp.check);
    for (u32 i = 0; i < n; i++) {
        VkDescriptorImageInfo in[2] = {{VK_NULL_HANDLE, col[i]->layers > 1 ? col[i]->lview[slice[i]] : col[i]->view, VK_IMAGE_LAYOUT_GENERAL},
                                       {VK_NULL_HANDLE, to[i], VK_IMAGE_LAYOUT_GENERAL}};
        VkDescriptorBufferInfo bi = {g_cp.res_buf, at * 256, 8};
        VkWriteDescriptorSet wr[2] = {{VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, NULL, cs[i], 0, 0, 1, VK_DESCRIPTOR_TYPE_SAMPLED_IMAGE, &in[0], NULL, NULL},
                                      {VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET, NULL, cs[i], 2, 0, 1, VK_DESCRIPTOR_TYPE_STORAGE_BUFFER, NULL, &bi, NULL}};
        VkWriteDescriptorSet second = wr[0];
        second.dstBinding = 1; second.pImageInfo = &in[1];
        vkUpdateDescriptorSets(D.dev, 2, wr, 0, NULL);
        vkUpdateDescriptorSets(D.dev, 1, &second, 0, NULL);
        struct { u32 w, h; float tol[2]; } pc = {s->k.w, s->k.h, {0}};
        cp_format(s->k.fmt[i], pc.tol);
        vkCmdBindDescriptorSets(D.cb, VK_PIPELINE_BIND_POINT_COMPUTE, g_cp.check_pl, 0, 1, &cs[i], 0, NULL);
        vkCmdPushConstants(D.cb, g_cp.check_pl, VK_SHADER_STAGE_COMPUTE_BIT, 0, 16, &pc);
        vkCmdDispatch(D.cb, (s->k.w + 7) / 8, (s->k.h + 7) / 8, 1);
    }
    VkMemoryBarrier mb = {VK_STRUCTURE_TYPE_MEMORY_BARRIER, NULL, VK_ACCESS_SHADER_WRITE_BIT, VK_ACCESS_HOST_READ_BIT};
    vkCmdPipelineBarrier(D.cb, VK_PIPELINE_STAGE_COMPUTE_SHADER_BIT, VK_PIPELINE_STAGE_HOST_BIT, 0, 1, &mb, 0, NULL, 0, NULL);
    memory_barrier();
    g_cp.check_of[at].s = s;
    g_cp.check_of[at].slot = D.cur;
    g_cp.checks++;
}
// Draw it and compare?
static int cp_check_due(CpShape* s) { return s->draws++ % 64 == 0 || s->passed < CP_TRUST; }

// The GPU has finished this batch.
static void cp_collect(int slot) {
    if (g_cp.ok <= 0) return;
    vkResetDescriptorPool(D.dev, g_cp.pool[slot], 0);
    for (int i = 0; i < CP_CHECKS; i++) {
        CpShape* s = g_cp.check_of[i].s;
        if (!s || g_cp.check_of[i].slot != slot) continue;
        g_cp.check_of[i].s = NULL;
        u32 r[2];
        memcpy(r, g_cp.res + i * 256, 8);
        if (s->off) continue;
        if (r[0] == s->k.w * s->k.h * s->p->targets && !r[1]) {
            if (++s->passed == CP_TRUST) d1_log("[draw] compute pass %ux%u format %d: same as drawn, in use", s->k.w, s->k.h, (int)s->k.fmt[0]);
            continue;
        }
        s->off = 1;
        d1_log("[draw] compute pass %ux%u format %d (primitive %u, %u vertices): %u of %u texels differ after %u equal ones: drawn from now on", s->k.w, s->k.h, (int)s->k.fmt[0], s->k.prim, s->k.count, r[1], r[0], s->passed);
    }
}
static void cp_report(void) {
    if (g_cp.runs || g_cp.checks)
        d1_log("[pass] %lu full-screen draws run as compute (%lu of them with no barrier before, %lu moved ahead of an open pass), %lu drawn and compared", g_cp.runs, g_cp.joined, g_cp.hoisted, g_cp.checks);
    g_cp.runs = g_cp.hoisted = g_cp.joined = g_cp.checks = 0;
}
