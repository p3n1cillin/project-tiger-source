// SPDX-License-Identifier: GPL-2.0-or-later
// d1native: the mission that runs on this PC's own servers, for F10 > Tester.
//
// The start scripts name two places of this session, on This PC only: D1_MISSION_STATE, the folder the mission's script
// host writes where it is to, and D1_MISSION_CONTROL, the file the activity host takes its commands from. Without them
// (Our servers, Test servers) there is nothing here and the page doesn't show it.
#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <time.h>

#include "d1.h"
#include "d1mission.h"

static const char* setting(const char* name) {
    const char* v = getenv(name);
    return v && *v ? v : NULL;
}

int d1_mission_parse(const char* text, D1Mission* m) {
    memset(m, 0, sizeof *m);
    if (sscanf(text, "mission\t%63[^\t\n]\t%d\t%d", m->world, &m->activity, &m->step) != 3) return 0;
    for (const char* p = strchr(text, '\n'); p && *++p; p = strchr(p, '\n')) {
        int n = (int)strcspn(p, "\r\n");
        if (n < 2 || p[1] != '\t') continue;
        if (p[0] == 's' && m->steps < D1_MISSION_STEPS) snprintf(m->name[m->steps++], sizeof m->name[0], "%.*s", n - 2, p + 2);
        if (p[0] == 'w' && m->waits < D1_MISSION_WAITS) snprintf(m->wait[m->waits++], sizeof m->wait[0], "%.*s", n - 2, p + 2);
    }
    return m->step >= 0 && m->step < m->steps;
}

int d1_mission_now(D1Mission* m) {
    static D1Mission last;
    static time_t read_at;
    static int have;
    const char* folder = setting("D1_MISSION_STATE");
    time_t now = time(NULL);
    if (!folder) return 0;
    if (now != read_at) {
        read_at = now;
        have = 0;
        // Each mission has its own file, touched once a second while it runs: the newest is the one that is played.
        char path[1200], best[1200] = "";
        time_t newest = now - 5;
        DIR* d = opendir(folder);
        for (struct dirent* e; d && (e = readdir(d));) {
            size_t n = strlen(e->d_name);
            struct stat st;
            if (n < 4 || strcmp(e->d_name + n - 4, ".txt")) continue;
            snprintf(path, sizeof path, "%s/%s", folder, e->d_name);
            if (stat(path, &st) || st.st_mtime < newest) continue;
            newest = st.st_mtime;
            snprintf(best, sizeof best, "%s", path);
        }
        if (d) closedir(d);
        FILE* f = *best ? fopen(best, "rb") : NULL;
        if (f) {
            static char text[16384];
            text[fread(text, 1, sizeof text - 1, f)] = 0;
            fclose(f);
            have = d1_mission_parse(text, &last);
        }
    }
    if (have) *m = last;
    return have;
}

int d1_mission_ask(const char* command) {
    const char* path = setting("D1_MISSION_CONTROL");
    FILE* f = path ? fopen(path, "ab") : NULL;
    if (!f) return 0;
    int ok = fprintf(f, "sandbox %s\n", command) > 0;
    ok = !fclose(f) && ok;
    d1_log("[tester] sandbox %s%s", command, ok ? "" : ": not handed over");
    return ok;
}
