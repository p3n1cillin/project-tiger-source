// SPDX-License-Identifier: GPL-2.0-or-later
// d1native on Apple Silicon: the Linux calls of mac_compat.h.
#include "mac_compat.h"
#undef pthread_setname_np
#undef pthread_cond_timedwait
#undef mmap
#undef mprotect
#undef munmap
#undef readlink
#undef dlopen
#undef socket
#include <errno.h>
#include <fcntl.h>
#include <pthread/qos.h>
#include <mach-o/dyld.h>
#include <mach-o/getsect.h>
#include <mach/mach.h>
#include <mach/mach_time.h>
#include <mach/mach_vm.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/epoll.h>
#include <sys/event.h>
#include <sys/syscall.h>

// A plain thread ranks with the shader compilers and whatever else the Mac runs. Those a frame waits for go above, by their
// name, which each of them gives itself at its start (D1_THREAD_CLASS=0: all alike, as before).
static void class_by_name(const char* name) {
    static const char* const frame[] = {"Game:Main", "job #", "d1 GPU", "d1:vblank", "AK::EventManager"};
    static const char* const soon[] = {"async_job", "ASYNC_", "FILE ASYNC", "SceFiosIO", "AK::IOThread", "d1 pipelines"};
    static int on = -1;
    if (on < 0) { const char* e = getenv("D1_THREAD_CLASS"); on = !(e && *e == '0'); }
    if (!on) return;
    for (size_t i = 0; i < sizeof frame / sizeof *frame; i++)
        if (!strncmp(name, frame[i], strlen(frame[i]))) { pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0); return; }
    for (size_t i = 0; i < sizeof soon / sizeof *soon; i++)
        if (!strncmp(name, soon[i], strlen(soon[i]))) { pthread_set_qos_class_self_np(QOS_CLASS_USER_INITIATED, 0); return; }
}
int d1m_setname(pthread_t t, const char* name) {
    if (!pthread_equal(t, pthread_self())) return 0;
    class_by_name(name);
    return pthread_setname_np(name);
}
int d1m_gettid(void) { uint64_t id = 0; pthread_threadid_np(NULL, &id); return (int)id; }

static int64_t ns_until(clockid_t c, const struct timespec* t) {
    struct timespec now;
    clock_gettime(c, &now);
    return (int64_t)(t->tv_sec - now.tv_sec) * 1000000000 + (t->tv_nsec - now.tv_nsec);
}
int d1m_clock_nanosleep(clockid_t c, int flags, const struct timespec* t, struct timespec* left) {
    (void)left;
    int64_t ns = flags & TIMER_ABSTIME ? ns_until(c, t) : (int64_t)t->tv_sec * 1000000000 + t->tv_nsec;
    static mach_timebase_info_data_t tb;
    if (!tb.denom) mach_timebase_info(&tb);
    if (ns <= 0) return 0;
    // macOS ends a wait late, by a part of its length: 1 ms for 16 even at the best setting (exact_timers). So most of it
    // is slept first, then what is left, which comes out a few microseconds late.
    uint64_t end = mach_absolute_time() + (uint64_t)ns * tb.denom / tb.numer, fine = 200000ull * tb.denom / tb.numer;
    for (uint64_t now; (now = mach_absolute_time()) < end;) mach_wait_until(end - now > fine ? end - (end - now) / 12 : end);
    return 0;
}
int d1m_cond_timedwait(pthread_cond_t* c, pthread_mutex_t* m, const struct timespec* until) {
    if (until->tv_sec >= 1000000000) return pthread_cond_timedwait(c, m, until);
    int64_t ns = ns_until(CLOCK_MONOTONIC, until);
    if (ns < 0) ns = 0;
    struct timespec rel = {ns / 1000000000, ns % 1000000000};
    return pthread_cond_timedwait_relative_np(c, m, &rel);
}

#define PAGE 0x3FFFull
// 0x400000000 to 0x800000000 is the game's: its code, the translator behind it (guest_cpu.h) and its memory, under
// D1_GPU_VA_LIMIT. macOS keeps the range for its shared libraries' data and lets a fixed map have it. It is taken before
// anything else can be, under a tag that says "free".
#define GAME_BASE 0x400000000ull
#define GAME_END 0x800000000ull
#define FREE_TAG 240
static void* give_back(uint64_t at, size_t len) {
    return mmap((void*)at, len, PROT_NONE, MAP_PRIVATE | MAP_ANON | MAP_FIXED | MAP_NORESERVE, VM_MAKE_TAG(FREE_TAG), 0);
}
// By default a wait of 16 ms ends up to 4 ms late, to wake the CPU less often: at 60 images a second that is a missed
// one, and the pacer gives up. D1_EXACT_TIMERS=0 leaves it so.
__attribute__((constructor)) static void exact_timers(void) {
    const char* e = getenv("D1_EXACT_TIMERS");
    if (e && !strcmp(e, "0")) return;
    struct task_qos_policy q = {LATENCY_QOS_TIER_0, THROUGHPUT_QOS_TIER_0};
    task_policy_set(mach_task_self(), TASK_BASE_QOS_POLICY, (task_policy_t)&q, TASK_QOS_POLICY_COUNT);
}
__attribute__((constructor)) static void take_range(void) {
    signal(SIGPIPE, SIG_IGN);  // a connection the other side closed is an error to report, not the end of the game
    if (give_back(GAME_BASE, GAME_END - GAME_BASE) == MAP_FAILED) { perror("d1native: cannot reserve the game's addresses"); _exit(1); }
}
static int in_range(uint64_t at, size_t len) { return at >= GAME_BASE && at < GAME_END && len <= GAME_END - at; }
static int is_free(uint64_t at, size_t len) {
    for (mach_vm_address_t a = at; a < at + len;) {
        mach_vm_address_t r = a;
        mach_vm_size_t size;
        vm_region_submap_info_data_64_t in;
        mach_msg_type_number_t n = VM_REGION_SUBMAP_INFO_COUNT_64;
        natural_t depth = 0;
        if (mach_vm_region_recurse(mach_task_self(), &r, &size, &depth, (vm_region_recurse_info_t)&in, &n)) return 0;
        if (r > a || in.user_tag != FREE_TAG) return 0;
        a = r + size;
    }
    return 1;
}
void* d1m_mmap(void* at, size_t len, int prot, int flags, int fd, off_t off) {
    prot &= ~PROT_EXEC;
    if (flags & MAP_FIXED_NOREPLACE) {
        static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
        size_t whole = (len + PAGE) & ~PAGE;
        if (((uint64_t)at & PAGE) || !in_range((uint64_t)at, whole)) { errno = EEXIST; return MAP_FAILED; }
        pthread_mutex_lock(&m);
        void* p = MAP_FAILED;
        if (is_free((uint64_t)at, whole)) p = mmap(at, len, prot, (flags & ~MAP_FIXED_NOREPLACE) | MAP_FIXED, fd, off);
        else errno = EEXIST;
        pthread_mutex_unlock(&m);
        return p;
    }
    return mmap(at, len, prot, flags, fd, off);
}
int d1m_munmap(void* at, size_t len) {
    len = (len + PAGE) & ~PAGE;
    if (!in_range((uint64_t)at, len)) return munmap(at, len);
    return give_back((uint64_t)at, len) == MAP_FAILED ? -1 : 0;
}
int d1m_mprotect(void* at, size_t len, int prot) {
    uint64_t a = (uint64_t)at & ~PAGE, e = ((uint64_t)at + len + PAGE) & ~PAGE;
    return mprotect((void*)a, e - a, prot & ~PROT_EXEC);
}
ssize_t d1m_vm_readv(pid_t pid, const struct iovec* to, unsigned long nto, const struct iovec* from, unsigned long nfrom, unsigned long flags) {
    (void)pid; (void)nto; (void)nfrom; (void)flags;
    mach_vm_size_t got = 0;
    if (mach_vm_read_overwrite(mach_task_self(), (mach_vm_address_t)from->iov_base, from->iov_len, (mach_vm_address_t)to->iov_base, &got)) { errno = EFAULT; return -1; }
    return (ssize_t)got;
}

ssize_t d1m_readlink(const char* path, char* out, size_t n) {
    char full[4096];
    int fd;
    if (!strcmp(path, "/proc/self/exe")) {
        char raw[4096];
        uint32_t size = sizeof raw;
        if (_NSGetExecutablePath(raw, &size) || !realpath(raw, full)) return -1;
    } else if (sscanf(path, "/proc/self/fd/%d", &fd) == 1) {
        if (fcntl(fd, F_GETPATH, full) == -1) return -1;
    } else {
        return readlink(path, out, n);
    }
    size_t l = strlen(full);
    if (l > n) l = n;
    memcpy(out, full, l);
    return (ssize_t)l;
}

// Both formats end each record with the name; the game's (FreeBSD 9) is always the shorter one, so all of them fit.
long d1m_getdents(int fd, void* buf, unsigned long n) {
    struct rec { uint64_t ino, off; uint16_t reclen, namlen; uint8_t type; char name[]; } __attribute__((packed));
    static __thread uint8_t tmp[65536] __attribute__((aligned(8)));
    off_t base = 0;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    long got = syscall(SYS_getdirentries64, fd, tmp, n < sizeof tmp ? n : sizeof tmp, &base);
#pragma clang diagnostic pop
    if (got < 0) return -1;
    uint8_t* o = buf;
    for (long pos = 0; pos < got;) {
        const struct rec* d = (const struct rec*)(tmp + pos);
        uint32_t ino = (uint32_t)d->ino;
        uint16_t len = d->namlen > 255 ? 255 : d->namlen, rec = (uint16_t)((8 + len + 1 + 7) & ~7);
        if (!d->reclen) break;
        memset(o, 0, rec);
        memcpy(o, &ino, 4);
        memcpy(o + 4, &rec, 2);
        o[6] = d->type;
        o[7] = (uint8_t)len;
        memcpy(o + 8, d->name, len);
        o += rec;
        pos += d->reclen;
    }
    return (long)(o - (uint8_t*)buf);
}

// Beside the program first (a release carries its own), then Homebrew's.
void* d1m_dlopen(const char* name, int mode) {
    // Beside the program first, then Homebrew's. OpenSSL 3 lies in a folder of its own where Homebrew's current one is OpenSSL 4;
    // either has what hle_net.c calls.
    static const struct { const char *linux_name, *file[3]; } known[] = {
        {"libSDL3.so", {"libSDL3.dylib"}},
        {"libvulkan.so", {"libvulkan.1.dylib"}},
        {"libssl.so", {"libssl.3.dylib", "../opt/openssl@3/lib/libssl.3.dylib", "libssl.4.dylib"}},
    };
    for (unsigned i = 0; i < sizeof known / sizeof *known; i++) {
        if (strncmp(name, known[i].linux_name, strlen(known[i].linux_name))) continue;
        char dir[4096], path[4200];
        ssize_t l = d1m_readlink("/proc/self/exe", dir, sizeof dir - 1);
        dir[l > 0 ? l : 0] = 0;
        char* cut = strrchr(dir, '/');
        if (cut) *cut = 0;
        const char* const at[] = {dir, "/opt/homebrew/lib", "/usr/local/lib"};
        for (int k = 0; k < 3; k++)
            for (int f = 0; f < 3 && known[i].file[f]; f++) {
                snprintf(path, sizeof path, "%s/%s", at[k], known[i].file[f]);
                void* h = dlopen(path, mode);
                if (h) return h;
            }
        return NULL;
    }
    return dlopen(name, mode);
}

extern const struct mach_header_64 _mh_execute_header;
int d1m_host_where(uint64_t addr, char* buf, size_t n) {
    static unsigned long size;
    uint64_t base = (uint64_t)&_mh_execute_header;
    if (!size && !getsegmentdata(&_mh_execute_header, "__TEXT", &size)) return 0;
    if (addr < base || addr >= base + size) return 0;
    Dl_info in;
    if (dladdr((void*)addr, &in) && in.dli_sname) snprintf(buf, n, "d1native %s+0x%llx", in.dli_sname, (unsigned long long)(addr - (uint64_t)in.dli_saddr));
    else snprintf(buf, n, "d1native+0x%llx", (unsigned long long)(addr - base));
    return 1;
}

static int ready(int fd, int flags, int stream) {
    if (fd < 0) return fd;
    int on = 1;
    fcntl(fd, F_SETFD, FD_CLOEXEC);
    if (flags & SOCK_NONBLOCK) fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) | O_NONBLOCK);
    if (stream) setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &on, sizeof on);
    return fd;
}
int d1m_socket(int family, int type, int proto) {
    int t = type & ~(SOCK_CLOEXEC | SOCK_NONBLOCK);
    return ready(socket(family, t, proto), type, t == SOCK_STREAM);
}
int d1m_accept4(int s, struct sockaddr* a, socklen_t* n, int flags) { return ready(accept(s, a, n), flags, 1); }

int epoll_create1(int flags) { (void)flags; int q = kqueue(); if (q >= 0) fcntl(q, F_SETFD, FD_CLOEXEC); return q; }
int epoll_ctl(int ep, int op, int fd, struct epoll_event* ev) {
    struct kevent k;
    uint32_t want = op == EPOLL_CTL_DEL ? 0 : ev->events;
    static const struct { int16_t filter; uint32_t bit; } f[] = {{EVFILT_READ, EPOLLIN}, {EVFILT_WRITE, EPOLLOUT}};
    if (fcntl(fd, F_GETFD) == -1) return -1;
    for (int i = 0; i < 2; i++) {
        EV_SET(&k, fd, f[i].filter, want & f[i].bit ? EV_ADD : EV_DELETE, 0, 0, NULL);
        if (kevent(ep, &k, 1, NULL, 0, NULL) && want & f[i].bit) return -1;
    }
    return 0;
}
int epoll_wait(int ep, struct epoll_event* ev, int max, int ms) {
    struct kevent k[64];
    struct timespec t = {ms / 1000, (ms % 1000) * 1000000L};
    int n = kevent(ep, NULL, 0, k, max < 64 ? max : 64, ms < 0 ? NULL : &t), out = 0;
    if (n < 0) return -1;
    for (int i = 0; i < n; i++) {
        uint32_t e = k[i].filter == EVFILT_READ ? EPOLLIN : EPOLLOUT;
        if (k[i].flags & EV_EOF) e |= k[i].fflags ? EPOLLERR | EPOLLHUP : k[i].filter == EVFILT_WRITE ? EPOLLHUP : EPOLLRDHUP;
        int at = 0;
        while (at < out && ev[at].data.fd != (int)k[i].ident) at++;  // one record for a socket, as epoll gives
        if (at == out) { ev[out].events = 0; ev[out].data.u64 = 0; ev[out++].data.fd = (int)k[i].ident; }
        ev[at].events |= e;
    }
    return out;
}
