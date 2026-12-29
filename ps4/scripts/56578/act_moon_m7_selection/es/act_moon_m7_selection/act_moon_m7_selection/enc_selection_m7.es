# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m7_selection\act_moon_m7_selection\enc_selection_m7.es
#
# The selection chamber: the bundle enc_selection_m7 (slice set 80). Written: the left and right
# twist troopers (sq_twist_left_trooper, sq_twist_right_trooper), the squads one run of the live
# capture serves. Written, ours (the capture serves none of them; the grouping is read from the
# row names): the arena squads (the four wizards with their major wizard actors, the four knights,
# thralls and troopers and the two minion troopers), placed together when the party enters the
# Crota volume, the troopers after the wake. Written: the oversoul prefab's squad
# (sp_specops_oversoul.sq_oversoul), placed as the boss phase starts (one run of the live capture
# shows it populated from the slice load) and waited on once the arena squads are dead (ours). His
# temperaments and wake follow one run of the live capture; whether he can be hurt while bound is
# open. Not written: the rest of the bundle (the twist knights and troopers, the hall's knights
# and troopers, the cave, the deck and its ogre, the boss objective obj_selection_m7_boss, the
# Crota thrall spawns, the flame sequences, the enforcers, the oversoul's crystal, darkness and
# cast objects, the triggers and monitors): one run of the live capture does not serve them and
# what places them is not in the rows.

@activity_bundle("enc_selection_m7")
bool arena_done = false
squad sq_twist_left_trooper
squad sq_twist_right_trooper
squad sq_arena_a_wizard_a
squad sq_arena_a_wizard_b
squad sq_arena_a_wizard_c
squad sq_arena_a_wizard_d
squad sq_arena_a_knight_a
squad sq_arena_a_knight_b
squad sq_arena_a_knight_c
squad sq_arena_a_knight_d
squad sq_arena_a_thrall_a
squad sq_arena_a_thrall_b
squad sq_arena_a_thrall_c
squad sq_arena_a_thrall_d
squad sq_arena_minion_trooper_a
squad sq_arena_minion_trooper_b
squad sq_arena_a_trooper_a
squad sq_arena_a_trooper_b
squad sq_arena_a_trooper_c
squad sq_arena_a_trooper_d
act_moon_m7_selection_oversoul sp_specops_oversoul
encounter_handle bundle_995fbd7f
act_moon_m7_selection_squadwait cw_0
act_moon_m7_selection_squadwait cw_1
act_moon_m7_selection_squadwait cw_2
act_moon_m7_selection_squadwait cw_3

def arm_squad(sq):
    pass

# The wait on a squad (ours, see act_moon_m7_selection_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_arena_a_wizard_a:
        cw_0.mark()
    if sq == sq_arena_a_wizard_b:
        cw_1.mark()
    if sq == sq_arena_a_wizard_c:
        cw_2.mark()
    if sq == sq_arena_a_wizard_d:
        cw_3.mark()
    pass

def squad_gone(sq):
    if sq == sq_arena_a_wizard_a:
        return cw_0.gone(sq_arena_a_wizard_a, "sq_arena_a_wizard_a", false, "")
    if sq == sq_arena_a_wizard_b:
        return cw_1.gone(sq_arena_a_wizard_b, "sq_arena_a_wizard_b", false, "")
    if sq == sq_arena_a_wizard_c:
        return cw_2.gone(sq_arena_a_wizard_c, "sq_arena_a_wizard_c", false, "")
    if sq == sq_arena_a_wizard_d:
        return cw_3.gone(sq_arena_a_wizard_d, "sq_arena_a_wizard_d", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_arena_a_wizard_a, "sq_arena_a_wizard_a", false, "") or held
        held = cw_1.observe(sq_arena_a_wizard_b, "sq_arena_a_wizard_b", false, "") or held
        held = cw_2.observe(sq_arena_a_wizard_c, "sq_arena_a_wizard_c", false, "") or held
        held = cw_3.observe(sq_arena_a_wizard_d, "sq_arena_a_wizard_d", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m7_selection: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending():
            if idle_after([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d], []) > 0:
                cw_0.give_up("sq_arena_a_wizard_a", sq_arena_a_wizard_a, true)
                cw_1.give_up("sq_arena_a_wizard_b", sq_arena_a_wizard_b, true)
                cw_2.give_up("sq_arena_a_wizard_c", sq_arena_a_wizard_c, true)
                cw_3.give_up("sq_arena_a_wizard_d", sq_arena_a_wizard_d, true)
            elif (cw_0.met(sq_arena_a_wizard_a) or cw_1.met(sq_arena_a_wizard_b) or cw_2.met(sq_arena_a_wizard_c) or cw_3.met(sq_arena_a_wizard_d)) and fight_quiet([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d]):
                cw_0.leave_out("sq_arena_a_wizard_a", sq_arena_a_wizard_a)
                cw_1.leave_out("sq_arena_a_wizard_b", sq_arena_a_wizard_b)
                cw_2.leave_out("sq_arena_a_wizard_c", sq_arena_a_wizard_c)
                cw_3.leave_out("sq_arena_a_wizard_d", sq_arena_a_wizard_d)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_arena_a_wizard_a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_arena_a_wizard_b:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_arena_a_wizard_c:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_arena_a_wizard_d:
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
    if sq == sq_arena_a_wizard_a:
        return cw_0.still_for()
    if sq == sq_arena_a_wizard_b:
        return cw_1.still_for()
    if sq == sq_arena_a_wizard_c:
        return cw_2.still_for()
    if sq == sq_arena_a_wizard_d:
        return cw_3.still_for()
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

def place_twist():
    place_squads([sq_twist_left_trooper, sq_twist_right_trooper], [])

def place_soul():
    sp_specops_oversoul.place_oversoul()

def begin_arena():
    sc_arena.wake()

# The arena squads and the oversoul (placed earlier, by place_soul()) are the fight (ours). The wake is 3.7 s after the last Waker in one run of the live
# capture: the shared wait already holds a count at 0 for 3 s before it says dead, so nothing is added. The later times are that run's, but for the berserk's.
script sc_arena():
    place_squads([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d, sq_arena_a_knight_a, sq_arena_a_knight_b, sq_arena_a_knight_c, sq_arena_a_knight_d, sq_arena_a_thrall_a, sq_arena_a_thrall_b, sq_arena_a_thrall_c, sq_arena_a_thrall_d, sq_arena_minion_trooper_a, sq_arena_minion_trooper_b], [])
    sleep_until(squads_dead([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d], []))
    sp_specops_oversoul.wake()
    sleep(3)
    bundle_995fbd7f.wake_cues()
    sleep(5)
    place_squads([sq_arena_a_trooper_a, sq_arena_a_trooper_b, sq_arena_a_trooper_c, sq_arena_a_trooper_d], [])
    sleep_until_timeout(sp_specops_oversoul.oversoul_dead(), 42)  # ours: 50 s after the wake; the trigger is not known
    if not sp_specops_oversoul.oversoul_dead():
        sp_specops_oversoul.go_berserk()
    sleep_until(sp_specops_oversoul.oversoul_dead())
    sleep(3)  # as with every other squad: a count of 0 must last, a client can report one while a body changes hands
    sleep_until(sp_specops_oversoul.oversoul_dead())
    # the oversoul's death is the end, whoever else still stands (a player waited a minute with nothing left to shoot)
    bundle_995fbd7f.stop_music()
    arena_done = true

def arena_cleared():
    return arena_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_twist_left_trooper.area_entered()
