// SPDX-License-Identifier: GPL-2.0-or-later
// Pixel shaders rewritten as compute shaders (mac/pixel_to_compute.cpp): which are, which are refused. No device or game
// data. --dump DIR writes the results for a validator.
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "../mac/pixel_to_compute.h"
#include "../src/gcn_translate.h"

static int desc(void* ctx, const GcnRef* r, int dwords, uint32_t out[8]) {
    memset(out, 0, 32);
    out[3] = 9u << 28;
    return 0;
}
static const char* g_dump;
// want: 1 converted, 0 refused; implicit: samples that lost their level of detail
static void check(const char* name, uint32_t ena, const uint32_t* body, int n, int want, int implicit) {
    uint32_t code[32], targets = 0;
    memcpy(code, body, n * 4);
    code[n++] = 0xBF810000u;  // s_endpgm
    GcnShaderIn in = {.stage = GCN_STAGE_PS, .code = code, .code_dwords = (size_t)n, .desc = desc, .ps_input_ena = ena, .ps_input_addr = ena};
    GcnShaderOut o;
    assert(!gcn_translate(&in, &o) && !o.unsupported);
    size_t words = 0;
    int lost = -1;
    uint32_t* spv = d1_pixel_to_compute(o.spirv, o.spirv_words, 64, &words, &targets, &lost);
    printf("%s: %s\n", name, spv ? "compute" : "refused");
    assert(!!spv == want);
    if (spv) {
        assert(targets == 1 && lost == implicit);
        if (g_dump) {
            char p[512];
            snprintf(p, sizeof p, "%s/%s.spv", g_dump, name);
            FILE* f = fopen(p, "wb");
            assert(f);
            fwrite(spv, 4, words, f);
            fclose(f);
        }
    }
    free(spv);
    gcn_translate_free(&o);
}
#define EXP(a, b, c, d) 0xF800180Fu, (a) | (b) << 8 | (c) << 16 | (uint32_t)(d) << 24
#define SAMPLE(op) 0xF0000F00u | (uint32_t)(op) << 18, 4u << 8 | 2u << 21  // v4..v7 from (v0, v1, v2), T# s0, S# s8
#define CHECK(name, ena, want, implicit, ...) do { const uint32_t b[] = {__VA_ARGS__}; check(name, ena, b, (int)(sizeof b / 4), want, implicit); } while (0)
int main(int argc, char** argv) {
    if (argc > 2 && !strcmp(argv[1], "--dump")) g_dump = argv[2];
    const uint32_t xy = 3u << 8, z = 1u << 10;
    CHECK("position", xy, 1, 0, EXP(0, 1, 0, 1));
    CHECK("sample", xy, 1, 1, SAMPLE(32), EXP(4, 5, 6, 7));
    CHECK("sample_lz", xy, 1, 0, SAMPLE(39), EXP(4, 5, 6, 7));
    CHECK("depth", xy | z, 0, 0, EXP(0, 1, 2, 1));
    CHECK("fill", 0, 0, 0, 0x7E0002F2u /* v_mov_b32 v0, 1.0 */, EXP(0, 0, 0, 0));
    CHECK("attribute", 0, 0, 0, 0xC8020002u /* v_interp_mov_f32 v0, p0, attr0.x */, EXP(0, 0, 0, 0));
    CHECK("discard", xy, 0, 0, 0xBEFE0480u /* s_mov_b64 exec, 0 */, EXP(0, 1, 0, 1));
    puts("ok");
}
