# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_epiphany\raid_epiphany\raid_epiphany_knight_boss.es
#
# Warpriest: the encounter of knight_boss_phase, in bundle 4175372950
# (fnv1("raid_epiphany_knight_boss")). Three glyph plates the party holds
# wake the Warpriest; four waves of Hive (the community's four shooting
# rounds), the Oculus between them with the three monoliths to hide behind,
# and the Warpriest's own squad. Authored from the row names and the
# community description of the D1 raid; the pairing of waves with rounds is
# ours. Not written: the Taken blights, the phylactery and the lurk and psion
# turrets (README, open items).

@activity_bundle(0xF8DF2296)
objective obj_ultra_knight
objective obj_wave_1
objective obj_wave_2
objective obj_wave_3
objective obj_wave_4
objective obj_wave_trash
objective obj_wave_backfill
objective obj_glyph_guardian
objective obj_knight_guardian
squad sq_ultra_knight
squad_member sq_ultra_knight__boss
static_array<squad, 3> sq_wave_1_anchors_1
static_array<squad, 3> sq_wave_1_anchors_2
static_array<squad, 3> sq_wave_2_anchors_1
static_array<squad, 3> sq_wave_2_anchors_2
static_array<squad, 3> sq_wave_3_anchors_1
static_array<squad, 3> sq_wave_3_anchors_2
static_array<squad, 3> sq_wave_4_anchors_1
static_array<squad, 3> sq_wave_4_anchors_2
static_array<squad, 8> sq_wave_trash
static_array<squad, 4> sq_wave_backfill
static_array<squad, 6> sq_glyph_guardian
static_array<squad, 3> sq_knight_guardian
squad sq_visage
static_array<raid_epiphany_monolith, 3> monoliths
object boss_spawner_object
object o_zoom_to_object
object o_alpha_strike
sequence seq_roar
timer enrage_timer
bool boss_dead = false
bool oculus_done = false
raid_epiphany_squadwait cw_0
raid_epiphany_squadwait cw_1
raid_epiphany_squadwait cw_2
raid_epiphany_squadwait cw_3
raid_epiphany_squadwait cw_4
raid_epiphany_squadwait cw_5
raid_epiphany_squadwait cw_6
raid_epiphany_squadwait cw_7
raid_epiphany_squadwait cw_8
raid_epiphany_squadwait cw_9
raid_epiphany_squadwait cw_10
raid_epiphany_squadwait cw_11
raid_epiphany_squadwait cw_12
raid_epiphany_squadwait cw_13
raid_epiphany_squadwait cw_14
raid_epiphany_squadwait cw_15
raid_epiphany_squadwait cw_16
raid_epiphany_squadwait cw_17
raid_epiphany_squadwait cw_18
raid_epiphany_squadwait cw_19
raid_epiphany_squadwait cw_20
raid_epiphany_squadwait cw_21
raid_epiphany_squadwait cw_22
raid_epiphany_squadwait cw_23

# The wait on a squad (ours, see raid_epiphany_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
trigger_volume kv_phylactery
trigger_group t_phylactery_kill_volume bind(kv_phylactery)
def carry_mark(sq):
    if sq == sq_wave_1_anchors_1[0]:
        cw_0.mark()
    if sq == sq_wave_1_anchors_1[1]:
        cw_1.mark()
    if sq == sq_wave_1_anchors_1[2]:
        cw_2.mark()
    if sq == sq_wave_1_anchors_2[0]:
        cw_3.mark()
    if sq == sq_wave_1_anchors_2[1]:
        cw_4.mark()
    if sq == sq_wave_1_anchors_2[2]:
        cw_5.mark()
    if sq == sq_wave_2_anchors_1[0]:
        cw_6.mark()
    if sq == sq_wave_2_anchors_1[1]:
        cw_7.mark()
    if sq == sq_wave_2_anchors_1[2]:
        cw_8.mark()
    if sq == sq_wave_2_anchors_2[0]:
        cw_9.mark()
    if sq == sq_wave_2_anchors_2[1]:
        cw_10.mark()
    if sq == sq_wave_2_anchors_2[2]:
        cw_11.mark()
    if sq == sq_wave_3_anchors_1[0]:
        cw_12.mark()
    if sq == sq_wave_3_anchors_1[1]:
        cw_13.mark()
    if sq == sq_wave_3_anchors_1[2]:
        cw_14.mark()
    if sq == sq_wave_3_anchors_2[0]:
        cw_15.mark()
    if sq == sq_wave_3_anchors_2[1]:
        cw_16.mark()
    if sq == sq_wave_3_anchors_2[2]:
        cw_17.mark()
    if sq == sq_wave_4_anchors_1[0]:
        cw_18.mark()
    if sq == sq_wave_4_anchors_1[1]:
        cw_19.mark()
    if sq == sq_wave_4_anchors_1[2]:
        cw_20.mark()
    if sq == sq_wave_4_anchors_2[0]:
        cw_21.mark()
    if sq == sq_wave_4_anchors_2[1]:
        cw_22.mark()
    if sq == sq_wave_4_anchors_2[2]:
        cw_23.mark()
    pass

def squad_gone(sq):
    if sq == sq_wave_1_anchors_1[0]:
        return cw_0.gone(sq_wave_1_anchors_1[0], "sq_wave_1_anchors_1[0]", false, "")
    if sq == sq_wave_1_anchors_1[1]:
        return cw_1.gone(sq_wave_1_anchors_1[1], "sq_wave_1_anchors_1[1]", false, "")
    if sq == sq_wave_1_anchors_1[2]:
        return cw_2.gone(sq_wave_1_anchors_1[2], "sq_wave_1_anchors_1[2]", false, "")
    if sq == sq_wave_1_anchors_2[0]:
        return cw_3.gone(sq_wave_1_anchors_2[0], "sq_wave_1_anchors_2[0]", false, "")
    if sq == sq_wave_1_anchors_2[1]:
        return cw_4.gone(sq_wave_1_anchors_2[1], "sq_wave_1_anchors_2[1]", false, "")
    if sq == sq_wave_1_anchors_2[2]:
        return cw_5.gone(sq_wave_1_anchors_2[2], "sq_wave_1_anchors_2[2]", false, "")
    if sq == sq_wave_2_anchors_1[0]:
        return cw_6.gone(sq_wave_2_anchors_1[0], "sq_wave_2_anchors_1[0]", false, "")
    if sq == sq_wave_2_anchors_1[1]:
        return cw_7.gone(sq_wave_2_anchors_1[1], "sq_wave_2_anchors_1[1]", false, "")
    if sq == sq_wave_2_anchors_1[2]:
        return cw_8.gone(sq_wave_2_anchors_1[2], "sq_wave_2_anchors_1[2]", false, "")
    if sq == sq_wave_2_anchors_2[0]:
        return cw_9.gone(sq_wave_2_anchors_2[0], "sq_wave_2_anchors_2[0]", false, "")
    if sq == sq_wave_2_anchors_2[1]:
        return cw_10.gone(sq_wave_2_anchors_2[1], "sq_wave_2_anchors_2[1]", false, "")
    if sq == sq_wave_2_anchors_2[2]:
        return cw_11.gone(sq_wave_2_anchors_2[2], "sq_wave_2_anchors_2[2]", false, "")
    if sq == sq_wave_3_anchors_1[0]:
        return cw_12.gone(sq_wave_3_anchors_1[0], "sq_wave_3_anchors_1[0]", false, "")
    if sq == sq_wave_3_anchors_1[1]:
        return cw_13.gone(sq_wave_3_anchors_1[1], "sq_wave_3_anchors_1[1]", false, "")
    if sq == sq_wave_3_anchors_1[2]:
        return cw_14.gone(sq_wave_3_anchors_1[2], "sq_wave_3_anchors_1[2]", false, "")
    if sq == sq_wave_3_anchors_2[0]:
        return cw_15.gone(sq_wave_3_anchors_2[0], "sq_wave_3_anchors_2[0]", false, "")
    if sq == sq_wave_3_anchors_2[1]:
        return cw_16.gone(sq_wave_3_anchors_2[1], "sq_wave_3_anchors_2[1]", false, "")
    if sq == sq_wave_3_anchors_2[2]:
        return cw_17.gone(sq_wave_3_anchors_2[2], "sq_wave_3_anchors_2[2]", false, "")
    if sq == sq_wave_4_anchors_1[0]:
        return cw_18.gone(sq_wave_4_anchors_1[0], "sq_wave_4_anchors_1[0]", false, "")
    if sq == sq_wave_4_anchors_1[1]:
        return cw_19.gone(sq_wave_4_anchors_1[1], "sq_wave_4_anchors_1[1]", false, "")
    if sq == sq_wave_4_anchors_1[2]:
        return cw_20.gone(sq_wave_4_anchors_1[2], "sq_wave_4_anchors_1[2]", false, "")
    if sq == sq_wave_4_anchors_2[0]:
        return cw_21.gone(sq_wave_4_anchors_2[0], "sq_wave_4_anchors_2[0]", false, "")
    if sq == sq_wave_4_anchors_2[1]:
        return cw_22.gone(sq_wave_4_anchors_2[1], "sq_wave_4_anchors_2[1]", false, "")
    if sq == sq_wave_4_anchors_2[2]:
        return cw_23.gone(sq_wave_4_anchors_2[2], "sq_wave_4_anchors_2[2]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_wave_1_anchors_1[0], "sq_wave_1_anchors_1[0]", false, "") or held
        held = cw_1.observe(sq_wave_1_anchors_1[1], "sq_wave_1_anchors_1[1]", false, "") or held
        held = cw_2.observe(sq_wave_1_anchors_1[2], "sq_wave_1_anchors_1[2]", false, "") or held
        held = cw_3.observe(sq_wave_1_anchors_2[0], "sq_wave_1_anchors_2[0]", false, "") or held
        held = cw_4.observe(sq_wave_1_anchors_2[1], "sq_wave_1_anchors_2[1]", false, "") or held
        held = cw_5.observe(sq_wave_1_anchors_2[2], "sq_wave_1_anchors_2[2]", false, "") or held
        held = cw_6.observe(sq_wave_2_anchors_1[0], "sq_wave_2_anchors_1[0]", false, "") or held
        held = cw_7.observe(sq_wave_2_anchors_1[1], "sq_wave_2_anchors_1[1]", false, "") or held
        held = cw_8.observe(sq_wave_2_anchors_1[2], "sq_wave_2_anchors_1[2]", false, "") or held
        held = cw_9.observe(sq_wave_2_anchors_2[0], "sq_wave_2_anchors_2[0]", false, "") or held
        held = cw_10.observe(sq_wave_2_anchors_2[1], "sq_wave_2_anchors_2[1]", false, "") or held
        held = cw_11.observe(sq_wave_2_anchors_2[2], "sq_wave_2_anchors_2[2]", false, "") or held
        held = cw_12.observe(sq_wave_3_anchors_1[0], "sq_wave_3_anchors_1[0]", false, "") or held
        held = cw_13.observe(sq_wave_3_anchors_1[1], "sq_wave_3_anchors_1[1]", false, "") or held
        held = cw_14.observe(sq_wave_3_anchors_1[2], "sq_wave_3_anchors_1[2]", false, "") or held
        held = cw_15.observe(sq_wave_3_anchors_2[0], "sq_wave_3_anchors_2[0]", false, "") or held
        held = cw_16.observe(sq_wave_3_anchors_2[1], "sq_wave_3_anchors_2[1]", false, "") or held
        held = cw_17.observe(sq_wave_3_anchors_2[2], "sq_wave_3_anchors_2[2]", false, "") or held
        held = cw_18.observe(sq_wave_4_anchors_1[0], "sq_wave_4_anchors_1[0]", false, "") or held
        held = cw_19.observe(sq_wave_4_anchors_1[1], "sq_wave_4_anchors_1[1]", false, "") or held
        held = cw_20.observe(sq_wave_4_anchors_1[2], "sq_wave_4_anchors_1[2]", false, "") or held
        held = cw_21.observe(sq_wave_4_anchors_2[0], "sq_wave_4_anchors_2[0]", false, "") or held
        held = cw_22.observe(sq_wave_4_anchors_2[1], "sq_wave_4_anchors_2[1]", false, "") or held
        held = cw_23.observe(sq_wave_4_anchors_2[2], "sq_wave_4_anchors_2[2]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("raid_epiphany: no squad report from the game yet in this world: waits hold")

@startup()
script ss_knight_boss():
    sq_ultra_knight.set_objective(obj_ultra_knight)
    for sq in sq_wave_trash:
        sq.set_objective(obj_wave_trash)
    for sq in sq_wave_backfill:
        sq.set_objective(obj_wave_backfill)
    for sq in sq_glyph_guardian:
        sq.set_objective(obj_glyph_guardian)
    for sq in sq_knight_guardian:
        sq.set_objective(obj_knight_guardian)
    for sq in sq_wave_1_anchors_1:
        sq.set_objective(obj_wave_1)
    for sq in sq_wave_1_anchors_2:
        sq.set_objective(obj_wave_1)
    for sq in sq_wave_2_anchors_1:
        sq.set_objective(obj_wave_2)
    for sq in sq_wave_2_anchors_2:
        sq.set_objective(obj_wave_2)
    for sq in sq_wave_3_anchors_1:
        sq.set_objective(obj_wave_3)
    for sq in sq_wave_3_anchors_2:
        sq.set_objective(obj_wave_3)
    for sq in sq_wave_4_anchors_1:
        sq.set_objective(obj_wave_4)
    for sq in sq_wave_4_anchors_2:
        sq.set_objective(obj_wave_4)

def begin():
    sc_warpriest.wake()

def plates_held():
    return monoliths[0].glyph_held() and monoliths[1].glyph_held() and monoliths[2].glyph_held()

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

# One shooting round: its two anchor groups, its pair of trash squads and one
# backfill squad (8 trash and 4 backfill squads over four waves).
def place_wave(n):
    if n == 1:
        for sq in sq_wave_1_anchors_1:
            carry_mark(sq)
            sq.place()
        for sq in sq_wave_1_anchors_2:
            carry_mark(sq)
            sq.place()
    elif n == 2:
        for sq in sq_wave_2_anchors_1:
            carry_mark(sq)
            sq.place()
        for sq in sq_wave_2_anchors_2:
            carry_mark(sq)
            sq.place()
    elif n == 3:
        for sq in sq_wave_3_anchors_1:
            carry_mark(sq)
            sq.place()
        for sq in sq_wave_3_anchors_2:
            carry_mark(sq)
            sq.place()
    else:
        for sq in sq_wave_4_anchors_1:
            carry_mark(sq)
            sq.place()
        for sq in sq_wave_4_anchors_2:
            carry_mark(sq)
            sq.place()
    sq_wave_trash[(n - 1) * 2].place()
    sq_wave_trash[(n - 1) * 2 + 1].place()
    sq_wave_backfill[n - 1].place()

def wave_dead(n):
    if n == 1:
        return group_dead(sq_wave_1_anchors_1) and group_dead(sq_wave_1_anchors_2)
    elif n == 2:
        return group_dead(sq_wave_2_anchors_1) and group_dead(sq_wave_2_anchors_2)
    elif n == 3:
        return group_dead(sq_wave_3_anchors_1) and group_dead(sq_wave_3_anchors_2)
    return group_dead(sq_wave_4_anchors_1) and group_dead(sq_wave_4_anchors_2)

script sc_warpriest():
    for monolith in monoliths:
        monolith.raise_glyph()
    # He wakes when all three plates are held (community (Destinypedia),
    # unverified).
    sleep_until(plates_held())
    seq_roar.start()
    boss_spawner_object.create()
    sq_ultra_knight.place()
    for sq in sq_knight_guardian:
        carry_mark(sq)
        sq.place()
    for sq in sq_glyph_guardian:
        carry_mark(sq)
        sq.place()
    # community (Destinypedia), unverified: ten minutes; the sources also say
    # four shooting rounds, and disagree. The timer only runs here.
    enrage_timer.reset(600)
    enrage_timer.start()
    for n in range(1, 5):
        place_wave(n)
        sleep_until(wave_dead(n))
        # After a round the Oculus looks: the party hides behind a monolith,
        # each used once (three monoliths, four rounds: the last round has none
        # left, which is the wipe the community describes).
        if n < 4:
            monoliths[n - 1].raise_stone()
            sleep_until(monoliths[n - 1].hidden_behind())
            monoliths[n - 1].spend()
    sleep_until(not sq_ultra_knight__boss.is_alive())
    boss_dead = true
    t_phylactery_kill_volume.deactivate()
    oculus_done = true

def cleared():
    return boss_dead

def enraged():
    return enrage_timer.is_expired()
