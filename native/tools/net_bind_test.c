// SPDX-License-Identifier: GPL-2.0-or-later
// The sockets the game listens on stay off the network: "any" means the lab address (or loopback where that
// is not on this PC), also for a listen() without a bind. Real sockets on this PC only.
#include "../src/hle_net.c"
#include <assert.h>

void d1_log(const char* fmt, ...) {}
int d1_errno_to_bsd(int e) { return e; }
static int guest_errno;
int* d1_guest_errno(void) { return &guest_errno; }

static u32 bound_to(int s) {
    struct sockaddr_in h = {0};
    socklen_t hl = sizeof h;
    assert(!getsockname(s, (struct sockaddr*)&h, &hl));
    return ntohl(h.sin_addr.s_addr);
}

int main(void) {
#ifdef __APPLE__
    puts("skipped: macOS has 127.0.0.1 only on lo0, the addresses used here are not");
    return 0;
#endif
    static const u8 any[16] = {16, 2};
    unsetenv("D1_NET_SELF");
    unsetenv("D1_NET_REDIRECT");
    // 192.0.2.1 (documentation block) is on no PC: the fallback
    setenv("D1_GUEST_IP", "192.0.2.1", 1);
    int s = socket(AF_INET, SOCK_DGRAM, 0);
    assert(!sceNetBind(s, any, sizeof any) && bound_to(s) == INADDR_LOOPBACK);
    close(s);
    // the guest address when this PC has it
    setenv("D1_GUEST_IP", "127.0.0.9", 1);
    s = socket(AF_INET, SOCK_STREAM, 0);
    assert(!sceNetBind(s, any, sizeof any) && bound_to(s) == 0x7F000009u);
    close(s);
    // contained: beside the relay
    setenv("D1_NET_REDIRECT", "127.0.0.2", 1);
    s = socket(AF_INET, SOCK_STREAM, 0);
    assert(!sceNetListen(s, 1) && bound_to(s) == 0x7F000001u);
    close(s);
    s = socket(AF_INET, SOCK_STREAM, 0);
    assert(!px_listen(s, 1) && bound_to(s) == 0x7F000001u);
    close(s);
    puts("guest sockets stay local");
}
