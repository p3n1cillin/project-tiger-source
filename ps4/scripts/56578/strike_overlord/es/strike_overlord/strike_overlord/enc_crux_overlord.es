# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_overlord\strike_overlord\enc_crux_overlord.es
#
# The crux: the encounter of crux_boss, in the bundle whose group id is 0xfe74a4d7 (slice set
# 80, region crux; its name was not found, so the file name is ours). Valus Mau'ual
# (sq_boss_melee) fights until half his health, then Valus Tlu'urn (sq_boss_mortar) in the same
# way, then both again; the groups and their times are those of Project Golden Age's version,
# from recordings of the original. The recording of ours has the same order in the squads'
# reports, and moves the six device controls (o_device_control_1 to 6) together at each of these
# steps: no player uses them. That a boss leaves at once is ours. Not written: the central
# pillar, the ammo squads and crates, the boss machines and safeguards, the slippery and
# ultra-health hop-ons, the scan ghost.

@activity_bundle(0xFE74A4D7)
bool bosses_done = false
hop_on ho_ultra_health
object_filter of_ultra_health
object o_device_control_1
object o_device_control_2
object o_device_control_3
object o_device_control_4
object o_device_control_5
object o_device_control_6
squad sq_boss_mortar
squad_member sq_boss_mortar__boss_mortar
squad sq_boss_melee
squad_member sq_boss_melee__boss_melee
squad sq_psions01
squad sq_psions02
squad sq_phalanx01
squad sq_enforcers_lite01
squad sq_enforcers_lite02
squad sq_legionary01
squad sq_legionary02
squad sq_centurion01
squad sq_enforcers_heavy01
squad sq_enforcers_heavy02
squad sq_mixed01
squad sq_mixed02
squad sq_mixed03
squad sq_enforcers_anchor01
squad sq_enforcers_anchor02
strike_overlord_squadwait cw_0
strike_overlord_squadwait cw_1
strike_overlord_squadwait cw_2
strike_overlord_squadwait cw_3

# The wait on a squad (ours, see strike_overlord_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
object o_generator
def carry_mark(sq):
    if sq == sq_enforcers_lite01:
        cw_0.mark()
    if sq == sq_enforcers_lite02:
        cw_1.mark()
    if sq == sq_boss_melee:
        cw_2.mark()
    if sq == sq_boss_mortar:
        cw_3.mark()
    pass

def squad_gone(sq):
    if sq == sq_enforcers_lite01:
        return cw_0.gone(sq_enforcers_lite01, "sq_enforcers_lite01", false, "")
    if sq == sq_enforcers_lite02:
        return cw_1.gone(sq_enforcers_lite02, "sq_enforcers_lite02", false, "")
    if sq == sq_boss_melee:
        return cw_2.gone(sq_boss_melee, "sq_boss_melee", true, "in the last fight of this world, before its end")
    if sq == sq_boss_mortar:
        return cw_3.gone(sq_boss_mortar, "sq_boss_mortar", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_enforcers_lite01, "sq_enforcers_lite01", false, "") or held
        held = cw_1.observe(sq_enforcers_lite02, "sq_enforcers_lite02", false, "") or held
        held = cw_2.observe(sq_boss_melee, "sq_boss_melee", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(sq_boss_mortar, "sq_boss_mortar", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_overlord: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending():
            if idle_after([sq_enforcers_lite01, sq_enforcers_lite02, sq_boss_melee, sq_boss_mortar], []) > 0:
                cw_0.give_up("sq_enforcers_lite01", sq_enforcers_lite01, false)
                cw_1.give_up("sq_enforcers_lite02", sq_enforcers_lite02, false)
                cw_2.give_up("sq_boss_melee", sq_boss_melee, true)
                cw_3.give_up("sq_boss_mortar", sq_boss_mortar, true)
            elif (cw_0.met(sq_enforcers_lite01) or cw_1.met(sq_enforcers_lite02) or cw_2.met(sq_boss_melee) or cw_3.met(sq_boss_mortar)) and fight_quiet([sq_enforcers_lite01, sq_enforcers_lite02, sq_boss_melee, sq_boss_mortar]):
                cw_0.leave_out("sq_enforcers_lite01", sq_enforcers_lite01)
                cw_1.leave_out("sq_enforcers_lite02", sq_enforcers_lite02)
                cw_2.leave_out("sq_boss_melee", sq_boss_melee)
                cw_3.leave_out("sq_boss_mortar", sq_boss_mortar)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_boss_melee:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_mortar:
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
    if sq == sq_enforcers_lite01:
        return cw_0.still_for()
    if sq == sq_enforcers_lite02:
        return cw_1.still_for()
    if sq == sq_boss_melee:
        return cw_2.still_for()
    if sq == sq_boss_mortar:
        return cw_3.still_for()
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

def begin_bosses():
    sc_bosses.wake()

def make_controls():
    o_device_control_1.snap_device_position(1)
    o_device_control_1.create()
    o_device_control_2.snap_device_position(1)
    o_device_control_2.create()
    o_device_control_3.snap_device_position(1)
    o_device_control_3.create()
    o_device_control_4.snap_device_position(1)
    o_device_control_4.create()
    o_device_control_5.snap_device_position(1)
    o_device_control_5.create()
    o_device_control_6.snap_device_position(1)
    o_device_control_6.create()

def move_controls():
    o_device_control_1.set_device_position(1)
    o_device_control_2.set_device_position(1)
    o_device_control_3.set_device_position(1)
    o_device_control_4.set_device_position(1)
    o_device_control_5.set_device_position(1)
    o_device_control_6.set_device_position(1)

def worn_out(sq, member):
    return member.get_health_fraction() <= 0.5 or group_dead([sq])

script sc_bosses():
    move_controls()
    place_group([sq_boss_melee])
    sc_wave1.wake()
    sleep_until(worn_out(sq_boss_melee, sq_boss_melee__boss_melee))
    sq_boss_melee.remove()
    sleep(1)
    place_group([sq_enforcers_lite01, sq_enforcers_lite02])
    sleep(30)
    sleep_until_timeout(group_dead([sq_enforcers_lite01, sq_enforcers_lite02]), 8)
    move_controls()
    place_group([sq_boss_mortar])
    sc_wave3.wake()
    sleep_until(worn_out(sq_boss_mortar, sq_boss_mortar__boss_mortar))
    sq_boss_mortar.remove()
    sleep(1)
    place_group([sq_enforcers_heavy01, sq_enforcers_anchor02])
    sleep(53)
    move_controls()
    # Both come back worn: the bundle's effect takes the part of their health that is gone (Project Golden Age's notes on the original).
    of_ultra_health.add(sq_boss_melee)
    of_ultra_health.add(sq_boss_mortar)
    ho_ultra_health.set_filter(of_ultra_health)
    place_group([sq_boss_melee, sq_boss_mortar])
    sc_wave5.wake()
    sleep_until(group_dead([sq_boss_melee]) or group_dead([sq_boss_mortar]))
    sc_wave6.wake()
    sleep_until(group_dead([sq_boss_melee, sq_boss_mortar]))
    bosses_done = true

script sc_wave1():
    sleep(25)
    place_group([sq_psions01, sq_psions02, sq_phalanx01])

script sc_wave3():
    sleep(24)
    place_group([sq_legionary01, sq_legionary02, sq_centurion01])

script sc_wave5():
    sleep(12)
    place_group([sq_mixed01, sq_mixed02, sq_enforcers_anchor01])

script sc_wave6():
    sleep(2)
    place_group([sq_enforcers_heavy02, sq_mixed03])

def bosses_dead():
    return bosses_done

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_boss_mortar.area_passed()

# recorded opening orders: made as the phase starts, opened at the step below
def make_recorded_6():
    o_generator.create()

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this step) is ours
def open_recorded_6():
    o_generator.set_device_position(1)
