// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

// Prototype x86-64 -> ARM64 region translator (Apple Silicon).
// Guest rax..r15 live in x0..x15, xmm0..15 in v0..v15, flags in NZCV with C = !CF.
#pragma once
#include <algorithm>
#include <deque>
#include <functional>
#include <map>
#include <string>
#include <unordered_set>
#include <Zydis/Zydis.h>
#include "core/arm64/guest_cpu.h"
#include "emit.h"
namespace Core::Arm64 {
constexpr int OFF_YH = 384, OFF_RIP = 640, OFF_FS = 656, OFF_MXCSR = 680, OFF_TSC = 688;
constexpr int WINDOW_BITS = 28; // size of the guest code window
constexpr u64 EXIT_UNSUPPORTED = 1ull << 60, EXIT_TRAP = 1ull << 61, EXIT_HOOK = 1ull << 62;
constexpr int CPU = 28, TAB = 25, PFR = 26; // state, dispatch table, parity source
constexpr u32 fCF = 1, fPF = 4, fAF = 16, fZF = 64, fSF = 128, fOF = 2048,
              fALL = fCF | fPF | fZF | fSF | fOF;
struct Ins {
    ZydisDecodedInstruction i;
    ZydisDecodedOperand o[ZYDIS_MAX_OPERAND_COUNT];
    u64 va;
    u32 live{}, liveIn{};
    u32* host{};
    bool entry{}, target{};
};
struct HookSite {
    Hook fn;
    u64 data;
    int null_guard; // the hook only runs when this register is null, -1: always
};
/// One translated copy of a hooked instruction; the code gives its address to Run.
struct HookPoint {
    HookSite site;
    u64 va;
    const void* resume; // host code after the hook
};
struct Jit : Emit {
    u64 image, imageSize;
    u64* table;
    u8* codeBase;
    u32* exitStub;
    bool tso = false;
    bool allowCalls = true;
    bool soft = false; // emulator: stop at an unknown instruction only when it runs
    std::map<u64, HookSite> hooks;
    // Guest bytes that were written over after the start (PatchCode), and where whole pages of such code begin. It may use the
    // flags in ways a compiler does not: across a call, a return or a jump to other code.
    std::unordered_set<u64> rewritten;
    u64 rewrittenFrom = ~0ull;
    std::deque<HookPoint> hookPoints; // never freed, like the code
    bool link = false;                // exits branch straight to code that is already translated
    bool linkLater = false;           // the others start with a NOP that can become that branch
    struct Exit {
        u32* at;
        u64 target;
    };
    std::vector<Exit> exits; // of the last translation, those that still go through the table
    struct Unknown {
        u64 va;
        std::string why;
        u32* resume;
    };
    std::vector<Unknown> unknown;
    ZydisDecoder dec;
    std::string why;
    bool failed = false, precise = false, approx = false, down = false;
    std::vector<Ins> list;
    std::map<u64, int> at;
    struct Fix {
        u32* at;
        u64 target;
    };
    std::vector<Fix> fixes;
    struct Lit {
        u32* at;
        u8 b[16];
        int d;
    };
    std::vector<Lit> lits;
    Ins* cur{};
    Jit() {
        ZydisDecoderInit(&dec, ZYDIS_MACHINE_MODE_LONG_64, ZYDIS_STACK_WIDTH_64);
    }
    void fail(const std::string& s) {
        if (!failed) {
            failed = true;
            why = s;
        }
    }
    std::string mn() {
        return ZydisMnemonicGetString(cur->i.mnemonic);
    }
    // ---------------------------------------------------------------- operands
    static int gid(ZydisRegister r) {
        return ZydisRegisterGetId(ZydisRegisterGetLargestEnclosing(ZYDIS_MACHINE_MODE_LONG_64, r));
    }
    static bool isHi(ZydisRegister r) {
        return r >= ZYDIS_REGISTER_AH && r <= ZYDIS_REGISTER_BH;
    }
    static bool isR(const ZydisDecodedOperand& o) {
        return o.type == ZYDIS_OPERAND_TYPE_REGISTER;
    }
    static bool isM(const ZydisDecodedOperand& o) {
        return o.type == ZYDIS_OPERAND_TYPE_MEMORY;
    }
    static bool isI(const ZydisDecodedOperand& o) {
        return o.type == ZYDIS_OPERAND_TYPE_IMMEDIATE;
    }
    static int lg(int bits) {
        return bits == 8 ? 0 : bits == 16 ? 1 : bits == 32 ? 2 : bits == 64 ? 3 : 4;
    }
    struct A {
        int b;
        int x;
        bool s;
        s64 d;
        bool stack;
    };
    A addr(const ZydisDecodedOperand& o, int l2, bool noIndex = false) {
        auto& m = o.mem;
        s64 d = m.disp.value;
        if (cur->i.address_width != 64) {
            fail("adresse 32 bits");
            return {};
        }
        if (m.base == ZYDIS_REGISTER_RIP) {
            u64 t = cur->va + cur->i.length + d;
            s64 pg = (s64)(t >> 12) - (s64)((u64)p >> 12);
            w(0x90000000 | (u32)(pg & 3) << 29 | (u32)((pg >> 2) & 0x7ffff) << 5 | 16);
            return {16, -1, false, (s64)(t & 0xfff), false};
        }
        int base = m.base ? gid(m.base) : -1, idx = m.index ? gid(m.index) : -1;
        if (m.segment == ZYDIS_REGISTER_FS) {
            w(0xF9400000 | (OFF_FS / 8) << 10 | CPU << 5 | 17);
            if (base >= 0)
                add(1, 17, 17, base);
            if (idx >= 0)
                add(1, 17, 17, idx, std::countr_zero((unsigned)m.scale));
            return {17, -1, false, d, false};
        }
        if (m.segment == ZYDIS_REGISTER_GS) {
            fail("gs");
            return {};
        }
        if (idx < 0 && base < 0) {
            movi(16, d);
            return {16, -1, false, 0, false};
        }
        bool st = base == 4 || base == 5;
        if (idx < 0)
            return {base, -1, false, d, st};
        int sc = std::countr_zero((unsigned)m.scale);
        if (base < 0) {
            lsl(1, 16, idx, sc);
            return {16, -1, false, d, false};
        }
        if (d == 0 && !noIndex && (sc == 0 || sc == l2))
            return {base, idx, sc != 0, 0, st};
        add(1, 16, base, idx, sc);
        return {16, -1, false, d, st};
    }
    // op: 0 store, 1 load zx, 2 load sx64, 3 load sx32 ; v: vector register
    void ldst(A a, int l2, int op, int rt, bool v = false) {
        u32 sz = l2 == 4 ? 0 : (u32)l2 << 30, opc = v ? (l2 == 4 ? 2 + op : op) : op,
            V = v ? 1u << 26 : 0;
        if (tso && !a.stack && !v) {
            if (a.x >= 0) {
                add(1, 16, a.b, a.x, a.s ? l2 : 0);
                a = {16, -1, false, 0, false};
            }
            if (a.d < -256 || a.d > 255) {
                addi(1, 17, a.b, a.d, a.b == 17 ? 23 : 17);
                a.b = 17;
                a.d = 0;
            }
            w(0x19000000 | sz | opc << 22 | (u32)(a.d & 0x1ff) << 12 | a.b << 5 | rt);
            return;
        }
        if (a.x >= 0) {
            w(0x38206800 | sz | V | opc << 22 | a.x << 16 | (u32)a.s << 12 | a.b << 5 | rt);
            return;
        }
        s64 n = 1ll << l2;
        if (a.d >= 0 && a.d % n == 0 && a.d / n < 4096) {
            w(0x39000000 | sz | V | opc << 22 | (u32)(a.d / n) << 10 | a.b << 5 | rt);
            return;
        }
        if (a.d >= -256 && a.d < 256) {
            w(0x38000000 | sz | V | opc << 22 | (u32)(a.d & 0x1ff) << 12 | a.b << 5 | rt);
            return;
        }
        addi(1, 17, a.b, a.d, a.b == 17 ? 23 : 17);
        w(0x39000000 | sz | V | opc << 22 | 17 << 5 | rt);
    }
    void ea(int d, const ZydisDecodedOperand& o, int sf = 1) {
        A a = addr(o, 9, false);
        if (failed)
            return;
        if (a.x >= 0)
            add(sf, d, a.b, a.x);
        else if (a.d == 0)
            mov(sf, d, a.b);
        else
            addi(sf, d, a.b, a.d, 17 == a.b ? 23 : 17);
    }
    int rd(const ZydisDecodedOperand& o, int t, int size = 0) { // zero-extended for 8/16 bits
        int sz = size ? size : o.size;
        if (isI(o)) {
            movi(t, sz == 64 ? o.imm.value.u : o.imm.value.u & ((1ull << sz) - 1));
            return t;
        }
        if (isM(o)) {
            ldst(addr(o, lg(sz)), lg(sz), 1, t);
            return t;
        }
        int r = gid(o.reg.value);
        if (sz >= 32)
            return r;
        ubfx(0, t, r, isHi(o.reg.value) ? 8 : 0, sz);
        return t;
    }
    void wr(const ZydisDecodedOperand& o, int v, bool zx = false) {
        int sz = o.size;
        if (isM(o)) {
            ldst(addr(o, lg(sz)), lg(sz), 0, v);
            return;
        }
        int r = gid(o.reg.value);
        if (sz == 64)
            mov(1, r, v);
        else if (sz == 32) {
            if (!(zx && v == r))
                mov(0, r, v);
        } else
            bfi(r, v, isHi(o.reg.value) ? 8 : 0, sz);
    }
    int dreg(const ZydisDecodedOperand& o, int t) {
        return isR(o) && o.size >= 32 ? gid(o.reg.value) : t;
    }
    u32 need(u32 f) {
        return cur->live & f;
    }
    void setCF(int r, int bit) {
        mvn(1, 24, r);
        rmif(24, bit - 1, 2);
    } // CF = r[bit]
    void setOF(int r, int bit) {
        rmif(r, bit, 1);
    } // OF = r[bit]
    void nzOf(int r, int sz) { // SF,ZF from r ; CF=OF=0
        if (sz >= 32)
            ands(sz == 64, ZR, r, r);
        else if (!need(fSF)) {
            ubfx(0, 24, r, 0, sz);
            ands(0, ZR, 24, 24);
        } else {
            lsl(0, 24, r, 32 - sz);
            ands(0, ZR, 24, 24);
        }
    }
    void logicFlags(int r, int sz) {
        if (need(fZF | fSF | fOF | fCF)) {
            nzOf(r, sz);
            if (need(fCF))
                cfinv();
        }
        if (need(fPF))
            mov(1, PFR, r);
    }
    int cc(ZydisMnemonic m,
           int which) { // 0 jcc 1 setcc 2 cmov ; returns cond, 16 = P, 17 = NP, -1 none
#define T(X, C)                                                                                    \
    case ZYDIS_MNEMONIC_J##X:                                                                      \
        return which == 0 ? C : -1;                                                                \
    case ZYDIS_MNEMONIC_SET##X:                                                                    \
        return which == 1 ? C : -1;                                                                \
    case ZYDIS_MNEMONIC_CMOV##X:                                                                   \
        return which == 2 ? C : -1;
        switch (m) {
            T(O, VS)
            T(NO, VC)
            T(B, CC)
            T(NB, CS)
            T(Z, EQ)
            T(NZ, NE)
            T(BE, LS)
            T(NBE, HI)
            T(S, MI)
            T(NS, PL)
            T(P, 16) T(NP, 17) T(L, LT) T(NL, GE) T(LE, LE) T(NLE, GT) default : return -1;
        }
#undef T
    }
    void parity(int d) {
        eor(0, d, PFR, PFR, 4, 1);
        eor(0, d, d, d, 2, 1);
        eor(0, d, d, d, 1, 1);
    } // bit0 = !PF
    void toStub() {
        w(0x14000000 | (u32)(exitStub - p) & 0x3ffffff);
    }
    bool patchJump(u32* run, u32* to) {
        s64 o = to - run;
        u32* at = wr_(run);
        if ((*at & 0x7C000000) == 0x14000000) {
            *at |= (u32)(o & 0x3ffffff);
            return true;
        }
        if (o < -262144 || o >= 262144)
            return false;
        *at |= (u32)(o & 0x7ffff) << 5;
        return true;
    }
    void branchTo(u64 t, u32 op) {
        fixes.push_back({p, t});
        w(op);
    }
    void exitTo(int r) { // r = guest address: table lookup, C++ fallback. NZCV not needed.
        mov(1, 16, r);
        sub(1, 17, 16, 27);
        lsr(1, 24, 17, WINDOW_BITS);
        w(0xB5000000 | 4 << 5 | 24);
        w(0xF8607800 | 17 << 16 | TAB << 5 | 17);
        w(0xB4000000 | 2 << 5 | 17);
        w(0xD61F0000 | 17 << 5);
        w(0x14000000 | (u32)(exitStub - p) & 0x3ffffff);
    }
    void guestAddr(int d, u64 t) {
        s64 pg = (s64)(t >> 12) - (s64)((u64)p >> 12);
        w(0x90000000 | (u32)(pg & 3) << 29 | (u32)((pg >> 2) & 0x7ffff) << 5 | d);
        if (t & 0xfff)
            w(0x91000000 | (u32)(t & 0xfff) << 10 | d << 5 | d);
    }
    static bool inReach(const u32* from, const u32* to) { // of a direct branch
        return to - from >= -0x2000000 && to - from < 0x2000000;
    }
    static u32 branch(const u32* from, const u32* to) {
        return 0x14000000 | (u32)(to - from) & 0x3ffffff;
    }
    void exitDirect(u64 t) {
        if (t < image || t >= image + imageSize) {
            movi(16, t);
            w(0x14000000 | (u32)(exitStub - p) & 0x3ffffff);
            return;
        }
        if (link) {
            auto* to = (const u32*)__atomic_load_n(&table[t - image], __ATOMIC_ACQUIRE);
            if (to && inReach(p, to)) {
                w(branch(p, to));
                return;
            }
            exits.push_back({p, t});
            if (linkLater)
                w(0xD503201F);
        }
        u64 slot = (u64)&table[t - image];
        s64 pg = (s64)(slot >> 12) - (s64)((u64)p >> 12);
        w(0x90000000 | (u32)(pg & 3) << 29 | (u32)((pg >> 2) & 0x7ffff) << 5 | 17);
        w(0xF9400000 | (u32)((slot & 0xfff) / 8) << 10 | 17 << 5 | 17);
        w(0xB4000000 | 2 << 5 | 17);
        w(0xD61F0000 | 17 << 5);
        guestAddr(16, t);
        w(0x14000000 | (u32)(exitStub - p) & 0x3ffffff);
    }
#include "jit_int.inc"
#include "jit_vec.inc"
    // ---------------------------------------------------------------- region
    static bool isJcc(ZydisMnemonic m, Jit* j) {
        return j->cc(m, 0) >= 0;
    }
    // Old SSE forms become their VEX twin: the destination is also the first source. (They keep the
    // upper half of the ymm register, which only matters next to 256 bit code.)
    static void legacySse(Ins& n) {
        if (n.i.encoding != ZYDIS_INSTRUCTION_ENCODING_LEGACY || !n.i.operand_count_visible)
            return;
        bool x = false;
        for (int k = 0; k < n.i.operand_count_visible; k++)
            x |= isR(n.o[k]) && ZydisRegisterGetClass(n.o[k].reg.value) == ZYDIS_REGCLASS_XMM;
        // (these four can read memory and write a general register: no xmm to see)
        const auto m = n.i.mnemonic;
        x |= m == ZYDIS_MNEMONIC_CVTTSS2SI || m == ZYDIS_MNEMONIC_CVTTSD2SI ||
             m == ZYDIS_MNEMONIC_CVTSS2SI || m == ZYDIS_MNEMONIC_CVTSD2SI;
        if (!x)
            return;
        static const auto names = [] {
            std::map<std::string, ZydisMnemonic> t;
            for (int k = 0; k <= ZYDIS_MNEMONIC_MAX_VALUE; k++)
                if (auto* s = ZydisMnemonicGetString((ZydisMnemonic)k))
                    t[s] = (ZydisMnemonic)k;
            return t;
        }();
        std::string s = ZydisMnemonicGetString(n.i.mnemonic);
        auto it = names.find("v" + s);
        if (it == names.end())
            return;
        static const char* two[] = {
            "movaps",    "movapd",    "movups",    "movupd",   "movdqa",   "movdqu",   "movd",
            "movq",      "movnt",     "lddqu",     "sqrtps",   "sqrtpd",   "rsqrtps",  "rcpps",
            "cvtdq2",    "cvtps2",    "cvttps2",   "cvtpd2",   "cvttpd2",  "cvtss2si", "cvtsd2si",
            "cvttss2si", "cvttsd2si", "ucomis",    "comis",    "ptest",    "pshufd",   "pshuflw",
            "pshufhw",   "roundps",   "roundpd",   "pabs",     "pmovzx",   "pmovsx",   "movmsk",
            "pmovmsk",   "pextr",     "extractps", "movshdup", "movsldup", "movddup",  "phminposuw",
            "maskmovdqu"};
        bool same = false;
        for (auto* t : two)
            same |= s.rfind(t, 0) == 0;
        if (s == "movss" || s == "movsd")
            same = isM(n.o[0]) || isM(n.o[1]);
        if ((s.rfind("movlp", 0) == 0 || s.rfind("movhp", 0) == 0) && isM(n.o[0]))
            same = true;
        if (!same) {
            for (int k = n.i.operand_count_visible; k > 1; k--)
                n.o[k] = n.o[k - 1];
            n.o[1] = n.o[0];
            n.i.operand_count_visible++;
        }
        n.i.mnemonic = it->second;
    }
    bool discover(u64 entry, size_t maxIns) {
        list.clear();
        at.clear();
        std::vector<u64> work{entry};
        std::map<u64, bool> post;
        precise = approx = false;
        while (!work.empty()) {
            u64 va = work.back();
            work.pop_back();
            while (true) {
                if (at.count(va))
                    break;
                if (va < image || va >= image + imageSize || list.size() >= maxIns) {
                    if (soft && va != entry) {
                        break;
                    }
                    fail(list.size() >= maxIns ? "trop long" : "hors du jeu");
                    return false;
                }
                Ins n;
                n.va = va;
                if (!ZYAN_SUCCESS(ZydisDecoderDecodeFull(&dec, (void*)va, 15, &n.i, n.o))) {
                    if (soft && va != entry)
                        break;
                    fail("illisible");
                    return false;
                }
                legacySse(n);
                auto m = n.i.mnemonic;
                n.entry = va == entry || post.count(va);
                for (int k = 0; k < n.i.operand_count_visible; k++)
                    if (isR(n.o[k]) &&
                        ZydisRegisterGetClass(n.o[k].reg.value) == ZYDIS_REGCLASS_YMM)
                        precise = true;
                at[va] = (int)list.size();
                list.push_back(n);
                u64 nx = va + n.i.length;
                if (m == ZYDIS_MNEMONIC_RET || m == ZYDIS_MNEMONIC_UD2 ||
                    m == ZYDIS_MNEMONIC_INT3 || m == ZYDIS_MNEMONIC_HLT)
                    break;
                if (m == ZYDIS_MNEMONIC_JMP) {
                    if (isI(n.o[0])) {
                        u64 t = nx + n.o[0].imm.value.s;
                        if (inRegion(t, entry))
                            work.push_back(t);
                    }
                    break;
                }
                if (m == ZYDIS_MNEMONIC_CALL)
                    post[nx] = true;
                if (isJcc(m, this))
                    work.push_back(nx + n.o[0].imm.value.s);
                va = nx;
            }
        }
        std::sort(list.begin(), list.end(), [](auto& a, auto& b) { return a.va < b.va; });
        at.clear();
        for (size_t k = 0; k < list.size(); k++)
            at[list[k].va] = (int)k;
        for (auto& e : post)
            if (auto it = at.find(e.first); it != at.end())
                list[it->second].entry = true;
        for (auto& n : list) {
            auto m = n.i.mnemonic;
            if (isJcc(m, this) || (m == ZYDIS_MNEMONIC_JMP && isI(n.o[0])))
                if (auto it = at.find(n.va + n.i.length + n.o[0].imm.value.s); it != at.end())
                    list[it->second].target = true;
        }
        return true;
    }
    // previous instruction, when it always runs right before the current one
    Ins* prev() {
        return cur > list.data() && !cur->target && !cur->entry &&
                       cur[-1].va + cur[-1].i.length == cur->va
                   ? cur - 1
                   : nullptr;
    }
    static bool inRegion(u64 t, u64 entry) {
        return t >= entry && t < entry + 0x4000;
    }
    bool byHand(u64 va) const {
        return va >= rewrittenFrom || (!rewritten.empty() && rewritten.contains(va));
    }
    void liveness() {
        for (bool ch = true; ch;) {
            ch = false;
            for (int k = (int)list.size() - 1; k >= 0; k--) {
                Ins& n = list[k];
                auto m = n.i.mnemonic;
                u64 nx = n.va + n.i.length;
                u32 out = 0;
                auto from = [&](u64 t) {
                    auto it = at.find(t);
                    if (it != at.end())
                        out |= list[it->second].liveIn;
                };
                if (m == ZYDIS_MNEMONIC_RET || m == ZYDIS_MNEMONIC_CALL)
                    out = byHand(n.va) ? fALL : 0;
                else if (m == ZYDIS_MNEMONIC_JMP) {
                    if (isI(n.o[0]))
                        from(nx + n.o[0].imm.value.s);
                    if (byHand(n.va) && !(isI(n.o[0]) && at.count(nx + n.o[0].imm.value.s)))
                        out = fALL;
                } else {
                    from(nx);
                    if (!at.count(nx))
                        out = fALL;
                    if (isJcc(m, this)) {
                        u64 t = nx + n.o[0].imm.value.s;
                        from(t);
                        if (!at.count(t))
                            out = fALL;
                    }
                }
                u32 use = 0, def = 0;
                if (auto* f = n.i.cpu_flags) {
                    use = f->tested;
                    def = f->modified | f->set_0 | f->set_1 | f->undefined;
                }
                bool shiftCl = (m == ZYDIS_MNEMONIC_SHL || m == ZYDIS_MNEMONIC_SHR ||
                                m == ZYDIS_MNEMONIC_SAR || m == ZYDIS_MNEMONIC_SHLD ||
                                m == ZYDIS_MNEMONIC_SHRD || m == ZYDIS_MNEMONIC_ROL ||
                                m == ZYDIS_MNEMONIC_ROR);
                if (shiftCl) {
                    auto& c = n.o[n.i.operand_count_visible - 1];
                    if (!isI(c) || (c.imm.value.u & (n.o[0].size == 64 ? 63 : 31)) == 0)
                        def = 0;
                }
                u32 in = ((out & ~def) | use) & fALL;
                if (out != n.live || in != n.liveIn) {
                    n.live = out;
                    n.liveIn = in;
                    ch = true;
                }
            }
        }
    }
    // returns host code for entry, or null (see why)
    u32* translate(u64 entry, size_t maxIns = 4000) {
        failed = down = false;
        fixes.clear();
        lits.clear();
        exits.clear();
        u32* start = p;
        if (!discover(entry, maxIns))
            return nullptr;
        liveness();
        for (size_t k = 0; k < list.size() && !failed; k++) {
            cur = &list[k];
            cur->host = p;
            if (!hooks.empty())
                if (auto h = hooks.find(cur->va); h != hooks.end()) {
                    HookPoint& point = hookPoints.emplace_back(h->second, cur->va, nullptr);
                    u32* guard = p;
                    if (h->second.null_guard >= 0)
                        w(0);
                    movi(16, (u64)&point | EXIT_HOOK);
                    toStub();
                    if (h->second.null_guard >= 0) // cbnz: the flags stay as they are
                        *wr_(guard) = 0xB5000000 | (u32)(p - guard) << 5 | h->second.null_guard;
                    point.resume = p;
                }
            u32* before = p;
            size_t nf = fixes.size(), nl = lits.size(), nx_ = exits.size();
            one();
            if (failed && soft) {
                failed = false;
                p = before;
                fixes.resize(nf);
                lits.resize(nl);
                exits.resize(nx_);
                movi(16, cur->va | EXIT_UNSUPPORTED);
                toStub();
                unknown.push_back({cur->va, why, p});
            }
            auto m = cur->i.mnemonic;
            u64 nx = cur->va + cur->i.length;
            bool stops = m == ZYDIS_MNEMONIC_RET || m == ZYDIS_MNEMONIC_JMP ||
                         m == ZYDIS_MNEMONIC_UD2 || m == ZYDIS_MNEMONIC_INT3 ||
                         m == ZYDIS_MNEMONIC_HLT || m == ZYDIS_MNEMONIC_CALL;
            if (!stops && !(k + 1 < list.size() && list[k + 1].va == nx)) {
                if (at.count(nx) || !soft)
                    branchTo(nx, 0x14000000);
                else
                    exitDirect(nx);
            }
        }
        if (failed) {
            p = start;
            return nullptr;
        }
        if (soft) { // conditional jumps out of the region
            std::map<u64, u32*> out;
            for (size_t i = 0; i < fixes.size(); i++)
                if (u64 t = fixes[i].target; !at.count(t) && !out.count(t)) {
                    out[t] = p;
                    exitDirect(t);
                }
            for (auto& f : fixes)
                if (auto it = out.find(f.target); it != out.end())
                    if (!patchJump(f.at, it->second)) {
                        fail("saut trop loin");
                        p = start;
                        return nullptr;
                    }
            std::erase_if(fixes, [&](auto& f) { return out.count(f.target); });
        }
        while ((u64)p & 15)
            w(0xD503201F);
        for (auto& l : lits) {
            s64 o = p - l.at;
            *wr_(l.at) = 0x9C000000 | (u32)(o & 0x7ffff) << 5 | l.d;
            memcpy(wr_(p), l.b, 16);
            p += 4;
        }
        for (auto& f : fixes) {
            auto it = at.find(f.target);
            if (it == at.end()) {
                fail("cible");
                p = start;
                return nullptr;
            }
            if (!patchJump(f.at, list[it->second].host)) {
                fail("saut trop loin");
                p = start;
                return nullptr;
            }
        }
        return list[at[entry]].host;
    }
};
} // namespace Core::Arm64
