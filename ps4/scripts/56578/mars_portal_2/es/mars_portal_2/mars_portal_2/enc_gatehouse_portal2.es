# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_2\mars_portal_2\enc_gatehouse_portal2.es
#
# The gatehouse cave: the encounter of phase00_mesa_garage, in the bundle
# enc_gatehouse_portal2 (slice set 72). Fifteen Cabal squads in six areas (the entry's
# left and centre, the platform's centre and left, the exit's centre and back; one
# squad carries three legionary members) and the door of the Mesa gatehouse.
# Authored from the row names; the order is ours. Not written: the two reinforcement
# volumes (tv_cave_center_reinf, tv_cave_exit_reinf: no trigger or monitor row), the
# AI objective and the squad groups (the rows list no children).

@activity_bundle("enc_gatehouse_portal2")
bool cave_done = false
objective obj_gatehouse_cabal
object o_mesa_gatehouse_door
squad sq_cave_entry_left_anchor
squad sq_cave_entry_left_support1
squad sq_cave_entry_center_anchor
squad sq_cave_entry_center_support1
squad sq_cave_entry_center_support2
squad sq_cave_platform_center_anchor
squad sq_cave_platform_center_support1
squad sq_cave_platform_center_support2
squad sq_cave_platform_left_anchor
squad sq_cave_platform_left_support1
squad sq_cave_exit_center_anchor
squad sq_cave_exit_support1
squad sq_cave_exit_support2
squad sq_cave_exit_back_anchor
squad sq_cave_exit_back_support1
mars_portal_2_squadwait cw_0
mars_portal_2_squadwait cw_1
mars_portal_2_squadwait cw_2
mars_portal_2_squadwait cw_3
mars_portal_2_squadwait cw_4
mars_portal_2_squadwait cw_5
mars_portal_2_squadwait cw_6
mars_portal_2_squadwait cw_7
mars_portal_2_squadwait cw_8
mars_portal_2_squadwait cw_9
mars_portal_2_squadwait cw_10
mars_portal_2_squadwait cw_11
mars_portal_2_squadwait cw_12
mars_portal_2_squadwait cw_13
mars_portal_2_squadwait cw_14

# The wait on a squad (ours, see mars_portal_2_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_cave_entry_left_anchor:
        cw_0.mark()
    if sq == sq_cave_entry_left_support1:
        cw_1.mark()
    if sq == sq_cave_entry_center_anchor:
        cw_2.mark()
    if sq == sq_cave_entry_center_support1:
        cw_3.mark()
    if sq == sq_cave_entry_center_support2:
        cw_4.mark()
    if sq == sq_cave_platform_center_anchor:
        cw_5.mark()
    if sq == sq_cave_platform_center_support1:
        cw_6.mark()
    if sq == sq_cave_platform_center_support2:
        cw_7.mark()
    if sq == sq_cave_platform_left_anchor:
        cw_8.mark()
    if sq == sq_cave_platform_left_support1:
        cw_9.mark()
    if sq == sq_cave_exit_center_anchor:
        cw_10.mark()
    if sq == sq_cave_exit_support1:
        cw_11.mark()
    if sq == sq_cave_exit_support2:
        cw_12.mark()
    if sq == sq_cave_exit_back_anchor:
        cw_13.mark()
    if sq == sq_cave_exit_back_support1:
        cw_14.mark()
    pass

def squad_gone(sq):
    if sq == sq_cave_entry_left_anchor:
        return cw_0.gone(sq_cave_entry_left_anchor, "sq_cave_entry_left_anchor", false, "")
    if sq == sq_cave_entry_left_support1:
        return cw_1.gone(sq_cave_entry_left_support1, "sq_cave_entry_left_support1", false, "")
    if sq == sq_cave_entry_center_anchor:
        return cw_2.gone(sq_cave_entry_center_anchor, "sq_cave_entry_center_anchor", false, "")
    if sq == sq_cave_entry_center_support1:
        return cw_3.gone(sq_cave_entry_center_support1, "sq_cave_entry_center_support1", false, "")
    if sq == sq_cave_entry_center_support2:
        return cw_4.gone(sq_cave_entry_center_support2, "sq_cave_entry_center_support2", false, "")
    if sq == sq_cave_platform_center_anchor:
        return cw_5.gone(sq_cave_platform_center_anchor, "sq_cave_platform_center_anchor", false, "")
    if sq == sq_cave_platform_center_support1:
        return cw_6.gone(sq_cave_platform_center_support1, "sq_cave_platform_center_support1", false, "")
    if sq == sq_cave_platform_center_support2:
        return cw_7.gone(sq_cave_platform_center_support2, "sq_cave_platform_center_support2", false, "")
    if sq == sq_cave_platform_left_anchor:
        return cw_8.gone(sq_cave_platform_left_anchor, "sq_cave_platform_left_anchor", false, "")
    if sq == sq_cave_platform_left_support1:
        return cw_9.gone(sq_cave_platform_left_support1, "sq_cave_platform_left_support1", false, "")
    if sq == sq_cave_exit_center_anchor:
        return cw_10.gone(sq_cave_exit_center_anchor, "sq_cave_exit_center_anchor", false, "")
    if sq == sq_cave_exit_support1:
        return cw_11.gone(sq_cave_exit_support1, "sq_cave_exit_support1", false, "")
    if sq == sq_cave_exit_support2:
        return cw_12.gone(sq_cave_exit_support2, "sq_cave_exit_support2", false, "")
    if sq == sq_cave_exit_back_anchor:
        return cw_13.gone(sq_cave_exit_back_anchor, "sq_cave_exit_back_anchor", false, "")
    if sq == sq_cave_exit_back_support1:
        return cw_14.gone(sq_cave_exit_back_support1, "sq_cave_exit_back_support1", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_cave_entry_left_anchor, "sq_cave_entry_left_anchor", false, "") or held
        held = cw_1.observe(sq_cave_entry_left_support1, "sq_cave_entry_left_support1", false, "") or held
        held = cw_2.observe(sq_cave_entry_center_anchor, "sq_cave_entry_center_anchor", false, "") or held
        held = cw_3.observe(sq_cave_entry_center_support1, "sq_cave_entry_center_support1", false, "") or held
        held = cw_4.observe(sq_cave_entry_center_support2, "sq_cave_entry_center_support2", false, "") or held
        held = cw_5.observe(sq_cave_platform_center_anchor, "sq_cave_platform_center_anchor", false, "") or held
        held = cw_6.observe(sq_cave_platform_center_support1, "sq_cave_platform_center_support1", false, "") or held
        held = cw_7.observe(sq_cave_platform_center_support2, "sq_cave_platform_center_support2", false, "") or held
        held = cw_8.observe(sq_cave_platform_left_anchor, "sq_cave_platform_left_anchor", false, "") or held
        held = cw_9.observe(sq_cave_platform_left_support1, "sq_cave_platform_left_support1", false, "") or held
        held = cw_10.observe(sq_cave_exit_center_anchor, "sq_cave_exit_center_anchor", false, "") or held
        held = cw_11.observe(sq_cave_exit_support1, "sq_cave_exit_support1", false, "") or held
        held = cw_12.observe(sq_cave_exit_support2, "sq_cave_exit_support2", false, "") or held
        held = cw_13.observe(sq_cave_exit_back_anchor, "sq_cave_exit_back_anchor", false, "") or held
        held = cw_14.observe(sq_cave_exit_back_support1, "sq_cave_exit_back_support1", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mars_portal_2: no squad report from the game yet in this world: waits hold")

# The orders, given as a squad is placed (ours: the task's area is this squad's spawn or room).
def order(sq):
    if sq == sq_cave_entry_left_anchor:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0x132BA28C")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_entry_left_support1:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0x132BA28C")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_entry_center_support1:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0x54E9596A")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_entry_center_support2:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0x54E95969")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_platform_center_anchor:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0x2C21DC7D")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_platform_center_support1:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0x7FACCBC4")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_platform_left_anchor:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0xD2AE14B7")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_exit_center_anchor:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0xDA660830")  # ours: the task's area is this squad's spawn or room
    if sq == sq_cave_exit_support2:
        sq.set_objective(obj_gatehouse_cabal)
        sq.set_task("0xF21F4CEC")  # ours: the task's area is this squad's spawn or room

def place_group(squads):
    for sq in squads:
        order(sq)
        carry_mark(sq)
        sq.place()

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

# Place a group and wait for it to be dead.
def fight(squads):
    place_group(squads)
    sleep_until(group_dead(squads))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def close_door():
    o_mesa_gatehouse_door.create()

def begin_cave():
    sc_cave.wake()

script sc_cave():
    place_group([sq_cave_entry_left_anchor, sq_cave_entry_left_support1])
    place_group([sq_cave_entry_center_support1])
    place_group([sq_cave_platform_center_anchor, sq_cave_platform_center_support1])
    place_group([sq_cave_platform_left_support1])
    place_group([sq_cave_exit_center_anchor, sq_cave_exit_support1])
    place_group([sq_cave_entry_center_anchor, sq_cave_entry_center_support2])
    sleep_until(group_dead([sq_cave_entry_left_anchor, sq_cave_entry_left_support1]))
    sleep_until_timeout(group_dead([sq_cave_entry_center_anchor, sq_cave_entry_center_support1, sq_cave_entry_center_support2]), 15)  # read from recordings of the original, one observation
    place_group([sq_cave_platform_center_support2])
    sleep_until_timeout(group_dead([sq_cave_entry_center_anchor, sq_cave_entry_center_support1, sq_cave_entry_center_support2, sq_cave_platform_center_anchor, sq_cave_platform_center_support1, sq_cave_platform_center_support2]), 5)  # read from recordings of the original, one observation
    place_group([sq_cave_platform_left_anchor])
    sleep_until(group_dead([sq_cave_entry_center_anchor, sq_cave_entry_center_support1, sq_cave_entry_center_support2, sq_cave_platform_center_anchor, sq_cave_platform_center_support1, sq_cave_platform_center_support2, sq_cave_platform_left_anchor, sq_cave_platform_left_support1]))
    place_group([sq_cave_exit_support2])
    sleep_until(group_dead([sq_cave_exit_center_anchor, sq_cave_exit_support1, sq_cave_exit_support2]))
    fight([sq_cave_exit_back_anchor, sq_cave_exit_back_support1])
    cave_done = true

def cave_cleared():
    return cave_done

def open_door():
    o_mesa_gatehouse_door.delete_object()
