# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_turtle_dlc03\strike_turtle_dlc03\enc_turtle_wormway_dlc03.es
#
# The wormway: the encounter of phase03 and phase04, in the bundle enc_turtle_wormway_dlc03 (slice
# set 112). The Fallen start squads, two reinforcement waves and a skiff (the _d squads are the
# dark variants of the first two reinforcements and are placed with them), and the boss fight: the
# ogre (squad sq_bossbattle_boss01, member __ogre) with the Hive, snipers and their
# reinforcements, ground squads, sword knights, shriekers (members __shrieker), a dropship (with
# its enter and exit points) and the third-bounty reinforcement. Authored from the row names; the
# order is ours. Not written: the anti-camp squads and monitors, the stealth test squad, the
# damage-the-player hop-on, the upper-floor damage volume, the phogoth proximity trigger, the test
# trigger, the boss room's quarantine volume, the kill volumes, the Fallen's AI objective and the
# squad groups (the rows list no children). The AI objectives' tasks are those of The Summoning
# Pits' squads of the same names, where this version has the task; the others get none.

@activity_bundle("enc_turtle_wormway_dlc03")
bool fallen_done = false
bool boss_done = false
trigger_volume tv_start_fighting
player_trigger pt_start_figthing bind(tv_start_fighting)
squad_member sq_bossbattle_boss01__ogre
squad sq_fallen_start
squad sq_fallen_skiff
squad sq_fallen_reinf01_d
squad sq_fallen_reinf01_1_d
squad sq_fallen_reinf01_2
squad sq_fallen_reinf01_3
squad sq_fallen_reinf02_d
squad sq_fallen_reinf02_1_d
squad sq_fallen_reinf02_2
squad sq_fallen_reinf02_3
squad sq_bossbattle_boss01
squad sq_bossbattle_hive01
squad sq_bossbattle_hive02
squad sq_bossbattle_hive03
squad sq_bossbattle_hive04
squad sq_bossbattle_snipers01
squad sq_bossbattle_snipers01_1
squad sq_bossbattle_snipers02
squad sq_bossbattle_snipers03
squad sq_bossbattle_ground01
squad sq_bossbattle_ground01_1
squad sq_bossbattle_ground02
squad sq_bossbattle_ground02_1
squad sq_bossbattle_sword_knight
squad sq_bossbattle_sword_knight_1
squad sq_dropship_hive01
objective obj_boss
objective obj_bossbattle_hive_new
squad sq_bossbattle_shrieker
squad sq_bossbattle_shrieker_1
squad sq_bossbattle_shrieker_2
squad sq_bossbattle_shrieker_3
squad sq_bossbattle_snipers_reinf01
squad sq_bossbattle_snipers_reinf01_1
squad sq_bossbattle_snipers_reinf02
squad sq_bossbattle_snipers_reinf02_1
squad sq_bossbattle_reinf01_3rd
squad sq_bossbattle_reinf01_4th
squad sq_bossbattle_reinf01_2nd
squad sq_bossbattle_reinf02_1st
squad sq_bossbattle_reinf02_3rd
squad sq_bossbattle_reinf02_4th
squad sq_bossbattle_reinf03_bounty
squad sq_bossbattle_reinf03_4th
squad sq_bossbattle_reinf03_1st
squad sq_bossbattle_reinf03_3rd
squad_member sq_dropship_hive01__pilot
control_point_set cp_dropship_hive01_enter
control_point_set cp_dropship_hive01_exit
squad_member sq_fallen_skiff__pilot
control_point_set cp_skiff_fallen01_enter
control_point_set cp_skiff_fallen01_exit
c_command_script __cs
strike_turtle_dlc03_squadwait cw_0
strike_turtle_dlc03_squadwait cw_1
strike_turtle_dlc03_squadwait cw_2
strike_turtle_dlc03_squadwait cw_3
strike_turtle_dlc03_squadwait cw_4
strike_turtle_dlc03_squadwait cw_5
strike_turtle_dlc03_squadwait cw_6
strike_turtle_dlc03_squadwait cw_7
strike_turtle_dlc03_squadwait cw_8
strike_turtle_dlc03_squadwait cw_9
strike_turtle_dlc03_squadwait cw_10
strike_turtle_dlc03_squadwait cw_11
strike_turtle_dlc03_squadwait cw_12
strike_turtle_dlc03_squadwait cw_13
strike_turtle_dlc03_squadwait cw_14
strike_turtle_dlc03_squadwait cw_15
strike_turtle_dlc03_squadwait cw_16
strike_turtle_dlc03_squadwait cw_17
strike_turtle_dlc03_squadwait cw_18
strike_turtle_dlc03_squadwait cw_19
strike_turtle_dlc03_squadwait cw_20
strike_turtle_dlc03_squadwait cw_21
strike_turtle_dlc03_squadwait cw_22
strike_turtle_dlc03_squadwait cw_23
strike_turtle_dlc03_squadwait cw_24
strike_turtle_dlc03_squadwait cw_25
strike_turtle_dlc03_squadwait cw_26
strike_turtle_dlc03_squadwait cw_27
strike_turtle_dlc03_squadwait cw_28

def arm_squad(sq):
    pass

# The wait on a squad (ours, see strike_turtle_dlc03_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen_start:
        cw_0.mark()
    if sq == sq_fallen_skiff:
        cw_1.mark()
    if sq == sq_fallen_reinf01_d:
        cw_2.mark()
    if sq == sq_fallen_reinf01_1_d:
        cw_3.mark()
    if sq == sq_fallen_reinf01_2:
        cw_4.mark()
    if sq == sq_fallen_reinf01_3:
        cw_5.mark()
    if sq == sq_fallen_reinf02_d:
        cw_6.mark()
    if sq == sq_fallen_reinf02_1_d:
        cw_7.mark()
    if sq == sq_fallen_reinf02_2:
        cw_8.mark()
    if sq == sq_fallen_reinf02_3:
        cw_9.mark()
    if sq == sq_bossbattle_boss01:
        cw_10.mark()
    if sq == sq_bossbattle_shrieker:
        cw_11.mark()
    if sq == sq_bossbattle_shrieker_1:
        cw_12.mark()
    if sq == sq_bossbattle_shrieker_2:
        cw_13.mark()
    if sq == sq_bossbattle_shrieker_3:
        cw_14.mark()
    if sq == sq_bossbattle_snipers_reinf01:
        cw_15.mark()
    if sq == sq_bossbattle_snipers_reinf01_1:
        cw_16.mark()
    if sq == sq_bossbattle_snipers_reinf02:
        cw_17.mark()
    if sq == sq_bossbattle_snipers_reinf02_1:
        cw_18.mark()
    if sq == sq_bossbattle_reinf01_3rd:
        cw_19.mark()
    if sq == sq_bossbattle_reinf01_4th:
        cw_20.mark()
    if sq == sq_bossbattle_reinf01_2nd:
        cw_21.mark()
    if sq == sq_bossbattle_reinf02_1st:
        cw_22.mark()
    if sq == sq_bossbattle_reinf02_3rd:
        cw_23.mark()
    if sq == sq_bossbattle_reinf02_4th:
        cw_24.mark()
    if sq == sq_bossbattle_reinf03_bounty:
        cw_25.mark()
    if sq == sq_bossbattle_reinf03_4th:
        cw_26.mark()
    if sq == sq_bossbattle_reinf03_1st:
        cw_27.mark()
    if sq == sq_bossbattle_reinf03_3rd:
        cw_28.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen_start:
        return cw_0.gone(sq_fallen_start, "sq_fallen_start", false, "")
    if sq == sq_fallen_skiff:
        return cw_1.skip("sq_fallen_skiff")
    if sq == sq_fallen_reinf01_d:
        return cw_2.gone(sq_fallen_reinf01_d, "sq_fallen_reinf01_d", false, "")
    if sq == sq_fallen_reinf01_1_d:
        return cw_3.gone(sq_fallen_reinf01_1_d, "sq_fallen_reinf01_1_d", false, "")
    if sq == sq_fallen_reinf01_2:
        return cw_4.gone(sq_fallen_reinf01_2, "sq_fallen_reinf01_2", false, "")
    if sq == sq_fallen_reinf01_3:
        return cw_5.gone(sq_fallen_reinf01_3, "sq_fallen_reinf01_3", false, "")
    if sq == sq_fallen_reinf02_d:
        return cw_6.gone(sq_fallen_reinf02_d, "sq_fallen_reinf02_d", false, "")
    if sq == sq_fallen_reinf02_1_d:
        return cw_7.gone(sq_fallen_reinf02_1_d, "sq_fallen_reinf02_1_d", false, "")
    if sq == sq_fallen_reinf02_2:
        return cw_8.gone(sq_fallen_reinf02_2, "sq_fallen_reinf02_2", false, "")
    if sq == sq_fallen_reinf02_3:
        return cw_9.gone(sq_fallen_reinf02_3, "sq_fallen_reinf02_3", false, "")
    if sq == sq_bossbattle_boss01:
        return cw_10.gone(sq_bossbattle_boss01, "sq_bossbattle_boss01", true, "in the last fight of this world, before its end")
    if sq == sq_bossbattle_shrieker:
        return cw_11.gone(sq_bossbattle_shrieker, "sq_bossbattle_shrieker", false, "")
    if sq == sq_bossbattle_shrieker_1:
        return cw_12.gone(sq_bossbattle_shrieker_1, "sq_bossbattle_shrieker_1", false, "")
    if sq == sq_bossbattle_shrieker_2:
        return cw_13.gone(sq_bossbattle_shrieker_2, "sq_bossbattle_shrieker_2", false, "")
    if sq == sq_bossbattle_shrieker_3:
        return cw_14.gone(sq_bossbattle_shrieker_3, "sq_bossbattle_shrieker_3", false, "")
    if sq == sq_bossbattle_snipers_reinf01:
        return cw_15.gone(sq_bossbattle_snipers_reinf01, "sq_bossbattle_snipers_reinf01", false, "")
    if sq == sq_bossbattle_snipers_reinf01_1:
        return cw_16.gone(sq_bossbattle_snipers_reinf01_1, "sq_bossbattle_snipers_reinf01_1", false, "")
    if sq == sq_bossbattle_snipers_reinf02:
        return cw_17.gone(sq_bossbattle_snipers_reinf02, "sq_bossbattle_snipers_reinf02", false, "")
    if sq == sq_bossbattle_snipers_reinf02_1:
        return cw_18.gone(sq_bossbattle_snipers_reinf02_1, "sq_bossbattle_snipers_reinf02_1", false, "")
    if sq == sq_bossbattle_reinf01_3rd:
        return cw_19.gone(sq_bossbattle_reinf01_3rd, "sq_bossbattle_reinf01_3rd", false, "")
    if sq == sq_bossbattle_reinf01_4th:
        return cw_20.gone(sq_bossbattle_reinf01_4th, "sq_bossbattle_reinf01_4th", false, "")
    if sq == sq_bossbattle_reinf01_2nd:
        return cw_21.gone(sq_bossbattle_reinf01_2nd, "sq_bossbattle_reinf01_2nd", false, "")
    if sq == sq_bossbattle_reinf02_1st:
        return cw_22.gone(sq_bossbattle_reinf02_1st, "sq_bossbattle_reinf02_1st", false, "")
    if sq == sq_bossbattle_reinf02_3rd:
        return cw_23.gone(sq_bossbattle_reinf02_3rd, "sq_bossbattle_reinf02_3rd", false, "")
    if sq == sq_bossbattle_reinf02_4th:
        return cw_24.gone(sq_bossbattle_reinf02_4th, "sq_bossbattle_reinf02_4th", false, "")
    if sq == sq_bossbattle_reinf03_bounty:
        return cw_25.gone(sq_bossbattle_reinf03_bounty, "sq_bossbattle_reinf03_bounty", false, "")
    if sq == sq_bossbattle_reinf03_4th:
        return cw_26.gone(sq_bossbattle_reinf03_4th, "sq_bossbattle_reinf03_4th", false, "")
    if sq == sq_bossbattle_reinf03_1st:
        return cw_27.gone(sq_bossbattle_reinf03_1st, "sq_bossbattle_reinf03_1st", false, "")
    if sq == sq_bossbattle_reinf03_3rd:
        return cw_28.gone(sq_bossbattle_reinf03_3rd, "sq_bossbattle_reinf03_3rd", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_fallen_start, "sq_fallen_start", false, "") or held
        held = cw_2.observe(sq_fallen_reinf01_d, "sq_fallen_reinf01_d", false, "") or held
        held = cw_3.observe(sq_fallen_reinf01_1_d, "sq_fallen_reinf01_1_d", false, "") or held
        held = cw_4.observe(sq_fallen_reinf01_2, "sq_fallen_reinf01_2", false, "") or held
        held = cw_5.observe(sq_fallen_reinf01_3, "sq_fallen_reinf01_3", false, "") or held
        held = cw_6.observe(sq_fallen_reinf02_d, "sq_fallen_reinf02_d", false, "") or held
        held = cw_7.observe(sq_fallen_reinf02_1_d, "sq_fallen_reinf02_1_d", false, "") or held
        held = cw_8.observe(sq_fallen_reinf02_2, "sq_fallen_reinf02_2", false, "") or held
        held = cw_9.observe(sq_fallen_reinf02_3, "sq_fallen_reinf02_3", false, "") or held
        held = cw_10.observe(sq_bossbattle_boss01, "sq_bossbattle_boss01", true, "in the last fight of this world, before its end") or held
        held = cw_11.observe(sq_bossbattle_shrieker, "sq_bossbattle_shrieker", false, "") or held
        held = cw_12.observe(sq_bossbattle_shrieker_1, "sq_bossbattle_shrieker_1", false, "") or held
        held = cw_13.observe(sq_bossbattle_shrieker_2, "sq_bossbattle_shrieker_2", false, "") or held
        held = cw_14.observe(sq_bossbattle_shrieker_3, "sq_bossbattle_shrieker_3", false, "") or held
        held = cw_15.observe(sq_bossbattle_snipers_reinf01, "sq_bossbattle_snipers_reinf01", false, "") or held
        held = cw_16.observe(sq_bossbattle_snipers_reinf01_1, "sq_bossbattle_snipers_reinf01_1", false, "") or held
        held = cw_17.observe(sq_bossbattle_snipers_reinf02, "sq_bossbattle_snipers_reinf02", false, "") or held
        held = cw_18.observe(sq_bossbattle_snipers_reinf02_1, "sq_bossbattle_snipers_reinf02_1", false, "") or held
        held = cw_19.observe(sq_bossbattle_reinf01_3rd, "sq_bossbattle_reinf01_3rd", false, "") or held
        held = cw_20.observe(sq_bossbattle_reinf01_4th, "sq_bossbattle_reinf01_4th", false, "") or held
        held = cw_21.observe(sq_bossbattle_reinf01_2nd, "sq_bossbattle_reinf01_2nd", false, "") or held
        held = cw_22.observe(sq_bossbattle_reinf02_1st, "sq_bossbattle_reinf02_1st", false, "") or held
        held = cw_23.observe(sq_bossbattle_reinf02_3rd, "sq_bossbattle_reinf02_3rd", false, "") or held
        held = cw_24.observe(sq_bossbattle_reinf02_4th, "sq_bossbattle_reinf02_4th", false, "") or held
        held = cw_25.observe(sq_bossbattle_reinf03_bounty, "sq_bossbattle_reinf03_bounty", false, "") or held
        held = cw_26.observe(sq_bossbattle_reinf03_4th, "sq_bossbattle_reinf03_4th", false, "") or held
        held = cw_27.observe(sq_bossbattle_reinf03_1st, "sq_bossbattle_reinf03_1st", false, "") or held
        held = cw_28.observe(sq_bossbattle_reinf03_3rd, "sq_bossbattle_reinf03_3rd", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_turtle_dlc03: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending():
            if idle_after([sq_fallen_start, sq_fallen_reinf01_d, sq_fallen_reinf01_1_d, sq_fallen_reinf01_2, sq_fallen_reinf01_3, sq_fallen_reinf02_d, sq_fallen_reinf02_1_d, sq_fallen_reinf02_2, sq_fallen_reinf02_3, sq_bossbattle_boss01, sq_bossbattle_shrieker, sq_bossbattle_shrieker_1, sq_bossbattle_shrieker_2, sq_bossbattle_shrieker_3, sq_bossbattle_snipers_reinf01, sq_bossbattle_snipers_reinf01_1, sq_bossbattle_snipers_reinf02, sq_bossbattle_snipers_reinf02_1, sq_bossbattle_reinf01_3rd, sq_bossbattle_reinf01_4th, sq_bossbattle_reinf01_2nd, sq_bossbattle_reinf02_1st, sq_bossbattle_reinf02_3rd, sq_bossbattle_reinf02_4th, sq_bossbattle_reinf03_bounty, sq_bossbattle_reinf03_4th, sq_bossbattle_reinf03_1st, sq_bossbattle_reinf03_3rd], []) > 0:
                cw_0.give_up("sq_fallen_start", sq_fallen_start, false)
                cw_2.give_up("sq_fallen_reinf01_d", sq_fallen_reinf01_d, false)
                cw_3.give_up("sq_fallen_reinf01_1_d", sq_fallen_reinf01_1_d, true)
                cw_4.give_up("sq_fallen_reinf01_2", sq_fallen_reinf01_2, true)
                cw_5.give_up("sq_fallen_reinf01_3", sq_fallen_reinf01_3, false)
                cw_6.give_up("sq_fallen_reinf02_d", sq_fallen_reinf02_d, false)
                cw_7.give_up("sq_fallen_reinf02_1_d", sq_fallen_reinf02_1_d, true)
                cw_8.give_up("sq_fallen_reinf02_2", sq_fallen_reinf02_2, false)
                cw_9.give_up("sq_fallen_reinf02_3", sq_fallen_reinf02_3, true)
                cw_11.give_up("sq_bossbattle_shrieker", sq_bossbattle_shrieker, true)
                cw_12.give_up("sq_bossbattle_shrieker_1", sq_bossbattle_shrieker_1, true)
                cw_13.give_up("sq_bossbattle_shrieker_2", sq_bossbattle_shrieker_2, true)
                cw_14.give_up("sq_bossbattle_shrieker_3", sq_bossbattle_shrieker_3, true)
                cw_15.give_up("sq_bossbattle_snipers_reinf01", sq_bossbattle_snipers_reinf01, true)
                cw_16.give_up("sq_bossbattle_snipers_reinf01_1", sq_bossbattle_snipers_reinf01_1, true)
                cw_17.give_up("sq_bossbattle_snipers_reinf02", sq_bossbattle_snipers_reinf02, true)
                cw_18.give_up("sq_bossbattle_snipers_reinf02_1", sq_bossbattle_snipers_reinf02_1, true)
                cw_19.give_up("sq_bossbattle_reinf01_3rd", sq_bossbattle_reinf01_3rd, false)
                cw_20.give_up("sq_bossbattle_reinf01_4th", sq_bossbattle_reinf01_4th, false)
                cw_21.give_up("sq_bossbattle_reinf01_2nd", sq_bossbattle_reinf01_2nd, false)
                cw_22.give_up("sq_bossbattle_reinf02_1st", sq_bossbattle_reinf02_1st, false)
                cw_23.give_up("sq_bossbattle_reinf02_3rd", sq_bossbattle_reinf02_3rd, false)
                cw_24.give_up("sq_bossbattle_reinf02_4th", sq_bossbattle_reinf02_4th, false)
                cw_25.give_up("sq_bossbattle_reinf03_bounty", sq_bossbattle_reinf03_bounty, true)
                cw_26.give_up("sq_bossbattle_reinf03_4th", sq_bossbattle_reinf03_4th, false)
                cw_27.give_up("sq_bossbattle_reinf03_1st", sq_bossbattle_reinf03_1st, false)
                cw_28.give_up("sq_bossbattle_reinf03_3rd", sq_bossbattle_reinf03_3rd, false)
            elif (cw_0.met(sq_fallen_start) or cw_2.met(sq_fallen_reinf01_d) or cw_3.met(sq_fallen_reinf01_1_d) or cw_4.met(sq_fallen_reinf01_2) or cw_5.met(sq_fallen_reinf01_3) or cw_6.met(sq_fallen_reinf02_d) or cw_7.met(sq_fallen_reinf02_1_d) or cw_8.met(sq_fallen_reinf02_2) or cw_9.met(sq_fallen_reinf02_3) or cw_11.met(sq_bossbattle_shrieker) or cw_12.met(sq_bossbattle_shrieker_1) or cw_13.met(sq_bossbattle_shrieker_2) or cw_14.met(sq_bossbattle_shrieker_3) or cw_15.met(sq_bossbattle_snipers_reinf01) or cw_16.met(sq_bossbattle_snipers_reinf01_1) or cw_17.met(sq_bossbattle_snipers_reinf02) or cw_18.met(sq_bossbattle_snipers_reinf02_1) or cw_19.met(sq_bossbattle_reinf01_3rd) or cw_20.met(sq_bossbattle_reinf01_4th) or cw_21.met(sq_bossbattle_reinf01_2nd) or cw_22.met(sq_bossbattle_reinf02_1st) or cw_23.met(sq_bossbattle_reinf02_3rd) or cw_24.met(sq_bossbattle_reinf02_4th) or cw_25.met(sq_bossbattle_reinf03_bounty) or cw_26.met(sq_bossbattle_reinf03_4th) or cw_27.met(sq_bossbattle_reinf03_1st) or cw_28.met(sq_bossbattle_reinf03_3rd)) and fight_quiet([sq_fallen_start, sq_fallen_reinf01_d, sq_fallen_reinf01_1_d, sq_fallen_reinf01_2, sq_fallen_reinf01_3, sq_fallen_reinf02_d, sq_fallen_reinf02_1_d, sq_fallen_reinf02_2, sq_fallen_reinf02_3, sq_bossbattle_boss01, sq_bossbattle_shrieker, sq_bossbattle_shrieker_1, sq_bossbattle_shrieker_2, sq_bossbattle_shrieker_3, sq_bossbattle_snipers_reinf01, sq_bossbattle_snipers_reinf01_1, sq_bossbattle_snipers_reinf02, sq_bossbattle_snipers_reinf02_1, sq_bossbattle_reinf01_3rd, sq_bossbattle_reinf01_4th, sq_bossbattle_reinf01_2nd, sq_bossbattle_reinf02_1st, sq_bossbattle_reinf02_3rd, sq_bossbattle_reinf02_4th, sq_bossbattle_reinf03_bounty, sq_bossbattle_reinf03_4th, sq_bossbattle_reinf03_1st, sq_bossbattle_reinf03_3rd]):
                cw_0.leave_out("sq_fallen_start", sq_fallen_start)
                cw_2.leave_out("sq_fallen_reinf01_d", sq_fallen_reinf01_d)
                cw_3.leave_out("sq_fallen_reinf01_1_d", sq_fallen_reinf01_1_d)
                cw_4.leave_out("sq_fallen_reinf01_2", sq_fallen_reinf01_2)
                cw_5.leave_out("sq_fallen_reinf01_3", sq_fallen_reinf01_3)
                cw_6.leave_out("sq_fallen_reinf02_d", sq_fallen_reinf02_d)
                cw_7.leave_out("sq_fallen_reinf02_1_d", sq_fallen_reinf02_1_d)
                cw_8.leave_out("sq_fallen_reinf02_2", sq_fallen_reinf02_2)
                cw_9.leave_out("sq_fallen_reinf02_3", sq_fallen_reinf02_3)
                cw_11.leave_out("sq_bossbattle_shrieker", sq_bossbattle_shrieker)
                cw_12.leave_out("sq_bossbattle_shrieker_1", sq_bossbattle_shrieker_1)
                cw_13.leave_out("sq_bossbattle_shrieker_2", sq_bossbattle_shrieker_2)
                cw_14.leave_out("sq_bossbattle_shrieker_3", sq_bossbattle_shrieker_3)
                cw_15.leave_out("sq_bossbattle_snipers_reinf01", sq_bossbattle_snipers_reinf01)
                cw_16.leave_out("sq_bossbattle_snipers_reinf01_1", sq_bossbattle_snipers_reinf01_1)
                cw_17.leave_out("sq_bossbattle_snipers_reinf02", sq_bossbattle_snipers_reinf02)
                cw_18.leave_out("sq_bossbattle_snipers_reinf02_1", sq_bossbattle_snipers_reinf02_1)
                cw_19.leave_out("sq_bossbattle_reinf01_3rd", sq_bossbattle_reinf01_3rd)
                cw_20.leave_out("sq_bossbattle_reinf01_4th", sq_bossbattle_reinf01_4th)
                cw_21.leave_out("sq_bossbattle_reinf01_2nd", sq_bossbattle_reinf01_2nd)
                cw_22.leave_out("sq_bossbattle_reinf02_1st", sq_bossbattle_reinf02_1st)
                cw_23.leave_out("sq_bossbattle_reinf02_3rd", sq_bossbattle_reinf02_3rd)
                cw_24.leave_out("sq_bossbattle_reinf02_4th", sq_bossbattle_reinf02_4th)
                cw_25.leave_out("sq_bossbattle_reinf03_bounty", sq_bossbattle_reinf03_bounty)
                cw_26.leave_out("sq_bossbattle_reinf03_4th", sq_bossbattle_reinf03_4th)
                cw_27.leave_out("sq_bossbattle_reinf03_1st", sq_bossbattle_reinf03_1st)
                cw_28.leave_out("sq_bossbattle_reinf03_3rd", sq_bossbattle_reinf03_3rd)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_fallen_reinf01_1_d:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_reinf01_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_reinf02_1_d:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_reinf02_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_boss01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_shrieker:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_shrieker_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_shrieker_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_shrieker_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_snipers_reinf01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_snipers_reinf01_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_snipers_reinf02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_snipers_reinf02_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bossbattle_reinf03_bounty:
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
    if sq == sq_fallen_start:
        return cw_0.still_for()
    if sq == sq_fallen_reinf01_d:
        return cw_2.still_for()
    if sq == sq_fallen_reinf01_1_d:
        return cw_3.still_for()
    if sq == sq_fallen_reinf01_2:
        return cw_4.still_for()
    if sq == sq_fallen_reinf01_3:
        return cw_5.still_for()
    if sq == sq_fallen_reinf02_d:
        return cw_6.still_for()
    if sq == sq_fallen_reinf02_1_d:
        return cw_7.still_for()
    if sq == sq_fallen_reinf02_2:
        return cw_8.still_for()
    if sq == sq_fallen_reinf02_3:
        return cw_9.still_for()
    if sq == sq_bossbattle_boss01:
        return cw_10.still_for()
    if sq == sq_bossbattle_shrieker:
        return cw_11.still_for()
    if sq == sq_bossbattle_shrieker_1:
        return cw_12.still_for()
    if sq == sq_bossbattle_shrieker_2:
        return cw_13.still_for()
    if sq == sq_bossbattle_shrieker_3:
        return cw_14.still_for()
    if sq == sq_bossbattle_snipers_reinf01:
        return cw_15.still_for()
    if sq == sq_bossbattle_snipers_reinf01_1:
        return cw_16.still_for()
    if sq == sq_bossbattle_snipers_reinf02:
        return cw_17.still_for()
    if sq == sq_bossbattle_snipers_reinf02_1:
        return cw_18.still_for()
    if sq == sq_bossbattle_reinf01_3rd:
        return cw_19.still_for()
    if sq == sq_bossbattle_reinf01_4th:
        return cw_20.still_for()
    if sq == sq_bossbattle_reinf01_2nd:
        return cw_21.still_for()
    if sq == sq_bossbattle_reinf02_1st:
        return cw_22.still_for()
    if sq == sq_bossbattle_reinf02_3rd:
        return cw_23.still_for()
    if sq == sq_bossbattle_reinf02_4th:
        return cw_24.still_for()
    if sq == sq_bossbattle_reinf03_bounty:
        return cw_25.still_for()
    if sq == sq_bossbattle_reinf03_4th:
        return cw_26.still_for()
    if sq == sq_bossbattle_reinf03_1st:
        return cw_27.still_for()
    if sq == sq_bossbattle_reinf03_3rd:
        return cw_28.still_for()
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

def begin_fallen():
    sc_fallen.wake()

script sc_fallen():
    pt_start_figthing.reset()
    sleep_until(pt_start_figthing.is_triggered())
    sc_fly_sq_fallen_skiff.wake()
    place_squads([sq_fallen_start], [])
    sleep_until(squads_dead([sq_fallen_start, sq_fallen_skiff], []))
    fight([sq_fallen_reinf01_d, sq_fallen_reinf01_1_d, sq_fallen_reinf01_2, sq_fallen_reinf01_3], [])
    fight([sq_fallen_reinf02_d, sq_fallen_reinf02_1_d, sq_fallen_reinf02_2, sq_fallen_reinf02_3], [])
    fallen_done = true

def fallen_cleared():
    return fallen_done

def begin_boss():
    sc_boss.wake()

# The ogre with the Hive, snipers and ground squads, and the reinforcement waves one after the other while he stands. His death
# ends the fight: footage of the original has the mission complete about 5 s after it.
script sc_boss():
    sc_fly_sq_dropship_hive01.wake()
    place_squads([sq_bossbattle_snipers01_1, sq_bossbattle_snipers02, sq_bossbattle_ground01, sq_bossbattle_ground01_1, sq_bossbattle_ground02, sq_bossbattle_ground02_1, sq_bossbattle_sword_knight, sq_bossbattle_sword_knight_1], [])
    sq_bossbattle_boss01.set_objective(obj_boss)
    sq_bossbattle_boss01.set_task("0x82903A2F")
    carry_mark(sq_bossbattle_boss01)
    sq_bossbattle_boss01.place()
    sq_bossbattle_hive01.set_objective(obj_bossbattle_hive_new)
    sq_bossbattle_hive01.set_task("0xF0BD0FA3")
    sq_bossbattle_hive01.place()
    sq_bossbattle_hive02.set_objective(obj_bossbattle_hive_new)
    sq_bossbattle_hive02.set_task("0xF0BD0FA3")
    sq_bossbattle_hive02.place()
    sq_bossbattle_hive03.set_objective(obj_bossbattle_hive_new)
    sq_bossbattle_hive03.set_task("0x9C9F9DAB")
    sq_bossbattle_hive03.place()
    sq_bossbattle_hive04.set_objective(obj_bossbattle_hive_new)
    sq_bossbattle_hive04.set_task("0x9C9F9DAB")
    sq_bossbattle_hive04.place()
    sq_bossbattle_snipers01.set_objective(obj_bossbattle_hive_new)
    sq_bossbattle_snipers01.set_task("0x18A8066A")
    sq_bossbattle_snipers01.place()
    sq_bossbattle_snipers03.set_objective(obj_bossbattle_hive_new)
    sq_bossbattle_snipers03.set_task("0xA70B5572")
    sq_bossbattle_snipers03.place()
    sc_boss_waves.wake()
    wait_fall(sq_bossbattle_boss01__ogre)
    sleep_until(squads_dead([sq_bossbattle_boss01], []))
    boss_done = true

script sc_boss_waves():
    if not boss_done:
        place_squads([sq_bossbattle_shrieker, sq_bossbattle_shrieker_1, sq_bossbattle_shrieker_2, sq_bossbattle_shrieker_3, sq_bossbattle_snipers_reinf01_1, sq_bossbattle_snipers_reinf02, sq_bossbattle_snipers_reinf02_1], [])
        sq_bossbattle_snipers_reinf01.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_snipers_reinf01.set_task("0x2BEB3C63")
        carry_mark(sq_bossbattle_snipers_reinf01)
        sq_bossbattle_snipers_reinf01.place()
        sleep_until(squads_dead([sq_bossbattle_shrieker, sq_bossbattle_shrieker_1, sq_bossbattle_shrieker_2, sq_bossbattle_shrieker_3, sq_bossbattle_snipers_reinf01, sq_bossbattle_snipers_reinf01_1, sq_bossbattle_snipers_reinf02, sq_bossbattle_snipers_reinf02_1], []) or boss_done)
    if not boss_done:
        sq_bossbattle_reinf01_3rd.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_reinf01_3rd.set_task("0xC2507157")
        carry_mark(sq_bossbattle_reinf01_3rd)
        sq_bossbattle_reinf01_3rd.place()
        sq_bossbattle_reinf01_4th.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_reinf01_4th.set_task("0xC2507157")
        carry_mark(sq_bossbattle_reinf01_4th)
        sq_bossbattle_reinf01_4th.place()
        sq_bossbattle_reinf01_2nd.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_reinf01_2nd.set_task("0xA098B5FA")
        carry_mark(sq_bossbattle_reinf01_2nd)
        sq_bossbattle_reinf01_2nd.place()
        sleep_until(squads_dead([sq_bossbattle_reinf01_3rd, sq_bossbattle_reinf01_4th, sq_bossbattle_reinf01_2nd], []) or boss_done)
    if not boss_done:
        place_squads([sq_bossbattle_reinf02_1st], [])
        sq_bossbattle_reinf02_3rd.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_reinf02_3rd.set_task("0xA098B5F9")
        carry_mark(sq_bossbattle_reinf02_3rd)
        sq_bossbattle_reinf02_3rd.place()
        sq_bossbattle_reinf02_4th.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_reinf02_4th.set_task("0xA098B5F9")
        carry_mark(sq_bossbattle_reinf02_4th)
        sq_bossbattle_reinf02_4th.place()
        sleep_until(squads_dead([sq_bossbattle_reinf02_1st, sq_bossbattle_reinf02_3rd, sq_bossbattle_reinf02_4th], []) or boss_done)
    if not boss_done:
        place_squads([sq_bossbattle_reinf03_bounty, sq_bossbattle_reinf03_1st], [])
        sq_bossbattle_reinf03_4th.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_reinf03_4th.set_task("0xA098B5F8")
        carry_mark(sq_bossbattle_reinf03_4th)
        sq_bossbattle_reinf03_4th.place()
        sq_bossbattle_reinf03_3rd.set_objective(obj_bossbattle_hive_new)
        sq_bossbattle_reinf03_3rd.set_task("0xA098B5F8")
        carry_mark(sq_bossbattle_reinf03_3rd)
        sq_bossbattle_reinf03_3rd.place()
        sleep_until(squads_dead([sq_bossbattle_reinf03_bounty, sq_bossbattle_reinf03_4th, sq_bossbattle_reinf03_1st, sq_bossbattle_reinf03_3rd], []) or boss_done)

def boss_cleared():
    return boss_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_dropship_hive01():
    carry_mark(sq_dropship_hive01)
    sq_dropship_hive01__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_dropship_hive01_enter, 0)
    __cs.ability("dropship", "enter_1")
    __cs.move_to(cp_dropship_hive01_enter, 1, true)
    sq_dropship_hive01__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_hive01__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.move_to(cp_dropship_hive01_exit, 0, false)
    __cs.move_to(cp_dropship_hive01_exit, 1, false)
    __cs.ability("dropship", "exit_1")
    sq_dropship_hive01__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_hive01__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_hive01__pilot.remove()

script sc_fly_sq_fallen_skiff():
    carry_mark(sq_fallen_skiff)
    sq_fallen_skiff__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_skiff_fallen01_enter, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cp_skiff_fallen01_enter, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_fallen_skiff__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_skiff__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cp_skiff_fallen01_exit, 0, false)
    __cs.move_to(cp_skiff_fallen01_exit, 1, false)
    __cs.ability("dropship", "exit_25")
    sq_fallen_skiff__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_fallen_skiff__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_fallen_skiff__pilot.remove()
