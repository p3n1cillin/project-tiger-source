# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_touchdown\mission_touchdown\bundle_0c6ea3a4.es
#
# The assault: the encounter of phase_touchdown_secure_breech, in the bundle 0x0c6ea3a4 (no name
# found for it). Written: the ten Cabal squads (cabal_w1s1..5 and cabal_w2s1..5), served by the
# capture to the end of the mission. Not written: the Hive squads, the cutters and the goliath
# with their pilots, the kickoff and approach triggers. Authored from the row names.

@activity_bundle(0x0c6ea3a4)
bool assault_done = false
squad cabal_w1s1_squad
squad cabal_w1s2_squad
squad cabal_w1s3_squad
squad cabal_w1s4_squad
squad cabal_w1s5_squad
squad cabal_w2s1_squad
squad cabal_w2s2_squad
squad cabal_w2s3_squad
squad cabal_w2s4_squad
squad cabal_w2s5_squad
objective assault_objective
mission_touchdown_squadwait cw_0
mission_touchdown_squadwait cw_1
mission_touchdown_squadwait cw_2
mission_touchdown_squadwait cw_3
mission_touchdown_squadwait cw_4
mission_touchdown_squadwait cw_5
mission_touchdown_squadwait cw_6
mission_touchdown_squadwait cw_7
mission_touchdown_squadwait cw_8
mission_touchdown_squadwait cw_9

def arm_squad(sq):
    sq.set_objective(assault_objective)

# The wait on a squad (ours, see mission_touchdown_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == cabal_w1s1_squad:
        cw_0.mark()
    if sq == cabal_w1s2_squad:
        cw_1.mark()
    if sq == cabal_w1s3_squad:
        cw_2.mark()
    if sq == cabal_w1s4_squad:
        cw_3.mark()
    if sq == cabal_w1s5_squad:
        cw_4.mark()
    if sq == cabal_w2s1_squad:
        cw_5.mark()
    if sq == cabal_w2s2_squad:
        cw_6.mark()
    if sq == cabal_w2s3_squad:
        cw_7.mark()
    if sq == cabal_w2s4_squad:
        cw_8.mark()
    if sq == cabal_w2s5_squad:
        cw_9.mark()
    pass

def squad_gone(sq):
    if sq == cabal_w1s1_squad:
        return cw_0.gone(cabal_w1s1_squad, "cabal_w1s1_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w1s2_squad:
        return cw_1.gone(cabal_w1s2_squad, "cabal_w1s2_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w1s3_squad:
        return cw_2.gone(cabal_w1s3_squad, "cabal_w1s3_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w1s4_squad:
        return cw_3.gone(cabal_w1s4_squad, "cabal_w1s4_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w1s5_squad:
        return cw_4.gone(cabal_w1s5_squad, "cabal_w1s5_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w2s1_squad:
        return cw_5.gone(cabal_w2s1_squad, "cabal_w2s1_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w2s2_squad:
        return cw_6.gone(cabal_w2s2_squad, "cabal_w2s2_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w2s3_squad:
        return cw_7.gone(cabal_w2s3_squad, "cabal_w2s3_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w2s4_squad:
        return cw_8.gone(cabal_w2s4_squad, "cabal_w2s4_squad", true, "in the last fight of this world, before its end")
    if sq == cabal_w2s5_squad:
        return cw_9.gone(cabal_w2s5_squad, "cabal_w2s5_squad", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(cabal_w1s1_squad, "cabal_w1s1_squad", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(cabal_w1s2_squad, "cabal_w1s2_squad", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(cabal_w1s3_squad, "cabal_w1s3_squad", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(cabal_w1s4_squad, "cabal_w1s4_squad", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(cabal_w1s5_squad, "cabal_w1s5_squad", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(cabal_w2s1_squad, "cabal_w2s1_squad", true, "in the last fight of this world, before its end") or held
        held = cw_6.observe(cabal_w2s2_squad, "cabal_w2s2_squad", true, "in the last fight of this world, before its end") or held
        held = cw_7.observe(cabal_w2s3_squad, "cabal_w2s3_squad", true, "in the last fight of this world, before its end") or held
        held = cw_8.observe(cabal_w2s4_squad, "cabal_w2s4_squad", true, "in the last fight of this world, before its end") or held
        held = cw_9.observe(cabal_w2s5_squad, "cabal_w2s5_squad", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_touchdown: no squad report from the game yet in this world: waits hold")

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

def begin_assault():
    sc_assault.wake()

script sc_assault():
    fight([cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad, cabal_w1s4_squad, cabal_w1s5_squad, cabal_w2s1_squad, cabal_w2s2_squad, cabal_w2s3_squad, cabal_w2s4_squad, cabal_w2s5_squad], [])
    assault_done = true

def assault_cleared():
    return assault_done
