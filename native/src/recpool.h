// SPDX-License-Identifier: GPL-2.0-or-later
// A few threads that run jobs for one other thread. That thread puts jobs, helps, and joins; jobs start in the order
// they were put and may finish in any.
#pragma once
#include "d1.h"
#include <pthread.h>

#define RP_THREADS 4
#define RP_JOBS 64  // waiting at most; a power of two
typedef struct {
    void (*run)(int worker, void* job);  // worker: 0..n-1, and n for the putting thread
    int n, stop, joining;
    void* job[RP_JOBS];
    u32 put, taken, done;  // counts, under m
    u64 helped;            // jobs the putting thread ran itself (its own)
    pthread_mutex_t m;
    pthread_cond_t more, idle;
    pthread_t thread[RP_THREADS];
} RecPool;

int rp_start(RecPool* p, int n, void (*run)(int worker, void* job));  // the number of threads that started
// For the one putting thread:
void rp_put(RecPool* p, void* job);
int rp_help(RecPool* p);   // runs one waiting job here; 0: none waits
void rp_join(RecPool* p);  // helps, and returns once every job put so far has finished
void rp_stop(RecPool* p);  // the same, and ends the threads
