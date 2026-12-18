# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m07_lowergarden\act_mars_m07_lowergarden\enc_uppergarden_m07.es
#
# The upper garden: the bundle enc_uppergarden_m07 (slice set 200). Written: the squads one run of
# the live capture shows activate on the entry to 200, in that order (the overlook's hobgoblin;
# the gulch's cyclops, the landing's harpies and the gulch goblins; the overlook goblin and the
# pit's goblins; the boss with its cloud; the pit's last goblins; the stairs; the bottom), and the
# four triggers (pt_gulch, pt_pit, pt_stair, pt_bottom, each behind a volume; read from the names,
# ours). Written besides: the door to the lower garden (o_door_lowergarden), created shut as the
# upper garden begins and set to device position 1 1 s after the boss is dead (the 56578 reference
# script's value and timing). The order of the placements, their tasks, the clouds that lower the
# cyclops, the second goblin wave and the hydra (the cloud places, the pilot drops the squad, the
# cloud goes when the drop is done) and the fall-back of the overlook hobgoblins are the 56578
# reference script's, not the capture's. Not written: the announce sequence, the kill volumes and
# nav points.

@activity_bundle("enc_uppergarden_m07")
bool pit_door_done = false
object o_door_lowergarden
trigger_volume tv_gulch
player_trigger pt_gulch bind(tv_gulch)
trigger_volume tv_pit
player_trigger pt_pit bind(tv_pit)
trigger_volume tv_stair
player_trigger pt_stair bind(tv_stair)
trigger_volume tv_bottom
player_trigger pt_bottom bind(tv_bottom)
objective obj_uppergarden_m07
squad sq_overlook_hobgoblin
squad sq_overlook_goblin
squad sq_landing_harpy_a
squad sq_landing_harpy_b
squad sq_landing_harpy_c
squad sq_gulch_cyclops
squad sq_gulch_minotaur
squad sq_gulch_goblin_a_a
squad sq_gulch_goblin_a_b
squad sq_gulch_goblin_b_a
squad sq_pit_hobgoblin_a
squad sq_pit_hobgoblin_b
squad sq_boss
squad sq_pit_goblin_a
squad sq_pit_goblin_b
squad sq_pit_goblin_c
squad sq_stair_goblin
squad sq_stair_hobgoblin_a
squad sq_stair_hobgoblin_b
squad sq_bottom_minotaur
squad sq_bottom_harpy_a
squad sq_bottom_harpy_b
squad sq_cloud_boss
squad sq_cloud_gulch
squad sq_cloud_gulch_cyclops
squad_member sq_cloud_boss__pilot
squad_member sq_cloud_gulch__pilot
squad_member sq_cloud_gulch_cyclops__pilot
act_mars_m07_lowergarden_squadwait cw_0

# The wait on a squad (ours, see act_mars_m07_lowergarden_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_boss:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == sq_boss:
        return cw_0.gone(sq_boss, "sq_boss", true, "a boss")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_boss, "sq_boss", true, "a boss") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_mars_m07_lowergarden: no squad report from the game yet in this world: waits hold")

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

# the door to the lower garden stands shut from the start; every squad of the bundle is pointed at the bundle's objective
def begin_upper():
    o_door_lowergarden.create()
    for sq in [sq_overlook_hobgoblin, sq_overlook_goblin, sq_landing_harpy_a, sq_landing_harpy_b, sq_landing_harpy_c, sq_gulch_cyclops, sq_gulch_minotaur, sq_gulch_goblin_a_a, sq_gulch_goblin_a_b, sq_gulch_goblin_b_a, sq_pit_hobgoblin_a, sq_pit_hobgoblin_b, sq_boss, sq_pit_goblin_a, sq_pit_goblin_b, sq_pit_goblin_c, sq_stair_goblin, sq_stair_hobgoblin_a, sq_stair_hobgoblin_b, sq_bottom_minotaur, sq_bottom_harpy_a, sq_bottom_harpy_b, sq_cloud_boss, sq_cloud_gulch, sq_cloud_gulch_cyclops]:
        sq.set_objective(obj_uppergarden_m07)
    place_on_task(sq_overlook_hobgoblin, "0x63C285F2")
    place_on_task(sq_overlook_goblin, "0x2F9FD614")
    for sq in [sq_landing_harpy_a, sq_landing_harpy_b, sq_landing_harpy_c]:
        place_on_task(sq, "0x79D3D3CE")
    sc_overlook.wake()
    sc_gulch.wake()
    sc_pit.wake()
    sc_stair.wake()
    sc_bottom.wake()

# the overlook hobgoblins fall back once one of them is down (the 56578 reference script's order and timing)
script sc_overlook():
    sleep_until(sq_overlook_hobgoblin.alive_count() > 0)
    sleep_until(sq_overlook_hobgoblin.alive_count() <= 1)
    sleep(1)
    sq_overlook_hobgoblin.set_task("0x2F9FD614")

# the gulch: the cyclops warps in on its cloud (placed in the air, it would stand there: the cloud lowers it), then two waves of goblins on
# the second cloud, the second 4 s after the cyclops is down (the 56578 reference script's order and timing)
script sc_gulch():
    pt_gulch.reset()
    sleep_until(pt_gulch.is_triggered())
    sleep(1)
    cloud_drop(sq_cloud_gulch_cyclops, sq_cloud_gulch_cyclops__pilot, [sq_gulch_cyclops])
    sq_gulch_goblin_a_a.set_task("0x5BE4444B")
    sq_gulch_goblin_a_b.set_task("0x4FE0C811")
    sq_cloud_gulch.place()
    sq_cloud_gulch__pilot.drop_squad(sq_gulch_goblin_a_a)
    sq_cloud_gulch__pilot.drop_squad(sq_gulch_goblin_a_b)
    sleep_until(sq_gulch_cyclops.alive_count() == 0)
    sleep(4)
    sleep_until_timeout(not sq_cloud_gulch__pilot.is_dropping(), 60)  # open value: ours, a drop the client never finishes must not hold the door
    sq_gulch_goblin_b_a.set_task("0x5BE4444B")
    sq_cloud_gulch.place()
    sq_cloud_gulch__pilot.drop_squad(sq_gulch_goblin_b_a)
    sleep(2)
    sq_gulch_goblin_a_a.set_task("0x4FE0C811")
    sleep_until_timeout(not sq_cloud_gulch__pilot.is_dropping(), 60)  # open value: ours, a drop the client never finishes must not hold the door
    sq_cloud_gulch.remove()
    sleep(1)
    sq_gulch_goblin_b_a.set_task("0x4FE0C811")

# the pit: its goblins, then the hydra 2 s later on its cloud; the door to the lower garden opens 1 s after the hydra is dead, and the kill
# ends 3 s after that (the 56578 reference script's timing; the live capture: 2.9 s)
script sc_pit():
    pt_pit.reset()
    sleep_until(pt_pit.is_triggered())
    sleep(1)
    place_on_task(sq_pit_goblin_a, "boss")
    place_on_task(sq_pit_goblin_b, "boss")
    sleep(2)
    sq_boss.set_task("0xA86C1F90")
    cloud_drop(sq_cloud_boss, sq_cloud_boss__pilot, [sq_boss])
    sleep(3)
    place_on_task(sq_pit_goblin_c, "boss")
    sleep_until(squads_dead([sq_boss], []))
    sleep(1)
    o_door_lowergarden.set_device_position(1)
    sleep(3)
    pit_door_done = true

script sc_stair():
    pt_stair.reset()
    sleep_until(pt_stair.is_triggered())
    sleep(1)
    place_on_task(sq_stair_goblin, "0x42775CC8")
    place_on_task(sq_stair_hobgoblin_a, "0x3576FE3E")
    place_on_task(sq_stair_hobgoblin_b, "0x3576FE3E")

script sc_bottom():
    pt_bottom.reset()
    sleep_until(pt_bottom.is_triggered())
    sleep(1)
    place_on_task(sq_bottom_minotaur, "0x4566D60C")
    place_on_task(sq_bottom_harpy_a, "0x24A8D618")
    place_on_task(sq_bottom_harpy_b, "0x24A8D618")

def place_on_task(sq, task):
    sq.set_task(task)
    carry_mark(sq)
    sq.place()

# a Vex cloud warps its squads in and fades
def cloud_drop(cloud, pilot, squads):
    cloud.place()
    for sq in squads:
        pilot.drop_squad(sq)
    sleep_until_timeout(not pilot.is_dropping(), 60)  # open value: ours, a drop the client never finishes must not hold the door
    cloud.remove()

def upper_cleared():
    return pit_door_done
