# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_omen\mission_omen\bundle_66bd8c9f.es
#
# The Cabal ship: the bundle 0x66bd8c9f (slice set 8; no name found for it). Written: the squads
# one run of the live capture shows change, in that order: the initial Cabal squads (center,
# center deep, left, right), the initial Hive squads (center left, center right, left, right, rear
# anchor), the Hive thralls (left, center, right), the drop troops, the Cabal dropship, the Hive
# center reinforcements, and the miniboss with the two advance fodder squads. Not written: the
# second-tier squads (_t2), the rearguard phalanx, the invulnerability and half-damage hop-ons and
# filters, the two objective rows, and the firing areas and squad groups: one run of the live
# capture does not show them change and what places them is not in the rows.

@activity_bundle(0x66bd8c9f)
bool fight_done = false
squad sq_cabal_initial_center
squad sq_cabal_initial_center_deep
squad sq_cabal_initial_left
squad sq_cabal_initial_right
squad sq_hive_initial_center_left
squad sq_hive_initial_center_right
squad sq_hive_initial_left
squad sq_hive_initial_right
squad sq_hive_initial_rear_anchor
squad sq_hive_thrall_left
squad sq_hive_thrall_center
squad sq_hive_thrall_right
squad sq_cabal_drop_troops
squad sq_cabal_dropship
squad sq_hive_center_reinforcements
squad sq_cabal_miniboss
squad sq_cabal_advance_fodder_left
squad sq_cabal_advance_fodder_right
squad_member sq_cabal_dropship__pilot
control_point_set _seq_cabal_dropship_entry
control_point_set _seq_cabal_dropship_exit
c_command_script __cs
mission_omen_squadwait cw_0
mission_omen_squadwait cw_1
mission_omen_squadwait cw_2
mission_omen_squadwait cw_3

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_omen_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_cabal_initial_center:
        cw_0.mark()
    if sq == sq_cabal_initial_center_deep:
        cw_1.mark()
    if sq == sq_cabal_initial_left:
        cw_2.mark()
    if sq == sq_cabal_initial_right:
        cw_3.mark()
    pass

def squad_gone(sq):
    if sq == sq_cabal_initial_center:
        return cw_0.gone(sq_cabal_initial_center, "sq_cabal_initial_center", false, "")
    if sq == sq_cabal_initial_center_deep:
        return cw_1.gone(sq_cabal_initial_center_deep, "sq_cabal_initial_center_deep", false, "")
    if sq == sq_cabal_initial_left:
        return cw_2.gone(sq_cabal_initial_left, "sq_cabal_initial_left", false, "")
    if sq == sq_cabal_initial_right:
        return cw_3.gone(sq_cabal_initial_right, "sq_cabal_initial_right", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_cabal_initial_center, "sq_cabal_initial_center", false, "") or held
        held = cw_1.observe(sq_cabal_initial_center_deep, "sq_cabal_initial_center_deep", false, "") or held
        held = cw_2.observe(sq_cabal_initial_left, "sq_cabal_initial_left", false, "") or held
        held = cw_3.observe(sq_cabal_initial_right, "sq_cabal_initial_right", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_omen: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending():
            if idle_after([sq_cabal_initial_center, sq_cabal_initial_center_deep, sq_cabal_initial_left, sq_cabal_initial_right], []) > 0:
                cw_0.give_up("sq_cabal_initial_center", sq_cabal_initial_center, false)
                cw_1.give_up("sq_cabal_initial_center_deep", sq_cabal_initial_center_deep, true)
                cw_2.give_up("sq_cabal_initial_left", sq_cabal_initial_left, false)
                cw_3.give_up("sq_cabal_initial_right", sq_cabal_initial_right, false)
            elif (cw_0.met(sq_cabal_initial_center) or cw_1.met(sq_cabal_initial_center_deep) or cw_2.met(sq_cabal_initial_left) or cw_3.met(sq_cabal_initial_right)) and fight_quiet([sq_cabal_initial_center, sq_cabal_initial_center_deep, sq_cabal_initial_left, sq_cabal_initial_right]):
                cw_0.leave_out("sq_cabal_initial_center", sq_cabal_initial_center)
                cw_1.leave_out("sq_cabal_initial_center_deep", sq_cabal_initial_center_deep)
                cw_2.leave_out("sq_cabal_initial_left", sq_cabal_initial_left)
                cw_3.leave_out("sq_cabal_initial_right", sq_cabal_initial_right)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_cabal_initial_center_deep:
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
    if sq == sq_cabal_initial_center:
        return cw_0.still_for()
    if sq == sq_cabal_initial_center_deep:
        return cw_1.still_for()
    if sq == sq_cabal_initial_left:
        return cw_2.still_for()
    if sq == sq_cabal_initial_right:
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

def begin_fight():
    sc_fight.wake()

# The squads in the order one run of the live capture shows them change; the placement is ours, the order is capture.
script sc_fight():
    place_squads([sq_cabal_initial_center], [])
    place_squads([sq_cabal_initial_center_deep], [])
    place_squads([sq_cabal_initial_left], [])
    place_squads([sq_cabal_initial_right], [])
    place_squads([sq_hive_initial_center_left], [])
    place_squads([sq_hive_initial_center_right], [])
    place_squads([sq_hive_initial_left], [])
    place_squads([sq_hive_initial_right], [])
    place_squads([sq_hive_initial_rear_anchor], [])
    place_squads([sq_hive_thrall_left], [])
    place_squads([sq_hive_thrall_center], [])
    place_squads([sq_hive_thrall_right], [])
    sc_fly_sq_cabal_dropship.wake()
    place_squads([sq_hive_center_reinforcements], [])
    sleep_until(squads_dead([sq_cabal_initial_center, sq_cabal_initial_center_deep, sq_cabal_initial_left, sq_cabal_initial_right], []))
    fight_done = true


def fight_cleared():
    return fight_done

def place_advance():
    place_squads([sq_cabal_miniboss], [])
    place_squads([sq_cabal_advance_fodder_left], [])
    place_squads([sq_cabal_advance_fodder_right], [])

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_cabal_dropship():
    carry_mark(sq_cabal_dropship)
    sq_cabal_dropship__pilot.place()
    __cs.clear()
    __cs.snap_to(_seq_cabal_dropship_entry, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(_seq_cabal_dropship_entry, 1, false)
    __cs.move_to(_seq_cabal_dropship_entry, 2, false)
    __cs.move_to(_seq_cabal_dropship_entry, 3, true)
    sq_cabal_dropship__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cabal_dropship__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    arm_squad(sq_cabal_drop_troops)
    carry_mark(sq_cabal_drop_troops)
    sq_cabal_dropship__pilot.drop_squad(sq_cabal_drop_troops)
    sleep(2)
    sleep_until_timeout(not sq_cabal_dropship__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.move_to(_seq_cabal_dropship_exit, 0, false)
    __cs.move_to(_seq_cabal_dropship_exit, 1, false)
    __cs.move_to(_seq_cabal_dropship_exit, 2, false)
    __cs.ability("dropship", "exit_25")
    sq_cabal_dropship__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_cabal_dropship__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_cabal_dropship__pilot.remove()
