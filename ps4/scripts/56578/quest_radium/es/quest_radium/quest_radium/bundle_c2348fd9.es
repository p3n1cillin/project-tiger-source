# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_radium\quest_radium\bundle_c2348fd9.es
#
# Rasputin: the bundle 0xc2348fd9 (slice set 136; no name found for it). Written: the 36 minion
# squads (waves a to e) and the doors o_door_minions01, o_door_minions02 and o_door_core (opened
# from the first phase on: one run of the live capture creates them at position 1 in the run's
# early part, and o_door in the door bundle too (capture); which of our phases that falls in is
# inferred. The same run later shuts o_door_core again when nobody is in its monitor's volume; not
# written, so that nobody is shut out). The waves and their order are ours (inferred from the
# names). Not written: the squad members, the 14 spawner squads (spawner00 to spawner14), the 15
# spawn objects, the console (sp_placement_console, an object with its filter), the core lights,
# Rasputin's controls, the wizard and boss spawn objects, the ogre objects, the Hive announce
# sequence, the control entrance and core door monitors, triggers and volumes, the 14 nav points,
# the kill volumes, the AI objective and the squad groups.

@activity_bundle(0xc2348fd9)
bool minions_done = false
squad sq_minions_a0
squad sq_minions_a1
squad sq_minions_a2
squad sq_minions_a3
squad sq_minions_a4
squad sq_minions_a5
squad sq_minions_a6
squad sq_minions_a7
squad sq_minions_a8
squad sq_minions_b0
squad sq_minions_b1
squad sq_minions_b2
squad sq_minions_b3
squad sq_minions_b4
squad sq_minions_b5
squad sq_minions_b6
squad sq_minions_b7
squad sq_minions_c0
squad sq_minions_c1
squad sq_minions_c2
squad sq_minions_c3
squad sq_minions_c4
squad sq_minions_c10
squad sq_minions_c11
squad sq_minions_c12
squad sq_minions_c13
squad sq_minions_c14
squad sq_minions_d0
squad sq_minions_d1
squad sq_minions_d2
squad sq_minions_d3
squad sq_minions_d4
squad sq_minions_d5
squad sq_minions_d6
squad sq_minions_d7
squad sq_minions_e0
objective obj_rasputin_m6
object o_door_minions02
object o_door_minions01
object o_door_core
quest_radium_squadwait cw_0
quest_radium_squadwait cw_1
quest_radium_squadwait cw_2
quest_radium_squadwait cw_3
quest_radium_squadwait cw_4
quest_radium_squadwait cw_5
quest_radium_squadwait cw_6
quest_radium_squadwait cw_7
quest_radium_squadwait cw_8
quest_radium_squadwait cw_9
quest_radium_squadwait cw_10
quest_radium_squadwait cw_11
quest_radium_squadwait cw_12
quest_radium_squadwait cw_13
quest_radium_squadwait cw_14
quest_radium_squadwait cw_15
quest_radium_squadwait cw_16
quest_radium_squadwait cw_17
quest_radium_squadwait cw_18
quest_radium_squadwait cw_19
quest_radium_squadwait cw_20
quest_radium_squadwait cw_21
quest_radium_squadwait cw_22
quest_radium_squadwait cw_23
quest_radium_squadwait cw_24
quest_radium_squadwait cw_25
quest_radium_squadwait cw_26
quest_radium_squadwait cw_27
quest_radium_squadwait cw_28
quest_radium_squadwait cw_29
quest_radium_squadwait cw_30
quest_radium_squadwait cw_31
quest_radium_squadwait cw_32
quest_radium_squadwait cw_33
quest_radium_squadwait cw_34
quest_radium_squadwait cw_35
object o_core_lights

# Ours: the next group comes when 2 or fewer of this one are left (see tools/strike-gen/waves.mjs). A squad counts once reported.
def squads_low(squads, groups, n):
    ok = true
    left = 0
    for sq in squads:
        if not squad_gone(sq):
            if not sq.was_reported_alive():
                ok = false
            left = left + sq.alive_count()
    for group in groups:
        for sq in group:
            if not squad_gone(sq):
                if not sq.was_reported_alive():
                    ok = false
                left = left + sq.alive_count()
    return ok and left <= n

def arm_squad(sq):
    sq.set_objective(obj_rasputin_m6)

# The wait on a squad (ours, see quest_radium_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_minions_a0:
        cw_0.mark()
    if sq == sq_minions_a1:
        cw_1.mark()
    if sq == sq_minions_a2:
        cw_2.mark()
    if sq == sq_minions_a3:
        cw_3.mark()
    if sq == sq_minions_a4:
        cw_4.mark()
    if sq == sq_minions_a5:
        cw_5.mark()
    if sq == sq_minions_a6:
        cw_6.mark()
    if sq == sq_minions_a7:
        cw_7.mark()
    if sq == sq_minions_a8:
        cw_8.mark()
    if sq == sq_minions_b0:
        cw_9.mark()
    if sq == sq_minions_b1:
        cw_10.mark()
    if sq == sq_minions_b2:
        cw_11.mark()
    if sq == sq_minions_b3:
        cw_12.mark()
    if sq == sq_minions_b4:
        cw_13.mark()
    if sq == sq_minions_b5:
        cw_14.mark()
    if sq == sq_minions_b6:
        cw_15.mark()
    if sq == sq_minions_b7:
        cw_16.mark()
    if sq == sq_minions_c0:
        cw_17.mark()
    if sq == sq_minions_c1:
        cw_18.mark()
    if sq == sq_minions_c2:
        cw_19.mark()
    if sq == sq_minions_c3:
        cw_20.mark()
    if sq == sq_minions_c4:
        cw_21.mark()
    if sq == sq_minions_c10:
        cw_22.mark()
    if sq == sq_minions_c11:
        cw_23.mark()
    if sq == sq_minions_c12:
        cw_24.mark()
    if sq == sq_minions_c13:
        cw_25.mark()
    if sq == sq_minions_c14:
        cw_26.mark()
    if sq == sq_minions_d0:
        cw_27.mark()
    if sq == sq_minions_d1:
        cw_28.mark()
    if sq == sq_minions_d2:
        cw_29.mark()
    if sq == sq_minions_d3:
        cw_30.mark()
    if sq == sq_minions_d4:
        cw_31.mark()
    if sq == sq_minions_d5:
        cw_32.mark()
    if sq == sq_minions_d6:
        cw_33.mark()
    if sq == sq_minions_d7:
        cw_34.mark()
    if sq == sq_minions_e0:
        cw_35.mark()
    pass

def squad_gone(sq):
    if sq == sq_minions_a0:
        return cw_0.gone(sq_minions_a0, "sq_minions_a0", false, "")
    if sq == sq_minions_a1:
        return cw_1.gone(sq_minions_a1, "sq_minions_a1", false, "")
    if sq == sq_minions_a2:
        return cw_2.gone(sq_minions_a2, "sq_minions_a2", false, "")
    if sq == sq_minions_a3:
        return cw_3.gone(sq_minions_a3, "sq_minions_a3", false, "")
    if sq == sq_minions_a4:
        return cw_4.gone(sq_minions_a4, "sq_minions_a4", false, "")
    if sq == sq_minions_a5:
        return cw_5.gone(sq_minions_a5, "sq_minions_a5", false, "")
    if sq == sq_minions_a6:
        return cw_6.gone(sq_minions_a6, "sq_minions_a6", false, "")
    if sq == sq_minions_a7:
        return cw_7.gone(sq_minions_a7, "sq_minions_a7", false, "")
    if sq == sq_minions_a8:
        return cw_8.gone(sq_minions_a8, "sq_minions_a8", false, "")
    if sq == sq_minions_b0:
        return cw_9.gone(sq_minions_b0, "sq_minions_b0", false, "")
    if sq == sq_minions_b1:
        return cw_10.gone(sq_minions_b1, "sq_minions_b1", false, "")
    if sq == sq_minions_b2:
        return cw_11.gone(sq_minions_b2, "sq_minions_b2", false, "")
    if sq == sq_minions_b3:
        return cw_12.gone(sq_minions_b3, "sq_minions_b3", false, "")
    if sq == sq_minions_b4:
        return cw_13.gone(sq_minions_b4, "sq_minions_b4", false, "")
    if sq == sq_minions_b5:
        return cw_14.gone(sq_minions_b5, "sq_minions_b5", false, "")
    if sq == sq_minions_b6:
        return cw_15.gone(sq_minions_b6, "sq_minions_b6", false, "")
    if sq == sq_minions_b7:
        return cw_16.gone(sq_minions_b7, "sq_minions_b7", false, "")
    if sq == sq_minions_c0:
        return cw_17.gone(sq_minions_c0, "sq_minions_c0", false, "")
    if sq == sq_minions_c1:
        return cw_18.gone(sq_minions_c1, "sq_minions_c1", false, "")
    if sq == sq_minions_c2:
        return cw_19.gone(sq_minions_c2, "sq_minions_c2", false, "")
    if sq == sq_minions_c3:
        return cw_20.gone(sq_minions_c3, "sq_minions_c3", false, "")
    if sq == sq_minions_c4:
        return cw_21.gone(sq_minions_c4, "sq_minions_c4", false, "")
    if sq == sq_minions_c10:
        return cw_22.gone(sq_minions_c10, "sq_minions_c10", false, "")
    if sq == sq_minions_c11:
        return cw_23.gone(sq_minions_c11, "sq_minions_c11", false, "")
    if sq == sq_minions_c12:
        return cw_24.gone(sq_minions_c12, "sq_minions_c12", false, "")
    if sq == sq_minions_c13:
        return cw_25.gone(sq_minions_c13, "sq_minions_c13", false, "")
    if sq == sq_minions_c14:
        return cw_26.gone(sq_minions_c14, "sq_minions_c14", false, "")
    if sq == sq_minions_d0:
        return cw_27.gone(sq_minions_d0, "sq_minions_d0", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d1:
        return cw_28.gone(sq_minions_d1, "sq_minions_d1", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d2:
        return cw_29.gone(sq_minions_d2, "sq_minions_d2", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d3:
        return cw_30.gone(sq_minions_d3, "sq_minions_d3", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d4:
        return cw_31.gone(sq_minions_d4, "sq_minions_d4", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d5:
        return cw_32.gone(sq_minions_d5, "sq_minions_d5", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d6:
        return cw_33.gone(sq_minions_d6, "sq_minions_d6", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d7:
        return cw_34.gone(sq_minions_d7, "sq_minions_d7", true, "in the last fight of this world, before its end")
    if sq == sq_minions_e0:
        return cw_35.gone(sq_minions_e0, "sq_minions_e0", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_minions_a0, "sq_minions_a0", false, "") or held
        held = cw_1.observe(sq_minions_a1, "sq_minions_a1", false, "") or held
        held = cw_2.observe(sq_minions_a2, "sq_minions_a2", false, "") or held
        held = cw_3.observe(sq_minions_a3, "sq_minions_a3", false, "") or held
        held = cw_4.observe(sq_minions_a4, "sq_minions_a4", false, "") or held
        held = cw_5.observe(sq_minions_a5, "sq_minions_a5", false, "") or held
        held = cw_6.observe(sq_minions_a6, "sq_minions_a6", false, "") or held
        held = cw_7.observe(sq_minions_a7, "sq_minions_a7", false, "") or held
        held = cw_8.observe(sq_minions_a8, "sq_minions_a8", false, "") or held
        held = cw_9.observe(sq_minions_b0, "sq_minions_b0", false, "") or held
        held = cw_10.observe(sq_minions_b1, "sq_minions_b1", false, "") or held
        held = cw_11.observe(sq_minions_b2, "sq_minions_b2", false, "") or held
        held = cw_12.observe(sq_minions_b3, "sq_minions_b3", false, "") or held
        held = cw_13.observe(sq_minions_b4, "sq_minions_b4", false, "") or held
        held = cw_14.observe(sq_minions_b5, "sq_minions_b5", false, "") or held
        held = cw_15.observe(sq_minions_b6, "sq_minions_b6", false, "") or held
        held = cw_16.observe(sq_minions_b7, "sq_minions_b7", false, "") or held
        held = cw_17.observe(sq_minions_c0, "sq_minions_c0", false, "") or held
        held = cw_18.observe(sq_minions_c1, "sq_minions_c1", false, "") or held
        held = cw_19.observe(sq_minions_c2, "sq_minions_c2", false, "") or held
        held = cw_20.observe(sq_minions_c3, "sq_minions_c3", false, "") or held
        held = cw_21.observe(sq_minions_c4, "sq_minions_c4", false, "") or held
        held = cw_22.observe(sq_minions_c10, "sq_minions_c10", false, "") or held
        held = cw_23.observe(sq_minions_c11, "sq_minions_c11", false, "") or held
        held = cw_24.observe(sq_minions_c12, "sq_minions_c12", false, "") or held
        held = cw_25.observe(sq_minions_c13, "sq_minions_c13", false, "") or held
        held = cw_26.observe(sq_minions_c14, "sq_minions_c14", false, "") or held
        held = cw_27.observe(sq_minions_d0, "sq_minions_d0", true, "in the last fight of this world, before its end") or held
        held = cw_28.observe(sq_minions_d1, "sq_minions_d1", true, "in the last fight of this world, before its end") or held
        held = cw_29.observe(sq_minions_d2, "sq_minions_d2", true, "in the last fight of this world, before its end") or held
        held = cw_30.observe(sq_minions_d3, "sq_minions_d3", true, "in the last fight of this world, before its end") or held
        held = cw_31.observe(sq_minions_d4, "sq_minions_d4", true, "in the last fight of this world, before its end") or held
        held = cw_32.observe(sq_minions_d5, "sq_minions_d5", true, "in the last fight of this world, before its end") or held
        held = cw_33.observe(sq_minions_d6, "sq_minions_d6", true, "in the last fight of this world, before its end") or held
        held = cw_34.observe(sq_minions_d7, "sq_minions_d7", true, "in the last fight of this world, before its end") or held
        held = cw_35.observe(sq_minions_e0, "sq_minions_e0", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("quest_radium: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_35.pending():
            if idle_after([sq_minions_a0, sq_minions_a1, sq_minions_a2, sq_minions_a3, sq_minions_a4, sq_minions_a5, sq_minions_a6, sq_minions_a7, sq_minions_a8, sq_minions_b0, sq_minions_b1, sq_minions_b2, sq_minions_b3, sq_minions_b4, sq_minions_b5, sq_minions_b6, sq_minions_b7, sq_minions_c0, sq_minions_c1, sq_minions_c2, sq_minions_c3, sq_minions_c4, sq_minions_c10, sq_minions_c11, sq_minions_c12, sq_minions_c13, sq_minions_c14, sq_minions_d0, sq_minions_d1, sq_minions_d2, sq_minions_d3, sq_minions_d4, sq_minions_d5, sq_minions_d6, sq_minions_d7, sq_minions_e0], []) > 0:
                cw_0.give_up("sq_minions_a0", sq_minions_a0, true)
                cw_1.give_up("sq_minions_a1", sq_minions_a1, true)
                cw_2.give_up("sq_minions_a2", sq_minions_a2, true)
                cw_3.give_up("sq_minions_a3", sq_minions_a3, true)
                cw_4.give_up("sq_minions_a4", sq_minions_a4, true)
                cw_5.give_up("sq_minions_a5", sq_minions_a5, true)
                cw_6.give_up("sq_minions_a6", sq_minions_a6, true)
                cw_7.give_up("sq_minions_a7", sq_minions_a7, true)
                cw_8.give_up("sq_minions_a8", sq_minions_a8, true)
                cw_9.give_up("sq_minions_b0", sq_minions_b0, true)
                cw_10.give_up("sq_minions_b1", sq_minions_b1, true)
                cw_11.give_up("sq_minions_b2", sq_minions_b2, true)
                cw_12.give_up("sq_minions_b3", sq_minions_b3, true)
                cw_13.give_up("sq_minions_b4", sq_minions_b4, true)
                cw_14.give_up("sq_minions_b5", sq_minions_b5, true)
                cw_15.give_up("sq_minions_b6", sq_minions_b6, true)
                cw_16.give_up("sq_minions_b7", sq_minions_b7, true)
                cw_17.give_up("sq_minions_c0", sq_minions_c0, true)
                cw_18.give_up("sq_minions_c1", sq_minions_c1, true)
                cw_19.give_up("sq_minions_c2", sq_minions_c2, true)
                cw_20.give_up("sq_minions_c3", sq_minions_c3, true)
                cw_21.give_up("sq_minions_c4", sq_minions_c4, true)
                cw_22.give_up("sq_minions_c10", sq_minions_c10, true)
                cw_23.give_up("sq_minions_c11", sq_minions_c11, true)
                cw_24.give_up("sq_minions_c12", sq_minions_c12, true)
                cw_25.give_up("sq_minions_c13", sq_minions_c13, true)
                cw_26.give_up("sq_minions_c14", sq_minions_c14, true)
                cw_27.give_up("sq_minions_d0", sq_minions_d0, true)
                cw_28.give_up("sq_minions_d1", sq_minions_d1, true)
                cw_29.give_up("sq_minions_d2", sq_minions_d2, true)
                cw_30.give_up("sq_minions_d3", sq_minions_d3, true)
                cw_31.give_up("sq_minions_d4", sq_minions_d4, true)
                cw_32.give_up("sq_minions_d5", sq_minions_d5, true)
                cw_33.give_up("sq_minions_d6", sq_minions_d6, true)
                cw_34.give_up("sq_minions_d7", sq_minions_d7, true)
                cw_35.give_up("sq_minions_e0", sq_minions_e0, true)
            elif (cw_0.met(sq_minions_a0) or cw_1.met(sq_minions_a1) or cw_2.met(sq_minions_a2) or cw_3.met(sq_minions_a3) or cw_4.met(sq_minions_a4) or cw_5.met(sq_minions_a5) or cw_6.met(sq_minions_a6) or cw_7.met(sq_minions_a7) or cw_8.met(sq_minions_a8) or cw_9.met(sq_minions_b0) or cw_10.met(sq_minions_b1) or cw_11.met(sq_minions_b2) or cw_12.met(sq_minions_b3) or cw_13.met(sq_minions_b4) or cw_14.met(sq_minions_b5) or cw_15.met(sq_minions_b6) or cw_16.met(sq_minions_b7) or cw_17.met(sq_minions_c0) or cw_18.met(sq_minions_c1) or cw_19.met(sq_minions_c2) or cw_20.met(sq_minions_c3) or cw_21.met(sq_minions_c4) or cw_22.met(sq_minions_c10) or cw_23.met(sq_minions_c11) or cw_24.met(sq_minions_c12) or cw_25.met(sq_minions_c13) or cw_26.met(sq_minions_c14) or cw_27.met(sq_minions_d0) or cw_28.met(sq_minions_d1) or cw_29.met(sq_minions_d2) or cw_30.met(sq_minions_d3) or cw_31.met(sq_minions_d4) or cw_32.met(sq_minions_d5) or cw_33.met(sq_minions_d6) or cw_34.met(sq_minions_d7) or cw_35.met(sq_minions_e0)) and fight_quiet([sq_minions_a0, sq_minions_a1, sq_minions_a2, sq_minions_a3, sq_minions_a4, sq_minions_a5, sq_minions_a6, sq_minions_a7, sq_minions_a8, sq_minions_b0, sq_minions_b1, sq_minions_b2, sq_minions_b3, sq_minions_b4, sq_minions_b5, sq_minions_b6, sq_minions_b7, sq_minions_c0, sq_minions_c1, sq_minions_c2, sq_minions_c3, sq_minions_c4, sq_minions_c10, sq_minions_c11, sq_minions_c12, sq_minions_c13, sq_minions_c14, sq_minions_d0, sq_minions_d1, sq_minions_d2, sq_minions_d3, sq_minions_d4, sq_minions_d5, sq_minions_d6, sq_minions_d7, sq_minions_e0]):
                cw_0.leave_out("sq_minions_a0", sq_minions_a0)
                cw_1.leave_out("sq_minions_a1", sq_minions_a1)
                cw_2.leave_out("sq_minions_a2", sq_minions_a2)
                cw_3.leave_out("sq_minions_a3", sq_minions_a3)
                cw_4.leave_out("sq_minions_a4", sq_minions_a4)
                cw_5.leave_out("sq_minions_a5", sq_minions_a5)
                cw_6.leave_out("sq_minions_a6", sq_minions_a6)
                cw_7.leave_out("sq_minions_a7", sq_minions_a7)
                cw_8.leave_out("sq_minions_a8", sq_minions_a8)
                cw_9.leave_out("sq_minions_b0", sq_minions_b0)
                cw_10.leave_out("sq_minions_b1", sq_minions_b1)
                cw_11.leave_out("sq_minions_b2", sq_minions_b2)
                cw_12.leave_out("sq_minions_b3", sq_minions_b3)
                cw_13.leave_out("sq_minions_b4", sq_minions_b4)
                cw_14.leave_out("sq_minions_b5", sq_minions_b5)
                cw_15.leave_out("sq_minions_b6", sq_minions_b6)
                cw_16.leave_out("sq_minions_b7", sq_minions_b7)
                cw_17.leave_out("sq_minions_c0", sq_minions_c0)
                cw_18.leave_out("sq_minions_c1", sq_minions_c1)
                cw_19.leave_out("sq_minions_c2", sq_minions_c2)
                cw_20.leave_out("sq_minions_c3", sq_minions_c3)
                cw_21.leave_out("sq_minions_c4", sq_minions_c4)
                cw_22.leave_out("sq_minions_c10", sq_minions_c10)
                cw_23.leave_out("sq_minions_c11", sq_minions_c11)
                cw_24.leave_out("sq_minions_c12", sq_minions_c12)
                cw_25.leave_out("sq_minions_c13", sq_minions_c13)
                cw_26.leave_out("sq_minions_c14", sq_minions_c14)
                cw_27.leave_out("sq_minions_d0", sq_minions_d0)
                cw_28.leave_out("sq_minions_d1", sq_minions_d1)
                cw_29.leave_out("sq_minions_d2", sq_minions_d2)
                cw_30.leave_out("sq_minions_d3", sq_minions_d3)
                cw_31.leave_out("sq_minions_d4", sq_minions_d4)
                cw_32.leave_out("sq_minions_d5", sq_minions_d5)
                cw_33.leave_out("sq_minions_d6", sq_minions_d6)
                cw_34.leave_out("sq_minions_d7", sq_minions_d7)
                cw_35.leave_out("sq_minions_e0", sq_minions_e0)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_minions_a0:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a7:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_a8:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b0:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_b7:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c0:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c10:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c11:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c12:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c13:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_c14:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d0:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_d7:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_minions_e0:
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
    if sq == sq_minions_a0:
        return cw_0.still_for()
    if sq == sq_minions_a1:
        return cw_1.still_for()
    if sq == sq_minions_a2:
        return cw_2.still_for()
    if sq == sq_minions_a3:
        return cw_3.still_for()
    if sq == sq_minions_a4:
        return cw_4.still_for()
    if sq == sq_minions_a5:
        return cw_5.still_for()
    if sq == sq_minions_a6:
        return cw_6.still_for()
    if sq == sq_minions_a7:
        return cw_7.still_for()
    if sq == sq_minions_a8:
        return cw_8.still_for()
    if sq == sq_minions_b0:
        return cw_9.still_for()
    if sq == sq_minions_b1:
        return cw_10.still_for()
    if sq == sq_minions_b2:
        return cw_11.still_for()
    if sq == sq_minions_b3:
        return cw_12.still_for()
    if sq == sq_minions_b4:
        return cw_13.still_for()
    if sq == sq_minions_b5:
        return cw_14.still_for()
    if sq == sq_minions_b6:
        return cw_15.still_for()
    if sq == sq_minions_b7:
        return cw_16.still_for()
    if sq == sq_minions_c0:
        return cw_17.still_for()
    if sq == sq_minions_c1:
        return cw_18.still_for()
    if sq == sq_minions_c2:
        return cw_19.still_for()
    if sq == sq_minions_c3:
        return cw_20.still_for()
    if sq == sq_minions_c4:
        return cw_21.still_for()
    if sq == sq_minions_c10:
        return cw_22.still_for()
    if sq == sq_minions_c11:
        return cw_23.still_for()
    if sq == sq_minions_c12:
        return cw_24.still_for()
    if sq == sq_minions_c13:
        return cw_25.still_for()
    if sq == sq_minions_c14:
        return cw_26.still_for()
    if sq == sq_minions_d0:
        return cw_27.still_for()
    if sq == sq_minions_d1:
        return cw_28.still_for()
    if sq == sq_minions_d2:
        return cw_29.still_for()
    if sq == sq_minions_d3:
        return cw_30.still_for()
    if sq == sq_minions_d4:
        return cw_31.still_for()
    if sq == sq_minions_d5:
        return cw_32.still_for()
    if sq == sq_minions_d6:
        return cw_33.still_for()
    if sq == sq_minions_d7:
        return cw_34.still_for()
    if sq == sq_minions_e0:
        return cw_35.still_for()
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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_door_minions02.create()
    o_door_minions02.set_device_position(1)
    o_door_minions01.create()
    o_door_minions01.set_device_position(1)
    o_door_core.create()
    o_door_core.set_device_position(1)

def begin_minions():
    sc_minions.wake()

script sc_minions():
    place_squads([sq_minions_a0, sq_minions_a1, sq_minions_a2, sq_minions_a3, sq_minions_a4, sq_minions_a5, sq_minions_a6, sq_minions_a7, sq_minions_a8], [])
    sleep_until(squads_low([sq_minions_a0, sq_minions_a1, sq_minions_a2, sq_minions_a3, sq_minions_a4, sq_minions_a5, sq_minions_a6, sq_minions_a7, sq_minions_a8], [], 2))
    place_group([sq_minions_b0])
    sleep_until(squads_dead([sq_minions_a0, sq_minions_a1, sq_minions_a2, sq_minions_a3, sq_minions_a4, sq_minions_a5, sq_minions_a6, sq_minions_a7, sq_minions_a8], []))
    place_group([sq_minions_b1, sq_minions_b2, sq_minions_b3, sq_minions_b4, sq_minions_b5, sq_minions_b6, sq_minions_b7])
    sleep_until(squads_dead([sq_minions_b0, sq_minions_b1, sq_minions_b2, sq_minions_b3, sq_minions_b4, sq_minions_b5, sq_minions_b6, sq_minions_b7], []))
    place_squads([sq_minions_c0, sq_minions_c1, sq_minions_c2, sq_minions_c3, sq_minions_c4, sq_minions_c10, sq_minions_c11, sq_minions_c12, sq_minions_c13, sq_minions_c14], [])
    sleep_until(squads_dead([sq_minions_c0, sq_minions_c1, sq_minions_c2, sq_minions_c3, sq_minions_c4, sq_minions_c10, sq_minions_c11, sq_minions_c12, sq_minions_c13, sq_minions_c14], []))
    place_squads([sq_minions_d0, sq_minions_d1, sq_minions_d2, sq_minions_d3, sq_minions_d4, sq_minions_d5, sq_minions_d6, sq_minions_d7], [])
    sleep_until(squads_dead([sq_minions_d0, sq_minions_d1, sq_minions_d2, sq_minions_d3, sq_minions_d4, sq_minions_d5, sq_minions_d6, sq_minions_d7], []))
    place_squads([sq_minions_e0], [])
    sleep_until(squads_dead([sq_minions_e0], []))
    minions_done = true

def minions_cleared():
    return minions_done

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this start) is ours
def open_recorded_3():
    o_core_lights.create()
    o_core_lights.set_device_position(0.5)
