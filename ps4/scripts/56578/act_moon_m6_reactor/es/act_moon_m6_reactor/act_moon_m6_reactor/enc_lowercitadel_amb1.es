# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m6_reactor\act_moon_m6_reactor\enc_lowercitadel_amb1.es
#
# The Lower Citadel's ambush: the bundle enc_lowercitadel_amb1 (slice set 40; the FNV-1 of the
# name is the group id 0x651ac41f; act_moon_m3_lowercitadel scripts the same bundle in full). The
# squads of its Wisdom side take their tasks, volumes and order from the 56578 reference script's
# encounter of it (an older build's: 56578 has none; every task named is a task of the export):
# the Wisdom transport (pt_strike_front), the two Wisdom waves (pt_wisdom_wave, the second a
# second after the first is dead), the Wisdom hall (pt_wisdom_hall), and the Wisdom cutter with
# its Knights (pt_dropship_wisdom), each a second after its volume. The volumes are read from the
# phase start (the reference loads the bundle with the bubble). Every wait the client might never
# satisfy has a cap (open value, ours). Not written: the Strength side, the wormway, the arena and
# its minions, the dynamic objects and the squad groups.

@activity_bundle(0x651ac41f)
squad sq_wisdom_trans
squad sq_hall_wisdom
squad sq_wisdom_wave1
squad sq_wisdom_wave2
squad sq_drop_wisdom
squad sq_drop_wisdom_cutter
squad_member sq_drop_wisdom_cutter__pilot
control_point_set cps_drop_wisdom_entry_path
control_point_set cps_drop_wisdom_exit_path
trigger_volume tv_dropship_wisdom
player_trigger pt_dropship_wisdom bind(tv_dropship_wisdom)
trigger_volume tv_strike_front
player_trigger pt_strike_front bind(tv_strike_front)
trigger_volume tv_wisdom_wave
player_trigger pt_wisdom_wave bind(tv_wisdom_wave)
trigger_volume tv_wisdom_hall
player_trigger pt_wisdom_hall bind(tv_wisdom_hall)
objective obj_lowercitadel_amb1
c_command_script __cs

def arm_squad(sq):
    sq.set_objective(obj_lowercitadel_amb1)

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    for sq in squads:
        if sq.alive_count() > 0:
            return false
    return true

def arrays_dead(groups):
    for group in groups:
        for sq in group:
            if sq.alive_count() > 0:
                return false
    return true

def squads_dead(squads, groups):
    return group_dead(squads) and arrays_dead(groups)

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

def begin_wisdom_side():
    at_drop.wake()
    at_front.wake()
    at_wave.wake()
    at_hall.wake()

script at_drop():
    pt_dropship_wisdom.reset()
    sleep_until_timeout(pt_dropship_wisdom.is_triggered(), 120)  # open value: ours
    if pt_dropship_wisdom.is_triggered():
        sleep(1)
        ferry_wisdom()

script at_front():
    pt_strike_front.reset()
    sleep_until_timeout(pt_strike_front.is_triggered(), 120)  # open value: ours
    if pt_strike_front.is_triggered():
        sleep(1)
        field(sq_wisdom_trans, "0x3C18FBCE")

script at_wave():
    pt_wisdom_wave.reset()
    sleep_until_timeout(pt_wisdom_wave.is_triggered(), 120)  # open value: ours
    if pt_wisdom_wave.is_triggered():
        sleep(1)
        field(sq_wisdom_wave1, "0xDE76F79F")
        sleep_until_timeout(sq_wisdom_wave1.alive_count() == 0, 120)  # open value: ours
        sleep(1)
        field(sq_wisdom_wave2, "0xDE76F79F")

script at_hall():
    pt_wisdom_hall.reset()
    sleep_until_timeout(pt_wisdom_hall.is_triggered(), 120)  # open value: ours
    if pt_wisdom_hall.is_triggered():
        sleep(1)
        field(sq_hall_wisdom, "0xDE76F79F")
