// SPDX-License-Identifier: GPL-2.0-or-later
// jit_glue.cpp, mac_sys.c and bots_port.c, for loader.c, detour.c, hle_system.c and d1bots.c.
#pragma once
#include "d1.h"
u64 d1m_stub_bridge(u64 index);
u64 d1m_trace_bridge(const void* fn, u64 index);
void* d1m_va_list(int named);
void d1m_run_main(u64 entry, const void* params, const void* exit_func) __attribute__((noreturn));
u8* d1m_stack(void);  // in a detour: the game's rsp
void d1m_detour(u64 site, void (*cb)(u64* regs, float* ymm));
void d1m_jne_off(u64 site, const int* off);
const char* d1m_patch_code(u64 addr, const void* bytes, u64 n);  // NULL: done
void d1m_code_room(u64* at, u64* len);
int d1m_bots_lend(int on);
int d1m_fault(int sig, void* uctx);
void d1m_fault_log(void* uctx);
u64 d1m_fault_regs(void* uctx, u64** regs);
int d1m_host_where(u64 addr, char* buf, size_t n);
