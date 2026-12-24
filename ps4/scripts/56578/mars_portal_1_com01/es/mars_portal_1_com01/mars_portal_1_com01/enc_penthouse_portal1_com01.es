# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_1_com01\mars_portal_1_com01\enc_penthouse_portal1_com01.es
#
# The penthouse: the encounter of phase04 and phase05, in the bundle
# enc_penthouse_portal1_com01. A door console the party uses (pf_io_door3;
# o_dummy_door3, which the script creates with it and deletes on use, is read as its door from
# the name, ours), the foyer's psions and Cabal and the third gate with its mini-boss (a psion
# major and a helper squad). Authored from the row names; the order is
# ours. Not written: the AI objectives, the squad groups (the rows list no
# children) and the kill volume.

@activity_bundle("enc_penthouse_portal1_com01")
mars_portal_1_com01_interact pf_io_door3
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
squad sq_foyer_taken_snipers_right
squad sq_foyer_taken_snipers_left
squad sq_foyer_taken_snipers_exit
squad sq_foyer_taken_replicant_1
squad sq_foyer_cabal_intro
squad sq_foyer_taken_door_blockers
squad sq_foyer_taken_door_major_blocker
squad sq_foyer_taken_door_major_blocker_support
squad sq_gate_taken_miniboss_1
squad sq_gate_taken_miniboss_2
squad sq_gate_taken_miniboss_support_1
squad sq_gate_taken_miniboss_support_2
squad sq_gate_taken_miniboss_support_3
squad sq_gate_taken_named_major
squad sq_gate_taken_named_major_support
static_array<squad, 3> sq_gate_taken_turrets
squad sq_foyer_vex_faction_fight
squad sq_foyer_cabal_faction_fight
squad sq_foyer_vex_anchor_1
squad sq_foyer_vex_anchor_2
squad sq_foyer_vex_anchor_3
squad sq_foyer_vex_support
squad sq_reactor_vex_intro
squad sq_reactor_vex_boss
static_array<squad, 3> sq_reactor_vex_reinforcements
static_array<squad, 2> sq_reactor_vex_boss_support
bool taken_done = false
bool vex_done = false
mars_portal_1_com01_squadwait cw_0
mars_portal_1_com01_squadwait cw_1
mars_portal_1_com01_squadwait cw_2
mars_portal_1_com01_squadwait cw_3
mars_portal_1_com01_squadwait cw_4
mars_portal_1_com01_squadwait cw_5
mars_portal_1_com01_squadwait cw_6
mars_portal_1_com01_squadwait cw_7
mars_portal_1_com01_squadwait cw_8
mars_portal_1_com01_squadwait cw_9
mars_portal_1_com01_squadwait cw_10
mars_portal_1_com01_squadwait cw_11
mars_portal_1_com01_squadwait cw_12
mars_portal_1_com01_squadwait cw_13
mars_portal_1_com01_squadwait cw_14
mars_portal_1_com01_squadwait cw_15
mars_portal_1_com01_squadwait cw_16
mars_portal_1_com01_squadwait cw_17
mars_portal_1_com01_squadwait cw_18
mars_portal_1_com01_squadwait cw_19
mars_portal_1_com01_squadwait cw_20
mars_portal_1_com01_squadwait cw_21
mars_portal_1_com01_squadwait cw_22
mars_portal_1_com01_squadwait cw_23
mars_portal_1_com01_squadwait cw_24
mars_portal_1_com01_squadwait cw_25
mars_portal_1_com01_squadwait cw_26
mars_portal_1_com01_squadwait cw_27
mars_portal_1_com01_squadwait cw_28
mars_portal_1_com01_squadwait cw_29
mars_portal_1_com01_squadwait cw_30
mars_portal_1_com01_squadwait cw_31
mars_portal_1_com01_squadwait cw_32
mars_portal_1_com01_squadwait cw_33
mars_portal_1_com01_squadwait cw_34
mars_portal_1_com01_squadwait cw_35
mars_portal_1_com01_squadwait cw_36
mars_portal_1_com01_squadwait cw_37
mars_portal_1_com01_squadwait cw_38
mars_portal_1_com01_squadwait cw_39
mars_portal_1_com01_squadwait cw_40
mars_portal_1_com01_squadwait cw_41

# The wait on a squad (ours, see mars_portal_1_com01_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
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
    if sq == sq_foyer_cabal_intro:
        cw_11.mark()
    if sq == sq_foyer_taken_snipers_right:
        cw_12.mark()
    if sq == sq_foyer_taken_snipers_left:
        cw_13.mark()
    if sq == sq_foyer_taken_snipers_exit:
        cw_14.mark()
    if sq == sq_foyer_taken_replicant_1:
        cw_15.mark()
    if sq == sq_foyer_taken_door_blockers:
        cw_16.mark()
    if sq == sq_foyer_taken_door_major_blocker:
        cw_17.mark()
    if sq == sq_foyer_taken_door_major_blocker_support:
        cw_18.mark()
    if sq == sq_gate_taken_turrets[0]:
        cw_19.mark()
    if sq == sq_gate_taken_turrets[1]:
        cw_20.mark()
    if sq == sq_gate_taken_turrets[2]:
        cw_21.mark()
    if sq == sq_gate_taken_miniboss_1:
        cw_22.mark()
    if sq == sq_gate_taken_miniboss_support_1:
        cw_23.mark()
    if sq == sq_gate_taken_miniboss_support_2:
        cw_24.mark()
    if sq == sq_gate_taken_miniboss_2:
        cw_25.mark()
    if sq == sq_gate_taken_miniboss_support_3:
        cw_26.mark()
    if sq == sq_gate_taken_named_major:
        cw_27.mark()
    if sq == sq_gate_taken_named_major_support:
        cw_28.mark()
    if sq == sq_foyer_vex_faction_fight:
        cw_29.mark()
    if sq == sq_foyer_cabal_faction_fight:
        cw_30.mark()
    if sq == sq_foyer_vex_anchor_1:
        cw_31.mark()
    if sq == sq_foyer_vex_anchor_2:
        cw_32.mark()
    if sq == sq_foyer_vex_anchor_3:
        cw_33.mark()
    if sq == sq_foyer_vex_support:
        cw_34.mark()
    if sq == sq_reactor_vex_intro:
        cw_35.mark()
    if sq == sq_reactor_vex_reinforcements[0]:
        cw_36.mark()
    if sq == sq_reactor_vex_reinforcements[1]:
        cw_37.mark()
    if sq == sq_reactor_vex_reinforcements[2]:
        cw_38.mark()
    if sq == sq_reactor_vex_boss:
        cw_39.mark()
    if sq == sq_reactor_vex_boss_support[0]:
        cw_40.mark()
    if sq == sq_reactor_vex_boss_support[1]:
        cw_41.mark()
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
    if sq == sq_foyer_cabal_intro:
        return cw_11.gone(sq_foyer_cabal_intro, "sq_foyer_cabal_intro", false, "")
    if sq == sq_foyer_taken_snipers_right:
        return cw_12.gone(sq_foyer_taken_snipers_right, "sq_foyer_taken_snipers_right", false, "")
    if sq == sq_foyer_taken_snipers_left:
        return cw_13.gone(sq_foyer_taken_snipers_left, "sq_foyer_taken_snipers_left", false, "")
    if sq == sq_foyer_taken_snipers_exit:
        return cw_14.gone(sq_foyer_taken_snipers_exit, "sq_foyer_taken_snipers_exit", false, "")
    if sq == sq_foyer_taken_replicant_1:
        return cw_15.gone(sq_foyer_taken_replicant_1, "sq_foyer_taken_replicant_1", false, "")
    if sq == sq_foyer_taken_door_blockers:
        return cw_16.gone(sq_foyer_taken_door_blockers, "sq_foyer_taken_door_blockers", false, "")
    if sq == sq_foyer_taken_door_major_blocker:
        return cw_17.gone(sq_foyer_taken_door_major_blocker, "sq_foyer_taken_door_major_blocker", false, "")
    if sq == sq_foyer_taken_door_major_blocker_support:
        return cw_18.gone(sq_foyer_taken_door_major_blocker_support, "sq_foyer_taken_door_major_blocker_support", false, "")
    if sq == sq_gate_taken_turrets[0]:
        return cw_19.gone(sq_gate_taken_turrets[0], "sq_gate_taken_turrets[0]", false, "")
    if sq == sq_gate_taken_turrets[1]:
        return cw_20.gone(sq_gate_taken_turrets[1], "sq_gate_taken_turrets[1]", false, "")
    if sq == sq_gate_taken_turrets[2]:
        return cw_21.gone(sq_gate_taken_turrets[2], "sq_gate_taken_turrets[2]", false, "")
    if sq == sq_gate_taken_miniboss_1:
        return cw_22.gone(sq_gate_taken_miniboss_1, "sq_gate_taken_miniboss_1", false, "")
    if sq == sq_gate_taken_miniboss_support_1:
        return cw_23.gone(sq_gate_taken_miniboss_support_1, "sq_gate_taken_miniboss_support_1", false, "")
    if sq == sq_gate_taken_miniboss_support_2:
        return cw_24.gone(sq_gate_taken_miniboss_support_2, "sq_gate_taken_miniboss_support_2", false, "")
    if sq == sq_gate_taken_miniboss_2:
        return cw_25.gone(sq_gate_taken_miniboss_2, "sq_gate_taken_miniboss_2", false, "")
    if sq == sq_gate_taken_miniboss_support_3:
        return cw_26.gone(sq_gate_taken_miniboss_support_3, "sq_gate_taken_miniboss_support_3", false, "")
    if sq == sq_gate_taken_named_major:
        return cw_27.gone(sq_gate_taken_named_major, "sq_gate_taken_named_major", false, "")
    if sq == sq_gate_taken_named_major_support:
        return cw_28.gone(sq_gate_taken_named_major_support, "sq_gate_taken_named_major_support", false, "")
    if sq == sq_foyer_vex_faction_fight:
        return cw_29.gone(sq_foyer_vex_faction_fight, "sq_foyer_vex_faction_fight", false, "")
    if sq == sq_foyer_cabal_faction_fight:
        return cw_30.gone(sq_foyer_cabal_faction_fight, "sq_foyer_cabal_faction_fight", false, "")
    if sq == sq_foyer_vex_anchor_1:
        return cw_31.gone(sq_foyer_vex_anchor_1, "sq_foyer_vex_anchor_1", false, "")
    if sq == sq_foyer_vex_anchor_2:
        return cw_32.gone(sq_foyer_vex_anchor_2, "sq_foyer_vex_anchor_2", false, "")
    if sq == sq_foyer_vex_anchor_3:
        return cw_33.gone(sq_foyer_vex_anchor_3, "sq_foyer_vex_anchor_3", false, "")
    if sq == sq_foyer_vex_support:
        return cw_34.gone(sq_foyer_vex_support, "sq_foyer_vex_support", false, "")
    if sq == sq_reactor_vex_intro:
        return cw_35.gone(sq_reactor_vex_intro, "sq_reactor_vex_intro", false, "")
    if sq == sq_reactor_vex_reinforcements[0]:
        return cw_36.gone(sq_reactor_vex_reinforcements[0], "sq_reactor_vex_reinforcements[0]", false, "")
    if sq == sq_reactor_vex_reinforcements[1]:
        return cw_37.gone(sq_reactor_vex_reinforcements[1], "sq_reactor_vex_reinforcements[1]", false, "")
    if sq == sq_reactor_vex_reinforcements[2]:
        return cw_38.gone(sq_reactor_vex_reinforcements[2], "sq_reactor_vex_reinforcements[2]", false, "")
    if sq == sq_reactor_vex_boss:
        return cw_39.gone(sq_reactor_vex_boss, "sq_reactor_vex_boss", false, "")
    if sq == sq_reactor_vex_boss_support[0]:
        return cw_40.gone(sq_reactor_vex_boss_support[0], "sq_reactor_vex_boss_support[0]", false, "")
    if sq == sq_reactor_vex_boss_support[1]:
        return cw_41.gone(sq_reactor_vex_boss_support[1], "sq_reactor_vex_boss_support[1]", false, "")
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
        held = cw_11.observe(sq_foyer_cabal_intro, "sq_foyer_cabal_intro", false, "") or held
        held = cw_12.observe(sq_foyer_taken_snipers_right, "sq_foyer_taken_snipers_right", false, "") or held
        held = cw_13.observe(sq_foyer_taken_snipers_left, "sq_foyer_taken_snipers_left", false, "") or held
        held = cw_14.observe(sq_foyer_taken_snipers_exit, "sq_foyer_taken_snipers_exit", false, "") or held
        held = cw_15.observe(sq_foyer_taken_replicant_1, "sq_foyer_taken_replicant_1", false, "") or held
        held = cw_16.observe(sq_foyer_taken_door_blockers, "sq_foyer_taken_door_blockers", false, "") or held
        held = cw_17.observe(sq_foyer_taken_door_major_blocker, "sq_foyer_taken_door_major_blocker", false, "") or held
        held = cw_18.observe(sq_foyer_taken_door_major_blocker_support, "sq_foyer_taken_door_major_blocker_support", false, "") or held
        held = cw_19.observe(sq_gate_taken_turrets[0], "sq_gate_taken_turrets[0]", false, "") or held
        held = cw_20.observe(sq_gate_taken_turrets[1], "sq_gate_taken_turrets[1]", false, "") or held
        held = cw_21.observe(sq_gate_taken_turrets[2], "sq_gate_taken_turrets[2]", false, "") or held
        held = cw_22.observe(sq_gate_taken_miniboss_1, "sq_gate_taken_miniboss_1", false, "") or held
        held = cw_23.observe(sq_gate_taken_miniboss_support_1, "sq_gate_taken_miniboss_support_1", false, "") or held
        held = cw_24.observe(sq_gate_taken_miniboss_support_2, "sq_gate_taken_miniboss_support_2", false, "") or held
        held = cw_25.observe(sq_gate_taken_miniboss_2, "sq_gate_taken_miniboss_2", false, "") or held
        held = cw_26.observe(sq_gate_taken_miniboss_support_3, "sq_gate_taken_miniboss_support_3", false, "") or held
        held = cw_27.observe(sq_gate_taken_named_major, "sq_gate_taken_named_major", false, "") or held
        held = cw_28.observe(sq_gate_taken_named_major_support, "sq_gate_taken_named_major_support", false, "") or held
        held = cw_29.observe(sq_foyer_vex_faction_fight, "sq_foyer_vex_faction_fight", false, "") or held
        held = cw_30.observe(sq_foyer_cabal_faction_fight, "sq_foyer_cabal_faction_fight", false, "") or held
        held = cw_31.observe(sq_foyer_vex_anchor_1, "sq_foyer_vex_anchor_1", false, "") or held
        held = cw_32.observe(sq_foyer_vex_anchor_2, "sq_foyer_vex_anchor_2", false, "") or held
        held = cw_33.observe(sq_foyer_vex_anchor_3, "sq_foyer_vex_anchor_3", false, "") or held
        held = cw_34.observe(sq_foyer_vex_support, "sq_foyer_vex_support", false, "") or held
        held = cw_35.observe(sq_reactor_vex_intro, "sq_reactor_vex_intro", false, "") or held
        held = cw_36.observe(sq_reactor_vex_reinforcements[0], "sq_reactor_vex_reinforcements[0]", false, "") or held
        held = cw_37.observe(sq_reactor_vex_reinforcements[1], "sq_reactor_vex_reinforcements[1]", false, "") or held
        held = cw_38.observe(sq_reactor_vex_reinforcements[2], "sq_reactor_vex_reinforcements[2]", false, "") or held
        held = cw_39.observe(sq_reactor_vex_boss, "sq_reactor_vex_boss", false, "") or held
        held = cw_40.observe(sq_reactor_vex_boss_support[0], "sq_reactor_vex_boss_support[0]", false, "") or held
        held = cw_41.observe(sq_reactor_vex_boss_support[1], "sq_reactor_vex_boss_support[1]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mars_portal_1_com01: no squad report from the game yet in this world: waits hold")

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
    place_group([sq_foyer_cabal03, sq_foyer_cabal04, sq_foyer_cabal05])
    sleep_until(group_dead([sq_foyer_psion01, sq_foyer_psion02]))
    sleep_until(group_dead([sq_foyer_cabal03, sq_foyer_cabal04, sq_foyer_cabal05]))
    fight([sq_gate03_cabal01, sq_gate03_cabal02, sq_gate03_psion03, sq_gate03_psion04])
    fight([sq_gate03_miniboss, sq_gate03_miniboss_helpers])
    penthouse_done = true

def penthouse_cleared():
    return penthouse_done

# The reworked phase05's two further kill objectives (pf_kill_taken_penthouse and
# pf_kill_vex_penthouse, rows the base world does not have). The Taken squads (the
# foyer, the third gate's Taken, its mini-bosses and turrets) go with the first,
# the Vex squads (the foyer fight and the reactor room) with the second; that split
# is read from the squad and AI objective names (obj_foyer_taken, obj_gate_taken,
# obj_foyer_vex, obj_reactor_vex) and is inferred.
def begin_taken():
    sc_taken.wake()

script sc_taken():
    fight([sq_foyer_cabal_intro, sq_foyer_taken_snipers_right, sq_foyer_taken_snipers_left, sq_foyer_taken_snipers_exit, sq_foyer_taken_replicant_1])
    fight([sq_foyer_taken_door_blockers, sq_foyer_taken_door_major_blocker, sq_foyer_taken_door_major_blocker_support])
    fight([sq_gate_taken_turrets[0], sq_gate_taken_turrets[1], sq_gate_taken_turrets[2]])
    fight([sq_gate_taken_miniboss_1, sq_gate_taken_miniboss_support_1, sq_gate_taken_miniboss_support_2])
    fight([sq_gate_taken_miniboss_2, sq_gate_taken_miniboss_support_3, sq_gate_taken_named_major, sq_gate_taken_named_major_support])
    taken_done = true

def taken_cleared():
    return taken_done

def begin_vex():
    sc_vex.wake()

script sc_vex():
    fight([sq_foyer_vex_faction_fight, sq_foyer_cabal_faction_fight])
    fight([sq_foyer_vex_anchor_1, sq_foyer_vex_anchor_2, sq_foyer_vex_anchor_3, sq_foyer_vex_support])
    fight([sq_reactor_vex_intro, sq_reactor_vex_reinforcements[0], sq_reactor_vex_reinforcements[1], sq_reactor_vex_reinforcements[2]])
    fight([sq_reactor_vex_boss, sq_reactor_vex_boss_support[0], sq_reactor_vex_boss_support[1]])
    vex_done = true

def vex_cleared():
    return vex_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_foyer_psion01.area_entered()
