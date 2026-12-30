// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

// integer instructions; included inside struct Jit
void alu(int k) { // 0 add 1 or 2 adc 3 sbb 4 and 5 sub 6 xor 7 cmp 8 test
    auto &d0 = cur->o[0], &s0 = cur->o[1];
    int sz = d0.size, sf = sz == 64;
    bool wb = k != 7 && k != 8;
    u32 fl = need(fALL);
    if (!wb && !fl)
        return;
    if ((cur->i.attributes & ZYDIS_ATTRIB_HAS_LOCK) && isM(d0)) {
        lockAlu(k);
        return;
    }
    bool same = k == 6 && isR(s0) && isR(d0) && s0.reg.value == d0.reg.value;
    if (same && sz >= 32) {
        int r = gid(d0.reg.value);
        movi(r, 0);
        logicFlags(r, sz);
        return;
    }
    if (same && !fl) {
        bfi(gid(d0.reg.value), ZR, isHi(d0.reg.value) ? 8 : 0, sz);
        return;
    }
    int a = rd(d0, 19), d = wb ? dreg(d0, 21) : ZR;
    if (failed)
        return;
    if (sz >= 32) {
        bool im = isI(s0);
        s64 iv = s0.imm.value.s;
        if (!sf && im)
            iv = (s32)iv;
        int b = im ? 20 : rd(s0, 20);
        switch (k) {
        case 0:
            if (im) {
                if (fl) {
                    if (iv >= 0 && iv < 4096)
                        addi(sf, d, a, iv, 20, true);
                    else {
                        movi(20, sf ? iv : (u32)iv);
                        adds(sf, d, a, 20);
                    }
                } else
                    addi(sf, d, a, iv, 20);
            } else if (fl)
                adds(sf, d, a, b);
            else
                add(sf, d, a, b);
            if (fl & fCF)
                cfinv();
            break;
        case 5:
        case 7:
            if (im) {
                if (fl)
                    subsi(sf, d, a, iv, 20);
                else
                    addi(sf, d, a, -iv, 20);
            } else if (fl)
                subs(sf, d, a, b);
            else
                sub(sf, d, a, b);
            break;
        case 2:
            if (im)
                movi(20, sf ? iv : (u32)iv);
            cfinv();
            rrr(0x3A000000, sf, d, a, b);
            if (fl & fCF)
                cfinv();
            break;
        case 3:
            if (im)
                movi(20, sf ? iv : (u32)iv);
            rrr(0x7A000000, sf, d, a, b);
            break;
        default: {
            int l = k == 8 ? 4 : k;
            u32 e;
            bool enc = im && Bitmask(sf ? (u64)iv : (u32)iv, sf ? 64 : 32, e);
            if (im && !enc)
                movi(20, sf ? iv : (u32)iv);
            if (l == 4) {
                bool z = fl & (fZF | fSF | fOF | fCF);
                if (!wb && !z && (fl & fPF))
                    d = 21;
                if (!wb && (fl & fPF))
                    d = 21;
                if (enc)
                    w((z ? 0x72000000 : 0x12000000) | (u32)sf << 31 | e | a << 5 | d);
                else if (z)
                    ands(sf, d, a, b);
                else
                    and_(sf, d, a, b);
                if (fl & fCF)
                    cfinv();
            } else {
                if (enc)
                    w((l == 1 ? 0x32000000 : 0x52000000) | (u32)sf << 31 | e | a << 5 | d);
                else
                    rrr(l == 1 ? 0x2A000000 : 0x4A000000, sf, d, a, b);
                if (fl) {
                    u32 keep = fl;
                    (void)keep;
                    logicFlags(d, sz);
                }
                if (isM(d0))
                    wr(d0, d);
                return;
            }
        }
        }
        if (fl & fPF) {
            if (d == ZR) {
                sub(sf, PFR, a, b);
                if (im)
                    addi(sf, PFR, a, -iv, 20);
            } else
                mov(1, PFR, d);
        }
        if (wb && isM(d0))
            wr(d0, d);
        return;
    }
    // 8 and 16 bit
    int b = rd(s0, 20, sz), sh = 32 - sz;
    d = 21;
    if (k == 2 || k == 3) {
        if (fl & ~fCF) {
            fail("adc/sbb 8/16");
            return;
        }
        w(0x1A800400 | ZR << 16 | (k == 2 || k == 3 ? CS : CS) << 12 | ZR << 5 |
          24); // x24 = CF (C clear)
        if (k == 2) {
            add(0, 21, a, b);
            add(0, 21, 21, 24);
        } else {
            sub(0, 21, a, b);
            sub(0, 21, 21, 24);
        }
        if (fl & fCF) {
            mvn(1, 24, 21);
            rmif(24, sz - 1, 2);
        }
        wr(d0, 21);
        return;
    }
    if (k == 0 || k == 5 || k == 7) {
        if (!fl) {
            if (k == 0)
                add(0, d, a, b);
            else
                sub(0, d, a, b);
        } else if (k == 7 && !(fl & ~(fZF | fCF))) {
            subs(0, ZR, a, b);
            return;
        } else {
            lsl(0, 22, a, sh);
            if (k == 0)
                adds(0, 22, 22, b, sh);
            else
                subs(0, 22, 22, b, sh);
            lsr(0, d, 22, sh);
            if (k == 0 && (fl & fCF))
                cfinv();
            if (fl & fPF)
                mov(1, PFR, d);
        }
    } else {
        int l = k == 8 ? 4 : k;
        if (l == 4)
            and_(0, d, a, b);
        else if (l == 1)
            orr(0, d, a, b);
        else
            eor(0, d, a, b);
        logicFlags(d, sz);
    }
    if (wb)
        wr(d0, d);
}
void lockAlu(int k) {
    auto &d0 = cur->o[0], &s0 = cur->o[1];
    int sz = d0.size, sf = sz == 64;
    u32 fl = need(fALL), S = (u32)lg(sz) << 30;
    int b;
    if (isI(s0)) {
        movi(20, s0.imm.value.s);
        b = 20;
    } else
        b = rd(s0, 20);
    ea(16, d0);
    if (failed)
        return;
    if (sz < 32 && fl) {
        fail("lock 8/16");
        return;
    }
    if (k == 0) {
        w(S | 0x38E00000 | b << 16 | 16 << 5 | 19);
        if (fl) {
            adds(sf, 21, 19, b);
            if (fl & fCF)
                cfinv();
            if (fl & fPF)
                mov(1, PFR, 21);
        }
    } else if (k == 5) {
        sub(1, 22, ZR, b);
        w(S | 0x38E00000 | 22 << 16 | 16 << 5 | 19);
        if (fl) {
            subs(sf, 21, 19, b);
            if (fl & fPF)
                mov(1, PFR, 21);
        }
    } else if (k == 1) {
        w(S | 0x38E03000 | b << 16 | 16 << 5 | 19);
        if (fl) {
            orr(sf, 21, 19, b);
            logicFlags(21, sz);
        }
    } else if (k == 6) {
        w(S | 0x38E02000 | b << 16 | 16 << 5 | 19);
        if (fl) {
            eor(sf, 21, 19, b);
            logicFlags(21, sz);
        }
    } else if (k == 4) {
        mvn(1, 22, b);
        w(S | 0x38E01000 | 22 << 16 | 16 << 5 | 19);
        if (fl) {
            and_(sf, 21, 19, b);
            logicFlags(21, sz);
        }
    } else
        fail("lock adc/sbb");
}
void incdec(bool inc) {
    auto& d0 = cur->o[0];
    int sz = d0.size, sf = sz == 64;
    u32 fl = need(fALL);
    if ((cur->i.attributes & ZYDIS_ATTRIB_HAS_LOCK) && isM(d0)) {
        if (sz < 32 || (fl & fCF)) {
            fail("lock inc");
            return;
        }
        ea(16, d0);
        if (failed)
            return;
        movi(20, inc ? 1 : -1);
        w((u32)lg(sz) << 30 | 0x38E00000 | 20 << 16 | 16 << 5 | 19);
        if (fl) {
            if (inc)
                addi(sf, 21, 19, 1, 17, true);
            else
                subsi(sf, 21, 19, 1, 17);
            if (fl & fPF)
                mov(1, PFR, 21);
        }
        return;
    }
    int a = rd(d0, 19), d = dreg(d0, 21);
    if (failed)
        return;
    bool keep = (fl & fCF) && (fl & ~fCF);
    if (keep)
        w(0x1A800400 | ZR << 16 | CC << 12 | ZR << 5 | 23); // x23 = C
    bool z = fl & (fZF | fSF | fOF);
    if (sz >= 32) {
        if (inc)
            addi(sf, d, a, 1, 17, z);
        else if (z)
            subsi(sf, d, a, 1, 17);
        else
            addi(sf, d, a, -1, 17);
    } else if (!z)
        addi(0, d, a, inc ? 1 : -1, 17);
    else {
        movi(20, 1);
        lsl(0, 22, a, 32 - sz);
        if (inc)
            adds(0, 22, 22, 20, 32 - sz);
        else
            subs(0, 22, 22, 20, 32 - sz);
        lsr(0, d, 22, 32 - sz);
    }
    if (keep)
        rmif(23, 63, 2);
    if (fl & fPF)
        mov(1, PFR, d);
    if (d == 21)
        wr(d0, d);
}
void shift(int k) { // 0 shl 1 shr 2 sar 3 rol 4 ror
    auto &d0 = cur->o[0], &c0 = cur->o[1];
    int sz = d0.size, sf = sz == 64;
    u32 fl = need(fALL);
    int c = -1;
    if (isI(c0)) {
        c = c0.imm.value.u & (sf ? 63 : 31);
        if (c == 0) {
            if (isR(d0) && sz == 32)
                mov(0, gid(d0.reg.value), gid(d0.reg.value));
            return;
        }
    }
    int a = rd(d0, 19), d = dreg(d0, 21);
    if (failed)
        return;
    if (k == 2 && sz < 32) {
        sbfx(0, 19, a, 0, sz);
        a = 19;
    }
    if (k >= 3) {
        if (sz < 32) {
            orr(0, 19, a, a, sz);
            if (sz == 8)
                orr(0, 19, 19, 19, 16);
            a = 19;
        }
        if (c >= 0) {
            int r = k == 4 ? c : (sf ? 64 : 32) - c;
            ror(sf, d, a, r & (sf ? 63 : 31));
        } else {
            if (fl & (fCF | fOF)) {
                fail("rol cl indicateurs");
                return;
            }
            int cr = 1;
            if (k == 3) {
                sub(0, 22, ZR, 1);
                cr = 22;
            }
            rrr(0x1AC02C00, sf, d, a, cr);
        }
        if (fl & fOF) {
            fail("rol OF");
            return;
        }
        if (c >= 0 && (fl & fCF))
            setCF(d, k == 3 ? 0 : sz - 1);
        if (d == 21)
            wr(d0, d);
        return;
    }
    int s = 23;
    if (fl) {
        if (d == a)
            mov(1, 23, a);
        else
            s = a;
    }
    if (c >= 0) {
        if (k == 0)
            lsl(sf, d, a, c);
        else if (k == 1)
            lsr(sf, d, a, c);
        else
            asr(sf, d, a, c);
        if (fl) {
            if (fl & (fZF | fSF | fOF | fCF))
                nzOf(d, sz);
            if (fl & fOF) {
                if (c == 1) {
                    if (k == 1)
                        setOF(s, sz - 1);
                    else if (k == 0) {
                        eor(1, 22, s, s, 1);
                        setOF(22, sz - 1);
                    }
                } else
                    fail("OF decalage");
            }
            if (fl & fCF) {
                int bit = k == 0 ? sz - c : c - 1;
                if (bit < 0)
                    fail("CF decalage");
                else
                    setCF(s, bit);
            }
            if (fl & fPF)
                mov(1, PFR, d);
        }
    } else {
        rrr(k == 0 ? 0x1AC02000 : k == 1 ? 0x1AC02400 : 0x1AC02800, sf, d, a, 1);
        if (fl) {
            if ((fl & fOF)) {
                fail("OF decalage cl");
                return;
            }
            int cnt = gid(ZYDIS_REGISTER_RCX);
            if (d == cnt) {
                fail("decalage de cl");
                return;
            }
            u32 e;
            Bitmask(sf ? 63 : 31, 32, e);
            w(0x12000000 | e | cnt << 5 | 22);
            u32* z = p;
            w(0);
            nzOf(d, sz);
            if (fl & fPF)
                mov(1, PFR, d);
            if (fl & fCF) {
                w(0x51000400 | 22 << 5 | 22);
                rrr(k == 0 ? 0x1AC02000 : k == 1 ? 0x1AC02400 : 0x1AC02800, sf, 22, s, 22);
                setCF(22, k == 0 ? sz - 1 : 0);
            }
            *wr_(z) = 0x34000000 | (u32)(p - z) << 5 | 22;
        }
    }
    if (d == 21)
        wr(d0, d);
}
void imulFlags(int sf, int lo, int hiOrFull) { // CF = OF = overflow
    if (!need(fCF | fOF)) {
        if (need(fZF | fSF | fPF)) {
        }
        return;
    }
    if (sf)
        w(0xEB000000 | 2u << 22 | lo << 16 | 63 << 10 | hiOrFull << 5 | ZR); // cmp hi, lo, asr 63
    else
        w(0xEB20C000 | lo << 16 | hiOrFull << 5 | ZR); // cmp full, lo, sxtw
    cset(24, NE);
    rmif(24, 0, 1);
    mvn(1, 24, 24);
    rmif(24, 63, 2);
}
void one() {
    auto& I = cur->i;
    auto* o = cur->o;
    auto m = I.mnemonic;
    int c;
    u64 nx = cur->va + I.length;
    using enum ZydisMnemonic_;
    if ((c = cc(m, 0)) >= 0) {
        u64 t = nx + o[0].imm.value.s;
        if (c < 16)
            branchTo(t, 0x54000000 | c);
        else {
            parity(24);
            w((c == 16 ? 0x37000000 : 0x36000000) | 2 << 5 | 24);
            branchTo(t, 0x14000000);
        }
        return;
    }
    if ((c = cc(m, 1)) >= 0) {
        if (c < 16)
            cset(19, c);
        else {
            parity(19);
            ubfx(0, 19, 19, 0, 1);
            if (c == 16) {
                u32 e;
                Bitmask(1, 32, e);
                w(0x52000000 | e | 19 << 5 | 19);
            }
        }
        wr(o[0], 19);
        return;
    }
    if ((c = cc(m, 2)) >= 0) {
        int b = rd(o[1], 20), a = gid(o[0].reg.value), sz = o[0].size;
        if (failed)
            return;
        if (c >= 16) {
            parity(24);
            u32* z = p;
            w(0);
            if (sz == 16)
                bfi(a, b, 0, 16);
            else
                mov(1, a, b);
            *wr_(z) = (c == 16 ? 0x37000000 : 0x36000000) | (u32)(p - z) << 5 | 24;
            if (sz == 32)
                mov(0, a, a);
            return;
        }
        if (sz == 16) {
            csel(0, 21, b, a, c);
            bfi(a, 21, 0, 16);
        } else
            csel(sz == 64, a, b, a, c);
        return;
    }
    switch (m) {
    case ZYDIS_MNEMONIC_STD:
        down = true;
        return;
    case ZYDIS_MNEMONIC_CLD:
        down = false;
        return; // taken in address order
    case ZYDIS_MNEMONIC_PAUSE:
        w(0xD5033FDF); // isb: YIELD does nothing on Apple cores, this halves a spin loop's power
        return;
    case ZYDIS_MNEMONIC_NOP:
    case ZYDIS_MNEMONIC_PREFETCHNTA:
    case ZYDIS_MNEMONIC_PREFETCHT0:
    case ZYDIS_MNEMONIC_PREFETCHT1:
    case ZYDIS_MNEMONIC_PREFETCHT2:
    case ZYDIS_MNEMONIC_PREFETCHW:
        return;
    case ZYDIS_MNEMONIC_MFENCE:
    case ZYDIS_MNEMONIC_SFENCE:
    case ZYDIS_MNEMONIC_LFENCE:
        w(0xD5033BBF);
        return;
    case ZYDIS_MNEMONIC_MOV: {
        int sz = o[0].size;
        if (isR(o[0]) && ZydisRegisterGetClass(o[0].reg.value) == ZYDIS_REGCLASS_SEGMENT) {
            fail("mov segment");
            return;
        }
        if (isR(o[1]) && ZydisRegisterGetClass(o[1].reg.value) == ZYDIS_REGCLASS_SEGMENT) {
            fail("mov segment");
            return;
        }
        if (isR(o[0]) && sz >= 32) {
            int d = gid(o[0].reg.value);
            if (isI(o[1]))
                movi(d, sz == 64 ? o[1].imm.value.u : (u32)o[1].imm.value.u);
            else if (isM(o[1]))
                ldst(addr(o[1], lg(sz)), lg(sz), 1, d);
            else
                mov(sz == 64, d, gid(o[1].reg.value));
            return;
        }
        if (isM(o[0]) && isI(o[1]) &&
            (o[1].imm.value.u & (sz == 64 ? ~0ull : (1ull << sz) - 1)) == 0) {
            wr(o[0], ZR);
            return;
        }
        int s;
        if (isI(o[1])) {
            movi(19, o[1].imm.value.s);
            s = 19;
        } else if (isR(o[1]) && !isHi(o[1].reg.value))
            s = gid(o[1].reg.value);
        else
            s = rd(o[1], 19);
        if (!failed)
            wr(o[0], s);
        return;
    }
    case ZYDIS_MNEMONIC_LEA: {
        int sz = o[0].size;
        if (sz == 16) {
            ea(19, o[1]);
            if (!failed)
                wr(o[0], 19);
            return;
        }
        if (I.address_width == 32) {
            fail("lea 32");
            return;
        }
        ea(gid(o[0].reg.value), o[1], sz == 64);
        return;
    }
    case ZYDIS_MNEMONIC_MOVZX: {
        int d = dreg(o[0], 21), l = lg(o[1].size);
        if (isM(o[1]))
            ldst(addr(o[1], l), l, 1, d);
        else
            ubfx(0, d, gid(o[1].reg.value), isHi(o[1].reg.value) ? 8 : 0, o[1].size);
        if (d == 21 && !failed)
            wr(o[0], d);
        return;
    }
    case ZYDIS_MNEMONIC_MOVSX:
    case ZYDIS_MNEMONIC_MOVSXD: {
        int d = dreg(o[0], 21), l = lg(o[1].size), sf = o[0].size == 64;
        if (l == 2 && !sf) {
            fail("movsxd 32");
            return;
        }
        if (isM(o[1]))
            ldst(addr(o[1], l), l, sf ? 2 : 3, d);
        else
            sbfx(sf, d, gid(o[1].reg.value), isHi(o[1].reg.value) ? 8 : 0, o[1].size);
        if (d == 21 && !failed)
            wr(o[0], d);
        return;
    }
    case ZYDIS_MNEMONIC_ADD:
        alu(0);
        return;
    case ZYDIS_MNEMONIC_OR:
        alu(1);
        return;
    case ZYDIS_MNEMONIC_ADC:
        alu(2);
        return;
    case ZYDIS_MNEMONIC_SBB:
        alu(3);
        return;
    case ZYDIS_MNEMONIC_AND:
        alu(4);
        return;
    case ZYDIS_MNEMONIC_SUB:
        alu(5);
        return;
    case ZYDIS_MNEMONIC_XOR:
        alu(6);
        return;
    case ZYDIS_MNEMONIC_CMP:
        alu(7);
        return;
    case ZYDIS_MNEMONIC_TEST:
        alu(8);
        return;
    case ZYDIS_MNEMONIC_INC:
        incdec(true);
        return;
    case ZYDIS_MNEMONIC_DEC:
        incdec(false);
        return;
    case ZYDIS_MNEMONIC_SHL:
        shift(0);
        return;
    case ZYDIS_MNEMONIC_SHR:
        shift(1);
        return;
    case ZYDIS_MNEMONIC_SAR:
        shift(2);
        return;
    case ZYDIS_MNEMONIC_ROL:
        shift(3);
        return;
    case ZYDIS_MNEMONIC_ROR:
        shift(4);
        return;
    case ZYDIS_MNEMONIC_NOT: {
        int a = rd(o[0], 19), d = dreg(o[0], 21);
        if (failed)
            return;
        mvn(o[0].size == 64, d, a);
        if (d == 21)
            wr(o[0], d);
        return;
    }
    case ZYDIS_MNEMONIC_NEG: {
        int sz = o[0].size, sf = sz == 64, a = rd(o[0], 19), d = dreg(o[0], 21);
        if (failed)
            return;
        if (sz >= 32)
            subs(sf, d, ZR, a);
        else {
            subs(0, 22, ZR, a, 32 - sz);
            lsr(0, d, 22, 32 - sz);
        }
        if (need(fPF))
            mov(1, PFR, d);
        if (d == 21)
            wr(o[0], d);
        return;
    }
    case ZYDIS_MNEMONIC_IMUL: {
        int sz = o[0].size, sf = sz == 64;
        if (need(fZF | fSF | fPF)) {
            fail("imul indicateurs");
            return;
        }
        if (I.operand_count_visible == 1) {
            if (sz < 32) {
                fail("imul 8/16");
                return;
            }
            int b = rd(o[0], 20);
            if (failed)
                return;
            if (sf) {
                w(0x9B407C00 | b << 16 | 0 << 5 | 22);
                w(0x9B007C00 | b << 16 | 0 << 5 | 0);
                mov(1, 2, 22);
                imulFlags(1, 0, 2);
            } else {
                w(0x9B207C00 | b << 16 | 0 << 5 | 22);
                mov(0, 0, 22);
                lsr(1, 2, 22, 32);
                imulFlags(0, 0, 22);
            }
            return;
        }
        int a, b;
        auto& sa = I.operand_count_visible == 3 ? o[1] : o[0];
        auto& sb = I.operand_count_visible == 3 ? o[2] : o[1];
        if (sz == 16) {
            a = rd(sa, 19);
            b = rd(sb, 20, 16);
            if (failed)
                return;
            if (need(fCF | fOF)) {
                fail("imul 16");
                return;
            }
            w(0x1B007C00 | b << 16 | a << 5 | 21);
            wr(o[0], 21);
            return;
        }
        a = rd(sa, 19);
        if (isI(sb)) {
            movi(20, sf ? sb.imm.value.s : (u32)sb.imm.value.s);
            b = 20;
        } else
            b = rd(sb, 20);
        if (failed)
            return;
        int d = gid(o[0].reg.value);
        if (!need(fCF | fOF)) {
            w(0x1B007C00 | (u32)sf << 31 | b << 16 | a << 5 | d);
            return;
        }
        if (sf) {
            w(0x9B407C00 | b << 16 | a << 5 | 22);
            w(0x9B007C00 | b << 16 | a << 5 | d);
        } else {
            w(0x9B207C00 | b << 16 | a << 5 | 22);
            mov(0, d, 22);
        }
        imulFlags(sf, d, 22);
        return;
    }
    case ZYDIS_MNEMONIC_MUL: {
        int sz = o[0].size;
        if (sz < 32 || need(fZF | fSF | fPF)) {
            fail("mul");
            return;
        }
        int b = rd(o[0], 20);
        if (failed)
            return;
        if (sz == 64) {
            w(0x9BC07C00 | b << 16 | 0 << 5 | 22);
            w(0x9B007C00 | b << 16 | 0 << 5 | 0);
            mov(1, 2, 22);
        } else {
            w(0x9BA07C00 | b << 16 | 0 << 5 | 22);
            mov(0, 0, 22);
            lsr(1, 2, 22, 32);
        }
        if (need(fCF | fOF)) { // both: the high half is not zero
            ands(1, ZR, 2, 2);
            cset(23, NE);
            setCF(23, 0);
            setOF(23, 0);
        }
        return;
    }
    case ZYDIS_MNEMONIC_DIV:
    case ZYDIS_MNEMONIC_IDIV: {
        int sz = o[0].size;
        bool s = m == ZYDIS_MNEMONIC_IDIV;
        if (sz < 32) {
            fail("div 8/16");
            return;
        }
        int b = rd(o[0], 20);
        if (failed)
            return;
        u32 op = s ? 0x9AC00C00 : 0x9AC00800;
        Ins* q = prev();
        bool ext = q && (s ? q->i.mnemonic == (sz == 64 ? ZYDIS_MNEMONIC_CQO : ZYDIS_MNEMONIC_CDQ)
                           : q->i.mnemonic == ZYDIS_MNEMONIC_XOR && isR(q->o[0]) && isR(q->o[1]) &&
                                 q->o[0].size >= 32 && gid(q->o[0].reg.value) == 2 &&
                                 gid(q->o[1].reg.value) == 2);
        if (ext && b != 2) { // the high half is only an extension: one plain division
            int sf = sz == 64;
            u32 S = (u32)sf << 31;
            w(0x35000000 | S | 2 << 5 | b);
            w(0xD4200020);
            w((op & 0x7fffffff) | S | b << 16 | 0 << 5 | 23);
            w(0x1B008000 | S | b << 16 | 0 << 10 | 23 << 5 | 2);
            mov(sf, 0, 23);
            return;
        }
        if (sz == 32) {
            orr(1, 21, ZR, 0);
            bfi(21, 2, 32, 32);
            if (s)
                sbfx(1, 22, b, 0, 32);
            else
                mov(0, 22, b);
            w(0xB5000000 | 2 << 5 | 22);
            w(0xD4200020);
            w(op | 22 << 16 | 21 << 5 | 23);
            w(0x9B008000 | 22 << 16 | 21 << 10 | 23 << 5 | 24);
            mov(0, 0, 23);
            mov(0, 2, 24);
        } else { // the 128 bit dividend must be a plain extension of rax
            if (s) {
                eor(1, 21, 2, 0, 63, 2);
            } else
                mov(1, 21, 2);
            w(0xB4000000 | 2 << 5 | 21);
            w(0xD4200040);
            w(0xB5000000 | 2 << 5 | b);
            w(0xD4200020);
            w(op | b << 16 | 0 << 5 | 23);
            w(0x9B008000 | b << 16 | 0 << 10 | 23 << 5 | 2);
            mov(1, 0, 23);
        }
        return;
    }
    case ZYDIS_MNEMONIC_CDQ:
        asr(0, 2, 0, 31);
        return;
    case ZYDIS_MNEMONIC_CQO:
        asr(1, 2, 0, 63);
        return;
    case ZYDIS_MNEMONIC_CDQE:
        sbfx(1, 0, 0, 0, 32);
        return;
    case ZYDIS_MNEMONIC_CWDE:
        sbfx(0, 0, 0, 0, 16);
        return;
    case ZYDIS_MNEMONIC_CBW:
        sbfx(0, 21, 0, 0, 8);
        bfi(0, 21, 0, 16);
        return;
    case ZYDIS_MNEMONIC_CWD:
        sbfx(0, 21, 0, 15, 1);
        bfi(2, 21, 0, 16);
        return;
    case ZYDIS_MNEMONIC_PUSH: {
        if (o[0].size != 64 && !isI(o[0])) {
            fail("push 16");
            return;
        }
        int r;
        if (isI(o[0])) {
            movi(19, o[0].imm.value.s);
            r = 19;
        } else
            r = rd(o[0], 19);
        if (failed)
            return;
        if (r == 4) {
            mov(1, 19, 4);
            r = 19;
        }
        w(0xF81F8C00 | 4 << 5 | r);
        return;
    }
    case ZYDIS_MNEMONIC_POP: {
        if (o[0].size != 64 || isM(o[0])) {
            fail("pop");
            return;
        }
        int r = gid(o[0].reg.value);
        if (r == 4) {
            fail("pop rsp");
            return;
        }
        w(0xF8408400 | 4 << 5 | r);
        return;
    }
    case ZYDIS_MNEMONIC_LEAVE:
        mov(1, 4, 5);
        w(0xF8408400 | 4 << 5 | 5);
        return;
    case ZYDIS_MNEMONIC_XCHG: {
        int sz = o[0].size;
        if (isM(o[0]) || isM(o[1])) {
            auto& mm = isM(o[0]) ? o[0] : o[1];
            auto& r = isM(o[0]) ? o[1] : o[0];
            int v = rd(r, 20);
            ea(16, mm);
            if (failed)
                return;
            w((u32)lg(sz) << 30 | 0x38E08000 | v << 16 | 16 << 5 | 19);
            wr(r, 19);
            return;
        }
        int a = rd(o[0], 19), b = rd(o[1], 20);
        mov(1, 21, a);
        mov(1, 22, b);
        wr(o[0], 22);
        wr(o[1], 21);
        return;
    }
    case ZYDIS_MNEMONIC_XADD: {
        int sz = o[0].size, sf = sz == 64;
        if (!isM(o[0]) || (sz < 32 && need(fALL))) {
            fail("xadd");
            return;
        }
        int b = rd(o[1], 20);
        ea(16, o[0]);
        if (failed)
            return;
        w((u32)lg(sz) << 30 | 0x38E00000 | b << 16 | 16 << 5 | 19);
        if (need(fALL)) {
            adds(sf, 21, 19, b);
            if (need(fCF))
                cfinv();
            if (need(fPF))
                mov(1, PFR, 21);
        }
        wr(o[1], 19);
        return;
    }
    case ZYDIS_MNEMONIC_CMPXCHG: {
        int sz = o[0].size, sf = sz == 64;
        if (!isM(o[0]) || (sz < 32 && need(fSF | fOF | fPF))) {
            fail("cmpxchg");
            return;
        }
        int b = rd(o[1], 20);
        ea(16, o[0]);
        if (failed)
            return;
        if (sz < 32)
            ubfx(0, 22, 0, 0, sz);
        else
            mov(sf, 22, 0);
        mov(1, 19, 22);
        w((u32)lg(sz) << 30 | 0x08E0FC00 | 19 << 16 | 16 << 5 | b);
        subs(sf, 21, 22, 19);
        if (need(fPF))
            mov(1, PFR, 21);
        // rax is only written when the compare fails
        if (sz >= 32)
            csel(1, 0, 0, 19, EQ);
        else
            bfi(0, 19, 0, sz);
        return;
    }
    case ZYDIS_MNEMONIC_CMPXCHG16B:
        ea(16, o[0]);
        if (failed)
            return;
        mov(1, 20, 0);
        mov(1, 21, 2);
        mov(1, 22, 3);
        mov(1, 23, 1);
        w(0x4860FC00 | 20 << 16 | 16 << 5 | 22); // caspal
        eor(1, 19, 20, 0);
        eor(1, 24, 21, 2);
        orr(1, 19, 19, 24);
        mov(1, 0, 20); // the value found: rdx:rax itself when they were equal
        mov(1, 2, 21);
        if (need(fZF)) { // the other flags stay: ZF is bit 6 of clz, set for zero alone
            w(0xDAC01000 | 19 << 5 | 24);
            rmif(24, 4, 4);
        }
        return;
    case ZYDIS_MNEMONIC_BSWAP: {
        int r = gid(o[0].reg.value);
        if (o[0].size == 64)
            w(0xDAC00C00 | r << 5 | r);
        else
            w(0x5AC00800 | r << 5 | r);
        return;
    }
    case ZYDIS_MNEMONIC_MOVBE: {
        int sz = o[0].size;
        int s = rd(o[1], 19);
        if (failed)
            return;
        if (sz == 64)
            w(0xDAC00C00 | s << 5 | 21);
        else if (sz == 32)
            w(0x5AC00800 | s << 5 | 21);
        else
            w(0x5AC00400 | s << 5 | 21);
        wr(o[0], 21);
        return;
    }
    case ZYDIS_MNEMONIC_POPCNT:
    case ZYDIS_MNEMONIC_LZCNT:
    case ZYDIS_MNEMONIC_TZCNT: {
        int sz = o[0].size, sf = sz == 64;
        if (sz < 32) {
            fail("popcnt 16");
            return;
        }
        int s = rd(o[1], 19), d = gid(o[0].reg.value);
        if (failed)
            return;
        if (need(fALL)) {
            if (m == ZYDIS_MNEMONIC_POPCNT ? need(fCF | fSF | fOF | fPF)
                                           : need(fSF | fOF | fPF | fCF)) {
                fail("lzcnt indicateurs");
                return;
            }
        }
        w((m == ZYDIS_MNEMONIC_POPCNT  ? 0x5AC01C00
           : m == ZYDIS_MNEMONIC_LZCNT ? 0x5AC01000
                                       : 0x5AC01800) |
          (u32)sf << 31 | s << 5 | d);
        if (need(fZF))
            ands(sf, ZR, d, d);
        return;
    }
    case ZYDIS_MNEMONIC_BSF:
    case ZYDIS_MNEMONIC_BSR: {
        int sz = o[0].size, sf = sz == 64;
        if (sz < 32 || need(fCF | fSF | fOF | fPF)) {
            fail("bsf");
            return;
        }
        int s = rd(o[1], 19), d = gid(o[0].reg.value);
        if (failed)
            return;
        if (m == ZYDIS_MNEMONIC_BSF)
            w(0x5AC01800 | (u32)sf << 31 | s << 5 | 21);
        else {
            w(0x5AC01000 | (u32)sf << 31 | s << 5 | 21);
            movi(22, sz - 1);
            sub(sf, 21, 22, 21);
        }
        ands(sf, ZR, s, s);
        csel(1, d, d, 21, EQ);
        return;
    }
    case ZYDIS_MNEMONIC_ANDN: {
        int sf = o[0].size == 64, a = rd(o[1], 19), b = rd(o[2], 20), d = gid(o[0].reg.value);
        if (failed)
            return;
        bic(sf, d, b, a);
        logicFlags(d, o[0].size);
        return;
    }
    case ZYDIS_MNEMONIC_BLSR:
    case ZYDIS_MNEMONIC_BLSI: {
        int sf = o[0].size == 64, a = rd(o[1], 19), d = gid(o[0].reg.value);
        if (failed || need(fCF | fPF)) {
            fail("bls");
            return;
        }
        if (m == ZYDIS_MNEMONIC_BLSR) {
            addi(sf, 21, a, -1, 17);
            and_(sf, d, a, 21);
        } else {
            sub(sf, 21, ZR, a);
            and_(sf, d, a, 21);
        }
        logicFlags(d, o[0].size);
        return;
    }
    case ZYDIS_MNEMONIC_SHLD:
    case ZYDIS_MNEMONIC_SHRD: {
        int sz = o[0].size, sf = sz == 64;
        if (sz >= 32 && !isI(o[2]) && !need(fALL)) { // by cl, flags dead
            const bool left = m == ZYDIS_MNEMONIC_SHLD;
            int a = rd(o[0], 19), b = rd(o[1], 20), d = dreg(o[0], 21);
            if (failed)
                return;
            // One bit, then ~cl more: right for a count of 0 too, where size - 0 would shift by 0.
            mvn(0, 22, gid(ZYDIS_REGISTER_RCX));
            if (left)
                lsr(sf, 23, b, 1);
            else
                lsl(sf, 23, b, 1);
            rrr(left ? 0x1AC02400 : 0x1AC02000, sf, 23, 23, 22);
            rrr(left ? 0x1AC02000 : 0x1AC02400, sf, 24, a, gid(ZYDIS_REGISTER_RCX));
            orr(sf, d, 24, 23);
            if (d == 21)
                wr(o[0], d);
            return;
        }
        if (sz < 32 || !isI(o[2]) || need(fCF | fOF | fPF)) {
            fail("shld");
            return;
        }
        int c = o[2].imm.value.u & (sz - 1);
        if (!c)
            return;
        int a = rd(o[0], 19), b = rd(o[1], 20), d = dreg(o[0], 21);
        if (failed)
            return;
        if (m == ZYDIS_MNEMONIC_SHLD)
            extr(sf, d, a, b, sz - c);
        else
            extr(sf, d, b, a, c);
        logicFlags(d, sz);
        if (d == 21)
            wr(o[0], d);
        return;
    }
    case ZYDIS_MNEMONIC_BT:
    case ZYDIS_MNEMONIC_BTS:
    case ZYDIS_MNEMONIC_BTR:
    case ZYDIS_MNEMONIC_BTC: {
        int sz = o[0].size, sf = sz == 64;
        if (sz < 32 || (isM(o[0]) && !isI(o[1])) || (I.attributes & ZYDIS_ATTRIB_HAS_LOCK)) {
            fail("bt memoire");
            return;
        }
        int a = rd(o[0], 19), d = dreg(o[0], 21);
        if (failed)
            return;
        mov(1, 23, a);
        int n;
        if (isI(o[1])) {
            movi(20, o[1].imm.value.u & (sz - 1));
            n = 20;
        } else
            n = gid(o[1].reg.value);
        if (m != ZYDIS_MNEMONIC_BT) {
            movi(22, 1);
            rrr(0x1AC02000, sf, 22, 22, n);
        }
        if (need(fCF)) {
            rrr(0x1AC02400, sf, 24, a, n);
            mvn(1, 24, 24);
        }
        if (m == ZYDIS_MNEMONIC_BTS)
            orr(sf, d, 23, 22);
        else if (m == ZYDIS_MNEMONIC_BTR)
            bic(sf, d, 23, 22);
        else if (m == ZYDIS_MNEMONIC_BTC)
            eor(sf, d, 23, 22);
        if (need(fCF))
            rmif(24, 63, 2);
        if (m != ZYDIS_MNEMONIC_BT && d == 21)
            wr(o[0], d);
        return;
    }
    case ZYDIS_MNEMONIC_BEXTR: {
        int sf = o[0].size == 64, a = rd(o[1], 19), n = gid(o[2].reg.value),
            d = gid(o[0].reg.value);
        if (failed)
            return;
        if (need(fCF | fSF | fPF)) {
            fail("bextr");
            return;
        }
        // start = n[7:0], len = n[15:8]; both saturate
        mov(sf, 21, a);
        ubfx(0, 22, n, 0, 8);
        ubfx(0, 23, n, 8, 8);
        rrr(0x9AC02400, 0, 21, 21, 22);
        lsr(0, 24, 22, 6);
        w(0x34000000 | 2 << 5 | 24);
        movi(21, 0);
        movi(24, -1);
        rrr(0x9AC02000, 0, 24, 24, 23);
        lsr(0, 22, 23, 6);
        w(0x34000000 | 2 << 5 | 22);
        movi(24, 0);
        w(0x8A200000 | 24 << 16 | 21 << 5 | d);
        if (!sf)
            mov(0, d, d);
        if (need(fZF | fOF))
            nzOf(d, o[0].size);
        return;
    }
    case ZYDIS_MNEMONIC_MOVSB:
    case ZYDIS_MNEMONIC_MOVSW:
    case ZYDIS_MNEMONIC_MOVSD:
    case ZYDIS_MNEMONIC_MOVSQ:
    case ZYDIS_MNEMONIC_STOSB:
    case ZYDIS_MNEMONIC_STOSW:
    case ZYDIS_MNEMONIC_STOSD:
    case ZYDIS_MNEMONIC_STOSQ: {
        if (I.meta.category != ZYDIS_CATEGORY_STRINGOP) {
            fail("movsd sse");
            return;
        }
        bool mv = m == ZYDIS_MNEMONIC_MOVSB || m == ZYDIS_MNEMONIC_MOVSW ||
                  m == ZYDIS_MNEMONIC_MOVSD || m == ZYDIS_MNEMONIC_MOVSQ;
        int l = (m == ZYDIS_MNEMONIC_MOVSB || m == ZYDIS_MNEMONIC_STOSB)   ? 0
                : (m == ZYDIS_MNEMONIC_MOVSW || m == ZYDIS_MNEMONIC_STOSW) ? 1
                : (m == ZYDIS_MNEMONIC_MOVSD || m == ZYDIS_MNEMONIC_STOSD) ? 2
                                                                           : 3;
        bool rep =
            I.attributes & (ZYDIS_ATTRIB_HAS_REP | ZYDIS_ATTRIB_HAS_REPE | ZYDIS_ATTRIB_HAS_REPNE);
        u32 S = (u32)l << 30, n = (down ? -(1 << l) : 1 << l) & 0x1ff;
        if (rep)
            w(0xB4000000 | (mv ? 5 : 4) << 5 | 1);
        if (mv)
            w(S | 0x38400400 | n << 12 | 6 << 5 | 19);
        w(S | 0x38000400 | n << 12 | 7 << 5 | (mv ? 19 : 0));
        if (rep) {
            w(0xD1000400 | 1 << 5 | 1);
            w(0xB5000000 | (u32)((mv ? -3 : -2) & 0x7ffff) << 5 | 1);
        }
        return;
    }
    case ZYDIS_MNEMONIC_RDTSCP:
        if (allowCalls)
            w(0x2A1F03E1);
        [[fallthrough]]; // ecx = processor id 0
    case ZYDIS_MNEMONIC_RDTSC:
        if (!allowCalls) {
            fail("rdtsc");
            return;
        }
        w(0xD53BE040 | 19);
        if (soft) {
            w(0xF9400000 | (OFF_TSC / 8) << 10 | CPU << 5 | 20);
            w(0xF9400000 | (OFF_TSC / 8 + 1) << 10 | CPU << 5 | 21);
            w(0x9BC07C00 | 21 << 16 | 19 << 5 | 21);
            w(0x9B000000 | 20 << 16 | 21 << 10 | 19 << 5 | 19);
        } // guest ticks
        lsr(1, 2, 19, 32);
        mov(0, 0, 19);
        return;
    case ZYDIS_MNEMONIC_RET: {
        w(0xF8408400 | 4 << 5 | 16);
        if (isI(o[0]) && I.operand_count_visible)
            addi(1, 4, 4, o[0].imm.value.u, 17);
        exitTo(16);
        return;
    }
    case ZYDIS_MNEMONIC_CALL: {
        if (!allowCalls) {
            fail("appel");
            return;
        }
        if (isI(o[0])) {
            guestAddr(16, nx);
            w(0xF81F8C00 | 4 << 5 | 16);
            exitDirect(nx + o[0].imm.value.s);
            return;
        }
        int r = rd(o[0], 19);
        if (failed)
            return;
        mov(1, 20, r);
        guestAddr(16, nx);
        w(0xF81F8C00 | 4 << 5 | 16);
        exitTo(20);
        return;
    }
    case ZYDIS_MNEMONIC_JMP: {
        if (isI(o[0])) {
            u64 t = nx + o[0].imm.value.s;
            if (at.count(t)) {
                if (!(cur + 1 < list.data() + list.size() && cur[1].va == t))
                    branchTo(t, 0x14000000);
            } else {
                if (!allowCalls) {
                    fail("saut externe");
                    return;
                }
                exitDirect(t);
            }
            return;
        }
        if (!allowCalls) {
            fail("saut indirect");
            return;
        }
        int r = rd(o[0], 19);
        if (!failed)
            exitTo(r);
        return;
    }
    case ZYDIS_MNEMONIC_UD2:
    case ZYDIS_MNEMONIC_INT3:
    case ZYDIS_MNEMONIC_HLT:
        if (soft) {
            movi(16, cur->va | EXIT_TRAP);
            toStub();
        } else
            w(0xD4200000);
        return;
    default:
        vec();
    }
}
