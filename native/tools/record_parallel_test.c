// SPDX-License-Identifier: GPL-2.0-or-later
// Long passes recorded on worker threads (draw.c, "Recording long passes on several threads") against the same passes
// recorded by one thread: random batches go through the real pass, queue and submit code, and what the submitted
// command buffers would make the GPU do must be the same, in the same order, with the same state at every draw. No Vulkan device.
// Built with -fsanitize=thread it checks the hand-over too.
#ifdef NDEBUG
#error This standalone regression requires assertions; compile with -UNDEBUG.
#endif
#include "../src/draw.c"
#include <assert.h>

#define X(n) PFN_##n n;
FUNCS(X)
#undef X

void d1_log(const char* fmt, ...) { (void)fmt; }
void d1_gpu_gone(const char* what, int r) { fprintf(stderr, "%s: %d\n", what, r); abort(); }
int d1vk_depth_bounds(void) { return 1; }
int d1_render_height(void) { return 1080; }
u32 d1vk_queue_family(void) { return 0; }
VkQueue d1vk_queue(void) { return NULL; }
pthread_mutex_t* d1vk_lock(void) { static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER; return &m; }
void d1vk_sync_memory(void) {}
u32 d1vk_geo_record(VkCommandBuffer cb, u64 tl) { return 0; }
void d1vk_geo_submit(u64 done, u64 v) { (void)done; (void)v; }
VkCommandBuffer d1vk_mirror_record(u32 slot) { return NULL; }
void d1_ftl_qsubmit(u64 v) { (void)v; }
void d1_ftl_gpu_time(u64 v, u64 ns) { (void)v; (void)ns; }
u64 d1_ws_now(void) { return 0; }
void d1_ws_add(const char* w, u64 a, u64 b) { (void)w; (void)a; (void)b; }
u64 d1_flip_count(void) { return 0; }
u64 d1_tsc_freq(void) { return 1000000000; }
u32 d1vk_find_mem(u32 bits, VkMemoryPropertyFlags want) { (void)bits; (void)want; return 0; }
void d1_geo_drop(u64 addr, u64 len) { (void)addr; (void)len; }

// A command buffer that writes down what it is told. State it was never given is POISON: a draw must not depend on it.
#define POISON 0xDEADBEEFu
enum { S_VP, S_SC, S_CULL, S_FRONT, S_TOPO, S_RESTART, S_DTE, S_DWE, S_DCOP, S_DBT, S_DB, S_BIAS, S_BLEND, S_STEN,
       S_SOP, S_CM = S_SOP + 2, S_WM = S_CM + 2, S_REF = S_WM + 2, S_PIPE = S_REF + 2, S_SET, S_PUSH, S_N };
typedef struct { u32 kind, sec; u64 v[4]; struct Cb* ex; } Op;  // sec: begins a pass made of secondaries
typedef struct Cb {
    int level, open, inside, sec, pool;
    u32 st[S_N];
    u64 ib;
    Op* op;
    int n, cap;
} Cb;
enum { O_BAR, O_BEGIN, O_END, O_DRAW, O_CLEAR, O_EXEC };
static Cb g_cb[8192];
static _Atomic int g_ncb, g_execs;
#define CB(c) ((Cb*)(c))
static u32 h32(const void* p, size_t n) { u32 h = 2166136261u; for (size_t i = 0; i < n; i++) h = (h ^ ((const u8*)p)[i]) * 16777619u; return h; }
static void put(VkCommandBuffer c, Op o) {
    Cb* b = CB(c);
    assert(b->open);
    if (b->n == b->cap) b->op = realloc(b->op, (size_t)(b->cap = b->cap ? b->cap * 2 : 64) * sizeof(Op));
    b->op[b->n++] = o;
}
static VkResult VKAPI_CALL m_alloc(VkDevice d, const VkCommandBufferAllocateInfo* ai, VkCommandBuffer* out) {
    (void)d;
    for (u32 i = 0; i < ai->commandBufferCount; i++) {
        int k = atomic_fetch_add(&g_ncb, 1);
        assert(k < 8192);
        g_cb[k].level = ai->level;
        g_cb[k].pool = (int)(uintptr_t)ai->commandPool;
        out[i] = (VkCommandBuffer)&g_cb[k];
    }
    return VK_SUCCESS;
}
static VkResult VKAPI_CALL m_pool(VkDevice d, const VkCommandPoolCreateInfo* ci, const VkAllocationCallbacks* a, VkCommandPool* out) {
    static uintptr_t n;
    (void)d; (void)ci; (void)a;
    *out = (VkCommandPool)++n;
    return VK_SUCCESS;
}
static VkResult VKAPI_CALL m_reset_pool(VkDevice d, VkCommandPool p, VkCommandPoolResetFlags f) {
    (void)d; (void)f;
    for (int i = 0; i < g_ncb; i++) if (g_cb[i].pool == (int)(uintptr_t)p) { assert(!g_cb[i].open); g_cb[i].n = 0; }
    return VK_SUCCESS;
}
static VkResult VKAPI_CALL m_begin_cb(VkCommandBuffer c, const VkCommandBufferBeginInfo* bi) {
    Cb* b = CB(c);
    assert(!b->open && !b->n);  // its pool was reset since the last use
    b->open = 1;
    b->inside = b->sec = 0;
    for (int i = 0; i < S_N; i++) b->st[i] = POISON;
    b->ib = POISON;
    if (b->level == VK_COMMAND_BUFFER_LEVEL_SECONDARY) {
        const VkCommandBufferInheritanceRenderingInfo* ri = bi->pInheritanceInfo->pNext;
        assert((bi->flags & VK_COMMAND_BUFFER_USAGE_RENDER_PASS_CONTINUE_BIT) && ri->rasterizationSamples == VK_SAMPLE_COUNT_1_BIT);
        b->inside = 1;
        b->sec = (int)h32(ri->pColorAttachmentFormats, ri->colorAttachmentCount * 4) ^ (int)(ri->depthAttachmentFormat * 31 + ri->stencilAttachmentFormat);
    }
    return VK_SUCCESS;
}
static VkResult VKAPI_CALL m_end_cb(VkCommandBuffer c) { Cb* b = CB(c); assert(b->open && b->inside == (b->level == VK_COMMAND_BUFFER_LEVEL_SECONDARY)); b->open = 0; return VK_SUCCESS; }
static void VKAPI_CALL m_barrier(VkCommandBuffer c, VkPipelineStageFlags s, VkPipelineStageFlags d, VkDependencyFlags f, u32 mc, const VkMemoryBarrier* mb,
                                 u32 bc, const VkBufferMemoryBarrier* bb, u32 ic, const VkImageMemoryBarrier* ib) {
    (void)f; (void)bc; (void)bb;
    assert(!CB(c)->inside);
    put(c, (Op){O_BAR, 0, {s, d, mc ? mb->srcAccessMask ^ (u64)mb->dstAccessMask << 32 : 0, ic ? (uintptr_t)ib->image : 0}, NULL});
}
static VkFormat g_fmt_of_view[16];
static void VKAPI_CALL m_begin(VkCommandBuffer c, const VkRenderingInfo* ri) {
    Cb* b = CB(c);
    assert(!b->inside);
    b->inside = 1;
    b->sec = ri->flags & VK_RENDERING_CONTENTS_SECONDARY_COMMAND_BUFFERS_BIT ? 1 : 0;
    VkFormat f[8] = {0};
    u32 h = h32(&ri->renderArea, sizeof ri->renderArea);
    for (u32 i = 0; i < ri->colorAttachmentCount; i++) {
        uintptr_t v = (uintptr_t)ri->pColorAttachments[i].imageView;
        f[i] = g_fmt_of_view[v];
        h = h * 31 + (u32)v + ri->pColorAttachments[i].loadOp;
    }
    const VkRenderingAttachmentInfo *d = ri->pDepthAttachment, *s = ri->pStencilAttachment;
    if (d) h = h * 31 + (u32)(uintptr_t)d->imageView + d->loadOp * 7 + h32(&d->clearValue, 4);
    if (s) h = h * 31 + (u32)(uintptr_t)s->imageView + s->loadOp * 7;
    u32 want = h32(f, ri->colorAttachmentCount * 4) ^ ((d ? g_fmt_of_view[(uintptr_t)d->imageView] : 0) * 31 + (s ? g_fmt_of_view[(uintptr_t)s->imageView] : 0));
    put(c, (Op){O_BEGIN, (u32)b->sec, {h, want, 0, 0}, NULL});
}
static void VKAPI_CALL m_end(VkCommandBuffer c) { assert(CB(c)->inside); CB(c)->inside = 0; put(c, (Op){.kind = O_END}); }
static void VKAPI_CALL m_exec(VkCommandBuffer c, u32 n, const VkCommandBuffer* s) {
    assert(CB(c)->inside && CB(c)->sec && n);
    for (u32 i = 0; i < n; i++) {
        assert(!CB(s[i])->open && CB(s[i])->n && CB(s[i])->level == VK_COMMAND_BUFFER_LEVEL_SECONDARY);
        put(c, (Op){O_EXEC, 0, {0}, CB(s[i])});
        g_execs++;
    }
}
static void VKAPI_CALL m_clear(VkCommandBuffer c, u32 n, const VkClearAttachment* a, u32 m, const VkClearRect* r) {
    assert(CB(c)->inside && n == 1 && m == 1);
    put(c, (Op){O_CLEAR, 0, {a->aspectMask, h32(&a->clearValue, 8), h32(r, sizeof *r), 0}, NULL});
}
#define SET(i, v) (CB(c)->st[i] = (v))
static void draw_op(VkCommandBuffer c, u64 a, u64 b, u64 ib) {
    Cb* k = CB(c);
    assert(k->inside);
    for (int i = 0; i < S_N; i++) if (i != S_DB || k->st[S_DBT] == h32(&(u32){1}, 4)) assert(k->st[i] != POISON);
    u32 st[S_N];
    memcpy(st, k->st, sizeof st);
    if (st[S_DBT] != h32(&(u32){1}, 4)) st[S_DB] = 0;  // unused then
    put(c, (Op){O_DRAW, 0, {a, b, h32(st, sizeof st), ib}, NULL});
}
static void VKAPI_CALL m_draw(VkCommandBuffer c, u32 n, u32 in, u32 f, u32 b) { (void)f; (void)b; draw_op(c, n, in, 0); }
static void VKAPI_CALL m_drawi(VkCommandBuffer c, u32 n, u32 in, u32 f, s32 b, u32 fi) { (void)b; (void)fi; assert(CB(c)->ib != POISON); draw_op(c, n, in, CB(c)->ib + f * 2ull); }
static void VKAPI_CALL m_ib(VkCommandBuffer c, VkBuffer b, VkDeviceSize o, VkIndexType t) { assert(t == VK_INDEX_TYPE_UINT16); CB(c)->ib = ((u64)(uintptr_t)b << 32) + o; }
static void VKAPI_CALL m_pipe(VkCommandBuffer c, VkPipelineBindPoint p, VkPipeline v) { (void)p; SET(S_PIPE, h32(&v, 8)); }
static void VKAPI_CALL m_set(VkCommandBuffer c, VkPipelineBindPoint p, VkPipelineLayout l, u32 f, u32 n, const VkDescriptorSet* s, u32 dn, const u32* dp) {
    (void)p; (void)l; (void)f; (void)n; (void)dn; (void)dp; SET(S_SET, h32(s, 8)); }
static void VKAPI_CALL m_push(VkCommandBuffer c, VkPipelineLayout l, VkShaderStageFlags s, u32 o, u32 n, const void* p) { (void)l; (void)s; (void)o; SET(S_PUSH, h32(p, n)); }
static void VKAPI_CALL m_vp(VkCommandBuffer c, u32 f, u32 n, const VkViewport* v) { (void)f; (void)n; SET(S_VP, h32(v, sizeof *v)); }
static void VKAPI_CALL m_sc(VkCommandBuffer c, u32 f, u32 n, const VkRect2D* v) { (void)f; (void)n; SET(S_SC, h32(v, sizeof *v)); }
#define U32SET(name, i) static void VKAPI_CALL name(VkCommandBuffer c, u32 v) { SET(i, h32(&v, 4)); }
U32SET(m_cull, S_CULL) U32SET(m_restart, S_RESTART) U32SET(m_dte, S_DTE) U32SET(m_dwe, S_DWE) U32SET(m_dbt, S_DBT) U32SET(m_sten, S_STEN)
static void VKAPI_CALL m_front(VkCommandBuffer c, VkFrontFace v) { SET(S_FRONT, h32(&v, 4)); }
static void VKAPI_CALL m_topo(VkCommandBuffer c, VkPrimitiveTopology v) { SET(S_TOPO, h32(&v, 4)); }
static void VKAPI_CALL m_dcop(VkCommandBuffer c, VkCompareOp v) { SET(S_DCOP, h32(&v, 4)); }
static void VKAPI_CALL m_db(VkCommandBuffer c, float a, float b) { SET(S_DB, h32((float[]){a, b}, 8)); }
static void VKAPI_CALL m_bias(VkCommandBuffer c, float a, float b, float d) { SET(S_BIAS, h32((float[]){a, b, d}, 12)); }
static void VKAPI_CALL m_blend(VkCommandBuffer c, const float v[4]) { SET(S_BLEND, h32(v, 16)); }
static void VKAPI_CALL m_sop(VkCommandBuffer c, VkStencilFaceFlags f, VkStencilOp a, VkStencilOp b, VkStencilOp d, VkCompareOp e) { SET(S_SOP + (int)f - 1, h32((u32[]){a, b, d, e}, 16)); }
static void VKAPI_CALL m_cm(VkCommandBuffer c, VkStencilFaceFlags f, u32 v) { SET(S_CM + (int)f - 1, h32(&v, 4)); }
static void VKAPI_CALL m_wm(VkCommandBuffer c, VkStencilFaceFlags f, u32 v) { SET(S_WM + (int)f - 1, h32(&v, 4)); }
static void VKAPI_CALL m_ref(VkCommandBuffer c, VkStencilFaceFlags f, u32 v) { SET(S_REF + (int)f - 1, h32(&v, 4)); }
static VkResult VKAPI_CALL m_wait(VkDevice d, u32 n, const VkFence* f, VkBool32 a, u64 t) { (void)d; (void)n; (void)f; (void)a; (void)t; return VK_SUCCESS; }
static VkResult VKAPI_CALL m_reset_f(VkDevice d, u32 n, const VkFence* f) { (void)d; (void)n; (void)f; return VK_SUCCESS; }
static VkResult VKAPI_CALL m_reset_d(VkDevice d, VkDescriptorPool p, VkDescriptorPoolResetFlags f) { (void)d; (void)p; (void)f; return VK_SUCCESS; }

// What the GPU gets, secondaries put in their place.
typedef struct { u64* v; int n, cap, draws, clears; } Trace;
static Trace g_tr[2];
static Trace* g_t;
static void trace(Op o) {
    if (g_t->n + 5 > g_t->cap) g_t->v = realloc(g_t->v, (size_t)(g_t->cap = g_t->cap ? g_t->cap * 2 : 4096) * 8);
    g_t->v[g_t->n++] = o.kind;
    for (int i = 0; i < 4; i++) g_t->v[g_t->n++] = o.v[i];
    g_t->draws += o.kind == O_DRAW;
    g_t->clears += o.kind == O_CLEAR;
}
static VkResult VKAPI_CALL m_submit(VkQueue q, u32 n, const VkSubmitInfo* si, VkFence f) {
    (void)q; (void)f;
    assert(n == 1);
    for (u32 i = 0; i < si->commandBufferCount; i++) {
        Cb* b = CB(si->pCommandBuffers[i]);
        assert(!b->open && b->level == VK_COMMAND_BUFFER_LEVEL_PRIMARY);
        u64 want = 0;
        for (int k = 0; k < b->n; k++) {
            if (b->op[k].kind == O_BEGIN) want = b->op[k].v[1];
            if (b->op[k].kind != O_EXEC) { trace(b->op[k]); continue; }
            Cb* s = b->op[k].ex;
            assert((u32)s->sec == (u32)want);  // inherited formats are the attachments'
            for (int j = 0; j < s->n; j++) trace(s->op[j]);
        }
    }
    return VK_SUCCESS;
}

static u32 g_seed;
static u32 rnd(u32 n) { g_seed ^= g_seed << 13; g_seed ^= g_seed >> 17; g_seed ^= g_seed << 5; return g_seed % n; }
static Target g_tgt[6];
static void targets(void) {
    memset(g_tgt, 0, sizeof g_tgt);
    for (int i = 0; i < 6; i++) {
        Target* t = &g_tgt[i];
        t->w = i == 1 ? 1280 : 1920; t->h = i == 1 ? 720 : 1080;
        t->layers = 1;
        t->depth = i >= 4;
        t->fmt = i == 5 ? VK_FORMAT_D32_SFLOAT : i == 4 ? VK_FORMAT_D32_SFLOAT_S8_UINT : i == 0 ? VK_FORMAT_R16G16B16A16_SFLOAT : VK_FORMAT_R8G8B8A8_UNORM;
        t->img = (VkImage)(uintptr_t)(i + 1);
        t->view = (VkImageView)(uintptr_t)(i + 1);
        if (i == 4) t->aview = t->view;
        t->fresh = 1;
        g_fmt_of_view[i + 1] = t->fmt;
    }
}
static void one_draw(Target** col, u32* slice, Target* dep, int busy) {
    D.draws++;
    begin_batch();
    D.pass_same_targets = pass_matches(col, slice, dep);
    if (!rnd(busy ? 60 : 600)) g_sync++;
    if (!rnd(busy ? 40 : 400)) sample_sync(&g_tgt[rnd(6)]);
    D.pass_same_targets = 0;
    VkPipeline pipe = (VkPipeline)(uintptr_t)(1 + rnd(3));
    if (dep && !rnd(150)) {  // a clear through the depth state, sometimes folded into the pass's start
        VkClearAttachment cl = {VK_IMAGE_ASPECT_DEPTH_BIT, 0, {.depthStencil = {rnd(100) / 100.0f, 0}}};
        ensure_pass(col, slice, dep, !col[0] && rnd(2) ? &cl : NULL, VK_NULL_HANDLE);
        if (cl.aspectMask) {
            VkClearRect cr = {{{0, 0}, {1 + rnd(64), 64}}, 0, 1};
            issue_pass_commands();
            if (pass_start.held) queue_clear(&cl, &cr);
            else vkCmdClearAttachments(D.cb, 1, &cl, 1, &cr);
        }
        return;
    }
    ensure_pass(col, slice, dep, NULL, pipe);
    prepare_pass_draw();
    DynState n = {.vp = {0, 0, 100.0f + rnd(2), 100, 0, 1}, .sc = {{0, 0}, {1 + rnd(3), 9}}, .cull = rnd(3), .front = rnd(2), .topo = rnd(4), .dte = rnd(2),
                  .dwe = rnd(2), .dcop = rnd(8), .dbt = !rnd(5), .sten = rnd(2), .dlo = rnd(3) / 4.0f, .dhi = 1, .ref = {rnd(4), rnd(4)}, .bias = {rnd(2), 0, 1}};
    u32 push[GCN_PUSH_SIZE / 4];
    for (u32 i = 0; i < GCN_PUSH_SIZE / 4; i++) push[i] = rnd(1u << 30);
    VkDescriptorSet set = (VkDescriptorSet)(uintptr_t)(1 + rnd(5));
    D.slot[D.cur].ndraw++;
    int indexed = rnd(4) != 0;
    u32 count = 1 + rnd(1000), inst = 1 + rnd(3);
    VkBuffer ib = (VkBuffer)(uintptr_t)(1 + rnd(3));
    u64 off = rnd(1000) * 2;
    if (pass_start.held || pass_start.pending || queued_draws) queue_draw(pipe, set, push, GCN_PUSH_SIZE, &n, indexed, ib, off, VK_INDEX_TYPE_UINT16, count, inst);
    else record_draw(&g_rec, pipe, set, push, GCN_PUSH_SIZE, &n, indexed, ib, off, VK_INDEX_TYPE_UINT16, count, inst);
}
static void run(int parallel, u32 seed) {
    g_t = &g_tr[parallel];
    g_t->n = g_t->draws = g_t->clears = 0;
    g_seed = seed;
    int workers = g_par.n;
    if (!parallel) g_par.n = 0;
    targets();
    g_sync = 1;
    static const u32 lens[] = {1, 5, 127, 128, 129, 255, 256, 257, 700, 3000};
    for (int batch = 0; batch < 12; batch++) {
        int passes = batch == 5 ? 3 * PAR_PASSES : 1 + (int)rnd(12);  // more long passes than a batch has places for
        for (int p = 0; p < passes; p++) {
            Target *col[8] = {0}, *dep = rnd(4) ? &g_tgt[4 + rnd(2)] : NULL;
            u32 slice[8] = {0};
            if (rnd(4) || !dep) col[0] = &g_tgt[rnd(4)];
            if (col[0] && !rnd(3)) col[2] = &g_tgt[(col[0] - g_tgt + 1) % 4];
            u32 len = batch == 5 ? 130 : lens[rnd(10)];
            int busy = !rnd(3);
            for (u32 i = 0; i < len; i++) one_draw(col, slice, dep, busy);
        }
        flush_locked_mode(!rnd(3));
    }
    flush_locked_mode(1);
    assert(!queued_draws && !pass_start.held && !g_par.npass && !g_par.ncb);
    g_par.n = workers;
}

int main(void) {
    vkAllocateCommandBuffers = m_alloc; vkCreateCommandPool = m_pool; vkResetCommandPool = m_reset_pool;
    vkBeginCommandBuffer = m_begin_cb; vkEndCommandBuffer = m_end_cb; vkCmdPipelineBarrier = m_barrier;
    vkCmdBeginRendering = m_begin; vkCmdEndRendering = m_end; vkCmdExecuteCommands = m_exec; vkCmdClearAttachments = m_clear;
    vkCmdDraw = m_draw; vkCmdDrawIndexed = m_drawi; vkCmdBindIndexBuffer = m_ib; vkCmdBindPipeline = m_pipe; vkCmdBindDescriptorSets = m_set;
    vkCmdPushConstants = m_push; vkCmdSetViewport = m_vp; vkCmdSetScissor = m_sc; vkCmdSetCullMode = m_cull; vkCmdSetFrontFace = m_front;
    vkCmdSetPrimitiveTopology = m_topo; vkCmdSetPrimitiveRestartEnable = m_restart; vkCmdSetDepthTestEnable = m_dte; vkCmdSetDepthWriteEnable = m_dwe;
    vkCmdSetDepthCompareOp = m_dcop; vkCmdSetDepthBoundsTestEnable = m_dbt; vkCmdSetDepthBounds = m_db; vkCmdSetDepthBias = m_bias;
    vkCmdSetBlendConstants = m_blend; vkCmdSetStencilTestEnable = m_sten; vkCmdSetStencilOp = m_sop; vkCmdSetStencilCompareMask = m_cm;
    vkCmdSetStencilWriteMask = m_wm; vkCmdSetStencilReference = m_ref; vkWaitForFences = m_wait; vkResetFences = m_reset_f;
    vkResetDescriptorPool = m_reset_d; vkQueueSubmit = m_submit;
    assert(par_workers(2) == 0 && par_workers(4) == 0 && par_workers(8) == 1 && par_workers(16) == 2 && par_workers(64) == 2);
    D.merge_passes = 1;
    for (int i = 0; i < NSLOT; i++) {
        VkCommandPoolCreateInfo ci = {0};
        vkCreateCommandPool(NULL, &ci, NULL, &D.slot[i].pool);
        VkCommandBufferAllocateInfo ai = {.commandPool = D.slot[i].pool, .commandBufferCount = 1};
        vkAllocateCommandBuffers(NULL, &ai, &D.slot[i].cb);
    }
    int draws = 0, clears = 0;
    for (int w = 1; w <= RP_THREADS; w++) {
        setenv("D1_DRAW_RECORD_THREADS", (char[]){(char)('0' + w), 0}, 1);
        par_init();
        assert(g_par.n == w);
        for (u32 seed = 1; seed <= 6; seed++) {
            int before = g_execs;
            run(0, seed * 7919 + (u32)w);
            assert(g_execs == before);
            run(1, seed * 7919 + (u32)w);
            assert(g_execs > before);
            assert(g_tr[0].n == g_tr[1].n && !memcmp(g_tr[0].v, g_tr[1].v, (size_t)g_tr[0].n * 8));
            draws += g_tr[1].draws; clears += g_tr[1].clears;
        }
        rp_stop(&g_par.pool);
        for (int i = 0; i < NSLOT; i++) memset(D.slot[i].rec, 0, sizeof D.slot[i].rec);  // par_init makes new pools
    }
    assert(draws > 100000 && clears > 100);
    printf("parallel recording: %d draws and %d clears in %lu passes gave the same work as one thread, in order (%lu of %lu runs by the drawing thread)\n",
           draws, clears, g_par.passes, g_par.pool.helped, g_par.runs);
    return 0;
}
