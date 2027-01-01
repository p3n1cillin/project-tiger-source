// SPDX-License-Identifier: GPL-2.0-or-later
// Lab libraries: who writes this address? watch(api, address, bytes) logs the code address (image offset in the game's executable)
// and the callers of every write to it, a debugger's watchpoint without a debugger: the page is read-only, a write faults, runs once
// with the page open and is looked at. Other threads' writes in that moment are missed, and the game is slower while it runs.
#pragma once
#ifndef _GNU_SOURCE
#define _GNU_SOURCE
#endif
#include <signal.h>
#include <string.h>
#include <sys/mman.h>
#include <ucontext.h>

#include "d1lab.h"

static struct { const D1LabApi* api; u64 at, len, page; int left; struct sigaction segv, trap; u8 was[64]; } g_watch;
static __thread u64 g_step;

static void watch_page(int prot) { mprotect((void*)g_watch.page, 0x2000, prot); }

static void watch_segv(int sig, siginfo_t* si, void* c) {
    u64 a = (u64)si->si_addr;
    ucontext_t* u = c;
    if (g_watch.left > 0 && a >= g_watch.page && a < g_watch.page + 0x2000 && (u->uc_mcontext.gregs[REG_ERR] & 2)) {
        g_step = u->uc_mcontext.gregs[REG_RIP];
        memcpy(g_watch.was, (void*)g_watch.at, g_watch.len);
        watch_page(PROT_READ | PROT_WRITE);
        u->uc_mcontext.gregs[REG_EFL] |= 0x100;  // one instruction
        return;
    }
    if (a >= g_watch.page && a < g_watch.page + 0x2000) { watch_page(PROT_READ | PROT_WRITE); return; }
    if (g_watch.segv.sa_flags & SA_SIGINFO) g_watch.segv.sa_sigaction(sig, si, c);
}

static void watch_trap(int sig, siginfo_t* si, void* c) {
    ucontext_t* u = c;
    if (!g_step) { if (g_watch.trap.sa_flags & SA_SIGINFO) g_watch.trap.sa_sigaction(sig, si, c); return; }
    u64 rip = g_step, *bp = (u64*)u->uc_mcontext.gregs[REG_RBP], up[4] = {0};
    g_step = 0;
    u->uc_mcontext.gregs[REG_EFL] &= ~0x100ll;
    if (memcmp(g_watch.was, (void*)g_watch.at, g_watch.len)) {
        for (int i = 0; i < 4 && g_watch.api->valid((u64)bp, 16) && !((u64)bp & 7); i++) { up[i] = bp[1] - D1_EBOOT; bp = (u64*)bp[0]; }
        g_watch.left--;
        g_watch.api->log("[lab] watch: written by %llx, called from %llx %llx %llx %llx, rsi %llx rdi %llx", rip - D1_EBOOT, up[0], up[1], up[2], up[3],
                         (u64)u->uc_mcontext.gregs[REG_RSI], (u64)u->uc_mcontext.gregs[REG_RDI]);
    }
    if (g_watch.left > 0) watch_page(PROT_READ);
}

// Call it from lab_tick or a hook, once per load of the library. `writes`: how many to log, then the page is open again.
static __attribute__((unused)) void watch(const D1LabApi* api, u64 at, u64 len, int writes) {
    struct sigaction s = {0};
    g_watch.api = api; g_watch.at = at; g_watch.len = len < 64 ? len : 64; g_watch.page = at & ~0xfffull; g_watch.left = writes;
    s.sa_flags = SA_SIGINFO | SA_NODEFER | SA_ONSTACK;
    s.sa_sigaction = watch_segv; sigaction(SIGSEGV, &s, &g_watch.segv);
    s.sa_sigaction = watch_trap; sigaction(SIGTRAP, &s, &g_watch.trap);
    api->log("[lab] watching %llx, %llu bytes", at, g_watch.len);
    watch_page(PROT_READ);
}
