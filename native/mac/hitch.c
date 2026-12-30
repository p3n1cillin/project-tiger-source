// SPDX-License-Identifier: GPL-2.0-or-later
// D1_HITCH=path: what every busy thread was doing around a late frame. One thread looks at the others every 2 ms and keeps the
// last second in memory; when the game's flip comes more than 25 ms after the one before, that stretch goes to the file, and
// once every 10 s an ordinary stretch to compare it with. Lines:
//   #late|#usual <ms between flips> <time s> pageins <n>    then for each thread  T <id> <cpu ms in the stretch> <name>
//   <ms from the first flip> <id> <R running, C ready but without a core, D disk or paging, W waiting> <cpu us since the last look> <where>
// where: a wait of ours and the game's callers (g+offset in the eboot), or host functions, or j<hex>: translated code, named
// afterwards with D1_GUEST_MAP. The word hitch in D1_OFF_FILE stops it.
// The GPU's work, as it comes, and one clock line a second (all in ns; GPU times are on the GPU's clock):
//   G|P <batch> <recording began> <submit began> <submit returned> <GPU start> <GPU end> <draws>    P: the present
//   S <batch> <time>   the interrupt thread saw the batch finished      K <CPU time> <GPU time>    the same moment on both clocks
#include <dlfcn.h>
#include <mach/mach.h>
#include <mach/mach_time.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

typedef uint64_t u64;
void d1_log(const char* fmt, ...);
void d1m_guest_callers(u64* out, int n);  // jit_glue.cpp
int d1m_in_jit(u64 pc);

enum { THREADS = 192, WAITS = 256, TICKS = 512, ROWS = 24, DEPTH = 6, STEP_NS = 2000000 };

// ---- waits: filled by the waiting thread
typedef struct { u64 tid; _Atomic(const char*) what; u64 ra[4]; } Wait;
static Wait g_waits[WAITS];
static atomic_int g_nwaits;
static __thread Wait* t_wait;
int d1m_hitch_on;     // the file is open
int d1m_hitch_off;    // D1_OFF_FILE
void d1m_wait_begin(const char* what) {
    if (!t_wait) {
        int i = atomic_fetch_add(&g_nwaits, 1);
        if (i >= WAITS) { atomic_store(&g_nwaits, WAITS); return; }
        pthread_threadid_np(NULL, &g_waits[i].tid);
        t_wait = &g_waits[i];
    }
    d1m_guest_callers(t_wait->ra, 4);
    atomic_store_explicit(&t_wait->what, what, memory_order_release);
}
void d1m_wait_end(void) { if (t_wait) atomic_store_explicit(&t_wait->what, NULL, memory_order_release); }

// ---- flips
static _Atomic u64 g_flip, g_flip_before, g_flips;
static u64 now(void) { return clock_gettime_nsec_np(CLOCK_UPTIME_RAW); }
void d1m_hitch_flip(void) {
    if (!d1m_hitch_on) return;
    atomic_store(&g_flip_before, atomic_load(&g_flip));
    atomic_store(&g_flip, now());
    atomic_fetch_add(&g_flips, 1);
}

// ---- the GPU's batches: added by the threads that see them end, written to the file by the recorder's thread
int d1m_gpu_clock(u64* cpu, u64* gpu);  // gpu_awake.m
typedef struct { char kind; u64 id, v[6]; } Gpu;
enum { GPUS = 4096 };
static Gpu g_gpu[GPUS];
static u64 g_gpu_w, g_gpu_r;  // under g_gpu_m
static pthread_mutex_t g_gpu_m = PTHREAD_MUTEX_INITIALIZER;
// Vulkan's period is a float: after 10 hours of uptime ticks * period is 1.5 ms off, so the frequency it came from, to the nearest kHz
u64 d1m_gpu_ns(u64 ticks, double period) { return (u64)((unsigned __int128)ticks * 1000000000u / ((u64)(1e6 / period + 0.5) * 1000)); }
u64 d1m_hitch_now(void) { return d1m_hitch_on && !d1m_hitch_off ? now() : 0; }
void d1m_hitch_gpu(char kind, u64 id, u64 rec, u64 q0, u64 q1, u64 g0, u64 g1, u64 draws) {
    if (!d1m_hitch_on || d1m_hitch_off || !rec) return;
    pthread_mutex_lock(&g_gpu_m);
    if (g_gpu_w - g_gpu_r < GPUS) g_gpu[g_gpu_w++ % GPUS] = (Gpu){kind, id, {rec, q0, q1, g0, g1, draws}};
    pthread_mutex_unlock(&g_gpu_m);
}

// ---- the other threads
typedef struct { mach_port_t port; u64 tid, cpu, seen, hot; char name[40]; Wait* wait; } Thr;
static Thr g_thr[THREADS];
static int g_nthr;
typedef struct { u64 t; int n; struct { u64 tid; uint32_t us; char st; const char* what; u64 at[DEPTH]; } r[ROWS]; } Tick;
static Tick* g_ring;
static u64 g_tick;

static int look(mach_port_t p, thread_extended_info_data_t* x) {
    mach_msg_type_number_t c = THREAD_EXTENDED_INFO_COUNT;
    return thread_info(p, THREAD_EXTENDED_INFO, (thread_info_t)x, &c) == KERN_SUCCESS;
}
static void list_threads(u64 self) {
    thread_act_array_t a;
    mach_msg_type_number_t n;
    if (task_threads(mach_task_self(), &a, &n) != KERN_SUCCESS) return;
    static Thr next[THREADS];
    int m = 0;
    for (unsigned i = 0; i < n; i++) {
        // the same thread has the same port name: what is known of it stays, and only one reference to the port is kept
        int k = 0;
        while (k < g_nthr && g_thr[k].port != a[i]) k++;
        if (k < g_nthr && m < THREADS) { next[m++] = g_thr[k]; g_thr[k].port = 0; mach_port_deallocate(mach_task_self(), a[i]); continue; }
        thread_identifier_info_data_t id;
        mach_msg_type_number_t c = THREAD_IDENTIFIER_INFO_COUNT;
        if (m >= THREADS || thread_info(a[i], THREAD_IDENTIFIER_INFO, (thread_info_t)&id, &c) != KERN_SUCCESS || id.thread_id == self) {
            mach_port_deallocate(mach_task_self(), a[i]);
            continue;
        }
        next[m] = (Thr){.port = a[i], .tid = id.thread_id};
        m++;
    }
    vm_deallocate(mach_task_self(), (vm_address_t)a, n * sizeof *a);
    for (int k = 0; k < g_nthr; k++) if (g_thr[k].port) mach_port_deallocate(mach_task_self(), g_thr[k].port);  // gone
    memcpy(g_thr, next, m * sizeof *next);
    g_nthr = m;
    int nw = atomic_load(&g_nwaits);
    for (int k = 0; k < m; k++)
        for (int i = 0; !g_thr[k].wait && i < nw && i < WAITS; i++)
            if (g_waits[i].tid == g_thr[k].tid) g_thr[k].wait = &g_waits[i];
}
static void walk(mach_port_t p, u64* at) {
    arm_thread_state64_t s;
    mach_msg_type_number_t c = ARM_THREAD_STATE64_COUNT;
    if (thread_get_state(p, ARM_THREAD_STATE64, (thread_state_t)&s, &c) != KERN_SUCCESS) return;
    at[0] = arm_thread_state64_get_pc(s);
    if (d1m_in_jit(at[0])) return;  // x29 is not a frame there
    at[1] = arm_thread_state64_get_lr(s);
    u64 fp = arm_thread_state64_get_fp(s);
    for (int i = 2; i < DEPTH && fp && !(fp & 7); i++) {
        u64 f[2];
        mach_vm_size_t got;
        extern kern_return_t mach_vm_read_overwrite(vm_map_read_t, mach_vm_address_t, mach_vm_size_t, mach_vm_address_t, mach_vm_size_t*);
        if (mach_vm_read_overwrite(mach_task_self(), fp, 16, (mach_vm_address_t)f, &got) != KERN_SUCCESS) break;
        at[i] = f[1];
        if (f[0] <= fp) break;
        fp = f[0];
    }
}
static void sample(u64 t, int all) {
    Tick* k = &g_ring[g_tick % TICKS];
    k->t = t;
    k->n = 0;
    for (int i = 0; i < g_nthr; i++) {
        Thr* h = &g_thr[i];
        if (!all && t > h->hot) continue;
        thread_extended_info_data_t x;
        if (!look(h->port, &x)) continue;
        u64 cpu = x.pth_user_time + x.pth_system_time, d = h->seen ? cpu - h->cpu : 0;
        if (all && !h->name[0] && x.pth_name[0]) snprintf(h->name, sizeof h->name, "%s", x.pth_name);
        if (d > 200000) h->hot = t + 1000000000ull;
        h->cpu = cpu;
        h->seen = t;
        if (t > h->hot || k->n == ROWS) continue;
        typeof(&k->r[0]) r = &k->r[k->n++];
        memset(r, 0, sizeof *r);
        r->tid = h->tid;
        r->us = (uint32_t)(d / 1000);
        r->st = x.pth_run_state == TH_STATE_RUNNING ? (d < 100000 ? 'C' : 'R') : x.pth_run_state == TH_STATE_UNINTERRUPTIBLE ? 'D' : 'W';
        if (r->st == 'W' && h->wait && (r->what = atomic_load_explicit(&h->wait->what, memory_order_acquire))) { memcpy(r->at, h->wait->ra, sizeof h->wait->ra); continue; }
        walk(h->port, r->at);
    }
    __atomic_store_n(&g_tick, g_tick + 1, __ATOMIC_RELEASE);
}

// ---- the file
static FILE* g_out;
static void where(u64 pc) {
    static struct { u64 pc; char s[56]; } names[4096];
    if (d1m_in_jit(pc)) { fprintf(g_out, " j%llx", pc); return; }
    unsigned i = (unsigned)((pc >> 2) * 2654435761u) % 4096;
    if (names[i].pc != pc) {
        Dl_info d;
        names[i].pc = pc;
        if (dladdr((void*)pc, &d) && d.dli_sname) snprintf(names[i].s, sizeof names[i].s, "%.44s+%llx", d.dli_sname, pc - (u64)d.dli_saddr);
        else snprintf(names[i].s, sizeof names[i].s, "%llx", pc);
    }
    fprintf(g_out, " %s", names[i].s);
}
static u64 pageins(void) {
    task_events_info_data_t e;
    mach_msg_type_number_t c = TASK_EVENTS_INFO_COUNT;
    return task_info(mach_task_self(), TASK_EVENTS_INFO, (task_info_t)&e, &c) ? 0 : (u64)(unsigned)e.pageins;
}
static void dump(const char* kind, u64 a, u64 b, u64 paged) {
    fprintf(g_out, "#%s %.1f %.3f pageins %llu\n", kind, (b - a) / 1e6, b / 1e9, paged);
    u64 first = g_tick > TICKS ? g_tick - TICKS : 0, from = a > 6000000 ? a - 6000000 : 0;
    u64 cpu[THREADS] = {0};
    for (u64 k = first; k < g_tick; k++) {
        Tick* t = &g_ring[k % TICKS];
        if (t->t <= a || t->t > b + STEP_NS) continue;
        for (int j = 0; j < t->n; j++)
            for (int i = 0; i < g_nthr; i++) if (g_thr[i].tid == t->r[j].tid) { cpu[i] += t->r[j].us; break; }
    }
    for (int i = 0; i < g_nthr; i++) if (cpu[i]) fprintf(g_out, "T %llu %.2f %s\n", g_thr[i].tid, cpu[i] / 1e3, g_thr[i].name[0] ? g_thr[i].name : "?");
    for (u64 k = first; k < g_tick; k++) {
        Tick* t = &g_ring[k % TICKS];
        if (t->t < from || t->t > b + STEP_NS) continue;
        for (int j = 0; j < t->n; j++) {
            fprintf(g_out, "%.1f %llu %c %u", ((double)t->t - (double)a) / 1e6, t->r[j].tid, t->r[j].st, t->r[j].us);
            if (t->r[j].what) {
                fprintf(g_out, " %s", t->r[j].what);
                for (int i = 0; i < 4 && t->r[j].at[i]; i++) fprintf(g_out, " g+%llx", t->r[j].at[i]);
            } else for (int i = 0; i < DEPTH && t->r[j].at[i]; i++) where(t->r[j].at[i]);
            fputc('\n', g_out);
        }
    }
    fflush(g_out);
}

static void gpu_lines(void) {
    u64 c, g;
    if (d1m_gpu_clock(&c, &g)) fprintf(g_out, "K %llu %llu\n", c, g);
    pthread_mutex_lock(&g_gpu_m);
    u64 r = g_gpu_r, w = g_gpu_w;
    pthread_mutex_unlock(&g_gpu_m);
    for (; r < w; r++) {  // only this thread frees entries: those below w stay as they are
        Gpu* x = &g_gpu[r % GPUS];
        if (x->kind == 'S') fprintf(g_out, "S %llu %llu\n", x->id, x->v[0]);
        else fprintf(g_out, "%c %llu %llu %llu %llu %llu %llu %llu\n", x->kind, x->id, x->v[0], x->v[1], x->v[2], x->v[3], x->v[4], x->v[5]);
    }
    pthread_mutex_lock(&g_gpu_m);
    g_gpu_r = w;
    pthread_mutex_unlock(&g_gpu_m);
}

static void* hitch_thread(void* arg) {
    (void)arg;
    pthread_setname_np("d1 hitch");
    pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0);
    u64 self, flips = 0, usual = 0, paged = pageins(), late = 0, t0 = now(), cpu0 = 0, said = t0, slow = 0;
    pthread_threadid_np(NULL, &self);
    mach_timebase_info_data_t tb;
    mach_timebase_info(&tb);
    int was_off = 0;
    for (u64 n = 0;; n++) {
        mach_wait_until(mach_absolute_time() + (u64)STEP_NS * tb.denom / tb.numer);
        if (d1m_hitch_off) { usleep(200000); was_off = 1; continue; }
        u64 t = now();
        if (was_off) { was_off = 0; flips = atomic_load(&g_flips); for (int i = 0; i < g_nthr; i++) g_thr[i].seen = 0; }
        if (n % 500 == 0) list_threads(self);
        if (n % 500 == 250) gpu_lines();
        if (t - t0 > 4 * STEP_NS) slow++;
        t0 = t;
        sample(t, n % 25 == 0);
        u64 f = atomic_load(&g_flips);
        if (f != flips) {
            u64 b = atomic_load(&g_flip), a = atomic_load(&g_flip_before), gap = a ? b - a : 0;
            int first = !flips;
            flips = f;
            if (!first && gap > 25000000ull && gap < 700000000ull && late < 1500) { u64 p = pageins(); dump("late", a, b, p - paged); paged = p; late++; }
            else if (!first && t - usual > 10000000000ull && gap < 20000000ull) { u64 p = pageins(); dump("usual", a, b, p - paged); paged = p; usual = t; }
        }
        if (t - said > 10000000000ull) {
            u64 cpu = clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID);
            d1_log("[hitch] %llu late frames kept so far; this measure: %.1f%% of a core, %llu looks came late", late, (cpu - cpu0) * 100.0 / (t - said), slow);
            cpu0 = cpu; said = t; slow = 0;
        }
    }
    return NULL;
}
void d1m_hitch_start(void) {
    const char* e = getenv("D1_HITCH");
    if (!e || !*e) return;
    if (!(g_out = fopen(e, "w")) || !(g_ring = calloc(TICKS, sizeof *g_ring))) { d1_log("[hitch] cannot write %s", e); return; }
    setvbuf(g_out, NULL, _IOFBF, 1 << 18);
    d1m_hitch_on = 1;
    pthread_t t;
    if (!pthread_create(&t, NULL, hitch_thread, NULL)) pthread_detach(t);
    d1_log("[hitch] frames later than 25 ms go to %s", e);
}
