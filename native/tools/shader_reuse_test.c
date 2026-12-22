// SPDX-License-Identifier: GPL-2.0-or-later
// Offline shader translation/caching. Only invented instructions, no guest dump or GPU.
#ifdef NDEBUG
#error This test requires assertions
#endif
#include <assert.h>
#include "../src/render.c"

static _Alignas(256) u32 program[2][64];
int d1_mem_valid(u64 a, u64 n) {
    u64 base = (uintptr_t)program;
    return a >= base && a - base <= sizeof program && n <= sizeof program - (a - base);
}
void d1_log(const char* fmt, ...) { (void)fmt; }
int d1_draw_flatten(void) { return 0; }
int d1_vk_enabled(void) { return 0; }
void d1_draw_dma_read(u64 a, void* out, u64 n) { (void)a; (void)out; (void)n; abort(); }

static ShaderEnt* get(size_t index) {
    const u32 user[16] = {0}, cntl[32] = {0};
    return translate_one((uintptr_t)program[index], 0, GCN_STAGE_PS, user, 0, 0, cntl, 4 | (6 << 4), ~0ull);
}

int main(void) {
    // The existing normalized_test instruction sequence: VOP2, export, end.
    const u32 original[] = {(45u << 25) | 256, 0xf8000c1f, 0, 0xbf810000};
    memcpy(program[0], original, sizeof original);
    memcpy(program[1], original, sizeof original);
    ShaderEnt* first = get(0);
    assert(first && first->status == ST_OK && first->spirv && first->spirv_words > 5);
    assert(first->spirv[0] == 0x07230203 && first->dwords == 4);
    assert(get(0) == first && g_ncache == 1 && g_shared == 0);
    ShaderEnt* alias = get(1);
    assert(alias && alias != first && alias->canon == first && alias->addr == (uintptr_t)program[1]);
    assert(alias->spirv == first->spirv && alias->spirv_words == first->spirv_words);
    assert(g_shared == 1 && g_counts[1][ST_OK] == 1);
    // A changed export must not reuse the old translation at the same address.
    program[1][1] = 0xf800000f;
    ShaderEnt* updated = get(1);
    assert(alias->dead && updated && updated != alias && updated->status == ST_OK);
    assert(updated->spirv != first->spirv && get(0) == first && get(1) == updated);
    assert(updated->spirv_words != first->spirv_words || memcmp(updated->spirv, first->spirv, first->spirv_words * sizeof(u32)));
    assert(g_shared == 1 && g_counts[1][ST_OK] == 2);
    puts("shader_reuse_test: PASS");
    return 0;
}
