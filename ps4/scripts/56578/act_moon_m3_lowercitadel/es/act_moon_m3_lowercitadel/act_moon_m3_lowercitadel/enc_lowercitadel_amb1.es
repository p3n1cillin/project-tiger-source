# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m3_lowercitadel\act_moon_m3_lowercitadel\enc_lowercitadel_amb1.es
#
# The Lower Citadel: the bundle enc_lowercitadel_amb1 (slice set 40). The groups, their tasks and
# the order are taken from the 56578 reference notes' encounter of it (an older build's: 56578 has
# none; every task named is a task of its objective), written here from tables. begin_bubble() is
# the bubble loading: the dynamic props are created, the wormway Knights go in (no task), the
# strength side's first wave goes in and its second once the first is dead. Each other group goes
# in a second after its own volume (pt_strike_front, pt_strength_bouncers), the wisdom wave's
# second squad a second after its first is dead. The two cutter drops: the wisdom Knights at
# pt_dropship_wisdom, the strength Knights at pt_dropship_strength once the wisdom Knights are
# dead. Stand-in (ours): the strength drop's task. The reference writes the name deck for it,
# which is not one of the objective's nine tasks in this export; the drop takes the task the
# strength waves and hall are on. begin_citadel() is the arena: the ultra and its minions, the
# second minions once the first are dead, as the loot objective starts (the reference waits for
# the loot flag); the objective clears on the pickup of the key, or, as a stand-in (ours: the
# pickup is not yet seen in game), 30 s after the arena's death.

@activity_bundle("enc_lowercitadel_amb1")
bool arena_done = false
bool dropped_wisdom = false
bool dropped_strength = false
static_array<object, 10> dynamics
squad sq_wormway
squad sq_strength_wave1
squad sq_wisdom_trans
squad sq_strength_trans
squad sq_drop_wisdom_cutter
squad sq_drop_wisdom
squad sq_drop_strength_cutter
squad sq_drop_strength
squad sq_arena
squad sq_arena_minions
squad sq_arena_minions_2
squad_member sq_drop_wisdom_cutter__pilot
squad_member sq_drop_strength_cutter__pilot
control_point_set cps_drop_wisdom_entry_path
control_point_set cps_drop_wisdom_exit_path
control_point_set cps_drop_strength_entry_path
control_point_set cps_drop_strength_exit_path
trigger_volume tv_dropship_wisdom
player_trigger pt_dropship_wisdom bind(tv_dropship_wisdom)
trigger_volume tv_dropship_strength
player_trigger pt_dropship_strength bind(tv_dropship_strength)
trigger_volume tv_strike_front
player_trigger pt_strike_front bind(tv_strike_front)
trigger_volume tv_strength_bouncers
player_trigger pt_strength_bouncers bind(tv_strength_bouncers)
objective obj_lowercitadel_amb1
c_command_script __cs
act_moon_m3_lowercitadel_squadwait cw_0
act_moon_m3_lowercitadel_squadwait cw_1
act_moon_m3_lowercitadel_squadwait cw_2

def arm_squad(sq):
    sq.set_objective(obj_lowercitadel_amb1)

# The wait on a squad (ours, see act_moon_m3_lowercitadel_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_arena:
        cw_0.mark()
    if sq == sq_arena_minions:
        cw_1.mark()
    if sq == sq_arena_minions_2:
        cw_2.mark()
    pass

def squad_gone(sq):
    if sq == sq_arena:
        return cw_0.gone(sq_arena, "sq_arena", true, "in the last fight of this world, before its end")
    if sq == sq_arena_minions:
        return cw_1.gone(sq_arena_minions, "sq_arena_minions", true, "in the last fight of this world, before its end")
    if sq == sq_arena_minions_2:
        return cw_2.gone(sq_arena_minions_2, "sq_arena_minions_2", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_arena, "sq_arena", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_arena_minions, "sq_arena_minions", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(sq_arena_minions_2, "sq_arena_minions_2", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m3_lowercitadel: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending():
            if idle_after([sq_arena, sq_arena_minions, sq_arena_minions_2], []) > 0:
                cw_0.give_up("sq_arena", sq_arena, true)
                cw_1.give_up("sq_arena_minions", sq_arena_minions, false)
                cw_2.give_up("sq_arena_minions_2", sq_arena_minions_2, false)
            elif (cw_0.met(sq_arena) or cw_1.met(sq_arena_minions) or cw_2.met(sq_arena_minions_2)) and fight_quiet([sq_arena, sq_arena_minions, sq_arena_minions_2]):
                cw_0.leave_out("sq_arena", sq_arena)
                cw_1.leave_out("sq_arena_minions", sq_arena_minions)
                cw_2.leave_out("sq_arena_minions_2", sq_arena_minions_2)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_arena:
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
    if sq == sq_arena:
        return cw_0.still_for()
    if sq == sq_arena_minions:
        return cw_1.still_for()
    if sq == sq_arena_minions_2:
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

def field(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    carry_mark(sq)
    sq.place()

def ship_in(pilot, path, ability, hops, doors):
    __cs.clear()
    __cs.snap_to(path, 0)
    __cs.ability("dropship", ability)
    for hop in range(1, hops):
        __cs.move_to(path, hop, false)
    if hops > 0:
        __cs.move_to(path, hops, true)
    if doors:
        __cs.set_channel_scalar("doors", 1)
    pilot.place()
    pilot.execute(__cs)

def ship_out(pilot, path, ability, doors):
    __cs.clear()
    if doors:
        __cs.set_channel_scalar("doors", 0)
    __cs.move_to(path, 0, false)
    __cs.ability("dropship", ability)
    pilot.execute(__cs)

# A ship has gone once the client has reported its squad alive and the count then reads 0 (ours: a ship's squad is a transport squad, which the
# shared wait on squads does not hold, and a count of 0 before the first report is not a departure).
def ship_gone(ship):
    return ship.was_reported_alive() and ship.alive_count() == 0

def drop_from(pilot, sq):
    carry_mark(sq)
    pilot.drop_squad(sq)

def ferry_wisdom():
    arm_squad(sq_drop_wisdom)
    sq_drop_wisdom.set_task("0xBE170175")
    ship_in(sq_drop_wisdom_cutter__pilot, cps_drop_wisdom_entry_path, "enter_1", 0, false)
    sleep(10)
    drop_from(sq_drop_wisdom_cutter__pilot, sq_drop_wisdom)
    dropped_wisdom = true
    sleep(3)
    ship_out(sq_drop_wisdom_cutter__pilot, cps_drop_wisdom_exit_path, "exit_1", false)

def ferry_strength():
    arm_squad(sq_drop_strength)
    sq_drop_strength.set_task("0xBE17016B")
    ship_in(sq_drop_strength_cutter__pilot, cps_drop_strength_entry_path, "enter_1", 0, false)
    sleep(10)
    drop_from(sq_drop_strength_cutter__pilot, sq_drop_strength)
    dropped_strength = true
    sleep(3)
    ship_out(sq_drop_strength_cutter__pilot, cps_drop_strength_exit_path, "exit_1", false)

def begin_bubble():
    for prop in dynamics:
        prop.create()
    field(sq_wormway, "0xF25CEA8D")
    field(sq_strength_wave1, "0x3C18FBCE")
    at_wisdom_drop.wake()
    at_strength_drop.wake()
    at_strike_front.wake()
    at_strength_bouncers.wake()

script at_wisdom_drop():
    pt_dropship_wisdom.reset()
    sleep_until(pt_dropship_wisdom.is_triggered())
    sleep(1)
    ferry_wisdom()

script at_strength_drop():
    pt_dropship_strength.reset()
    sleep_until(pt_dropship_strength.is_triggered())
    sleep(1)
    ferry_strength()

script at_strike_front():
    pt_strike_front.reset()
    sleep_until(pt_strike_front.is_triggered())
    sleep(1)
    field(sq_wisdom_trans, "0xDE76F79F")

script at_strength_bouncers():
    pt_strength_bouncers.reset()
    sleep_until(pt_strength_bouncers.is_triggered())
    sleep(1)
    field(sq_strength_trans, "0xE60B0F71")

def begin_citadel():
    arena.wake()

script arena():
    sleep(2.7)
    field(sq_arena, "0x288BE48A")
    field(sq_arena_minions, "0x91D0E73E")
    sleep(5.4)
    field(sq_arena_minions_2, "0x91D0E73E")
    sleep_until(squads_dead([sq_arena, sq_arena_minions, sq_arena_minions_2], []))
    arena_done = true

def arena_cleared():
    return arena_done

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    dynamics[0].create()
    dynamics[1].create()
    dynamics[2].create()
    dynamics[3].create()
    dynamics[4].create()
    dynamics[5].create()
    dynamics[6].create()
    dynamics[7].create()
    dynamics[8].create()
    dynamics[9].create()

@startup()
script sc_area():
    make_area()
