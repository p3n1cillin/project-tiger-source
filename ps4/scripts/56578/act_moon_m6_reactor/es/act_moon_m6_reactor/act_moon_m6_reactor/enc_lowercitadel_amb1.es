# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m6_reactor\act_moon_m6_reactor\enc_lowercitadel_amb1.es
#
# The Lower Citadel's ambush: the bundle enc_lowercitadel_amb1 (slice set 40; the FNV-1 of the
# name is the group id 0x651ac41f; act_moon_m3_lowercitadel scripts the same bundle in full). The
# squads of its Wisdom side follow the 56578 reference's script of this bundle (build 41375; 56578
# has none, and the tasks it names are tasks of the export): at its own volume, a second after it,
# the Wisdom transport (pt_strike_front), the two Wisdom waves (pt_wisdom_wave: the second a
# second after the first is dead), the Wisdom hall (pt_wisdom_hall), and the Wisdom cutter with
# its Knights (pt_dropship_wisdom; the Knights on their drop task, the cutter flown with the 56578
# command-script pattern). The volumes are read from the phase start (the reference loads the
# bundle with the bubble). Not written: the Strength side, the wormway, the arena and its minions,
# the dynamic objects and the squad groups.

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

def place_on_task(sq, task):
    arm_squad(sq)
    sq.set_task(task)
    sq.place()

def begin_wisdom_side():
    sc_dropship_wisdom.wake()
    sc_strike_front.wake()
    sc_wisdom_wave.wake()
    sc_wisdom_hall.wake()

script sc_dropship_wisdom():
    pt_dropship_wisdom.reset()
    sleep_until(pt_dropship_wisdom.is_triggered())
    sleep(1)
    arm_squad(sq_drop_wisdom)
    sq_drop_wisdom.set_task("0x288BE48A")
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
