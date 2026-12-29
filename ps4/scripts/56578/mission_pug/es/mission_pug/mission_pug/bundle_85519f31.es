# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pug\mission_pug\bundle_85519f31.es
#
# The other squads: the bundle 0x85519f31 (served in every slice set of the world; no name found
# for it). Written: the 27 squads of it (the dropships, the Sepiks and worshipper squads, the boss
# dropships and reinforcement squads and the two gondola squads) and the climb and the Sepiks
# intro triggers (pt_climb_dropship, pt_sepiks_intro_front and pt_sepiks_intro_side), declared,
# the tram (o_gondola) and its device row (d_gondola). Which phase each belongs to is inferred
# from the names (ours). Not written: the siva clouds, the gondola shoot and boss door objects,
# the stim and signal objects, the iron tower gate and the two objectives: nothing says what
# places them.

@activity_bundle(0x85519f31)
bool worshippers_done = false
bool sepiks_done = false
bool boss_done = false
object o_gondola
device d_gondola
trigger_volume tv_climb_dropship
player_trigger pt_climb_dropship bind(tv_climb_dropship)
trigger_volume tv_sepiks_intro_front
player_trigger pt_sepiks_intro_front bind(tv_sepiks_intro_front)
trigger_volume tv_sepiks_intro_side
player_trigger pt_sepiks_intro_side bind(tv_sepiks_intro_side)
squad sq_gondola_1
squad sq_gondola_2
squad sq_dropship_gondola_destroy
squad sq_dropship_mtn_climb_1
squad sq_worshippers_intro
squad sq_dropship_1
squad sq_dropship_2
squad sq_dropship_3
squad sq_dropship_4
squad sq_dropship_5
squad sq_worshippers
squad sq_worshippers_reinforce
squad sq_sepiks
squad sq_boss_dropship_1
squad sq_boss_dropship_2
squad sq_boss_dropship_3
squad sq_boss_dropship_4
squad sq_boss_reinforce_1
squad sq_boss_reinforce_1b
squad sq_boss_reinforce_2
squad sq_boss_reinforce_2b
squad sq_boss_reinforce_3
squad sq_boss_reinforce_3b
squad sq_boss_reinforce_4
squad sq_boss_reinforce_4b
squad sq_worshippers_final
squad sq_sepiks_final
squad_member sq_dropship_1__pilot
squad_member sq_dropship_2__pilot
squad_member sq_dropship_3__pilot
squad_member sq_dropship_4__pilot
squad_member sq_dropship_5__pilot
squad_member sq_dropship_gondola_destroy__pilot
control_point_set cps_skiff_destroy_gondola
squad_member sq_dropship_mtn_climb_1__pilot
control_point_set cps_mountain_climb_1
squad_member sq_boss_dropship_1__pilot
control_point_set cps_boss_skiff_1_enter
control_point_set cps_boss_skiff_1_exit
squad_member sq_boss_dropship_2__pilot
control_point_set cps_boss_skiff_2_enter
control_point_set cps_boss_skiff_2_exit
squad_member sq_boss_dropship_3__pilot
squad_member sq_boss_dropship_4__pilot
c_command_script __cs
mission_pug_squadwait cw_0
mission_pug_squadwait cw_1
mission_pug_squadwait cw_2
mission_pug_squadwait cw_3
mission_pug_squadwait cw_4
mission_pug_squadwait cw_5
mission_pug_squadwait cw_6
mission_pug_squadwait cw_7
mission_pug_squadwait cw_8
mission_pug_squadwait cw_9
mission_pug_squadwait cw_10
mission_pug_squadwait cw_11
mission_pug_squadwait cw_12
mission_pug_squadwait cw_13
mission_pug_squadwait cw_14
mission_pug_squadwait cw_15
mission_pug_squadwait cw_16
mission_pug_squadwait cw_17
mission_pug_squadwait cw_18
mission_pug_squadwait cw_19
mission_pug_squadwait cw_20
mission_pug_squadwait cw_21

# The wait on a squad (ours, see mission_pug_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_worshippers_intro:
        cw_0.mark()
    if sq == sq_dropship_1:
        cw_1.mark()
    if sq == sq_dropship_2:
        cw_2.mark()
    if sq == sq_dropship_3:
        cw_3.mark()
    if sq == sq_dropship_4:
        cw_4.mark()
    if sq == sq_dropship_5:
        cw_5.mark()
    if sq == sq_worshippers:
        cw_6.mark()
    if sq == sq_worshippers_reinforce:
        cw_7.mark()
    if sq == sq_sepiks:
        cw_8.mark()
    if sq == sq_boss_dropship_1:
        cw_9.mark()
    if sq == sq_boss_dropship_2:
        cw_10.mark()
    if sq == sq_boss_dropship_3:
        cw_11.mark()
    if sq == sq_boss_dropship_4:
        cw_12.mark()
    if sq == sq_boss_reinforce_1:
        cw_13.mark()
    if sq == sq_boss_reinforce_1b:
        cw_14.mark()
    if sq == sq_boss_reinforce_2:
        cw_15.mark()
    if sq == sq_boss_reinforce_2b:
        cw_16.mark()
    if sq == sq_boss_reinforce_3:
        cw_17.mark()
    if sq == sq_boss_reinforce_3b:
        cw_18.mark()
    if sq == sq_boss_reinforce_4:
        cw_19.mark()
    if sq == sq_boss_reinforce_4b:
        cw_20.mark()
    if sq == sq_sepiks_final:
        cw_21.mark()
    pass

def squad_gone(sq):
    if sq == sq_worshippers_intro:
        return cw_0.gone(sq_worshippers_intro, "sq_worshippers_intro", false, "")
    if sq == sq_dropship_1:
        return cw_1.skip("sq_dropship_1")
    if sq == sq_dropship_2:
        return cw_2.skip("sq_dropship_2")
    if sq == sq_dropship_3:
        return cw_3.skip("sq_dropship_3")
    if sq == sq_dropship_4:
        return cw_4.skip("sq_dropship_4")
    if sq == sq_dropship_5:
        return cw_5.skip("sq_dropship_5")
    if sq == sq_worshippers:
        return cw_6.gone(sq_worshippers, "sq_worshippers", false, "")
    if sq == sq_worshippers_reinforce:
        return cw_7.gone(sq_worshippers_reinforce, "sq_worshippers_reinforce", false, "")
    if sq == sq_sepiks:
        return cw_8.gone(sq_sepiks, "sq_sepiks", false, "")
    if sq == sq_boss_dropship_1:
        return cw_9.skip("sq_boss_dropship_1")
    if sq == sq_boss_dropship_2:
        return cw_10.skip("sq_boss_dropship_2")
    if sq == sq_boss_dropship_3:
        return cw_11.skip("sq_boss_dropship_3")
    if sq == sq_boss_dropship_4:
        return cw_12.skip("sq_boss_dropship_4")
    if sq == sq_boss_reinforce_1:
        return cw_13.gone(sq_boss_reinforce_1, "sq_boss_reinforce_1", false, "")
    if sq == sq_boss_reinforce_1b:
        return cw_14.gone(sq_boss_reinforce_1b, "sq_boss_reinforce_1b", false, "")
    if sq == sq_boss_reinforce_2:
        return cw_15.gone(sq_boss_reinforce_2, "sq_boss_reinforce_2", false, "")
    if sq == sq_boss_reinforce_2b:
        return cw_16.gone(sq_boss_reinforce_2b, "sq_boss_reinforce_2b", false, "")
    if sq == sq_boss_reinforce_3:
        return cw_17.gone(sq_boss_reinforce_3, "sq_boss_reinforce_3", false, "")
    if sq == sq_boss_reinforce_3b:
        return cw_18.gone(sq_boss_reinforce_3b, "sq_boss_reinforce_3b", false, "")
    if sq == sq_boss_reinforce_4:
        return cw_19.gone(sq_boss_reinforce_4, "sq_boss_reinforce_4", true, "in the last fight of this world, before its end")
    if sq == sq_boss_reinforce_4b:
        return cw_20.gone(sq_boss_reinforce_4b, "sq_boss_reinforce_4b", true, "in the last fight of this world, before its end")
    if sq == sq_sepiks_final:
        return cw_21.gone(sq_sepiks_final, "sq_sepiks_final", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_worshippers_intro, "sq_worshippers_intro", false, "") or held
        held = cw_6.observe(sq_worshippers, "sq_worshippers", false, "") or held
        held = cw_7.observe(sq_worshippers_reinforce, "sq_worshippers_reinforce", false, "") or held
        held = cw_8.observe(sq_sepiks, "sq_sepiks", false, "") or held
        held = cw_13.observe(sq_boss_reinforce_1, "sq_boss_reinforce_1", false, "") or held
        held = cw_14.observe(sq_boss_reinforce_1b, "sq_boss_reinforce_1b", false, "") or held
        held = cw_15.observe(sq_boss_reinforce_2, "sq_boss_reinforce_2", false, "") or held
        held = cw_16.observe(sq_boss_reinforce_2b, "sq_boss_reinforce_2b", false, "") or held
        held = cw_17.observe(sq_boss_reinforce_3, "sq_boss_reinforce_3", false, "") or held
        held = cw_18.observe(sq_boss_reinforce_3b, "sq_boss_reinforce_3b", false, "") or held
        held = cw_19.observe(sq_boss_reinforce_4, "sq_boss_reinforce_4", true, "in the last fight of this world, before its end") or held
        held = cw_20.observe(sq_boss_reinforce_4b, "sq_boss_reinforce_4b", true, "in the last fight of this world, before its end") or held
        held = cw_21.observe(sq_sepiks_final, "sq_sepiks_final", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_pug: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending():
            if idle_after([sq_worshippers_intro, sq_worshippers, sq_worshippers_reinforce, sq_sepiks, sq_boss_reinforce_1, sq_boss_reinforce_1b, sq_boss_reinforce_2, sq_boss_reinforce_2b, sq_boss_reinforce_3, sq_boss_reinforce_3b, sq_boss_reinforce_4, sq_boss_reinforce_4b, sq_sepiks_final], []) > 0:
                cw_0.give_up("sq_worshippers_intro", sq_worshippers_intro, true)
                cw_6.give_up("sq_worshippers", sq_worshippers, false)
                cw_7.give_up("sq_worshippers_reinforce", sq_worshippers_reinforce, true)
                cw_8.give_up("sq_sepiks", sq_sepiks, true)
                cw_13.give_up("sq_boss_reinforce_1", sq_boss_reinforce_1, true)
                cw_14.give_up("sq_boss_reinforce_1b", sq_boss_reinforce_1b, true)
                cw_15.give_up("sq_boss_reinforce_2", sq_boss_reinforce_2, false)
                cw_16.give_up("sq_boss_reinforce_2b", sq_boss_reinforce_2b, true)
                cw_17.give_up("sq_boss_reinforce_3", sq_boss_reinforce_3, false)
                cw_18.give_up("sq_boss_reinforce_3b", sq_boss_reinforce_3b, true)
                cw_19.give_up("sq_boss_reinforce_4", sq_boss_reinforce_4, false)
                cw_20.give_up("sq_boss_reinforce_4b", sq_boss_reinforce_4b, true)
            elif (cw_0.met(sq_worshippers_intro) or cw_6.met(sq_worshippers) or cw_7.met(sq_worshippers_reinforce) or cw_8.met(sq_sepiks) or cw_13.met(sq_boss_reinforce_1) or cw_14.met(sq_boss_reinforce_1b) or cw_15.met(sq_boss_reinforce_2) or cw_16.met(sq_boss_reinforce_2b) or cw_17.met(sq_boss_reinforce_3) or cw_18.met(sq_boss_reinforce_3b) or cw_19.met(sq_boss_reinforce_4) or cw_20.met(sq_boss_reinforce_4b)) and fight_quiet([sq_worshippers_intro, sq_worshippers, sq_worshippers_reinforce, sq_sepiks, sq_boss_reinforce_1, sq_boss_reinforce_1b, sq_boss_reinforce_2, sq_boss_reinforce_2b, sq_boss_reinforce_3, sq_boss_reinforce_3b, sq_boss_reinforce_4, sq_boss_reinforce_4b, sq_sepiks_final]):
                cw_0.leave_out("sq_worshippers_intro", sq_worshippers_intro)
                cw_6.leave_out("sq_worshippers", sq_worshippers)
                cw_7.leave_out("sq_worshippers_reinforce", sq_worshippers_reinforce)
                cw_8.leave_out("sq_sepiks", sq_sepiks)
                cw_13.leave_out("sq_boss_reinforce_1", sq_boss_reinforce_1)
                cw_14.leave_out("sq_boss_reinforce_1b", sq_boss_reinforce_1b)
                cw_15.leave_out("sq_boss_reinforce_2", sq_boss_reinforce_2)
                cw_16.leave_out("sq_boss_reinforce_2b", sq_boss_reinforce_2b)
                cw_17.leave_out("sq_boss_reinforce_3", sq_boss_reinforce_3)
                cw_18.leave_out("sq_boss_reinforce_3b", sq_boss_reinforce_3b)
                cw_19.leave_out("sq_boss_reinforce_4", sq_boss_reinforce_4)
                cw_20.leave_out("sq_boss_reinforce_4b", sq_boss_reinforce_4b)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_worshippers_intro:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_worshippers_reinforce:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_sepiks:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_reinforce_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_reinforce_1b:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_reinforce_2b:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_reinforce_3b:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_reinforce_4b:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_sepiks_final:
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
    if sq == sq_worshippers_intro:
        return cw_0.still_for()
    if sq == sq_worshippers:
        return cw_6.still_for()
    if sq == sq_worshippers_reinforce:
        return cw_7.still_for()
    if sq == sq_sepiks:
        return cw_8.still_for()
    if sq == sq_boss_reinforce_1:
        return cw_13.still_for()
    if sq == sq_boss_reinforce_1b:
        return cw_14.still_for()
    if sq == sq_boss_reinforce_2:
        return cw_15.still_for()
    if sq == sq_boss_reinforce_2b:
        return cw_16.still_for()
    if sq == sq_boss_reinforce_3:
        return cw_17.still_for()
    if sq == sq_boss_reinforce_3b:
        return cw_18.still_for()
    if sq == sq_boss_reinforce_4:
        return cw_19.still_for()
    if sq == sq_boss_reinforce_4b:
        return cw_20.still_for()
    if sq == sq_sepiks_final:
        return cw_21.still_for()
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
        carry_mark(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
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

def place_gondola():
    o_gondola.create()

def start_gondola():
    d_gondola.set_device_position(1)  # ours: no recording covers this world; 1 is the device's far end

def begin_gondola():
    sc_gondola.wake()

script sc_gondola():
    place_squads([sq_gondola_1, sq_gondola_2], [])
    sc_fly_sq_dropship_gondola_destroy.wake()

def begin_climb():
    sc_climb.wake()

script sc_climb():
    pt_climb_dropship.reset()
    sleep_until(pt_climb_dropship.is_triggered())
    sc_fly_sq_dropship_mtn_climb_1.wake()

def begin_worshippers():
    sc_worshippers.wake()

script sc_worshippers():
    place_squads([sq_worshippers_intro], [])
    sleep_until(squads_dead([sq_worshippers_intro], []))
    sc_fly_sq_dropship_1.wake()
    sc_fly_sq_dropship_2.wake()
    sc_fly_sq_dropship_3.wake()
    sc_fly_sq_dropship_4.wake()
    sc_fly_sq_dropship_5.wake()
    sleep_until(squads_dead([sq_dropship_1, sq_dropship_2, sq_dropship_3, sq_dropship_4, sq_dropship_5], []))
    place_squads([sq_worshippers, sq_worshippers_reinforce], [])
    sleep_until(squads_dead([sq_worshippers, sq_worshippers_reinforce], []))
    worshippers_done = true

def worshippers_cleared():
    return worshippers_done

def begin_sepiks():
    sc_sepiks.wake()

script sc_sepiks():
    place_squads([sq_sepiks], [])
    sleep_until(squads_dead([sq_sepiks], []))
    sepiks_done = true

def sepiks_cleared():
    return sepiks_done

def begin_boss():
    sc_boss.wake()

script sc_boss():
    sc_fly_sq_boss_dropship_1.wake()
    sc_fly_sq_boss_dropship_2.wake()
    sc_fly_sq_boss_dropship_3.wake()
    sc_fly_sq_boss_dropship_4.wake()
    sleep_until(squads_dead([sq_boss_dropship_1, sq_boss_dropship_2, sq_boss_dropship_3, sq_boss_dropship_4], []))
    place_squads([sq_boss_reinforce_1, sq_boss_reinforce_1b], [])
    sleep_until(squads_dead([sq_boss_reinforce_1, sq_boss_reinforce_1b], []))
    place_squads([sq_boss_reinforce_2, sq_boss_reinforce_2b], [])
    sleep_until(squads_dead([sq_boss_reinforce_2, sq_boss_reinforce_2b], []))
    place_squads([sq_boss_reinforce_3, sq_boss_reinforce_3b], [])
    sleep_until(squads_dead([sq_boss_reinforce_3, sq_boss_reinforce_3b], []))
    place_squads([sq_boss_reinforce_4, sq_boss_reinforce_4b], [])
    sleep_until(squads_dead([sq_boss_reinforce_4, sq_boss_reinforce_4b], []))
    place_squads([sq_worshippers_final, sq_sepiks_final], [])
    sleep_until(squads_dead([sq_sepiks_final], []))  # Sepiks alone ends it, whoever else still stands
    boss_done = true

def boss_cleared():
    return boss_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_dropship_1():
    carry_mark(sq_dropship_1)
    sq_dropship_1__pilot.place()
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_1__pilot.remove()

script sc_fly_sq_dropship_2():
    carry_mark(sq_dropship_2)
    sq_dropship_2__pilot.place()
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_2__pilot.remove()

script sc_fly_sq_dropship_3():
    carry_mark(sq_dropship_3)
    sq_dropship_3__pilot.place()
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_3__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_3__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_3__pilot.remove()

script sc_fly_sq_dropship_4():
    carry_mark(sq_dropship_4)
    sq_dropship_4__pilot.place()
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_4__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_4__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_4__pilot.remove()

script sc_fly_sq_dropship_5():
    carry_mark(sq_dropship_5)
    sq_dropship_5__pilot.place()
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_5__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_5__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_5__pilot.remove()

script sc_fly_sq_dropship_gondola_destroy():
    carry_mark(sq_dropship_gondola_destroy)
    sq_dropship_gondola_destroy__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff_destroy_gondola, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_skiff_destroy_gondola, 1, false)
    __cs.move_to(cps_skiff_destroy_gondola, 2, false)
    __cs.move_to(cps_skiff_destroy_gondola, 3, true)
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_gondola_destroy__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_gondola_destroy__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "exit_25")
    sq_dropship_gondola_destroy__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_gondola_destroy__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_gondola_destroy__pilot.remove()

script sc_fly_sq_dropship_mtn_climb_1():
    carry_mark(sq_dropship_mtn_climb_1)
    sq_dropship_mtn_climb_1__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_mountain_climb_1, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_mountain_climb_1, 1, false)
    __cs.move_to(cps_mountain_climb_1, 2, true)
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_mtn_climb_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_mtn_climb_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "exit_25")
    sq_dropship_mtn_climb_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_mtn_climb_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_mtn_climb_1__pilot.remove()

script sc_fly_sq_boss_dropship_1():
    carry_mark(sq_boss_dropship_1)
    sq_boss_dropship_1__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_boss_skiff_1_enter, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_boss_skiff_1_enter, 1, false)
    __cs.move_to(cps_boss_skiff_1_enter, 2, false)
    __cs.move_to(cps_boss_skiff_1_enter, 3, true)
    __cs.set_channel_scalar("doors", 1)
    sq_boss_dropship_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_boss_dropship_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_boss_skiff_1_exit, 0, false)
    __cs.move_to(cps_boss_skiff_1_exit, 1, false)
    __cs.move_to(cps_boss_skiff_1_exit, 2, false)
    __cs.ability("dropship", "exit_25")
    sq_boss_dropship_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_boss_dropship_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_boss_dropship_1__pilot.remove()

script sc_fly_sq_boss_dropship_2():
    carry_mark(sq_boss_dropship_2)
    sq_boss_dropship_2__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_boss_skiff_2_enter, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_boss_skiff_2_enter, 1, false)
    __cs.move_to(cps_boss_skiff_2_enter, 2, true)
    __cs.set_channel_scalar("doors", 1)
    sq_boss_dropship_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_boss_dropship_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_boss_skiff_2_exit, 0, false)
    __cs.move_to(cps_boss_skiff_2_exit, 1, false)
    __cs.move_to(cps_boss_skiff_2_exit, 2, false)
    __cs.ability("dropship", "exit_25")
    sq_boss_dropship_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_boss_dropship_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_boss_dropship_2__pilot.remove()

script sc_fly_sq_boss_dropship_3():
    carry_mark(sq_boss_dropship_3)
    sq_boss_dropship_3__pilot.place()
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    sq_boss_dropship_3__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_boss_dropship_3__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_boss_dropship_3__pilot.remove()

script sc_fly_sq_boss_dropship_4():
    carry_mark(sq_boss_dropship_4)
    sq_boss_dropship_4__pilot.place()
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "0x63C56F3B")
    sq_boss_dropship_4__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_boss_dropship_4__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_boss_dropship_4__pilot.remove()
