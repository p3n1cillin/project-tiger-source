// SPDX-License-Identifier: GPL-2.0-or-later
// jit_glue.cpp and mac_sys.c, for loader.c, detour.c and hle_system.c.
#pragma once
#include "d1.h"
u64 d1m_stub_bridge(u64 index);
u64 d1m_trace_bridge(const void* fn, u64 index);
void* d1m_va_list(int named);
void d1m_run_main(u64 entry, const void* params, const void* exit_func) __attribute__((noreturn));
void d1m_detour(u64 site, void (*cb)(u64* regs, float* ymm));
void d1m_jne_off(u64 site, const int* off);
int d1m_fault(int sig, void* uctx);
void d1m_fault_log(void* uctx);
u64 d1m_fault_regs(void* uctx, u64** regs);
int d1m_host_where(u64 addr, char* buf, size_t n);
