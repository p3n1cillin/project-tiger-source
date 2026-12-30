// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

#include "core/arm64/guest_cpu.h"
#include "core/arm64/jit.h"

#include <algorithm>
#include <array>
#include <atomic>
#include <bit>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <memory>
#include <mutex>
#include <numbers>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <fmt/format.h>
#include <libkern/OSCacheControl.h>
#include <mach/mach.h>
#include <mach/mach_vm.h>
#include <pthread.h>
#include <signal.h>
#include <sys/mman.h>
#include <sys/ucontext.h>
#include <unistd.h>

#include "common/assert.h"
#include "common/logging/log.h"
#include "common/va_ctx.h"
#include "core/cpu_patches.h"
#include "core/tls.h"

extern "C" void d1EnterGuest(Core::Arm64::Cpu*, const void* code, u64 image, u64* table);
extern "C" void d1LeaveGuest();

asm(R"(
.globl _d1EnterGuest
.p2align 4
_d1EnterGuest:
 stp x19,x20,[sp,#-176]!
 stp x21,x22,[sp,#16]
 stp x23,x24,[sp,#32]
 stp x25,x26,[sp,#48]
 stp x27,x28,[sp,#64]
 stp x29,x30,[sp,#80]
 stp d8,d9,[sp,#96]
 stp d10,d11,[sp,#112]
 stp d12,d13,[sp,#128]
 stp d14,d15,[sp,#144]
 add x29,sp,#80
 mov x28,x0
 mov x16,x1
 mov x27,x2
 mov x25,x3
 mov x17,#7
 movk x17,#0x100,lsl #16
 msr fpcr,x17
 ldr w17,[x28,#684]
 msr nzcv,x17
 ldr x26,[x28,#648]
 .irp i,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15
 ldr q\i,[x28,#128+16*\i]
 .endr
 .irp i,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15
 ldr x\i,[x28,#8*\i]
 .endr
 br x16
.globl _d1LeaveGuest
.p2align 4
_d1LeaveGuest:
 str x16,[x28,#640]
 str x26,[x28,#648]
 mrs x17,nzcv
 str w17,[x28,#684]
 .irp i,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15
 str q\i,[x28,#128+16*\i]
 str x\i,[x28,#8*\i]
 .endr
 msr fpcr,xzr
 ldp x21,x22,[sp,#16]
 ldp x23,x24,[sp,#32]
 ldp x25,x26,[sp,#48]
 ldp x27,x28,[sp,#64]
 ldp x29,x30,[sp,#80]
 ldp d8,d9,[sp,#96]
 ldp d10,d11,[sp,#112]
 ldp d12,d13,[sp,#128]
 ldp d14,d15,[sp,#144]
 ldp x19,x20,[sp],#176
 ret
)");

namespace Core::Arm64 {

namespace {

constexpr u64 ReturnSentinel = BridgeBase; // bridge 0
constexpr u64 FlagMask = EXIT_UNSUPPORTED | EXIT_TRAP | EXIT_HOOK;
constexpr u64 StubDistance = 64ULL << 20; // direct branches reach 128 MB

struct BridgeEntry {
    Bridge fn;
    u64 arg;
    const char* name;
};
struct Place { // host code offset -> guest offset, sorted by host offset
    u32 host;
    u32 guest;
};

struct Translator {
    std::mutex mutex;
    Jit jit;
    u64* table = reinterpret_cast<u64*>(TableBase);
    s64 write_offset{}; // writable alias - executable address
    u32* last_stub{};
    std::vector<Place> places;
    std::vector<Place> late_places;               ///< those of the pages from HostX86Base on, once more
    std::unordered_map<u64, u32*> redirects;      ///< (Patch) guest address -> code that goes where its table slot says
    std::FILE*
        map_file{}; ///< D1_GUEST_MAP=path: `places` as they come, to name a profile's addresses
    std::map<u64, std::pair<std::string, const void*>> unknown;
    std::unordered_map<u64, std::vector<u32*>> waiting; ///< target -> exits to link once it exists
    // Entries this run translates because the guest got there, for the next run's TranslateAhead.
    struct Seen {
        u32 at;    // from WindowBase
        u32 bytes; // the guest's first bytes: another version of the code is not to be entered there
    };
    std::vector<Seen> seen;
    std::FILE* seen_file{};
    bool ahead_done = false;
    std::atomic<int> guests{}; ///< threads of the guest that wait for a translation
    u64 needed = 0, needed_ns = 0;
    bool fault_trace = std::getenv("D1_FAULT_TRACE");   ///< (HandleFault is a signal handler)

    Translator() {
        const auto map = [](u64 at, u64 size) {
            void* p = mmap(reinterpret_cast<void*>(at), size, PROT_READ | PROT_WRITE,
                           MAP_FIXED | MAP_PRIVATE | MAP_ANON | MAP_NORESERVE, -1, 0);
            ASSERT_MSG(p != MAP_FAILED, "Unable to map the translator at {:#x}", at);
        };
        map(TableBase, WindowSize * 8);
        // Two views of the same pages: the code is written through one and runs from the other.
        mach_vm_address_t write_view = 0;
        ASSERT(mach_vm_allocate(mach_task_self(), &write_view, CodeSize, VM_FLAGS_ANYWHERE) ==
               KERN_SUCCESS);
        mach_vm_address_t exec_view = CodeBase;
        vm_prot_t cur{}, max{};
        const kern_return_t r = mach_vm_remap(mach_task_self(), &exec_view, CodeSize, 0,
                                              VM_FLAGS_FIXED | VM_FLAGS_OVERWRITE, mach_task_self(),
                                              write_view, 0, &cur, &max, VM_INHERIT_NONE);
        ASSERT_MSG(r == KERN_SUCCESS, "Unable to alias the translated code: {}", r);
        ASSERT_MSG(mprotect(reinterpret_cast<void*>(CodeBase), CodeSize, PROT_READ | PROT_EXEC) ==
                       0,
                   "Unable to make the translated code executable: {}", strerror(errno));
        write_offset = static_cast<s64>(write_view - CodeBase);

        jit.image = WindowBase;
        jit.imageSize = BridgeBase - WindowBase;
        jit.table = table;
        jit.rewrittenFrom = HostX86Base;
        jit.soft = true;
        jit.tso = true;
        jit.writeOffset = write_offset;
        // D1_JIT_LINK: 0 every jump out of a region reads the table, 1 (default) those to code
        // already translated are direct branches, 2 the others become so when their target is.
        const char* link = std::getenv("D1_JIT_LINK");
        const int level = link ? std::atoi(link) : 1;
        jit.link = level >= 1;
        jit.linkLater = level >= 2;
        jit.p = reinterpret_cast<u32*>(CodeBase);
        EmitStub();
        places.reserve(1 << 20);
        if (const char* path = std::getenv("D1_GUEST_MAP")) {
            map_file = std::fopen(path, "wb");
        }
    }

    void EmitStub() {
        u32* start = jit.p;
        jit.exitStub = jit.p;
        jit.movi(17, reinterpret_cast<u64>(&d1LeaveGuest));
        jit.w(0xD61F0000 | 17 << 5);
        while (reinterpret_cast<u64>(jit.p) & 63) {
            jit.w(0xD503201F);
        }
        last_stub = start;
        sys_icache_invalidate(start, (jit.p - start) * 4);
    }

    static u32 BytesAt(u64 entry) {
        u32 b;
        std::memcpy(&b, reinterpret_cast<const void*>(entry), 4);
        return b;
    }

    /// The guest needs `entry` now.
    const void* Translate(u64 entry) {
        guests.fetch_add(1, std::memory_order_relaxed);
        std::scoped_lock lock{mutex};
        guests.fetch_sub(1, std::memory_order_relaxed);
        if (const u64 code = __atomic_load_n(&table[entry - WindowBase], __ATOMIC_ACQUIRE)) {
            return reinterpret_cast<const void*>(code);
        }
        const auto t0 = std::chrono::steady_clock::now();
        const void* code = TranslateLocked(entry);
        needed++;
        needed_ns += (std::chrono::steady_clock::now() - t0).count();
        if (code) {
            const Seen s{static_cast<u32>(entry - WindowBase), BytesAt(entry)};
            if (seen_file && ahead_done) {
                std::fwrite(&s, sizeof s, 1, seen_file);
            } else {
                seen.push_back(s);
            }
        }
        return code;
    }

    const void* TranslateLocked(u64 entry) {
        u64& slot = table[entry - WindowBase];
        if (const u64 code = __atomic_load_n(&slot, __ATOMIC_ACQUIRE)) {
            return reinterpret_cast<const void*>(code);
        }
        if (static_cast<u64>((jit.p - last_stub) * 4) > StubDistance) {
            EmitStub();
        }
        ASSERT_MSG(reinterpret_cast<u64>(jit.p) + (8 << 20) < CodeBase + CodeSize,
                   "Translated code cache is full");
        u32* start = jit.p;
        jit.unknown.clear();
        u32* code = jit.translate(entry);
        for (size_t limit = 2000; !code && jit.why == "saut trop loin" && limit > 100; limit /= 2) {
            jit.unknown.clear(); // the failed attempt's resume points are overwritten
            code = jit.translate(entry, limit);
        }
        if (!code) {
            LOG_CRITICAL(Core, "Guest code at {:#x} (eboot+{:#x}) cannot be translated: {}", entry,
                         entry - WindowBase, jit.why);
            return nullptr;
        }
        LinkInside(entry);
        sys_icache_invalidate(start, (jit.p - start) * 4);
        for (auto& u : jit.unknown) {
            unknown[u.va] = {u.why, u.resume};
        }
        for (const auto& ins : jit.list) {
            places.push_back({static_cast<u32>(reinterpret_cast<u64>(ins.host) - CodeBase),
                              static_cast<u32>(ins.va - WindowBase)});
        }
        if (entry >= HostX86Base) {
            late_places.insert(late_places.end(), places.end() - jit.list.size(), places.end());
        }
        if (map_file) {
            std::fwrite(&places[places.size() - jit.list.size()], sizeof(Place), jit.list.size(),
                        map_file);
        }
        for (const auto& ins : jit.list) {
            if (!ins.entry && ins.va != entry) {
                continue;
            }
            u64& s = table[ins.va - WindowBase];
            if (!s) {
                __atomic_store_n(&s, reinterpret_cast<u64>(ins.host), __ATOMIC_RELEASE);
                LinkWaiting(ins.va, ins.host);
            }
        }
        return code;
    }

    /// Links the new code's exits that lead into itself (recursion). Nothing runs it yet.
    void LinkInside(u64 entry) {
        for (const auto& e : jit.exits) {
            const auto it = jit.at.find(e.target);
            if (it != jit.at.end()) {
                const auto& ins = jit.list[it->second];
                if ((ins.entry || ins.va == entry) && Jit::inReach(e.at, ins.host)) {
                    *jit.wr_(e.at) = Jit::branch(e.at, ins.host);
                    continue;
                }
            }
            if (jit.linkLater) {
                waiting[e.target].push_back(e.at);
            }
        }
    }

    /// Host code that looks `va` up in the table each time, within reach of a branch at `from`.
    u32* Redirect(u64 va, const u32* from) {
        u32*& at = redirects[va];
        if (!at || !Jit::inReach(from, at)) {
            if (static_cast<u64>((jit.p - last_stub) * 4) > StubDistance) {
                EmitStub();
            }
            at = jit.p;
            const bool link = std::exchange(jit.link, false);
            jit.exitDirect(va);
            jit.link = link;
            sys_icache_invalidate(at, (jit.p - at) * 4);
        }
        return at;
    }

    static size_t LengthAt(const ZydisDecoder& decoder, const u8* code) {
        ZydisDecodedInstruction i;
        return ZYAN_SUCCESS(ZydisDecoderDecodeInstruction(&decoder, nullptr, code, 15, &i)) ? i.length : 1;
    }

    const char* Patch(u64 addr, const u8* bytes, size_t n) {
        if (addr < WindowBase + 16 || n > 0x10000 || addr + n > BridgeBase - 16) {
            return "not in the game's code";
        }
        std::scoped_lock lock{mutex};
        const u64 end = addr + n;
        if (!n || !std::memcmp(reinterpret_cast<const void*>(addr), bytes, n)) {
            return nullptr;
        }
        // Everything translated from an instruction that is written over, all of it or a part. `places` has every copy.
        struct Old {
            u32* host;
            u64 va;
            bool own; // it has host code of its own: a NOP shares the next one's
        };
        std::vector<Old> old;
        const auto& from = addr >= HostX86Base ? late_places : places;
        u64 first = addr;
        const u32 lo = static_cast<u32>(addr - 15 - WindowBase), hi = static_cast<u32>(end - WindowBase);
        for (size_t k = 0; k < from.size(); k++) {
            if (from[k].guest - lo >= hi - lo) {
                continue;
            }
            const u64 va = WindowBase + from[k].guest;
            if (va < addr && va + LengthAt(jit.dec, reinterpret_cast<const u8*>(va)) <= addr) {
                continue;
            }
            first = std::min(first, va);
            old.push_back({reinterpret_cast<u32*>(CodeBase + from[k].host), va,
                           k + 1 == from.size() || from[k + 1].host != from[k].host});
        }
        // The first instructions that are changed must be told apart from what follows them.
        for (const Old& o : old) {
            if (o.va <= addr && !o.own) {
                return "an instruction there has no translation of its own";
            }
        }
        if (!Write(addr, bytes, n)) {
            return "the memory there cannot be written";
        }
        for (u64 a = addr; a < end; a++) {
            jit.rewritten.insert(a);
        }
        // Where instructions start now. A thread that is between two of the old ones finishes the old way.
        std::unordered_set<u64> starts;
        for (const u64 from_here : {first, addr}) {
            for (u64 a = from_here; a < end;) {
                starts.insert(a);
                a += LengthAt(jit.dec, reinterpret_cast<const u8*>(a));
            }
        }
        for (const Old& o : old) {
            if (o.own && starts.contains(o.va)) {
                __atomic_store_n(&table[o.va - WindowBase], 0, __ATOMIC_RELEASE);
            }
        }
        for (const Old& o : old) {
            if (o.own && starts.contains(o.va)) {
                const u32* to = Redirect(o.va, o.host);
                __atomic_store_n(jit.wr_(o.host), Jit::branch(o.host, to), __ATOMIC_RELEASE);
                sys_icache_invalidate(o.host, 4);
            }
        }
        return nullptr;
    }

    static bool Write(u64 addr, const u8* bytes, size_t n) {
        const auto task = mach_task_self();
        for (const u64 end = addr + n; addr < end;) {
            mach_vm_address_t start = addr;
            mach_vm_size_t size = 0;
            vm_region_basic_info_data_64_t info;
            mach_msg_type_number_t count = VM_REGION_BASIC_INFO_COUNT_64;
            mach_port_t name;
            if (mach_vm_region(task, &start, &size, VM_REGION_BASIC_INFO_64,
                               reinterpret_cast<vm_region_info_t>(&info), &count, &name) != KERN_SUCCESS ||
                start > addr) {
                return false;
            }
            const size_t part = std::min<u64>(end, start + size) - addr;
            const bool locked = !(info.protection & VM_PROT_WRITE);
            if (locked && mach_vm_protect(task, addr, part, false,
                                          VM_PROT_READ | VM_PROT_WRITE | VM_PROT_COPY) != KERN_SUCCESS) {
                return false;
            }
            std::memcpy(reinterpret_cast<void*>(addr), bytes, part);
            if (locked) {
                mach_vm_protect(task, addr, part, false, info.protection);
            }
            addr += part;
            bytes += part;
        }
        return true;
    }

    /// Links the exits that were waiting for `va`. Other threads may be running them: a NOP may be
    /// replaced by a B under them (Arm ARM, "Concurrent modification and execution of
    /// instructions"), they go through the table or straight, to the same code. That code was made
    /// visible to every core by its own sys_icache_invalidate.
    void LinkWaiting(u64 va, const u32* host) {
        const auto it = waiting.find(va);
        if (it == waiting.end()) {
            return;
        }
        for (u32* at : it->second) {
            if (Jit::inReach(at, host)) {
                __atomic_store_n(jit.wr_(at), Jit::branch(at, host), __ATOMIC_RELEASE);
                sys_icache_invalidate(at, 4);
            }
        }
        waiting.erase(it);
    }
};

Translator& Instance() {
    static Translator* t = new Translator;
    return *t;
}

std::mutex bridge_mutex;
constexpr size_t MaxBridges = 0x40000;
BridgeEntry* bridges = new BridgeEntry[MaxBridges]{};
size_t bridge_count = 1; // 0 is the return sentinel

struct ThreadState {
    Cpu cpu{};
    bool ready = false;
};
thread_local ThreadState t_state;

std::string Disassemble(u64 addr) {
    ZydisDisassembledInstruction ins;
    if (!ZYAN_SUCCESS(ZydisDisassembleIntel(ZYDIS_MACHINE_MODE_LONG_64, addr,
                                            reinterpret_cast<void*>(addr), 15, &ins))) {
        return "?";
    }
    return ins.text;
}

void LogState(const Cpu& c, u64 rip) {
    LOG_CRITICAL(Core,
                 "rip={:#x} (eboot+{:#x}) rax={:#x} rcx={:#x} rdx={:#x} rbx={:#x} rsp={:#x} "
                 "rbp={:#x} rsi={:#x} rdi={:#x} r8={:#x} r9={:#x} r10={:#x} r11={:#x} r12={:#x} "
                 "r13={:#x} r14={:#x} r15={:#x}",
                 rip, rip - WindowBase, c.gpr[0], c.gpr[1], c.gpr[2], c.gpr[3], c.gpr[4], c.gpr[5],
                 c.gpr[6], c.gpr[7], c.gpr[8], c.gpr[9], c.gpr[10], c.gpr[11], c.gpr[12], c.gpr[13],
                 c.gpr[14], c.gpr[15]);
    u64 rbp = c.gpr[5];
    std::string chain;
    for (int i = 0; i < 16 && rbp > 0x100000000ULL && !(rbp & 7); i++) {
        u64 pair[2];
        mach_vm_size_t got = 0;
        if (mach_vm_read_overwrite(mach_task_self(), rbp, 16,
                                   reinterpret_cast<mach_vm_address_t>(pair),
                                   &got) != KERN_SUCCESS) {
            break;
        }
        chain += fmt::format(" {:#x}", pair[1] - WindowBase);
        if (pair[0] <= rbp) {
            break;
        }
        rbp = pair[0];
    }
    LOG_CRITICAL(Core, "Guest callers (eboot+):{}", chain);
}

void Push(Cpu& c, u64 v) {
    c.gpr[4] -= 8;
    *reinterpret_cast<u64*>(c.gpr[4]) = v;
}

void* AllocateStack(size_t size) {
    void* p = mmap(nullptr, size, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON, -1, 0);
    ASSERT(p != MAP_FAILED);
    return static_cast<u8*>(p) + size;
}

constexpr u32 NZCV_N = 1u << 31, NZCV_Z = 1u << 30, NZCV_C = 1u << 29, NZCV_V = 1u << 28;

double LoadF80(u64 a) {
    u64 m;
    u16 se;
    std::memcpy(&m, reinterpret_cast<void*>(a), 8);
    std::memcpy(&se, reinterpret_cast<void*>(a + 8), 2);
    const int e = se & 0x7FFF;
    double v = e == 0x7FFF ? (m << 1 ? std::numeric_limits<double>::quiet_NaN()
                                     : std::numeric_limits<double>::infinity())
                           : std::ldexp(static_cast<double>(m), e - 16383 - 63);
    return se >> 15 ? -v : v;
}

void StoreF80(u64 a, double v) {
    u64 m = 0;
    u16 se = std::signbit(v) ? 0x8000 : 0;
    if (std::isnan(v) || std::isinf(v)) {
        m = std::isnan(v) ? 0xC000000000000000ULL : 0x8000000000000000ULL;
        se |= 0x7FFF;
    } else if (v != 0) {
        int e;
        m = static_cast<u64>(std::ldexp(std::frexp(std::fabs(v), &e), 64));
        se |= e - 1 + 16383;
    }
    std::memcpy(reinterpret_cast<void*>(a), &m, 8);
    std::memcpy(reinterpret_cast<void*>(a + 8), &se, 2);
}

/// x87 instruction, opcode D8-DF; `a` is the address of its memory operand if it has one.
bool InterpretX87(Cpu& c, u8 opcode, u8 modrm, u64 a) {
    const u32 reg = modrm >> 3 & 7, rm = modrm & 7;
    const auto st = [&](u32 i) -> double& { return c.st[(c.st_top + i) & 7]; };
    const auto push = [&](double v) {
        c.st_top = (c.st_top - 1) & 7;
        st(0) = v;
    };
    const auto pop = [&] { c.st_top = (c.st_top + 1) & 7; };
    const auto load = [&]<typename T>(T) {
        T v;
        std::memcpy(&v, reinterpret_cast<void*>(a), sizeof(T));
        return v;
    };
    const auto store = [&](auto v) { std::memcpy(reinterpret_cast<void*>(a), &v, sizeof(v)); };
    const auto round = [&](double v) {
        switch (c.fcw >> 10 & 3) {
        case 0:
            return std::nearbyint(v);
        case 1:
            return std::floor(v);
        case 2:
            return std::ceil(v);
        default:
            return std::trunc(v);
        }
    };
    const auto store_int = [&]<typename T>(T, double v) {
        const double limit = std::ldexp(1.0, sizeof(T) * 8 - 1);
        store(v >= -limit && v < limit ? static_cast<T>(v) : std::numeric_limits<T>::min());
    };
    const auto compare = [&](double x, double y) { // C3 C2 C0
        c.fsw = (c.fsw & ~0x4500) | (std::isnan(x) || std::isnan(y) ? 0x4500
                                     : x < y                        ? 0x0100
                                     : x == y                       ? 0x4000
                                                                    : 0);
    };
    const auto compare_flags = [&](double x, double y) {
        const bool unordered = std::isnan(x) || std::isnan(y);
        c.nzcv = (unordered || x == y ? NZCV_Z : 0) | (unordered || x < y ? 0 : NZCV_C);
        c.pf = unordered ? 0 : 1;
    };
    const auto arith = [&](u32 kind, double x, double y) {
        switch (kind) {
        case 0:
            return x + y;
        case 1:
            return x * y;
        case 4:
            return x - y;
        case 5:
            return y - x;
        case 6:
            return x / y;
        default:
            return y / x;
        }
    };
    if (modrm < 0xC0) {
        switch (opcode) {
        case 0xD8:
        case 0xDA:
        case 0xDC:
        case 0xDE: {
            const double v = opcode == 0xD8   ? load(float{})
                             : opcode == 0xDA ? load(s32{})
                             : opcode == 0xDC ? load(double{})
                                              : load(s16{});
            if (reg == 2 || reg == 3) {
                compare(st(0), v);
                if (reg == 3) {
                    pop();
                }
            } else {
                st(0) = arith(reg, st(0), v);
            }
            return true;
        }
        case 0xD9:
            switch (reg) {
            case 0:
                push(load(float{}));
                return true;
            case 2:
            case 3:
                store(static_cast<float>(st(0)));
                break;
            case 4: // fldenv
                std::memcpy(&c.fcw, reinterpret_cast<void*>(a), 2);
                std::memcpy(&c.fsw, reinterpret_cast<void*>(a + 4), 2);
                c.st_top = c.fsw >> 11 & 7;
                return true;
            case 6: { // fnstenv
                u32 env[7] = {0xFFFF0000U | c.fcw,
                              0xFFFF0000U | (c.fsw & ~0x3800U) | c.st_top << 11, 0xFFFFFFFFU};
                env[6] = 0xFFFF0000U;
                std::memcpy(reinterpret_cast<void*>(a), env, sizeof(env));
                c.fcw |= 0x3F; // masks every exception
                return true;
            }
            case 5:
                c.fcw = load(u16{});
                return true;
            case 7:
                store(c.fcw);
                return true;
            default:
                return false;
            }
            break;
        case 0xDB:
            switch (reg) {
            case 0:
                push(load(s32{}));
                return true;
            case 1:
                store_int(s32{}, std::trunc(st(0)));
                break;
            case 2:
            case 3:
                store_int(s32{}, round(st(0)));
                break;
            case 5:
                push(LoadF80(a));
                return true;
            case 7:
                StoreF80(a, st(0));
                break;
            default:
                return false;
            }
            break;
        case 0xDD:
            switch (reg) {
            case 0:
                push(load(double{}));
                return true;
            case 1:
                store_int(s64{}, std::trunc(st(0)));
                break;
            case 2:
            case 3:
                store(st(0));
                break;
            case 7:
                store(static_cast<u16>((c.fsw & ~0x3800) | c.st_top << 11));
                return true;
            default:
                return false;
            }
            break;
        case 0xDF:
            switch (reg) {
            case 0:
                push(load(s16{}));
                return true;
            case 1:
                store_int(s16{}, std::trunc(st(0)));
                break;
            case 2:
            case 3:
                store_int(s16{}, round(st(0)));
                break;
            case 5:
                push(static_cast<double>(load(s64{})));
                return true;
            case 7:
                store_int(s64{}, round(st(0)));
                break;
            default:
                return false;
            }
            break;
        }
        if (reg != 2) {
            pop();
        }
        return true;
    }
    const u32 code = opcode << 8 | modrm;
    switch (code) {
    case 0xD9D0: // fnop
        return true;
    case 0xD9E0:
        st(0) = -st(0);
        return true;
    case 0xD9E1:
        st(0) = std::fabs(st(0));
        return true;
    case 0xD9E4:
        compare(st(0), 0.0);
        return true;
    case 0xD9E5: { // fxam
        const double v = st(0);
        c.fsw = (c.fsw & ~0x4700) | (std::signbit(v) ? 0x0200 : 0) |
                (std::isnan(v)   ? 0x0100
                 : std::isinf(v) ? 0x0500
                 : v == 0        ? 0x4000
                                 : 0x0400);
        return true;
    }
    case 0xD9E8:
        push(1.0);
        return true;
    case 0xD9E9:
        push(std::numbers::ln10 / std::numbers::ln2);
        return true;
    case 0xD9EA:
        push(std::numbers::log2e);
        return true;
    case 0xD9EB:
        push(std::numbers::pi);
        return true;
    case 0xD9EC:
        push(std::numbers::ln2 / std::numbers::ln10);
        return true;
    case 0xD9ED:
        push(std::numbers::ln2);
        return true;
    case 0xD9EE:
        push(0.0);
        return true;
    case 0xD9F3: { // fpatan, the bots' aim (lab/crucible-bots/bodylab/godaim.py)
        const double angle = std::atan2(st(1), st(0));
        pop();
        st(0) = angle;
        return true;
    }
    case 0xD9FA:
        st(0) = std::sqrt(st(0));
        return true;
    case 0xD9FC:
        st(0) = round(st(0));
        return true;
    case 0xD9FD:
        st(0) = std::ldexp(st(0), static_cast<int>(std::clamp(std::trunc(st(1)), -1e5, 1e5)));
        return true;
    case 0xDAE9:
        compare(st(0), st(1));
        pop();
        pop();
        return true;
    case 0xDBE2:
        c.fsw = 0;
        return true;
    case 0xDBE3:
        c.fcw = 0x37F;
        c.fsw = 0;
        c.st_top = 0;
        return true;
    case 0xDED9:
        compare(st(0), st(1));
        pop();
        pop();
        return true;
    case 0xDFE0: {
        const u16 sw = (c.fsw & ~0x3800) | c.st_top << 11;
        std::memcpy(&c.gpr[0], &sw, 2);
        return true;
    }
    }
    switch (opcode) {
    case 0xD8:
        if (reg == 2 || reg == 3) {
            compare(st(0), st(rm));
            if (reg == 3) {
                pop();
            }
        } else {
            st(0) = arith(reg, st(0), st(rm));
        }
        return true;
    case 0xD9:
        if (reg == 0) {
            push(double{st(rm)});
        } else if (reg == 1) {
            std::swap(st(0), st(rm));
        } else {
            return false;
        }
        return true;
    case 0xDA:
    case 0xDB: {
        if (opcode == 0xDB && (reg == 5 || reg == 6)) {
            compare_flags(st(0), st(rm));
            return true;
        }
        if (reg > 3) {
            return false;
        }
        const bool cf = !(c.nzcv & NZCV_C), zf = c.nzcv & NZCV_Z;
        const bool pf = !(std::popcount(static_cast<u8>(c.pf)) & 1);
        const bool on = reg == 0 ? cf : reg == 1 ? zf : reg == 2 ? cf || zf : pf;
        if (on == (opcode == 0xDA)) {
            st(0) = st(rm);
        }
        return true;
    }
    case 0xDC:
    case 0xDE:
        if (reg == 2 || reg == 3) {
            return false;
        }
        // In this form the operands are swapped too: E0 is st0 - sti, E8 is sti - st0.
        st(rm) = arith(reg, st(0), st(rm));
        if (opcode == 0xDE) {
            pop();
        }
        return true;
    case 0xDD:
        if (reg == 0) {
            return true; // ffree
        }
        if (reg == 2 || reg == 3) {
            st(rm) = st(0);
        } else if (reg == 4 || reg == 5) {
            compare(st(0), st(rm));
        } else {
            return false;
        }
        if (reg & 1) {
            pop();
        }
        return true;
    case 0xDF:
        if (reg != 5 && reg != 6) {
            return false;
        }
        compare_flags(st(0), st(rm));
        pop();
        return true;
    }
    return false;
}

// Rare instructions the translator leaves out, run one at a time.
/// An instruction decoded for Interpret, and the bytes it was decoded from.
struct Decoded {
    u64 va = 0;
    std::array<u8, ZYDIS_MAX_INSTRUCTION_LENGTH> bytes{};
    ZydisDecodedInstruction info{};
    std::array<ZydisDecodedOperand, ZYDIS_MAX_OPERAND_COUNT> operands{};
};

bool DecodeAt(u64 va, Decoded& out) {
    static const ZydisDecoder decoder = [] {
        ZydisDecoder d;
        ZydisDecoderInit(&d, ZYDIS_MACHINE_MODE_LONG_64, ZYDIS_STACK_WIDTH_64);
        return d;
    }();
    const auto* code = reinterpret_cast<const u8*>(va);
    out.va = 0;
    if (!ZYAN_SUCCESS(ZydisDecoderDecodeFull(&decoder, code, ZYDIS_MAX_INSTRUCTION_LENGTH,
                                             &out.info, out.operands.data()))) {
        return false;
    }
    std::memcpy(out.bytes.data(), code, out.info.length);
    out.va = va;
    return true;
}

/// The decoded instruction at `va`: the same few run again and again, so each thread remembers
/// some. Code rewritten since is decoded anew. Null: not an instruction.
const Decoded* DecodeCached(u64 va) {
    thread_local const auto cache = std::make_unique<std::array<Decoded, 128>>();
    auto& entry = (*cache)[(va ^ va >> 7) % cache->size()];
    if (entry.va == va && std::memcmp(entry.bytes.data(), reinterpret_cast<const void*>(va),
                                      entry.info.length) == 0) {
        return &entry;
    }
    return DecodeAt(va, entry) ? &entry : nullptr;
}

bool Interpret(Cpu& c, u64 va) {
    const Decoded* const decoded = DecodeCached(va);
    if (!decoded) {
        return false;
    }
    const auto& ins = *decoded;
    const auto& op = ins.operands[0];
    const auto address = [&](const ZydisDecodedOperand& o) {
        u64 a = o.mem.disp.value;
        if (o.mem.base == ZYDIS_REGISTER_RIP) {
            a += va + ins.info.length;
        } else if (o.mem.base) {
            a += c.gpr[Jit::gid(o.mem.base)];
        }
        if (o.mem.index) {
            a += c.gpr[Jit::gid(o.mem.index)] * o.mem.scale;
        }
        if (o.mem.segment == ZYDIS_REGISTER_FS) {
            a += c.fs;
        }
        return a;
    };
    const auto read = [&](const ZydisDecodedOperand& o) -> u64 {
        u64 v = 0;
        if (o.type == ZYDIS_OPERAND_TYPE_MEMORY) {
            std::memcpy(&v, reinterpret_cast<void*>(address(o)), o.size / 8);
        } else if (o.type == ZYDIS_OPERAND_TYPE_REGISTER) {
            v = c.gpr[Jit::gid(o.reg.value)] >> (Jit::isHi(o.reg.value) ? 8 : 0);
        } else {
            v = o.imm.value.u;
        }
        return o.size >= 64 ? v : v & ((1ULL << o.size) - 1);
    };
    const auto write = [&](const ZydisDecodedOperand& o, u64 v) {
        if (o.type == ZYDIS_OPERAND_TYPE_MEMORY) {
            std::memcpy(reinterpret_cast<void*>(address(o)), &v, o.size / 8);
            return;
        }
        u64& r = c.gpr[Jit::gid(o.reg.value)];
        if (o.size == 32) {
            r = static_cast<u32>(v);
        } else {
            std::memcpy(reinterpret_cast<u8*>(&r) + (Jit::isHi(o.reg.value) ? 1 : 0), &v,
                        o.size / 8);
        }
    };
    const auto set = [&](u32 bit, bool on) { c.nzcv = on ? c.nzcv | bit : c.nzcv & ~bit; };
    const auto mask = [](int size) { return size >= 64 ? ~0ULL : (1ULL << size) - 1; };
    const auto logic = [&](u64 r, int size) {
        c.nzcv = NZCV_C | (r ? 0 : NZCV_Z) | (r >> (size - 1) & 1 ? NZCV_N : 0);
        c.pf = r;
    };
    const auto add = [&](u64 a, u64 b, u64 carry, int size) {
        const auto wide = static_cast<unsigned __int128>(a) + b + carry;
        const u64 r = static_cast<u64>(wide) & mask(size);
        logic(r, size);
        set(NZCV_C, !(wide >> size));
        set(NZCV_V, (~(a ^ b) & (a ^ r)) >> (size - 1) & 1);
    };
    const auto sub = [&](u64 a, u64 b, u64 borrow, int size) {
        const u64 r = (a - b - borrow) & mask(size);
        logic(r, size);
        set(NZCV_C,
            static_cast<unsigned __int128>(a) >= static_cast<unsigned __int128>(b) + borrow);
        set(NZCV_V, ((a ^ b) & (a ^ r)) >> (size - 1) & 1);
    };
    if (ins.info.mnemonic == ZYDIS_MNEMONIC_FWAIT) {
        return true;
    }
    if (ins.info.opcode_map == ZYDIS_OPCODE_MAP_DEFAULT && ins.info.opcode >= 0xD8 &&
        ins.info.opcode <= 0xDF) {
        u64 a = 0;
        for (u32 i = 0; i < ins.info.operand_count; ++i) {
            if (ins.operands[i].type == ZYDIS_OPERAND_TYPE_MEMORY) {
                a = address(ins.operands[i]);
                break;
            }
        }
        const auto& m = ins.info.raw.modrm;
        return InterpretX87(c, ins.info.opcode, m.mod << 6 | m.reg << 3 | m.rm, a);
    }
    switch (ins.info.mnemonic) {
    case ZYDIS_MNEMONIC_CLC:
        set(NZCV_C, true); // C = !CF
        return true;
    case ZYDIS_MNEMONIC_STC:
        set(NZCV_C, false);
        return true;
    case ZYDIS_MNEMONIC_CMC:
        c.nzcv ^= NZCV_C;
        return true;
    case ZYDIS_MNEMONIC_CLD:
    case ZYDIS_MNEMONIC_EMMS:
    case ZYDIS_MNEMONIC_FLDCW:
    case ZYDIS_MNEMONIC_FNCLEX:
    case ZYDIS_MNEMONIC_FNINIT:
        return true;
    case ZYDIS_MNEMONIC_FNSTCW:
        write(op, 0x37f);
        return true;
    case ZYDIS_MNEMONIC_LDMXCSR:
    case ZYDIS_MNEMONIC_VLDMXCSR:
        c.mxcsr = static_cast<u32>(read(op));
        return true;
    case ZYDIS_MNEMONIC_STMXCSR:
        write(op, c.mxcsr);
        return true;
    case ZYDIS_MNEMONIC_POP: {
        const u64 v = *reinterpret_cast<u64*>(c.gpr[4]);
        c.gpr[4] += 8;
        write(op, v);
        return op.size == 64;
    }
    case ZYDIS_MNEMONIC_PUSHFQ:
        Push(c, 0x202 | (c.nzcv & NZCV_C ? 0 : 1) | (std::popcount(c.pf & 0xff) & 1 ? 0 : 4) |
                    (c.nzcv & NZCV_Z ? 0x40 : 0) | (c.nzcv & NZCV_N ? 0x80 : 0) |
                    (c.nzcv & NZCV_V ? 0x800 : 0));
        return true;
    case ZYDIS_MNEMONIC_POPFQ: {
        const u64 f = *reinterpret_cast<u64*>(c.gpr[4]);
        c.gpr[4] += 8;
        c.nzcv = (f & 1 ? 0 : NZCV_C) | (f & 0x40 ? NZCV_Z : 0) | (f & 0x80 ? NZCV_N : 0) |
                 (f & 0x800 ? NZCV_V : 0);
        c.pf = f & 4 ? 0 : 1;
        return true;
    }
    case ZYDIS_MNEMONIC_CMPXCHG16B: {
        __int128 expected, desired;
        const u64 e[2] = {c.gpr[0], c.gpr[2]}, d[2] = {c.gpr[3], c.gpr[1]};
        std::memcpy(&expected, e, 16);
        std::memcpy(&desired, d, 16);
        const bool ok =
            __atomic_compare_exchange_n(reinterpret_cast<__int128*>(address(op)), &expected,
                                        desired, false, __ATOMIC_SEQ_CST, __ATOMIC_SEQ_CST);
        if (!ok) {
            c.gpr[0] = static_cast<u64>(expected);
            c.gpr[2] = static_cast<u64>(expected >> 64);
        }
        set(NZCV_Z, ok);
        return true;
    }
    case ZYDIS_MNEMONIC_MUL: {
        const u64 b = read(op);
        u64 high;
        if (op.size == 64) {
            const auto r = static_cast<unsigned __int128>(c.gpr[0]) * b;
            c.gpr[0] = static_cast<u64>(r);
            high = c.gpr[2] = static_cast<u64>(r >> 64);
        } else if (op.size == 32) {
            const u64 r = static_cast<u64>(static_cast<u32>(c.gpr[0])) * b;
            c.gpr[0] = static_cast<u32>(r);
            high = c.gpr[2] = r >> 32;
        } else {
            const u64 r = (c.gpr[0] & mask(op.size)) * b;
            high = r >> op.size;
            std::memcpy(&c.gpr[0], &r, 2);
            if (op.size == 16) {
                std::memcpy(&c.gpr[2], &high, 2);
            }
        }
        set(NZCV_C, !high);
        set(NZCV_V, high);
        return true;
    }
    case ZYDIS_MNEMONIC_CPUID: {
        // The console's CPU, an AMD Jaguar.
        const u32 leaf = static_cast<u32>(c.gpr[0]);
        u32 r[4]{}; // eax ebx ecx edx
        const auto text = [&](const char* s) { std::memcpy(r, s, 16); };
        switch (leaf) {
        case 0:
            r[0] = 0xd, r[1] = 0x68747541, r[2] = 0x444d4163, r[3] = 0x69746e65;
            break;
        case 1:
            r[0] = 0x710f13, r[1] = 0x80800, r[2] = 0x36d8220b, r[3] = 0x178bfbff;
            break;
        case 7:
            r[1] = 8;
            break;
        case 0x80000000:
            r[0] = 0x8000001e, r[1] = 0x68747541, r[2] = 0x444d4163, r[3] = 0x69746e65;
            break;
        case 0x80000001:
            r[0] = 0x710f13, r[2] = 0x154037ff, r[3] = 0x2fd3fbff;
            break;
        case 0x80000002:
            text("AMD Jaguar proce");
            break;
        case 0x80000003:
            text("ssor            ");
            break;
        case 0x80000008:
            r[0] = 0x3028, r[2] = 0x3007;
            break;
        }
        c.gpr[0] = r[0], c.gpr[3] = r[1], c.gpr[1] = r[2], c.gpr[2] = r[3];
        return true;
    }
    case ZYDIS_MNEMONIC_CMPSB:
    case ZYDIS_MNEMONIC_CMPSW:
    case ZYDIS_MNEMONIC_CMPSD:
    case ZYDIS_MNEMONIC_CMPSQ:
    case ZYDIS_MNEMONIC_SCASB:
    case ZYDIS_MNEMONIC_SCASW:
    case ZYDIS_MNEMONIC_SCASD:
    case ZYDIS_MNEMONIC_SCASQ:
    case ZYDIS_MNEMONIC_LODSB:
    case ZYDIS_MNEMONIC_LODSW:
    case ZYDIS_MNEMONIC_LODSD:
    case ZYDIS_MNEMONIC_LODSQ: {
        const int size = ins.info.operand_width;
        const u64 step = size / 8;
        const auto m = ins.info.mnemonic;
        const bool scan = m == ZYDIS_MNEMONIC_SCASB || m == ZYDIS_MNEMONIC_SCASW ||
                          m == ZYDIS_MNEMONIC_SCASD || m == ZYDIS_MNEMONIC_SCASQ;
        const bool load = m == ZYDIS_MNEMONIC_LODSB || m == ZYDIS_MNEMONIC_LODSW ||
                          m == ZYDIS_MNEMONIC_LODSD || m == ZYDIS_MNEMONIC_LODSQ;
        const bool repe = ins.info.attributes & (ZYDIS_ATTRIB_HAS_REPE | ZYDIS_ATTRIB_HAS_REP);
        const bool repne = ins.info.attributes & ZYDIS_ATTRIB_HAS_REPNE;
        const auto get = [&](u64 at) {
            u64 v = 0;
            std::memcpy(&v, reinterpret_cast<void*>(at), step);
            return v;
        };
        do {
            if ((repe || repne) && c.gpr[1]-- == 0) {
                c.gpr[1] = 0;
                break;
            }
            if (load) {
                const u64 v = get(c.gpr[6]);
                c.gpr[6] += step;
                if (size == 32) {
                    c.gpr[0] = v;
                } else {
                    std::memcpy(&c.gpr[0], &v, step);
                }
                continue;
            }
            const u64 l = scan ? c.gpr[0] & mask(size) : get(c.gpr[6]);
            const u64 r = get(c.gpr[7]);
            c.gpr[6] += scan ? 0 : step;
            c.gpr[7] += step;
            sub(l, r, 0, size);
            if ((repe && l != r) || (repne && l == r)) {
                break;
            }
        } while (repe || repne);
        return true;
    }
    case ZYDIS_MNEMONIC_ADC:
    case ZYDIS_MNEMONIC_SBB:
    case ZYDIS_MNEMONIC_ADD:
    case ZYDIS_MNEMONIC_SUB:
    case ZYDIS_MNEMONIC_AND:
    case ZYDIS_MNEMONIC_OR:
    case ZYDIS_MNEMONIC_XOR:
    case ZYDIS_MNEMONIC_INC:
    case ZYDIS_MNEMONIC_DEC:
    case ZYDIS_MNEMONIC_BTS:
    case ZYDIS_MNEMONIC_BTR:
    case ZYDIS_MNEMONIC_BTC:
    case ZYDIS_MNEMONIC_BT:
    case ZYDIS_MNEMONIC_XADD:
    case ZYDIS_MNEMONIC_CMPXCHG: {
        const auto m = ins.info.mnemonic;
        const int size = op.size;
        const u64 carry = c.nzcv & NZCV_C ? 0 : 1;
        const bool one = m == ZYDIS_MNEMONIC_INC || m == ZYDIS_MNEMONIC_DEC;
        u64 b = one ? 1 : read(ins.operands[1]) & mask(size);
        const bool bit = m == ZYDIS_MNEMONIC_BT || m == ZYDIS_MNEMONIC_BTS ||
                         m == ZYDIS_MNEMONIC_BTR || m == ZYDIS_MNEMONIC_BTC;
        const bool memory = op.type == ZYDIS_OPERAND_TYPE_MEMORY;
        u64 at = memory ? address(op) : 0;
        if (bit) {
            if (memory && ins.operands[1].type == ZYDIS_OPERAND_TYPE_REGISTER) {
                const s64 index = static_cast<s64>(b << (64 - size)) >> (64 - size);
                at += (index >> (size == 64 ? 6 : size == 32 ? 5 : 4)) * (size / 8);
            }
            b &= size - 1;
        }
        const auto compute = [&](u64 a) -> u64 {
            switch (m) {
            case ZYDIS_MNEMONIC_ADC:
                return a + b + carry;
            case ZYDIS_MNEMONIC_SBB:
                return a - b - carry;
            case ZYDIS_MNEMONIC_ADD:
            case ZYDIS_MNEMONIC_INC:
            case ZYDIS_MNEMONIC_XADD:
                return a + b;
            case ZYDIS_MNEMONIC_SUB:
            case ZYDIS_MNEMONIC_DEC:
                return a - b;
            case ZYDIS_MNEMONIC_AND:
                return a & b;
            case ZYDIS_MNEMONIC_OR:
                return a | b;
            case ZYDIS_MNEMONIC_XOR:
                return a ^ b;
            case ZYDIS_MNEMONIC_BTS:
                return a | 1ULL << b;
            case ZYDIS_MNEMONIC_BTR:
                return a & ~(1ULL << b);
            case ZYDIS_MNEMONIC_BTC:
                return a ^ 1ULL << b;
            case ZYDIS_MNEMONIC_CMPXCHG:
                return a == (c.gpr[0] & mask(size)) ? b : a;
            default:
                return a;
            }
        };
        u64 a, r;
        const auto atomic = [&]<class T>(T) {
            T old = __atomic_load_n(reinterpret_cast<T*>(at), __ATOMIC_SEQ_CST);
            while (!__atomic_compare_exchange_n(reinterpret_cast<T*>(at), &old,
                                                static_cast<T>(compute(old)), false,
                                                __ATOMIC_SEQ_CST, __ATOMIC_SEQ_CST)) {
            }
            a = old;
        };
        if (memory && m == ZYDIS_MNEMONIC_BT) {
            a = 0;
            std::memcpy(&a, reinterpret_cast<void*>(at), size / 8);
        } else if (memory) {
            size == 8    ? atomic(u8{})
            : size == 16 ? atomic(u16{})
            : size == 32 ? atomic(u32{})
                         : atomic(u64{});
        } else {
            a = read(op);
        }
        r = compute(a) & mask(size);
        if (m == ZYDIS_MNEMONIC_XADD) {
            write(ins.operands[1], a);
        }
        const u32 kept = c.nzcv & NZCV_C;
        if (bit) {
            set(NZCV_C, !(a >> b & 1));
        } else if (m == ZYDIS_MNEMONIC_CMPXCHG) {
            const u64 expected = c.gpr[0] & mask(size);
            sub(expected, a, 0, size);
            if (expected != a) {
                if (size == 32) {
                    c.gpr[0] = a;
                } else {
                    std::memcpy(&c.gpr[0], &a, size / 8);
                }
            }
        } else if (m == ZYDIS_MNEMONIC_ADC || m == ZYDIS_MNEMONIC_ADD || m == ZYDIS_MNEMONIC_INC ||
                   m == ZYDIS_MNEMONIC_XADD) {
            add(a, b, m == ZYDIS_MNEMONIC_ADC ? carry : 0, size);
        } else if (m == ZYDIS_MNEMONIC_SBB || m == ZYDIS_MNEMONIC_SUB || m == ZYDIS_MNEMONIC_DEC) {
            sub(a, b, m == ZYDIS_MNEMONIC_SBB ? carry : 0, size);
        } else {
            logic(r, size);
        }
        if (one) {
            set(NZCV_C, kept);
        }
        if (!memory && m != ZYDIS_MNEMONIC_BT) {
            write(op, r);
        }
        return true;
    }
    case ZYDIS_MNEMONIC_SHL:
    case ZYDIS_MNEMONIC_SHR:
    case ZYDIS_MNEMONIC_SAR:
    case ZYDIS_MNEMONIC_ROL:
    case ZYDIS_MNEMONIC_ROR:
    case ZYDIS_MNEMONIC_RCL:
    case ZYDIS_MNEMONIC_RCR: {
        const auto m = ins.info.mnemonic;
        const int size = op.size;
        int n = static_cast<int>(read(ins.operands[1]) & (size == 64 ? 63 : 31));
        u64 v = read(op);
        if (!n) {
            write(op, v);
            return true;
        }
        const u64 top = 1ULL << (size - 1);
        const bool before = v & top;
        bool cf = !(c.nzcv & NZCV_C);
        for (; n; n--) {
            const bool high = v & top, low = v & 1, old = cf;
            switch (m) {
            case ZYDIS_MNEMONIC_SHL:
                cf = high, v <<= 1;
                break;
            case ZYDIS_MNEMONIC_SHR:
                cf = low, v >>= 1;
                break;
            case ZYDIS_MNEMONIC_SAR:
                cf = low, v = v >> 1 | (high ? top : 0);
                break;
            case ZYDIS_MNEMONIC_ROL:
                cf = high, v = v << 1 | high;
                break;
            case ZYDIS_MNEMONIC_ROR:
                cf = low, v = v >> 1 | (low ? top : 0);
                break;
            case ZYDIS_MNEMONIC_RCL:
                cf = high, v = v << 1 | old;
                break;
            default:
                cf = low, v = v >> 1 | (old ? top : 0);
                break;
            }
            v &= mask(size);
        }
        if (m == ZYDIS_MNEMONIC_SHL || m == ZYDIS_MNEMONIC_SHR || m == ZYDIS_MNEMONIC_SAR) {
            logic(v, size);
        }
        set(NZCV_C, !cf);
        const bool after = v & top;
        const bool left =
            m == ZYDIS_MNEMONIC_SHL || m == ZYDIS_MNEMONIC_ROL || m == ZYDIS_MNEMONIC_RCL;
        set(NZCV_V, left                      ? after != cf
                    : m == ZYDIS_MNEMONIC_SHR ? before
                    : m == ZYDIS_MNEMONIC_SAR ? false
                                              : after != static_cast<bool>(v & (top >> 1)));
        write(op, v);
        return true;
    }
    case ZYDIS_MNEMONIC_SHLD:
    case ZYDIS_MNEMONIC_SHRD: {
        const int size = op.size;
        const int n = static_cast<int>(read(ins.operands[2]) & (size == 64 ? 63 : 31));
        const u64 a = read(op), b = read(ins.operands[1]);
        if (!n) {
            write(op, a);
            return true;
        }
        const bool left = ins.info.mnemonic == ZYDIS_MNEMONIC_SHLD;
        const u64 v = (left ? a << n | b >> (size - n) : a >> n | b << (size - n)) & mask(size);
        logic(v, size);
        set(NZCV_C, !(left ? a >> (size - n) & 1 : a >> (n - 1) & 1));
        set(NZCV_V, (a ^ v) >> (size - 1) & 1);
        write(op, v);
        return true;
    }
    case ZYDIS_MNEMONIC_IMUL: {
        const int size = op.size;
        const int count = ins.info.operand_count_visible;
        const auto sx = [&](u64 v) { return static_cast<s64>(v << (64 - size)) >> (64 - size); };
        const s64 a = sx(count == 3 ? read(ins.operands[1]) : count == 2 ? read(op) : c.gpr[0]);
        const s64 b = sx(count == 1 ? read(op) : read(ins.operands[count - 1]));
        const __int128 r = static_cast<__int128>(a) * b;
        const bool over = r != sx(static_cast<u64>(r));
        if (count > 1) {
            write(op, static_cast<u64>(r) & mask(size));
        } else if (size == 8) {
            const u16 v = static_cast<u16>(r);
            std::memcpy(&c.gpr[0], &v, 2);
        } else {
            const u64 low = static_cast<u64>(r) & mask(size);
            const u64 high = static_cast<u64>(r >> size) & mask(size);
            if (size == 16) {
                std::memcpy(&c.gpr[0], &low, 2);
                std::memcpy(&c.gpr[2], &high, 2);
            } else {
                c.gpr[0] = low, c.gpr[2] = high;
            }
        }
        logic(static_cast<u64>(r) & mask(size), size);
        set(NZCV_C, !over);
        set(NZCV_V, over);
        return true;
    }
    case ZYDIS_MNEMONIC_DIV:
    case ZYDIS_MNEMONIC_IDIV: {
        const int size = op.size;
        const u64 d = read(op);
        const bool is_signed = ins.info.mnemonic == ZYDIS_MNEMONIC_IDIV;
        if (!d) {
            return false;
        }
        unsigned __int128 n;
        if (size == 8) {
            n = c.gpr[0] & 0xffff;
        } else {
            n = static_cast<unsigned __int128>(c.gpr[2] & mask(size)) << size |
                (c.gpr[0] & mask(size));
        }
        u64 q, r;
        if (is_signed) {
            const int up = 128 - 2 * size;
            const __int128 sn = static_cast<__int128>(n << up) >> up;
            const s64 sd = static_cast<s64>(d << (64 - size)) >> (64 - size);
            q = static_cast<u64>(sn / sd), r = static_cast<u64>(sn % sd);
        } else {
            q = static_cast<u64>(n / d), r = static_cast<u64>(n % d);
        }
        if (size == 8) {
            const u8 v[2] = {static_cast<u8>(q), static_cast<u8>(r)};
            std::memcpy(&c.gpr[0], v, 2);
        } else if (size == 16) {
            std::memcpy(&c.gpr[0], &q, 2);
            std::memcpy(&c.gpr[2], &r, 2);
        } else {
            c.gpr[0] = q & mask(size), c.gpr[2] = r & mask(size);
        }
        return true;
    }
    case ZYDIS_MNEMONIC_POPCNT:
    case ZYDIS_MNEMONIC_LZCNT:
    case ZYDIS_MNEMONIC_TZCNT:
    case ZYDIS_MNEMONIC_BSF:
    case ZYDIS_MNEMONIC_BSR: {
        const auto m = ins.info.mnemonic;
        const int size = op.size;
        const u64 v = read(ins.operands[1]);
        if (m == ZYDIS_MNEMONIC_BSF || m == ZYDIS_MNEMONIC_BSR) {
            set(NZCV_Z, !v);
            if (v) {
                write(op, m == ZYDIS_MNEMONIC_BSF ? std::countr_zero(v) : 63 - std::countl_zero(v));
            }
            return true;
        }
        const u64 r = m == ZYDIS_MNEMONIC_POPCNT  ? std::popcount(v)
                      : m == ZYDIS_MNEMONIC_LZCNT ? std::countl_zero(v) - (64 - size)
                                                  : (v ? std::countr_zero(v) : size);
        c.nzcv = NZCV_C;
        set(NZCV_Z, !r);
        if (m != ZYDIS_MNEMONIC_POPCNT) {
            set(NZCV_Z, !r);
            set(NZCV_C, v);
        } else {
            c.pf = 1;
        }
        write(op, r);
        return true;
    }
    case ZYDIS_MNEMONIC_MOVSXD:
        write(op, read(ins.operands[1]));
        return true;
    case ZYDIS_MNEMONIC_LEA: // 32 bit addressing
        write(op, address(ins.operands[1]) & 0xffffffff);
        return true;
    case ZYDIS_MNEMONIC_LAHF: {
        const u8 f = (c.nzcv & NZCV_N ? 0x80 : 0) | (c.nzcv & NZCV_Z ? 0x40 : 0) | 2 |
                     (std::popcount(static_cast<u8>(c.pf)) & 1 ? 0 : 4) | (c.nzcv & NZCV_C ? 0 : 1);
        std::memcpy(reinterpret_cast<u8*>(&c.gpr[0]) + 1, &f, 1);
        return true;
    }
    case ZYDIS_MNEMONIC_SAHF: {
        const u8 f = c.gpr[0] >> 8;
        set(NZCV_N, f & 0x80);
        set(NZCV_Z, f & 0x40);
        set(NZCV_C, !(f & 1));
        c.pf = f & 4 ? 0 : 1;
        return true;
    }
    case ZYDIS_MNEMONIC_XGETBV:
        c.gpr[0] = 7;
        c.gpr[2] = 0;
        return true;
    default:
        return false;
    }
}

} // namespace

Cpu& Current() {
    if (!t_state.ready) [[unlikely]] {
        t_state.ready = true;
        const auto scale = GetGuestTscScale();
        t_state.cpu.tsc_int = scale.integer_part;
        t_state.cpu.tsc_frac = scale.frac_multiplier;
        t_state.cpu.mxcsr = 0x9fc0;
        t_state.cpu.pf = 1;
    }
    return t_state.cpu;
}

u64 RegisterBridge(Bridge fn, u64 arg, const char* name) {
    std::scoped_lock lock{bridge_mutex};
    ASSERT_MSG(bridge_count < MaxBridges, "Too many host functions");
    bridges[bridge_count] = {fn, arg, name};
    return BridgeBase + 16 * bridge_count++;
}

void AddHook(u64 addr, Hook fn, u64 data, int null_guard) {
    auto& t = Instance();
    std::scoped_lock lock{t.mutex};
    t.jit.hooks[addr] = {fn, data, null_guard};
}

const char* PatchCode(u64 addr, const void* bytes, size_t n) {
    return Instance().Patch(addr, static_cast<const u8*>(bytes), n);
}

size_t TranslateAhead(const char* path, bool ahead) {
    auto& t = Instance();
    std::vector<Translator::Seen> list;
    if (std::FILE* f = std::fopen(path, "rb")) {
        Translator::Seen s;
        while (std::fread(&s, sizeof s, 1, f) == 1) {
            list.push_back(s);
        }
        std::fclose(f);
    }
    size_t n = 0;
    for (const auto& s : list) {
        if (!ahead || s.at >= BridgeBase - WindowBase - 16 || t.table[s.at]) {
            continue;
        }
        while (t.guests.load(std::memory_order_relaxed)) { // the lock is not fair: let them have it
            usleep(20);
        }
        std::scoped_lock lock{t.mutex};
        if (t.table[s.at] || reinterpret_cast<u64>(t.jit.p) - CodeBase > CodeSize / 2) {
            continue;
        }
        // An unmapped address reads as an error here, not as a fault.
        u32 now = 0;
        mach_vm_size_t got = 0;
        if (mach_vm_read_overwrite(mach_task_self(), WindowBase + s.at, 4,
                                   reinterpret_cast<mach_vm_address_t>(&now), &got) != KERN_SUCCESS ||
            now != s.bytes) {
            continue;
        }
        n += t.TranslateLocked(WindowBase + s.at) != nullptr;
    }
    // What the guest needed meanwhile, less what the list has already.
    std::unordered_map<u64, bool> known;
    for (const auto& s : list) {
        known[static_cast<u64>(s.at) << 32 | s.bytes] = true;
    }
    std::scoped_lock lock{t.mutex};
    if (list.size() < 1000000) { // else something writes over the guest's code again and again
        t.seen_file = std::fopen(path, "ab");
    }
    for (const auto& s : t.seen) {
        if (t.seen_file && !known.count(static_cast<u64>(s.at) << 32 | s.bytes)) {
            std::fwrite(&s, sizeof s, 1, t.seen_file);
        }
    }
    t.seen.clear();
    t.ahead_done = true;
    return n;
}

void SaveTranslated() {
    auto& t = Instance();
    std::unique_lock lock{t.mutex, std::try_to_lock}; // at the end of a run, maybe from a crash
    if (lock) {
        for (std::FILE* f : {t.seen_file, t.map_file}) {
            if (f) {
                std::fflush(f);
            }
        }
    }
}

void TranslationCounts(u64& needed, u64& ns) {
    auto& t = Instance();
    std::scoped_lock lock{t.mutex};
    needed = t.needed;
    ns = t.needed_ns;
}

void Run(Cpu& cpu, u64 rip) {
    auto& t = Instance();
    const void* code = nullptr;
    for (;;) {
        if (!code) {
            if (rip >= BridgeBase && rip < WindowBase + WindowSize) {
                if (rip == ReturnSentinel) {
                    return;
                }
                const auto& b = bridges[(rip - BridgeBase) / 16];
                ASSERT_MSG(b.fn, "Guest called an unknown host function {:#x}", rip);
                const u64 caller = *reinterpret_cast<u64*>(cpu.gpr[4]);
                const VAddr previous = g_guest_caller_address;
                g_guest_caller_address = caller;
                b.fn(cpu, b.arg);
                g_guest_caller_address = previous;
                cpu.gpr[4] += 8;
                rip = caller;
                continue;
            }
            if (rip - WindowBase >= BridgeBase - WindowBase) {
                LogState(cpu, rip);
                LOG_CRITICAL(Core, "Top of stack: {:#x}", *reinterpret_cast<u64*>(cpu.gpr[4]));
                UNREACHABLE_MSG("Guest jumped outside its code, to {:#x}", rip);
            }
            code = reinterpret_cast<const void*>(
                __atomic_load_n(&t.table[rip - WindowBase], __ATOMIC_ACQUIRE));
            if (!code && !(code = t.Translate(rip))) {
                LogState(cpu, rip);
                UNREACHABLE_MSG("Stopped at guest code that cannot be translated");
            }
        }
        d1EnterGuest(&cpu, code, WindowBase, t.table);
        code = nullptr;
        rip = cpu.rip;
        if (rip & FlagMask) [[unlikely]] {
            if (rip & EXIT_HOOK) {
                const auto& point = *reinterpret_cast<const HookPoint*>(rip & ~FlagMask);
                cpu.rip = point.va;
                if (point.site.fn(cpu, point.site.data)) {
                    rip = cpu.rip;
                } else {
                    code = point.resume;
                }
                continue;
            }
            const u64 va = rip & ~FlagMask;
            if (rip & EXIT_TRAP) {
                LogState(cpu, va);
                UNREACHABLE_MSG("The guest stopped itself at eboot+{:#x} ({})", va - WindowBase,
                                Disassemble(va));
            }
            if (Interpret(cpu, va)) {
                // (translated code is never freed: a resume point stays good)
                thread_local std::array<std::pair<u64, const void*>, 64> resumes{};
                auto& [at, resume] = resumes[(va ^ va >> 6) % resumes.size()];
                if (at != va) {
                    std::scoped_lock lock{t.mutex};
                    resume = t.unknown[va].second;
                    at = va;
                }
                code = resume;
                continue;
            }
            LogState(cpu, va);
            std::scoped_lock lock{t.mutex};
            UNREACHABLE_MSG("Instruction not translated yet at eboot+{:#x}: {} [{}]",
                            va - WindowBase, Disassemble(va), t.unknown[va].first);
        }
    }
}

void* RunThread(void* arg, void* func, void* stack) {
    const u64 entry = reinterpret_cast<u64>(func);
    if (!IsGuestCode(entry)) {
        return reinterpret_cast<void* (*)(void*)>(func)(arg);
    }
    Cpu& cpu = Current();
    cpu.gpr[4] = reinterpret_cast<u64>(stack) & ~15ULL;
    Push(cpu, 0); // ends the guest's own walks of the frame chain
    Push(cpu, 0);
    cpu.gpr[5] = cpu.gpr[4];
    cpu.gpr[4] -= 32;
    cpu.gpr[7] = reinterpret_cast<u64>(arg);
    Push(cpu, ReturnSentinel);
    Run(cpu, entry);
    return reinterpret_cast<void*>(cpu.gpr[0]);
}

void RunMain(u64 entry, u64 params, u64 exit_func) {
    Cpu& cpu = Current();
    if (!cpu.gpr[4]) {
        cpu.gpr[4] = reinterpret_cast<u64>(AllocateStack(8 << 20));
    }
    cpu.gpr[4] = (cpu.gpr[4] & ~15ULL) - 8;
    cpu.gpr[5] = 0;
    Push(cpu, reinterpret_cast<u64*>(params)[1]);
    Push(cpu, reinterpret_cast<u64*>(params)[0]);
    cpu.gpr[7] = params;
    cpu.gpr[6] = exit_func;
    Run(cpu, entry);
    UNREACHABLE_MSG("The game's entry point returned");
}

u64 CallWithArgs(u64 func, std::span<const u64> ints, std::span<const double> floats,
                 double* float_result) {
    Cpu& cpu = Current();
    if (!cpu.gpr[4]) {
        cpu.gpr[4] = reinterpret_cast<u64>(AllocateStack(1 << 20));
    }
    const Cpu saved = cpu;
    const VAddr previous = g_guest_caller_address;
    static constexpr int Order[6] = {7, 6, 2, 1, 8, 9};
    ASSERT(floats.size() <= 8);
    for (size_t i = 0; i < ints.size() && i < 6; i++) {
        cpu.gpr[Order[i]] = ints[i];
    }
    for (size_t i = 0; i < floats.size(); i++) {
        std::memset(cpu.xmm[i], 0, 16);
        std::memcpy(cpu.xmm[i], &floats[i], 8);
    }
    cpu.gpr[0] = floats.size();
    const size_t on_stack = ints.size() > 6 ? ints.size() - 6 : 0;
    cpu.gpr[4] = ((cpu.gpr[4] - 128) & ~15ULL) - 16 * ((on_stack + 1) / 2);
    for (size_t i = 0; i < on_stack; i++) {
        reinterpret_cast<u64*>(cpu.gpr[4])[i] = ints[6 + i];
    }
    Push(cpu, ReturnSentinel);
    Run(cpu, func);
    const u64 result = cpu.gpr[0];
    std::memcpy(float_result, cpu.xmm[0], 8);
    const u64 fs = cpu.fs;
    cpu = saved;
    cpu.fs = fs;
    g_guest_caller_address = previous;
    return result;
}

u32 InstructionLength(u64 addr) {
    Decoded ins;
    ASSERT(DecodeAt(addr, ins));
    return ins.info.length;
}

u64 GuestAddress(u64 pc) {
    if (pc - CodeBase >= CodeSize) {
        return 0;
    }
    auto& t = Instance();
    for (int i = 0; !t.mutex.try_lock(); i++) { // may be held by this very thread
        if (i == 100) {
            return 0;
        }
        usleep(1000);
    }
    const u32 off = static_cast<u32>(pc - CodeBase);
    auto it = std::upper_bound(t.places.begin(), t.places.end(), off,
                               [](u32 o, const Place& p) { return o < p.host; });
    const u64 r = it == t.places.begin() ? 0 : WindowBase + std::prev(it)->guest;
    t.mutex.unlock();
    return r;
}

void ZeroLoad(u64 pc) {
    const u32 ins = *reinterpret_cast<u32*>(pc);
    *reinterpret_cast<u32*>(pc + Instance().write_offset) = 0xD2800000 | (ins & 31);
    sys_icache_invalidate(reinterpret_cast<void*>(pc), 4);
}

bool HandleFault(int sig, void* raw) {
    auto* mc = static_cast<ucontext_t*>(raw)->uc_mcontext;
    const u64 pc = mc->__ss.__pc;
    if (pc - CodeBase >= CodeSize) {
        return false;
    }
    if (Instance().fault_trace) {
        fprintf(stderr, "fault %d pc %llx esr %x far %llx ins %08x\n", sig, pc, mc->__es.__esr,
                mc->__es.__far, *reinterpret_cast<u32*>(pc));
    }
    // Ordered accesses may not cross 16 bytes. The rare site that does falls back to a plain one.
    if (sig == SIGBUS && (mc->__es.__esr & 0x3f) == 0x21) {
        const u32 ins = *reinterpret_cast<u32*>(pc);
        if ((ins & 0x3F200C00) == 0x19000000) {
            auto* w = reinterpret_cast<u32*>(pc + Instance().write_offset);
            *w = (ins & 0xC0FFFFFF) | 0x38000000;
            sys_icache_invalidate(reinterpret_cast<void*>(pc), 4);
            return true;
        }
        if ((ins & 0x3F200C00) == 0x38000000) {
            return true; // another thread changed it since the fault
        }
    }
    return false;
}

void LogFault(void* raw) {
    auto* mc = static_cast<ucontext_t*>(raw)->uc_mcontext;
    const u64 va = GuestAddress(mc->__ss.__pc);
    LOG_CRITICAL(Core, "Fault: host pc {:#x} lr {:#x} esr {:#x} far {:#x} instruction {:#x}",
                 mc->__ss.__pc, mc->__ss.__lr, mc->__es.__esr, mc->__es.__far,
                 mc->__ss.__pc - CodeBase < CodeSize ? *reinterpret_cast<u32*>(mc->__ss.__pc) : 0);
    if (!va) {
        return;
    }
    Cpu c{};
    std::memcpy(c.gpr, mc->__ss.__x, sizeof(c.gpr));
    LogState(c, va);
    LOG_CRITICAL(Core, "Fault address {:#x}, guest instruction: {}", mc->__es.__far,
                 Disassemble(va));
}

} // namespace Core::Arm64

void Common::LoadGuestVaCtx(VaCtx& ctx) {
    const auto& cpu = Core::Arm64::Current();
    static constexpr int Order[6] = {7, 6, 2, 1, 8, 9};
    for (int i = 0; i < 6; i++) {
        ctx.reg_save_area.gp[i] = cpu.gpr[Order[i]];
    }
    std::memcpy(ctx.reg_save_area.fp, cpu.xmm, sizeof(ctx.reg_save_area.fp));
    ctx.va_list.reg_save_area = &ctx.reg_save_area;
    ctx.va_list.gp_offset = offsetof(VaRegSave, gp);
    ctx.va_list.fp_offset = offsetof(VaRegSave, fp);
    ctx.va_list.overflow_arg_area = reinterpret_cast<void*>(cpu.gpr[4] + 8);
}
