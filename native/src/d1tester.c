// SPDX-License-Identifier: GPL-2.0-or-later
// F10 > Tester's tools for testers and builders (d1tester.h). What a mission does is the servers' own: each button is one `sandbox`
// line, which only the servers of This PC take (D1_SANDBOX=1).
#include <ctype.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>

#include "d1tester.h"

#define COUNT(a) (int)(sizeof(a) / sizeof *(a))

// ---- what the servers say ----
// the next tab-separated word of a line, cut to fit
static const char* word(const char* p, char* out, size_t n) {
    size_t k = strcspn(p, "\t\r\n");
    snprintf(out, n, "%.*s", (int)k, p);
    return p[k] == '\t' ? p + k + 1 : p + k;
}

int d1_mission_parse(const char* text, D1Mission* m) {
    memset(m, 0, sizeof *m);
    if (sscanf(text, "mission\t%63[^\t\n]\t%d\t%d", m->world, &m->activity, &m->step) != 3) return 0;
    for (const char* p = strchr(text, '\n'); p && *++p; p = strchr(p, '\n')) {
        if (!p[0] || p[1] != '\t') continue;
        const char* rest = p + 2;
        if (*p == 's' && m->steps < D1_MISSION_STEPS) word(rest, m->name[m->steps++], sizeof m->name[0]);
        else if (*p == 'w' && m->waits < D1_MISSION_WAITS) {
            word(word(rest, m->wait[m->waits], sizeof m->wait[0]), m->waits_for[m->waits], sizeof m->waits_for[0]);
            m->waits++;
        } else if (*p == 'm') word(rest, m->said, sizeof m->said);
        else if (*p == 'q' && m->groups < D1_MISSION_GROUPS) {
            D1MissionRow* g = &m->group[m->groups];
            if (sscanf(word(rest, g->name, sizeof g->name), "%d\t%d\t%x\t%d", &g->placed, &g->alive, &g->bundle, &g->index) == 4) m->groups++;
        }
    }
    return m->step >= 0 && m->step < m->steps;
}

// ---- the enemies in the game (build 56578) ----
// As tools/ps4_setup/d1_squad_tracking.py reads them: the squads of the world that is loaded, each squad's members, and where each
// member's entity is. A link that doesn't hold leaves that one out.
typedef struct { D1Read peek; uint64_t image; } Game;
static uint64_t u64_at(Game g, uint64_t a) { uint64_t v; return a > 0xFFFF && g.peek(a, &v, 8) ? v : 0; }
static uint32_t u32_at(Game g, uint64_t a) { uint32_t v; return a > 0xFFFF && g.peek(a, &v, 4) ? v : 0xFFFFFFFF; }
static uint16_t u16_at(Game g, uint64_t a) { uint16_t v; return a > 0xFFFF && g.peek(a, &v, 2) ? v : 0xFFFF; }

static uint64_t resolve(Game g, uint32_t handle) {
    if (!handle || handle == 0xFFFFFFFF) return 0;
    int32_t high = (int32_t)handle >> 13;
    uint64_t rec = u64_at(g, u64_at(g, g.image + 0x1A238A0)) + ((uint64_t)((((uint32_t)high >> 18) | 0x3FF) & (uint32_t)high) << 6);
    uint64_t data = u64_at(g, rec + 16), link;
    uint32_t stride = u32_at(g, rec + 48);
    if (!data || !stride || stride > 0x100000) return 0;
    uint64_t entry = data + (uint64_t)(handle & 0x1FFF) * stride;
    return g.peek(entry + 8, &link, 8) ? entry - ((uint64_t)(int64_t)(int32_t)u32_at(g, rec + 52) & link) : 0;
}

// a {serial, handle} pair is still the one it was made for
static int current(Game g, uint32_t serial, uint32_t handle) {
    if (handle == 0xFFFFFFFF) return 0;
    uint64_t registry = u64_at(g, g.image + 0x1A23898), data = u64_at(g, registry);
    uint32_t stride = u32_at(g, registry + 16), slot = (handle >> 13) & (0x3FF | (handle >> 31 ? 0x3C00 : 0));
    if (!data || !stride || stride > 0x1000) return 0;
    uint64_t pool = u64_at(g, data + (uint64_t)slot * stride + 0x18), entries = u64_at(g, pool + 8);
    uint32_t offset = u32_at(g, pool + 0x1C), size = u32_at(g, pool + 0x20), now;
    if (!entries || !size || size > 0x100000 || (handle & 0x1FFF) >= u16_at(g, u64_at(g, pool) + 0x1C)) return 0;
    return g.peek(entries + offset + (uint64_t)(handle & 0x1FFF) * size, &now, 4) && now == serial;
}

static int member_pos(Game g, uint32_t handle, float pos[3]) {
    uint64_t data = u64_at(g, g.image + 0x25D79A0 + 8);
    uint32_t stride = u32_at(g, g.image + 0x25D79A0 + 16);
    if (!data || stride < 0x80 || stride > 0x100000) return 0;
    uint64_t ent = data + (uint64_t)(handle & 0x1FFF) * stride;
    uint32_t bound = u32_at(g, ent + 0x50), entity = u32_at(g, ent + 0x3C);
    if (u32_at(g, ent + 0x38) != handle || (bound != 0xFFFFFFFF && !(bound >> 13)) || !entity || entity == 0xFFFFFFFF) return 0;
    uint64_t places = u64_at(g, g.image + 0x2692228);
    if (!places || u32_at(g, g.image + 0x2692230) != 240) return 0;
    uint64_t at = places + (uint64_t)(entity & 0x1FFF) * 240;
    if (!resolve(g, u32_at(g, at + 0x54)) || !g.peek(at + 0xE0, pos, 12)) return 0;
    for (int i = 0; i < 3; i++)
        if (!isfinite(pos[i]) || fabsf(pos[i]) > 1e6f) return 0;
    return 1;
}

int d1_enemies(D1Read peek, uint64_t image, D1Enemy* out, int max) {
    Game g = {peek, image};
    int n = 0;
    uint64_t table = image + 0x1AD5000, first, stride = u64_at(g, table + 16);
    uint16_t world = u16_at(g, image + 0x25D6FF8);
    int16_t list[2];
    if (world == 0xFFFF || !stride || stride > 0x100000 || !peek(table, &first, 8)) return 0;
    uint64_t content = u64_at(g, table + first + world * stride + 0x30);
    if (!content || !peek(content + 0x2BD1C + 4, list, 4) || list[0] < 0 || list[0] >= 8192 || list[1] < 0 || list[1] > 512) return 0;
    for (int i = 0; i < list[1] && n < max; i++) {
        uint16_t at = u16_at(g, content + 0x2A51C + 2 * (uint64_t)(list[0] + i));
        uint64_t rec = content + 0x510 + (uint64_t)at * 0x38, squad = at == 0xFFFF ? 0 : resolve(g, u32_at(g, rec + 16));
        if (!squad) continue;
        squad += u64_at(g, rec + 24);
        uint8_t who[16];  // the row it is: its bundle, its type (1: a squad), its index
        uint64_t sensor = resolve(g, u32_at(g, squad + 0x1A8));
        int32_t members = (int32_t)u32_at(g, squad + 0x278);
        if (!sensor || !peek(sensor, who, sizeof who) || who[4] != 1 || members < 0 || members > 32) continue;
        uint32_t bundle, pair[2];
        int16_t index;
        memcpy(&bundle, who, 4);
        memcpy(&index, who + 6, 2);
        for (int k = 0; k < members && n < max; k++) {
            if (!peek(squad + 0x27C + 8 * (uint64_t)k, pair, 8) || !current(g, pair[0], pair[1]) || !member_pos(g, pair[1], out[n].pos)) continue;
            out[n].bundle = bundle;
            out[n++].index = index;
        }
    }
    return n;
}

// ---- the page ----
static const D1Tester* T;
static const D1Mission* M;
static char g_find[64], g_note[256];
static D1Enemy g_enemy[512];
static int g_enemies, g_want = -1;
static float g_me[3];
static int g_here;

static int found(const char* s) {  // the search field's words are all in it
    char w[sizeof g_find];
    for (const char* p = g_find; *p; p += strspn(p, " ")) {
        size_t n = strcspn(p, " "), i, hit = 0;
        snprintf(w, sizeof w, "%.*s", (int)n, p);
        for (const char* q = s; *q && !hit; q++) {
            for (i = 0; i < n && q[i] && tolower((unsigned char)q[i]) == tolower((unsigned char)w[i]); i++) {}
            hit = i == n;
        }
        if (n && !hit) return 0;
        p += n;
    }
    return 1;
}

static void ask(const char* command) {
    snprintf(g_note, sizeof g_note, T->ask(command) ? "Asked for." : "The servers couldn't be reached.");
}
static void ask_for(const char* verb, const char* name) {
    char b[200];
    snprintf(b, sizeof b, "%s %s", verb, name);
    ask(b);
}

static float away(const float p[3]) { return sqrtf((p[0] - g_me[0]) * (p[0] - g_me[0]) + (p[1] - g_me[1]) * (p[1] - g_me[1]) + (p[2] - g_me[2]) * (p[2] - g_me[2])); }
// the nearest member of a group (NULL: of all)
static const D1Enemy* nearest(const D1MissionRow* g) {
    const D1Enemy* best = NULL;
    for (int i = 0; i < g_enemies; i++) {
        const D1Enemy* e = &g_enemy[i];
        if (g && (e->bundle != g->bundle || e->index != g->index)) continue;
        if (!best || away(e->pos) < away(best->pos)) best = e;
    }
    return best;
}

// The game goes to the mission by itself where it can; the servers put it in the place of any other one it may start.
static void on_the_way(void) {
    if (g_want < 0) return;
    if (!T->travel_here || !T->travel_here()) {
        snprintf(g_note, sizeof g_note, "Now go to orbit and start any mission or strike there: this one comes instead.");
        g_want = -1;
        return;
    }
    int may = T->travel_may(g_want), to = g_want;
    const char* p = may ? NULL : T->missions();
    for (; p && may < 1 && *p; p = strchr(p, '\n') ? strchr(p, '\n') + 1 : "") may = T->travel_may(to = atoi(p));
    if (may == 1) {
        snprintf(g_note, sizeof g_note, T->travel_go(to) ? "On the way." : "The game can't leave here now.");
        g_want = -1;
    }
}

static void start(int activity, const char* step) {
    char b[200];
    snprintf(b, sizeof b, "start %d%s%s", activity, step ? " " : "", step ? step : "");
    if (T->ask(b)) g_want = activity;
    snprintf(g_note, sizeof g_note, g_want < 0 ? "The servers couldn't be reached." : "Looking for the way there ...");
}

static void missions(void) {
    static int open, steps_of = -1;
    static const char *const both[] = {"Steps", "Start"}, *const from[] = {"Start here"};
    const char* p = T->missions();
    if (!p || !T->fold("Start a mission", &open)) return;
    int shown = 0, more = 0;
    for (char line[1200]; *p; p += *p != 0) {
        size_t n = strcspn(p, "\n");
        snprintf(line, sizeof line, "%.*s", (int)n, p);
        p += n;
        char name[80], kind[24], level[8], b[160];
        const char* rest = strchr(line, '\t');
        if (!rest) continue;
        rest = word(word(word(rest + 1, name, sizeof name), kind, sizeof kind), level, sizeof level);
        snprintf(b, sizeof b, atoi(level) ? "%s (%s, level %s, %d)" : "%s (%s%.0s, %d)", name, kind, level, atoi(line));
        if (!found(b)) continue;
        if (++shown > 12) { more++; continue; }
        int hit = T->row(b, both, 2), id = atoi(line);
        if (hit == 1) start(id, NULL);
        else if (!hit) steps_of = steps_of == id ? -1 : id;
        if (steps_of != id) continue;
        for (int i = 0; *rest; i++) {
            char step[120], to[136];
            rest = word(rest, step, sizeof step);
            char* area = strchr(step, '|');
            if (!area) break;
            *area++ = 0;
            snprintf(b, sizeof b, "    %d  %s", i + 1, step);
            snprintf(to, sizeof to, "%d %s", i, area);
            if (!T->row(b, from, 1)) start(id, to);
        }
    }
    if (more) {
        char b[80];
        snprintf(b, sizeof b, "And %d more: write a part of the name into the search field.", more);
        T->text(b, 1);
    } else if (!shown) T->text("No mission is called that.", 1);
}

static void mission(void) {
    static int open = 1, steps;
    static const char *const moves[] = {"Step back", "Restart step", "Next step", "Restart mission"}, *const all[] = {"Clear enemies", "Reload scripts", "All steps"},
                      *const done[] = {"Do it for me"}, *const go[] = {"Go to it"};
    char b[200];
    if (!T->fold("This mission", &open)) return;
    if (!M) {
        T->text("No mission runs now.", 1);
        return;
    }
    snprintf(b, sizeof b, "%s, step %d of %d: %s", M->world, M->step + 1, M->steps, M->name[M->step]);
    T->text(b, 0);
    int hit = T->buttons(moves, 4), to = hit == 3 ? 0 : M->step + hit - 1;
    if (hit >= 0 && (to < 0 || to >= M->steps)) snprintf(g_note, sizeof g_note, "There is no step %s this one.", to < 0 ? "before" : "after");
    else if (hit >= 0) {
        if (hit == 3) ask("clear all");
        snprintf(b, sizeof b, "%d", to);
        ask_for("phase", b);
    }
    hit = T->buttons(all, 3);
    if (hit >= 0 && hit < 2) ask(hit ? "reload" : "clear all");
    else if (hit == 2) steps = !steps;
    for (int i = 0; steps && i < M->steps; i++) {
        snprintf(b, sizeof b, "%s%d  %s", i == M->step ? "> " : "", i + 1, M->name[i]);
        if (!found(b) || T->row(b, go, 1)) continue;
        snprintf(b, sizeof b, "%d", i);
        ask_for("phase", b);
    }
    // last: the list grows and shrinks, and no button may move under the mouse
    for (int i = 0; i < M->waits; i++) {
        snprintf(b, sizeof b, "waits for %s", M->wait[i]);
        if (!T->row(b, done, 1)) ask_for("do", M->waits_for[i]);
    }
}

static void enemies(void) {
    static int open, others;
    static const char *const all[] = {"Go to the nearest", "Clear all"}, *const one[] = {"Go", "Kill", "Place", "Clear"};
    char b[200];
    if (!M || !T->fold("Enemies", &open)) return;
    const D1Enemy* e = nearest(NULL);
    int hit = T->buttons(all, 2), shown = 0, more = 0;
    if (hit == 1) ask("clear all");
    else if (!hit && e) T->go(e->pos);
    else if (!hit) snprintf(g_note, sizeof g_note, "No enemy stands here now.");
    T->check("Also groups that aren't there", &others);
    for (int i = 0; i < M->groups; i++) {
        const D1MissionRow* g = &M->group[i];
        if ((!g->placed && !others) || !found(g->name)) continue;
        if (++shown > 40) { more++; continue; }
        e = nearest(g);
        int n = snprintf(b, sizeof b, "%s  %d of %d", g->name, g->alive, g->placed);
        if (e && g_here) snprintf(b + n, sizeof b - (size_t)n, "  %.0f m", away(e->pos));
        hit = T->row(b, one, 4);
        if (!hit && e) T->go(e->pos);
        else if (!hit) snprintf(g_note, sizeof g_note, "None of them stands here now.");
        else if (hit == 1) {
            ask_for("kill", g->name);   // the script goes on as after a fight,
            ask_for("clear", g->name);  // and they are gone from the game
        } else if (hit == 2 || hit == 3) ask_for(hit == 2 ? "place" : "clear", g->name);
        else if (hit == 4) {
            n = snprintf(b, sizeof b, "%s", g->name);
            if (e) snprintf(b + n, sizeof b - (size_t)n, " at x %.2f y %.2f z %.2f", e->pos[0], e->pos[1], e->pos[2]);
            T->copy(b);
            snprintf(g_note, sizeof g_note, "Copied.");
        }
    }
    if (more) {
        snprintf(b, sizeof b, "And %d more: write a part of the name into the search field.", more);
        T->text(b, 1);
    } else if (!shown) T->text(others ? "No group is called that." : "No group is placed now.", 1);
    T->text("Click a name to copy it and its place.", 1);
}

// world, place and name of each, one a line
typedef struct { char world[64], name[48]; float pos[3]; } Place;
static Place g_place[200];
static int g_places = -1;
static void places_read(void) {
    g_places = 0;
    FILE* f = T->file("r");
    for (char line[256]; f && g_places < COUNT(g_place) && fgets(line, sizeof line, f);) {
        Place* p = &g_place[g_places];
        if (sscanf(line, "%63[^\t]\t%f\t%f\t%f\t%47[^\r\n]", p->world, &p->pos[0], &p->pos[1], &p->pos[2], p->name) == 5) g_places++;
    }
    if (f) fclose(f);
}
static void places_write(void) {
    FILE* f = T->file("w");
    int ok = f != NULL;
    for (int i = 0; ok && i < g_places; i++)
        ok = fprintf(f, "%s\t%.3f\t%.3f\t%.3f\t%s\n", g_place[i].world, g_place[i].pos[0], g_place[i].pos[1], g_place[i].pos[2], g_place[i].name) > 0;
    if (f) ok = !fclose(f) && ok;
    snprintf(g_note, sizeof g_note, ok ? "Saved." : "The places couldn't be saved.");
}

static void events(void) {
    static int open;
    static const char* const event[][2] = {  // a word of its rows' name (the servers' event_times.rs)
        {"Any", ""}, {"Warsat", "countdown"}, {"Extraction crews", "multipoint"}, {"Walker", "tank_drop"}, {"Target", "event_patrol"},
        {"Vex sacrifices", "vex_block"}, {"Two factions fight", "skirmish"}, {"Pikes", "pike_gang"}, {"Taken invasion", "taken"}};
    static const char* const now[] = {"Start now"};
    if (!T->fold("Public events", &open)) return;
    T->text("On a patrol, in the area you are in. Each area has some of these; it begins in a few seconds.", 1);
    for (int i = 0; i < COUNT(event); i++) {
        char b[80];
        if (!found(event[i][0]) || T->row(event[i][0], now, 1)) continue;
        snprintf(b, sizeof b, "public-event %s", event[i][1]);
        ask(b);
    }
}

static volatile int g_names;  // the page's thread writes them, the picture's reads
static volatile float g_near = 60;
static void overlay(void) {
    static int open;
    if (!T->fold("On the screen", &open)) return;
    int names = g_names;
    float near = g_near;
    if (T->check("Names over enemies", &names)) g_names = names;
    if (T->slider("Up to", &near, 5, 300, "%.0f m")) g_near = near;
}
int d1_tester_overlay_on(void) { return g_names; }

static float dot(const float a[3], const float b[3]) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
int d1_view_point(const D1View* v, const float p[3], float w, float h, float* x, float* y) {
    const float *a = v->ahead, *u = v->up, right[3] = {a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]};
    const float d[3] = {p[0] - v->place[0], p[1] - v->place[1], p[2] - v->place[2]};
    float far = dot(d, a), half = tanf(v->fov / 2) * 9 / 16;  // the height stays in any shape of picture
    if (!(far > 0.1f) || !(half > 0)) return 0;
    *x = w / 2 + dot(d, right) / far / half * h / 2;
    *y = h / 2 - dot(d, u) / far / half * h / 2;
    return *x >= 0 && *x < w && *y >= 0 && *y < h;
}

void d1_tester_overlay(D1Read peek, uint64_t image, const D1Mission* m, const D1View* v, float w, float h, D1Label label) {
    static D1Enemy e[96];
    if (!g_names) return;
    for (int i = 0, n = d1_enemies(peek, image, e, COUNT(e)); i < n; i++) {
        float d[3] = {e[i].pos[0] - v->place[0], e[i].pos[1] - v->place[1], e[i].pos[2] - v->place[2]}, x, y, far = sqrtf(dot(d, d));
        if (far > g_near || !d1_view_point(v, e[i].pos, w, h, &x, &y)) continue;
        const char* name = "enemy";
        for (int k = 0; m && k < m->groups; k++)
            if (m->group[k].bundle == e[i].bundle && m->group[k].index == e[i].index) { name = m->group[k].name; break; }
        char b[110];
        snprintf(b, sizeof b, "%s  %.0f m", name, far);
        label(x, y, b);
    }
}

static void player(void) {
    static int open, unhurt, one_hit;
    static char name[48];
    static const char *const ammo[] = {"Fill ammo"}, *const camera[] = {"Come to the free camera"}, *const save[] = {"Save this place"}, *const both[] = {"Go", "Remove"};
    if (!T->fold("Guardian", &open)) return;
    int changed = T->check("Enemies can't hurt me", &unhurt);
    changed |= T->check("One hit kills", &one_hit);
    if (changed) T->damage(unhurt, one_hit);
    if (T->ammo && !T->buttons(ammo, 1)) T->ammo();
    float p[3];
    if (T->camera && T->camera(p) && !T->buttons(camera, 1)) T->go(p);
    if (T->camera) T->text("Endless ammo, the free camera, low gravity and more are in Mods.", 1);
    const char* world = M ? M->world : "no mission";
    if (g_places < 0) places_read();
    T->input("The place's name", name, sizeof name);
    if (!T->buttons(save, 1)) {
        if (!g_here) snprintf(g_note, sizeof g_note, "No position right now.");
        else if (g_places == COUNT(g_place)) snprintf(g_note, sizeof g_note, "%d places are saved, and no more fit. Remove one first.", g_places);
        else {
            Place* q = &g_place[g_places++];
            snprintf(q->world, sizeof q->world, "%s", world);
            snprintf(q->name, sizeof q->name, "%s", name[0] ? name : "Place");
            memcpy(q->pos, g_me, sizeof q->pos);
            name[0] = 0;
            places_write();
        }
    }
    for (int i = 0; i < g_places; i++) {
        if (strcmp(g_place[i].world, world) || !found(g_place[i].name)) continue;
        char b[120];
        snprintf(b, sizeof b, "%s  %.0f m", g_place[i].name, away(g_place[i].pos));
        int hit = T->row(b, both, 2);
        if (!hit) T->go(g_place[i].pos);
        else if (hit == 1) {
            memmove(&g_place[i], &g_place[i + 1], (size_t)(--g_places - i) * sizeof *g_place);
            places_write();
            break;
        }
    }
}

void d1_tester_page(const D1Tester* t) {
    static int frame;
    T = t;
    M = T->mission();
    g_here = T->pos(g_me);
    if (!(frame++ % 15)) g_enemies = M ? d1_enemies(T->peek, T->image, g_enemy, COUNT(g_enemy)) : 0;
    on_the_way();
    T->input("Search missions, steps, enemies and places", g_find, sizeof g_find);
    if (g_note[0]) T->text(g_note, 1);
    if (M && M->said[0]) T->text(M->said, 1);
    missions();
    mission();
    enemies();
    events();
    overlay();
    player();
}
