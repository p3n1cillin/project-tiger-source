# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m03_penthouse\act_mars_m03_penthouse\enc_penthouse_m03.es
#
# The penthouse: the encounter of phase_m03_penthouse and phase_m03_penthouse_darkness, in the
# bundle enc_penthouse_m03 (slice set 136). Room 0 to 3: the first room's support, the second
# room's anchor and six supports, two supports of the third, and the last room's three waves with
# a major centurion. Authored from the row names; the order, and which squads come at which
# volume, are ours (the rows say neither). Not written: the courtyard door (object), the squad
# groups (the rows list no children), the second room's exit volume (pt_room2_exit) and the
# encounter's AI objectives.

@activity_bundle("enc_penthouse_m03")
bool rooms_done = false
trigger_volume tv_room0_entry
player_trigger pt_room0_entry bind(tv_room0_entry)
trigger_volume tv_room1_entry
player_trigger pt_room1_entry bind(tv_room1_entry)
trigger_volume tv_room2and3
player_trigger pt_room2and3 bind(tv_room2and3)
trigger_volume tv_room3_whole
player_trigger pt_room3_whole bind(tv_room3_whole)
object o_courtyard_door_dummy
objective obj_penthouse_m03_room0and1
objective obj_penthouse_m03_room2
objective obj_penthouse_m03_room3
squad sq_room0_support1
squad sq_room1_anchor1
squad sq_room1_support1
squad sq_room1_support2
squad sq_room1_support3
squad sq_room1_support4
squad sq_room1_support5
squad sq_room1_support6
squad sq_room2_support1
squad sq_room2_support2
squad sq_room3_wave1_support1
squad sq_room3_wave1_support2
squad sq_room3_wave1_support3
squad sq_room3_wave2_support1
squad sq_room3_wave2_support2
squad sq_room3_wave2_support3
squad sq_room3_wave3_major1
squad sq_room3_wave3_support1
squad sq_room3_wave3_support2
squad sq_room3_wave3_support3
squad_member sq_room3_wave3_major1__major_centurion
act_mars_m03_penthouse_squadwait cw_0
act_mars_m03_penthouse_squadwait cw_1
act_mars_m03_penthouse_squadwait cw_2
act_mars_m03_penthouse_squadwait cw_3
act_mars_m03_penthouse_squadwait cw_4

# The wait on a squad (ours, see act_mars_m03_penthouse_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_room3_wave3_support1:
        cw_0.mark()
    if sq == sq_room3_wave3_support2:
        cw_1.mark()
    if sq == sq_room3_wave3_support3:
        cw_2.mark()
    if sq == sq_room2_support1:
        cw_3.mark()
    if sq == sq_room2_support2:
        cw_4.mark()
    pass

def squad_gone(sq):
    if sq == sq_room3_wave3_support1:
        return cw_0.gone(sq_room3_wave3_support1, "sq_room3_wave3_support1", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave3_support2:
        return cw_1.gone(sq_room3_wave3_support2, "sq_room3_wave3_support2", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave3_support3:
        return cw_2.gone(sq_room3_wave3_support3, "sq_room3_wave3_support3", true, "in the last fight of this world, before its end")
    if sq == sq_room2_support1:
        return cw_3.gone(sq_room2_support1, "sq_room2_support1", true, "in the last fight of this world, before its end")
    if sq == sq_room2_support2:
        return cw_4.gone(sq_room2_support2, "sq_room2_support2", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_room3_wave3_support1, "sq_room3_wave3_support1", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_room3_wave3_support2, "sq_room3_wave3_support2", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(sq_room3_wave3_support3, "sq_room3_wave3_support3", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(sq_room2_support1, "sq_room2_support1", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(sq_room2_support2, "sq_room2_support2", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_mars_m03_penthouse: no squad report from the game yet in this world: waits hold")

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

def lost(sq, size, n):
    return sq.alive_count() <= size - n

# Rooms 0 and 1 as the party reaches them, with the values, tasks and waits of the 56578-era reference script (build 41375: the 56578 folder holds only its
# header; the task hashes are rows of this build's objectives). The courtyard door stands shut.
def begin_rooms():
    for sq in [sq_room0_support1, sq_room1_anchor1, sq_room1_support1, sq_room1_support2, sq_room1_support3, sq_room1_support4, sq_room1_support5, sq_room1_support6]:
        sq.set_objective(obj_penthouse_m03_room0and1)
    o_courtyard_door_dummy.create()
    o_courtyard_door_dummy.set_device_position(0)
    sc_room_zero.wake()
    sc_room_one.wake()

script sc_room_zero():
    pt_room0_entry.reset()
    sleep_until(pt_room0_entry.is_triggered())
    sleep(1)
    sq_room0_support1.set_task("0x45AE8441")
    sq_room0_support1.place()

script sc_room_one():
    pt_room1_entry.reset()
    sleep_until(pt_room1_entry.is_triggered())
    sleep(0.6)
    sq_room1_anchor1.set_task("0x305097EC")
    sq_room1_anchor1.place()
    sq_room1_support1.set_task("0x83C22064")
    sq_room1_support1.place()
    sq_room1_support2.set_task("0xEE1FD406")
    sq_room1_support2.place()
    sc_room_one_front.wake()
    sleep_until(lost(sq_room1_support1, 2, 1))
    sq_room1_support1.set_task("0xC2985A44")
    sleep(0.5)
    sq_room1_support3.set_task("0x4C3EF83B")
    sq_room1_support3.place()
    sq_room1_support4.set_task("0xB1A1D25B")
    sq_room1_support4.place()
    sleep_until(lost(sq_room1_support4, 2, 1))
    sq_room1_support4.set_task("0x7B42698F")
    sleep_until(sq_room1_support4.alive_count() == 0)
    sq_room1_support3.set_task("0x7B42698C")
    sq_room1_support4.set_task("0x7B42698C")
    sleep(0.7)
    sq_room1_anchor1.set_task("0x3DC34355")

script sc_room_one_front():
    sleep_until(lost(sq_room1_support2, 2, 1))
    sq_room1_support1.set_task("0xC2985A47")
    sq_room1_support2.set_task("0xC2985A47")

# Rooms 2 and 3's first squads at their trigger
def begin_far_rooms():
    for sq in [sq_room2_support1, sq_room2_support2, sq_room3_wave1_support1, sq_room3_wave1_support2, sq_room3_wave1_support3, sq_room3_wave2_support1, sq_room3_wave2_support2, sq_room3_wave2_support3, sq_room3_wave3_major1, sq_room3_wave3_support1, sq_room3_wave3_support2, sq_room3_wave3_support3]:
        sq.set_objective(obj_penthouse_m03_room2)
    for sq in [sq_room3_wave1_support1, sq_room3_wave1_support2, sq_room3_wave1_support3, sq_room3_wave2_support1, sq_room3_wave2_support2, sq_room3_wave2_support3, sq_room3_wave3_major1, sq_room3_wave3_support1, sq_room3_wave3_support2, sq_room3_wave3_support3]:
        sq.set_objective(obj_penthouse_m03_room3)
    sc_rooms_two_three.wake()

script sc_rooms_two_three():
    pt_room2and3.reset()
    sleep_until(pt_room2and3.is_triggered())
    sleep(1)
    sq_room2_support1.set_task("0x9579890B")
    carry_mark(sq_room2_support1)
    sq_room2_support1.place()
    sq_room2_support2.set_task("0x20385E0B")
    carry_mark(sq_room2_support2)
    sq_room2_support2.place()
    sq_room3_wave1_support2.set_task("0x37CF0215")
    sq_room3_wave1_support2.place()

# The last room: three waves, each placed when the one before is dead, and the major with the third; the room is clear once the third wave and room 2 are dead
def begin_last_room():
    sc_last_room.wake()

script sc_last_room():
    sq_room2_support1.set_task("0x15E47969")
    sq_room3_wave1_support1.set_task("0xAF6E43E0")
    sq_room3_wave1_support1.place()
    sc_room_two_wiped.wake()
    sleep(1)
    sleep_until(sq_room3_wave1_support1.alive_count() + sq_room3_wave1_support2.alive_count() == 0)
    sleep(1.3)
    sq_room3_wave2_support1.set_task("0xF68C734C")
    sq_room3_wave2_support1.place()
    sq_room3_wave2_support2.set_task("0x3115532E")
    sq_room3_wave2_support2.place()
    sq_room3_wave2_support3.set_task("0x2F9462C3")
    sq_room3_wave2_support3.place()
    sc_second_wave.wake()
    sleep(0.9)
    sleep_until(sq_room3_wave2_support1.alive_count() + sq_room3_wave2_support2.alive_count() + sq_room3_wave2_support3.alive_count() == 0)
    sleep(0.8)
    o_courtyard_door_dummy.set_device_position(1)
    sq_room3_wave3_major1.set_task("0xA95E207B")
    sq_room3_wave3_major1__major_centurion.place()
    sq_room3_wave3_support1.set_task("0x45479DEC")
    carry_mark(sq_room3_wave3_support1)
    sq_room3_wave3_support1.place()
    sq_room3_wave3_support2.set_task("0x47E3547A")
    carry_mark(sq_room3_wave3_support2)
    sq_room3_wave3_support2.place()
    sq_room3_wave3_support3.set_task("0x47E3547A")
    carry_mark(sq_room3_wave3_support3)
    sq_room3_wave3_support3.place()
    sc_third_wave.wake()
    sleep(6.4)
    sleep_until(not sq_room3_wave3_major1__major_centurion.is_alive())
    sleep(0.7)
    sleep_until(squads_dead([sq_room3_wave3_support1, sq_room3_wave3_support2, sq_room3_wave3_support3, sq_room2_support1, sq_room2_support2], []))
    rooms_done = true

script sc_room_two_wiped():
    sleep_until(sq_room2_support1.alive_count() == 0)
    sq_room2_support1.set_task("0x4E337FDC")
    sq_room2_support2.set_task("0x4E337FDC")

script sc_second_wave():
    sleep_until(lost(sq_room3_wave2_support1, 2, 1))
    sq_room3_wave2_support1.set_task("0x5D9BEDA8")
    sleep_until(sq_room3_wave2_support1.alive_count() == 0)
    sq_room3_wave2_support1.set_task("0xCFDE351F")
    sq_room3_wave2_support2.set_task("0xCFDE351F")

script sc_third_wave():
    sleep_until(lost(sq_room3_wave3_support2, 2, 1))
    sq_room3_wave3_support1.set_task("0x94FE5D5B")

def rooms_cleared():
    return rooms_done
