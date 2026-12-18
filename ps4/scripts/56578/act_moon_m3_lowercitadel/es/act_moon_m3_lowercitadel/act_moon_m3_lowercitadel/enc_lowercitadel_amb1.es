# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m3_lowercitadel\act_moon_m3_lowercitadel\enc_lowercitadel_amb1.es
#
# The Lower Citadel: the bundle enc_lowercitadel_amb1 (slice set 40). The groups, their tasks and
# the order are taken from the 56578 reference script's encounter of it (an older build's: 56578
# has none; every task named is a task of its objective), written here from tables. begin_bubble()
# is the bubble loading: the dynamic props are created, the wormway Knights go in (no task), the
# strength side's first wave goes in and its second once the first is dead. Each other group goes
# in a second after its own volume (pt_strike_front, pt_strength_bouncers, pt_wisdom_hall,
# pt_strength_hall), the wisdom wave's second squad a second after its first is dead. The two
# cutter drops: the wisdom Knights at pt_dropship_wisdom, the strength Knights at
# pt_dropship_strength once the wisdom Knights are dead. The strength drop's task is the deck
# task, read as the strength side's (the reference writes the name deck, which this export does
# not name; the strength waves and hall are on it). begin_citadel() is the arena: the ultra and
# its minions, the second minions once the first are dead, as the loot objective starts (the
# reference waits for the loot flag); the objective's clear is the arena's death (ours: the pickup
# is not seen). Every wait the client might never satisfy has a cap (open value, ours).

@activity_bundle("enc_lowercitadel_amb1")
bool arena_done = false
static_array<object, 10> dynamics
squad sq_wormway
squad sq_strength_wave1
squad sq_strength_wave2
squad sq_wisdom_wave1
squad sq_wisdom_wave2
squad sq_wisdom_trans
squad sq_strength_trans
squad sq_hall_wisdom
squad sq_hall_strength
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
trigger_volume tv_wisdom_wave
player_trigger pt_wisdom_wave bind(tv_wisdom_wave)
trigger_volume tv_strike_front
player_trigger pt_strike_front bind(tv_strike_front)
trigger_volume tv_strength_bouncers
player_trigger pt_strength_bouncers bind(tv_strength_bouncers)
trigger_volume tv_wisdom_hall
player_trigger pt_wisdom_hall bind(tv_wisdom_hall)
trigger_volume tv_strength_hall
player_trigger pt_strength_hall bind(tv_strength_hall)
objective obj_lowercitadel_amb1
c_command_script __cs
act_moon_m3_lowercitadel_squadwait cw_0
act_moon_m3_lowercitadel_squadwait cw_1
act_moon_m3_lowercitadel_squadwait cw_2

def arm_squad(sq):
    sq.set_objective(obj_lowercitadel_amb1)

# The wait on a squad (ours, see act_moon_m3_lowercitadel_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_arena_minions:
        cw_0.mark()
    if sq == sq_arena:
        cw_1.mark()
    if sq == sq_arena_minions_2:
        cw_2.mark()
    pass

def squad_gone(sq):
    if sq == sq_arena_minions:
        return cw_0.gone(sq_arena_minions, "sq_arena_minions", true, "in the last fight of this world, before its end")
    if sq == sq_arena:
        return cw_1.gone(sq_arena, "sq_arena", true, "in the last fight of this world, before its end")
    if sq == sq_arena_minions_2:
        return cw_2.gone(sq_arena_minions_2, "sq_arena_minions_2", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_arena_minions, "sq_arena_minions", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_arena, "sq_arena", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(sq_arena_minions_2, "sq_arena_minions_2", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m3_lowercitadel: no squad report from the game yet in this world: waits hold")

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

def cutter_arrive(pilot, point):
    __cs.clear()
    __cs.snap_to(point, 0)
    __cs.ability("dropship", "enter_1")
    pilot.place()
    pilot.execute(__cs)

def cutter_depart(pilot, point):
    __cs.clear()
    __cs.move_to(point, 0, false)
    __cs.ability("dropship", "exit_1")
    pilot.execute(__cs)

def ferry_wisdom():
    arm_squad(sq_drop_wisdom)
    sq_drop_wisdom.set_task("0x288BE48A")
    cutter_arrive(sq_drop_wisdom_cutter__pilot, cps_drop_wisdom_entry_path)
    sleep(10)
    sq_drop_wisdom_cutter__pilot.drop_squad(sq_drop_wisdom)
    sleep(3)
    cutter_depart(sq_drop_wisdom_cutter__pilot, cps_drop_wisdom_exit_path)
    sleep_until_timeout(sq_drop_wisdom_cutter.alive_count() == 0, 120)  # open value: ours

def ferry_strength():
    arm_squad(sq_drop_strength)
    sq_drop_strength.set_task("0xE60B0F71")
    cutter_arrive(sq_drop_strength_cutter__pilot, cps_drop_strength_entry_path)
    sleep(10)
    sq_drop_strength_cutter__pilot.drop_squad(sq_drop_strength)
    sleep(3)
    cutter_depart(sq_drop_strength_cutter__pilot, cps_drop_strength_exit_path)
    sleep_until_timeout(sq_drop_strength_cutter.alive_count() == 0, 120)  # open value: ours

def begin_bubble():
    for prop in dynamics:
        prop.create()
    arm_squad(sq_wormway)
    sq_wormway.place()
    at_main.wake()
    at_wisdom_wave.wake()
    at_wisdom_drop.wake()
    at_strength_drop.wake()
    at_strike_front.wake()
    at_strength_bouncers.wake()
    at_wisdom_hall.wake()
    at_strength_hall.wake()

script at_main():
    field(sq_strength_wave1, "0xE60B0F71")
    sleep_until_timeout(sq_strength_wave1.alive_count() == 0, 120)  # open value: ours
    field(sq_strength_wave2, "0xE60B0F71")

script at_wisdom_wave():
    pt_wisdom_wave.reset()
    sleep_until_timeout(pt_wisdom_wave.is_triggered(), 120)  # open value: ours
    if pt_wisdom_wave.is_triggered():
        sleep(1)
        field(sq_wisdom_wave1, "0xDE76F79F")
        sleep_until_timeout(sq_wisdom_wave1.alive_count() == 0, 120)  # open value: ours
        sleep(1)
        field(sq_wisdom_wave2, "0xDE76F79F")

script at_wisdom_drop():
    pt_dropship_wisdom.reset()
    sleep_until_timeout(pt_dropship_wisdom.is_triggered(), 120)  # open value: ours
    if pt_dropship_wisdom.is_triggered():
        sleep(1)
        ferry_wisdom()

script at_strength_drop():
    pt_dropship_strength.reset()
    sleep_until_timeout(pt_dropship_strength.is_triggered(), 120)  # open value: ours
    if pt_dropship_strength.is_triggered():
        sleep_until_timeout(sq_drop_wisdom.alive_count() == 0, 120)  # open value: ours
        sleep(1)
        ferry_strength()

script at_strike_front():
    pt_strike_front.reset()
    sleep_until_timeout(pt_strike_front.is_triggered(), 120)  # open value: ours
    if pt_strike_front.is_triggered():
        sleep(1)
        field(sq_wisdom_trans, "0x3C18FBCE")

script at_strength_bouncers():
    pt_strength_bouncers.reset()
    sleep_until_timeout(pt_strength_bouncers.is_triggered(), 120)  # open value: ours
    if pt_strength_bouncers.is_triggered():
        sleep(1)
        field(sq_strength_trans, "0xF25CEA8D")

script at_wisdom_hall():
    pt_wisdom_hall.reset()
    sleep_until_timeout(pt_wisdom_hall.is_triggered(), 120)  # open value: ours
    if pt_wisdom_hall.is_triggered():
        sleep(1)
        field(sq_hall_wisdom, "0xDE76F79F")

script at_strength_hall():
    pt_strength_hall.reset()
    sleep_until_timeout(pt_strength_hall.is_triggered(), 120)  # open value: ours
    if pt_strength_hall.is_triggered():
        sleep(1)
        field(sq_hall_strength, "0xE60B0F71")

def begin_citadel():
    arena.wake()

script arena():
    field(sq_arena, "0x91D0E73E")
    field(sq_arena_minions, "0xF071D9A4")
    sleep_until_timeout(squads_dead([sq_arena_minions], []), 120)  # open value: ours
    field(sq_arena_minions_2, "0xF071D9A4")
    sleep_until(squads_dead([sq_arena, sq_arena_minions, sq_arena_minions_2], []))
    arena_done = true

def arena_cleared():
    return arena_done
