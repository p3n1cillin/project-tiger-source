// SPDX-License-Identifier: GPL-2.0-or-later
// d1native on Apple Silicon: the game's x86-64 code runs through the emulator's translator
// (../emulator/src/core/arm64). This file is what stub.S and the jump trampolines are elsewhere: the calls from the game
// into our C functions, ours into the game, detours, thread blocks and faults.
#include <array>
#include <chrono>
#include <cstdio>
#include <cstring>
#include <mutex>
#include <span>
#include <unordered_map>
#include <pthread.h>
#include <pthread/qos.h>
#include <sys/mman.h>
#include <sys/ucontext.h>

#include "common/assert.h"
#include "common/va_ctx.h"
#include "core/arm64/guest_cpu.h"
#include "core/cpu_patches.h"
#include "core/tls.h"

using namespace Core::Arm64;

extern "C" {
void d1_log(const char* fmt, ...);
void d1_exit_summary(int code);
u64 d1_unimpl(u64 idx, u64 arg0, u64 ret_addr);
void d1_hle_note(u64 idx, u64 ret);
void d1mCallHost(Cpu*, const void* fn);
}

void d1m_say(const std::string& text) { d1_log("[cpu] %s", text.c_str()); }
void d1m_stop(const std::string& text) {
    d1_log("\n*** the translator stopped: %s", text.c_str());
    d1_exit_summary(134);
    abort();
}

// ---- the clock: the game's rdtsc and ours count at the PS4's rate
Core::GuestTscScale Core::GetGuestTscScale() {
    u64 host;
    asm("mrs %0, cntfrq_el0" : "=r"(host));
    const auto s = (static_cast<unsigned __int128>(1600000000ULL) << 64) / host;
    return {static_cast<u64>(s), static_cast<u64>(s >> 64)};
}
extern "C" u64 d1m_rdtsc() {
    static const auto scale = Core::GetGuestTscScale();
    u64 t;
    asm volatile("isb\n mrs %0, cntvct_el0" : "=r"(t));
    return t * scale.integer_part + static_cast<u64>((static_cast<unsigned __int128>(t) * scale.frac_multiplier) >> 64);
}

// ---- the game calls us
// The two conventions pass the first six integers and eight floats in registers, in the same order; the PS4's seventh and
// eighth integers are on its stack. No function of ours that the game calls takes more.
asm(R"(
.globl _d1mCallHost
.p2align 4
_d1mCallHost:
 stp x29,x30,[sp,#-32]!
 mov x29,sp
 str x19,[sp,#16]
 mov x19,x0
 mov x16,x1
 ldp q0,q1,[x19,#128]
 ldp q2,q3,[x19,#160]
 ldp q4,q5,[x19,#192]
 ldp q6,q7,[x19,#224]
 ldr x17,[x19,#32]
 ldr x0,[x19,#56]
 ldr x1,[x19,#48]
 ldr x2,[x19,#16]
 ldr x3,[x19,#8]
 ldp x4,x5,[x19,#64]
 ldp x6,x7,[x17,#8]
 blr x16
 str x0,[x19]
 str x1,[x19,#16]
 str q0,[x19,#128]
 ldr x19,[sp,#16]
 ldp x29,x30,[sp],#32
 ret
)");
static_assert(offsetof(Cpu, xmm) == 128 && offsetof(Cpu, gpr) == 0);

static void to_host(Cpu& cpu, u64 fn) { d1mCallHost(&cpu, reinterpret_cast<const void*>(fn)); }

extern "C" u64 d1m_bridge(const void* fn, const char* name) {
    static std::mutex m;
    static std::unordered_map<const void*, u64> known;
    std::scoped_lock lock{m};
    u64& at = known[fn];
    if (!at) at = RegisterBridge(to_host, reinterpret_cast<u64>(fn), name);
    return at;
}
extern "C" u64 d1m_stub_bridge(u64 index) {  // an import we have nothing for
    return RegisterBridge([](Cpu& cpu, u64 i) { cpu.gpr[0] = d1_unimpl(i, cpu.gpr[7], Core::g_guest_caller_address); }, index, "stub");
}
extern "C" u64 d1m_trace_bridge(const void* fn, u64 index) {  // D1_HLE_TRACE
    struct Traced { const void* fn; u64 index; };
    return RegisterBridge(
        [](Cpu& cpu, u64 p) {
            const auto* t = reinterpret_cast<const Traced*>(p);
            d1_hle_note(t->index, Core::g_guest_caller_address);
            d1mCallHost(&cpu, t->fn);
        },
        reinterpret_cast<u64>(new Traced{fn, index}), "traced");
}
extern "C" u64 d1m_caller() { return Core::g_guest_caller_address; }

// A variadic function of ours: the game's argument list, `named` integers in.
extern "C" void* d1m_va_list(int named) {
    thread_local Common::VaCtx ctx;
    Common::LoadGuestVaCtx(ctx);
    ctx.va_list.gp_offset = named * 8;
    return &ctx.va_list;
}

// ---- we call the game
namespace {
struct Stack {
    void* at = nullptr;
    size_t size = 0;
    ~Stack() { if (at) munmap(at, size); }
};
thread_local Stack t_stack;
}
// Each thread that runs the game's code has a second stack for it, as large as its own.
static Cpu& state() {
    Cpu& cpu = Current();
    if (!cpu.gpr[4]) {
        constexpr size_t Guard = 0x4000;
        t_stack.size = (pthread_get_stacksize_np(pthread_self()) + 0x3FFF) & ~0x3FFFULL;
        if (t_stack.size < (1u << 20)) t_stack.size = 1u << 20;
        void* p = mmap(nullptr, t_stack.size, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);
        ASSERT_MSG(p != MAP_FAILED, "no memory for a game thread's stack");
        t_stack.at = p;
        mprotect(p, Guard, PROT_NONE);
        cpu.gpr[4] = reinterpret_cast<u64>(p) + t_stack.size - 64;
    }
    return cpu;
}
extern "C" u64 d1m_call(u64 fn, const u64* ints, int ni, const double* floats, int nf, double* fr) {
    ASSERT_MSG(IsGuestCode(fn), "call to {:#x}, which is not the game's code", fn);
    state();
    double none;
    return CallWithArgs(fn, {ints, static_cast<size_t>(ni)}, {floats, static_cast<size_t>(nf)}, fr ? fr : &none);
}
// With rbp at a frame {0, 0}, where the game's own walks of the stack end.
extern "C" u64 d1_call_guest(void* fn, u64 a0, u64 a1, u64 a2) {
    Cpu& cpu = state();
    const u64 rsp = cpu.gpr[4], rbp = cpu.gpr[5];
    auto* frame = reinterpret_cast<u64*>(((rsp - 128) & ~15ULL) - 16);
    frame[0] = frame[1] = 0;
    cpu.gpr[4] = cpu.gpr[5] = reinterpret_cast<u64>(frame);
    const u64 ints[3] = {a0, a1, a2};
    const u64 r = d1m_call(reinterpret_cast<u64>(fn), ints, 3, nullptr, 0, nullptr);
    cpu.gpr[4] = rsp;
    cpu.gpr[5] = rbp;
    return r;
}
extern "C" [[noreturn]] void d1m_run_main(u64 entry, const void* params, const void* exit_func) {
    state();
    RunMain(entry, reinterpret_cast<u64>(params), d1m_bridge(exit_func, "exit"));
}

// ---- thread blocks: the game reads fs:[...], the translator takes it from here
extern "C" void d1_tcb_set(void* tcb) { Current().fs = reinterpret_cast<u64>(tcb); }
extern "C" void* d1_tcb_get() { return reinterpret_cast<void*>(Current().fs); }

// ---- detours
extern "C" u8* d1m_stack() { return reinterpret_cast<u8*>(Current().gpr[4]); }
using Detour = void (*)(u64* regs, float* ymm);
extern "C" void d1m_detour(u64 site, Detour cb) {
    AddHook(site, [](Cpu& cpu, u64 data) {
        constexpr u32 N = 1u << 31, Z = 1u << 30, C = 1u << 29, V = 1u << 28;
        static constexpr int Order[16] = {-1, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 3, 2, 1, 0};
        u64 r[16];
        alignas(32) u8 ymm[16][32];
        r[0] = 0x202 | (cpu.nzcv & C ? 0 : 1) | (cpu.nzcv & Z ? 0x40 : 0) | (cpu.nzcv & N ? 0x80 : 0) | (cpu.nzcv & V ? 0x800 : 0);
        for (int i = 1; i < 16; i++) r[i] = cpu.gpr[Order[i]];
        for (int i = 0; i < 16; i++) { std::memcpy(ymm[i], cpu.xmm[i], 16); std::memcpy(ymm[i] + 16, cpu.ymmh[i], 16); }
        // Nested calls into the game must not write over the 128 bytes under rsp: CallWithArgs steps over them.
        reinterpret_cast<Detour>(data)(r, reinterpret_cast<float*>(ymm));
        for (int i = 1; i < 16; i++) cpu.gpr[Order[i]] = r[i];
        for (int i = 0; i < 16; i++) { std::memcpy(cpu.xmm[i], ymm[i], 16); std::memcpy(cpu.ymmh[i], ymm[i] + 16, 16); }
        return false;
    }, reinterpret_cast<u64>(cb));
}

// A jne/jnz of the game that is not taken while *off is set. The translator keeps what it made of an instruction, so writing
// over the jump once it has run changes nothing here.
extern "C" void d1m_jne_off(u64 site, const int* off) {
    AddHook(site, [](Cpu& cpu, u64 data) {
        if (__atomic_load_n(reinterpret_cast<const int*>(data), __ATOMIC_RELAXED)) cpu.nzcv |= 1u << 30;
        return false;
    }, reinterpret_cast<u64>(off));
}

// ---- for bots_port.c: code that is changed while the game runs
extern "C" const char* d1m_patch_code(u64 addr, const void* bytes, u64 n) { return PatchCode(addr, bytes, n); }
extern "C" void d1m_code_room(u64* at, u64* len) { *at = HostX86Base, *len = BridgeBase - HostX86Base - 0x10000; }

// ---- for hitch.c: who in the game called the function of ours this thread is in (offsets in the eboot), 0 at the end
extern "C" int d1m_in_jit(u64 pc) { return pc - CodeBase < CodeSize; }
extern "C" void d1m_guest_callers(u64* out, int n) {
    const Cpu& cpu = Current();
    for (int i = 0; i < n; i++) out[i] = 0;
    const u64 rsp = cpu.gpr[4];
    if (!rsp) return;
    u64 rbp = cpu.gpr[5];
    out[0] = Core::g_guest_caller_address - WindowBase;
    // the game's own frames, on this thread's stack: only upwards, and not far
    for (int i = 1; i < n && rbp >= rsp && rbp - rsp < 0x10000 && !(rbp & 7); i++) {
        const u64* f = reinterpret_cast<const u64*>(rbp);
        if (!IsGuestCode(f[1])) break;
        out[i] = f[1] - WindowBase;
        if (f[0] <= rbp) break;
        rbp = f[0];
    }
}

// ---- the code earlier runs needed is translated at the start, beside the game's own, instead of in play
static std::string g_seen_path;
static void* ahead_thread(void*) {
    pthread_setname_np("d1 ahead");
    pthread_set_qos_class_self_np(QOS_CLASS_USER_INITIATED, 0);
    const char* e = getenv("D1_TRANSLATE_AHEAD");
    const auto t0 = std::chrono::steady_clock::now();
    const size_t n = TranslateAhead(g_seen_path.c_str(), !(e && *e == '0'));
    d1_log("[cpu] translated ahead: %zu regions in %.0f ms (%s)", n,
           std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count(), g_seen_path.c_str());
    return nullptr;
}
// Once every detour is in and the game's code is patched, before it starts.
extern "C" void d1m_translate_ahead(const char* dir) {
    g_seen_path = std::string(dir) + "/code-seen.bin";
    pthread_t t;
    if (!pthread_create(&t, nullptr, ahead_thread, nullptr)) pthread_detach(t);
}
extern "C" void d1m_translate_stats() {
    static u64 was, was_ns;
    u64 n, ns;
    TranslationCounts(n, ns);
    if (n != was) d1_log("[cpu] translated while the game waited: %llu regions, %.1f ms (%llu since the start)", n - was, (ns - was_ns) / 1e6, n);
    was = n, was_ns = ns;
}
extern "C" void d1m_translate_save() { SaveTranslated(); }

// ---- faults
extern "C" int d1m_fault(int sig, void* uctx) { return HandleFault(sig, uctx); }
extern "C" void d1m_fault_log(void* uctx) { LogFault(uctx); }
// The game's registers at a fault, in x86 order (rax first); rip, 0 when the fault is not in the game's code.
extern "C" u64 d1m_fault_regs(void* uctx, u64** regs) {
    auto* mc = static_cast<ucontext_t*>(uctx)->uc_mcontext;
    *regs = reinterpret_cast<u64*>(mc->__ss.__x);
    return GuestAddress(mc->__ss.__pc);
}
