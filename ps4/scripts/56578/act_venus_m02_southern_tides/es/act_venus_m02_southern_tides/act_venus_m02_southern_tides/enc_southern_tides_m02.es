# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_venus_m02_southern_tides\act_venus_m02_southern_tides\enc_southern_tides_m02.es
#
# Southern Tides: the encounter of phase01 and phase02, in the bundle enc_southern_tides_m02
# (slice set 168). Nine Fallen squads and two dropships (with pilots), eight Vex cloud squads
# (with pilots), and four waves of Vex (the fourth with a hydra). Authored from the row names; the
# order, and which squads belong to which objective, are ours (the rows say neither). Not written:
# the dynamic and explosive candy objects, the firing areas and their influencers, the squad
# groups (the rows list no children), the follow task (obj_southern_tides_m02__follow_vex_task),
# the bubble and drop monitors, the dropships' control-point sets and the kill volumes.

@activity_bundle("enc_southern_tides_m02")
bool secure_done = false
bool defend_done = false
trigger_volume tv_fallen_fallback01
player_trigger pt_fallen_fallback01 bind(tv_fallen_fallback01)
trigger_volume tv_fallen_fallback02
player_trigger pt_fallen_fallback02 bind(tv_fallen_fallback02)
squad sq_vexcloud_gate1
squad sq_vexcloud_gate2
squad sq_vexcloud_center
squad sq_vexcloud_dome1
squad sq_vexcloud_dome2
squad sq_vexcloud_square
squad sq_vexcloud_round
squad sq_vexcloud_ruins
objective obj_southern_tides_m02
squad sq_fallen01
squad sq_fallen02
squad sq_fallen03
squad sq_fallen04
squad sq_fallen05
squad sq_fallen08
squad sq_fallen09
squad sq_fallen07
squad sq_fallen06
squad sq_wave1_v1
squad sq_wave1_v3
squad sq_wave1_v4
squad sq_wave1_v2
squad sq_wave1_v5
squad sq_wave2_v1
squad sq_wave2_v6
squad sq_wave2_v7
squad sq_wave2_v3
squad sq_wave2_v4
squad sq_wave2_v2
squad sq_wave2_v5
squad sq_wave2_v8
squad sq_wave4_v2
squad sq_wave3_v1
squad sq_wave3_v2
squad sq_wave3_v3
squad sq_wave3_v4
squad sq_wave3_v5
squad sq_wave3_v6
squad sq_wave3_v7
squad sq_wave3_v8
squad sq_wave4_v5
squad sq_wave4_v1
squad sq_wave4_v3
squad sq_wave4_v4
squad sq_wave4_v6
act_venus_m02_southern_tides_squadwait cw_0
act_venus_m02_southern_tides_squadwait cw_1
act_venus_m02_southern_tides_squadwait cw_2
act_venus_m02_southern_tides_squadwait cw_3
act_venus_m02_southern_tides_squadwait cw_4
act_venus_m02_southern_tides_squadwait cw_5
act_venus_m02_southern_tides_squadwait cw_6
act_venus_m02_southern_tides_squadwait cw_7
act_venus_m02_southern_tides_squadwait cw_8
act_venus_m02_southern_tides_squadwait cw_9
act_venus_m02_southern_tides_squadwait cw_11
act_venus_m02_southern_tides_squadwait cw_12
act_venus_m02_southern_tides_squadwait cw_14
act_venus_m02_southern_tides_squadwait cw_16
act_venus_m02_southern_tides_squadwait cw_17
act_venus_m02_southern_tides_squadwait cw_19
act_venus_m02_southern_tides_squadwait cw_20
act_venus_m02_southern_tides_squadwait cw_22
act_venus_m02_southern_tides_squadwait cw_23
act_venus_m02_southern_tides_squadwait cw_24
act_venus_m02_southern_tides_squadwait cw_25
act_venus_m02_southern_tides_squadwait cw_26
act_venus_m02_southern_tides_squadwait cw_31
act_venus_m02_southern_tides_squadwait cw_34
static_array<object, 12> candy_dynamic_objects
encounter_handle bundle_7e8804eb  # recorded sequences

bool seq_at_a97f1230 = false  # recorded sequences
def arm_squad(sq):
    sq.set_objective(obj_southern_tides_m02)

# The wait on a squad (ours, see act_venus_m02_southern_tides_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen01:
        cw_0.mark()
    if sq == sq_fallen02:
        cw_1.mark()
    if sq == sq_fallen03:
        cw_2.mark()
    if sq == sq_fallen04:
        cw_3.mark()
    if sq == sq_fallen05:
        cw_4.mark()
    if sq == sq_fallen08:
        cw_5.mark()
    if sq == sq_fallen09:
        cw_6.mark()
    if sq == sq_fallen06:
        cw_7.mark()
    if sq == sq_fallen07:
        cw_8.mark()
    if sq == sq_wave1_v1:
        cw_9.mark()
    if sq == sq_wave1_v3:
        cw_11.mark()
    if sq == sq_wave1_v4:
        cw_12.mark()
    if sq == sq_wave2_v1:
        cw_14.mark()
    if sq == sq_wave2_v3:
        cw_16.mark()
    if sq == sq_wave2_v4:
        cw_17.mark()
    if sq == sq_wave2_v6:
        cw_19.mark()
    if sq == sq_wave2_v7:
        cw_20.mark()
    if sq == sq_wave3_v1:
        cw_22.mark()
    if sq == sq_wave3_v2:
        cw_23.mark()
    if sq == sq_wave3_v3:
        cw_24.mark()
    if sq == sq_wave3_v4:
        cw_25.mark()
    if sq == sq_wave3_v5:
        cw_26.mark()
    if sq == sq_wave4_v2:
        cw_31.mark()
    if sq == sq_wave4_v5:
        cw_34.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen01:
        return cw_0.gone(sq_fallen01, "sq_fallen01", false, "")
    if sq == sq_fallen02:
        return cw_1.gone(sq_fallen02, "sq_fallen02", false, "")
    if sq == sq_fallen03:
        return cw_2.gone(sq_fallen03, "sq_fallen03", false, "")
    if sq == sq_fallen04:
        return cw_3.gone(sq_fallen04, "sq_fallen04", false, "")
    if sq == sq_fallen05:
        return cw_4.gone(sq_fallen05, "sq_fallen05", false, "")
    if sq == sq_fallen08:
        return cw_5.gone(sq_fallen08, "sq_fallen08", false, "")
    if sq == sq_fallen09:
        return cw_6.gone(sq_fallen09, "sq_fallen09", false, "")
    if sq == sq_fallen06:
        return cw_7.gone(sq_fallen06, "sq_fallen06", false, "")
    if sq == sq_fallen07:
        return cw_8.gone(sq_fallen07, "sq_fallen07", false, "")
    if sq == sq_wave1_v1:
        return cw_9.gone(sq_wave1_v1, "sq_wave1_v1", false, "")
    if sq == sq_wave1_v3:
        return cw_11.gone(sq_wave1_v3, "sq_wave1_v3", false, "")
    if sq == sq_wave1_v4:
        return cw_12.gone(sq_wave1_v4, "sq_wave1_v4", false, "")
    if sq == sq_wave2_v1:
        return cw_14.gone(sq_wave2_v1, "sq_wave2_v1", true, "in the last fight of this world, before its end")
    if sq == sq_wave2_v3:
        return cw_16.gone(sq_wave2_v3, "sq_wave2_v3", true, "in the last fight of this world, before its end")
    if sq == sq_wave2_v4:
        return cw_17.gone(sq_wave2_v4, "sq_wave2_v4", true, "in the last fight of this world, before its end")
    if sq == sq_wave2_v6:
        return cw_19.gone(sq_wave2_v6, "sq_wave2_v6", true, "in the last fight of this world, before its end")
    if sq == sq_wave2_v7:
        return cw_20.gone(sq_wave2_v7, "sq_wave2_v7", true, "in the last fight of this world, before its end")
    if sq == sq_wave3_v1:
        return cw_22.gone(sq_wave3_v1, "sq_wave3_v1", true, "in the last fight of this world, before its end")
    if sq == sq_wave3_v2:
        return cw_23.gone(sq_wave3_v2, "sq_wave3_v2", true, "in the last fight of this world, before its end")
    if sq == sq_wave3_v3:
        return cw_24.gone(sq_wave3_v3, "sq_wave3_v3", true, "in the last fight of this world, before its end")
    if sq == sq_wave3_v4:
        return cw_25.gone(sq_wave3_v4, "sq_wave3_v4", true, "in the last fight of this world, before its end")
    if sq == sq_wave3_v5:
        return cw_26.gone(sq_wave3_v5, "sq_wave3_v5", true, "in the last fight of this world, before its end")
    if sq == sq_wave4_v2:
        return cw_31.gone(sq_wave4_v2, "sq_wave4_v2", true, "in the last fight of this world, before its end")
    if sq == sq_wave4_v5:
        return cw_34.gone(sq_wave4_v5, "sq_wave4_v5", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_fallen01, "sq_fallen01", false, "") or held
        held = cw_1.observe(sq_fallen02, "sq_fallen02", false, "") or held
        held = cw_2.observe(sq_fallen03, "sq_fallen03", false, "") or held
        held = cw_3.observe(sq_fallen04, "sq_fallen04", false, "") or held
        held = cw_4.observe(sq_fallen05, "sq_fallen05", false, "") or held
        held = cw_5.observe(sq_fallen08, "sq_fallen08", false, "") or held
        held = cw_6.observe(sq_fallen09, "sq_fallen09", false, "") or held
        held = cw_7.observe(sq_fallen06, "sq_fallen06", false, "") or held
        held = cw_8.observe(sq_fallen07, "sq_fallen07", false, "") or held
        held = cw_9.observe(sq_wave1_v1, "sq_wave1_v1", false, "") or held
        held = cw_11.observe(sq_wave1_v3, "sq_wave1_v3", false, "") or held
        held = cw_12.observe(sq_wave1_v4, "sq_wave1_v4", false, "") or held
        held = cw_14.observe(sq_wave2_v1, "sq_wave2_v1", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(sq_wave2_v3, "sq_wave2_v3", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(sq_wave2_v4, "sq_wave2_v4", true, "in the last fight of this world, before its end") or held
        held = cw_19.observe(sq_wave2_v6, "sq_wave2_v6", true, "in the last fight of this world, before its end") or held
        held = cw_20.observe(sq_wave2_v7, "sq_wave2_v7", true, "in the last fight of this world, before its end") or held
        held = cw_22.observe(sq_wave3_v1, "sq_wave3_v1", true, "in the last fight of this world, before its end") or held
        held = cw_23.observe(sq_wave3_v2, "sq_wave3_v2", true, "in the last fight of this world, before its end") or held
        held = cw_24.observe(sq_wave3_v3, "sq_wave3_v3", true, "in the last fight of this world, before its end") or held
        held = cw_25.observe(sq_wave3_v4, "sq_wave3_v4", true, "in the last fight of this world, before its end") or held
        held = cw_26.observe(sq_wave3_v5, "sq_wave3_v5", true, "in the last fight of this world, before its end") or held
        held = cw_31.observe(sq_wave4_v2, "sq_wave4_v2", true, "in the last fight of this world, before its end") or held
        held = cw_34.observe(sq_wave4_v5, "sq_wave4_v5", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_venus_m02_southern_tides: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_11.pending() or cw_12.pending() or cw_14.pending() or cw_16.pending() or cw_17.pending() or cw_19.pending() or cw_20.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_31.pending() or cw_34.pending():
            if idle_after([sq_fallen01, sq_fallen02, sq_fallen03, sq_fallen04, sq_fallen05, sq_fallen08, sq_fallen09, sq_fallen06, sq_fallen07, sq_wave1_v1, sq_wave1_v3, sq_wave1_v4, sq_wave2_v1, sq_wave2_v3, sq_wave2_v4, sq_wave2_v6, sq_wave2_v7, sq_wave3_v1, sq_wave3_v2, sq_wave3_v3, sq_wave3_v4, sq_wave3_v5, sq_wave4_v2, sq_wave4_v5], []) > 0:
                cw_0.give_up("sq_fallen01", sq_fallen01, false)
                cw_1.give_up("sq_fallen02", sq_fallen02, false)
                cw_2.give_up("sq_fallen03", sq_fallen03, false)
                cw_3.give_up("sq_fallen04", sq_fallen04, false)
                cw_4.give_up("sq_fallen05", sq_fallen05, true)
                cw_5.give_up("sq_fallen08", sq_fallen08, true)
                cw_6.give_up("sq_fallen09", sq_fallen09, true)
                cw_7.give_up("sq_fallen06", sq_fallen06, false)
                cw_8.give_up("sq_fallen07", sq_fallen07, true)
                cw_9.give_up("sq_wave1_v1", sq_wave1_v1, true)
                cw_11.give_up("sq_wave1_v3", sq_wave1_v3, true)
                cw_12.give_up("sq_wave1_v4", sq_wave1_v4, true)
                cw_14.give_up("sq_wave2_v1", sq_wave2_v1, true)
                cw_16.give_up("sq_wave2_v3", sq_wave2_v3, true)
                cw_17.give_up("sq_wave2_v4", sq_wave2_v4, true)
                cw_19.give_up("sq_wave2_v6", sq_wave2_v6, true)
                cw_20.give_up("sq_wave2_v7", sq_wave2_v7, true)
                cw_22.give_up("sq_wave3_v1", sq_wave3_v1, true)
                cw_23.give_up("sq_wave3_v2", sq_wave3_v2, true)
                cw_24.give_up("sq_wave3_v3", sq_wave3_v3, true)
                cw_25.give_up("sq_wave3_v4", sq_wave3_v4, true)
                cw_26.give_up("sq_wave3_v5", sq_wave3_v5, true)
                cw_31.give_up("sq_wave4_v2", sq_wave4_v2, true)
                cw_34.give_up("sq_wave4_v5", sq_wave4_v5, true)
            elif (cw_0.met(sq_fallen01) or cw_1.met(sq_fallen02) or cw_2.met(sq_fallen03) or cw_3.met(sq_fallen04) or cw_4.met(sq_fallen05) or cw_5.met(sq_fallen08) or cw_6.met(sq_fallen09) or cw_7.met(sq_fallen06) or cw_8.met(sq_fallen07) or cw_9.met(sq_wave1_v1) or cw_11.met(sq_wave1_v3) or cw_12.met(sq_wave1_v4) or cw_14.met(sq_wave2_v1) or cw_16.met(sq_wave2_v3) or cw_17.met(sq_wave2_v4) or cw_19.met(sq_wave2_v6) or cw_20.met(sq_wave2_v7) or cw_22.met(sq_wave3_v1) or cw_23.met(sq_wave3_v2) or cw_24.met(sq_wave3_v3) or cw_25.met(sq_wave3_v4) or cw_26.met(sq_wave3_v5) or cw_31.met(sq_wave4_v2) or cw_34.met(sq_wave4_v5)) and fight_quiet([sq_fallen01, sq_fallen02, sq_fallen03, sq_fallen04, sq_fallen05, sq_fallen08, sq_fallen09, sq_fallen06, sq_fallen07, sq_wave1_v1, sq_wave1_v3, sq_wave1_v4, sq_wave2_v1, sq_wave2_v3, sq_wave2_v4, sq_wave2_v6, sq_wave2_v7, sq_wave3_v1, sq_wave3_v2, sq_wave3_v3, sq_wave3_v4, sq_wave3_v5, sq_wave4_v2, sq_wave4_v5]):
                cw_0.leave_out("sq_fallen01", sq_fallen01)
                cw_1.leave_out("sq_fallen02", sq_fallen02)
                cw_2.leave_out("sq_fallen03", sq_fallen03)
                cw_3.leave_out("sq_fallen04", sq_fallen04)
                cw_4.leave_out("sq_fallen05", sq_fallen05)
                cw_5.leave_out("sq_fallen08", sq_fallen08)
                cw_6.leave_out("sq_fallen09", sq_fallen09)
                cw_7.leave_out("sq_fallen06", sq_fallen06)
                cw_8.leave_out("sq_fallen07", sq_fallen07)
                cw_9.leave_out("sq_wave1_v1", sq_wave1_v1)
                cw_11.leave_out("sq_wave1_v3", sq_wave1_v3)
                cw_12.leave_out("sq_wave1_v4", sq_wave1_v4)
                cw_14.leave_out("sq_wave2_v1", sq_wave2_v1)
                cw_16.leave_out("sq_wave2_v3", sq_wave2_v3)
                cw_17.leave_out("sq_wave2_v4", sq_wave2_v4)
                cw_19.leave_out("sq_wave2_v6", sq_wave2_v6)
                cw_20.leave_out("sq_wave2_v7", sq_wave2_v7)
                cw_22.leave_out("sq_wave3_v1", sq_wave3_v1)
                cw_23.leave_out("sq_wave3_v2", sq_wave3_v2)
                cw_24.leave_out("sq_wave3_v3", sq_wave3_v3)
                cw_25.leave_out("sq_wave3_v4", sq_wave3_v4)
                cw_26.leave_out("sq_wave3_v5", sq_wave3_v5)
                cw_31.leave_out("sq_wave4_v2", sq_wave4_v2)
                cw_34.leave_out("sq_wave4_v5", sq_wave4_v5)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_fallen05:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen08:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen09:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen07:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave1_v1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave1_v3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave1_v4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_v1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_v3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_v4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_v6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_v7:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave3_v1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave3_v2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave3_v3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave3_v4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave3_v5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave4_v2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave4_v5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    return false

def lone_up(squads, groups):
    for sq in squads:
        if lone(sq):
            return true
    for group in groups:
        for sq in group:
            if lone(sq):
                return true
    return false

# Ours: a fight that had a clock before, or the last fight of the world (never its boss), also goes on once nothing in it has changed for
# 180 s (no loss, no new body, no new squad; 240 s with one body left) while the party was in the area with nobody down
def squad_still(sq):
    if sq == sq_fallen01:
        return cw_0.still_for()
    if sq == sq_fallen02:
        return cw_1.still_for()
    if sq == sq_fallen03:
        return cw_2.still_for()
    if sq == sq_fallen04:
        return cw_3.still_for()
    if sq == sq_fallen05:
        return cw_4.still_for()
    if sq == sq_fallen08:
        return cw_5.still_for()
    if sq == sq_fallen09:
        return cw_6.still_for()
    if sq == sq_fallen06:
        return cw_7.still_for()
    if sq == sq_fallen07:
        return cw_8.still_for()
    if sq == sq_wave1_v1:
        return cw_9.still_for()
    if sq == sq_wave1_v3:
        return cw_11.still_for()
    if sq == sq_wave1_v4:
        return cw_12.still_for()
    if sq == sq_wave2_v1:
        return cw_14.still_for()
    if sq == sq_wave2_v3:
        return cw_16.still_for()
    if sq == sq_wave2_v4:
        return cw_17.still_for()
    if sq == sq_wave2_v6:
        return cw_19.still_for()
    if sq == sq_wave2_v7:
        return cw_20.still_for()
    if sq == sq_wave3_v1:
        return cw_22.still_for()
    if sq == sq_wave3_v2:
        return cw_23.still_for()
    if sq == sq_wave3_v3:
        return cw_24.still_for()
    if sq == sq_wave3_v4:
        return cw_25.still_for()
    if sq == sq_wave3_v5:
        return cw_26.still_for()
    if sq == sq_wave4_v2:
        return cw_31.still_for()
    if sq == sq_wave4_v5:
        return cw_34.still_for()
    return -1

# the seconds without a change after which this fight counts as idle, once it has had them; 0 before
def idle_after(squads, groups):
    least = -1
    left = 0
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and (least < 0 or v < least):
            least = v
        if v >= 0 and v < 180:
            return 0
        if v >= 0 and sq.was_reported_alive():
            left = left + sq.alive_count()
    for group in groups:
        for sq in group:
            v = squad_still(sq)
            if v >= 0 and (least < 0 or v < least):
                least = v
            if v >= 0 and v < 180:
                return 0
            if v >= 0 and sq.was_reported_alive():
                left = left + sq.alive_count()
    if left != 1 and least >= 180:
        return 180
    if least >= 240:
        return 240
    return 0

# the same with the shorter time a squad the client never reported gets
def fight_quiet(squads):
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and v < 60:
            return false
    return true

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        carry_mark(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            carry_mark(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def arrays_dead(groups):
    ok = true
    for group in groups:
        for sq in group:
            if not squad_gone(sq):
                ok = false
    return ok

def squads_dead(squads, groups):
    a = group_dead(squads)
    b = arrays_dead(groups)
    return a and b

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_follow():
    sc_follow.wake()

script sc_follow():
    place_squads([sq_vexcloud_gate1, sq_vexcloud_gate2, sq_vexcloud_center, sq_vexcloud_dome1, sq_vexcloud_dome2, sq_vexcloud_square, sq_vexcloud_round, sq_vexcloud_ruins], [])

def begin_secure():
    sc_secure.wake()

# Seven groups at once and two more after 60 and 105 s, or sooner when the first are down (Project Golden Age's recording of the original).
script sc_secure():
    place_squads([sq_fallen01, sq_fallen02, sq_fallen03, sq_fallen04, sq_fallen05, sq_fallen08, sq_fallen09], [])
    sleep_until_timeout(squads_dead([sq_fallen01, sq_fallen02, sq_fallen03, sq_fallen04], []), 60)
    place_squads([sq_fallen07], [])
    sleep_until_timeout(squads_dead([sq_fallen01, sq_fallen02, sq_fallen03, sq_fallen04, sq_fallen05, sq_fallen08, sq_fallen09], []), 45)
    place_squads([sq_fallen06], [])
    sleep_until(squads_dead([sq_fallen01, sq_fallen02, sq_fallen03, sq_fallen04, sq_fallen05, sq_fallen06, sq_fallen07, sq_fallen08, sq_fallen09], []))
    secure_done = true

def secured():
    return secure_done

def begin_defend():
    sc_defend.wake()

# one recording: three waves, each squad on these clocks, the next 11 s after the last kill (ours: the groups may be picked at random there)
script sc_defend():
    place_squads([sq_wave1_v1], [])
    seq_at_a97f1230 = true  # recorded sequences
    sleep(9.8)
    place_squads([sq_wave1_v3], [])
    sleep(4.3)
    place_squads([sq_wave1_v4], [])
    sleep_until(squads_dead([sq_wave1_v1, sq_wave1_v3, sq_wave1_v4], []))
    sleep(11)
    place_squads([sq_wave2_v1], [])
    sleep(9.7)
    place_squads([sq_wave2_v6, sq_wave2_v7], [])
    sleep(9.4)
    place_squads([sq_wave2_v3, sq_wave2_v4], [])
    sleep_until(squads_dead([sq_wave2_v1, sq_wave2_v3, sq_wave2_v4, sq_wave2_v6, sq_wave2_v7], []))
    sleep(11)
    place_squads([sq_wave4_v2], [])
    sleep(18)
    place_squads([sq_wave3_v1, sq_wave3_v2, sq_wave3_v3, sq_wave3_v4, sq_wave3_v5, sq_wave4_v5], [])
    sleep_until(squads_dead([sq_wave3_v1, sq_wave3_v2, sq_wave3_v3, sq_wave3_v4, sq_wave3_v5, sq_wave4_v2, sq_wave4_v5], []))
    defend_done = true

def defended():
    return defend_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_vexcloud_gate1.area_entered()

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    candy_dynamic_objects[0].create()
    candy_dynamic_objects[10].create()
    candy_dynamic_objects[11].create()
    candy_dynamic_objects[1].create()
    candy_dynamic_objects[2].create()
    candy_dynamic_objects[3].create()
    candy_dynamic_objects[4].create()
    candy_dynamic_objects[5].create()
    candy_dynamic_objects[6].create()
    candy_dynamic_objects[7].create()
    candy_dynamic_objects[8].create()
    candy_dynamic_objects[9].create()

@startup()
script sc_area():
    make_area()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_fallen06.was_reported_alive())
    sleep_until(sq_fallen06.alive_count() == 0)
    sleep(2)
    bundle_7e8804eb.seq_act_venus_m2_cue1_music.cue_mask(1)
    bundle_7e8804eb.seq_act_venus_m2_cue1_music.cue_start()

@startup()
script seq_cue_2():
    sleep_until(sq_fallen03.was_reported_alive())
    sleep_until(sq_fallen03.alive_count() == 0)
    sleep(1.2)
    bundle_7e8804eb.seq_vn02_020_s020.cue_start()

@startup()
script seq_cue_3():
    sleep_until(seq_at_a97f1230)
    sleep(2)
    bundle_7e8804eb.seq_vn02_020_s050.cue_start()

@startup()
script seq_cue_4():
    sleep_until(sq_wave1_v4.was_reported_alive())
    sleep_until(sq_wave1_v4.alive_count() == 0)
    sleep(6.1)
    bundle_7e8804eb.seq_vn02_020_s060.cue_start()

@startup()
script seq_cue_5():
    sleep_until(sq_wave2_v4.was_reported_alive())
    sleep_until(sq_wave2_v4.alive_count() == 0)
    sleep(5.8)
    bundle_7e8804eb.seq_vn02_020_s065.cue_start()

@startup()
script seq_cue_6():
    sleep_until(bundle_7e8804eb.seq_vn02_020_s065.is_done())
    sleep(2.1)
    bundle_7e8804eb.seq_act_venus_m2_cue1_music.cue_mask(15)

@startup()
script seq_cue_7():
    sleep_until(seq_at_a97f1230)
    sleep(1)
    bundle_7e8804eb.seq_act_venus_m2_cue1_music.cue_mask(3)

@startup()
script seq_cue_8():
    sleep_until(bundle_7e8804eb.seq_vn02_020_s060.is_done())
    sleep(0.8)
    bundle_7e8804eb.seq_act_venus_m2_cue1_music.cue_mask(7)

@startup()
script seq_cue_9():
    sleep_until(sq_wave3_v5.was_reported_alive())
    sleep_until(sq_wave3_v5.alive_count() == 0)
    sleep(2.2)
    bundle_7e8804eb.seq_act_venus_m2_cue1_music.cue_stop()
# end of recorded sequences
