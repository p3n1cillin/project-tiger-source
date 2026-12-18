# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m1_launchtubes\act_moon_m1_launchtubes\bundle_2495f541.es
#
# The accelerator: in the bundle 0x2495f541 (no name found for it), active in slice 8 in the
# capture; the squads' tasks, the two dropships and the order follow the 56578 reference script of
# it. begin_accel() is the bundle loading: every squad of the accelerator is set to its objective
# (the pike squads to the patrol objectives), the invisible devices are created, and the two
# waiting threads start. The false start (begin_false_start(), called at the first press of the
# button): six seconds on the room's audio plays, seven more and the Fallen inside the room come
# in (back and melee on their tasks), the west dropship flies in; once a player has left the drop
# volume (pt_drop_exit, reset first) the front Fallen come in and two seconds on the west ship
# drops the first squad (sq_drop_initial), leaving five seconds later. The true start follows the
# first drop's death: a second on the audio, five more and the east dropship flies in, eight
# seconds on it drops sq_drop_a and sq_drop_c (the wave is announced), five seconds on it leaves,
# fifteen on it comes back and, once a player has left the accelerator (pt_accel_exit), drops
# sq_drop_c again and sq_drop_d (the reference does both). Once sq_drop_d has fallen the drop
# squads are retasked, nine seconds on and after sq_drop_c is dead plus seven the lookouts (the
# north dome, the north ridge, the east left and right) and the pike squads are given their tasks
# and, ours, placed (the reference only sets their tasks). The dropships fly the 56578 reference's
# command-script pattern (the entry path snapped to, the dropship's enter and exit abilities, the
# doors channel). Not written: the music and the Ghost's lines (they are in another bundle), the
# pike squad's task changes while it fights (the reference does not reproduce them), the squad
# rows not named above.

@activity_bundle(0x2495f541)
squad sq_interior_back
squad sq_interior_melee
squad sq_interior_front
squad sq_drop_initial
squad sq_drop_a
squad sq_drop_c
squad sq_drop_d
squad sq_north_dome
squad sq_north_ridge
squad sq_east_left
squad sq_east_right
squad sq_pike
squad sq_pike_a
squad sq_pike_b
squad sq_dropship_west
squad sq_dropship_east
squad_member sq_dropship_west__pilot
squad_member sq_dropship_east__pilot
control_point_set cps_dropship_west_enter
control_point_set cps_dropship_west_exit
control_point_set cps_dropship_east_1_enter
control_point_set cps_dropship_east_1_exit
control_point_set cps_dropship_east_2_enter
control_point_set cps_dropship_east_2_exit
objective obj_accelerator_ch1
objective obj_patrol
objective obj_patrol_exit
sequence seq_accel_audio_room_rear
sequence seq_accel_audio_room_front
sequence seq_accel_audio_false_start
sequence seq_accel_audio_true_start
sequence seq_wave_announce_drop1
sequence seq_wave_announce_drop2
object o_device_invis_a
object o_device_invis_b
trigger_volume tv_drop_exit
player_trigger pt_drop_exit bind(tv_drop_exit)
trigger_volume tv_accel_exit
player_trigger pt_accel_exit bind(tv_accel_exit)
trigger_volume tv_accel_obj
player_trigger pt_accel_obj bind(tv_accel_obj)
trigger_volume tv_accel_enter
player_trigger pt_accel_enter bind(tv_accel_enter)
c_command_script __cs
act_moon_m1_launchtubes_squadwait cw_0
act_moon_m1_launchtubes_squadwait cw_1
act_moon_m1_launchtubes_squadwait cw_2
act_moon_m1_launchtubes_squadwait cw_3
act_moon_m1_launchtubes_squadwait cw_4
act_moon_m1_launchtubes_squadwait cw_5
act_moon_m1_launchtubes_squadwait cw_6

def arm_squad(sq):
    pass

# The wait on a squad (ours, see act_moon_m1_launchtubes_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_interior_back:
        cw_0.mark()
    if sq == sq_interior_melee:
        cw_1.mark()
    if sq == sq_interior_front:
        cw_2.mark()
    if sq == sq_drop_initial:
        cw_3.mark()
    if sq == sq_drop_a:
        cw_4.mark()
    if sq == sq_drop_c:
        cw_5.mark()
    if sq == sq_drop_d:
        cw_6.mark()
    pass

def squad_gone(sq):
    if sq == sq_interior_back:
        return cw_0.gone(sq_interior_back, "sq_interior_back", false, "")
    if sq == sq_interior_melee:
        return cw_1.gone(sq_interior_melee, "sq_interior_melee", false, "")
    if sq == sq_interior_front:
        return cw_2.gone(sq_interior_front, "sq_interior_front", false, "")
    if sq == sq_drop_initial:
        return cw_3.gone(sq_drop_initial, "sq_drop_initial", false, "")
    if sq == sq_drop_a:
        return cw_4.gone(sq_drop_a, "sq_drop_a", false, "")
    if sq == sq_drop_c:
        return cw_5.gone(sq_drop_c, "sq_drop_c", false, "")
    if sq == sq_drop_d:
        return cw_6.gone(sq_drop_d, "sq_drop_d", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_interior_back, "sq_interior_back", false, "") or held
        held = cw_1.observe(sq_interior_melee, "sq_interior_melee", false, "") or held
        held = cw_2.observe(sq_interior_front, "sq_interior_front", false, "") or held
        held = cw_3.observe(sq_drop_initial, "sq_drop_initial", false, "") or held
        held = cw_4.observe(sq_drop_a, "sq_drop_a", false, "") or held
        held = cw_5.observe(sq_drop_c, "sq_drop_c", false, "") or held
        held = cw_6.observe(sq_drop_d, "sq_drop_d", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m1_launchtubes: no squad report from the game yet in this world: waits hold")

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

def begin_accel():
    for sq in [sq_interior_back, sq_interior_melee, sq_interior_front, sq_drop_initial, sq_drop_a, sq_drop_c, sq_drop_d, sq_north_dome, sq_north_ridge, sq_east_left, sq_east_right]:
        sq.set_objective(obj_accelerator_ch1)
    sq_pike.set_objective(obj_patrol)
    sq_pike_a.set_objective(obj_patrol_exit)
    sq_pike_b.set_objective(obj_patrol_exit)
    o_device_invis_a.create()
    o_device_invis_b.create()
    sc_east_ship_first.wake()
    sc_after_wave.wake()

def objective_volume_reached():
    return pt_accel_obj.is_triggered()

def accelerator_entered():
    return pt_accel_enter.is_triggered()

def west_ship_in():
    return sq_dropship_west.alive_count() > 0

def drop_d_seen():
    return sq_drop_d.alive_count() > 0

def defend_cleared():
    return squads_dead([sq_interior_back, sq_interior_melee, sq_interior_front, sq_drop_initial, sq_drop_a, sq_drop_c, sq_drop_d], [])

def begin_false_start():
    sc_false_start.wake()

script sc_false_start():
    sleep(6)
    seq_accel_audio_room_rear.start()
    seq_accel_audio_room_front.start()
    seq_accel_audio_false_start.start()
    sleep(7)
    sq_interior_back.set_task("0x437C398D")
    carry_mark(sq_interior_back)
    sq_interior_back.place()
    sq_interior_melee.set_task("0x89055BCC")
    carry_mark(sq_interior_melee)
    sq_interior_melee.place()
    sc_west_ship.wake()

script sc_west_ship():
    ship_enter_west()
    sleep(4)
    pt_drop_exit.reset()
    sleep_until(pt_drop_exit.is_triggered())
    sq_interior_front.set_task("0x437C398D")
    carry_mark(sq_interior_front)
    sq_interior_front.place()
    sleep(2)
    sq_drop_initial.set_task("0x81B1F773")
    carry_mark(sq_drop_initial)
    sq_dropship_west__pilot.drop_squad(sq_drop_initial)
    sleep(5)
    ship_leave_west()

# The true start follows the last of the Fallen from the first drop.
script sc_east_ship_first():
    sleep_until(sq_drop_initial.alive_count() > 0)
    sleep_until(sq_drop_initial.alive_count() == 0)
    sleep(1)
    seq_accel_audio_true_start.start()
    sleep(5)
    ship_enter_east_1()
    sleep(8)
    sq_drop_a.set_task("0x6D32C3A5")
    sq_drop_c.set_task("0x6D32C3A5")
    carry_mark(sq_drop_a)
    carry_mark(sq_drop_c)
    sq_dropship_east__pilot.drop_squad(sq_drop_a)
    sq_dropship_east__pilot.drop_squad(sq_drop_c)
    seq_wave_announce_drop1.start()
    sleep(5)
    ship_leave_east_1()
    sleep(15)
    ship_enter_east_2()
    pt_accel_exit.reset()
    sleep_until(pt_accel_exit.is_triggered())
    sq_drop_d.set_task("0x6D32C3A5")
    carry_mark(sq_drop_d)
    sq_dropship_east__pilot.drop_squad(sq_drop_c)
    sq_dropship_east__pilot.drop_squad(sq_drop_d)
    seq_wave_announce_drop2.start()
    sleep(5)
    ship_leave_east_2()

# Once the dropped troops are dead the patrols (the pike squad and the lookouts) take the accelerator.
script sc_after_wave():
    sleep_until(sq_drop_d.alive_count() > 0)
    sleep_until(sq_drop_d.alive_count() == 0)
    sq_drop_a.set_task("0xA66A1E64")
    sq_drop_c.set_task("0xA66A1E64")
    sq_drop_d.set_task("0xA66A1E64")
    sleep(9)
    sleep_until(sq_drop_c.alive_count() == 0)
    sleep(2)
    sleep(5)
    place_on_task(sq_north_dome, "0xAA129FDF")
    place_on_task(sq_north_ridge, "0xF27BDC30")
    place_on_task(sq_east_left, "0x095E0E9E")
    place_on_task(sq_east_right, "0x095E0E9E")
    place_on_task(sq_pike, "0x407B9797")
    place_on_task(sq_pike_b, "0xCFC8F72A")
    place_on_task(sq_pike_a, "0xCFC8F72A")
    sleep(2)
    sq_pike_a.set_task("0x02BB4AA3")

# Ours: the reference only sets these squads' tasks; they are placed with them.
def place_on_task(sq, task):
    sq.set_task(task)
    carry_mark(sq)
    sq.place()

def ship_enter_west():
    __cs.clear()
    __cs.snap_to(cps_dropship_west_enter, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_dropship_west_enter, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_west__pilot.place()
    sq_dropship_west__pilot.execute(__cs)

def ship_leave_west():
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_dropship_west_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_west__pilot.execute(__cs)

def ship_enter_east_1():
    __cs.clear()
    __cs.snap_to(cps_dropship_east_1_enter, 0)
    __cs.ability("dropship", "enter_25")
    __cs.move_to(cps_dropship_east_1_enter, 1, false)
    __cs.move_to(cps_dropship_east_1_enter, 2, true)
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_east__pilot.place()
    sq_dropship_east__pilot.execute(__cs)

def ship_leave_east_1():
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_dropship_east_1_exit, 0, false)
    __cs.ability("dropship", "exit_90")
    sq_dropship_east__pilot.execute(__cs)

def ship_enter_east_2():
    __cs.clear()
    __cs.snap_to(cps_dropship_east_2_enter, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_east__pilot.place()
    sq_dropship_east__pilot.execute(__cs)

def ship_leave_east_2():
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_dropship_east_2_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_east__pilot.execute(__cs)
