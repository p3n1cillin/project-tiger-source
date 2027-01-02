// SPDX-License-Identifier: GPL-2.0-or-later
// The presses after the servers changed: only after a lost connection, only once there is somewhere to go, and never in play.
#include <assert.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#include "../src/d1again.c"

static u64 now = 1000000;
static void enter(const char* what) {
    char line[256];
    int n = snprintf(line, sizeof line, "world_controller:state_manager: Entering state %s.\n", what);
    d1_again_log(line, (size_t)n);
}
static int presses(int seconds, u32* all) {
    int n = 0;
    u32 was = 0;
    *all = 0;
    for (u64 end = now + seconds * 1000u; now < end; now += 16) {
        u32 b = d1_again_buttons(now);
        n += b && !was;
        *all |= b;
        was = b;
    }
    return n;
}

int main(void) {
    char dir[] = "/tmp/again-XXXXXX", file[64];
    u32 b;
    assert(mkdtemp(dir));
    setenv("D1_TAKEOVER_DIR", dir, 1);
    snprintf(file, sizeof file, "%s/moved", dir);
    fclose(fopen(file, "w"));
    enter("'bootflow:start' for reason 'normal_flow'");
    assert(!presses(10, &b));  // the first title is the player's
    enter("'activity:in_world' for reason 'normal_flow'");
    assert(!presses(10, &b));
    enter("'cleanup' for reason 'normal_flow'");
    assert(!presses(10, &b));
    assert(!d1_again_cut_off());
    remove(file);
    enter("'cleanup' for reason 'error.lost_bap_connection'");
    assert(!presses(10, &b));  // nowhere to go yet
    fclose(fopen(file, "w"));
    assert(presses(4, &b) >= 2 && b == (AGAIN_CIRCLE | AGAIN_CROSS));
    enter("'bootflow:start' for reason 'normal_flow'");
    assert(presses(2, &b) == 1 && b == AGAIN_CROSS);
    enter("'bootflow:platform_signin' for reason 'normal_flow'");
    assert(!presses(10, &b));
    enter("'bootflow:start' for reason 'normal_flow'");
    assert(presses(300, &b) == MOST);  // it doesn't take it: the player's turn
    enter("'setup:orbit' for reason 'normal_flow'");
    enter("'bootflow:start' for reason 'normal_flow'");
    assert(!presses(10, &b) && !d1_again_cut_off());  // it was in no mission
    char run[64];
    snprintf(run, sizeof run, "%s/run.jsonl", dir);
    fclose(fopen(run, "w"));
    enter("'cleanup' for reason 'error.lost_bap_connection'");
    remove(run);  // the new server says that there is none yet
    assert(d1_again_cut_off() && !d1_again_cut_off());
    remove(file);
    rmdir(dir);
    puts("again_test: ok");
}
