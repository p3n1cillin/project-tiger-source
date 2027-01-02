# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\plaguelands_patrol\plaguelands_patrol.es
#
# Patrol the Plaguelands (activity 424), on the patrol's own host. A public area's instance has the posts of
# the patrol beacons (ambient_cosmo_plaguelands); what a player uses is this world's: one terminal at each
# post, in a bundle of its own for each public area (the files beside this one), so a beacon is dead outside
# of a patrol. One phase that does not end: a patrol lasts until the player leaves it. Row: the names. Capture
# (one recorded patrol of build 51539): the answer about 2 s after the use, one objective record for each
# mission, its counter. One mission at a time: no beacon can be used while one runs. The voices are the row's
# own (cosmo_plaguelands_patrol_controller.patrol_audio). Ours: which terminal has which mission (but for 0
# of them, see the README), their order, and the numbers. Written: kill, collect and VIP missions. Not
# written: the scan missions (no scan rows in this world but patrol_gjally_scan), the sightings, the
# infestations and the hidden one, which no beacon gives; see the README.

@activity_bundle(0x3e8f7a4c)
@activity("plaguelands_patrol")
@phase("patrol")

plaguelands_patrol_patrol patrol
plaguelands_patrol_controller cosmo_plaguelands_patrol_controller
plaguelands_patrol_kill patrol_kill_enemy
plaguelands_patrol_kill patrol_kill_enemy_1
plaguelands_patrol_loot patrol_loot_fallen_shank_servitor_stabilizer
plaguelands_patrol_loot patrol_loot_fallen_humanoid_bio_dampener
plaguelands_patrol_loot patrol_loot_fallen_humanoid_ether_synth
plaguelands_patrol_loot patrol_loot_fallen_siva_offering
plaguelands_patrol_vip patrol_vip_breach_vandal
plaguelands_patrol_vip patrol_vip_hangar_servitor
plaguelands_patrol_vip patrol_vip_bunker_wizard
plaguelands_patrol_vip patrol_vip_grotto_captain
encounter_handle bundle_df0c8f3c
encounter_handle bundle_f7805f65
encounter_handle bundle_3d61eef2
encounter_handle bundle_03a56951
encounter_handle bundle_a519cce9
encounter_handle bundle_fd7fd2e3  # private: enc_vip_breach_vandal
encounter_handle bundle_c792613d  # private: enc_vip_hangar_servitor
encounter_handle bundle_1373c03f  # private: enc_vip_bunker_wizard
encounter_handle bundle_ecbb4115  # private: enc_vip_grotto_captain
bool busy = false  # a mission is taken: no beacon can be used until it is over
int wanted = 0  # which one, by its place in the list above; 0 once it runs
int finished = 0  # how many were done

@startup()
script ss_plaguelands_patrol():
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.active)

# A member drops the mission (the game's own Abandon): it is over for the fireteam.
@startup()
script sc_dropped():
    int seen = 0
    while true:
        sleep_until(missions_dropped() != seen)
        seen = missions_dropped()
        patrol_kill_enemy.drop()
        patrol_kill_enemy_1.drop()
        patrol_loot_fallen_shank_servitor_stabilizer.drop()
        patrol_loot_fallen_humanoid_bio_dampener.drop()
        patrol_loot_fallen_humanoid_ether_synth.drop()
        patrol_loot_fallen_siva_offering.drop()
        patrol_vip_breach_vandal.drop()
        patrol_vip_hangar_servitor.drop()
        patrol_vip_bunker_wizard.drop()
        patrol_vip_grotto_captain.drop()

@startup()
script sc_missions():
    int mission = 0
    int drops = 0
    while true:
        sleep_until(wanted != 0)
        cosmo_plaguelands_patrol_controller.patrol_audio.speak_to(user_class())
        sleep(2)  # capture: the host answered about 2 s after the use
        mission = wanted
        wanted = 0
        drops = missions_dropped()
        if mission == 1:
            patrol_kill_enemy.run()
        if mission == 2:
            patrol_kill_enemy_1.run()
        if mission == 3:
            patrol_loot_fallen_shank_servitor_stabilizer.run()
        if mission == 4:
            patrol_loot_fallen_humanoid_bio_dampener.run()
        if mission == 5:
            patrol_loot_fallen_humanoid_ether_synth.run()
        if mission == 6:
            patrol_loot_fallen_siva_offering.run()
        if mission == 7:
            patrol_vip_breach_vandal.run(bundle_fd7fd2e3.enc_vip_breach_vandal)
        if mission == 8:
            patrol_vip_hangar_servitor.run(bundle_c792613d.enc_vip_hangar_servitor)
        if mission == 9:
            patrol_vip_bunker_wizard.run(bundle_1373c03f.enc_vip_bunker_wizard)
        if mission == 10:
            patrol_vip_grotto_captain.run(bundle_ecbb4115.enc_vip_grotto_captain)
        busy = false
        if missions_dropped() == drops:
            finished = finished + 1

# A public area: patrol_kill_enemy, then patrol_loot_fallen_shank_servitor_stabilizer, then patrol_vip_breach_vandal, and again
@startup()
script sc_df0c8f3c_patrol_terminal():
    int turn = 0
    bundle_df0c8f3c.patrol_terminal.mission_is(2)
    while true:
        sleep_until(bundle_df0c8f3c.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_enemy
            if turn == 1:
                wanted = 3  # patrol_loot_fallen_shank_servitor_stabilizer
            if turn == 2:
                wanted = 7  # patrol_vip_breach_vandal
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_df0c8f3c.patrol_terminal.disarm()
        if turn == 0:
            bundle_df0c8f3c.patrol_terminal.mission_is(2)
        if turn == 1:
            bundle_df0c8f3c.patrol_terminal.mission_is(4)
        if turn == 2:
            bundle_df0c8f3c.patrol_terminal.mission_is(1)
        sleep_until(not busy)
        bundle_df0c8f3c.patrol_terminal.arm()

# A public area: patrol_kill_enemy_1, then patrol_loot_fallen_humanoid_bio_dampener, then patrol_vip_hangar_servitor, and again
@startup()
script sc_df0c8f3c_patrol_terminal_1():
    int turn = 1
    bundle_df0c8f3c.patrol_terminal_1.mission_is(4)
    while true:
        sleep_until(bundle_df0c8f3c.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 2  # patrol_kill_enemy_1
            if turn == 1:
                wanted = 4  # patrol_loot_fallen_humanoid_bio_dampener
            if turn == 2:
                wanted = 8  # patrol_vip_hangar_servitor
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_df0c8f3c.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_df0c8f3c.patrol_terminal_1.mission_is(2)
        if turn == 1:
            bundle_df0c8f3c.patrol_terminal_1.mission_is(4)
        if turn == 2:
            bundle_df0c8f3c.patrol_terminal_1.mission_is(1)
        sleep_until(not busy)
        bundle_df0c8f3c.patrol_terminal_1.arm()

# A public area: patrol_kill_enemy, then patrol_loot_fallen_humanoid_ether_synth, then patrol_vip_bunker_wizard, and again
@startup()
script sc_df0c8f3c_patrol_terminal_2():
    int turn = 2
    bundle_df0c8f3c.patrol_terminal_2.mission_is(1)
    while true:
        sleep_until(bundle_df0c8f3c.patrol_terminal_2.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_enemy
            if turn == 1:
                wanted = 5  # patrol_loot_fallen_humanoid_ether_synth
            if turn == 2:
                wanted = 9  # patrol_vip_bunker_wizard
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_df0c8f3c.patrol_terminal_2.disarm()
        if turn == 0:
            bundle_df0c8f3c.patrol_terminal_2.mission_is(2)
        if turn == 1:
            bundle_df0c8f3c.patrol_terminal_2.mission_is(4)
        if turn == 2:
            bundle_df0c8f3c.patrol_terminal_2.mission_is(1)
        sleep_until(not busy)
        bundle_df0c8f3c.patrol_terminal_2.arm()

# A public area: patrol_kill_enemy_1, then patrol_loot_fallen_siva_offering, then patrol_vip_grotto_captain, and again
@startup()
script sc_f7805f65_patrol_terminal():
    int turn = 0
    bundle_f7805f65.patrol_terminal.mission_is(2)
    while true:
        sleep_until(bundle_f7805f65.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 2  # patrol_kill_enemy_1
            if turn == 1:
                wanted = 6  # patrol_loot_fallen_siva_offering
            if turn == 2:
                wanted = 10  # patrol_vip_grotto_captain
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_f7805f65.patrol_terminal.disarm()
        if turn == 0:
            bundle_f7805f65.patrol_terminal.mission_is(2)
        if turn == 1:
            bundle_f7805f65.patrol_terminal.mission_is(4)
        if turn == 2:
            bundle_f7805f65.patrol_terminal.mission_is(1)
        sleep_until(not busy)
        bundle_f7805f65.patrol_terminal.arm()

# A public area: patrol_kill_enemy, then patrol_loot_fallen_shank_servitor_stabilizer, then patrol_vip_hangar_servitor, and again
@startup()
script sc_f7805f65_patrol_terminal_1():
    int turn = 1
    bundle_f7805f65.patrol_terminal_1.mission_is(4)
    while true:
        sleep_until(bundle_f7805f65.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_enemy
            if turn == 1:
                wanted = 3  # patrol_loot_fallen_shank_servitor_stabilizer
            if turn == 2:
                wanted = 8  # patrol_vip_hangar_servitor
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_f7805f65.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_f7805f65.patrol_terminal_1.mission_is(2)
        if turn == 1:
            bundle_f7805f65.patrol_terminal_1.mission_is(4)
        if turn == 2:
            bundle_f7805f65.patrol_terminal_1.mission_is(1)
        sleep_until(not busy)
        bundle_f7805f65.patrol_terminal_1.arm()

# A public area: patrol_kill_enemy_1, then patrol_loot_fallen_humanoid_bio_dampener, then patrol_vip_grotto_captain, and again
@startup()
script sc_f7805f65_patrol_terminal_2():
    int turn = 2
    bundle_f7805f65.patrol_terminal_2.mission_is(1)
    while true:
        sleep_until(bundle_f7805f65.patrol_terminal_2.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 2  # patrol_kill_enemy_1
            if turn == 1:
                wanted = 4  # patrol_loot_fallen_humanoid_bio_dampener
            if turn == 2:
                wanted = 10  # patrol_vip_grotto_captain
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_f7805f65.patrol_terminal_2.disarm()
        if turn == 0:
            bundle_f7805f65.patrol_terminal_2.mission_is(2)
        if turn == 1:
            bundle_f7805f65.patrol_terminal_2.mission_is(4)
        if turn == 2:
            bundle_f7805f65.patrol_terminal_2.mission_is(1)
        sleep_until(not busy)
        bundle_f7805f65.patrol_terminal_2.arm()

# A public area: patrol_kill_enemy, then patrol_loot_fallen_humanoid_ether_synth, then patrol_vip_bunker_wizard, and again
@startup()
script sc_3d61eef2_patrol_terminal():
    int turn = 0
    bundle_3d61eef2.patrol_terminal.mission_is(2)
    while true:
        sleep_until(bundle_3d61eef2.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_enemy
            if turn == 1:
                wanted = 5  # patrol_loot_fallen_humanoid_ether_synth
            if turn == 2:
                wanted = 9  # patrol_vip_bunker_wizard
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_3d61eef2.patrol_terminal.disarm()
        if turn == 0:
            bundle_3d61eef2.patrol_terminal.mission_is(2)
        if turn == 1:
            bundle_3d61eef2.patrol_terminal.mission_is(4)
        if turn == 2:
            bundle_3d61eef2.patrol_terminal.mission_is(1)
        sleep_until(not busy)
        bundle_3d61eef2.patrol_terminal.arm()

# A public area: patrol_kill_enemy_1, then patrol_loot_fallen_siva_offering, then patrol_vip_breach_vandal, and again
@startup()
script sc_3d61eef2_patrol_terminal_1():
    int turn = 1
    bundle_3d61eef2.patrol_terminal_1.mission_is(4)
    while true:
        sleep_until(bundle_3d61eef2.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 2  # patrol_kill_enemy_1
            if turn == 1:
                wanted = 6  # patrol_loot_fallen_siva_offering
            if turn == 2:
                wanted = 7  # patrol_vip_breach_vandal
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_3d61eef2.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_3d61eef2.patrol_terminal_1.mission_is(2)
        if turn == 1:
            bundle_3d61eef2.patrol_terminal_1.mission_is(4)
        if turn == 2:
            bundle_3d61eef2.patrol_terminal_1.mission_is(1)
        sleep_until(not busy)
        bundle_3d61eef2.patrol_terminal_1.arm()

# A public area: patrol_kill_enemy, then patrol_loot_fallen_humanoid_bio_dampener, then patrol_vip_hangar_servitor, and again
@startup()
script sc_3d61eef2_patrol_terminal_2():
    int turn = 2
    bundle_3d61eef2.patrol_terminal_2.mission_is(1)
    while true:
        sleep_until(bundle_3d61eef2.patrol_terminal_2.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_enemy
            if turn == 1:
                wanted = 4  # patrol_loot_fallen_humanoid_bio_dampener
            if turn == 2:
                wanted = 8  # patrol_vip_hangar_servitor
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_3d61eef2.patrol_terminal_2.disarm()
        if turn == 0:
            bundle_3d61eef2.patrol_terminal_2.mission_is(2)
        if turn == 1:
            bundle_3d61eef2.patrol_terminal_2.mission_is(4)
        if turn == 2:
            bundle_3d61eef2.patrol_terminal_2.mission_is(1)
        sleep_until(not busy)
        bundle_3d61eef2.patrol_terminal_2.arm()

# A public area: patrol_kill_enemy_1, then patrol_loot_fallen_shank_servitor_stabilizer, then patrol_vip_grotto_captain, and again
@startup()
script sc_03a56951_patrol_terminal():
    int turn = 0
    bundle_03a56951.patrol_terminal.mission_is(2)
    while true:
        sleep_until(bundle_03a56951.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 2  # patrol_kill_enemy_1
            if turn == 1:
                wanted = 3  # patrol_loot_fallen_shank_servitor_stabilizer
            if turn == 2:
                wanted = 10  # patrol_vip_grotto_captain
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_03a56951.patrol_terminal.disarm()
        if turn == 0:
            bundle_03a56951.patrol_terminal.mission_is(2)
        if turn == 1:
            bundle_03a56951.patrol_terminal.mission_is(4)
        if turn == 2:
            bundle_03a56951.patrol_terminal.mission_is(1)
        sleep_until(not busy)
        bundle_03a56951.patrol_terminal.arm()

# A public area: patrol_kill_enemy, then patrol_loot_fallen_siva_offering, then patrol_vip_bunker_wizard, and again
@startup()
script sc_03a56951_patrol_terminal_1():
    int turn = 1
    bundle_03a56951.patrol_terminal_1.mission_is(4)
    while true:
        sleep_until(bundle_03a56951.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_enemy
            if turn == 1:
                wanted = 6  # patrol_loot_fallen_siva_offering
            if turn == 2:
                wanted = 9  # patrol_vip_bunker_wizard
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_03a56951.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_03a56951.patrol_terminal_1.mission_is(2)
        if turn == 1:
            bundle_03a56951.patrol_terminal_1.mission_is(4)
        if turn == 2:
            bundle_03a56951.patrol_terminal_1.mission_is(1)
        sleep_until(not busy)
        bundle_03a56951.patrol_terminal_1.arm()

# A public area: patrol_kill_enemy_1, then patrol_loot_fallen_humanoid_ether_synth, then patrol_vip_breach_vandal, and again
@startup()
script sc_03a56951_patrol_terminal_2():
    int turn = 2
    bundle_03a56951.patrol_terminal_2.mission_is(1)
    while true:
        sleep_until(bundle_03a56951.patrol_terminal_2.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 2  # patrol_kill_enemy_1
            if turn == 1:
                wanted = 5  # patrol_loot_fallen_humanoid_ether_synth
            if turn == 2:
                wanted = 7  # patrol_vip_breach_vandal
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_03a56951.patrol_terminal_2.disarm()
        if turn == 0:
            bundle_03a56951.patrol_terminal_2.mission_is(2)
        if turn == 1:
            bundle_03a56951.patrol_terminal_2.mission_is(4)
        if turn == 2:
            bundle_03a56951.patrol_terminal_2.mission_is(1)
        sleep_until(not busy)
        bundle_03a56951.patrol_terminal_2.arm()

# A public area with 2 beacons: patrol_kill_enemy, then patrol_loot_fallen_humanoid_bio_dampener, then patrol_vip_bunker_wizard, and again
@startup()
script sc_a519cce9_patrol_terminal():
    int turn = 0
    bundle_a519cce9.patrol_terminal.mission_is(2)
    while true:
        sleep_until(bundle_a519cce9.patrol_terminal.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 1  # patrol_kill_enemy
            if turn == 1:
                wanted = 4  # patrol_loot_fallen_humanoid_bio_dampener
            if turn == 2:
                wanted = 9  # patrol_vip_bunker_wizard
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_a519cce9.patrol_terminal.disarm()
        if turn == 0:
            bundle_a519cce9.patrol_terminal.mission_is(2)
        if turn == 1:
            bundle_a519cce9.patrol_terminal.mission_is(4)
        if turn == 2:
            bundle_a519cce9.patrol_terminal.mission_is(1)
        sleep_until(not busy)
        bundle_a519cce9.patrol_terminal.arm()

# A public area with 2 beacons: patrol_kill_enemy_1, then patrol_loot_fallen_humanoid_ether_synth, then patrol_vip_grotto_captain, and again
@startup()
script sc_a519cce9_patrol_terminal_1():
    int turn = 1
    bundle_a519cce9.patrol_terminal_1.mission_is(4)
    while true:
        sleep_until(bundle_a519cce9.patrol_terminal_1.used() or busy)
        if not busy:
            busy = true
            if turn == 0:
                wanted = 2  # patrol_kill_enemy_1
            if turn == 1:
                wanted = 5  # patrol_loot_fallen_humanoid_ether_synth
            if turn == 2:
                wanted = 10  # patrol_vip_grotto_captain
            turn = turn + 1
            if turn == 3:
                turn = 0
        bundle_a519cce9.patrol_terminal_1.disarm()
        if turn == 0:
            bundle_a519cce9.patrol_terminal_1.mission_is(2)
        if turn == 1:
            bundle_a519cce9.patrol_terminal_1.mission_is(4)
        if turn == 2:
            bundle_a519cce9.patrol_terminal_1.mission_is(1)
        sleep_until(not busy)
        bundle_a519cce9.patrol_terminal_1.arm()
