// SPDX-License-Identifier: GPL-2.0-or-later
// Offline 56578 object lookup. Run only the handle loop with a synthetic
// table and a recording consumer. Never enter the game or start its threads.
#define main loader_main
#include "../src/loader.c"
#undef main
#include "../src/d1guard.c"
#include <assert.h>

int d1_mem_valid(u64 addr, u64 len) { return addr >= 0x10000 && len != 0; }

// Supply the loop's frame, count, list, index, and scratch vector. Replace
// the fallthrough with ret and the rendering call's target with a recorder.
extern u32 run_list(void* loop, void* list, u32* out);
__asm__(
    ".text\n"
    "run_list: push %rbp; push %rbx; push %r12; push %r13; push %r14; push %r15;"
    "sub $8,%rsp; mov %rsp,%rbp; sub $128,%rsp;"
    "mov %rsi,%rbx; mov 0x188(%rbx),%eax; xor %r14d,%r14d;"
    "lea -0x70(%rbp),%r13; mov %rdx,%r15; call *%rdi;"
    "mov %r14d,%eax; add $136,%rsp;"
    "pop %r15; pop %r14; pop %r13; pop %r12; pop %rbx; pop %rbp; ret\n");

// The crash block's stack walk: it starts past a guard page, keeps the game's frames past 40, and ends at memory
// that is not there.
static void test_print_stack(void) {
    u8* map = mmap(NULL, 3 * 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    assert(map != MAP_FAILED && !mprotect(map, 4096, PROT_NONE) && !munmap(map + 2 * 4096, 4096));
    u64* page = (u64*)(map + 4096);
    g_modules[0] = (Module){.name = "fake", .base = 0x1000, .size = 0x1000};
    g_num_modules = 1;
    for (int i = 0; i < 45; i++) page[i] = 0x1800;
    for (int i = 509; i < 512; i++) page[i] = 0x1800;
    assert(print_stack(page) == 48);
    assert(print_stack(page + 509) == 3);
    assert(print_stack(page - 12) == 48);
    g_num_modules = 0;
    munmap(map, 2 * 4096);
}

typedef __attribute__((sysv_abi)) void (*Pass)(void* table, void* record);
typedef __attribute__((sysv_abi)) void (*Pairs)(void* dispatch, void* pairs, s32 n, void* filter);
static int g_calls;
static __attribute__((sysv_abi)) u8 on_pair(void) { g_calls++; return 1; }

// The game's own passes and pair loops, run with a record of an entity that is not there and with pairs that have no second object.
static void test_null_guards(u8* code) {
    static u64 canary = 0x1234;
    *(u64*)(code + 0x1A1F100) = (u64)&canary;
    static _Alignas(16) u8 table[0x13500], record[0x84];
    static u8 before[sizeof table];
    memset(record + 8, 0xFF, 4);  // no entity
    static const struct { u32 fn; u8 flags; } pass[] = {{0xB58FB0, 0x10}, {0xB58CE0, 0x20}, {0xB58CE0, 0x24}, {0xB59350, 2}};
    for (int i = 0; i < 4; i++) {
        record[0x42] = 0;
        ((Pass)(code + pass[i].fn))(table, record);
        assert(g_counts[9] == (u64)i);  // nothing to do: not counted
        record[0x42] = pass[i].flags;
        ((Pass)(code + pass[i].fn))(table, record);
        assert(g_counts[9] == (u64)i + 1);
    }
    assert(!memcmp(table, before, sizeof table));

    void* vt[4] = {on_pair, on_pair, on_pair, on_pair};
    void* object = vt;
    void* dispatch[64];
    for (int i = 0; i < 64; i++) dispatch[i] = &object;
    static u8 a[16], b[16];
    a[4] = 1; b[4] = 2;
    void* pairs[4][2] = {{a, b}, {a, NULL}, {b, a}, {a, NULL}};
    ((Pairs)(code + 0xFF8790))(dispatch, pairs, 4, NULL);
    assert(g_calls == 2 && g_counts[10] == 2);
    ((Pairs)(code + 0xFF8710))(dispatch, pairs, 4, &object);  // the filter, then the add, for each of the two
    assert(g_calls == 6 && g_counts[10] == 4);
}

int main(void) {
    test_print_stack();
    const char* path = getenv("D1_EBOOT");
    if (!path || !*path || (access(path, F_OK) && errno == ENOENT)) {
        puts("SKIP render guard: set D1_EBOOT to the build 56578 executable");
        return 0;
    }
    const u64 base = 0x400000;
    load_module(&g_modules[0], path, base);
    g_num_modules = 1;
    u8* code = (u8*)base;
    assert(d1_module_by_addr(base + 0x2709891));
    assert(!mprotect(code + 0x833000, 4096, PROT_READ | PROT_WRITE));
    assert(!mprotect(code + 0x837000, 4096, PROT_READ | PROT_WRITE));
    // A different loop bound or displacement must leave the site untouched.
    u8 original = code[0x833411];
    u64 unused = 0;
    code[0x8333E4] ^= 1;
    assert(!guard_render_object(&unused) && code[0x833411] == original);
    code[0x8333E4] ^= 1;
    code[0x833455] ^= 1;
    assert(!guard_render_object(&unused) && code[0x833411] == original);
    code[0x833455] ^= 1;
    // The halt on a long pause: its je becomes a jmp to the same place, only where every byte is the known one.
    assert(!mprotect(code + 0x92A000, 4096, PROT_READ | PROT_WRITE));
    code[0x92A869] ^= 1;
    assert(hitch_halt() == -1 && code[0x92A876] == 0x84);
    code[0x92A869] ^= 1;
    assert(!setenv("D1_HITCH_HALT", "1", 1));
    assert(hitch_halt() == 1 && code[0x92A876] == 0x84);
    assert(!unsetenv("D1_HITCH_HALT"));
    // Orders reach a device that is not active, only where all eleven sites have the known bytes.
    assert(!mprotect(code + 0x5D1000, 3 * 4096, PROT_READ | PROT_WRITE));
    assert(!mprotect(code + 0x404000, 4096, PROT_READ | PROT_WRITE));
    assert(!setenv("D1_DEVICE_ORDERS_ALL", "0", 1));
    assert(device_skip() == 1 && code[0x5D18C4] == 0x73);
    assert(!unsetenv("D1_DEVICE_ORDERS_ALL"));
    code[0x5D33D0] ^= 1;  // the last site's displacement
    assert(device_skip() == -1 && code[0x5D18C4] == 0x73);
    code[0x5D33D0] ^= 1;
    assert(!setenv("D1_CRASH_GUARDS", "0", 1));
    d1_guards_install();
    assert(!g_counts && code[0x833411] == original);
    assert(!unsetenv("D1_CRASH_GUARDS"));
    // One wrong byte leaves a whole group out (tried before the counters exist: nothing may be written).
    code[0xB593DE] ^= 1; code[0xFF8759] ^= 1;
    assert(!null_guards() && code[0xB5900E] == 0x41 && code[0xFF87B7] == 0x48);
    code[0xB593DE] ^= 1; code[0xFF8759] ^= 1;
    d1_guards_install();
    assert(g_counts && code[0x833411] == 0xE9);
    static const u32 null_site[] = {0xB5900E, 0xB58D43, 0xB58D48, 0xB593D6, 0xFF87B7, 0xFF8740};
    for (int i = 0; i < 6; i++) assert(code[null_site[i]] == 0xE9);
    assert(code[0x92A875] == 0x90 && code[0x92A876] == 0xE9 && *(s32*)(code + 0x92A877) == 0x3A0);
    static const struct { u32 site; int n; } door[] = {{0x5D18C4, 2}, {0x5D1924, 2}, {0x5D1984, 2}, {0x5D2CA6, 6}, {0x5D2E48, 2}, {0x5D2F4B, 6},
        {0x5D3DBA, 2}, {0x5D3E4A, 2}, {0x5D3EDA, 2}, {0x404178, 6}, {0x5D33CE, 6}};
    for (int i = 0; i < 11; i++) {
        for (int k = 0; k < door[i].n; k++) assert(code[door[i].site + k] == 0x90);
        assert(code[door[i].site + door[i].n] != 0x90);
    }
    // the render guards: every site's bytes are the real executable's
    assert(code[0x935322] == 0xE9 && code[0x935341] == 0xE9 && code[0x7D6AA6] == 0xE9 && code[0x3458D3] == 0xE9);
    u64 rax = 1;
    assert(d1_guard_fault(base + 0x5D3C0, &rax) && *(u64*)rax == 0 && ((u64*)rax)[1] == 0);
    assert(!d1_guard_fault(base + 0x5D3C1, &rax) && !d1_guard_fault(base + 0x6494E, &rax));
    assert(!guard_render_object(&unused));

    code[0x833465] = 0xC3;
    const u8 record[] = {
        0x8B, 0x02,                   // mov eax,[rdx] (first vector component)
        0x31, 0xF0,                   // xor eax,esi (object field at +0xc0)
        0x42, 0x89, 0x04, 0xB7,       // mov [rdi+r14*4],eax
        0xC3
    };
    memcpy(code + 0x837360, record, sizeof record);
    d1_detour_track_code((u64)(code + 0x837360), sizeof record);
    assert(d1_detour_seal() == 0);
    u64 entries[2][4] = {0};
    _Alignas(16) u32 object[64] = {0};
    const u32 live = (1u << 13) | 1;
    object[0x24 / 4] = live;
    object[0x80 / 4] = 0x1234;
    object[0xC0 / 4] = 0x5678;
    entries[0][1] = (u64)entries[0];                // link resolves to null
    entries[1][1] = (u64)entries[1] - (u64)object;
    u8* table = code + 0x26897F0;
    *(u64*)(table + 8) = (u64)entries;
    *(u32*)(table + 0x10) = sizeof entries[0];
    *(s32*)(table + 0x28) = -1;
    struct { u8 pad[0x188]; u32 n, handles[6]; } list = {
        .n = 6, .handles = {live, UINT32_MAX, 0, 1, 0, live}
    };
    u32 out[6] = {0};
    assert(run_list(code + 0x8333E0, &list, out) == list.n);
    assert(g_counts[4] == 3);
    assert(out[0] == (0x1234 ^ 0x5678) && out[5] == out[0]);
    assert(!out[1] && !out[2] && !out[3] && !out[4]);
    test_null_guards(code);
    puts("56578 null guards passed: absent entity in all three passes, two of four physics pairs without an object");
    puts("56578 render guard passed: two live, one empty, two retired, one recycled, full loop completed");
    return 0;
}
