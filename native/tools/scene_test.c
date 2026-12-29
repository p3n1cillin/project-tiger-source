// SPDX-License-Identifier: GPL-2.0-or-later
// The scene's size: what is written where, that it never exceeds the display's, and that other code than build 56578's is left alone.
#include "../src/d1scene.c"

#include <assert.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>

static int g_height = 1080;
int d1_render_height(void) { return g_height; }
int d1_render_width(void) { return g_height * 16 / 9; }
void d1_log(const char* f, ...) { va_list a; va_start(a, f); vprintf(f, a); va_end(a); puts(""); }
static Module g_mod;
Module* d1_module_by_addr(u64 a) { return a >= EB && a < EB + 0x2000000 ? &g_mod : NULL; }
static int is(u32 w, u32 h, int small) {
    u16 v[2];
    u32 a, b;
    memcpy(&v[0], (void*)(EB + SCENE_W), 2);
    memcpy(&v[1], (void*)(EB + SCENE_H), 2);
    return v[0] == w && v[1] == h && d1_scene_small(&a, &b) == small && (!small || (a == w && b == h)) && d1_scene_height() == (int)h;
}
static void put(u32 va, const char* bytes, size_t n) { memcpy((void*)(EB + va), bytes, n); }

int main(void) {
    void* at = mmap((void*)EB, 0x2000000, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_FIXED_NOREPLACE, -1, 0);
    assert(at == (void*)EB);
    const u16 full[2] = {1920, 1080}, other[2] = {1280, 720};
    memcpy((void*)(EB + SCENE_W), &full[0], 2);
    memcpy((void*)(EB + SCENE_H), &full[1], 2);
    d1_scene_boot();
    d1_scene_want(720);
    assert(!d1_scene_ready() && is(1920, 1080, 0));  // other code: nothing is touched
    put(0x7ED1C0, "\x48\x8D\x05\x91\xFA\x0E\x01", 7);
    put(0x7ED1E6, "\x48\x8D\x05\x6F\xFA\x0E\x01", 7);
    put(0x7E5658, "\xE8\xF3\x2B\x03\x00", 5);
    put(0x7EDAB6, "\xE8\x55\x08\x00\x00", 5);
    memcpy((void*)(EB + SCENE_H), &other[1], 2);
    d1_scene_boot();
    assert(!d1_scene_ready());  // a patch has changed the size already
    memcpy((void*)(EB + SCENE_H), &full[1], 2);
    d1_scene_boot();
    assert(d1_scene_ready() && is(1920, 1080, 0));
    d1_scene_want(720);
    assert(is(1280, 720, 1));
    d1_scene_want(864);
    assert(is(1536, 864, 1));
    d1_scene_want(1080);
    assert(is(1920, 1080, 0));
    d1_scene_want(2160);  // more than the display has: its size
    assert(is(1920, 1080, 0));
    puts("scene_test: PASS");
    return 0;
}
