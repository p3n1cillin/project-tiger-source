# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m4_dome_c\act_cosmo_m4_dome_c\enc_dome_a_m4.es
#
# The dome's upper level: the bundle enc_dome_a_m4 (slice set 64), served by one run of the live
# capture once slice 64 is entered. Written: the three Hive squads (sq_hive_upper01 to 03) and the
# Fallen front, back, sniper and anchor squads (sq_fallen_upper_front01, back01, sniper01,
# anchors01). Which objective they belong to is ours. Written besides: the gate (o_door01),
# created with device position 1 as the first phase starts (the 56578 reference script's value;
# the reference does it at startup). Not written: the two player monitors
# (pm_players_domea_upper01 and 02), the squad groups and what places any of them (trigger firing
# is never on the wire).

@activity_bundle("enc_dome_a_m4")
bool upper_done = false
object o_door01
player_monitor pm_players_domea_upper02
objective obj_dome_a_hive_m4
objective obj_dome_a_fallen_m4
squad sq_hive_upper01
squad sq_hive_upper02
squad sq_hive_upper03
squad sq_fallen_upper_front01
squad sq_fallen_upper_back01
squad sq_fallen_upper_sniper01
squad sq_fallen_upper_anchors01
act_cosmo_m4_dome_c_squadwait cw_0
act_cosmo_m4_dome_c_squadwait cw_1
act_cosmo_m4_dome_c_squadwait cw_2
act_cosmo_m4_dome_c_squadwait cw_3
act_cosmo_m4_dome_c_squadwait cw_4
act_cosmo_m4_dome_c_squadwait cw_5
act_cosmo_m4_dome_c_squadwait cw_6

# The wait on a squad (ours, see act_cosmo_m4_dome_c_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_hive_upper01:
        cw_0.mark()
    if sq == sq_hive_upper02:
        cw_1.mark()
    if sq == sq_hive_upper03:
        cw_2.mark()
    if sq == sq_fallen_upper_front01:
        cw_3.mark()
    if sq == sq_fallen_upper_back01:
        cw_4.mark()
    if sq == sq_fallen_upper_sniper01:
        cw_5.mark()
    if sq == sq_fallen_upper_anchors01:
        cw_6.mark()
    pass

def squad_gone(sq):
    if sq == sq_hive_upper01:
        return cw_0.gone(sq_hive_upper01, "sq_hive_upper01", true, "in the last fight of this world, before its end")
    if sq == sq_hive_upper02:
        return cw_1.gone(sq_hive_upper02, "sq_hive_upper02", true, "in the last fight of this world, before its end")
    if sq == sq_hive_upper03:
        return cw_2.gone(sq_hive_upper03, "sq_hive_upper03", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_upper_front01:
        return cw_3.gone(sq_fallen_upper_front01, "sq_fallen_upper_front01", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_upper_back01:
        return cw_4.gone(sq_fallen_upper_back01, "sq_fallen_upper_back01", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_upper_sniper01:
        return cw_5.gone(sq_fallen_upper_sniper01, "sq_fallen_upper_sniper01", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_upper_anchors01:
        return cw_6.gone(sq_fallen_upper_anchors01, "sq_fallen_upper_anchors01", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_hive_upper01, "sq_hive_upper01", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_hive_upper02, "sq_hive_upper02", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(sq_hive_upper03, "sq_hive_upper03", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(sq_fallen_upper_front01, "sq_fallen_upper_front01", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(sq_fallen_upper_back01, "sq_fallen_upper_back01", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(sq_fallen_upper_sniper01, "sq_fallen_upper_sniper01", true, "in the last fight of this world, before its end") or held
        held = cw_6.observe(sq_fallen_upper_anchors01, "sq_fallen_upper_anchors01", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_cosmo_m4_dome_c: no squad report from the game yet in this world: waits hold")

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

# The 56578 reference script points each side's squads at its own AI objective as the bundle starts and gives every squad a task
# before it is placed (a placed squad without one stands where it spawned). The squads come in once a player is in the upper floor's monitor.
# the gate opens as the mission starts, with nothing to wait for (the 56578 reference script's value, 1)
def open_gate():
    o_door01.create()
    o_door01.set_device_position(1)
    for sq in [sq_hive_upper01, sq_hive_upper02, sq_hive_upper03]:
        sq.set_objective(obj_dome_a_hive_m4)
    for sq in [sq_fallen_upper_front01, sq_fallen_upper_back01, sq_fallen_upper_sniper01, sq_fallen_upper_anchors01]:
        sq.set_objective(obj_dome_a_fallen_m4)

def place_on_task(sq, task):
    sq.set_task(task)
    carry_mark(sq)
    sq.place()

def begin_upper():
    sc_upper.wake()

script sc_upper():
    sleep_until(pm_players_domea_upper02.test_any_inside())
    place_on_task(sq_hive_upper01, "0x185D6C4D")
    place_on_task(sq_hive_upper02, "0x2B7C851F")
    place_on_task(sq_fallen_upper_front01, "0xA422EB12")
    place_on_task(sq_fallen_upper_back01, "0x2B7C851A")
    place_on_task(sq_fallen_upper_sniper01, "0x2B7C851E")
    place_on_task(sq_fallen_upper_anchors01, "0xE52F741B")
    sq_hive_upper03.set_task("0x2B7C8513")
    sleep(17)
    sq_fallen_upper_front01.set_task("0x2B7C851F")
    carry_mark(sq_hive_upper03)
    sq_hive_upper03.place()
    sq_hive_upper01.set_task("0xA422EB12")
    sq_hive_upper02.set_task("0xA422EB12")
    sq_hive_upper03.set_task("0xA422EB12")
    sleep(21)
    sq_fallen_upper_front01.set_task("0xE52F741B")
    sq_fallen_upper_back01.set_task("0xE52F741B")
    sq_fallen_upper_sniper01.set_task("0xE52F741B")
    sleep_until(squads_dead([sq_hive_upper01, sq_hive_upper02, sq_hive_upper03, sq_fallen_upper_front01, sq_fallen_upper_back01, sq_fallen_upper_sniper01, sq_fallen_upper_anchors01], []))
    upper_done = true

def upper_cleared():
    return upper_done
