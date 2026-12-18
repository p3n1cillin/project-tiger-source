# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m3_lowercitadel\act_moon_m3_lowercitadel\enc_lowercitadel_amb1.es
#
# The Lower Citadel: the bundle enc_lowercitadel_amb1 (slice set 40), as the 56578 reference's
# script of it has it (build 41375; 56578 has none; the tasks it names are tasks of the export).
# begin_bubble() is the bubble loading: the dynamic props are created, the wormway Knights are
# placed (no task), the strength side's first wave goes in and the second a second after it is
# wiped. Then each group at its own volume, a second after it (pt_dropship_wisdom: the wisdom
# cutter and its Knights; pt_dropship_strength: the strength cutter and its Knights once the
# wisdom Knights are dead; pt_strength_bouncers, pt_strike_front, pt_wisdom_wave, pt_wisdom_hall,
# pt_strength_hall: the transports, waves and halls). The drops use the 56578 reference's
# command-script pattern for a cutter (entry path, a drop, exit path, timed waits; the reference's
# older script waits on the flight). The strength drop's task is the deck task, taken to be the
# strength side's (the reference writes the name deck, which this export does not name; the
# strength waves and hall are on it). begin_citadel() is the arena: the ultra and its minions on
# their tasks, the second minions once the first are dead, as the loot objective starts (the
# reference waits for the loot flag); the objective's clear is the arena's death (ours: the pickup
# is not seen).

@activity_bundle("enc_lowercitadel_amb1")
bool arena_done = false
static_array<object, 10> dynamics
squad sq_wormway
squad sq_strength_wave1
squad sq_strength_wave2
squad sq_strength_trans
squad sq_hall_strength
squad sq_wisdom_wave1
squad sq_wisdom_wave2
squad sq_wisdom_trans
squad sq_hall_wisdom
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
trigger_volume tv_strength_bouncers
player_trigger pt_strength_bouncers bind(tv_strength_bouncers)
trigger_volume tv_strike_front
player_trigger pt_strike_front bind(tv_strike_front)
trigger_volume tv_wisdom_wave
player_trigger pt_wisdom_wave bind(tv_wisdom_wave)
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

def place_on_task(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    carry_mark(sq)
    sq.place()

def cutter_drop_wisdom(task):
    arm_squad(sq_drop_wisdom)
    sq_drop_wisdom.set_task(task)
    __cs.clear()
    __cs.snap_to(cps_drop_wisdom_entry_path, 0)
    __cs.ability("dropship", "enter_1")
    sq_drop_wisdom_cutter__pilot.place()
    sq_drop_wisdom_cutter__pilot.execute(__cs)
    sleep(10)
    sq_drop_wisdom_cutter__pilot.drop_squad(sq_drop_wisdom)
    sleep(3)
    __cs.clear()
    __cs.move_to(cps_drop_wisdom_exit_path, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_drop_wisdom_cutter__pilot.execute(__cs)
    sleep_until_timeout(sq_drop_wisdom_cutter.alive_count() == 0, 30)  # open value: ours; the reference waits on the flight

def cutter_drop_strength(task):
    arm_squad(sq_drop_strength)
    sq_drop_strength.set_task(task)
    __cs.clear()
    __cs.snap_to(cps_drop_strength_entry_path, 0)
    __cs.ability("dropship", "enter_1")
    sq_drop_strength_cutter__pilot.place()
    sq_drop_strength_cutter__pilot.execute(__cs)
    sleep(10)
    sq_drop_strength_cutter__pilot.drop_squad(sq_drop_strength)
    sleep(3)
    __cs.clear()
    __cs.move_to(cps_drop_strength_exit_path, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_drop_strength_cutter__pilot.execute(__cs)
    sleep_until_timeout(sq_drop_strength_cutter.alive_count() == 0, 30)  # open value: ours; the reference waits on the flight

def begin_bubble():
    for prop in dynamics:
        prop.create()
    arm_squad(sq_wormway)
    sq_wormway.place()
    sc_main_thread.wake()
    sc_dropship_wisdom.wake()
    sc_dropship_strength.wake()
    sc_strength_bouncers.wake()
    sc_strike_front.wake()
    sc_wisdom_wave.wake()
    sc_wisdom_hall.wake()
    sc_strength_hall.wake()

script sc_main_thread():
    place_on_task(sq_strength_wave1, "0xE60B0F71")
    sleep_until(sq_strength_wave1.alive_count() == 0)
    place_on_task(sq_strength_wave2, "0xE60B0F71")

script sc_dropship_wisdom():
    pt_dropship_wisdom.reset()
    sleep_until(pt_dropship_wisdom.is_triggered())
    sleep(1)
    cutter_drop_wisdom("0x288BE48A")

script sc_dropship_strength():
    pt_dropship_strength.reset()
    sleep_until(pt_dropship_strength.is_triggered())
    sleep_until(sq_drop_wisdom.alive_count() == 0)
    sleep(1)
    cutter_drop_strength("0xE60B0F71")

script sc_strength_bouncers():
    pt_strength_bouncers.reset()
    sleep_until(pt_strength_bouncers.is_triggered())
    sleep(1)
    place_on_task(sq_strength_trans, "0xF25CEA8D")

script sc_strike_front():
    pt_strike_front.reset()
    sleep_until(pt_strike_front.is_triggered())
    sleep(1)
    place_on_task(sq_wisdom_trans, "0x3C18FBCE")

script sc_wisdom_wave():
    pt_wisdom_wave.reset()
    sleep_until(pt_wisdom_wave.is_triggered())
    sleep(1)
    place_on_task(sq_wisdom_wave1, "0xDE76F79F")
    sleep_until(sq_wisdom_wave1.alive_count() == 0)
    sleep(1)
    place_on_task(sq_wisdom_wave2, "0xDE76F79F")

script sc_wisdom_hall():
    pt_wisdom_hall.reset()
    sleep_until(pt_wisdom_hall.is_triggered())
    sleep(1)
    place_on_task(sq_hall_wisdom, "0xDE76F79F")

script sc_strength_hall():
    pt_strength_hall.reset()
    sleep_until(pt_strength_hall.is_triggered())
    sleep(1)
    place_on_task(sq_hall_strength, "0xE60B0F71")

def begin_citadel():
    sc_arena.wake()

script sc_arena():
    place_on_task(sq_arena, "0x91D0E73E")
    place_on_task(sq_arena_minions, "0xF071D9A4")
    sleep_until(squads_dead([sq_arena_minions], []))
    place_on_task(sq_arena_minions_2, "0xF071D9A4")
    sleep_until(squads_dead([sq_arena, sq_arena_minions, sq_arena_minions_2], []))
    arena_done = true

def arena_cleared():
    return arena_done
