// SPDX-License-Identifier: GPL-2.0-or-later
// What the thread that reads the command buffers keeps between draws (draw.c): the same answers as without it.
// `reader_test bench` times both ways on made-up draws, without the game or a graphics card.
#ifdef NDEBUG
#error This test requires assertions; compile with -UNDEBUG.
#endif
#include "../src/draw.c"
#include <assert.h>

#define MEM (4u << 20)
static _Alignas(4096) u8 mem[MEM], shadow[4u << 20];  // mem: the game's memory
static u64 hole_a, hole_b;  // a part of it that is not mapped
static u64 checks;

__attribute__((noinline)) int d1_mem_valid(u64 a, u64 n) {
    u64 base = (u64)(uintptr_t)mem;
    checks++;
    return a >= base && a + n <= base + MEM && a + n >= a && !(a < hole_b && hole_a < a + n);
}
int d1vk_mirrored(u64 a) { (void)a; return 0; }
void d1vk_geo_use(u64 a, u64 n) { (void)a; (void)n; }
u64 d1_gpu_pages_gen(void) { return 1; }
void d1_log(const char* fmt, ...) { (void)fmt; }
u64 d1_tsc_freq(void) { return 0; }
void dq_drain(DrawQ* q) { (void)q; abort(); }
int d1_vk_guest_dev(u64 a, u64 n, u64* dev) { (void)a; (void)n; (void)dev; return -1; }
#define X(n) PFN_##n n;
FUNCS(X)
#undef X

static u32 rnd(u32 n) {
    static u64 x = 88172645463325252ull;
    x ^= x << 13; x ^= x >> 7; x ^= x << 17;
    return (u32)(x >> 16) % n;
}
static u64 at(u64 off) { return (u64)(uintptr_t)mem + off; }

// The newest of the last NDUMPS dumps that holds a, found by looking at all of them.
static int newest(u64 a) {
    int best = -1;
    for (int k = 0; k < g_ndumps; k++)
        if (a >= g_dumps[k].a && a < g_dumps[k].b && (best < 0 || g_dumps[k].gen > g_dumps[best].gen)) best = k;
    return best;
}
static void check_dumps(void) {
    assert(dump_chains());
    u64 found = 0, none = 0, next = 0;
    for (int phase = 0; phase < 3; phase++) {
        u64 walks = P.didx_walks;
        // as the game does it, forward through memory it uses again and again; anywhere; and dumps so large that nodes run out
        for (int i = 0; i < 40000; i++) {
            u64 len = phase == 2 ? 4u * (1 + rnd(12288)) : 16u * (1 + rnd(32)), a;
            if (phase) a = 4u * rnd((MEM - (u32)len) / 4);
            else { a = next; next = (next + len + 255) & ~255ull; if (next > MEM - 4096) next = 0; }
            dump_note(at(a), len);
            for (int q = 0; q < 3; q++) {
                u64 v = q == 0 ? at(a + rnd((u32)len)) : at(rnd(MEM));
                int k = dump_find(v);
                assert(k == newest(v));
                if (k < 0) none++; else found++;
            }
        }
        assert(phase == 2 ? P.didx_walks > walks : P.didx_walks == walks);  // the full search only when nodes ran out
    }
    assert(found > 10000 && none > 10000);
}

// A made-up shader's loads: up to 40, through a few pointers, some two and three deep.
static GcnFlat loads[GCN_MAX_FLAT], sorted[GCN_MAX_FLAT];
static FlatGroup groups[GCN_MAX_FLAT];
static ShaderEnt made_up(int n) {
    static const int sizes[] = {1, 2, 4, 4, 8, 16, 3};
    ShaderEnt e = {0};
    for (int i = 0; i < n; i++) {
        GcnFlat* f = &loads[i];
        memset(f, 0, sizeof *f);
        f->ref.user = 2 * (int)rnd(3);
        f->ref.nlevels = 1 + (int)rnd(3);
        for (int l = 0; l + 1 < f->ref.nlevels; l++) f->ref.offs[l] = 8 * rnd(3);
        f->dwords = (u16)sizes[rnd(7)];
        f->ref.offs[f->ref.nlevels - 1] = 4 * rnd(rnd(8) ? 64 : 4096);
        f->at = (u16)e.flat_dwords;
        e.flat_dwords += f->dwords;
    }
    e.nflat = n;
    e.flat = sorted;
    e.groups = groups;
    e.ngroups = d1_flat_group(loads, n, sorted, groups);
    return e;
}
static void check_flat(void) {
    static u32 one[4096], each[4096];
    u32 user[16];
    u64* p = (u64*)mem;
    for (u32 i = 0; i < MEM / 8; i++) p[i] = rnd(4) ? at(8 * rnd(MEM / 8 - 8192)) : (u64)rnd(~0u) << 20;  // most words are pointers
    for (int split = 0; split < 2; split++) {
        d1_split = split ? (DrawQ*)1 : NULL;
        for (int i = 0; i < 20000; i++) {
            ShaderEnt e = made_up(1 + (int)rnd(40));
            int n = 0;
            for (int g = 0; g < e.ngroups; g++) { assert(groups[g].first == n); n += groups[g].n; }
            assert(n == e.nflat);
            for (int u = 0; u < 16; u += 2) {
                u64 v = rnd(16) ? at(8 * rnd(MEM / 8 - 8192)) : 0x1234;
                user[u] = (u32)v; user[u + 1] = (u32)(v >> 32) | rnd(2) << 16;  // bits past the address are left out
            }
            hole_a = i & 1 ? at(rnd(MEM)) : 0;
            hole_b = i & 1 ? hole_a + rnd(MEM / 4) : 0;
            memset(one, 0xaa, sizeof one); memset(each, 0xaa, sizeof each);
            flat_read_groups(&e, user, one);
            for (int k = 0; k < e.nflat; k++) {  // each load by itself, from the list as the translator made it
                const GcnFlat* f = &loads[k];
                u64 a = user[f->ref.user] | (u64)(user[f->ref.user + 1] & 0xff) << 32;
                int ok = 1;
                for (int l = 0; ok && l + 1 < f->ref.nlevels; l++) {
                    ok = d1_mem_valid(a + f->ref.offs[l], 8);
                    if (ok) a = *(const u64*)(uintptr_t)(a + f->ref.offs[l]) & 0xffffffffffull;
                }
                a += f->ref.offs[f->ref.nlevels - 1];
                if (ok && d1_mem_valid(a, f->dwords * 4ull)) memcpy(each + f->at, (const void*)(uintptr_t)a, f->dwords * 4u);
                else memset(each + f->at, 0, f->dwords * 4u);
            }
            assert(!memcmp(one, each, sizeof one));
        }
    }
    hole_a = hole_b = 0;
    // A copy the GPU still has to make into one of them: the group is not read as a whole, and no other word is touched.
    d1_split = NULL;
    static GcnFlat two[2] = {{.ref = {.nlevels = 1, .offs = {0}}, .dwords = 1, .at = 0}, {.ref = {.nlevels = 1, .offs = {64}}, .dwords = 1, .at = 1}};
    ShaderEnt e = {.flat = sorted, .groups = groups, .nflat = 2, .flat_dwords = 2};
    e.ngroups = d1_flat_group(two, 2, sorted, groups);
    assert(e.ngroups == 1 && groups[0].lo == 0 && groups[0].hi == 68 && groups[0].n == 2);
    user[0] = (u32)at(0); user[1] = (u32)(at(0) >> 32);
    ((u32*)mem)[0] = 11; ((u32*)mem)[16] = 22;
    u64 before = checks;
    flat_read_groups(&e, user, one);
    assert(one[0] == 11 && one[1] == 22 && checks == before + 1);  // one look at the map for the whole group
    D.tl_val = 1;
    D.ndma = 1;
    D.dma[0] = (typeof(D.dma[0])){at(64), at(68), 0, 2, 77, 1};  // a fill with 77, in the batch being recorded
    dma_note(&D.dma[0]);
    flat_read_groups(&e, user, one);
    assert(one[0] == 11 && one[1] == 77);
    D.ndma = 0;
    flat_read_groups(&e, user, one);
    assert(one[0] == 11 && one[1] == 22);
}

// Draws as the open Cosmodrome's log counts them: 1.65 table dumps and 3 pointers into dumps for each, 22 dwords of flattened
// loads. How large a dump is and how the loads are spread is made up. Both ways in turn, the fastest round of each: other
// programs only ever make a round slower.
static void bench(void) {
    enum { DRAWS = 50000, SHADERS = 64, ROUNDS = 15 };
    static GcnFlat f[SHADERS][16], out[SHADERS][16];
    static FlatGroup g[SHADERS][16];
    static ShaderEnt e[SHADERS];
    for (int s = 0; s < SHADERS; s++) {
        for (int i = 0; i < 7; i++) {
            static const u8 size[7] = {8, 4, 4, 2, 2, 1, 1};
            f[s][i] = (GcnFlat){.ref = {.user = i < 5 ? 2 : 4, .nlevels = 1, .offs = {32u * (u32)i}}, .dwords = size[i], .at = (u16)e[s].flat_dwords};
            e[s].flat_dwords += size[i];
        }
        e[s].nflat = 7; e[s].flat = out[s]; e[s].groups = g[s];
        e[s].ngroups = d1_flat_group(f[s], 7, out[s], g[s]);
    }
    D.sh_ok = 1; D.sh_map = shadow; P.end = sizeof shadow; P.batch = 1;
    d1_split = (DrawQ*)1;
    double best[2][2] = {{1e9, 1e9}, {1e9, 1e9}};
    u64 walks[2] = {0};
    for (int r = 0; r < 2 * ROUNDS; r++) {
        int now = r & 1;
        g_dump_chains = g_flat_groups = now;
        memset(g_dumps, 0, sizeof g_dumps); memset(g_dnode, 0, sizeof g_dnode); memset(g_dchain, 0, sizeof g_dchain);
        memset(g_didx, 0, sizeof g_didx); memset(g_dbloom, 0, sizeof g_dbloom);
        g_dnodes = g_dnode_lost = g_dump_gen = g_dump_ins = 0;
        g_ndumps = g_dump_head = 0;
        u64 dump = 0, last[4] = {at(0), at(0), at(0), at(0)}, t[2] = {0}, w0 = P.didx_walks;
        for (int d = 0; d < DRAWS; d++) {
            struct timespec a, b, c;
            clock_gettime(CLOCK_MONOTONIC, &a);
            for (int k = 0; k < (d % 20 < 13 ? 2 : 1); k++) {
                dump_note(at(dump), 256);
                last[(d + k) & 3] = at(dump);
                dump += 256;
                if (dump >= MEM - 4096) dump = 0;
            }
            u32 user[2][16] = {{0}};
            for (int k = 0; k < 3; k++) { u64 v = last[(d + k) & 3]; user[k & 1][2 + 2 * k] = (u32)v; user[k & 1][3 + 2 * k] = (u32)(v >> 32); }
            u64 old = at((dump + MEM / 2) % MEM);  // memory whose dump is long gone
            user[1][8] = (u32)old; user[1][9] = (u32)(old >> 32);
            if (P.off > P.end - 65536) { P.off = 0; P.batch++; }
            redirect_user_dumps(user[0]); redirect_user_dumps(user[1]);
            clock_gettime(CLOCK_MONOTONIC, &b);
            for (int k = 0; k < 16; k += 2) { user[0][k] = (u32)last[k & 3]; user[0][k + 1] = (u32)(last[k & 3] >> 32); }
            flat_fill(&e[d * 7 % SHADERS], user[0]);
            clock_gettime(CLOCK_MONOTONIC, &c);
            t[0] += (u64)((b.tv_sec - a.tv_sec) * 1000000000ll + b.tv_nsec - a.tv_nsec);
            t[1] += (u64)((c.tv_sec - b.tv_sec) * 1000000000ll + c.tv_nsec - b.tv_nsec);
        }
        walks[now] += P.didx_walks - w0;
        for (int k = 0; k < 2; k++) if ((double)t[k] / DRAWS < best[now][k]) best[now][k] = (double)t[k] / DRAWS;
    }
    printf("table dumps and pointers into them: %.0f ns a draw with the index, %.0f with chains (full searches: %lu and %lu)\n",
           best[0][0], best[1][0], (unsigned long)walks[0], (unsigned long)walks[1]);
    printf("flattened loads: %.0f ns a draw one by one, %.0f in groups\n", best[0][1], best[1][1]);
    // These dumps lie too neatly for the index to lose one. In the game's log it needed a full search for 0.022 pointers a draw.
    double search = 1e9;
    int found = 0;
    for (int r = 0; r < ROUNDS; r++) {
        struct timespec a, b;
        clock_gettime(CLOCK_MONOTONIC, &a);
        for (int i = 0; i < 1000; i++) found += dump_walk(1 + (u64)i) >= 0;
        clock_gettime(CLOCK_MONOTONIC, &b);
        double ns = (double)((b.tv_sec - a.tv_sec) * 1000000000ll + b.tv_nsec - a.tv_nsec) / 1000;
        if (ns < search) search = ns;
    }
    assert(!found);
    printf("one full search: %.0f ns\n", search);
}

int main(int argc, char** argv) {
    pend_clear();
    if (argc > 1 && !strcmp(argv[1], "bench")) { bench(); return 0; }
    check_dumps();
    check_flat();
    puts("reader tests passed");
    return 0;
}
