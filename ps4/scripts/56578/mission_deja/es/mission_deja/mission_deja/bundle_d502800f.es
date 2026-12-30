# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_deja\mission_deja\bundle_d502800f.es
#
# Taniks' Ketch, the second room (slice set 56; no name found for it). Three blights with the
# room's squads; its way out opens once they are dead, and the squads of the hall behind hold the
# boss's door. No recording shows the squads: which stand together is inferred from the rows'
# names.

@activity_bundle(0xd502800f)
bool room_done = false
bool hall_done = false
device entrance_door_device
device exit_door_device
static_array<squad, 3> anchor_squads
static_array<squad, 3> primary_squads
static_array<squad, 4> secondary_squads
static_array<squad, 3> shadow_squads
static_array<squad, 3> hallway_squads
objective ai_objective
static_array<mission_deja_polyp, 3> polyps
mission_deja_squadwait cw_0
mission_deja_squadwait cw_1
mission_deja_squadwait cw_2
mission_deja_squadwait cw_3
mission_deja_squadwait cw_4
mission_deja_squadwait cw_5
mission_deja_squadwait cw_6
mission_deja_squadwait cw_7
mission_deja_squadwait cw_8
mission_deja_squadwait cw_9
mission_deja_squadwait cw_10
mission_deja_squadwait cw_11
mission_deja_squadwait cw_12
mission_deja_squadwait cw_13
mission_deja_squadwait cw_14
mission_deja_squadwait cw_15

def arm_squad(sq):
    sq.set_objective(ai_objective)

# The wait on a squad (ours, see mission_deja_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == primary_squads[0]:
        cw_0.mark()
    if sq == primary_squads[1]:
        cw_1.mark()
    if sq == primary_squads[2]:
        cw_2.mark()
    if sq == anchor_squads[0]:
        cw_3.mark()
    if sq == anchor_squads[1]:
        cw_4.mark()
    if sq == anchor_squads[2]:
        cw_5.mark()
    if sq == secondary_squads[0]:
        cw_6.mark()
    if sq == secondary_squads[1]:
        cw_7.mark()
    if sq == secondary_squads[2]:
        cw_8.mark()
    if sq == secondary_squads[3]:
        cw_9.mark()
    if sq == shadow_squads[0]:
        cw_10.mark()
    if sq == shadow_squads[1]:
        cw_11.mark()
    if sq == shadow_squads[2]:
        cw_12.mark()
    if sq == hallway_squads[0]:
        cw_13.mark()
    if sq == hallway_squads[1]:
        cw_14.mark()
    if sq == hallway_squads[2]:
        cw_15.mark()
    pass

def squad_gone(sq):
    if sq == primary_squads[0]:
        return cw_0.gone(primary_squads[0], "primary_squads[0]", false, "")
    if sq == primary_squads[1]:
        return cw_1.gone(primary_squads[1], "primary_squads[1]", false, "")
    if sq == primary_squads[2]:
        return cw_2.gone(primary_squads[2], "primary_squads[2]", false, "")
    if sq == anchor_squads[0]:
        return cw_3.gone(anchor_squads[0], "anchor_squads[0]", false, "")
    if sq == anchor_squads[1]:
        return cw_4.gone(anchor_squads[1], "anchor_squads[1]", false, "")
    if sq == anchor_squads[2]:
        return cw_5.gone(anchor_squads[2], "anchor_squads[2]", false, "")
    if sq == secondary_squads[0]:
        return cw_6.gone(secondary_squads[0], "secondary_squads[0]", false, "")
    if sq == secondary_squads[1]:
        return cw_7.gone(secondary_squads[1], "secondary_squads[1]", false, "")
    if sq == secondary_squads[2]:
        return cw_8.gone(secondary_squads[2], "secondary_squads[2]", false, "")
    if sq == secondary_squads[3]:
        return cw_9.gone(secondary_squads[3], "secondary_squads[3]", false, "")
    if sq == shadow_squads[0]:
        return cw_10.gone(shadow_squads[0], "shadow_squads[0]", false, "")
    if sq == shadow_squads[1]:
        return cw_11.gone(shadow_squads[1], "shadow_squads[1]", false, "")
    if sq == shadow_squads[2]:
        return cw_12.gone(shadow_squads[2], "shadow_squads[2]", false, "")
    if sq == hallway_squads[0]:
        return cw_13.gone(hallway_squads[0], "hallway_squads[0]", false, "")
    if sq == hallway_squads[1]:
        return cw_14.gone(hallway_squads[1], "hallway_squads[1]", false, "")
    if sq == hallway_squads[2]:
        return cw_15.gone(hallway_squads[2], "hallway_squads[2]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(primary_squads[0], "primary_squads[0]", false, "") or held
        held = cw_1.observe(primary_squads[1], "primary_squads[1]", false, "") or held
        held = cw_2.observe(primary_squads[2], "primary_squads[2]", false, "") or held
        held = cw_3.observe(anchor_squads[0], "anchor_squads[0]", false, "") or held
        held = cw_4.observe(anchor_squads[1], "anchor_squads[1]", false, "") or held
        held = cw_5.observe(anchor_squads[2], "anchor_squads[2]", false, "") or held
        held = cw_6.observe(secondary_squads[0], "secondary_squads[0]", false, "") or held
        held = cw_7.observe(secondary_squads[1], "secondary_squads[1]", false, "") or held
        held = cw_8.observe(secondary_squads[2], "secondary_squads[2]", false, "") or held
        held = cw_9.observe(secondary_squads[3], "secondary_squads[3]", false, "") or held
        held = cw_10.observe(shadow_squads[0], "shadow_squads[0]", false, "") or held
        held = cw_11.observe(shadow_squads[1], "shadow_squads[1]", false, "") or held
        held = cw_12.observe(shadow_squads[2], "shadow_squads[2]", false, "") or held
        held = cw_13.observe(hallway_squads[0], "hallway_squads[0]", false, "") or held
        held = cw_14.observe(hallway_squads[1], "hallway_squads[1]", false, "") or held
        held = cw_15.observe(hallway_squads[2], "hallway_squads[2]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_deja: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending():
            if idle_after([primary_squads[0], primary_squads[1], primary_squads[2], anchor_squads[0], anchor_squads[1], anchor_squads[2], secondary_squads[0], secondary_squads[1], secondary_squads[2], secondary_squads[3], shadow_squads[0], shadow_squads[1], shadow_squads[2], hallway_squads[0], hallway_squads[1], hallway_squads[2]], []) > 0:
                cw_0.give_up("primary_squads[0]", primary_squads[0], true)
                cw_1.give_up("primary_squads[1]", primary_squads[1], true)
                cw_2.give_up("primary_squads[2]", primary_squads[2], true)
                cw_3.give_up("anchor_squads[0]", anchor_squads[0], true)
                cw_4.give_up("anchor_squads[1]", anchor_squads[1], true)
                cw_5.give_up("anchor_squads[2]", anchor_squads[2], true)
                cw_6.give_up("secondary_squads[0]", secondary_squads[0], true)
                cw_7.give_up("secondary_squads[1]", secondary_squads[1], true)
                cw_8.give_up("secondary_squads[2]", secondary_squads[2], true)
                cw_9.give_up("secondary_squads[3]", secondary_squads[3], true)
                cw_10.give_up("shadow_squads[0]", shadow_squads[0], true)
                cw_11.give_up("shadow_squads[1]", shadow_squads[1], true)
                cw_12.give_up("shadow_squads[2]", shadow_squads[2], true)
                cw_13.give_up("hallway_squads[0]", hallway_squads[0], true)
                cw_14.give_up("hallway_squads[1]", hallway_squads[1], true)
                cw_15.give_up("hallway_squads[2]", hallway_squads[2], true)
            elif (cw_0.met(primary_squads[0]) or cw_1.met(primary_squads[1]) or cw_2.met(primary_squads[2]) or cw_3.met(anchor_squads[0]) or cw_4.met(anchor_squads[1]) or cw_5.met(anchor_squads[2]) or cw_6.met(secondary_squads[0]) or cw_7.met(secondary_squads[1]) or cw_8.met(secondary_squads[2]) or cw_9.met(secondary_squads[3]) or cw_10.met(shadow_squads[0]) or cw_11.met(shadow_squads[1]) or cw_12.met(shadow_squads[2]) or cw_13.met(hallway_squads[0]) or cw_14.met(hallway_squads[1]) or cw_15.met(hallway_squads[2])) and fight_quiet([primary_squads[0], primary_squads[1], primary_squads[2], anchor_squads[0], anchor_squads[1], anchor_squads[2], secondary_squads[0], secondary_squads[1], secondary_squads[2], secondary_squads[3], shadow_squads[0], shadow_squads[1], shadow_squads[2], hallway_squads[0], hallway_squads[1], hallway_squads[2]]):
                cw_0.leave_out("primary_squads[0]", primary_squads[0])
                cw_1.leave_out("primary_squads[1]", primary_squads[1])
                cw_2.leave_out("primary_squads[2]", primary_squads[2])
                cw_3.leave_out("anchor_squads[0]", anchor_squads[0])
                cw_4.leave_out("anchor_squads[1]", anchor_squads[1])
                cw_5.leave_out("anchor_squads[2]", anchor_squads[2])
                cw_6.leave_out("secondary_squads[0]", secondary_squads[0])
                cw_7.leave_out("secondary_squads[1]", secondary_squads[1])
                cw_8.leave_out("secondary_squads[2]", secondary_squads[2])
                cw_9.leave_out("secondary_squads[3]", secondary_squads[3])
                cw_10.leave_out("shadow_squads[0]", shadow_squads[0])
                cw_11.leave_out("shadow_squads[1]", shadow_squads[1])
                cw_12.leave_out("shadow_squads[2]", shadow_squads[2])
                cw_13.leave_out("hallway_squads[0]", hallway_squads[0])
                cw_14.leave_out("hallway_squads[1]", hallway_squads[1])
                cw_15.leave_out("hallway_squads[2]", hallway_squads[2])

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == primary_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == primary_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == primary_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == anchor_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == anchor_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == anchor_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == secondary_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == secondary_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == secondary_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == secondary_squads[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == shadow_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == shadow_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == shadow_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hallway_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hallway_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hallway_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    return false

def lone_up(squads, groups):
    for sq in squads:
        if lone(sq):
            return true
    for group in groups:
        for sq in group:
            if lone(sq):
                return true
    return false

# Ours: a fight that had a clock before, or the last fight of the world (never its boss), also goes on once nothing in it has changed for
# 180 s (no loss, no new body, no new squad; 240 s with one body left) while the party was in the area with nobody down
def squad_still(sq):
    if sq == primary_squads[0]:
        return cw_0.still_for()
    if sq == primary_squads[1]:
        return cw_1.still_for()
    if sq == primary_squads[2]:
        return cw_2.still_for()
    if sq == anchor_squads[0]:
        return cw_3.still_for()
    if sq == anchor_squads[1]:
        return cw_4.still_for()
    if sq == anchor_squads[2]:
        return cw_5.still_for()
    if sq == secondary_squads[0]:
        return cw_6.still_for()
    if sq == secondary_squads[1]:
        return cw_7.still_for()
    if sq == secondary_squads[2]:
        return cw_8.still_for()
    if sq == secondary_squads[3]:
        return cw_9.still_for()
    if sq == shadow_squads[0]:
        return cw_10.still_for()
    if sq == shadow_squads[1]:
        return cw_11.still_for()
    if sq == shadow_squads[2]:
        return cw_12.still_for()
    if sq == hallway_squads[0]:
        return cw_13.still_for()
    if sq == hallway_squads[1]:
        return cw_14.still_for()
    if sq == hallway_squads[2]:
        return cw_15.still_for()
    return -1

# the seconds without a change after which this fight counts as idle, once it has had them; 0 before
def idle_after(squads, groups):
    least = -1
    left = 0
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and (least < 0 or v < least):
            least = v
        if v >= 0 and v < 180:
            return 0
        if v >= 0 and sq.was_reported_alive():
            left = left + sq.alive_count()
    for group in groups:
        for sq in group:
            v = squad_still(sq)
            if v >= 0 and (least < 0 or v < least):
                least = v
            if v >= 0 and v < 180:
                return 0
            if v >= 0 and sq.was_reported_alive():
                left = left + sq.alive_count()
    if left != 1 and least >= 180:
        return 180
    if least >= 240:
        return 240
    return 0

# the same with the shorter time a squad the client never reported gets
def fight_quiet(squads):
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and v < 60:
            return false
    return true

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

def open_entrance():
    entrance_door_device.set_device_position(1)

def open_exit():
    exit_door_device.set_device_position(1)

def begin_room():
    sc_room.wake()

script sc_room():
    for p in polyps:
        p.raise()
    place_squads([anchor_squads[0], anchor_squads[1], anchor_squads[2], primary_squads[0], primary_squads[1], primary_squads[2]], [])
    sleep_until(squads_dead([primary_squads[0], primary_squads[1], primary_squads[2]], []))
    place_squads([secondary_squads[0], secondary_squads[1], secondary_squads[2], secondary_squads[3], shadow_squads[0], shadow_squads[1], shadow_squads[2]], [])
    sleep_until(squads_dead([anchor_squads[0], anchor_squads[1], anchor_squads[2], primary_squads[0], primary_squads[1], primary_squads[2], secondary_squads[0], secondary_squads[1], secondary_squads[2], secondary_squads[3], shadow_squads[0], shadow_squads[1], shadow_squads[2]], []))
    room_done = true

def room_cleared():
    return room_done

def begin_hall():
    sc_hall.wake()

script sc_hall():
    place_squads([hallway_squads[0], hallway_squads[1], hallway_squads[2]], [])
    sleep_until(squads_dead([hallway_squads[0], hallway_squads[1], hallway_squads[2]], []))
    hall_done = true

def hall_cleared():
    return hall_done
