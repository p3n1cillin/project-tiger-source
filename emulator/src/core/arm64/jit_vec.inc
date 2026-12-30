// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

// vector instructions; included inside struct Jit
using F3 = std::function<void(int, int, int)>;
int vr(const ZydisDecodedOperand& o, int t, int bytes, int hi = 0) { // operand as vector register
    if (isR(o)) {
        int r = ZydisRegisterGetId(o.reg.value);
        if (hi) {
            w(0x3DC00000 | (OFF_YH / 16 + r) << 10 | CPU << 5 | t);
            return t;
        }
        return r;
    }
    A a = addr(o, hi ? 9 : lg(bytes * 8), hi);
    a.d += hi;
    ldst(a, lg(bytes * 8), 1, t, true);
    return t;
}
void setYh(int r, int v) {
    w(0x3D800000 | (OFF_YH / 16 + r) << 10 | CPU << 5 | v);
}
void fin(int d) {
    if (!precise)
        return;
    const int at = OFF_YH / 8 + d * 2;
    if (at < 64) { // stp reaches 504; from xmm8 on it would wrap to before the registers
        w(0xA9000000 | at << 15 | ZR << 10 | CPU << 5 | ZR);
    } else {
        w(0xF9000000 | at << 10 | CPU << 5 | ZR);
        w(0xF9000000 | (at + 1) << 10 | CPU << 5 | ZR);
    }
}
void lit(int d, const void* b) {
    Lit l;
    l.at = p;
    l.d = d;
    memcpy(l.b, b, 16);
    lits.push_back(l);
    w(0);
}
void lit4(int d, u32 a, u32 b, u32 c, u32 e) {
    u32 v[4] = {a, b, c, e};
    lit(d, v);
}
void shuf(int d, int a, int b, const int s[4]) { // lanes 0..3 from a, 4..7 from b
    auto src = [&](int x) { return x < 4 ? a : b; };
    auto is = [&](int p0, int p1, int p2, int p3) {
        return s[0] == p0 && s[1] == p1 && s[2] == p2 && s[3] == p3;
    };
    if (is(0, 1, 2, 3)) {
        vmov(d, a);
        return;
    }
    if (is(4, 5, 6, 7)) {
        vmov(d, b);
        return;
    }
    if (s[0] == s[1] && s[1] == s[2] && s[2] == s[3]) {
        dup(d, src(s[0]), s[0] & 3);
        return;
    }
    for (int x = 0; x < 2; x++)
        for (int y = 0; y < 2; y++) {
            int A0 = x * 4, B0 = y * 4, rn = x ? b : a, rm = y ? b : a;
            if (is(A0, B0, A0 + 1, B0 + 1)) {
                vvv(0x4E803800, d, rn, rm);
                return;
            }
            if (is(A0 + 2, B0 + 2, A0 + 3, B0 + 3)) {
                vvv(0x4E807800, d, rn, rm);
                return;
            }
            if (is(A0, A0 + 2, B0, B0 + 2)) {
                vvv(0x4E801800, d, rn, rm);
                return;
            }
            if (is(A0 + 1, A0 + 3, B0 + 1, B0 + 3)) {
                vvv(0x4E805800, d, rn, rm);
                return;
            }
            if (is(A0, B0, A0 + 2, B0 + 2)) {
                vvv(0x4E802800, d, rn, rm);
                return;
            }
            if (is(A0 + 1, B0 + 1, A0 + 3, B0 + 3)) {
                vvv(0x4E806800, d, rn, rm);
                return;
            }
            if (is(A0, A0 + 1, B0, B0 + 1)) {
                vvv(0x4EC03800, d, rn, rm);
                return;
            }
            if (is(A0 + 2, A0 + 3, B0 + 2, B0 + 3)) {
                vvv(0x4EC07800, d, rn, rm);
                return;
            }
            for (int e = 1; e < 4; e++) {
                auto L = [&](int k) {
                    int q = k + e;
                    return q < 4 ? A0 + q : B0 + q - 4;
                };
                if (is(L(0), L(1), L(2), L(3))) {
                    vvv(0x6E000000 | (e * 4) << 11, d, rn, rm);
                    return;
                }
            }
        }
    if (is(1, 0, 3, 2)) {
        vvv(0x4EA00800, d, a);
        return;
    }
    for (int base = 0; base < 2; base++) { // three lanes already in place
        int bad = -1, n = 0;
        for (int k = 0; k < 4; k++)
            if (s[k] != base * 4 + k) {
                bad = k;
                n++;
            }
        if (n == 1) {
            int rb = base ? b : a, ro = src(s[bad]);
            if (d == rb)
                ins(d, bad, ro, s[bad] & 3);
            else if (d != ro) {
                vmov(d, rb);
                ins(d, bad, ro, s[bad] & 3);
            } else {
                vmov(30, rb);
                ins(30, bad, ro, s[bad] & 3);
                vmov(d, 30);
            }
            return;
        }
    }
    u8 t[16];
    bool one2 = a == b;
    for (int k = 0; k < 4; k++)
        for (int j = 0; j < 4; j++)
            t[k * 4 + j] = (one2 ? s[k] & 3 : s[k]) * 4 + j;
    bool onlyA = true, onlyB = true;
    for (int k = 0; k < 4; k++) {
        if (s[k] < 4)
            onlyB = false;
        else
            onlyA = false;
    }
    if (onlyB && !one2)
        for (auto& v : t)
            v -= 16;
    lit(29, t);
    if (one2 || onlyA)
        vvv(0x4E000000, d, a, 29);
    else if (onlyB)
        vvv(0x4E000000, d, b, 29);
    else {
        vmov(30, a);
        vmov(31, b);
        vvv(0x4E002000, d, 30, 29);
    }
}
// full width op on 128 or 256 bits
void op3(const F3& f) {
    auto* o = cur->o;
    bool y = o[0].size == 256;
    int d = ZydisRegisterGetId(o[0].reg.value);
    if (!isR(o[0])) {
        fail(mn() + " memoire");
        return;
    }
    int bh = 0;
    if (y) {
        vr(o[1], 20, 16, 16);
        vr(o[2], 21, 16, 16);
        f(22, 20, 21);
        bh = 22;
    }
    int a = vr(o[1], 18, 16), b = vr(o[2], 19, 16);
    if (failed)
        return;
    f(d, a, b);
    if (y)
        setYh(d, bh);
    else
        fin(d);
}
void op2(const std::function<void(int, int)>& f) {
    auto* o = cur->o;
    bool y = o[0].size == 256;
    int d = ZydisRegisterGetId(o[0].reg.value);
    if (y) {
        vr(o[1], 21, 16, 16);
        f(22, 21);
    }
    int b = vr(o[1], 19, 16);
    if (failed)
        return;
    f(d, b);
    if (y)
        setYh(d, 22);
    else
        fin(d);
}
void bin(u32 op) {
    op3([=, this](int d, int a, int b) { vvv(op, d, a, b); });
}
void sbin(u32 op, bool dbl) { // scalar: upper lanes come from the first source (FPCR.NEP)
    auto* o = cur->o;
    int d = ZydisRegisterGetId(o[0].reg.value), a = vr(o[1], 18, 16), b = vr(o[2], 19, dbl ? 8 : 4);
    if (failed)
        return;
    vvv(op | (dbl ? 0x00400000 : 0), d, a, b);
    fin(d);
}
void low(int d, int a, int s, bool dbl) { // d = a with its low element replaced by s
    if (d == a) {
        if (dbl)
            insd(d, 0, s, 0);
        else
            ins(d, 0, s, 0);
    } else if (d != s) {
        vmov(d, a);
        if (dbl)
            insd(d, 0, s, 0);
        else
            ins(d, 0, s, 0);
    } else {
        vmov(30, a);
        if (dbl)
            insd(30, 0, s, 0);
        else
            ins(30, 0, s, 0);
        vmov(d, 30);
    }
    fin(d);
}
void vcmp(bool dbl, bool scalar) {
    auto* o = cur->o;
    int pr = o[3].imm.value.u & 31;
    u32 D = dbl ? 0x00400000 : 0;
    auto f = [=, this](int d, int a, int b) {
        const u32 EQ_ = 0x4E20E400 | D, GE_ = 0x6E20E400 | D, GT_ = 0x6EA0E400 | D;
        auto inv = [&](int x) { vvv(0x6E205800, x, x); };
        switch (pr & 15) {
        case 0:
            vvv(EQ_, d, a, b);
            break;
        case 1:
            vvv(GT_, d, b, a);
            break;
        case 2:
            vvv(GE_, d, b, a);
            break;
        case 4:
            vvv(EQ_, d, a, b);
            inv(d);
            break;
        case 5:
            vvv(GT_, d, b, a);
            inv(d);
            break;
        case 6:
            vvv(GE_, d, b, a);
            inv(d);
            break;
        case 3:
        case 7:
            vvv(EQ_, 23, a, a);
            vvv(EQ_, 24, b, b);
            vvv(0x4E201C00, d, 23, 24);
            if ((pr & 15) == 3)
                inv(d);
            break;
        case 9:
            vvv(GE_, d, a, b);
            inv(d);
            break;
        case 10:
            vvv(GT_, d, a, b);
            inv(d);
            break;
        case 13:
            vvv(GE_, d, a, b);
            break;
        case 14:
            vvv(GT_, d, a, b);
            break;
        case 11:
            vzero(d);
            break;
        case 15:
            vvv(0x6EA08C00, d, d, d);
            break;
        default:
            fail("vcmp rare");
        }
    };
    if (!scalar) {
        op3(f);
        return;
    }
    int d = ZydisRegisterGetId(o[0].reg.value), a = vr(o[1], 18, 16), b = vr(o[2], 19, dbl ? 8 : 4);
    if (failed)
        return;
    f(25, a, b);
    low(d, a, 25, dbl);
}
void shImm(int kind, int es) { // 0 left 1 logical right 2 arithmetic right
    auto* o = cur->o;
    if (o[0].size == 256) {
        fail("ymm entier");
        return;
    }
    if (!isI(o[2])) { // count in the low half of a register, saturating
        int d = ZydisRegisterGetId(o[0].reg.value), a = vr(o[1], 18, 16), c = vr(o[2], 19, 16);
        if (failed)
            return;
        u32 z = (u32)lg(es) << 22;
        vvv(0x4E000400 | (u32)(es / 8) << 16, 25, c);
        u32 L = es == 16 ? 0x100010 : es;
        if (es != 64) {
            lit4(29, L, L, L, L);
            vvv(0x6E206C00 | z, 25, 25, 29);
        }
        if (kind)
            vvv(0x6E20B800 | z, 25, 25);
        vvv((kind == 2 ? 0x4E204400 : 0x6E204400) | z, d, a, 25);
        fin(d);
        return;
    }
    u32 n = o[2].imm.value.u & 255;
    int d = ZydisRegisterGetId(o[0].reg.value), a = vr(o[1], 18, 16);
    if (o[0].size == 256) {
        fail("ymm entier");
        return;
    }
    if (n >= (u32)es) {
        if (kind == 2)
            n = es - 1;
        else {
            vzero(d);
            fin(d);
            return;
        }
    }
    if (n == 0)
        vmov(d, a);
    else
        vvv((kind == 0 ? 0x4F005400 | (es + n) << 16
                       : (kind == 1 ? 0x6F000400 : 0x4F000400) | (2 * es - n) << 16),
            d, a);
    fin(d);
}
void i2f(bool dbl) {
    auto* o = cur->o;
    int d = ZydisRegisterGetId(o[0].reg.value), a = vr(o[1], 18, 16), sf = o[2].size == 64,
        s = rd(o[2], 19);
    if (failed)
        return;
    vvv((dbl ? 0x1E620000 : 0x1E220000) | (u32)sf << 31, 25, s);
    low(d, a, 25, dbl);
}
void f2i(bool dbl, bool trunc) {
    auto* o = cur->o;
    int sf = o[0].size == 64, d = gid(o[0].reg.value), s = vr(o[1], 19, dbl ? 8 : 4);
    if (failed)
        return;
    u32 D = dbl ? 0x00400000 : 0;
    vvv((sf ? (trunc ? 0x1E294000 : 0x1E29C000) : (trunc ? 0x1E284000 : 0x1E28C000)) | D, 25, s);
    vvv(0x1E380000 | D | (u32)sf << 31, d, 25);
}
void vload(int bytes) { // vmovss / vmovsd / vmovd / vmovq style load, zeroes the rest
    int d = ZydisRegisterGetId(cur->o[0].reg.value);
    ldst(addr(cur->o[1], lg(bytes * 8)), lg(bytes * 8), 1, d, true);
    fin(d);
}
void vstore(int bytes) {
    ldst(addr(cur->o[0], lg(bytes * 8)), lg(bytes * 8), 0, ZydisRegisterGetId(cur->o[1].reg.value),
         true);
}
void vec() {
    auto& I = cur->i;
    auto* o = cur->o;
    auto m = I.mnemonic;
    if (I.encoding != ZYDIS_INSTRUCTION_ENCODING_VEX && mn()[0] != 'v') {
        fail(mn());
        return;
    }
    auto id = [&](int k) { return (int)ZydisRegisterGetId(o[k].reg.value); };
    int sel[4];
    u32 im = 0;
    if (isI(o[I.operand_count_visible - 1]))
        im = o[I.operand_count_visible - 1].imm.value.u & 255;
    switch (m) {
    case ZYDIS_MNEMONIC_VMOVAPS:
    case ZYDIS_MNEMONIC_VMOVUPS:
    case ZYDIS_MNEMONIC_VMOVAPD:
    case ZYDIS_MNEMONIC_VMOVUPD:
    case ZYDIS_MNEMONIC_VMOVDQA:
    case ZYDIS_MNEMONIC_VMOVDQU:
    case ZYDIS_MNEMONIC_VLDDQU:
    case ZYDIS_MNEMONIC_VMOVNTPS:
    case ZYDIS_MNEMONIC_VMOVNTDQ: {
        bool y = o[0].size == 256;
        if (isM(o[0])) {
            if (y) {
                vr(o[1], 22, 16, 16);
                A a = addr(o[0], 9, true);
                a.d += 16;
                ldst(a, 4, 0, 22, true);
            }
            A a = addr(o[0], 4, y);
            ldst(a, 4, 0, id(1), true);
            return;
        }
        if (y)
            vr(o[1], 22, 16, 16);
        if (isM(o[1]))
            ldst(addr(o[1], 4, y), 4, 1, id(0), true);
        else
            vmov(id(0), id(1));
        if (y)
            setYh(id(0), 22);
        else
            fin(id(0));
        return;
    }
    case ZYDIS_MNEMONIC_VMOVSS:
    case ZYDIS_MNEMONIC_VMOVSD: {
        bool D = m == ZYDIS_MNEMONIC_VMOVSD;
        if (isM(o[0]))
            vstore(D ? 8 : 4);
        else if (isM(o[1]))
            vload(D ? 8 : 4);
        else
            low(id(0), id(1), id(2), D);
        return;
    }
    case ZYDIS_MNEMONIC_VMOVD:
    case ZYDIS_MNEMONIC_VMOVQ: {
        bool q = m == ZYDIS_MNEMONIC_VMOVQ || o[0].size == 64 || o[1].size == 64;
        auto v = [&](int k) {
            return isR(o[k]) && ZydisRegisterGetClass(o[k].reg.value) == ZYDIS_REGCLASS_XMM;
        };
        if (v(0) && isM(o[1]))
            vload(q ? 8 : 4);
        else if (isM(o[0]))
            vstore(q ? 8 : 4);
        else if (v(0) && v(1)) {
            vvv(0x0EA01C00, id(0), id(1), id(1));
            fin(id(0));
        } else if (v(0)) {
            vvv(q ? 0x9E670000 : 0x1E270000, id(0), gid(o[1].reg.value));
            fin(id(0));
        } else
            vvv(q ? 0x9E660000 : 0x1E260000, gid(o[0].reg.value), id(1));
        return;
    }
    case ZYDIS_MNEMONIC_VMOVLPS:
    case ZYDIS_MNEMONIC_VMOVLPD:
    case ZYDIS_MNEMONIC_VMOVHPS:
    case ZYDIS_MNEMONIC_VMOVHPD: {
        bool h = m == ZYDIS_MNEMONIC_VMOVHPS || m == ZYDIS_MNEMONIC_VMOVHPD;
        if (isM(o[0])) {
            if (!h)
                vstore(8);
            else {
                dupd(25, id(1), 1);
                ldst(addr(o[0], 3), 3, 0, 25, true);
            }
            return;
        }
        int b = vr(o[2], 19, 8);
        if (failed)
            return;
        int d = id(0), a = id(1);
        if (d != a)
            vmov(d, a);
        insd(d, h ? 1 : 0, b, 0);
        fin(d);
        return;
    }
    case ZYDIS_MNEMONIC_VMOVHLPS:
        sel[0] = 6, sel[1] = 7, sel[2] = 2, sel[3] = 3;
        shuf(id(0), id(1), id(2), sel);
        fin(id(0));
        return;
    case ZYDIS_MNEMONIC_VMOVLHPS:
        sel[0] = 0, sel[1] = 1, sel[2] = 4, sel[3] = 5;
        shuf(id(0), id(1), id(2), sel);
        fin(id(0));
        return;
    case ZYDIS_MNEMONIC_VADDPS:
        bin(0x4E20D400);
        return;
    case ZYDIS_MNEMONIC_VSUBPS:
        bin(0x4EA0D400);
        return;
    case ZYDIS_MNEMONIC_VMULPS:
        bin(0x6E20DC00);
        return;
    case ZYDIS_MNEMONIC_VDIVPS:
        bin(0x6E20FC00);
        return;
    case ZYDIS_MNEMONIC_VMAXPS:
        bin(0x4E20F400);
        return;
    case ZYDIS_MNEMONIC_VMINPS:
        bin(0x4EA0F400);
        return;
    case ZYDIS_MNEMONIC_VADDPD:
        bin(0x4E60D400);
        return;
    case ZYDIS_MNEMONIC_VSUBPD:
        bin(0x4EE0D400);
        return;
    case ZYDIS_MNEMONIC_VMULPD:
        bin(0x6E60DC00);
        return;
    case ZYDIS_MNEMONIC_VDIVPD:
        bin(0x6E60FC00);
        return;
    case ZYDIS_MNEMONIC_VADDSS:
        sbin(0x1E202800, 0);
        return;
    case ZYDIS_MNEMONIC_VSUBSS:
        sbin(0x1E203800, 0);
        return;
    case ZYDIS_MNEMONIC_VMULSS:
        sbin(0x1E200800, 0);
        return;
    case ZYDIS_MNEMONIC_VDIVSS:
        sbin(0x1E201800, 0);
        return;
    case ZYDIS_MNEMONIC_VMAXSS:
        sbin(0x1E204800, 0);
        return;
    case ZYDIS_MNEMONIC_VMINSS:
        sbin(0x1E205800, 0);
        return;
    case ZYDIS_MNEMONIC_VADDSD:
        sbin(0x1E202800, 1);
        return;
    case ZYDIS_MNEMONIC_VSUBSD:
        sbin(0x1E203800, 1);
        return;
    case ZYDIS_MNEMONIC_VMULSD:
        sbin(0x1E200800, 1);
        return;
    case ZYDIS_MNEMONIC_VDIVSD:
        sbin(0x1E201800, 1);
        return;
    case ZYDIS_MNEMONIC_VMAXSD:
        sbin(0x1E204800, 1);
        return;
    case ZYDIS_MNEMONIC_VMINSD:
        sbin(0x1E205800, 1);
        return;
    case ZYDIS_MNEMONIC_VSQRTSS:
    case ZYDIS_MNEMONIC_VSQRTSD: {
        bool D = m == ZYDIS_MNEMONIC_VSQRTSD;
        int a = vr(o[1], 18, 16), b = vr(o[2], 19, D ? 8 : 4);
        if (failed)
            return;
        vvv(D ? 0x1E61C000 : 0x1E21C000, 25, b);
        low(id(0), a, 25, D);
        return;
    }
    case ZYDIS_MNEMONIC_VSQRTPS:
        op2([this](int d, int b) { vvv(0x6EA1F800, d, b); });
        return;
    case ZYDIS_MNEMONIC_VRSQRTPS:
        approx = true;
        op2([this](int d, int b) { vvv(0x6EA1D800, d, b); });
        return;
    case ZYDIS_MNEMONIC_VRCPPS:
        approx = true;
        op2([this](int d, int b) { vvv(0x4EA1D800, d, b); });
        return;
    case ZYDIS_MNEMONIC_VRSQRTSS:
    case ZYDIS_MNEMONIC_VRCPSS: {
        approx = true;
        int a = vr(o[1], 18, 16), b = vr(o[2], 19, 4);
        if (failed)
            return;
        vvv(m == ZYDIS_MNEMONIC_VRSQRTSS ? 0x6EA1D800 : 0x4EA1D800, 25, b);
        low(id(0), a, 25, false);
        return;
    }
    case ZYDIS_MNEMONIC_VXORPS:
    case ZYDIS_MNEMONIC_VXORPD:
    case ZYDIS_MNEMONIC_VPXOR:
        if (isR(o[1]) && isR(o[2]) && id(1) == id(2) && o[0].size == 128) {
            vzero(id(0));
            fin(id(0));
            return;
        }
        bin(0x6E201C00);
        return;
    case ZYDIS_MNEMONIC_VANDPS:
    case ZYDIS_MNEMONIC_VANDPD:
    case ZYDIS_MNEMONIC_VPAND:
        bin(0x4E201C00);
        return;
    case ZYDIS_MNEMONIC_VORPS:
    case ZYDIS_MNEMONIC_VORPD:
    case ZYDIS_MNEMONIC_VPOR:
        bin(0x4EA01C00);
        return;
    case ZYDIS_MNEMONIC_VANDNPS:
    case ZYDIS_MNEMONIC_VANDNPD:
    case ZYDIS_MNEMONIC_VPANDN:
        op3([this](int d, int a, int b) { vvv(0x4E601C00, d, b, a); });
        return;
    case ZYDIS_MNEMONIC_VPADDB:
        bin(0x4E208400);
        return;
    case ZYDIS_MNEMONIC_VPADDW:
        bin(0x4E608400);
        return;
    case ZYDIS_MNEMONIC_VPADDD:
        bin(0x4EA08400);
        return;
    case ZYDIS_MNEMONIC_VPADDQ:
        bin(0x4EE08400);
        return;
    case ZYDIS_MNEMONIC_VPSUBW:
        bin(0x6E608400);
        return;
    case ZYDIS_MNEMONIC_VPSUBD:
        bin(0x6EA08400);
        return;
    case ZYDIS_MNEMONIC_VPSUBQ:
        bin(0x6EE08400);
        return;
    case ZYDIS_MNEMONIC_VPCMPEQB:
        bin(0x6E208C00);
        return;
    case ZYDIS_MNEMONIC_VPCMPEQW:
        bin(0x6E608C00);
        return;
    case ZYDIS_MNEMONIC_VPCMPEQD:
        bin(0x6EA08C00);
        return;
    case ZYDIS_MNEMONIC_VPCMPGTD:
        bin(0x4EA03400);
        return;
    case ZYDIS_MNEMONIC_VPCMPGTW:
        bin(0x4E603400);
        return;
    case ZYDIS_MNEMONIC_VPMAXSD:
        bin(0x4EA06400);
        return;
    case ZYDIS_MNEMONIC_VPMINSD:
        bin(0x4EA06C00);
        return;
    case ZYDIS_MNEMONIC_VPMAXUD:
        bin(0x6EA06400);
        return;
    case ZYDIS_MNEMONIC_VPMINUD:
        bin(0x6EA06C00);
        return;
    case ZYDIS_MNEMONIC_VPMINUB:
        bin(0x6E206C00);
        return;
    case ZYDIS_MNEMONIC_VPMULLD:
        bin(0x4EA09C00);
        return;
    case ZYDIS_MNEMONIC_VPMULLW:
        bin(0x4E609C00);
        return;
    case ZYDIS_MNEMONIC_VUNPCKLPS:
    case ZYDIS_MNEMONIC_VPUNPCKLDQ:
        bin(0x4E803800);
        return;
    case ZYDIS_MNEMONIC_VUNPCKHPS:
    case ZYDIS_MNEMONIC_VPUNPCKHDQ:
        bin(0x4E807800);
        return;
    case ZYDIS_MNEMONIC_VPUNPCKLWD:
        bin(0x4E403800);
        return;
    case ZYDIS_MNEMONIC_VPUNPCKHWD:
        bin(0x4E407800);
        return;
    case ZYDIS_MNEMONIC_VPUNPCKLBW:
        bin(0x4E003800);
        return;
    case ZYDIS_MNEMONIC_VPUNPCKHBW:
        bin(0x4E007800);
        return;
    case ZYDIS_MNEMONIC_VPUNPCKLQDQ:
    case ZYDIS_MNEMONIC_VUNPCKLPD:
        bin(0x4EC03800);
        return;
    case ZYDIS_MNEMONIC_VPUNPCKHQDQ:
    case ZYDIS_MNEMONIC_VUNPCKHPD:
        bin(0x4EC07800);
        return;
    case ZYDIS_MNEMONIC_VHADDPS:
        bin(0x6E20D400);
        return;
    case ZYDIS_MNEMONIC_VHADDPD:
        bin(0x6E60D400);
        return;
    case ZYDIS_MNEMONIC_VPACKSSDW:
        op3([this](int d, int a, int b) {
            vmov(24, b);
            vvv(0x0E614800, 25, a);
            vvv(0x4E614800, 25, 24);
            vmov(d, 25);
        });
        return;
    case ZYDIS_MNEMONIC_VPACKUSWB:
        op3([this](int d, int a, int b) {
            vvv(0x2E212800, 25, a);
            vvv(0x6E212800, 25, b);
            vmov(d, 25);
        });
        return;
    case ZYDIS_MNEMONIC_VPSLLD:
        shImm(0, 32);
        return;
    case ZYDIS_MNEMONIC_VPSRLD:
        shImm(1, 32);
        return;
    case ZYDIS_MNEMONIC_VPSRAD:
        shImm(2, 32);
        return;
    case ZYDIS_MNEMONIC_VPSLLW:
        shImm(0, 16);
        return;
    case ZYDIS_MNEMONIC_VPSRLW:
        shImm(1, 16);
        return;
    case ZYDIS_MNEMONIC_VPSRAW:
        shImm(2, 16);
        return;
    case ZYDIS_MNEMONIC_VPSLLQ:
        shImm(0, 64);
        return;
    case ZYDIS_MNEMONIC_VPSRLQ:
        shImm(1, 64);
        return;
    case ZYDIS_MNEMONIC_VPSLLDQ:
    case ZYDIS_MNEMONIC_VPSRLDQ: {
        u32 n = im > 16 ? 16 : im;
        int d = id(0), a = id(1);
        if (n == 16)
            vzero(d);
        else {
            vzero(25);
            if (m == ZYDIS_MNEMONIC_VPSRLDQ)
                vvv(0x6E000000 | n << 11, d, a, 25);
            else if (n == 0)
                vmov(d, a);
            else
                vvv(0x6E000000 | (16 - n) << 11, d, 25, a);
        }
        fin(d);
        return;
    }
    case ZYDIS_MNEMONIC_VPALIGNR: {
        if (im > 15) {
            fail("palignr");
            return;
        }
        op3([this, im](int d, int a, int b) { vvv(0x6E000000 | im << 11, d, b, a); });
        return;
    }
    case ZYDIS_MNEMONIC_VPSHUFB:
        op3([this](int d, int a, int b) {
            u8 k[16];
            memset(k, 0x8f, 16);
            lit(29, k);
            vvv(0x4E201C00, 24, b, 29);
            vvv(0x4E000000, d, a, 24);
        });
        return;
    case ZYDIS_MNEMONIC_VPERMILPS:
    case ZYDIS_MNEMONIC_VPSHUFD: {
        if (!isI(o[2])) {
            if (o[0].size == 256) {
                fail("vpermilps registre ymm");
                return;
            }
            int a = vr(o[1], 18, 16), c = vr(o[2], 19, 16);
            if (failed)
                return;
            lit4(29, 3, 3, 3, 3);
            vvv(0x4E201C00, 25, c, 29);
            lit4(29, 0x04040404, 0x04040404, 0x04040404, 0x04040404);
            vvv(0x4EA09C00, 25, 25, 29);
            lit4(29, 0x03020100, 0x03020100, 0x03020100, 0x03020100);
            vvv(0x4EA08400, 25, 25, 29);
            vvv(0x4E000000, id(0), a, 25);
            fin(id(0));
            return;
        }
        for (int k = 0; k < 4; k++)
            sel[k] = im >> (2 * k) & 3;
        op2([&, this](int d, int b) { shuf(d, b, b, sel); });
        return;
    }
    case ZYDIS_MNEMONIC_VSHUFPS:
        sel[0] = im & 3;
        sel[1] = im >> 2 & 3;
        sel[2] = 4 + (im >> 4 & 3);
        sel[3] = 4 + (im >> 6 & 3);
        op3([&, this](int d, int a, int b) { shuf(d, a, b, sel); });
        return;
    case ZYDIS_MNEMONIC_VSHUFPD: {
        int x = im & 1, y = im >> 1 & 1;
        sel[0] = 2 * x;
        sel[1] = 2 * x + 1;
        sel[2] = 4 + 2 * y;
        sel[3] = 5 + 2 * y;
        if (o[0].size == 256) {
            fail("shufpd ymm");
            return;
        }
        op3([&, this](int d, int a, int b) { shuf(d, a, b, sel); });
        return;
    }
    case ZYDIS_MNEMONIC_VBLENDPS: {
        if (o[0].size == 256) {
            fail("blend ymm");
            return;
        }
        for (int k = 0; k < 4; k++)
            sel[k] = (im >> k & 1) ? 4 + k : k;
        op3([&, this](int d, int a, int b) { shuf(d, a, b, sel); });
        return;
    }
    case ZYDIS_MNEMONIC_VPBLENDW: {
        if (o[0].size == 256) {
            fail("blend ymm");
            return;
        }
        for (int k = 0; k < 4; k++) {
            int x = im >> (2 * k) & 3;
            if (x == 1 || x == 2) {
                fail("pblendw");
                return;
            }
            sel[k] = x ? 4 + k : k;
        }
        op3([&, this](int d, int a, int b) { shuf(d, a, b, sel); });
        return;
    }
    case ZYDIS_MNEMONIC_VBLENDVPS:
    case ZYDIS_MNEMONIC_VPBLENDVB: {
        if (o[0].size == 256) {
            fail("blendv ymm");
            return;
        }
        u32 s = m == ZYDIS_MNEMONIC_VBLENDVPS ? 0x4F210400 : 0x4F090400;
        int a = id(1), b = vr(o[2], 19, 16);
        if (failed)
            return;
        vvv(s, 24, id(3));
        vvv(0x6E601C00, 24, b, a);
        vmov(id(0), 24);
        fin(id(0));
        return;
    }
    case ZYDIS_MNEMONIC_VPSHUFLW:
    case ZYDIS_MNEMONIC_VPSHUFHW: {
        if (o[0].size == 256) {
            fail("pshuflw ymm");
            return;
        }
        int b = vr(o[1], 19, 16);
        if (failed)
            return;
        u8 t[16];
        int h = m == ZYDIS_MNEMONIC_VPSHUFHW ? 4 : 0;
        for (int k = 0; k < 8; k++) {
            int q = k >= h && k < h + 4 ? h + (im >> 2 * (k - h) & 3) : k;
            t[2 * k] = 2 * q;
            t[2 * k + 1] = 2 * q + 1;
        }
        lit(29, t);
        vvv(0x4E000000, id(0), b, 29);
        fin(id(0));
        return;
    }
    case ZYDIS_MNEMONIC_VPMOVZXBW:
    case ZYDIS_MNEMONIC_VPMOVZXWD: {
        if (o[0].size == 256) {
            fail("pmovzx ymm");
            return;
        }
        int b = vr(o[1], 19, 8);
        if (failed)
            return;
        vvv(m == ZYDIS_MNEMONIC_VPMOVZXBW ? 0x2F08A400 : 0x2F10A400, id(0), b);
        fin(id(0));
        return;
    }
    case ZYDIS_MNEMONIC_VINSERTPS: {
        int a = id(1), b = vr(o[2], 19, 4), cs = isM(o[2]) ? 0 : im >> 6, cd = im >> 4 & 3,
            z = im & 15, d = id(0);
        if (failed)
            return;
        if (d != b || d == a) {
            if (d != a)
                vmov(d, a);
            if (!(z >> cd & 1))
                ins(d, cd, b, cs);
        } else {
            vmov(30, a);
            ins(30, cd, b, cs);
            vmov(d, 30);
        }
        if (z) {
            vzero(25);
            for (int k = 0; k < 4; k++)
                if (z >> k & 1)
                    ins(d, k, 25, 0);
        }
        fin(d);
        return;
    }
    case ZYDIS_MNEMONIC_VEXTRACTPS:
    case ZYDIS_MNEMONIC_VPEXTRD:
    case ZYDIS_MNEMONIC_VPEXTRQ: {
        bool q = m == ZYDIS_MNEMONIC_VPEXTRQ;
        int i = im & (q ? 1 : 3), v = id(1);
        u32 op = q ? 0x4E083C00 | i << 20 : 0x0E043C00 | i << 19;
        if (isM(o[0])) {
            if (!q && i)
                dup(25, v, i);
            else if (q && i)
                dupd(25, v, 1);
            ldst(addr(o[0], q ? 3 : 2), q ? 3 : 2, 0, i ? 25 : v, true);
        } else
            vvv(op, gid(o[0].reg.value), v);
        return;
    }
    case ZYDIS_MNEMONIC_VPINSRD:
    case ZYDIS_MNEMONIC_VPINSRQ: {
        bool q = m == ZYDIS_MNEMONIC_VPINSRQ;
        int s = rd(o[2], 19), d = id(0);
        if (failed)
            return;
        vmov(d, id(1));
        vvv(q ? 0x4E081C00 | (im & 1) << 20 : 0x4E041C00 | (im & 3) << 19, d, s);
        fin(d);
        return;
    }
    case ZYDIS_MNEMONIC_VBROADCASTSS: {
        int d = id(0);
        if (isM(o[1])) {
            ea(20, o[1]);
            if (failed)
                return;
            w(0x4D40C800 | 20 << 5 | d);
        } else
            dup(d, id(1), 0);
        if (o[0].size == 256)
            setYh(d, d);
        else
            fin(d);
        return;
    }
    case ZYDIS_MNEMONIC_VMOVMSKPS: {
        if (o[1].size == 256) {
            fail("movmsk ymm");
            return;
        }
        lit4(29, 1, 2, 4, 8);
        vvv(0x4F210400, 25, id(1));
        vvv(0x4E201C00, 25, 25, 29);
        vvv(0x4EB1B800, 25, 25);
        vvv(0x1E260000, gid(o[0].reg.value), 25);
        return;
    }
    case ZYDIS_MNEMONIC_VCMPPS:
        vcmp(false, false);
        return;
    case ZYDIS_MNEMONIC_VCMPSS:
        vcmp(false, true);
        return;
    case ZYDIS_MNEMONIC_VCMPPD:
        vcmp(true, false);
        return;
    case ZYDIS_MNEMONIC_VCMPSD:
        vcmp(true, true);
        return;
    case ZYDIS_MNEMONIC_VUCOMISS:
    case ZYDIS_MNEMONIC_VCOMISS:
    case ZYDIS_MNEMONIC_VUCOMISD:
    case ZYDIS_MNEMONIC_VCOMISD: {
        bool D = m == ZYDIS_MNEMONIC_VUCOMISD || m == ZYDIS_MNEMONIC_VCOMISD;
        int b = vr(o[1], 19, D ? 8 : 4);
        if (failed || !need(fALL))
            return;
        w(0x1E202000 | (D ? 0x00400000 : 0) | b << 16 | id(0) << 5);
        if (need(fPF))
            cset(PFR, VC);
        if (need(fALL & ~fPF))
            axflag();
        return;
    }
    case ZYDIS_MNEMONIC_VPTEST: {
        if (o[0].size == 256) {
            fail("ptest ymm");
            return;
        }
        int a = id(0), b = vr(o[1], 19, 16);
        if (failed)
            return;
        vvv(0x4E201C00, 24, b, a);
        vvv(0x6EB0A800, 24, 24);
        vvv(0x1E260000, 24, 24);
        if (need(fCF)) {
            vvv(0x4E601C00, 25, b, a);
            vvv(0x6EB0A800, 25, 25);
            vvv(0x1E260000, 23, 25);
        }
        ands(0, ZR, 24, 24);
        if (need(fCF)) {
            subs(0, ZR, ZR, 23); /* C = !borrow = (x23 == 0) = CF, Z overwritten */
            cset(23, CC);
            ands(0, ZR, 24, 24);
            rmif(23, 63, 2);
        }
        return;
    }
    case ZYDIS_MNEMONIC_VCVTSI2SS:
        i2f(false);
        return;
    case ZYDIS_MNEMONIC_VCVTSI2SD:
        i2f(true);
        return;
    case ZYDIS_MNEMONIC_VCVTTSS2SI:
        f2i(false, true);
        return;
    case ZYDIS_MNEMONIC_VCVTTSD2SI:
        f2i(true, true);
        return;
    case ZYDIS_MNEMONIC_VCVTSS2SI:
        f2i(false, false);
        return;
    case ZYDIS_MNEMONIC_VCVTSD2SI:
        f2i(true, false);
        return;
    case ZYDIS_MNEMONIC_VCVTSS2SD:
    case ZYDIS_MNEMONIC_VCVTSD2SS: {
        bool toD = m == ZYDIS_MNEMONIC_VCVTSS2SD;
        int a = vr(o[1], 18, 16), b = vr(o[2], 19, toD ? 4 : 8);
        if (failed)
            return;
        vvv(toD ? 0x1E22C000 : 0x1E624000, 25, b);
        low(id(0), a, 25, toD);
        return;
    }
    case ZYDIS_MNEMONIC_VCVTDQ2PS:
        op2([this](int d, int b) { vvv(0x4E21D800, d, b); });
        return;
    case ZYDIS_MNEMONIC_VCVTTPS2DQ:
        op2([this](int d, int b) {
            vvv(0x4E21E800, d, b);
            vvv(0x4EA1B800, d, d);
        });
        return;
    case ZYDIS_MNEMONIC_VCVTPS2DQ:
        op2([this](int d, int b) {
            vvv(0x6E21E800, d, b);
            vvv(0x4EA1B800, d, d);
        });
        return;
    case ZYDIS_MNEMONIC_VROUNDSS:
    case ZYDIS_MNEMONIC_VROUNDSD: {
        bool D = m == ZYDIS_MNEMONIC_VROUNDSD;
        static const u32 R[4] = {0x1E244000, 0x1E254000, 0x1E24C000, 0x1E25C000};
        int a = vr(o[1], 18, 16), b = vr(o[2], 19, D ? 8 : 4);
        if (failed)
            return;
        vvv(((im & 4) ? 0x1E27C000 : R[im & 3]) | (D ? 0x00400000 : 0), 25, b);
        low(id(0), a, 25, D);
        return;
    }
    case ZYDIS_MNEMONIC_VROUNDPS: {
        static const u32 R[4] = {0x4E218800, 0x4E219800, 0x4EA18800, 0x4EA19800};
        u32 op = (im & 4) ? 0x6EA19800 : R[im & 3];
        op2([this, op](int d, int b) { vvv(op, d, b); });
        return;
    }
    case ZYDIS_MNEMONIC_VDPPS: {
        if (o[0].size == 256) {
            fail("dpps ymm");
            return;
        }
        int a = id(1), b = vr(o[2], 19, 16), d = id(0);
        if (failed)
            return;
        vvv(0x6E20DC00, 25, a, b);
        u32 h = im >> 4, l = im & 15;
        auto M = [&](u32 q) {
            lit4(29, q & 1 ? -1 : 0, q & 2 ? -1 : 0, q & 4 ? -1 : 0, q & 8 ? -1 : 0);
        };
        if (h == 7) {
            vzero(24);
            ins(25, 3, 24, 0);
        } else if (h != 15) {
            M(h);
            vvv(0x4E201C00, 25, 25, 29);
        }
        vvv(0x6E20D400, 25, 25, 25);
        vvv(0x7E30D800, 25, 25);
        if (l == 1) {
            vmov(d, 25);
        } else if (l == 15)
            dup(d, 25, 0);
        else {
            dup(25, 25, 0);
            M(l);
            vvv(0x4E201C00, d, 25, 29);
        }
        fin(d);
        return;
    }
    case ZYDIS_MNEMONIC_VEXTRACTF128: {
        int i = im & 1;
        if (i)
            vr(o[1], 25, 16, 16);
        int s = i ? 25 : id(1);
        if (isM(o[0]))
            ldst(addr(o[0], 4), 4, 0, s, true);
        else {
            vmov(id(0), s);
            fin(id(0));
        }
        return;
    }
    case ZYDIS_MNEMONIC_VINSERTF128: {
        int b = vr(o[2], 25, 16);
        if (failed)
            return;
        vmov(24, b);
        if (im & 1) {
            vmov(id(0), id(1));
            setYh(id(0), 24);
        } else {
            vr(o[1], 22, 16, 16);
            vmov(id(0), 24);
            setYh(id(0), 22);
        }
        return;
    }
    case ZYDIS_MNEMONIC_VZEROUPPER:
        addi(1, 16, CPU, OFF_YH, 17);
        for (int k = 0; k < 16; k++)
            w(0xA9000000 | (k * 2) << 15 | ZR << 10 | 16 << 5 | ZR);
        return;
    case ZYDIS_MNEMONIC_LDMXCSR:
    case ZYDIS_MNEMONIC_VLDMXCSR:
        rd(o[0], 19);
        w(0xB9000000 | (OFF_MXCSR / 4) << 10 | CPU << 5 | 19);
        return;
    case ZYDIS_MNEMONIC_STMXCSR:
    case ZYDIS_MNEMONIC_VSTMXCSR:
        w(0xB9400000 | (OFF_MXCSR / 4) << 10 | CPU << 5 | 19);
        wr(o[0], 19);
        return;
    default:
        fail(mn());
        return;
    }
}
void dupd(int d, int n, int i) {
    w(0x4E000400 | (i << 4 | 8) << 16 | n << 5 | d);
}
