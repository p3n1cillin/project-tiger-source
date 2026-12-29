// SPDX-License-Identifier: GPL-2.0-or-later
// See recpool.h. A job is some hundred microseconds of work, so one lock for all of it costs nothing.
#define _GNU_SOURCE
#include "recpool.h"
#include <string.h>

static void rp_run(RecPool* p, int worker) {  // with m held and a job waiting
    void* job = p->job[p->taken++ % RP_JOBS];
    pthread_mutex_unlock(&p->m);
    p->run(worker, job);
    pthread_mutex_lock(&p->m);
    if (++p->done == p->put && p->joining) pthread_cond_signal(&p->idle);
}

static void* rp_main(void* arg) {
    RecPool* p = arg;
    pthread_setname_np(pthread_self(), "d1 GPU record");
    pthread_mutex_lock(&p->m);
    int worker = p->n++;
    pthread_cond_signal(&p->idle);  // rp_start waits for the number
    for (;;) {
        while (p->taken == p->put && !p->stop) pthread_cond_wait(&p->more, &p->m);
        if (p->taken == p->put) break;
        rp_run(p, worker);
    }
    pthread_mutex_unlock(&p->m);
    return NULL;
}

int rp_start(RecPool* p, int n, void (*run)(int, void*)) {
    memset(p, 0, sizeof *p);
    p->run = run;
    pthread_mutex_init(&p->m, NULL);
    pthread_cond_init(&p->more, NULL);
    pthread_cond_init(&p->idle, NULL);
    int started = 0;
    while (started < n && started < RP_THREADS && !pthread_create(&p->thread[started], NULL, rp_main, p)) started++;
    pthread_mutex_lock(&p->m);
    while (p->n < started) pthread_cond_wait(&p->idle, &p->m);
    pthread_mutex_unlock(&p->m);
    return started;
}

int rp_help(RecPool* p) {
    pthread_mutex_lock(&p->m);
    int any = p->taken != p->put;
    if (any) { p->helped++; rp_run(p, p->n); }
    pthread_mutex_unlock(&p->m);
    return any;
}

void rp_put(RecPool* p, void* job) {
    pthread_mutex_lock(&p->m);
    while (p->put - p->taken == RP_JOBS) { p->helped++; rp_run(p, p->n); }
    p->job[p->put++ % RP_JOBS] = job;
    pthread_cond_signal(&p->more);
    pthread_mutex_unlock(&p->m);
}

void rp_join(RecPool* p) {
    pthread_mutex_lock(&p->m);
    while (p->taken != p->put) { p->helped++; rp_run(p, p->n); }
    p->joining = 1;
    while (p->done != p->put) pthread_cond_wait(&p->idle, &p->m);
    p->joining = 0;
    pthread_mutex_unlock(&p->m);
}

void rp_stop(RecPool* p) {
    rp_join(p);
    pthread_mutex_lock(&p->m);
    p->stop = 1;
    pthread_cond_broadcast(&p->more);
    pthread_mutex_unlock(&p->m);
    for (int i = 0; i < p->n; i++) pthread_join(p->thread[i], NULL);
    p->n = 0;
}
