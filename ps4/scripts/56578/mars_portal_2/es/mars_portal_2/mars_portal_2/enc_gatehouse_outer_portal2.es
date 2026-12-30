# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_2\mars_portal_2\enc_gatehouse_outer_portal2.es
#
# The outer gatehouse: the encounter of phase01 to phase03, in the bundle
# enc_gatehouse_outer_portal2 (slice set 80). The garage squads, the outpost's squads
# (outer, centre, platform, the drop and the push) with its three guards, and the arena (a major goliath,
# its drop ship, an anchor and three supports). Authored from
# the row names. The three guards are the three major_phalanx squads: platform_anchor
# first, then drop_anchor1, then push_anchor2. Which of the last two is the second and
# which the third is our reading; so is which other squads come with each guard.
# Only the guards are waited on, with no limit: a guard ends when the client reports
# him or his squad down.
# Not written: the three vehicles, the two interceptor squads, the squad groups (the
# rows list no children) and the shared strike prefab.

@activity_bundle("enc_gatehouse_outer_portal2")
int guards = 0
bool arena_done = false
objective obj_gatehouse_outer
squad sq_garage_anchor
squad sq_garage_support1
squad sq_outpost_outer_support1
squad sq_outpost_outer_support2
squad sq_outpost_outer_support3
squad sq_outpost_center_anchor
squad sq_outpost_center_support1
squad sq_outpost_platform_anchor
squad sq_outpost_platform_support1
squad sq_outpost_drop_ship
squad sq_outpost_drop_anchor1
squad_member sq_outpost_drop_anchor1__major_phalanx
squad sq_outpost_drop_anchor2
squad sq_outpost_drop_support1
squad sq_outpost_drop_support2
squad sq_outpost_push_anchor1
squad sq_outpost_push_support1
squad_member sq_outpost_push_anchor2__major_phalanx
squad sq_outpost_push_anchor2
squad sq_outpost_push_support2
squad sq_arena_dropship
squad sq_arena_anchor
squad sq_arena_support1
squad sq_arena_support2
squad sq_arena_support3
squad sq_arena_major
squad_member sq_arena_major__goliath
squad_member sq_outpost_drop_ship__harvester
squad_member sq_arena_dropship__harvester
passenger harvester_passenger
control_point_set cps_outpost_enter
control_point_set cps_outpost_exit
control_point_set cps_tankdrop_enter
control_point_set cps_tankdrop_exit
c_command_script __cs
bool outpost_dropped = false
bool tank_let_go = false
bool ship_late = false
mars_portal_2_squadwait cw_0
mars_portal_2_squadwait cw_1
mars_portal_2_squadwait cw_2
encounter_handle bundle_83f52850  # recorded sequences

# The wait on a squad (ours, see mars_portal_2_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_outpost_platform_anchor:
        cw_0.mark()
    if sq == sq_outpost_drop_anchor1:
        cw_1.mark()
    if sq == sq_outpost_push_anchor2:
        cw_2.mark()
    pass

def squad_gone(sq):
    if sq == sq_outpost_platform_anchor:
        return cw_0.gone(sq_outpost_platform_anchor, "sq_outpost_platform_anchor", false, "")
    if sq == sq_outpost_drop_anchor1:
        return cw_1.gone(sq_outpost_drop_anchor1, "sq_outpost_drop_anchor1", false, "")
    if sq == sq_outpost_push_anchor2:
        return cw_2.gone(sq_outpost_push_anchor2, "sq_outpost_push_anchor2", false, "")
    return sq.alive_count() == 0

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_outpost_platform_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_outpost_drop_anchor1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_outpost_push_anchor2:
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
    if sq == sq_outpost_platform_anchor:
        return cw_0.still_for()
    if sq == sq_outpost_drop_anchor1:
        return cw_1.still_for()
    if sq == sq_outpost_push_anchor2:
        return cw_2.still_for()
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

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_outpost_platform_anchor, "sq_outpost_platform_anchor", false, "") or held
        held = cw_1.observe(sq_outpost_drop_anchor1, "sq_outpost_drop_anchor1", false, "") or held
        held = cw_2.observe(sq_outpost_push_anchor2, "sq_outpost_push_anchor2", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mars_portal_2: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending():
            if idle_after([sq_outpost_platform_anchor, sq_outpost_drop_anchor1, sq_outpost_push_anchor2], []) > 0:
                cw_0.give_up("sq_outpost_platform_anchor", sq_outpost_platform_anchor, true)
                cw_1.give_up("sq_outpost_drop_anchor1", sq_outpost_drop_anchor1, true)
                cw_2.give_up("sq_outpost_push_anchor2", sq_outpost_push_anchor2, true)
            elif (cw_0.met(sq_outpost_platform_anchor) or cw_1.met(sq_outpost_drop_anchor1) or cw_2.met(sq_outpost_push_anchor2)) and fight_quiet([sq_outpost_platform_anchor, sq_outpost_drop_anchor1, sq_outpost_push_anchor2]):
                cw_0.leave_out("sq_outpost_platform_anchor", sq_outpost_platform_anchor)
                cw_1.leave_out("sq_outpost_drop_anchor1", sq_outpost_drop_anchor1)
                cw_2.leave_out("sq_outpost_push_anchor2", sq_outpost_push_anchor2)

# The orders, given as a squad is placed (ours: the task's area is this squad's spawn or room).
def order(sq):
    if sq == sq_garage_anchor:
        sq.set_objective(obj_gatehouse_outer)
        sq.set_task("0xD80DD57F")  # ours: the task's area is this squad's spawn or room
    if sq == sq_outpost_platform_anchor:
        sq.set_objective(obj_gatehouse_outer)
        sq.set_task("0x6EC4D222")  # ours: the task's area is this squad's spawn or room
    if sq == sq_outpost_platform_support1:
        sq.set_objective(obj_gatehouse_outer)
        sq.set_task("0xFE26C89E")  # ours: the task's area is this squad's spawn or room
    if sq == sq_outpost_center_anchor:
        sq.set_objective(obj_gatehouse_outer)
        sq.set_task("0x3132DE14")  # ours: the task's area is this squad's spawn or room
    if sq == sq_outpost_drop_anchor1:
        sq.set_objective(obj_gatehouse_outer)
        sq.set_task("0x8AF57936")  # ours: the task's area is this squad's spawn or room
    if sq == sq_outpost_drop_anchor2:
        sq.set_objective(obj_gatehouse_outer)
        sq.set_task("0x0AC6E692")  # ours: the task's area is this squad's spawn or room
    if sq == sq_arena_major:
        sq.set_objective(obj_gatehouse_outer)
        sq.set_task("0x39BBF701")  # ours: the task's area is this squad's spawn or room

def place_group(squads):
    for sq in squads:
        order(sq)
        carry_mark(sq)
        sq.place()

# The boss here is alone in its squad, so the squad's end counts too: a lost
# member report cannot hold the strike. A named member can keep alive_count() up, so the
# client's own count of 0, after it reported the squad alive, counts as well.
def boss_gone(sq):
    return sq.alive_count() == 0 or (sq.was_reported_alive() and sq.count_at_firing_area() == 0)

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall, with no limit.
def wait_fall(sq, boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive() or boss_gone(sq))

# A guard is no boss: its squad's end is the shared wait's.
def wait_guard(sq, guard):
    sleep_until_timeout(guard.is_alive(), 30)  # open value: ours
    sleep_until(not guard.is_alive() or squad_gone(sq))

# The first guard's squad has no member row.
def wait_squad(sq):
    sleep_until_timeout(sq.alive_count() > 0, 30)  # open value: ours
    sleep_until(squad_gone(sq))

# The two ships (tools/strike-gen/ships.mjs has their ways): in, let go of what they bring, off again, gone. From the content: the ways,
# each way's last marker, and the seat under the arena's ship (harvester_passenger). That the outpost's ship brings the four drop squads is
# inferred: their spawns are single points in one row, 2 m apart, where every other squad there has a room, and it is the outpost's only
# ship. That the seat is the Goliath's is inferred too: he has the ship's own identifier, which no other squad here has, and his spawn is
# right under the end of its way in. The longest waits (40 s for a flight, 12 s for the drop) are ours; every wait has one.
script sc_fly_sq_outpost_drop_ship():
    carry_mark(sq_outpost_drop_ship)
    sq_outpost_drop_ship__harvester.place()
    __cs.clear()
    __cs.snap_to(cps_outpost_enter, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_outpost_enter, 1, true)
    sq_outpost_drop_ship__harvester.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_outpost_drop_ship__harvester.get_command_script_state() != e_command_script_state.executing, 40)
    order(sq_outpost_drop_anchor1)
    carry_mark(sq_outpost_drop_anchor1)
    sq_outpost_drop_ship__harvester.drop_squad(sq_outpost_drop_anchor1)
    order(sq_outpost_drop_anchor2)
    carry_mark(sq_outpost_drop_anchor2)
    sq_outpost_drop_ship__harvester.drop_squad(sq_outpost_drop_anchor2)
    order(sq_outpost_drop_support1)
    carry_mark(sq_outpost_drop_support1)
    sq_outpost_drop_ship__harvester.drop_squad(sq_outpost_drop_support1)
    order(sq_outpost_drop_support2)
    carry_mark(sq_outpost_drop_support2)
    sq_outpost_drop_ship__harvester.drop_squad(sq_outpost_drop_support2)
    outpost_dropped = true
    sleep(2)
    sleep_until_timeout(not sq_outpost_drop_ship__harvester.is_dropping(), 12)
    __cs.clear()
    __cs.move_to(cps_outpost_exit, 0, false)
    __cs.move_to(cps_outpost_exit, 1, false)
    __cs.ability("dropship", "exit_25")
    sq_outpost_drop_ship__harvester.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_outpost_drop_ship__harvester.get_command_script_state() != e_command_script_state.executing, 40)
    sq_outpost_drop_ship__harvester.remove()

# The Goliath hangs in the seat from the moment there are both, and falls when it lets go of him (as the patrols' Walker does).
script sc_fly_sq_arena_dropship():
    carry_mark(sq_arena_dropship)
    sq_arena_dropship__harvester.place()
    __cs.clear()
    __cs.snap_to(cps_tankdrop_enter, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_tankdrop_enter, 1, false)
    __cs.move_to(cps_tankdrop_enter, 2, true)
    sq_arena_dropship__harvester.execute(__cs)
    order(sq_arena_major)
    harvester_passenger.seat(sq_arena_major__goliath)
    sq_arena_major.place()
    sleep(2)
    sleep_until_timeout(sq_arena_dropship__harvester.get_command_script_state() != e_command_script_state.executing, 40)
    ship_late = sq_arena_dropship__harvester.get_command_script_state() == e_command_script_state.executing
    sleep(1)
    harvester_passenger.release()
    tank_let_go = true
    sleep(3)
    __cs.clear()
    __cs.move_to(cps_tankdrop_exit, 0, false)
    __cs.move_to(cps_tankdrop_exit, 1, false)
    __cs.move_to(cps_tankdrop_exit, 2, false)
    __cs.ability("dropship", "exit_25")
    sq_arena_dropship__harvester.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_arena_dropship__harvester.get_command_script_state() != e_command_script_state.executing, 40)
    sq_arena_dropship__harvester.remove()

# Ours: he comes without his ship if it never got there or the game has not reported him 10 s after it let go: placed anew, at his own spawn.
def tank_lands():
    sleep_until(tank_let_go)
    sleep_until_timeout(sq_arena_major.was_reported_alive(), 10)
    if not sq_arena_major.was_reported_alive() or (ship_late and sq_arena_major__goliath.is_alive()):
        sq_arena_major.remove()
        sleep(1)
        sq_arena_major.place()

def begin_garage():
    place_group([sq_garage_anchor, sq_garage_support1])

# The outpost's first groups, as the phase begins: they stand when the party comes in.
def place_outpost():
    place_group([sq_outpost_platform_anchor, sq_outpost_outer_support1, sq_outpost_outer_support2, sq_outpost_outer_support3, sq_outpost_center_anchor, sq_outpost_center_support1, sq_outpost_platform_support1])

def begin_outpost():
    sc_outpost.wake()

script sc_outpost():
    # The first guard's clock starts here, not as he was placed: the way to the outpost may take longer than the 60 s after which a
    # squad the game never reported is carried on, and he would count as fallen.
    if not (sq_outpost_platform_anchor.was_reported_alive() and sq_outpost_platform_anchor.held_down(3)):  # already fallen: he counts at once
        carry_mark(sq_outpost_platform_anchor)
        wait_squad(sq_outpost_platform_anchor)
    guards = 1
    sc_fly_sq_outpost_drop_ship.wake()
    sleep_until(outpost_dropped)  # the second guard is on the ship: his wait starts as he is let out
    wait_guard(sq_outpost_drop_anchor1, sq_outpost_drop_anchor1__major_phalanx)
    guards = 2
    place_group([sq_outpost_push_anchor1, sq_outpost_push_support1, sq_outpost_push_anchor2, sq_outpost_push_support2])
    wait_guard(sq_outpost_push_anchor2, sq_outpost_push_anchor2__major_phalanx)
    guards = 3

def guards_down():
    return guards

def begin_arena():
    sc_arena.wake()

script sc_arena():
    sc_fly_sq_arena_dropship.wake()
    place_group([sq_arena_anchor, sq_arena_support1, sq_arena_support2])
    tank_lands()
    wait_fall(sq_arena_major, sq_arena_major__goliath)
    arena_done = true

def arena_cleared():
    return arena_done

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_garage_anchor.area_passed()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_arena_support1.was_reported_alive())
    sleep_until(sq_arena_support1.alive_count() == 0)
    sleep(2.5)
    bundle_83f52850.mss02_020_040_trigger._dialog_sequence.cue_start()
# end of recorded sequences
