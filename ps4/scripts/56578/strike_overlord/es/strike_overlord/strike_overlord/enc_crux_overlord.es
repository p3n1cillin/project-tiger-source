# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_overlord\strike_overlord\enc_crux_overlord.es
#
# The crux: the encounter of crux_boss, in the bundle whose group id is 0xfe74a4d7 (slice set
# 80, region crux; its name was not found, so the file name is ours). The two bosses come as
# players of the original describe them: Valus Mau'ual (sq_boss_melee) until his health is down
# to 0.4, then Valus Tlu'urn (sq_boss_mortar) in the same way, then both again. The recording of
# the original has the same order in the squads' reports, and moves the six device controls
# (o_device_control_1 to 6) together at each of these steps: no player uses them. Reinforcements
# come twice for each of the first two, at 0.8 and as he leaves: footage of the original has its
# message both times, in two attempts of one run. Which squads those are (the second enforcers
# squad as he leaves), the 0.8 and that a boss leaves at once are ours. Not written: the central
# pillar, the ammo squads and crates, the boss machines and safeguards, the slippery and
# ultra-health hop-ons, the scan ghost.

@activity_bundle(0xFE74A4D7)
bool bosses_done = false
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
strike_overlord_squadwait cw_4
strike_overlord_squadwait cw_5
strike_overlord_squadwait cw_6
strike_overlord_squadwait cw_7
strike_overlord_squadwait cw_8
strike_overlord_squadwait cw_9
strike_overlord_squadwait cw_10
strike_overlord_squadwait cw_11

# The wait on a squad (ours, see strike_overlord_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
object o_generator
def carry_mark(sq):
    if sq == sq_boss_melee:
        cw_0.mark()
    if sq == sq_psions01:
        cw_1.mark()
    if sq == sq_psions02:
        cw_2.mark()
    if sq == sq_phalanx01:
        cw_3.mark()
    if sq == sq_enforcers_lite01:
        cw_4.mark()
    if sq == sq_enforcers_lite02:
        cw_5.mark()
    if sq == sq_boss_mortar:
        cw_6.mark()
    if sq == sq_legionary01:
        cw_7.mark()
    if sq == sq_legionary02:
        cw_8.mark()
    if sq == sq_centurion01:
        cw_9.mark()
    if sq == sq_enforcers_heavy01:
        cw_10.mark()
    if sq == sq_enforcers_heavy02:
        cw_11.mark()
    pass

def squad_gone(sq):
    if sq == sq_boss_melee:
        return cw_0.gone(sq_boss_melee, "sq_boss_melee", true, "in the last fight of this world, before its end")
    if sq == sq_psions01:
        return cw_1.gone(sq_psions01, "sq_psions01", false, "")
    if sq == sq_psions02:
        return cw_2.gone(sq_psions02, "sq_psions02", false, "")
    if sq == sq_phalanx01:
        return cw_3.gone(sq_phalanx01, "sq_phalanx01", false, "")
    if sq == sq_enforcers_lite01:
        return cw_4.gone(sq_enforcers_lite01, "sq_enforcers_lite01", false, "")
    if sq == sq_enforcers_lite02:
        return cw_5.gone(sq_enforcers_lite02, "sq_enforcers_lite02", false, "")
    if sq == sq_boss_mortar:
        return cw_6.gone(sq_boss_mortar, "sq_boss_mortar", true, "in the last fight of this world, before its end")
    if sq == sq_legionary01:
        return cw_7.gone(sq_legionary01, "sq_legionary01", true, "in the last fight of this world, before its end")
    if sq == sq_legionary02:
        return cw_8.gone(sq_legionary02, "sq_legionary02", true, "in the last fight of this world, before its end")
    if sq == sq_centurion01:
        return cw_9.gone(sq_centurion01, "sq_centurion01", true, "in the last fight of this world, before its end")
    if sq == sq_enforcers_heavy01:
        return cw_10.gone(sq_enforcers_heavy01, "sq_enforcers_heavy01", true, "in the last fight of this world, before its end")
    if sq == sq_enforcers_heavy02:
        return cw_11.gone(sq_enforcers_heavy02, "sq_enforcers_heavy02", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_boss_melee, "sq_boss_melee", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_psions01, "sq_psions01", false, "") or held
        held = cw_2.observe(sq_psions02, "sq_psions02", false, "") or held
        held = cw_3.observe(sq_phalanx01, "sq_phalanx01", false, "") or held
        held = cw_4.observe(sq_enforcers_lite01, "sq_enforcers_lite01", false, "") or held
        held = cw_5.observe(sq_enforcers_lite02, "sq_enforcers_lite02", false, "") or held
        held = cw_6.observe(sq_boss_mortar, "sq_boss_mortar", true, "in the last fight of this world, before its end") or held
        held = cw_7.observe(sq_legionary01, "sq_legionary01", true, "in the last fight of this world, before its end") or held
        held = cw_8.observe(sq_legionary02, "sq_legionary02", true, "in the last fight of this world, before its end") or held
        held = cw_9.observe(sq_centurion01, "sq_centurion01", true, "in the last fight of this world, before its end") or held
        held = cw_10.observe(sq_enforcers_heavy01, "sq_enforcers_heavy01", true, "in the last fight of this world, before its end") or held
        held = cw_11.observe(sq_enforcers_heavy02, "sq_enforcers_heavy02", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_overlord: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending():
            if idle_after([sq_boss_melee, sq_psions01, sq_psions02, sq_phalanx01, sq_enforcers_lite01, sq_enforcers_lite02, sq_boss_mortar, sq_legionary01, sq_legionary02, sq_centurion01, sq_enforcers_heavy01, sq_enforcers_heavy02], []) > 0:
                cw_0.give_up("sq_boss_melee", sq_boss_melee, true)
                cw_1.give_up("sq_psions01", sq_psions01, true)
                cw_2.give_up("sq_psions02", sq_psions02, true)
                cw_3.give_up("sq_phalanx01", sq_phalanx01, true)
                cw_4.give_up("sq_enforcers_lite01", sq_enforcers_lite01, false)
                cw_5.give_up("sq_enforcers_lite02", sq_enforcers_lite02, false)
                cw_6.give_up("sq_boss_mortar", sq_boss_mortar, true)
                cw_7.give_up("sq_legionary01", sq_legionary01, true)
                cw_8.give_up("sq_legionary02", sq_legionary02, true)
                cw_9.give_up("sq_centurion01", sq_centurion01, false)
                cw_10.give_up("sq_enforcers_heavy01", sq_enforcers_heavy01, false)
                cw_11.give_up("sq_enforcers_heavy02", sq_enforcers_heavy02, false)
            elif (cw_0.met(sq_boss_melee) or cw_1.met(sq_psions01) or cw_2.met(sq_psions02) or cw_3.met(sq_phalanx01) or cw_4.met(sq_enforcers_lite01) or cw_5.met(sq_enforcers_lite02) or cw_6.met(sq_boss_mortar) or cw_7.met(sq_legionary01) or cw_8.met(sq_legionary02) or cw_9.met(sq_centurion01) or cw_10.met(sq_enforcers_heavy01) or cw_11.met(sq_enforcers_heavy02)) and fight_quiet([sq_boss_melee, sq_psions01, sq_psions02, sq_phalanx01, sq_enforcers_lite01, sq_enforcers_lite02, sq_boss_mortar, sq_legionary01, sq_legionary02, sq_centurion01, sq_enforcers_heavy01, sq_enforcers_heavy02]):
                cw_0.leave_out("sq_boss_melee", sq_boss_melee)
                cw_1.leave_out("sq_psions01", sq_psions01)
                cw_2.leave_out("sq_psions02", sq_psions02)
                cw_3.leave_out("sq_phalanx01", sq_phalanx01)
                cw_4.leave_out("sq_enforcers_lite01", sq_enforcers_lite01)
                cw_5.leave_out("sq_enforcers_lite02", sq_enforcers_lite02)
                cw_6.leave_out("sq_boss_mortar", sq_boss_mortar)
                cw_7.leave_out("sq_legionary01", sq_legionary01)
                cw_8.leave_out("sq_legionary02", sq_legionary02)
                cw_9.leave_out("sq_centurion01", sq_centurion01)
                cw_10.leave_out("sq_enforcers_heavy01", sq_enforcers_heavy01)
                cw_11.leave_out("sq_enforcers_heavy02", sq_enforcers_heavy02)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_boss_melee:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_psions01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_psions02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_phalanx01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_mortar:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_legionary01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_legionary02:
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
    if sq == sq_boss_melee:
        return cw_0.still_for()
    if sq == sq_psions01:
        return cw_1.still_for()
    if sq == sq_psions02:
        return cw_2.still_for()
    if sq == sq_phalanx01:
        return cw_3.still_for()
    if sq == sq_enforcers_lite01:
        return cw_4.still_for()
    if sq == sq_enforcers_lite02:
        return cw_5.still_for()
    if sq == sq_boss_mortar:
        return cw_6.still_for()
    if sq == sq_legionary01:
        return cw_7.still_for()
    if sq == sq_legionary02:
        return cw_8.still_for()
    if sq == sq_centurion01:
        return cw_9.still_for()
    if sq == sq_enforcers_heavy01:
        return cw_10.still_for()
    if sq == sq_enforcers_heavy02:
        return cw_11.still_for()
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

script sc_bosses():
    move_controls()
    place_group([sq_boss_melee])
    sleep_until(sq_boss_melee__boss_melee.get_health_fraction() <= 0.8 or group_dead([sq_boss_melee]))
    place_group([sq_psions01, sq_psions02, sq_phalanx01, sq_enforcers_lite01])
    sleep_until(sq_boss_melee__boss_melee.get_health_fraction() <= 0.4 or group_dead([sq_boss_melee]))
    sq_boss_melee.remove()
    place_group([sq_enforcers_lite02])
    sleep_until(group_dead([sq_psions01, sq_psions02, sq_phalanx01, sq_enforcers_lite01, sq_enforcers_lite02]))
    move_controls()
    place_group([sq_boss_mortar])
    sleep_until(sq_boss_mortar__boss_mortar.get_health_fraction() <= 0.8 or group_dead([sq_boss_mortar]))
    place_group([sq_legionary01, sq_legionary02, sq_centurion01, sq_enforcers_heavy01])
    sleep_until(sq_boss_mortar__boss_mortar.get_health_fraction() <= 0.4 or group_dead([sq_boss_mortar]))
    sq_boss_mortar.remove()
    place_group([sq_enforcers_heavy02])
    sleep_until(group_dead([sq_legionary01, sq_legionary02, sq_centurion01, sq_enforcers_heavy01, sq_enforcers_heavy02]))
    move_controls()
    place_group([sq_boss_melee, sq_boss_mortar])
    place_group([sq_mixed01, sq_mixed02, sq_mixed03, sq_enforcers_anchor01, sq_enforcers_anchor02])
    sleep_until(group_dead([sq_boss_melee, sq_boss_mortar]))
    bosses_done = true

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
