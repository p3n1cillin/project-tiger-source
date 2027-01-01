// SPDX-License-Identifier: GPL-2.0-or-later
// Link the real SDL loader to an in-memory symbol lookup. No SDL or window is opened.
#define _GNU_SOURCE
#include <assert.h>
#ifdef NDEBUG
#error assertions required
#endif
#include <dlfcn.h>
#include <stdlib.h>
#include <string.h>
static const char *missing;
static unsigned unused_requests;
static int token;
static void *library(const char *name,int flags) { (void)name; (void)flags; return &token; }
static void *symbol(void *lib,const char *name) {
    assert(lib==&token);
    if(!strcmp(name,"SDL_GetRelativeMouseState")) unused_requests++;
    return !strcmp(name,missing) ? NULL : (void *)&token; // pointers are only queried, never called
}
#define dlopen library
#define dlsym symbol
#include "../src/input.c"
#undef dlsym
#undef dlopen
void d1_log(const char *fmt,...) { (void)fmt; }
// a screenshot for the clipboard: the saved file as it is, or on Windows a bitmap
static void clipboard(void) {
    const u8 rgb[] = {1, 2, 3, 4, 5, 6};  // one above the other
    ClipPicture* c = clip_bitmap(rgb, 1, 2);
    u32 at;
    memcpy(&at, c->data + 10, 4);
    assert(c->size == 62 && at == 54 && c->data[0] == 'B' && !memcmp(c->data + 54, (u8[]){6, 5, 4, 0, 3, 2, 1, 0}, 8));
    size_t n = 1;
    assert(!clip_data(c, "text/plain", &n) && !n && clip_data(c, "image/bmp", &n) == c->data && n == 62);
    free(c);
    char path[] = "/tmp/d1clip-XXXXXX";
    int fd = mkstemp(path);
    assert(fd >= 0 && !clip_file(path) && write(fd, "abc", 3) == 3);
    c = clip_file(path);
    assert(c && c->size == 3 && !memcmp(c->data, "abc", 3) && !strcmp(c->type, "image/png"));
    free(c);
    close(fd);
    unlink(path);
    assert(!clip_file(path));
}
int main(void) {
    unsetenv("D1_ITEMS_URL");
    missing="SDL_GetRelativeMouseState";
    assert(load_sdl() && !unused_requests);
    missing="SDL_PollEvent";
    assert(!load_sdl()); // the event-based motion path still needs the event poller
    missing="SDL_SetWindowRelativeMouseMode"; assert(!load_sdl());
    missing="SDL_GetKeyboardState"; assert(!load_sdl());
    missing="SDL_WaitEventTimeout"; assert(load_sdl()); // optional: polling fallback
    clipboard();
    puts("PASS: the unused SDL poller is not required, the real event source still is");
    return 0;
}
