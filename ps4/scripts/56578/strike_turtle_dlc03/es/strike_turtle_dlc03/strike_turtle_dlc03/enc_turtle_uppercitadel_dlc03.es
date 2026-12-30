# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_turtle_dlc03\strike_turtle_dlc03\enc_turtle_uppercitadel_dlc03.es
#
# The upper citadel: the encounter of phase01, in the bundle enc_turtle_uppercitadel_dlc03 (slice
# set 96). The Hive set (the overlook, the lower hall, three rounds of left, right and rear waves
# with sustain squads, and the wave boss: a wave-boss squad and two ogre squads with members
# __ogre) and, not written, the Fallen set (the _fallen squads and the two hive_fallen mixes).
# Authored from the row names; the order, and the number in a name as the round, are ours. Not
# written: the three seraph turrets, the bone traps, the ogre-roar and fly-by volumes, the kill
# volume, the Fallen set's and the backup AI objectives and the squad groups (the rows list no
# children). The gate to the lower citadel (three locks and o_door_dummy) and the scan sphere are
# in the same places as in The Summoning Pits and play as there (the door panel's own positions
# are not written). The lower hall's squads come at either of two volumes, one of them behind the
# gate, and nothing waits on them. The AI objectives' tasks are those of The Summoning Pits'
# squads of the same names; the two ogres get none. The tendril clouds are made by objects.mjs.

@activity_bundle("enc_turtle_uppercitadel_dlc03")
bool round1_done = false
bool round2_done = false
bool round3_done = false
bool boss_done = false
trigger_volume tv_spawn_skirmish
player_trigger pt_spawn_skirmish bind(tv_spawn_skirmish)
trigger_volume tv_room_b_spawn
player_trigger pt_room_b_spawn bind(tv_room_b_spawn)
object o_gate_lock01
object o_gate_lock02
object o_gate_lock03
object o_door_dummy
object o_scan_sphere_1
object o_strike2_norender_scan
squad sq_overlook_hive01a
squad sq_overlook_hive01b
squad sq_overlook_hive02
objective obj_uppercitadel_trash
squad sq_lowerhall_bouncer01
squad sq_lowerhall_hive01
squad sq_lowerhall_hive03
squad sq_wave_left01
squad sq_wave_right01
squad sq_wave_rear01
squad sq_wave_rear02
objective obj_uppercitadel_objective
squad sq_wave_left02
squad sq_wave_right02
squad sq_wave_left_sustain01
squad sq_wave_right_sustain01
squad sq_wave_rear03
squad sq_wave_left03
squad sq_wave_right03
squad sq_wave_left_sustain02
squad sq_wave_right_sustain02
squad sq_wave_rear04
squad sq_wave_boss
squad sq_wave_boss_ogre
squad sq_wave_boss_ogre_1
strike_turtle_dlc03_interact pf_i_door_placement
strike_turtle_dlc03_squadwait cw_0
strike_turtle_dlc03_squadwait cw_1
strike_turtle_dlc03_squadwait cw_2
strike_turtle_dlc03_squadwait cw_3
strike_turtle_dlc03_squadwait cw_4
strike_turtle_dlc03_squadwait cw_5
strike_turtle_dlc03_squadwait cw_6
strike_turtle_dlc03_squadwait cw_7
strike_turtle_dlc03_squadwait cw_8
strike_turtle_dlc03_squadwait cw_9
strike_turtle_dlc03_squadwait cw_10
strike_turtle_dlc03_squadwait cw_11
strike_turtle_dlc03_squadwait cw_12
strike_turtle_dlc03_squadwait cw_13
strike_turtle_dlc03_squadwait cw_14
strike_turtle_dlc03_squadwait cw_15
strike_turtle_dlc03_squadwait cw_16
static_array<strike_turtle_dlc03_area_o_siva_tendril_cloud, 9> pf_siva_tendril_cloud

def arm_squad(sq):
    pass

# The wait on a squad (ours, see strike_turtle_dlc03_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_wave_left01:
        cw_0.mark()
    if sq == sq_wave_right01:
        cw_1.mark()
    if sq == sq_wave_rear01:
        cw_2.mark()
    if sq == sq_wave_rear02:
        cw_3.mark()
    if sq == sq_wave_left02:
        cw_4.mark()
    if sq == sq_wave_right02:
        cw_5.mark()
    if sq == sq_wave_left_sustain01:
        cw_6.mark()
    if sq == sq_wave_right_sustain01:
        cw_7.mark()
    if sq == sq_wave_rear03:
        cw_8.mark()
    if sq == sq_wave_left03:
        cw_9.mark()
    if sq == sq_wave_right03:
        cw_10.mark()
    if sq == sq_wave_left_sustain02:
        cw_11.mark()
    if sq == sq_wave_right_sustain02:
        cw_12.mark()
    if sq == sq_wave_rear04:
        cw_13.mark()
    if sq == sq_wave_boss:
        cw_14.mark()
    if sq == sq_wave_boss_ogre:
        cw_15.mark()
    if sq == sq_wave_boss_ogre_1:
        cw_16.mark()
    pass

def squad_gone(sq):
    if sq == sq_wave_left01:
        return cw_0.gone(sq_wave_left01, "sq_wave_left01", false, "")
    if sq == sq_wave_right01:
        return cw_1.gone(sq_wave_right01, "sq_wave_right01", false, "")
    if sq == sq_wave_rear01:
        return cw_2.gone(sq_wave_rear01, "sq_wave_rear01", false, "")
    if sq == sq_wave_rear02:
        return cw_3.gone(sq_wave_rear02, "sq_wave_rear02", false, "")
    if sq == sq_wave_left02:
        return cw_4.gone(sq_wave_left02, "sq_wave_left02", false, "")
    if sq == sq_wave_right02:
        return cw_5.gone(sq_wave_right02, "sq_wave_right02", false, "")
    if sq == sq_wave_left_sustain01:
        return cw_6.gone(sq_wave_left_sustain01, "sq_wave_left_sustain01", false, "")
    if sq == sq_wave_right_sustain01:
        return cw_7.gone(sq_wave_right_sustain01, "sq_wave_right_sustain01", false, "")
    if sq == sq_wave_rear03:
        return cw_8.gone(sq_wave_rear03, "sq_wave_rear03", false, "")
    if sq == sq_wave_left03:
        return cw_9.gone(sq_wave_left03, "sq_wave_left03", false, "")
    if sq == sq_wave_right03:
        return cw_10.gone(sq_wave_right03, "sq_wave_right03", false, "")
    if sq == sq_wave_left_sustain02:
        return cw_11.gone(sq_wave_left_sustain02, "sq_wave_left_sustain02", false, "")
    if sq == sq_wave_right_sustain02:
        return cw_12.gone(sq_wave_right_sustain02, "sq_wave_right_sustain02", false, "")
    if sq == sq_wave_rear04:
        return cw_13.gone(sq_wave_rear04, "sq_wave_rear04", false, "")
    if sq == sq_wave_boss:
        return cw_14.gone(sq_wave_boss, "sq_wave_boss", false, "")
    if sq == sq_wave_boss_ogre:
        return cw_15.gone(sq_wave_boss_ogre, "sq_wave_boss_ogre", false, "")
    if sq == sq_wave_boss_ogre_1:
        return cw_16.gone(sq_wave_boss_ogre_1, "sq_wave_boss_ogre_1", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_wave_left01, "sq_wave_left01", false, "") or held
        held = cw_1.observe(sq_wave_right01, "sq_wave_right01", false, "") or held
        held = cw_2.observe(sq_wave_rear01, "sq_wave_rear01", false, "") or held
        held = cw_3.observe(sq_wave_rear02, "sq_wave_rear02", false, "") or held
        held = cw_4.observe(sq_wave_left02, "sq_wave_left02", false, "") or held
        held = cw_5.observe(sq_wave_right02, "sq_wave_right02", false, "") or held
        held = cw_6.observe(sq_wave_left_sustain01, "sq_wave_left_sustain01", false, "") or held
        held = cw_7.observe(sq_wave_right_sustain01, "sq_wave_right_sustain01", false, "") or held
        held = cw_8.observe(sq_wave_rear03, "sq_wave_rear03", false, "") or held
        held = cw_9.observe(sq_wave_left03, "sq_wave_left03", false, "") or held
        held = cw_10.observe(sq_wave_right03, "sq_wave_right03", false, "") or held
        held = cw_11.observe(sq_wave_left_sustain02, "sq_wave_left_sustain02", false, "") or held
        held = cw_12.observe(sq_wave_right_sustain02, "sq_wave_right_sustain02", false, "") or held
        held = cw_13.observe(sq_wave_rear04, "sq_wave_rear04", false, "") or held
        held = cw_14.observe(sq_wave_boss, "sq_wave_boss", false, "") or held
        held = cw_15.observe(sq_wave_boss_ogre, "sq_wave_boss_ogre", false, "") or held
        held = cw_16.observe(sq_wave_boss_ogre_1, "sq_wave_boss_ogre_1", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_turtle_dlc03: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_15.pending() or cw_16.pending():
            if idle_after([sq_wave_left01, sq_wave_right01, sq_wave_rear01, sq_wave_rear02, sq_wave_left02, sq_wave_right02, sq_wave_left_sustain01, sq_wave_right_sustain01, sq_wave_rear03, sq_wave_left03, sq_wave_right03, sq_wave_left_sustain02, sq_wave_right_sustain02, sq_wave_rear04, sq_wave_boss, sq_wave_boss_ogre, sq_wave_boss_ogre_1], []) > 0:
                cw_0.give_up("sq_wave_left01", sq_wave_left01, true)
                cw_1.give_up("sq_wave_right01", sq_wave_right01, false)
                cw_2.give_up("sq_wave_rear01", sq_wave_rear01, true)
                cw_3.give_up("sq_wave_rear02", sq_wave_rear02, true)
                cw_4.give_up("sq_wave_left02", sq_wave_left02, false)
                cw_5.give_up("sq_wave_right02", sq_wave_right02, false)
                cw_6.give_up("sq_wave_left_sustain01", sq_wave_left_sustain01, true)
                cw_7.give_up("sq_wave_right_sustain01", sq_wave_right_sustain01, false)
                cw_8.give_up("sq_wave_rear03", sq_wave_rear03, true)
                cw_9.give_up("sq_wave_left03", sq_wave_left03, false)
                cw_10.give_up("sq_wave_right03", sq_wave_right03, false)
                cw_11.give_up("sq_wave_left_sustain02", sq_wave_left_sustain02, true)
                cw_12.give_up("sq_wave_right_sustain02", sq_wave_right_sustain02, false)
                cw_13.give_up("sq_wave_rear04", sq_wave_rear04, true)
                cw_15.give_up("sq_wave_boss_ogre", sq_wave_boss_ogre, true)
                cw_16.give_up("sq_wave_boss_ogre_1", sq_wave_boss_ogre_1, true)
            elif (cw_0.met(sq_wave_left01) or cw_1.met(sq_wave_right01) or cw_2.met(sq_wave_rear01) or cw_3.met(sq_wave_rear02) or cw_4.met(sq_wave_left02) or cw_5.met(sq_wave_right02) or cw_6.met(sq_wave_left_sustain01) or cw_7.met(sq_wave_right_sustain01) or cw_8.met(sq_wave_rear03) or cw_9.met(sq_wave_left03) or cw_10.met(sq_wave_right03) or cw_11.met(sq_wave_left_sustain02) or cw_12.met(sq_wave_right_sustain02) or cw_13.met(sq_wave_rear04) or cw_15.met(sq_wave_boss_ogre) or cw_16.met(sq_wave_boss_ogre_1)) and fight_quiet([sq_wave_left01, sq_wave_right01, sq_wave_rear01, sq_wave_rear02, sq_wave_left02, sq_wave_right02, sq_wave_left_sustain01, sq_wave_right_sustain01, sq_wave_rear03, sq_wave_left03, sq_wave_right03, sq_wave_left_sustain02, sq_wave_right_sustain02, sq_wave_rear04, sq_wave_boss, sq_wave_boss_ogre, sq_wave_boss_ogre_1]):
                cw_0.leave_out("sq_wave_left01", sq_wave_left01)
                cw_1.leave_out("sq_wave_right01", sq_wave_right01)
                cw_2.leave_out("sq_wave_rear01", sq_wave_rear01)
                cw_3.leave_out("sq_wave_rear02", sq_wave_rear02)
                cw_4.leave_out("sq_wave_left02", sq_wave_left02)
                cw_5.leave_out("sq_wave_right02", sq_wave_right02)
                cw_6.leave_out("sq_wave_left_sustain01", sq_wave_left_sustain01)
                cw_7.leave_out("sq_wave_right_sustain01", sq_wave_right_sustain01)
                cw_8.leave_out("sq_wave_rear03", sq_wave_rear03)
                cw_9.leave_out("sq_wave_left03", sq_wave_left03)
                cw_10.leave_out("sq_wave_right03", sq_wave_right03)
                cw_11.leave_out("sq_wave_left_sustain02", sq_wave_left_sustain02)
                cw_12.leave_out("sq_wave_right_sustain02", sq_wave_right_sustain02)
                cw_13.leave_out("sq_wave_rear04", sq_wave_rear04)
                cw_15.leave_out("sq_wave_boss_ogre", sq_wave_boss_ogre)
                cw_16.leave_out("sq_wave_boss_ogre_1", sq_wave_boss_ogre_1)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_wave_left01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_rear01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_rear02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_left_sustain01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_rear03:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_left_sustain02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_rear04:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_boss:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_boss_ogre:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave_boss_ogre_1:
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
    if sq == sq_wave_left01:
        return cw_0.still_for()
    if sq == sq_wave_right01:
        return cw_1.still_for()
    if sq == sq_wave_rear01:
        return cw_2.still_for()
    if sq == sq_wave_rear02:
        return cw_3.still_for()
    if sq == sq_wave_left02:
        return cw_4.still_for()
    if sq == sq_wave_right02:
        return cw_5.still_for()
    if sq == sq_wave_left_sustain01:
        return cw_6.still_for()
    if sq == sq_wave_right_sustain01:
        return cw_7.still_for()
    if sq == sq_wave_rear03:
        return cw_8.still_for()
    if sq == sq_wave_left03:
        return cw_9.still_for()
    if sq == sq_wave_right03:
        return cw_10.still_for()
    if sq == sq_wave_left_sustain02:
        return cw_11.still_for()
    if sq == sq_wave_right_sustain02:
        return cw_12.still_for()
    if sq == sq_wave_rear04:
        return cw_13.still_for()
    if sq == sq_wave_boss:
        return cw_14.still_for()
    if sq == sq_wave_boss_ogre:
        return cw_15.still_for()
    if sq == sq_wave_boss_ogre_1:
        return cw_16.still_for()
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

def fight_idle(squads, groups):
    if lone_up(squads, groups):
        return false
    after = idle_after(squads, groups)
    if after == 180:
        print("strike_turtle_dlc03: nothing changed in this fight for 180 s, going on")
    if after == 240:
        print("strike_turtle_dlc03: nothing changed in this fight for 240 s with one body left, going on")
    return after > 0

def squads_spent(squads, groups):
    if squads_dead(squads, groups):
        return true
    return fight_idle(squads, groups)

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

def arm_console():
    pf_i_door_placement.arm()

def console_used():
    return pf_i_door_placement.used()

def disarm_console():
    pf_i_door_placement.disarm()

def shut_gate():
    o_gate_lock01.create()
    o_gate_lock02.create()
    o_gate_lock03.create()
    o_door_dummy.create()
    o_gate_lock01.set_device_position(0)
    o_gate_lock02.set_device_position(0)
    o_gate_lock03.set_device_position(0)
    o_door_dummy.set_device_position(0)

def open_lock(lock):
    lock.set_device_position(1)
    sleep(1)
    lock.delete_object()

def begin_overlook():
    shut_gate()
    o_strike2_norender_scan.create()
    sq_overlook_hive01a.set_objective(obj_uppercitadel_trash)
    sq_overlook_hive01a.set_task("0x631D1ECB")
    sq_overlook_hive01a.place()
    sq_overlook_hive01b.set_objective(obj_uppercitadel_trash)
    sq_overlook_hive01b.set_task("0x32429F75")
    sq_overlook_hive01b.place()
    sq_overlook_hive02.set_objective(obj_uppercitadel_trash)
    sq_overlook_hive02.set_task("0x32429F76")
    sq_overlook_hive02.place()

# The gate again: a hard wipe drops what the phase before made.
def begin_scan():
    shut_gate()
    o_scan_sphere_1.create()
    sc_lowerhall.wake()

# The lower hall: at its own volume, or at the one behind the gate that brings it in The Summoning Pits. Nothing waits on it.
script sc_lowerhall():
    pt_spawn_skirmish.reset()
    pt_room_b_spawn.reset()
    sleep_until(pt_spawn_skirmish.is_triggered() or pt_room_b_spawn.is_triggered())
    sq_lowerhall_bouncer01.set_objective(obj_uppercitadel_trash)
    sq_lowerhall_bouncer01.set_task("0x2B7C8519")
    sq_lowerhall_bouncer01.place()
    sq_lowerhall_hive01.set_objective(obj_uppercitadel_trash)
    sq_lowerhall_hive01.set_task("0xE63235BD")
    sq_lowerhall_hive01.place()
    sq_lowerhall_hive03.set_objective(obj_uppercitadel_trash)
    sq_lowerhall_hive03.set_task("0xE63235BD")
    sq_lowerhall_hive03.place()

def begin_round1():
    sc_round1.wake()

script sc_round1():
    sq_wave_left01.set_objective(obj_uppercitadel_objective)
    sq_wave_left01.set_task("0x98EF3AF4")
    carry_mark(sq_wave_left01)
    sq_wave_left01.place()
    sq_wave_right01.set_objective(obj_uppercitadel_objective)
    sq_wave_right01.set_task("0x938DF279")
    carry_mark(sq_wave_right01)
    sq_wave_right01.place()
    sq_wave_rear01.set_objective(obj_uppercitadel_objective)
    sq_wave_rear01.set_task("0x7213C5B5")
    carry_mark(sq_wave_rear01)
    sq_wave_rear01.place()
    sq_wave_rear02.set_objective(obj_uppercitadel_objective)
    sq_wave_rear02.set_task("rear01")
    carry_mark(sq_wave_rear02)
    sq_wave_rear02.place()
    sleep_until_timeout(squads_spent([sq_wave_left01, sq_wave_right01, sq_wave_rear01, sq_wave_rear02], []), 600)  # ours: the gate opens in any case, no party is locked in
    open_lock(o_gate_lock01)
    round1_done = true

def round1_cleared():
    return round1_done

def begin_round2():
    sc_round2.wake()

script sc_round2():
    sq_wave_left02.set_objective(obj_uppercitadel_objective)
    sq_wave_left02.set_task("0x98EF3AF4")
    carry_mark(sq_wave_left02)
    sq_wave_left02.place()
    sq_wave_right02.set_objective(obj_uppercitadel_objective)
    sq_wave_right02.set_task("0x938DF279")
    carry_mark(sq_wave_right02)
    sq_wave_right02.place()
    sq_wave_left_sustain01.set_objective(obj_uppercitadel_objective)
    sq_wave_left_sustain01.set_task("0x3223A0F6")
    carry_mark(sq_wave_left_sustain01)
    sq_wave_left_sustain01.place()
    sq_wave_right_sustain01.set_objective(obj_uppercitadel_objective)
    sq_wave_right_sustain01.set_task("0x7D1550BB")
    carry_mark(sq_wave_right_sustain01)
    sq_wave_right_sustain01.place()
    sq_wave_rear03.set_objective(obj_uppercitadel_objective)
    sq_wave_rear03.set_task("rear02")
    carry_mark(sq_wave_rear03)
    sq_wave_rear03.place()
    sleep_until_timeout(squads_spent([sq_wave_left02, sq_wave_right02, sq_wave_left_sustain01, sq_wave_right_sustain01, sq_wave_rear03], []), 600)  # ours: the gate opens in any case, no party is locked in
    open_lock(o_gate_lock02)
    round2_done = true

def round2_cleared():
    return round2_done

def begin_round3():
    sc_round3.wake()

script sc_round3():
    sq_wave_left03.set_objective(obj_uppercitadel_objective)
    sq_wave_left03.set_task("0x98EF3AF4")
    carry_mark(sq_wave_left03)
    sq_wave_left03.place()
    sq_wave_right03.set_objective(obj_uppercitadel_objective)
    sq_wave_right03.set_task("0x938DF279")
    carry_mark(sq_wave_right03)
    sq_wave_right03.place()
    sq_wave_left_sustain02.set_objective(obj_uppercitadel_objective)
    sq_wave_left_sustain02.set_task("0x3223A0F6")
    carry_mark(sq_wave_left_sustain02)
    sq_wave_left_sustain02.place()
    sq_wave_right_sustain02.set_objective(obj_uppercitadel_objective)
    sq_wave_right_sustain02.set_task("0x7D1550BB")
    carry_mark(sq_wave_right_sustain02)
    sq_wave_right_sustain02.place()
    sq_wave_rear04.set_objective(obj_uppercitadel_objective)
    sq_wave_rear04.set_task("rear03")
    carry_mark(sq_wave_rear04)
    sq_wave_rear04.place()
    sleep_until_timeout(squads_spent([sq_wave_left03, sq_wave_right03, sq_wave_left_sustain02, sq_wave_right_sustain02, sq_wave_rear04], []), 600)  # ours: the gate opens in any case, no party is locked in
    round3_done = true

def round3_cleared():
    return round3_done

def begin_boss():
    sc_boss.wake()

script sc_boss():
    place_squads([sq_wave_boss_ogre, sq_wave_boss_ogre_1], [])
    sq_wave_boss.set_objective(obj_uppercitadel_objective)
    sq_wave_boss.set_task("rear04")
    carry_mark(sq_wave_boss)
    sq_wave_boss.place()
    sleep_until_timeout(squads_spent([sq_wave_boss, sq_wave_boss_ogre, sq_wave_boss_ogre_1], []), 600)  # ours: the gate opens in any case, no party is locked in
    o_scan_sphere_1.set_device_position(1)
    sleep(1)
    o_scan_sphere_1.delete_object()
    open_lock(o_gate_lock03)
    o_door_dummy.set_device_position(1)
    boss_done = true

def boss_cleared():
    return boss_done

# objects of the area: the rows are the content's, the step they are placed in is ours
def place_area_2():
    pf_siva_tendril_cloud[0].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[1].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[2].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[3].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[4].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[5].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[6].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[7].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[8].o_siva_tendril_cloud.create()
