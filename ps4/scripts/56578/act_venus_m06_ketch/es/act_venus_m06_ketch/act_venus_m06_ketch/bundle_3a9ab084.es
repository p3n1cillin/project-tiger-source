# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_venus_m06_ketch\act_venus_m06_ketch\bundle_3a9ab084.es
#
# The dock: the encounter of phase_ketch_infiltrate, in the bundle 0x3a9ab084 (slice set 48; no
# name found for it). The den's entrance squad, the dock's four squads, anchor and snipers, the
# bridge's squads and snipers, the bay's squads, captain, vandals and snipers, and the skiff (with
# its pilot), which flies in, waits and leaves (ships.mjs). Not written: the candy objects
# (dynamic and explosive), the firing areas, the kill volumes, the squad groups (the rows list no
# children) and the encounter's AI objective.

@activity_bundle(0x3a9ab084)
squad sq_dock03
squad sq_bay02
trigger_volume tv_dock01
player_trigger pt_dock01 bind(tv_dock01)
trigger_volume tv_dock03
player_trigger pt_dock03 bind(tv_dock03)
trigger_volume tv_bay01
player_trigger pt_bay01 bind(tv_bay01)
trigger_volume tv_skiff
player_trigger pt_skiff bind(tv_skiff)
squad sq_den_entrance
squad sq_dock01
squad sq_dock04
squad sq_dock_anchor
squad sq_dock_sniper01
squad sq_dock_sniper02
squad sq_bridge_sniper01
squad sq_bridge_sniper02
squad sq_bay_sniper01
squad sq_bay_sniper02
objective obj_fallen_dock_m06
squad sq_skiff
squad sq_dock02
squad sq_bridge01
squad sq_bay01
squad sq_bridge02
squad sq_bridge03
squad sq_bay_vandals
squad sq_bay_captain
squad_member sq_skiff__pilot
control_point_set cps_skiff_enter
control_point_set cps_skiff_exit
c_command_script __cs
static_array<object, 15> candy_dynamic_objects
encounter_handle bundle_9ed3bc2b  # recorded sequences

def arm_squad(sq):
    sq.set_objective(obj_fallen_dock_m06)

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

def begin_fight():
    sc_fight.wake()

# Who comes when is Project Golden Age's recording of the original: the dock stands there, the skiff brings two at its volume, the
# bridge and the bay come as the party goes on. Nothing waits for them: the party may run to the ketch.
script sc_fight():
    place_squads([sq_dock01, sq_dock04, sq_dock_sniper01, sq_dock_sniper02, sq_bridge_sniper01, sq_bridge_sniper02, sq_bay_sniper01, sq_bay_sniper02], [])
    arm_squad(sq_den_entrance)
    sq_den_entrance.set_task("0xDB04BEEB")  # ours (name match)
    sq_den_entrance.place()
    arm_squad(sq_dock_anchor)
    sq_dock_anchor.set_task("0x367DA784")  # ours (name match)
    sq_dock_anchor.place()
    sc_skiff.wake()
    sc_bridge.wake()
    sc_bay.wake()

script sc_skiff():
    pt_skiff.reset()
    sleep_until(pt_skiff.is_triggered())
    sc_fly_sq_skiff.wake()
    sleep(4.8)
    place_squads([sq_dock02], [])

script sc_bridge():
    pt_dock01.reset()
    pt_dock03.reset()
    pt_bay01.reset()
    sleep_until(pt_dock01.is_triggered() or pt_dock03.is_triggered() or pt_bay01.is_triggered())
    place_squads([sq_bridge01, sq_bay01], [])
    sleep(3)
    place_squads([sq_bridge02], [])
    sleep_until_timeout(pt_dock03.is_triggered(), 40)
    place_squads([sq_bridge03], [])

script sc_bay():
    sleep_until(pt_dock01.is_triggered() or pt_dock03.is_triggered() or pt_bay01.is_triggered())
    sleep_until_timeout(pt_bay01.is_triggered(), 25)
    place_squads([sq_bay_vandals, sq_bay_captain], [])

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_skiff():
    sq_skiff__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff_enter, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_skiff_enter, 1, false)
    __cs.move_to(cps_skiff_enter, 2, false)
    __cs.move_to(cps_skiff_enter, 3, true)
    __cs.set_channel_scalar("doors", 1)
    sq_skiff__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff_exit, 0, false)
    __cs.move_to(cps_skiff_exit, 1, false)
    __cs.move_to(cps_skiff_exit, 2, false)
    __cs.ability("dropship", "exit_25")
    sq_skiff__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff__pilot.remove()

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_den_entrance.area_passed()

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    candy_dynamic_objects[0].create()
    candy_dynamic_objects[10].create()
    candy_dynamic_objects[11].create()
    candy_dynamic_objects[12].create()
    candy_dynamic_objects[13].create()
    candy_dynamic_objects[14].create()
    candy_dynamic_objects[1].create()
    candy_dynamic_objects[2].create()
    candy_dynamic_objects[3].create()
    candy_dynamic_objects[4].create()
    candy_dynamic_objects[5].create()
    candy_dynamic_objects[6].create()
    candy_dynamic_objects[7].create()
    candy_dynamic_objects[8].create()
    candy_dynamic_objects[9].create()

@startup()
script sc_area():
    make_area()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_bay01.was_reported_alive())
    sleep_until(sq_bay01.alive_count() == 0)
    sleep(1)
    bundle_9ed3bc2b.venus_m06_music_cue1.cue_mask(31)
# end of recorded sequences
