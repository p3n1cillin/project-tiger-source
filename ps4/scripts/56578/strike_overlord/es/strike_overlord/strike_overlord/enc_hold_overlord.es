# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_overlord\strike_overlord\enc_hold_overlord.es
#
# The hold: the encounter of hold_goto, hold_door and hold_tank, in the bundle whose group id is
# 0xeff1b0c8 (slice set 96, region hold; its name was not found, so the file name is ours and
# the bundle is written as its hash). The engine bay squads, the hall squads and the firing
# line, then the tank with its guards, its three rounds of adds and the two named squads. The
# six vent devices are closed as the party sets out, opened as the hall objective is shown and
# closed again when the tank is down (one run of the live capture). The goto-deck squads, which
# the rows have as Taken only, stand on the way to the deck once the tank is down (footage of
# the original shows Taken there; that these are the ones is ours). The Taken variants of the
# other squads (names ending in _taken) and the Taken turrets are not placed. Authored from the
# row names (the bundle's objectives are objective_overlord_hold, _door_to_tank and _goto_deck,
# in this order); the order of the squads is ours. Not written: the mines, the ammo crates, the
# fx objects and the volumes pt_deck and tv_deck (the walk to the deck is the deck phase's own).

@activity_bundle(0xEFF1B0C8)
bool bay_done = false
bool hall_done = false
bool tank_done = false
objective objective_overlord_door_to_tank
objective objective_overlord_goto_deck
squad engine_bay_squad1
squad engine_bay_squad2
squad engine_bay_squad3
squad hall_high_squad1
squad hall_low_squad1
squad hall_low_squad2
squad sq_tank
squad_member sq_tank__tank
squad sq_tank_adds1a
squad sq_tank_adds1b
squad sq_tank_adds1c
squad sq_tank_adds2a
squad sq_tank_adds2b
squad sq_tank_adds2c
squad sq_tank_adds3a
squad sq_tank_adds3b
squad sq_tank_adds3c
squad sq_firing_line1
squad sq_firing_line2
squad sq_firing_line3
squad sq_firing_line4
squad sq_tank_sentries
squad sq_tank_backguard
squad sq_tank_frontguard
squad sq_goto_deck01_taken
squad sq_goto_deck02_taken
squad sq_goto_deck03_taken
squad sq_goto_deck04_taken
squad sq_named_gladiator
squad sq_named_centurion
device d_vent01
device d_vent02
device d_vent03
device d_vent04
device d_vent05
device d_vent06
trigger_volume tv_anchor_back
player_trigger pt_anchor_back bind(tv_anchor_back)
strike_overlord_squadwait cw_0
strike_overlord_squadwait cw_1
strike_overlord_squadwait cw_2
strike_overlord_squadwait cw_3
strike_overlord_squadwait cw_4
strike_overlord_squadwait cw_5
strike_overlord_squadwait cw_6
strike_overlord_squadwait cw_7
strike_overlord_squadwait cw_8
strike_overlord_squadwait cw_9

# The wait on a squad (ours, see strike_overlord_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == engine_bay_squad1:
        cw_0.mark()
    if sq == engine_bay_squad2:
        cw_1.mark()
    if sq == engine_bay_squad3:
        cw_2.mark()
    if sq == hall_high_squad1:
        cw_3.mark()
    if sq == hall_low_squad1:
        cw_4.mark()
    if sq == hall_low_squad2:
        cw_5.mark()
    if sq == sq_firing_line1:
        cw_6.mark()
    if sq == sq_firing_line2:
        cw_7.mark()
    if sq == sq_firing_line3:
        cw_8.mark()
    if sq == sq_firing_line4:
        cw_9.mark()
    pass

def squad_gone(sq):
    if sq == engine_bay_squad1:
        return cw_0.gone(engine_bay_squad1, "engine_bay_squad1", false, "")
    if sq == engine_bay_squad2:
        return cw_1.gone(engine_bay_squad2, "engine_bay_squad2", false, "")
    if sq == engine_bay_squad3:
        return cw_2.gone(engine_bay_squad3, "engine_bay_squad3", false, "")
    if sq == hall_high_squad1:
        return cw_3.gone(hall_high_squad1, "hall_high_squad1", false, "")
    if sq == hall_low_squad1:
        return cw_4.gone(hall_low_squad1, "hall_low_squad1", false, "")
    if sq == hall_low_squad2:
        return cw_5.gone(hall_low_squad2, "hall_low_squad2", false, "")
    if sq == sq_firing_line1:
        return cw_6.gone(sq_firing_line1, "sq_firing_line1", false, "")
    if sq == sq_firing_line2:
        return cw_7.gone(sq_firing_line2, "sq_firing_line2", false, "")
    if sq == sq_firing_line3:
        return cw_8.gone(sq_firing_line3, "sq_firing_line3", false, "")
    if sq == sq_firing_line4:
        return cw_9.gone(sq_firing_line4, "sq_firing_line4", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(engine_bay_squad1, "engine_bay_squad1", false, "") or held
        held = cw_1.observe(engine_bay_squad2, "engine_bay_squad2", false, "") or held
        held = cw_2.observe(engine_bay_squad3, "engine_bay_squad3", false, "") or held
        held = cw_3.observe(hall_high_squad1, "hall_high_squad1", false, "") or held
        held = cw_4.observe(hall_low_squad1, "hall_low_squad1", false, "") or held
        held = cw_5.observe(hall_low_squad2, "hall_low_squad2", false, "") or held
        held = cw_6.observe(sq_firing_line1, "sq_firing_line1", false, "") or held
        held = cw_7.observe(sq_firing_line2, "sq_firing_line2", false, "") or held
        held = cw_8.observe(sq_firing_line3, "sq_firing_line3", false, "") or held
        held = cw_9.observe(sq_firing_line4, "sq_firing_line4", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_overlord: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending():
            if idle_after([engine_bay_squad1, engine_bay_squad2, engine_bay_squad3, hall_high_squad1, hall_low_squad1, hall_low_squad2, sq_firing_line1, sq_firing_line2, sq_firing_line3, sq_firing_line4], []) > 0:
                cw_0.give_up("engine_bay_squad1", engine_bay_squad1, true)
                cw_1.give_up("engine_bay_squad2", engine_bay_squad2, true)
                cw_2.give_up("engine_bay_squad3", engine_bay_squad3, true)
                cw_3.give_up("hall_high_squad1", hall_high_squad1, true)
                cw_4.give_up("hall_low_squad1", hall_low_squad1, true)
                cw_5.give_up("hall_low_squad2", hall_low_squad2, false)
                cw_6.give_up("sq_firing_line1", sq_firing_line1, true)
                cw_7.give_up("sq_firing_line2", sq_firing_line2, true)
                cw_8.give_up("sq_firing_line3", sq_firing_line3, true)
                cw_9.give_up("sq_firing_line4", sq_firing_line4, true)
            elif (cw_0.met(engine_bay_squad1) or cw_1.met(engine_bay_squad2) or cw_2.met(engine_bay_squad3) or cw_3.met(hall_high_squad1) or cw_4.met(hall_low_squad1) or cw_5.met(hall_low_squad2) or cw_6.met(sq_firing_line1) or cw_7.met(sq_firing_line2) or cw_8.met(sq_firing_line3) or cw_9.met(sq_firing_line4)) and fight_quiet([engine_bay_squad1, engine_bay_squad2, engine_bay_squad3, hall_high_squad1, hall_low_squad1, hall_low_squad2, sq_firing_line1, sq_firing_line2, sq_firing_line3, sq_firing_line4]):
                cw_0.leave_out("engine_bay_squad1", engine_bay_squad1)
                cw_1.leave_out("engine_bay_squad2", engine_bay_squad2)
                cw_2.leave_out("engine_bay_squad3", engine_bay_squad3)
                cw_3.leave_out("hall_high_squad1", hall_high_squad1)
                cw_4.leave_out("hall_low_squad1", hall_low_squad1)
                cw_5.leave_out("hall_low_squad2", hall_low_squad2)
                cw_6.leave_out("sq_firing_line1", sq_firing_line1)
                cw_7.leave_out("sq_firing_line2", sq_firing_line2)
                cw_8.leave_out("sq_firing_line3", sq_firing_line3)
                cw_9.leave_out("sq_firing_line4", sq_firing_line4)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == engine_bay_squad1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engine_bay_squad2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engine_bay_squad3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hall_high_squad1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hall_low_squad1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_firing_line1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_firing_line2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_firing_line3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_firing_line4:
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
    if sq == engine_bay_squad1:
        return cw_0.still_for()
    if sq == engine_bay_squad2:
        return cw_1.still_for()
    if sq == engine_bay_squad3:
        return cw_2.still_for()
    if sq == hall_high_squad1:
        return cw_3.still_for()
    if sq == hall_low_squad1:
        return cw_4.still_for()
    if sq == hall_low_squad2:
        return cw_5.still_for()
    if sq == sq_firing_line1:
        return cw_6.still_for()
    if sq == sq_firing_line2:
        return cw_7.still_for()
    if sq == sq_firing_line3:
        return cw_8.still_for()
    if sq == sq_firing_line4:
        return cw_9.still_for()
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

def begin_bay():
    sc_bay.wake()

script sc_bay():
    engine_bay_squad1.set_objective(objective_overlord_door_to_tank)
    engine_bay_squad1.set_task("0xFC32A23E")  # ours (the task has the squad's name)
    engine_bay_squad2.set_objective(objective_overlord_door_to_tank)
    engine_bay_squad2.set_task("0xFC32A23D")  # ours (the task has the squad's name)
    engine_bay_squad3.set_objective(objective_overlord_door_to_tank)
    engine_bay_squad3.set_task("0xFC32A23C")  # ours (the task has the squad's name)
    fight([engine_bay_squad1, engine_bay_squad2, engine_bay_squad3])
    bay_done = true

def bay_cleared():
    return bay_done

def begin_hall():
    sc_hall.wake()

script sc_hall():
    hall_high_squad1.set_objective(objective_overlord_door_to_tank)
    hall_high_squad1.set_task("0xE3762D0D")  # ours (the task has the squad's name)
    hall_low_squad1.set_objective(objective_overlord_door_to_tank)
    hall_low_squad1.set_task("0x9F997041")  # ours (the task has the squad's name)
    hall_low_squad2.set_objective(objective_overlord_door_to_tank)
    hall_low_squad2.set_task("0x9F997042")  # ours (the task has the squad's name)
    fight([hall_high_squad1, hall_low_squad1, hall_low_squad2])
    fight([sq_firing_line1, sq_firing_line2, sq_firing_line3, sq_firing_line4])
    hall_done = true

def hall_cleared():
    return hall_done

def begin_tank():
    sc_tank.wake()

# The tank with its first guards, as in the recording; the rear guard and the named squads when the party is at the back
# (pt_anchor_back). The adds come round by round for as long as it stands, 36 s apart, and its death alone ends the fight
# (Project Golden Age's version, from recordings of the original).
script sc_tank():
    place_group([sq_tank])
    place_group([sq_tank_sentries, sq_tank_frontguard])
    sc_back.wake()
    sc_support.wake()
    wait_fall(sq_tank__tank)
    sc_back.kill()
    sc_support.kill()
    tank_done = true

script sc_back():
    pt_anchor_back.reset()
    sleep_until(pt_anchor_back.is_triggered())
    place_group([sq_tank_backguard, sq_named_gladiator, sq_named_centurion])

script sc_support():
    sleep(12)
    while true:
        for sq in [sq_tank_adds1a, sq_tank_adds1b, sq_tank_adds1c]:
            sq.respawn()
        sleep(36)
        for sq in [sq_tank_adds2a, sq_tank_adds2b, sq_tank_adds2c]:
            sq.respawn()
        sleep(36)
        for sq in [sq_tank_adds3a, sq_tank_adds3b, sq_tank_adds3c]:
            sq.respawn()
        sleep(36)

def tank_dead():
    return tank_done

# The Taken on the way to the deck. Nothing waits on them: the party may run past.
def begin_goto_deck():
    sq_goto_deck01_taken.set_objective(objective_overlord_goto_deck)
    sq_goto_deck02_taken.set_objective(objective_overlord_goto_deck)
    sq_goto_deck03_taken.set_objective(objective_overlord_goto_deck)
    sq_goto_deck04_taken.set_objective(objective_overlord_goto_deck)
    place_group([sq_goto_deck01_taken, sq_goto_deck02_taken, sq_goto_deck03_taken, sq_goto_deck04_taken])

def close_vents():
    d_vent01.set_device_position(0)
    d_vent02.set_device_position(0)
    d_vent03.set_device_position(0)
    d_vent04.set_device_position(0)
    d_vent05.set_device_position(0)
    d_vent06.set_device_position(0)

def open_vents():
    d_vent01.set_device_position(1)
    d_vent02.set_device_position(1)
    d_vent03.set_device_position(1)
    d_vent04.set_device_position(1)
    d_vent05.set_device_position(1)
    d_vent06.set_device_position(1)
