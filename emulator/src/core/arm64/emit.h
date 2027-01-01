// SPDX-FileCopyrightText: Copyright 2026 shadPS4 Emulator Project
// SPDX-License-Identifier: GPL-2.0-or-later

// Minimal ARM64 encoder for the prototype translator.
#pragma once
#include <bit>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>
#include "common/types.h"
namespace Core::Arm64 {
enum Cond { EQ, NE, CS, CC, MI, PL, VS, VC, HI, LS, GE, LT, GT, LE, AL };
constexpr int ZR = 31;

struct Emit {
    u32* p{};            // write cursor
    s64 writeOffset = 0; // writable alias - address the code runs at
    void w(u32 v) {
        *wr_(p++) = v;
    }
    u32* wr_(u32* at) const {
        return (u32*)((u8*)at + writeOffset);
    }
    static bool Bitmask(u64 v, int bits, u32& enc) {
        if (bits == 32) {
            v &= 0xffffffff;
            v |= v << 32;
        }
        if (v == 0 || v == ~0ull)
            return false;
        int size = 64;
        while (size > 2) {
            int h = size / 2;
            u64 m = (1ull << h) - 1;
            if ((v & m) != ((v >> h) & m))
                break;
            size = h;
        }
        u64 mask = size == 64 ? ~0ull : (1ull << size) - 1;
        v &= mask;
        int ones = std::popcount(v);
        for (int r = 0; r < size; r++) {
            u64 base = ones == 64 ? ~0ull : (1ull << ones) - 1;
            u64 rot = r ? ((base >> r) | (base << (size - r))) & mask : base;
            if (rot == v) {
                u32 n = size == 64, imms = ((~(size * 2 - 1)) & 0x3f) | (ones - 1);
                if (size == 64)
                    imms = ones - 1;
                enc = n << 22 | r << 16 | (imms & 0x3f) << 10;
                return true;
            }
        }
        return false;
    }
    // sf: 1 = 64 bit
    void rrr(u32 op, int sf, int d, int n, int m, int sh = 0, int type = 0) {
        w(op | (u32)sf << 31 | type << 22 | m << 16 | sh << 10 | n << 5 | d);
    }
    void add(int sf, int d, int n, int m, int sh = 0, int t = 0) {
        rrr(0x0B000000, sf, d, n, m, sh, t);
    }
    void adds(int sf, int d, int n, int m, int sh = 0) {
        rrr(0x2B000000, sf, d, n, m, sh);
    }
    void sub(int sf, int d, int n, int m, int sh = 0) {
        rrr(0x4B000000, sf, d, n, m, sh);
    }
    void subs(int sf, int d, int n, int m, int sh = 0) {
        rrr(0x6B000000, sf, d, n, m, sh);
    }
    void and_(int sf, int d, int n, int m) {
        rrr(0x0A000000, sf, d, n, m);
    }
    void bic(int sf, int d, int n, int m) {
        rrr(0x0A200000, sf, d, n, m);
    }
    void orr(int sf, int d, int n, int m, int sh = 0) {
        rrr(0x2A000000, sf, d, n, m, sh);
    }
    void eor(int sf, int d, int n, int m, int sh = 0, int t = 0) {
        rrr(0x4A000000, sf, d, n, m, sh, t);
    }
    void mvn(int sf, int d, int m) {
        rrr(0x2A200000, sf, d, ZR, m);
    }
    void ands(int sf, int d, int n, int m) {
        rrr(0x6A000000, sf, d, n, m);
    }
    void mov(int sf, int d, int m) {
        if (d != m || !sf)
            orr(sf, d, ZR, m);
    }
    void movi(int d, u64 v) {
        u32 e;
        if (v >> 32 == 0 && ((~v & 0xffffffff) >> 16) == 0) {
            w(0x12800000 | (u32)(~v & 0xffff) << 5 | d);
            return;
        }
        if ((~v >> 16) == 0) {
            w(0x92800000 | (u32)(~v & 0xffff) << 5 | d);
            return;
        }
        if (__builtin_popcountll(v) > 1 && Bitmask(v, 64, e) && (v >> 16)) {
            w(0xB2000000 | e | ZR << 5 | d);
            return;
        }
        bool first = true;
        for (int i = 0; i < 4; i++) {
            u32 h = (v >> (16 * i)) & 0xffff;
            if (!h && !(first && i == 3)) {
                if (!(v == 0 && i == 0))
                    continue;
            }
            w((first ? 0xD2800000 : 0xF2800000) | i << 21 | h << 5 | d);
            first = false;
            if (v == 0)
                return;
        }
    }
    // add/sub immediate; t = temporary register for wide immediates
    void addi(int sf, int d, int n, s64 imm, int t, bool setf = false) {
        bool neg = imm < 0;
        u64 a = neg ? -(u64)imm : imm;
        if (a < 4096) {
            w((neg ? 0x51000000 : 0x11000000) | (u32)setf << 29 | (u32)sf << 31 | (u32)a << 10 |
              n << 5 | d);
            return;
        }
        if (!setf && a < 0x1000000 && !(a & 0xfff)) {
            w((neg ? 0x51400000 : 0x11400000) | (u32)sf << 31 | (u32)(a >> 12) << 10 | n << 5 | d);
            return;
        }
        movi(t, imm);
        if (setf)
            adds(sf, d, n, t);
        else
            add(sf, d, n, t);
    }
    void subsi(int sf, int d, int n, s64 imm, int t) { // sets flags exactly like x86 cmp/sub
        if (imm >= 0 && imm < 4096) {
            w(0x71000000 | (u32)sf << 31 | (u32)imm << 10 | n << 5 | d);
            return;
        }
        if (imm < 0 && imm > -4096) {
            w(0x31000000 | (u32)sf << 31 | (u32)-imm << 10 | n << 5 | d);
            return;
        }
        movi(t, sf ? imm : (u32)imm);
        subs(sf, d, n, t);
    }
    void bfm(u32 op, int sf, int d, int n, int r, int s) {
        w(op | (u32)sf << 31 | sf << 22 | r << 16 | s << 10 | n << 5 | d);
    }
    void ubfx(int sf, int d, int n, int lsb, int wd) {
        bfm(0x53000000, sf, d, n, lsb, lsb + wd - 1);
    }
    void sbfx(int sf, int d, int n, int lsb, int wd) {
        bfm(0x13000000, sf, d, n, lsb, lsb + wd - 1);
    }
    void bfi(int d, int n, int lsb, int wd) {
        bfm(0x33000000, 1, d, n, (64 - lsb) & 63, wd - 1);
    }
    void lsl(int sf, int d, int n, int c) {
        int b = sf ? 64 : 32;
        bfm(0x53000000, sf, d, n, (b - c) & (b - 1), b - 1 - c);
    }
    void lsr(int sf, int d, int n, int c) {
        bfm(0x53000000, sf, d, n, c, sf ? 63 : 31);
    }
    void asr(int sf, int d, int n, int c) {
        bfm(0x13000000, sf, d, n, c, sf ? 63 : 31);
    }
    void ror(int sf, int d, int n, int c) {
        w(0x13800000 | (u32)sf << 31 | sf << 22 | n << 16 | c << 10 | n << 5 | d);
    }
    void extr(int sf, int d, int n, int m, int c) {
        w(0x13800000 | (u32)sf << 31 | sf << 22 | m << 16 | c << 10 | n << 5 | d);
    }
    void csel(int sf, int d, int n, int m, int c) {
        w(0x1A800000 | (u32)sf << 31 | m << 16 | c << 12 | n << 5 | d);
    }
    void cset(int d, int c) {
        w(0x1A800400 | ZR << 16 | (c ^ 1) << 12 | ZR << 5 | d);
    }
    void rmif(int n, int lsb, int mask) {
        w(0xBA000400 | (lsb & 63) << 15 | n << 5 | mask);
    }
    void cfinv() {
        w(0xD500401F);
    }
    void axflag() {
        w(0xD500405F);
    }
    void vvv(u32 op, int d, int n, int m = 0) {
        w(op | m << 16 | n << 5 | d);
    }
    void vmov(int d, int n) {
        if (d != n)
            vvv(0x4EA01C00, d, n, n);
    }
    void vzero(int d) {
        w(0x6F00E400 | d);
    }
    void ins(int d, int di, int n, int si) {
        w(0x6E000400 | (di << 3 | 4) << 16 | (si << 2) << 11 | n << 5 | d);
    } // .s
    void insd(int d, int di, int n, int si) {
        w(0x6E000400 | (di << 4 | 8) << 16 | (si << 3) << 11 | n << 5 | d);
    } // .d
    void dup(int d, int n, int i) {
        w(0x4E000400 | (i << 3 | 4) << 16 | n << 5 | d);
    }
};
} // namespace Core::Arm64
