// SPDX-License-Identifier: GPL-2.0-or-later
// Standalone synthetic test; no SDL library, device or guest is required.
#define _GNU_SOURCE
#ifdef NDEBUG
#error This standalone regression requires assertions; compile with -UNDEBUG.
#endif
#include <assert.h>
#include <pthread.h>
#include <stdatomic.h>
#include <unistd.h>

static _Thread_local int watching_close;
static atomic_int close_attempt;
static pthread_mutex_t* watched;
static int observed_lock(pthread_mutex_t* lock) {
    if (watching_close && lock == watched) atomic_store(&close_attempt, 1);
    return pthread_mutex_lock(lock);
}
#define pthread_mutex_lock observed_lock
#include "../src/hle_av.c"
#undef pthread_mutex_lock

D1Settings g_set = {.volume = 100};
void d1_log(const char* fmt, ...) { (void)fmt; }

static int stream[3], opened, h1, h2;
static atomic_int entered, release_queue, other_done, destroyed, close_done;
static s16 pcm = 8192;

static void* fake_open(u32 device, const SdlSpec* spec, void* cb, void* ctx) {
    assert(opened < 3);
    return &stream[opened++];
}
static bool fake_put(void* s, const void* pcm_f, int bytes) {
    assert(bytes == sizeof(float));
    assert(*(const float*)pcm_f == (s == &stream[0] ? 0.125f : 0.25f));
    return true;
}
static int fake_queue(void* s) {
    if (s == &stream[0]) {
        atomic_store(&entered, 1);
        while (!atomic_load(&release_queue)) usleep(1000);
        assert(!atomic_load(&destroyed));
    }
    return 0;
}
static void fake_destroy(void* s) {
    if (s == &stream[0]) assert(atomic_load(&release_queue));
    atomic_fetch_add(&destroyed, 1);
}
static void* first(void* arg) { sceAudioOutOutput(h1, &pcm); return NULL; }
static void* second(void* arg) { sceAudioOutOutput(h2, &pcm); atomic_store(&other_done, 1); return NULL; }
static void* closer(void* arg) {
    watching_close = 1;
    sceAudioOutClose(h1);
    atomic_store(&close_done, 1);
    return NULL;
}
int main(void) {
    alarm(8); // Bound every wait, including joins, if a lock regresses.
    sdl_audio = 1;
    aSDL_OpenAudioDeviceStream = fake_open;
    aSDL_PutAudioStreamData = fake_put;
    aSDL_GetAudioStreamQueued = fake_queue;
    aSDL_DestroyAudioStream = fake_destroy;
    h1 = sceAudioOutOpen(0, 0, 0, 1, 48000, 0);
    h2 = sceAudioOutOpen(0, 0, 0, 1, 48000, 0);
    assert(h1 > 0 && h2 > 0 && h1 != h2);
    watched = &slot_lock[h1];
    s32 gain[8] = {16384};
    sceAudioOutSetVolume(h1, 1, gain);
    pthread_t a, b, c;
    assert(!pthread_create(&a, NULL, first, NULL));
    while (!atomic_load(&entered)) usleep(1000);
    assert(!pthread_create(&c, NULL, closer, NULL));
    while (!atomic_load(&close_attempt)) usleep(1000);
    assert(!pthread_create(&b, NULL, second, NULL));
    while (!atomic_load(&other_done)) usleep(1000);
    assert(!atomic_load(&close_done) && !atomic_load(&destroyed));
    atomic_store(&release_queue, 1);
    assert(!pthread_join(a, NULL) && !pthread_join(b, NULL) && !pthread_join(c, NULL));
    sceAudioOutClose(h1);
    assert(atomic_load(&destroyed) == 1);
    assert(sceAudioOutOpen(0, 0, 0, 1, 48000, 0) == h1);
    sceAudioOutOutput(h1, &pcm); // Reopened port must have the default gain.
    sceAudioOutClose(h1);
    sceAudioOutClose(h2);
    assert(opened == 3 && atomic_load(&destroyed) == 3);
    puts("audio_port_lifetime_test: PASS");
    return 0;
}
