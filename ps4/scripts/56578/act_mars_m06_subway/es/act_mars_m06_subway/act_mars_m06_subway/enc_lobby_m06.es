# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m06_subway\act_mars_m06_subway\enc_lobby_m06.es
#
# The lobby: the bundle enc_lobby_m06 (slice set 96). Written: the south and north squads one run
# of the live capture shows activate on the entry to 96, in that order, and the seven triggers
# (pt_s_cloud_spawn, pt_s_mid_spawn, pt_s_back_spawn, pt_n_plat_spawn, pt_n_plat_entered,
# pt_n_pit_approach, pt_n_pit_mid, each behind a volume; the cloud, back, platform and
# pit-approach triggers start groups, read from the names, ours; the rest are declared and not
# waited on). Not written: the squads that never changed in that run (sq_s_cloud3 and its
# support), the clouds' members, the squad groups, the firing areas and the lobby objectives'
# encounter rows.

@activity_bundle("enc_lobby_m06")
trigger_volume tv_s_cloud_spawn
player_trigger pt_s_cloud_spawn bind(tv_s_cloud_spawn)
trigger_volume tv_s_mid_spawn
player_trigger pt_s_mid_spawn bind(tv_s_mid_spawn)
trigger_volume tv_s_back_spawn
player_trigger pt_s_back_spawn bind(tv_s_back_spawn)
trigger_volume tv_n_plat_spawn
player_trigger pt_n_plat_spawn bind(tv_n_plat_spawn)
trigger_volume tv_n_plat_entered
player_trigger pt_n_plat_entered bind(tv_n_plat_entered)
trigger_volume tv_n_pit_approach
player_trigger pt_n_pit_approach bind(tv_n_pit_approach)
trigger_volume tv_n_pit_mid
player_trigger pt_n_pit_mid bind(tv_n_pit_mid)
objective obj_lobby_m06_s
objective obj_lobby_m06_n
squad sq_s_cloud1_support1
squad sq_s_cloud1_support2
squad sq_s_cloud2_support1
squad sq_s_cloud2_support2
squad sq_s_cloud3_support1
squad sq_s_back_support1
squad sq_s_back_support2
squad sq_s_back_support3
squad sq_n_plat_support1
squad sq_n_mezz_support1
squad sq_n_cloud1_support1
squad sq_n_cloud1_support2
squad sq_n_cloud1_support3
squad sq_n_cloud2_support1
squad sq_n_cloud2_support2
squad sq_n_cloud2_support3
squad sq_n_cloud2_support4
squad sq_n_pit_turret_support1
squad sq_s_cloud1
squad sq_s_cloud2
squad sq_n_pit_turret
squad sq_n_cloud1
squad sq_n_cloud2
squad_member sq_s_cloud1__vex_cloud
squad_member sq_s_cloud2__vex_cloud
squad_member sq_n_cloud1__vex_cloud
squad_member sq_n_cloud2__vex_cloud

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

# A cloud brings squads in: it is placed, 1 s later it lowers each squad in turn (the drop is the squad's placement), and it goes when the last drop is done. ours:
# a drop the client never finishes is given up after a minute (open value)
def cloud_in(cloud, pilot, squads):
    cloud.place()
    sleep(1)
    for sq in squads:
        pilot.drop_squad(sq)
        sleep_until_timeout(not pilot.is_dropping(), 60)  # open value: ours
    cloud.remove()

def begin_south():
    for sq in [sq_s_cloud1_support1, sq_s_cloud1_support2, sq_s_cloud2_support1, sq_s_cloud2_support2, sq_s_cloud3_support1, sq_s_back_support1, sq_s_back_support2, sq_s_back_support3]:
        sq.set_objective(obj_lobby_m06_s)
    sc_south_first.wake()
    sc_south_second.wake()
    sc_south_push.wake()
    sc_south_back.wake()

# the south's first cloud and the squad on the ground beside it (the 56578 reference script's tasks and waits)
script sc_south_first():
    pt_s_cloud_spawn.reset()
    sleep_until(pt_s_cloud_spawn.is_triggered())
    sleep(1)
    sq_s_cloud2_support2.set_task("0x7860D8AB")
    sq_s_cloud2_support2.place()
    sq_s_cloud1_support1.set_task("0x2257CE64")
    cloud_in(sq_s_cloud1, sq_s_cloud1__vex_cloud, [sq_s_cloud1_support1])

script sc_south_second():
    sleep_until(pt_s_cloud_spawn.is_triggered())
    sleep(3)
    sq_s_cloud2_support1.set_task("0xBCF82E06")
    cloud_in(sq_s_cloud2, sq_s_cloud2__vex_cloud, [sq_s_cloud2_support1])

# the south squads press forward as the first one thins out, then the second as it does, and fall back to the middle once the party passes it
script sc_south_push():
    sleep_until(sq_s_cloud1_support1.alive_count() > 0)
    sleep_until(sq_s_cloud1_support1.alive_count() <= 1)
    sq_s_cloud1_support1.set_task("0xE312E136")
    sleep(1)
    sq_s_cloud1_support1.set_task("0xFD1E9768")
    sq_s_cloud2_support1.set_task("0xFD1E9768")
    sleep_until(sq_s_cloud2_support2.alive_count() <= 1)
    sq_s_cloud2_support2.set_task("0x9D29E053")
    pt_s_mid_spawn.reset()
    sleep_until(pt_s_mid_spawn.is_triggered())
    sq_s_cloud2_support2.set_task("0xB357694F")

script sc_south_back():
    pt_s_back_spawn.reset()
    sleep_until(pt_s_back_spawn.is_triggered())
    sleep(1)
    sq_s_back_support1.set_task("0xD1A64DC8")
    sq_s_back_support1.place()
    sq_s_back_support2.set_task("0xD1A64DC8")
    sq_s_back_support2.place()
    pt_n_plat_spawn.reset()
    sleep_until(pt_n_plat_spawn.is_triggered())
    sq_s_back_support1.set_task("0x2B95E7DD")
    sq_s_back_support2.set_task("0x2B95E7DD")

def begin_north():
    for sq in [sq_n_plat_support1, sq_n_mezz_support1, sq_n_cloud1_support1, sq_n_cloud1_support2, sq_n_cloud1_support3, sq_n_cloud2_support1, sq_n_cloud2_support2, sq_n_cloud2_support3, sq_n_cloud2_support4, sq_n_pit_turret_support1]:
        sq.set_objective(obj_lobby_m06_n)
    sc_north_plat.wake()
    sc_north_clouds.wake()
    sc_north_second.wake()
    sc_north_push.wake()

# the north platform and the mezzanine 2 s after the platform trigger, with the pit turret; they go on to a second task once the south's back squads are dead
script sc_north_plat():
    sleep_until(pt_n_plat_spawn.is_triggered())
    sleep(2)
    sq_n_plat_support1.set_task("0xED68DC31")
    sq_n_plat_support1.place()
    sq_n_mezz_support1.set_task("0xED68DC31")
    sq_n_mezz_support1.place()
    sq_n_pit_turret.place()
    sleep_until(sq_s_back_support1.alive_count() + sq_s_back_support2.alive_count() == 0)
    sq_n_plat_support1.set_task("0x2305F0E6")
    sq_n_mezz_support1.set_task("0x2305F0E6")

script sc_north_clouds():
    pt_n_pit_approach.reset()
    sleep_until(pt_n_pit_approach.is_triggered())
    sleep(1)
    sq_n_cloud1_support1.set_task("0x473E6AE2")
    sq_n_cloud1_support2.set_task("0xFCE82AE8")
    sq_n_cloud1_support3.set_task("0x8680E5C4")
    cloud_in(sq_n_cloud1, sq_n_cloud1__vex_cloud, [sq_n_cloud1_support3, sq_n_cloud1_support2, sq_n_cloud1_support1])

script sc_north_second():
    sleep_until(pt_n_pit_approach.is_triggered())
    sleep(6)
    sq_n_cloud2_support3.set_task("0x63D77DA2")
    sq_n_cloud2_support4.set_task("0x63D77DA2")
    cloud_in(sq_n_cloud2, sq_n_cloud2__vex_cloud, [sq_n_cloud2_support3, sq_n_cloud2_support4])

script sc_north_push():
    sleep_until(sq_n_cloud2.alive_count() > 0)
    sleep_until(sq_n_cloud2.alive_count() == 0)
    sleep(2)
    sq_n_cloud1_support1.set_task("0x29B58723")
    sleep_until(sq_n_cloud1_support1.alive_count() <= 1 or sq_n_cloud1_support2.alive_count() <= 1)
    sq_n_cloud1_support1.set_task("0x04E91DB2")
    sq_n_cloud1_support2.set_task("0x04E91DB2")
    sq_n_cloud1_support3.set_task("0x04E91DB2")
    sleep(10)
    sq_n_cloud2_support3.set_task("0x6D75A9E7")
    sq_n_cloud2_support4.set_task("0x6D75A9E7")
