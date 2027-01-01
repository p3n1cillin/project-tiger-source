// SPDX-License-Identifier: GPL-2.0-or-later
// Bots that fill a fireteam or a Crucible match (experimental): which activities get them, and the program that plays
// them (../../lab/crucible-bots/bodylab/matchbots.py). It reads g_set.bots from settings.ini at each start of an activity.
// D1_BOTS_PYTHON and D1_BOTS_SCRIPT name the program: without them, there is no choice to make. Nor on hosted servers (D1_BOTS_SERVER_FILL=1), where
// the server says which Crucible match gets bots and the program plays them.
#include "d1.h"
#include "settings.h"
#include "d1bots.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifdef _WIN32
#include <windows.h>
#else
#include <spawn.h>
#include <sys/types.h>
#ifdef __linux__
#include <sys/prctl.h>
#endif
extern char** environ;
#endif
#ifdef __APPLE__
#include "mac_jit.h"
#endif

const char* const d1_bots_names[D1_BOTS_N] = {"Crucible", "Strikes", "Raids", "Prison of Elders", "Story", "Patrol"};

static int server_fill(void) {
    const char* v = getenv("D1_BOTS_SERVER_FILL");
    return v && *v == '1';
}

static int have_program(void) {
    const char *py = getenv("D1_BOTS_PYTHON"), *script = getenv("D1_BOTS_SCRIPT");
    return py && *py && script && *script;
}

int d1_bots_available(void) { return have_program() && !server_fill(); }

static int start(const char* py, const char* script, const char* arg) {
#ifdef _WIN32
    char line[4096];
    int n = snprintf(line, sizeof line, "\"%s\" \"%s\" \"%s\"", py, script, arg);
    if (n < 0 || (size_t)n >= sizeof line) return 0;
    STARTUPINFOA si = {.cb = sizeof si};
    PROCESS_INFORMATION pi;
    if (!CreateProcessA(NULL, line, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &si, &pi)) return 0;
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return 1;
#else
    char* argv[] = {(char*)py, (char*)script, (char*)arg, NULL};
    pid_t pid;
#ifdef __APPLE__
    if (!d1m_bots_lend(1)) return 0;  // it, and what it starts, may read and write this game's memory
    int failed = posix_spawnp(&pid, py, NULL, NULL, argv, environ);
    d1m_bots_lend(0);
    if (failed) return 0;
#else
    if (posix_spawnp(&pid, py, NULL, NULL, argv, environ)) return 0;
#endif
#ifdef PR_SET_PTRACER
    prctl(PR_SET_PTRACER, pid, 0, 0, 0);  // it reads and writes this game's memory; many systems allow that only by name
#endif
    return 1;
#endif
}

void d1_bots_poll(void) {
    static int tried;  // it stays until the game ends, also when everything is off again
    if (tried || !have_program() || !(g_set.bots || server_fill())) return;
    tried = 1;
    char arg[4096];
    int n = server_fill() ? snprintf(arg, sizeof arg, "server-fill")
                          : snprintf(arg, sizeof arg, "settings=%s/settings.ini", g_userdir ? g_userdir : ".");
    if (n < 0 || (size_t)n >= sizeof arg) return;
    int ok = start(getenv("D1_BOTS_PYTHON"), getenv("D1_BOTS_SCRIPT"), arg);
    d1_log(ok ? "[bots] started" : "[bots] could not start %s", getenv("D1_BOTS_SCRIPT"));
}
