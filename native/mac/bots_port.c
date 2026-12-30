// SPDX-License-Identifier: GPL-2.0-or-later
// The way in for the bots (../src/d1bots.c, ../../lab/crucible-bots/bodylab/guest.py). macOS opens a program to another one only
// with root or a signature for it, but a program may hand its own task port to what it starts, and that is inherited from there.
// Our translator keeps what it made of the game's code, so code that is written from outside would not be seen: for that, and for
// new pages of code within its reach, the bots ask here. Nothing of this exists before the bots are started.
#include "d1.h"
#include "mac_jit.h"
#include <mach/mach.h>
#include <pthread.h>
#include <string.h>
#include <sys/mman.h>

enum { PAGE_OF_CODE = 1, PATCH = 2 };
typedef struct {
    mach_msg_header_t head;
    u32 what, size;
    u64 addr;
    u8 bytes[4096];
} Ask;
typedef struct {
    mach_msg_header_t head;
    u64 value;  // PAGE_OF_CODE: where, 0: none; PATCH: 1 when done
    char why[120];
} Answer;

static mach_port_t g_port;

static u64 code_page(u64 size) {
    static u64 next, end;
    if (!end) {
        u64 at, len;
        d1m_code_room(&at, &len);
        if (mmap((void*)at, len, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANON | MAP_FIXED_NOREPLACE, -1, 0) == MAP_FAILED) return 0;
        next = at, end = at + len;
    }
    size = (size + 0xFFF) & ~0xFFFull;
    if (!size || size > end - next) return 0;
    next += size;
    return next - size;
}

static void* serve(void* arg) {
    (void)arg;
    pthread_setname_np(pthread_self(), "d1 bots port");
    static struct { Ask ask; mach_msg_max_trailer_t trailer; } in;
    for (;;) {
        if (mach_msg(&in.ask.head, MACH_RCV_MSG, 0, sizeof in, g_port, MACH_MSG_TIMEOUT_NONE, MACH_PORT_NULL)) continue;
        Ask* a = &in.ask;
        Answer out = {0};
        if ((a->head.msgh_bits & MACH_MSGH_BITS_COMPLEX) || a->head.msgh_size != sizeof *a) {
            mach_msg_destroy(&a->head);
            continue;
        }
        const char* why = "not known";
        if (a->what == PAGE_OF_CODE) {
            out.value = code_page(a->size);
            why = out.value ? NULL : "no room for more code";
        } else if (a->what == PATCH && a->size <= sizeof a->bytes) {
            why = d1m_patch_code(a->addr, a->bytes, a->size);
            out.value = !why;
        }
        if (why) strlcpy(out.why, why, sizeof out.why);
        out.head.msgh_bits = MACH_MSGH_BITS(MACH_MSGH_BITS_REMOTE(a->head.msgh_bits), 0);
        out.head.msgh_size = sizeof out;
        out.head.msgh_remote_port = a->head.msgh_remote_port;
        out.head.msgh_id = a->head.msgh_id;
        // 0 ms: one that does not take its answer must not hold up the others
        if (mach_msg(&out.head, MACH_SEND_MSG | MACH_SEND_TIMEOUT, sizeof out, 0, MACH_PORT_NULL, 0, MACH_PORT_NULL)) mach_msg_destroy(&out.head);
    }
    return NULL;
}

int d1m_bots_lend(int on) {
    mach_port_t self = mach_task_self(), ports[2];
    if (!on) return !mach_ports_register(self, NULL, 0);
    if (!g_port) {
        mach_port_t p;
        if (mach_port_allocate(self, MACH_PORT_RIGHT_RECEIVE, &p)) return 0;
        if (mach_port_insert_right(self, p, p, MACH_MSG_TYPE_MAKE_SEND)) return 0;
        g_port = p;
        pthread_t t;
        if (pthread_create(&t, NULL, serve, NULL)) return 0;
        pthread_detach(t);
    }
    ports[0] = self, ports[1] = g_port;
    return !mach_ports_register(self, ports, 2);
}
