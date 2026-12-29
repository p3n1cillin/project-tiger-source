# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m6_rasputin\act_cosmo_m6_rasputin\enc_rasputin_m6_hall.es
#
# The hall: the bundle enc_rasputin_m6_hall (slice set 136, the hall of the core door). Written:
# the two hall troopers (sq_hall_trooper_a and sq_hall_trooper_b), the squads one run of the live
# capture serves. Not written: the other squads (the hall's knights and thralls, the control
# room's knight, thralls and troopers), the core door (o_door_core) and its monitor, the announce
# sequence, the hall triggers (pt_hall, pt_hall_mid, pt_control, pt_core, pt_control_entrance) and
# the encounter's objective: one run of the live capture does not show them, and what places them
# is not in the rows.

@activity_bundle("enc_rasputin_m6_hall")
trigger_volume tv_hall
player_trigger pt_hall bind(tv_hall)
trigger_volume tv_hall_mid
player_trigger pt_hall_mid bind(tv_hall_mid)
trigger_volume tv_control_entrance
player_trigger pt_control_entrance bind(tv_control_entrance)
trigger_volume tv_control
player_trigger pt_control bind(tv_control)
squad sq_hall_knight_a
squad sq_hall_knight_b
squad sq_hall_thrall_a
squad sq_hall_thrall_b
squad sq_hall_thrall_c
objective obj_rasputin_m6_hall
squad sq_hall_trooper_a
squad sq_hall_trooper_b
squad sq_control_knight
squad sq_control_thrall2
squad sq_control_thrall
object o_door_core

def arm_squad(sq):
    sq.set_objective(obj_rasputin_m6_hall)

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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_door_core.create()
    o_door_core.set_device_position(1)

# Who comes when: Project Golden Age's recording of the original. Ours: a room also fills when the next one's volume is crossed.
def place_hall():
    sc_hall.wake()
    sc_hall_mid.wake()
    sc_control.wake()

script sc_hall():
    sleep_until(sq_hall_knight_a.area_entered())
    pt_hall.reset()
    pt_hall_mid.reset()
    sleep_until(pt_hall.is_triggered() or pt_hall_mid.is_triggered())
    place_squads([sq_hall_thrall_a, sq_hall_thrall_b, sq_hall_thrall_c], [])
    arm_squad(sq_hall_knight_a)
    sq_hall_knight_a.set_task("0x294A8D3C")  # ours (name match)
    sq_hall_knight_a.place()
    arm_squad(sq_hall_knight_b)
    sq_hall_knight_b.set_task("0x294A8D3F")  # ours (name match)
    sq_hall_knight_b.place()

script sc_hall_mid():
    sleep_until(sq_hall_trooper_a.area_entered())
    pt_control_entrance.reset()
    sleep_until(pt_hall_mid.is_triggered() or pt_control_entrance.is_triggered())
    place_squads([sq_hall_trooper_a, sq_hall_trooper_b], [])

script sc_control():
    sleep_until(sq_control_knight.area_entered())
    pt_control.reset()
    sleep_until(pt_control_entrance.is_triggered() or pt_control.is_triggered())
    arm_squad(sq_control_knight)
    sq_control_knight.set_task("0x4B834A9C")  # ours (name match)
    sq_control_knight.place()
    arm_squad(sq_control_thrall2)
    sq_control_thrall2.set_task("0x9CDAAA1A")  # ours (name match)
    sq_control_thrall2.place()
    sleep(8.9)
    sq_control_thrall2.respawn()
    sleep(7.2)
    arm_squad(sq_control_thrall)
    sq_control_thrall.set_task("0x05F7A638")  # ours (name match)
    sq_control_thrall.place()
    sleep(9)
    sq_control_thrall.respawn()
    sleep(6.9)
    sq_control_thrall.respawn()
