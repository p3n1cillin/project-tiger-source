# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\hiveship_patrols_1\hiveship_patrols_1.es
#
# Patrol the Dreadnaught (activity 94), on the patrol's own host. A public area's instance has the posts of
# the patrol beacons (ambient_hiveship); what a player uses is this world's: one terminal at each post, in
# a bundle of its own (the files beside this one), so a beacon is dead outside of a patrol. One phase that
# does not end: a patrol lasts until the player leaves it. Row: the names. Capture (one recorded patrol of
# build 51539): the answer about 2 s after the use, one objective record for each mission, its counter.
# One mission at a time: no beacon can be used while one runs. The voices are the row's own
# (hiveship_controller.patrol_audio). Ours: which terminal has which mission, their order, and the numbers.
# Written: kill, collect, VIP and scan missions. Not written: the races (patrol_race_core,
# patrol_race_wall) and the champ terminal's mission.

@activity_bundle(0x78708b21)
@activity("hiveship_patrols_1")
@phase("patrol")

hiveship_patrols_1_patrol patrol
hiveship_patrols_1_controller hiveship_controller
hiveship_patrols_1_kill patrol_kill_any
hiveship_patrols_1_kill patrol_kill_any_1
hiveship_patrols_1_kill patrol_kill_any_2
hiveship_patrols_1_loot patrol_loot_cabal_all_armor_a
hiveship_patrols_1_loot patrol_loot_cabal_all_weapon
hiveship_patrols_1_loot patrol_loot_cabal_legionary_armor
hiveship_patrols_1_loot patrol_loot_cabal_multi_weapon
hiveship_patrols_1_loot patrol_loot_cabal_phalanx_armor
hiveship_patrols_1_loot patrol_loot_hive_all_armor_a
hiveship_patrols_1_loot patrol_loot_hive_all_armor_b
hiveship_patrols_1_loot patrol_loot_hive_acolyte_armor
hiveship_patrols_1_loot patrol_loot_hive_acolyte_weapon
hiveship_patrols_1_scan patrol_scan_breach
hiveship_patrols_1_scan patrol_scan_wall
hiveship_patrols_1_scan patrol_scan_core
hiveship_patrols_1_vip patrol_vip_block_knight
hiveship_patrols_1_vip patrol_vip_hold_psion
hiveship_patrols_1_vip patrol_vip_hold_centurion
encounter_handle bundle_5f241e51  # every slice set
encounter_handle bundle_1e3d5bdf  # every slice set
encounter_handle bundle_d4f4a38a  # every slice set
bool busy = false  # a mission is taken: no beacon can be used until it is over
int wanted = 0  # which one, by its place in the list above; 0 once it runs
int finished = 0  # how many were done

@startup()
script ss_hiveship_patrols_1():
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.active)

# A member drops the mission (the game's own Abandon): it is over for the fireteam.
@startup()
script sc_dropped():
    int drops = 0
    while true:
        sleep_until(missions_dropped() != drops)
        drops = missions_dropped()
        patrol_kill_any.drop()
        patrol_kill_any_1.drop()
        patrol_kill_any_2.drop()
        patrol_loot_cabal_all_armor_a.drop()
        patrol_loot_cabal_all_weapon.drop()
        patrol_loot_cabal_legionary_armor.drop()
        patrol_loot_cabal_multi_weapon.drop()
        patrol_loot_cabal_phalanx_armor.drop()
        patrol_loot_hive_all_armor_a.drop()
        patrol_loot_hive_all_armor_b.drop()
        patrol_loot_hive_acolyte_armor.drop()
        patrol_loot_hive_acolyte_weapon.drop()
        patrol_scan_breach.drop()
        patrol_scan_wall.drop()
        patrol_scan_core.drop()
        patrol_vip_block_knight.drop()
        patrol_vip_hold_psion.drop()
        patrol_vip_hold_centurion.drop()

@startup()
script sc_missions():
    int mission = 0
    int drops = 0
    while true:
        sleep_until(wanted != 0)
        hiveship_controller.patrol_audio.speak_to(user_class())
        sleep(2)  # capture: the host answered about 2 s after the use
        mission = wanted
        wanted = 0
        drops = missions_dropped()
        if mission == 1:
            patrol_kill_any.run()
        if mission == 2:
            patrol_kill_any_1.run()
        if mission == 3:
            patrol_kill_any_2.run()
        if mission == 4:
            patrol_loot_cabal_all_armor_a.run()
        if mission == 5:
            patrol_loot_cabal_all_weapon.run()
        if mission == 6:
            patrol_loot_cabal_legionary_armor.run()
        if mission == 7:
            patrol_loot_cabal_multi_weapon.run()
        if mission == 8:
            patrol_loot_cabal_phalanx_armor.run()
        if mission == 9:
            patrol_loot_hive_all_armor_a.run()
        if mission == 10:
            patrol_loot_hive_all_armor_b.run()
        if mission == 11:
            patrol_loot_hive_acolyte_armor.run()
        if mission == 12:
            patrol_loot_hive_acolyte_weapon.run()
        if mission == 13:
            patrol_scan_breach.run()
        if mission == 14:
            patrol_scan_wall.run()
        if mission == 15:
            patrol_scan_core.run()
        if mission == 16:
            patrol_vip_block_knight.run()
        if mission == 17:
            patrol_vip_hold_psion.run()
        if mission == 18:
            patrol_vip_hold_centurion.run()
        busy = false
        if missions_dropped() == drops:
            finished = finished + 1

# bundle_5f241e51: patrol_kill_any, then patrol_loot_cabal_all_armor_a, then patrol_scan_breach, then patrol_vip_block_knight, then patrol_kill_any_1, then patrol_loot_hive_all_armor_a, and again
@startup()
script sc_5f241e51_terminal():
    int turn = 0
    bundle_5f241e51.patrol_terminal.mission_is(2)
    while true:
        sleep_until(bundle_5f241e51.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_any
            if turn == 1:
                wanted = 4  # patrol_loot_cabal_all_armor_a
            if turn == 2:
                wanted = 13  # patrol_scan_breach
            if turn == 3:
                wanted = 16  # patrol_vip_block_knight
            if turn == 4:
                wanted = 2  # patrol_kill_any_1
            if turn == 5:
                wanted = 9  # patrol_loot_hive_all_armor_a
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_5f241e51.patrol_terminal.disarm()
        if turn == 0:
            bundle_5f241e51.patrol_terminal.mission_is(2)
        if turn == 1:
            bundle_5f241e51.patrol_terminal.mission_is(4)
        if turn == 2:
            bundle_5f241e51.patrol_terminal.mission_is(5)
        if turn == 3:
            bundle_5f241e51.patrol_terminal.mission_is(1)
        if turn == 4:
            bundle_5f241e51.patrol_terminal.mission_is(2)
        if turn == 5:
            bundle_5f241e51.patrol_terminal.mission_is(4)
        sleep_until(not busy)
        bundle_5f241e51.patrol_terminal.arm()

# bundle_5f241e51: patrol_scan_wall, then patrol_vip_hold_psion, then patrol_loot_cabal_legionary_armor, then patrol_kill_any, then patrol_loot_hive_acolyte_weapon, then patrol_kill_any_2, and again
@startup()
script sc_5f241e51_terminal_1():
    int turn = 0
    bundle_5f241e51.patrol_terminal_1.mission_is(5)
    while true:
        sleep_until(bundle_5f241e51.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 14  # patrol_scan_wall
            if turn == 1:
                wanted = 17  # patrol_vip_hold_psion
            if turn == 2:
                wanted = 6  # patrol_loot_cabal_legionary_armor
            if turn == 3:
                wanted = 1  # patrol_kill_any
            if turn == 4:
                wanted = 12  # patrol_loot_hive_acolyte_weapon
            if turn == 5:
                wanted = 3  # patrol_kill_any_2
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_5f241e51.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_5f241e51.patrol_terminal_1.mission_is(5)
        if turn == 1:
            bundle_5f241e51.patrol_terminal_1.mission_is(1)
        if turn == 2:
            bundle_5f241e51.patrol_terminal_1.mission_is(4)
        if turn == 3:
            bundle_5f241e51.patrol_terminal_1.mission_is(2)
        if turn == 4:
            bundle_5f241e51.patrol_terminal_1.mission_is(4)
        if turn == 5:
            bundle_5f241e51.patrol_terminal_1.mission_is(2)
        sleep_until(not busy)
        bundle_5f241e51.patrol_terminal_1.arm()

# bundle_5f241e51: patrol_loot_cabal_all_weapon, then patrol_vip_hold_centurion, then patrol_kill_any_1, then patrol_scan_core, then patrol_loot_hive_acolyte_armor, then patrol_kill_any, and again
@startup()
script sc_5f241e51_terminal_2():
    int turn = 0
    bundle_5f241e51.patrol_terminal_2.mission_is(4)
    while true:
        sleep_until(bundle_5f241e51.patrol_terminal_2.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 5  # patrol_loot_cabal_all_weapon
            if turn == 1:
                wanted = 18  # patrol_vip_hold_centurion
            if turn == 2:
                wanted = 2  # patrol_kill_any_1
            if turn == 3:
                wanted = 15  # patrol_scan_core
            if turn == 4:
                wanted = 11  # patrol_loot_hive_acolyte_armor
            if turn == 5:
                wanted = 1  # patrol_kill_any
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_5f241e51.patrol_terminal_2.disarm()
        if turn == 0:
            bundle_5f241e51.patrol_terminal_2.mission_is(4)
        if turn == 1:
            bundle_5f241e51.patrol_terminal_2.mission_is(1)
        if turn == 2:
            bundle_5f241e51.patrol_terminal_2.mission_is(2)
        if turn == 3:
            bundle_5f241e51.patrol_terminal_2.mission_is(5)
        if turn == 4:
            bundle_5f241e51.patrol_terminal_2.mission_is(4)
        if turn == 5:
            bundle_5f241e51.patrol_terminal_2.mission_is(2)
        sleep_until(not busy)
        bundle_5f241e51.patrol_terminal_2.arm()

# bundle_1e3d5bdf: patrol_vip_block_knight, then patrol_loot_cabal_multi_weapon, then patrol_kill_any_2, then patrol_scan_breach, then patrol_loot_hive_all_armor_b, then patrol_kill_any_1, and again
@startup()
script sc_1e3d5bdf_terminal():
    int turn = 0
    bundle_1e3d5bdf.patrol_terminal.mission_is(1)
    while true:
        sleep_until(bundle_1e3d5bdf.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 16  # patrol_vip_block_knight
            if turn == 1:
                wanted = 7  # patrol_loot_cabal_multi_weapon
            if turn == 2:
                wanted = 3  # patrol_kill_any_2
            if turn == 3:
                wanted = 13  # patrol_scan_breach
            if turn == 4:
                wanted = 10  # patrol_loot_hive_all_armor_b
            if turn == 5:
                wanted = 2  # patrol_kill_any_1
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_1e3d5bdf.patrol_terminal.disarm()
        if turn == 0:
            bundle_1e3d5bdf.patrol_terminal.mission_is(1)
        if turn == 1:
            bundle_1e3d5bdf.patrol_terminal.mission_is(4)
        if turn == 2:
            bundle_1e3d5bdf.patrol_terminal.mission_is(2)
        if turn == 3:
            bundle_1e3d5bdf.patrol_terminal.mission_is(5)
        if turn == 4:
            bundle_1e3d5bdf.patrol_terminal.mission_is(4)
        if turn == 5:
            bundle_1e3d5bdf.patrol_terminal.mission_is(2)
        sleep_until(not busy)
        bundle_1e3d5bdf.patrol_terminal.arm()

# bundle_1e3d5bdf: patrol_kill_any, then patrol_loot_hive_all_armor_a, then patrol_scan_wall, then patrol_vip_hold_psion, then patrol_loot_cabal_phalanx_armor, then patrol_kill_any_2, and again
@startup()
script sc_1e3d5bdf_terminal_1():
    int turn = 0
    bundle_1e3d5bdf.patrol_terminal_1.mission_is(2)
    while true:
        sleep_until(bundle_1e3d5bdf.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_any
            if turn == 1:
                wanted = 9  # patrol_loot_hive_all_armor_a
            if turn == 2:
                wanted = 14  # patrol_scan_wall
            if turn == 3:
                wanted = 17  # patrol_vip_hold_psion
            if turn == 4:
                wanted = 8  # patrol_loot_cabal_phalanx_armor
            if turn == 5:
                wanted = 3  # patrol_kill_any_2
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_1e3d5bdf.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_1e3d5bdf.patrol_terminal_1.mission_is(2)
        if turn == 1:
            bundle_1e3d5bdf.patrol_terminal_1.mission_is(4)
        if turn == 2:
            bundle_1e3d5bdf.patrol_terminal_1.mission_is(5)
        if turn == 3:
            bundle_1e3d5bdf.patrol_terminal_1.mission_is(1)
        if turn == 4:
            bundle_1e3d5bdf.patrol_terminal_1.mission_is(4)
        if turn == 5:
            bundle_1e3d5bdf.patrol_terminal_1.mission_is(2)
        sleep_until(not busy)
        bundle_1e3d5bdf.patrol_terminal_1.arm()

# bundle_1e3d5bdf: patrol_scan_core, then patrol_loot_cabal_legionary_armor, then patrol_kill_any_1, then patrol_vip_block_knight, then patrol_loot_hive_acolyte_weapon, then patrol_kill_any, and again
@startup()
script sc_1e3d5bdf_terminal_2():
    int turn = 0
    bundle_1e3d5bdf.patrol_terminal_2.mission_is(5)
    while true:
        sleep_until(bundle_1e3d5bdf.patrol_terminal_2.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 15  # patrol_scan_core
            if turn == 1:
                wanted = 6  # patrol_loot_cabal_legionary_armor
            if turn == 2:
                wanted = 2  # patrol_kill_any_1
            if turn == 3:
                wanted = 16  # patrol_vip_block_knight
            if turn == 4:
                wanted = 12  # patrol_loot_hive_acolyte_weapon
            if turn == 5:
                wanted = 1  # patrol_kill_any
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_1e3d5bdf.patrol_terminal_2.disarm()
        if turn == 0:
            bundle_1e3d5bdf.patrol_terminal_2.mission_is(5)
        if turn == 1:
            bundle_1e3d5bdf.patrol_terminal_2.mission_is(4)
        if turn == 2:
            bundle_1e3d5bdf.patrol_terminal_2.mission_is(2)
        if turn == 3:
            bundle_1e3d5bdf.patrol_terminal_2.mission_is(1)
        if turn == 4:
            bundle_1e3d5bdf.patrol_terminal_2.mission_is(4)
        if turn == 5:
            bundle_1e3d5bdf.patrol_terminal_2.mission_is(2)
        sleep_until(not busy)
        bundle_1e3d5bdf.patrol_terminal_2.arm()

# bundle_d4f4a38a: patrol_loot_hive_all_armor_b, then patrol_kill_any, then patrol_vip_hold_centurion, then patrol_scan_breach, then patrol_loot_cabal_multi_weapon, then patrol_kill_any_1, and again
@startup()
script sc_d4f4a38a_terminal():
    int turn = 0
    bundle_d4f4a38a.patrol_terminal.mission_is(4)
    while true:
        sleep_until(bundle_d4f4a38a.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 10  # patrol_loot_hive_all_armor_b
            if turn == 1:
                wanted = 1  # patrol_kill_any
            if turn == 2:
                wanted = 18  # patrol_vip_hold_centurion
            if turn == 3:
                wanted = 13  # patrol_scan_breach
            if turn == 4:
                wanted = 7  # patrol_loot_cabal_multi_weapon
            if turn == 5:
                wanted = 2  # patrol_kill_any_1
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_d4f4a38a.patrol_terminal.disarm()
        if turn == 0:
            bundle_d4f4a38a.patrol_terminal.mission_is(4)
        if turn == 1:
            bundle_d4f4a38a.patrol_terminal.mission_is(2)
        if turn == 2:
            bundle_d4f4a38a.patrol_terminal.mission_is(1)
        if turn == 3:
            bundle_d4f4a38a.patrol_terminal.mission_is(5)
        if turn == 4:
            bundle_d4f4a38a.patrol_terminal.mission_is(4)
        if turn == 5:
            bundle_d4f4a38a.patrol_terminal.mission_is(2)
        sleep_until(not busy)
        bundle_d4f4a38a.patrol_terminal.arm()

# bundle_d4f4a38a: patrol_kill_any_2, then patrol_scan_wall, then patrol_loot_cabal_all_armor_a, then patrol_kill_any_1, then patrol_vip_hold_psion, then patrol_loot_hive_acolyte_armor, and again
@startup()
script sc_d4f4a38a_terminal_1():
    int turn = 0
    bundle_d4f4a38a.patrol_terminal_1.mission_is(2)
    while true:
        sleep_until(bundle_d4f4a38a.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 3  # patrol_kill_any_2
            if turn == 1:
                wanted = 14  # patrol_scan_wall
            if turn == 2:
                wanted = 4  # patrol_loot_cabal_all_armor_a
            if turn == 3:
                wanted = 2  # patrol_kill_any_1
            if turn == 4:
                wanted = 17  # patrol_vip_hold_psion
            if turn == 5:
                wanted = 11  # patrol_loot_hive_acolyte_armor
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_d4f4a38a.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_d4f4a38a.patrol_terminal_1.mission_is(2)
        if turn == 1:
            bundle_d4f4a38a.patrol_terminal_1.mission_is(5)
        if turn == 2:
            bundle_d4f4a38a.patrol_terminal_1.mission_is(4)
        if turn == 3:
            bundle_d4f4a38a.patrol_terminal_1.mission_is(2)
        if turn == 4:
            bundle_d4f4a38a.patrol_terminal_1.mission_is(1)
        if turn == 5:
            bundle_d4f4a38a.patrol_terminal_1.mission_is(4)
        sleep_until(not busy)
        bundle_d4f4a38a.patrol_terminal_1.arm()

# bundle_d4f4a38a: patrol_vip_block_knight, then patrol_kill_any, then patrol_loot_hive_all_armor_a, then patrol_loot_cabal_phalanx_armor, then patrol_kill_any_2, then patrol_scan_core, and again
@startup()
script sc_d4f4a38a_terminal_2():
    int turn = 0
    bundle_d4f4a38a.patrol_terminal_2.mission_is(1)
    while true:
        sleep_until(bundle_d4f4a38a.patrol_terminal_2.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 16  # patrol_vip_block_knight
            if turn == 1:
                wanted = 1  # patrol_kill_any
            if turn == 2:
                wanted = 9  # patrol_loot_hive_all_armor_a
            if turn == 3:
                wanted = 8  # patrol_loot_cabal_phalanx_armor
            if turn == 4:
                wanted = 3  # patrol_kill_any_2
            if turn == 5:
                wanted = 15  # patrol_scan_core
            turn = turn + 1
            if turn == 6:
                turn = 0
        bundle_d4f4a38a.patrol_terminal_2.disarm()
        if turn == 0:
            bundle_d4f4a38a.patrol_terminal_2.mission_is(1)
        if turn == 1:
            bundle_d4f4a38a.patrol_terminal_2.mission_is(2)
        if turn == 2:
            bundle_d4f4a38a.patrol_terminal_2.mission_is(4)
        if turn == 3:
            bundle_d4f4a38a.patrol_terminal_2.mission_is(4)
        if turn == 4:
            bundle_d4f4a38a.patrol_terminal_2.mission_is(2)
        if turn == 5:
            bundle_d4f4a38a.patrol_terminal_2.mission_is(5)
        sleep_until(not busy)
        bundle_d4f4a38a.patrol_terminal_2.arm()
