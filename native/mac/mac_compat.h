// SPDX-License-Identifier: GPL-2.0-or-later
// d1native on Apple Silicon: included before every C source (Makefile). Gives the Linux calls the sources use their
// macOS counterparts, and the crossings between ARM64 host code and the game's x86-64 code (jit_glue.cpp).
#pragma once
#define _DARWIN_C_SOURCE 1
#define _XOPEN_SOURCE 700
#include <dlfcn.h>
#include <pthread.h>
#include <stdint.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/uio.h>
#include <time.h>
#include <ucontext.h>
#include <unistd.h>

// ---- threads and time
int d1m_setname(pthread_t t, const char* name);
#define pthread_setname_np(t, n) d1m_setname(t, n)
int d1m_gettid(void);
#define gettid d1m_gettid
#define TIMER_ABSTIME 1
int d1m_clock_nanosleep(clockid_t c, int flags, const struct timespec* t, struct timespec* left);
#define clock_nanosleep d1m_clock_nanosleep
// macOS' condition variables only know the wall clock: a deadline too early for it is one of CLOCK_MONOTONIC
#define pthread_condattr_setclock(a, c) ((void)(a), (void)(c), 0)
int d1m_cond_timedwait(pthread_cond_t* c, pthread_mutex_t* m, const struct timespec* until);
#define pthread_cond_timedwait d1m_cond_timedwait

// ---- memory: 16 KiB pages, and the game's code is read by the translator, never run
#define MAP_FIXED_NOREPLACE 0x100000
#define MADV_HUGEPAGE MADV_NORMAL
void* d1m_mmap(void* at, size_t len, int prot, int flags, int fd, off_t off);
int d1m_munmap(void* at, size_t len);
int d1m_mprotect(void* at, size_t len, int prot);
#define mmap d1m_mmap
#define mprotect d1m_mprotect
#define munmap d1m_munmap
ssize_t d1m_vm_readv(pid_t pid, const struct iovec* to, unsigned long nto, const struct iovec* from, unsigned long nfrom, unsigned long flags);
#define process_vm_readv d1m_vm_readv

// ---- files
#define st_atim st_atimespec
#define st_mtim st_mtimespec
#define st_ctim st_ctimespec
ssize_t d1m_readlink(const char* path, char* out, size_t n);  // knows /proc/self/exe and /proc/self/fd/N
#define readlink d1m_readlink
long d1m_getdents(int fd, void* buf, unsigned long n);  // the game's records; -1 and errno
void* d1m_dlopen(const char* name, int mode);           // knows the libraries by their Linux names
#define dlopen d1m_dlopen

// ---- sockets
#define SOCK_CLOEXEC 0x10000000
#define SOCK_NONBLOCK 0x20000000
int d1m_socket(int family, int type, int proto);
int d1m_accept4(int s, struct sockaddr* a, socklen_t* n, int flags);
#define socket d1m_socket
#define accept4 d1m_accept4

// ---- the game's code
#define D1M_WINDOW 0x400000000ull  // guest_cpu.h: WindowBase
uint64_t d1m_bridge(const void* fn, const char* name);  // the address the game calls to reach a host function
uint64_t d1m_call(uint64_t fn, const uint64_t* ints, int ni, const double* floats, int nf, double* fr);
uint64_t d1m_caller(void);  // where the game called the host function that runs now
#define __builtin_return_address(n) ((void*)(uintptr_t)d1m_caller())
#define __builtin_ia32_pause() __asm__ volatile("yield")
#define __builtin_ia32_rdtsc() d1m_rdtsc()
uint64_t d1m_rdtsc(void);

typedef struct { uint64_t v; double d; int fp; } D1mArg;
static inline D1mArg d1m_arg(const void* p, size_t n, int fp) {
    D1mArg a = {0, 0, fp};
    memcpy(fp ? (void*)&a.d : (void*)&a.v, p, n);
    return a;
}
static inline uint64_t d1m_call_args(uint64_t fn, const D1mArg* a, int n, double* fr) {
    uint64_t i[16];
    double f[16];
    int ni = 0, nf = 0;
    for (int k = 0; k < n; k++) if (a[k].fp) f[nf++] = a[k].d; else i[ni++] = a[k].v;
    return d1m_call(fn, i, ni, f, nf, fr);
}
#define D1M_A(x) ({ __typeof__((x) + 0) x_ = (x); d1m_arg(&x_, sizeof x_, _Generic(x_, float: 1, double: 1, default: 0)); })
#define D1M_1(x) D1M_A(x)
#define D1M_2(x, ...) D1M_A(x), D1M_1(__VA_ARGS__)
#define D1M_3(x, ...) D1M_A(x), D1M_2(__VA_ARGS__)
#define D1M_4(x, ...) D1M_A(x), D1M_3(__VA_ARGS__)
#define D1M_5(x, ...) D1M_A(x), D1M_4(__VA_ARGS__)
#define D1M_6(x, ...) D1M_A(x), D1M_5(__VA_ARGS__)
#define D1M_7(x, ...) D1M_A(x), D1M_6(__VA_ARGS__)
#define D1M_8(x, ...) D1M_A(x), D1M_7(__VA_ARGS__)
#define D1M_9(x, ...) D1M_A(x), D1M_8(__VA_ARGS__)
#define D1M_10(x, ...) D1M_A(x), D1M_9(__VA_ARGS__)
#define D1M_PICK(_1, _2, _3, _4, _5, _6, _7, _8, _9, _10, N, ...) N
#define D1M_ARGS(...) __VA_OPT__(D1M_PICK(__VA_ARGS__, D1M_10, D1M_9, D1M_8, D1M_7, D1M_6, D1M_5, D1M_4, D1M_3, D1M_2, D1M_1)(__VA_ARGS__))
static inline float d1m_f32(double d) { float f; memcpy(&f, &d, 4); return f; }
