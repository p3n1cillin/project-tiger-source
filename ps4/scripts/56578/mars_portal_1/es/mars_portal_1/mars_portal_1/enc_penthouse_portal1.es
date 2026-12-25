# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_1\mars_portal_1\enc_penthouse_portal1.es
#
# The penthouse: the encounter of phase04 and phase05, in the bundle
# enc_penthouse_portal1. A door console the party uses (pf_io_door3;
# o_dummy_door3, which the script creates with it and deletes on use, is read as its door from
# the name, ours), the foyer's psions and Cabal and the third gate with its mini-boss (a psion
# major and a helper squad). Authored from the row names; the order is
# ours. Not written: the AI objectives, the squad groups (the rows list no
# children) and the kill volume.

@activity_bundle("enc_penthouse_portal1")
mars_portal_1_interact pf_io_door3
bool penthouse_done = false
object o_dummy_door3
squad sq_foyer_psion01
squad sq_foyer_psion02
squad sq_foyer_cabal03
squad sq_foyer_cabal04
squad sq_foyer_cabal05
squad sq_gate03_cabal01
squad sq_gate03_cabal02
squad sq_gate03_psion03
squad sq_gate03_psion04
squad sq_gate03_miniboss
squad sq_gate03_miniboss_helpers
mars_portal_1_squadwait cw_0
mars_portal_1_squadwait cw_1
mars_portal_1_squadwait cw_2
mars_portal_1_squadwait cw_3
mars_portal_1_squadwait cw_4
mars_portal_1_squadwait cw_5
mars_portal_1_squadwait cw_6
mars_portal_1_squadwait cw_7
mars_portal_1_squadwait cw_8
mars_portal_1_squadwait cw_9
mars_portal_1_squadwait cw_10

# The wait on a squad (ours, see mars_portal_1_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_foyer_psion01:
        cw_0.mark()
    if sq == sq_foyer_psion02:
        cw_1.mark()
    if sq == sq_foyer_cabal03:
        cw_2.mark()
    if sq == sq_foyer_cabal04:
        cw_3.mark()
    if sq == sq_foyer_cabal05:
        cw_4.mark()
    if sq == sq_gate03_cabal01:
        cw_5.mark()
    if sq == sq_gate03_cabal02:
        cw_6.mark()
    if sq == sq_gate03_psion03:
        cw_7.mark()
    if sq == sq_gate03_psion04:
        cw_8.mark()
    if sq == sq_gate03_miniboss:
        cw_9.mark()
    if sq == sq_gate03_miniboss_helpers:
        cw_10.mark()
    pass

def squad_gone(sq):
    if sq == sq_foyer_psion01:
        return cw_0.gone(sq_foyer_psion01, "sq_foyer_psion01", false, "")
    if sq == sq_foyer_psion02:
        return cw_1.gone(sq_foyer_psion02, "sq_foyer_psion02", false, "")
    if sq == sq_foyer_cabal03:
        return cw_2.gone(sq_foyer_cabal03, "sq_foyer_cabal03", false, "")
    if sq == sq_foyer_cabal04:
        return cw_3.gone(sq_foyer_cabal04, "sq_foyer_cabal04", false, "")
    if sq == sq_foyer_cabal05:
        return cw_4.gone(sq_foyer_cabal05, "sq_foyer_cabal05", false, "")
    if sq == sq_gate03_cabal01:
        return cw_5.gone(sq_gate03_cabal01, "sq_gate03_cabal01", false, "")
    if sq == sq_gate03_cabal02:
        return cw_6.gone(sq_gate03_cabal02, "sq_gate03_cabal02", false, "")
    if sq == sq_gate03_psion03:
        return cw_7.gone(sq_gate03_psion03, "sq_gate03_psion03", false, "")
    if sq == sq_gate03_psion04:
        return cw_8.gone(sq_gate03_psion04, "sq_gate03_psion04", false, "")
    if sq == sq_gate03_miniboss:
        return cw_9.gone(sq_gate03_miniboss, "sq_gate03_miniboss", true, "a boss")
    if sq == sq_gate03_miniboss_helpers:
        return cw_10.gone(sq_gate03_miniboss_helpers, "sq_gate03_miniboss_helpers", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_foyer_psion01, "sq_foyer_psion01", false, "") or held
        held = cw_1.observe(sq_foyer_psion02, "sq_foyer_psion02", false, "") or held
        held = cw_2.observe(sq_foyer_cabal03, "sq_foyer_cabal03", false, "") or held
        held = cw_3.observe(sq_foyer_cabal04, "sq_foyer_cabal04", false, "") or held
        held = cw_4.observe(sq_foyer_cabal05, "sq_foyer_cabal05", false, "") or held
        held = cw_5.observe(sq_gate03_cabal01, "sq_gate03_cabal01", false, "") or held
        held = cw_6.observe(sq_gate03_cabal02, "sq_gate03_cabal02", false, "") or held
        held = cw_7.observe(sq_gate03_psion03, "sq_gate03_psion03", false, "") or held
        held = cw_8.observe(sq_gate03_psion04, "sq_gate03_psion04", false, "") or held
        held = cw_9.observe(sq_gate03_miniboss, "sq_gate03_miniboss", true, "a boss") or held
        held = cw_10.observe(sq_gate03_miniboss_helpers, "sq_gate03_miniboss_helpers", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mars_portal_1: no squad report from the game yet in this world: waits hold")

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

def arm_door3():
    o_dummy_door3.create()
    pf_io_door3.arm()

def door3_used():
    return pf_io_door3.used()

def disarm_door3():
    pf_io_door3.disarm()

# the Ghost's scan: a part position at the use and 1 when it is done (recordings of the original)
def scan_door3():
    if pf_io_door3.used():
        pf_io_door3._object.set_device_position(0.1)

def end_scan_door3():
    pf_io_door3._object.set_device_position(1)

def open_door3():
    pf_io_door3._object.delete_object()
    o_dummy_door3.delete_object()

def begin_penthouse():
    sc_penthouse.wake()

script sc_penthouse():
    place_group([sq_foyer_psion01, sq_foyer_psion02])
    sleep(1)  # read from recordings of the original: the spacing of one recording
    place_group([sq_foyer_cabal03, sq_foyer_cabal05])
    sleep_until_timeout(group_dead([sq_foyer_psion01, sq_foyer_psion02]), 13)  # read from recordings of the original: the spacing of one recording
    place_group([sq_foyer_cabal04])
    sleep_until(group_dead([sq_foyer_psion01, sq_foyer_psion02]))
    sleep_until(group_dead([sq_foyer_cabal03, sq_foyer_cabal04, sq_foyer_cabal05]))
    fight([sq_gate03_cabal01, sq_gate03_cabal02, sq_gate03_psion03, sq_gate03_psion04])
    fight([sq_gate03_miniboss, sq_gate03_miniboss_helpers])
    penthouse_done = true

def penthouse_cleared():
    return penthouse_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_foyer_psion01.area_entered()
