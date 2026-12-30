# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m0_highway\act_cosmo_m0_highway\bundle_fc0e45a3.es
#
# The breach: the bundle 0xfc0e45a3 (slice set 24; no name found for it). Written: the 16 squads
# one run of the live capture (Xbox 360, build 51539) shows change after the party enters slice
# 24, in that order: the first Vandal, the third bounce-down, the third left-wall, the fifth
# drop-down, the first and second Fallen squads, the sixth drop-down, floor and right-wall squads,
# the seventh drop-down and left-wall squads, the eighth Fallen squad, the second and third garage
# Vandal squads, the garage melee squad and the garage exit. They are placed one after the other,
# not waited on (ours). Not written: the 14 squads that never change in that run, the other
# objects but one (the cables among them; the tripwires and floor grates; the breach controls and
# lights are only opened, see below), the 21 triggers, the sequences and the performances: that
# run does not show them change or nothing says what places them. The class's weapon chest
# (o_chest_primary_weapon) is created as the breach begins (ours: that run does not show it
# change).

@activity_bundle(0xfc0e45a3)
object o_chest_primary_weapon
object o_fallen_tripwire_1
object o_fallen_tripwire_2
object o_fallen_tripwire_3
object o_fallen_tripwire_4
object o_fallen_tripwire_5
object o_fallen_tripwire_6
object o_fallen_tripwire_7
trigger_volume tv_fallen_1b_spawn
player_trigger pt_fallen_1b_spawn bind(tv_fallen_1b_spawn)
trigger_volume tv_fallen_c_spawn
player_trigger pt_fallen_c_spawn bind(tv_fallen_c_spawn)
trigger_volume tv_fallen_melee
player_trigger pt_fallen_melee bind(tv_fallen_melee)
trigger_volume tv_fallen_arena_spawn
player_trigger pt_fallen_arena_spawn bind(tv_fallen_arena_spawn)
trigger_volume tv_corr_spawn_b
player_trigger pt_corr_spawn_b bind(tv_corr_spawn_b)
trigger_volume tv_corr_spawn_b_melee
player_trigger pt_corr_spawn_b_melee bind(tv_corr_spawn_b_melee)
trigger_volume tv_corr_spawn_b_rear
player_trigger pt_corr_spawn_b_rear bind(tv_corr_spawn_b_rear)
trigger_volume tv_fallen_vandal_spawn
player_trigger pt_fallen_vandal_spawn bind(tv_fallen_vandal_spawn)
trigger_volume tv_garage_fallback
player_trigger pt_garage_fallback bind(tv_garage_fallback)
squad sq_fallen_first_vandal
squad sq_fallen_bouncedown_c
squad sq_fallen_wall_l_c
squad sq_fallen_dropdown_e
squad sq_fallen_1c
squad sq_fallen_2
squad sq_fallen_dropdown_f
squad sq_fallen_floor_f
squad sq_fallen_wall_r_f
squad sq_fallen_dropdown_g
squad sq_fallen_wall_l_g
squad sq_fallen_h
squad sq_fallen_garage_vandals_2
squad sq_fallen_garage_vandals_3
squad sq_fallen_garage_melee
squad sq_fallen_garage_obj
squad sq_fallen_garage_exit
object o_breach_control
object o_breach_gating_lights
encounter_handle bundle_3c2f5ed5  # recorded sequences

def place_group(squads):
    for sq in squads:
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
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

def arm_chest():
    o_chest_primary_weapon.create()

# Which volume brings which group, their tasks and the tripwires: Project Golden Age's recording of the original.
def begin_breach():
    for wire in [o_fallen_tripwire_1, o_fallen_tripwire_2, o_fallen_tripwire_3, o_fallen_tripwire_4, o_fallen_tripwire_5, o_fallen_tripwire_6, o_fallen_tripwire_7]:
        wire.create()
        wire.set_device_position(0)
    sc_fallen_1b_spawn.wake()
    sc_fallen_c_spawn.wake()
    sc_fallen_melee.wake()
    sc_fallen_arena_spawn.wake()
    sc_corr_spawn_b.wake()
    sc_corr_spawn_b_melee.wake()
    sc_corr_spawn_b_rear.wake()
    sc_fallen_vandal_spawn.wake()
    sc_garage_fallback.wake()

script sc_fallen_1b_spawn():
    pt_fallen_1b_spawn.reset()
    sleep_until(pt_fallen_1b_spawn.is_triggered() or pt_fallen_c_spawn.is_triggered())
    place_squads([sq_fallen_first_vandal], [])

script sc_fallen_c_spawn():
    pt_fallen_c_spawn.reset()
    sleep_until(pt_fallen_c_spawn.is_triggered() or pt_fallen_melee.is_triggered())
    place_squads([sq_fallen_bouncedown_c, sq_fallen_wall_l_c], [])

script sc_fallen_melee():
    pt_fallen_melee.reset()
    sleep_until(pt_fallen_melee.is_triggered() or pt_fallen_arena_spawn.is_triggered())
    place_squads([sq_fallen_dropdown_e], [])

script sc_fallen_arena_spawn():
    pt_fallen_arena_spawn.reset()
    sleep_until(pt_fallen_arena_spawn.is_triggered() or pt_corr_spawn_b.is_triggered())
    sq_fallen_first_vandal.set_task("0x86646FEE")
    place_squads([sq_fallen_1c, sq_fallen_2], [])

script sc_corr_spawn_b():
    pt_corr_spawn_b.reset()
    sleep_until(pt_corr_spawn_b.is_triggered() or pt_corr_spawn_b_melee.is_triggered())
    place_squads([sq_fallen_dropdown_f], [])

script sc_corr_spawn_b_melee():
    pt_corr_spawn_b_melee.reset()
    sleep_until(pt_corr_spawn_b_melee.is_triggered() or pt_corr_spawn_b_rear.is_triggered())
    place_squads([sq_fallen_floor_f, sq_fallen_wall_r_f], [])
    for wire in [o_fallen_tripwire_1, o_fallen_tripwire_2, o_fallen_tripwire_3, o_fallen_tripwire_4, o_fallen_tripwire_5, o_fallen_tripwire_6, o_fallen_tripwire_7]:
        wire.set_device_position(1)

script sc_corr_spawn_b_rear():
    pt_corr_spawn_b_rear.reset()
    sleep_until(pt_corr_spawn_b_rear.is_triggered() or pt_fallen_vandal_spawn.is_triggered())
    place_squads([sq_fallen_dropdown_g, sq_fallen_wall_l_g, sq_fallen_h], [])

script sc_fallen_vandal_spawn():
    pt_fallen_vandal_spawn.reset()
    sleep_until(pt_fallen_vandal_spawn.is_triggered() or pt_garage_fallback.is_triggered())
    place_squads([sq_fallen_garage_vandals_2, sq_fallen_garage_vandals_3, sq_fallen_garage_melee, sq_fallen_garage_obj], [])

script sc_garage_fallback():
    pt_garage_fallback.reset()
    sleep_until(pt_garage_fallback.is_triggered())
    place_squads([sq_fallen_garage_exit], [])

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_fallen_first_vandal.area_entered()

# recorded opening orders: made as the phase starts, opened at the step below
def make_recorded_3():
    o_breach_control.create()
    o_breach_gating_lights.create()

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this step) is ours
def open_recorded_3():
    o_breach_control.set_device_position(1)
    o_breach_gating_lights.set_device_position(1)

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_fallen_first_vandal.was_reported_alive())
    sleep_until(sq_fallen_first_vandal.alive_count() == 0)
    sleep(3)
    bundle_3c2f5ed5.seq_d_o3_10.cue_start()

@startup()
script seq_cue_2():
    sleep_until(sq_fallen_bouncedown_c.was_reported_alive())
    bundle_3c2f5ed5.seq_m_cue1.cue_mask(15)

@startup()
script seq_cue_3():
    sleep_until(sq_fallen_first_vandal.was_reported_alive())
    sleep_until(sq_fallen_first_vandal.alive_count() == 0)
    sleep(0.7)
    bundle_3c2f5ed5.seq_m_cue1.cue_mask(31)

@startup()
script seq_cue_4():
    sleep_until(sq_fallen_garage_exit.was_reported_alive())
    bundle_3c2f5ed5.seq_m_cue1.cue_stop()
# end of recorded sequences
