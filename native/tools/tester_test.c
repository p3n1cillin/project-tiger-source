// SPDX-License-Identifier: GPL-2.0-or-later
// F10 > Tester's shared page (src/d1tester.c): what each button sends to the servers, with a made-up panel and mission.
#include <assert.h>
#include <math.h>
#include <string.h>

#include "d1tester.h"

static const char *g_row, *g_button;       // what is clicked in the next picture: the row that has this text, this button of it
static char g_sent[400], g_said[4000], g_type[64];
static float g_went[3];
static int g_running = 1, g_may = -1, g_left = -1;

static int fold(const char* title, int* open) { (void)title; *open = 1; return 1; }
static void text(const char* s, int dim) { (void)dim; strncat(g_said, s, sizeof g_said - strlen(g_said) - 1); strcat(g_said, "\n"); }
static int buttons(const char* const* names, int n) {
    for (int i = 0; i < n; i++) if (!g_row && g_button && !strcmp(names[i], g_button)) return i;
    return -1;
}
static int row(const char* s, const char* const* names, int n) {
    text(s, 0);
    for (int i = 0; i < n; i++) if (g_row && strstr(s, g_row) && !strcmp(names[i], g_button)) return i;
    return -1;
}
static int check(const char* s, int* on) { (void)s; (void)on; return 0; }
static int slider(const char* s, float* v, float lo, float hi, const char* fmt) { (void)s; (void)v; (void)lo; (void)hi; (void)fmt; return 0; }
static void input(const char* hint, char* s, size_t n) { if (!strncmp(hint, "Search", 6)) snprintf(s, n, "%s", g_type); }
static void copy(const char* s) { (void)s; }
static const D1Mission* mission(void) {
    static D1Mission m;
    assert(d1_mission_parse("mission\tstrike_a\t288\t1\ns\tfirst\ns\tsecond\nw\tsq_a.alive_count() == 0\tsecond.main\nm\tphase 1 started\n"
                            "q\tsecond.sq_a\t3\t2\t0x0000abcd\t7\nq\tfirst.sq_b\t0\t0\t0x0000abcd\t8\nt\tsecond.pt\t1\t0\t0x1\t2\n", &m));
    assert(m.groups == 2 && m.group[0].bundle == 0xABCD && m.group[0].index == 7 && m.group[0].alive == 2 && !strcmp(m.said, "phase 1 started"));
    return g_running ? &m : NULL;
}
static const char* missions(void) { return "12\tVault of Glass\traid\t26\tlanding|warp_ruins\tbridge|0x8E80D8BE\n288\tFallen S.A.B.E.R.\tstrike\t0\n"; }
static int ask(const char* c) { strcat(g_sent, c); strcat(g_sent, ";"); return 1; }
static FILE* file(const char* mode) { (void)mode; return NULL; }
static int nothing(uint64_t at, void* out, size_t n) { (void)at; (void)out; (void)n; return 0; }
static int pos(float p[3]) { p[0] = p[1] = p[2] = 1; return 1; }
static void go(const float p[3]) { memcpy(g_went, p, sizeof g_went); }
static void damage(int a, int b) { (void)a; (void)b; }
static int here(void) { return g_may >= 0; }
static int may(int activity) { return activity == g_may; }
static int leave(int activity) { g_left = activity; return 1; }

static const char* click(const char* row_text, const char* button) {
    static const D1Tester t = {.fold = fold, .text = text, .row = row, .buttons = buttons, .check = check, .slider = slider, .input = input, .copy = copy,
                               .mission = mission, .missions = missions, .ask = ask, .file = file, .peek = nothing, .pos = pos, .go = go, .damage = damage,
                               .travel_here = here, .travel_may = may, .travel_go = leave};
    g_sent[0] = g_said[0] = 0;
    g_row = row_text, g_button = button;
    d1_tester_page(&t);
    g_row = g_button = NULL;
    d1_tester_page(&t);  // what it says to that
    return g_sent;
}

int main(void) {
    assert(!strcmp(click(NULL, "Step back"), "phase 0;"));
    assert(!*click(NULL, "Next step") && strstr(g_said, "no step after"));
    assert(!strcmp(click(NULL, "Restart mission"), "clear all;phase 0;"));
    assert(!strcmp(click("waits for sq_a", "Do it for me"), "do second.main;"));
    assert(!strcmp(click("second.sq_a", "Kill"), "kill second.sq_a;clear second.sq_a;"));
    assert(!*click("second.sq_a", "Go") && strstr(g_said, "None of them"));
    assert(!strstr(g_said, "first.sq_b"));  // not placed
    assert(!strcmp(click("Walker", "Start now"), "public-event tank_drop;"));
    // a mission that can't be left: the next one that is started becomes it
    assert(!strcmp(click("Vault of Glass (raid, level 26, 12)", "Start"), "start 12;") && strstr(g_said, "go to orbit"));
    // from the Tower: straight there, or to one the Guardian may start, which the servers swap
    g_may = 12;
    assert(!strcmp(click("Fallen S.A.B.E.R. (strike, 288)", "Start"), "start 288;") && g_left == 12);
    click("Vault", "Steps");
    assert(!strcmp(click("2  bridge", "Start here"), "start 12 1 0x8E80D8BE;"));
    snprintf(g_type, sizeof g_type, "saber FALLEN");
    click(NULL, NULL);
    assert(strstr(g_said, "No mission"));
    snprintf(g_type, sizeof g_type, "s.a.b.e.r FALLEN");
    click(NULL, NULL);
    assert(strstr(g_said, "Fallen") && !strstr(g_said, "Vault"));
    // where a place is in the picture: 90 degrees across at 16:9, so 10 m ahead shows 10 m to each side
    D1View v = {.place = {1, 2, 3}, .ahead = {1, 0, 0}, .up = {0, 0, 1}, .fov = 1.5707963f};
    float x, y;
    assert(d1_view_point(&v, (float[3]){11, 2, 3}, 1600, 900, &x, &y) && x == 800 && y == 450);
    assert(d1_view_point(&v, (float[3]){11, -3, 5}, 1600, 900, &x, &y) && fabsf(x - 1200) < .1f && fabsf(y - 290) < .1f);  // 5 m right, 2 up
    assert(d1_view_point(&v, (float[3]){11, -3, 5}, 2100, 900, &x, &y) && fabsf(x - 1450) < .1f);  // wider: more at the sides
    assert(!d1_view_point(&v, (float[3]){-9, 2, 3}, 1600, 900, &x, &y));
    g_running = 0;
    click(NULL, NULL);
    assert(strstr(g_said, "No mission runs now"));
    puts("tester page: ok");
    return 0;
}
