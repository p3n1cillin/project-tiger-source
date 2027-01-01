# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_mutt\mission_mutt\bundle_eff29b22.es
#
# The tomb: the bundle 0xeff29b22 (slice set 152; no name found for it). Written: its 46 squads,
# in the groups the phases place (the duct squads, the elevator squads, the chamber squads, the
# three Iron Lord squads, the three waves of adds and the escape squads, among them the array of
# five escape infantry squads), in the order of the names, and the four axe artifact objects.
# Which phase each group belongs to and that the groups are waited on are ours. Not written: the
# doors, the signal flare, the urns, the Siva objects, the lights, the console screen and the
# escape audio, the triggers but for the hallway's (seraph_giant_door2_trigger, a moment of the
# voice lines) and the six objectives: nothing says what places them.

@activity_bundle(0xeff29b22)
bool hvac_done = false
bool chamber_done = false
bool boss_done = false
bool escape_done = false
object axe_artifact_object
object axe_artifact2_object
object axe_artifact3_object
object axe_artifact4_object
static_array<object, 6> urn_object
trigger_volume seraph_giant_door2_volume
player_trigger seraph_giant_door2_trigger bind(seraph_giant_door2_volume)
sequence iron_lord1_intro_aoe_sequence
sequence iron_lord2_intro_aoe_sequence
sequence iron_lord3_intro_aoe_sequence
sequence fallen_wave1_spawn_sequence
sequence fallen_wave2_spawn_sequence
sequence fallen_wave3_spawn_sequence
sequence siva_chamber_explode_windup_sequence
sequence siva_chamber_explode_sequence
squad hvac_dropdown_inf01_squad
squad hvac_midlevel_inf01_squad
squad hvac_midlevel_inf02_squad
squad hvac_defence_front01_squad
squad hvac_defence_front02_squad
squad hvac_defence_anchor01_squad
squad elevator_dummy01_squad
squad elevator_dummy02_squad
squad elevator_left_top01_squad
squad elevator_left_mid01_squad
squad elevator_left_mid02_squad
squad elevator_left_lower01_squad
squad elevator_left_bottom01_squad
squad elevator_right_top01_squad
squad elevator_anchor01_squad
squad elevator_back_reinf01a_squad
squad elevator_back_reinf01b_squad
squad chamber_front_lower01_squad
squad chamber_front_upper01_squad
squad chamber_interior_mid01_squad
squad chamber_interior_upper01_squad
squad chamber_bridge_front01_squad
squad chamber_bridge_back01_squad
squad chamber_door_inf01_squad
squad chamber_door_anchor01_squad
squad tomb_iron_lord1_squad
squad tomb_wave1_infantry1_squad
squad tomb_wave1_infantry2_squad
squad tomb_wave1_infantry3_squad
squad tomb_iron_lord2_squad
squad tomb_iron_lord3_squad
squad tomb_wave2_infantry1_squad
squad tomb_wave2_infantry2_squad
squad tomb_wave2_infantry3_squad
squad tomb_wave3_infantry1_squad
squad tomb_wave3_infantry2_squad
squad tomb_wave3_infantry3_squad
squad tomb_wave3_infantry4_squad
squad tomb_wave3_infantry5_squad
squad escape_initial01_squad
squad escape_initial02_squad
static_array<squad, 5> escape_inf_squad
mission_mutt_interact mutt_tomb_start_destruct_placement
mission_mutt_squadwait cw_0
mission_mutt_squadwait cw_1
mission_mutt_squadwait cw_2
mission_mutt_squadwait cw_3
mission_mutt_squadwait cw_4
mission_mutt_squadwait cw_5
mission_mutt_squadwait cw_6
mission_mutt_squadwait cw_7
mission_mutt_squadwait cw_8
mission_mutt_squadwait cw_9
mission_mutt_squadwait cw_10
mission_mutt_squadwait cw_11
mission_mutt_squadwait cw_12
mission_mutt_squadwait cw_13
mission_mutt_squadwait cw_14
mission_mutt_squadwait cw_15
mission_mutt_squadwait cw_16
mission_mutt_squadwait cw_17
mission_mutt_squadwait cw_18
mission_mutt_squadwait cw_19
mission_mutt_squadwait cw_20
mission_mutt_squadwait cw_21
mission_mutt_squadwait cw_22
mission_mutt_squadwait cw_23
mission_mutt_squadwait cw_24
mission_mutt_squadwait cw_25
mission_mutt_squadwait cw_26
mission_mutt_squadwait cw_27
mission_mutt_squadwait cw_28
mission_mutt_squadwait cw_29
mission_mutt_squadwait cw_30
mission_mutt_squadwait cw_31
mission_mutt_squadwait cw_32

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_mutt_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == hvac_dropdown_inf01_squad:
        cw_0.mark()
    if sq == hvac_midlevel_inf01_squad:
        cw_1.mark()
    if sq == hvac_midlevel_inf02_squad:
        cw_2.mark()
    if sq == hvac_defence_front01_squad:
        cw_3.mark()
    if sq == hvac_defence_front02_squad:
        cw_4.mark()
    if sq == hvac_defence_anchor01_squad:
        cw_5.mark()
    if sq == chamber_interior_mid01_squad:
        cw_6.mark()
    if sq == chamber_interior_upper01_squad:
        cw_7.mark()
    if sq == chamber_bridge_front01_squad:
        cw_8.mark()
    if sq == chamber_bridge_back01_squad:
        cw_9.mark()
    if sq == chamber_door_inf01_squad:
        cw_10.mark()
    if sq == chamber_door_anchor01_squad:
        cw_11.mark()
    if sq == tomb_iron_lord1_squad:
        cw_12.mark()
    if sq == tomb_wave1_infantry1_squad:
        cw_13.mark()
    if sq == tomb_wave1_infantry2_squad:
        cw_14.mark()
    if sq == tomb_wave1_infantry3_squad:
        cw_15.mark()
    if sq == tomb_wave2_infantry1_squad:
        cw_16.mark()
    if sq == tomb_wave2_infantry2_squad:
        cw_17.mark()
    if sq == tomb_wave2_infantry3_squad:
        cw_18.mark()
    if sq == tomb_iron_lord2_squad:
        cw_19.mark()
    if sq == tomb_iron_lord3_squad:
        cw_20.mark()
    if sq == tomb_wave3_infantry1_squad:
        cw_21.mark()
    if sq == tomb_wave3_infantry2_squad:
        cw_22.mark()
    if sq == tomb_wave3_infantry3_squad:
        cw_23.mark()
    if sq == tomb_wave3_infantry4_squad:
        cw_24.mark()
    if sq == tomb_wave3_infantry5_squad:
        cw_25.mark()
    if sq == escape_initial01_squad:
        cw_26.mark()
    if sq == escape_initial02_squad:
        cw_27.mark()
    if sq == escape_inf_squad[0]:
        cw_28.mark()
    if sq == escape_inf_squad[1]:
        cw_29.mark()
    if sq == escape_inf_squad[2]:
        cw_30.mark()
    if sq == escape_inf_squad[3]:
        cw_31.mark()
    if sq == escape_inf_squad[4]:
        cw_32.mark()
    pass

def squad_gone(sq):
    if sq == hvac_dropdown_inf01_squad:
        return cw_0.gone(hvac_dropdown_inf01_squad, "hvac_dropdown_inf01_squad", false, "")
    if sq == hvac_midlevel_inf01_squad:
        return cw_1.gone(hvac_midlevel_inf01_squad, "hvac_midlevel_inf01_squad", false, "")
    if sq == hvac_midlevel_inf02_squad:
        return cw_2.gone(hvac_midlevel_inf02_squad, "hvac_midlevel_inf02_squad", false, "")
    if sq == hvac_defence_front01_squad:
        return cw_3.gone(hvac_defence_front01_squad, "hvac_defence_front01_squad", false, "")
    if sq == hvac_defence_front02_squad:
        return cw_4.gone(hvac_defence_front02_squad, "hvac_defence_front02_squad", false, "")
    if sq == hvac_defence_anchor01_squad:
        return cw_5.gone(hvac_defence_anchor01_squad, "hvac_defence_anchor01_squad", false, "")
    if sq == chamber_interior_mid01_squad:
        return cw_6.gone(chamber_interior_mid01_squad, "chamber_interior_mid01_squad", false, "")
    if sq == chamber_interior_upper01_squad:
        return cw_7.gone(chamber_interior_upper01_squad, "chamber_interior_upper01_squad", false, "")
    if sq == chamber_bridge_front01_squad:
        return cw_8.gone(chamber_bridge_front01_squad, "chamber_bridge_front01_squad", false, "")
    if sq == chamber_bridge_back01_squad:
        return cw_9.gone(chamber_bridge_back01_squad, "chamber_bridge_back01_squad", false, "")
    if sq == chamber_door_inf01_squad:
        return cw_10.gone(chamber_door_inf01_squad, "chamber_door_inf01_squad", false, "")
    if sq == chamber_door_anchor01_squad:
        return cw_11.gone(chamber_door_anchor01_squad, "chamber_door_anchor01_squad", false, "")
    if sq == tomb_iron_lord1_squad:
        return cw_12.gone(tomb_iron_lord1_squad, "tomb_iron_lord1_squad", false, "")
    if sq == tomb_wave1_infantry1_squad:
        return cw_13.gone(tomb_wave1_infantry1_squad, "tomb_wave1_infantry1_squad", false, "")
    if sq == tomb_wave1_infantry2_squad:
        return cw_14.gone(tomb_wave1_infantry2_squad, "tomb_wave1_infantry2_squad", false, "")
    if sq == tomb_wave1_infantry3_squad:
        return cw_15.gone(tomb_wave1_infantry3_squad, "tomb_wave1_infantry3_squad", false, "")
    if sq == tomb_wave2_infantry1_squad:
        return cw_16.gone(tomb_wave2_infantry1_squad, "tomb_wave2_infantry1_squad", false, "")
    if sq == tomb_wave2_infantry2_squad:
        return cw_17.gone(tomb_wave2_infantry2_squad, "tomb_wave2_infantry2_squad", false, "")
    if sq == tomb_wave2_infantry3_squad:
        return cw_18.gone(tomb_wave2_infantry3_squad, "tomb_wave2_infantry3_squad", false, "")
    if sq == tomb_iron_lord2_squad:
        return cw_19.gone(tomb_iron_lord2_squad, "tomb_iron_lord2_squad", false, "")
    if sq == tomb_iron_lord3_squad:
        return cw_20.gone(tomb_iron_lord3_squad, "tomb_iron_lord3_squad", false, "")
    if sq == tomb_wave3_infantry1_squad:
        return cw_21.gone(tomb_wave3_infantry1_squad, "tomb_wave3_infantry1_squad", false, "")
    if sq == tomb_wave3_infantry2_squad:
        return cw_22.gone(tomb_wave3_infantry2_squad, "tomb_wave3_infantry2_squad", false, "")
    if sq == tomb_wave3_infantry3_squad:
        return cw_23.gone(tomb_wave3_infantry3_squad, "tomb_wave3_infantry3_squad", false, "")
    if sq == tomb_wave3_infantry4_squad:
        return cw_24.gone(tomb_wave3_infantry4_squad, "tomb_wave3_infantry4_squad", false, "")
    if sq == tomb_wave3_infantry5_squad:
        return cw_25.gone(tomb_wave3_infantry5_squad, "tomb_wave3_infantry5_squad", false, "")
    if sq == escape_initial01_squad:
        return cw_26.gone(escape_initial01_squad, "escape_initial01_squad", true, "in the last fight of this world, before its end")
    if sq == escape_initial02_squad:
        return cw_27.gone(escape_initial02_squad, "escape_initial02_squad", true, "in the last fight of this world, before its end")
    if sq == escape_inf_squad[0]:
        return cw_28.gone(escape_inf_squad[0], "escape_inf_squad[0]", true, "in the last fight of this world, before its end")
    if sq == escape_inf_squad[1]:
        return cw_29.gone(escape_inf_squad[1], "escape_inf_squad[1]", true, "in the last fight of this world, before its end")
    if sq == escape_inf_squad[2]:
        return cw_30.gone(escape_inf_squad[2], "escape_inf_squad[2]", true, "in the last fight of this world, before its end")
    if sq == escape_inf_squad[3]:
        return cw_31.gone(escape_inf_squad[3], "escape_inf_squad[3]", true, "in the last fight of this world, before its end")
    if sq == escape_inf_squad[4]:
        return cw_32.gone(escape_inf_squad[4], "escape_inf_squad[4]", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(hvac_dropdown_inf01_squad, "hvac_dropdown_inf01_squad", false, "") or held
        held = cw_1.observe(hvac_midlevel_inf01_squad, "hvac_midlevel_inf01_squad", false, "") or held
        held = cw_2.observe(hvac_midlevel_inf02_squad, "hvac_midlevel_inf02_squad", false, "") or held
        held = cw_3.observe(hvac_defence_front01_squad, "hvac_defence_front01_squad", false, "") or held
        held = cw_4.observe(hvac_defence_front02_squad, "hvac_defence_front02_squad", false, "") or held
        held = cw_5.observe(hvac_defence_anchor01_squad, "hvac_defence_anchor01_squad", false, "") or held
        held = cw_6.observe(chamber_interior_mid01_squad, "chamber_interior_mid01_squad", false, "") or held
        held = cw_7.observe(chamber_interior_upper01_squad, "chamber_interior_upper01_squad", false, "") or held
        held = cw_8.observe(chamber_bridge_front01_squad, "chamber_bridge_front01_squad", false, "") or held
        held = cw_9.observe(chamber_bridge_back01_squad, "chamber_bridge_back01_squad", false, "") or held
        held = cw_10.observe(chamber_door_inf01_squad, "chamber_door_inf01_squad", false, "") or held
        held = cw_11.observe(chamber_door_anchor01_squad, "chamber_door_anchor01_squad", false, "") or held
        held = cw_12.observe(tomb_iron_lord1_squad, "tomb_iron_lord1_squad", false, "") or held
        held = cw_13.observe(tomb_wave1_infantry1_squad, "tomb_wave1_infantry1_squad", false, "") or held
        held = cw_14.observe(tomb_wave1_infantry2_squad, "tomb_wave1_infantry2_squad", false, "") or held
        held = cw_15.observe(tomb_wave1_infantry3_squad, "tomb_wave1_infantry3_squad", false, "") or held
        held = cw_16.observe(tomb_wave2_infantry1_squad, "tomb_wave2_infantry1_squad", false, "") or held
        held = cw_17.observe(tomb_wave2_infantry2_squad, "tomb_wave2_infantry2_squad", false, "") or held
        held = cw_18.observe(tomb_wave2_infantry3_squad, "tomb_wave2_infantry3_squad", false, "") or held
        held = cw_19.observe(tomb_iron_lord2_squad, "tomb_iron_lord2_squad", false, "") or held
        held = cw_20.observe(tomb_iron_lord3_squad, "tomb_iron_lord3_squad", false, "") or held
        held = cw_21.observe(tomb_wave3_infantry1_squad, "tomb_wave3_infantry1_squad", false, "") or held
        held = cw_22.observe(tomb_wave3_infantry2_squad, "tomb_wave3_infantry2_squad", false, "") or held
        held = cw_23.observe(tomb_wave3_infantry3_squad, "tomb_wave3_infantry3_squad", false, "") or held
        held = cw_24.observe(tomb_wave3_infantry4_squad, "tomb_wave3_infantry4_squad", false, "") or held
        held = cw_25.observe(tomb_wave3_infantry5_squad, "tomb_wave3_infantry5_squad", false, "") or held
        held = cw_26.observe(escape_initial01_squad, "escape_initial01_squad", true, "in the last fight of this world, before its end") or held
        held = cw_27.observe(escape_initial02_squad, "escape_initial02_squad", true, "in the last fight of this world, before its end") or held
        held = cw_28.observe(escape_inf_squad[0], "escape_inf_squad[0]", true, "in the last fight of this world, before its end") or held
        held = cw_29.observe(escape_inf_squad[1], "escape_inf_squad[1]", true, "in the last fight of this world, before its end") or held
        held = cw_30.observe(escape_inf_squad[2], "escape_inf_squad[2]", true, "in the last fight of this world, before its end") or held
        held = cw_31.observe(escape_inf_squad[3], "escape_inf_squad[3]", true, "in the last fight of this world, before its end") or held
        held = cw_32.observe(escape_inf_squad[4], "escape_inf_squad[4]", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_mutt: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending():
            if idle_after([hvac_dropdown_inf01_squad, hvac_midlevel_inf01_squad, hvac_midlevel_inf02_squad, hvac_defence_front01_squad, hvac_defence_front02_squad, hvac_defence_anchor01_squad, chamber_interior_mid01_squad, chamber_interior_upper01_squad, chamber_bridge_front01_squad, chamber_bridge_back01_squad, chamber_door_inf01_squad, chamber_door_anchor01_squad, tomb_iron_lord1_squad, tomb_wave1_infantry1_squad, tomb_wave1_infantry2_squad, tomb_wave1_infantry3_squad, tomb_wave2_infantry1_squad, tomb_wave2_infantry2_squad, tomb_wave2_infantry3_squad, tomb_iron_lord2_squad, tomb_iron_lord3_squad, tomb_wave3_infantry1_squad, tomb_wave3_infantry2_squad, tomb_wave3_infantry3_squad, tomb_wave3_infantry4_squad, tomb_wave3_infantry5_squad, escape_initial01_squad, escape_initial02_squad, escape_inf_squad[0], escape_inf_squad[1], escape_inf_squad[2], escape_inf_squad[3], escape_inf_squad[4]], []) > 0:
                cw_0.give_up("hvac_dropdown_inf01_squad", hvac_dropdown_inf01_squad, false)
                cw_1.give_up("hvac_midlevel_inf01_squad", hvac_midlevel_inf01_squad, false)
                cw_2.give_up("hvac_midlevel_inf02_squad", hvac_midlevel_inf02_squad, true)
                cw_3.give_up("hvac_defence_front01_squad", hvac_defence_front01_squad, true)
                cw_4.give_up("hvac_defence_front02_squad", hvac_defence_front02_squad, true)
                cw_5.give_up("hvac_defence_anchor01_squad", hvac_defence_anchor01_squad, true)
                cw_6.give_up("chamber_interior_mid01_squad", chamber_interior_mid01_squad, false)
                cw_7.give_up("chamber_interior_upper01_squad", chamber_interior_upper01_squad, true)
                cw_8.give_up("chamber_bridge_front01_squad", chamber_bridge_front01_squad, true)
                cw_9.give_up("chamber_bridge_back01_squad", chamber_bridge_back01_squad, true)
                cw_10.give_up("chamber_door_inf01_squad", chamber_door_inf01_squad, true)
                cw_11.give_up("chamber_door_anchor01_squad", chamber_door_anchor01_squad, true)
                cw_12.give_up("tomb_iron_lord1_squad", tomb_iron_lord1_squad, true)
                cw_13.give_up("tomb_wave1_infantry1_squad", tomb_wave1_infantry1_squad, true)
                cw_14.give_up("tomb_wave1_infantry2_squad", tomb_wave1_infantry2_squad, true)
                cw_15.give_up("tomb_wave1_infantry3_squad", tomb_wave1_infantry3_squad, false)
                cw_16.give_up("tomb_wave2_infantry1_squad", tomb_wave2_infantry1_squad, true)
                cw_17.give_up("tomb_wave2_infantry2_squad", tomb_wave2_infantry2_squad, true)
                cw_18.give_up("tomb_wave2_infantry3_squad", tomb_wave2_infantry3_squad, true)
                cw_19.give_up("tomb_iron_lord2_squad", tomb_iron_lord2_squad, true)
                cw_20.give_up("tomb_iron_lord3_squad", tomb_iron_lord3_squad, true)
                cw_21.give_up("tomb_wave3_infantry1_squad", tomb_wave3_infantry1_squad, true)
                cw_22.give_up("tomb_wave3_infantry2_squad", tomb_wave3_infantry2_squad, true)
                cw_23.give_up("tomb_wave3_infantry3_squad", tomb_wave3_infantry3_squad, true)
                cw_24.give_up("tomb_wave3_infantry4_squad", tomb_wave3_infantry4_squad, true)
                cw_25.give_up("tomb_wave3_infantry5_squad", tomb_wave3_infantry5_squad, true)
                cw_26.give_up("escape_initial01_squad", escape_initial01_squad, false)
                cw_27.give_up("escape_initial02_squad", escape_initial02_squad, true)
                cw_28.give_up("escape_inf_squad[0]", escape_inf_squad[0], false)
                cw_29.give_up("escape_inf_squad[1]", escape_inf_squad[1], true)
                cw_30.give_up("escape_inf_squad[2]", escape_inf_squad[2], false)
                cw_31.give_up("escape_inf_squad[3]", escape_inf_squad[3], true)
                cw_32.give_up("escape_inf_squad[4]", escape_inf_squad[4], true)
            elif (cw_0.met(hvac_dropdown_inf01_squad) or cw_1.met(hvac_midlevel_inf01_squad) or cw_2.met(hvac_midlevel_inf02_squad) or cw_3.met(hvac_defence_front01_squad) or cw_4.met(hvac_defence_front02_squad) or cw_5.met(hvac_defence_anchor01_squad) or cw_6.met(chamber_interior_mid01_squad) or cw_7.met(chamber_interior_upper01_squad) or cw_8.met(chamber_bridge_front01_squad) or cw_9.met(chamber_bridge_back01_squad) or cw_10.met(chamber_door_inf01_squad) or cw_11.met(chamber_door_anchor01_squad) or cw_12.met(tomb_iron_lord1_squad) or cw_13.met(tomb_wave1_infantry1_squad) or cw_14.met(tomb_wave1_infantry2_squad) or cw_15.met(tomb_wave1_infantry3_squad) or cw_16.met(tomb_wave2_infantry1_squad) or cw_17.met(tomb_wave2_infantry2_squad) or cw_18.met(tomb_wave2_infantry3_squad) or cw_19.met(tomb_iron_lord2_squad) or cw_20.met(tomb_iron_lord3_squad) or cw_21.met(tomb_wave3_infantry1_squad) or cw_22.met(tomb_wave3_infantry2_squad) or cw_23.met(tomb_wave3_infantry3_squad) or cw_24.met(tomb_wave3_infantry4_squad) or cw_25.met(tomb_wave3_infantry5_squad) or cw_26.met(escape_initial01_squad) or cw_27.met(escape_initial02_squad) or cw_28.met(escape_inf_squad[0]) or cw_29.met(escape_inf_squad[1]) or cw_30.met(escape_inf_squad[2]) or cw_31.met(escape_inf_squad[3]) or cw_32.met(escape_inf_squad[4])) and fight_quiet([hvac_dropdown_inf01_squad, hvac_midlevel_inf01_squad, hvac_midlevel_inf02_squad, hvac_defence_front01_squad, hvac_defence_front02_squad, hvac_defence_anchor01_squad, chamber_interior_mid01_squad, chamber_interior_upper01_squad, chamber_bridge_front01_squad, chamber_bridge_back01_squad, chamber_door_inf01_squad, chamber_door_anchor01_squad, tomb_iron_lord1_squad, tomb_wave1_infantry1_squad, tomb_wave1_infantry2_squad, tomb_wave1_infantry3_squad, tomb_wave2_infantry1_squad, tomb_wave2_infantry2_squad, tomb_wave2_infantry3_squad, tomb_iron_lord2_squad, tomb_iron_lord3_squad, tomb_wave3_infantry1_squad, tomb_wave3_infantry2_squad, tomb_wave3_infantry3_squad, tomb_wave3_infantry4_squad, tomb_wave3_infantry5_squad, escape_initial01_squad, escape_initial02_squad, escape_inf_squad[0], escape_inf_squad[1], escape_inf_squad[2], escape_inf_squad[3], escape_inf_squad[4]]):
                cw_0.leave_out("hvac_dropdown_inf01_squad", hvac_dropdown_inf01_squad)
                cw_1.leave_out("hvac_midlevel_inf01_squad", hvac_midlevel_inf01_squad)
                cw_2.leave_out("hvac_midlevel_inf02_squad", hvac_midlevel_inf02_squad)
                cw_3.leave_out("hvac_defence_front01_squad", hvac_defence_front01_squad)
                cw_4.leave_out("hvac_defence_front02_squad", hvac_defence_front02_squad)
                cw_5.leave_out("hvac_defence_anchor01_squad", hvac_defence_anchor01_squad)
                cw_6.leave_out("chamber_interior_mid01_squad", chamber_interior_mid01_squad)
                cw_7.leave_out("chamber_interior_upper01_squad", chamber_interior_upper01_squad)
                cw_8.leave_out("chamber_bridge_front01_squad", chamber_bridge_front01_squad)
                cw_9.leave_out("chamber_bridge_back01_squad", chamber_bridge_back01_squad)
                cw_10.leave_out("chamber_door_inf01_squad", chamber_door_inf01_squad)
                cw_11.leave_out("chamber_door_anchor01_squad", chamber_door_anchor01_squad)
                cw_12.leave_out("tomb_iron_lord1_squad", tomb_iron_lord1_squad)
                cw_13.leave_out("tomb_wave1_infantry1_squad", tomb_wave1_infantry1_squad)
                cw_14.leave_out("tomb_wave1_infantry2_squad", tomb_wave1_infantry2_squad)
                cw_15.leave_out("tomb_wave1_infantry3_squad", tomb_wave1_infantry3_squad)
                cw_16.leave_out("tomb_wave2_infantry1_squad", tomb_wave2_infantry1_squad)
                cw_17.leave_out("tomb_wave2_infantry2_squad", tomb_wave2_infantry2_squad)
                cw_18.leave_out("tomb_wave2_infantry3_squad", tomb_wave2_infantry3_squad)
                cw_19.leave_out("tomb_iron_lord2_squad", tomb_iron_lord2_squad)
                cw_20.leave_out("tomb_iron_lord3_squad", tomb_iron_lord3_squad)
                cw_21.leave_out("tomb_wave3_infantry1_squad", tomb_wave3_infantry1_squad)
                cw_22.leave_out("tomb_wave3_infantry2_squad", tomb_wave3_infantry2_squad)
                cw_23.leave_out("tomb_wave3_infantry3_squad", tomb_wave3_infantry3_squad)
                cw_24.leave_out("tomb_wave3_infantry4_squad", tomb_wave3_infantry4_squad)
                cw_25.leave_out("tomb_wave3_infantry5_squad", tomb_wave3_infantry5_squad)
                cw_26.leave_out("escape_initial01_squad", escape_initial01_squad)
                cw_27.leave_out("escape_initial02_squad", escape_initial02_squad)
                cw_28.leave_out("escape_inf_squad[0]", escape_inf_squad[0])
                cw_29.leave_out("escape_inf_squad[1]", escape_inf_squad[1])
                cw_30.leave_out("escape_inf_squad[2]", escape_inf_squad[2])
                cw_31.leave_out("escape_inf_squad[3]", escape_inf_squad[3])
                cw_32.leave_out("escape_inf_squad[4]", escape_inf_squad[4])

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == hvac_midlevel_inf02_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hvac_defence_front01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hvac_defence_front02_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hvac_defence_anchor01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == chamber_interior_upper01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == chamber_bridge_front01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == chamber_bridge_back01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == chamber_door_inf01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == chamber_door_anchor01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_iron_lord1_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave1_infantry1_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave1_infantry2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave2_infantry1_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave2_infantry2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave2_infantry3_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_iron_lord2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_iron_lord3_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave3_infantry1_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave3_infantry2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave3_infantry3_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave3_infantry4_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == tomb_wave3_infantry5_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == escape_initial02_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == escape_inf_squad[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == escape_inf_squad[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == escape_inf_squad[4]:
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
    if sq == hvac_dropdown_inf01_squad:
        return cw_0.still_for()
    if sq == hvac_midlevel_inf01_squad:
        return cw_1.still_for()
    if sq == hvac_midlevel_inf02_squad:
        return cw_2.still_for()
    if sq == hvac_defence_front01_squad:
        return cw_3.still_for()
    if sq == hvac_defence_front02_squad:
        return cw_4.still_for()
    if sq == hvac_defence_anchor01_squad:
        return cw_5.still_for()
    if sq == chamber_interior_mid01_squad:
        return cw_6.still_for()
    if sq == chamber_interior_upper01_squad:
        return cw_7.still_for()
    if sq == chamber_bridge_front01_squad:
        return cw_8.still_for()
    if sq == chamber_bridge_back01_squad:
        return cw_9.still_for()
    if sq == chamber_door_inf01_squad:
        return cw_10.still_for()
    if sq == chamber_door_anchor01_squad:
        return cw_11.still_for()
    if sq == tomb_iron_lord1_squad:
        return cw_12.still_for()
    if sq == tomb_wave1_infantry1_squad:
        return cw_13.still_for()
    if sq == tomb_wave1_infantry2_squad:
        return cw_14.still_for()
    if sq == tomb_wave1_infantry3_squad:
        return cw_15.still_for()
    if sq == tomb_wave2_infantry1_squad:
        return cw_16.still_for()
    if sq == tomb_wave2_infantry2_squad:
        return cw_17.still_for()
    if sq == tomb_wave2_infantry3_squad:
        return cw_18.still_for()
    if sq == tomb_iron_lord2_squad:
        return cw_19.still_for()
    if sq == tomb_iron_lord3_squad:
        return cw_20.still_for()
    if sq == tomb_wave3_infantry1_squad:
        return cw_21.still_for()
    if sq == tomb_wave3_infantry2_squad:
        return cw_22.still_for()
    if sq == tomb_wave3_infantry3_squad:
        return cw_23.still_for()
    if sq == tomb_wave3_infantry4_squad:
        return cw_24.still_for()
    if sq == tomb_wave3_infantry5_squad:
        return cw_25.still_for()
    if sq == escape_initial01_squad:
        return cw_26.still_for()
    if sq == escape_initial02_squad:
        return cw_27.still_for()
    if sq == escape_inf_squad[0]:
        return cw_28.still_for()
    if sq == escape_inf_squad[1]:
        return cw_29.still_for()
    if sq == escape_inf_squad[2]:
        return cw_30.still_for()
    if sq == escape_inf_squad[3]:
        return cw_31.still_for()
    if sq == escape_inf_squad[4]:
        return cw_32.still_for()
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

def arm_console():
    mutt_tomb_start_destruct_placement.arm()

def console_used():
    return mutt_tomb_start_destruct_placement.used()

def disarm_console():
    mutt_tomb_start_destruct_placement.disarm()

# The client says who holds an axe only when it is made as one that can be carried. The six urns light a burnt-out axe again: without
# them the Iron Lords cannot be hurt once every axe is used.
def arm_axes():
    for axe in [axe_artifact_object, axe_artifact2_object, axe_artifact3_object, axe_artifact4_object]:
        axe.make_carryable()
        axe.create()
    for urn in urn_object:
        urn.create()

def axe_taken():
    for axe in [axe_artifact_object, axe_artifact2_object, axe_artifact3_object, axe_artifact4_object]:
        if axe.is_held():
            return true
    return false

def begin_hvac():
    sc_hvac.wake()

script sc_hvac():
    place_squads([hvac_dropdown_inf01_squad, hvac_midlevel_inf01_squad, hvac_midlevel_inf02_squad, hvac_defence_front01_squad, hvac_defence_front02_squad, hvac_defence_anchor01_squad], [])
    sleep_until(squads_dead([hvac_dropdown_inf01_squad, hvac_midlevel_inf01_squad, hvac_midlevel_inf02_squad, hvac_defence_front01_squad, hvac_defence_front02_squad, hvac_defence_anchor01_squad], []))
    hvac_done = true

def hvac_cleared():
    return hvac_done

def begin_elevator():
    sc_elevator.wake()

script sc_elevator():
    place_squads([elevator_dummy01_squad, elevator_dummy02_squad, elevator_left_top01_squad, elevator_left_mid01_squad, elevator_left_mid02_squad, elevator_left_lower01_squad, elevator_left_bottom01_squad, elevator_right_top01_squad, elevator_anchor01_squad, elevator_back_reinf01a_squad, elevator_back_reinf01b_squad], [])

def begin_chamber_front():
    sc_chamber_front.wake()

script sc_chamber_front():
    place_squads([chamber_front_lower01_squad, chamber_front_upper01_squad], [])

def begin_chamber():
    sc_chamber.wake()

script sc_chamber():
    place_squads([chamber_interior_mid01_squad, chamber_interior_upper01_squad, chamber_bridge_front01_squad, chamber_bridge_back01_squad, chamber_door_inf01_squad, chamber_door_anchor01_squad], [])
    sleep_until(squads_dead([chamber_interior_mid01_squad, chamber_interior_upper01_squad, chamber_bridge_front01_squad, chamber_bridge_back01_squad, chamber_door_inf01_squad, chamber_door_anchor01_squad], []))
    chamber_done = true

def chamber_cleared():
    return chamber_done

def begin_boss():
    sc_boss.wake()

# As in footage of the original (one run, two players): the first Iron Lord alone; 20 s after it falls the second, with the first Splicers in
# between; the third 34 s later whether the second stands or not; more Splicers 50 s after that. The last wave's moment is ours.
script sc_boss():
    sc_axes.wake()
    iron_lord1_intro_aoe_sequence.cue_start()
    place_squads([tomb_iron_lord1_squad], [])
    sleep_until(squads_dead([tomb_iron_lord1_squad], []))
    sleep(8)
    fallen_wave1_spawn_sequence.cue_start()
    place_squads([tomb_wave1_infantry1_squad, tomb_wave1_infantry2_squad, tomb_wave1_infantry3_squad], [])
    sleep(12)
    iron_lord2_intro_aoe_sequence.cue_start()
    place_squads([tomb_iron_lord2_squad], [])
    sleep(34)
    iron_lord3_intro_aoe_sequence.cue_start()
    place_squads([tomb_iron_lord3_squad], [])
    sleep(50)
    fallen_wave2_spawn_sequence.cue_start()
    place_squads([tomb_wave2_infantry1_squad, tomb_wave2_infantry2_squad, tomb_wave2_infantry3_squad], [])
    sleep_until(squads_dead([tomb_wave1_infantry1_squad, tomb_wave1_infantry2_squad, tomb_wave1_infantry3_squad, tomb_wave2_infantry1_squad, tomb_wave2_infantry2_squad, tomb_wave2_infantry3_squad], []))
    fallen_wave3_spawn_sequence.cue_start()
    place_squads([tomb_wave3_infantry1_squad, tomb_wave3_infantry2_squad, tomb_wave3_infantry3_squad, tomb_wave3_infantry4_squad, tomb_wave3_infantry5_squad], [])
    sleep_until(squads_dead([tomb_iron_lord2_squad, tomb_iron_lord3_squad, tomb_wave3_infantry1_squad, tomb_wave3_infantry2_squad, tomb_wave3_infantry3_squad, tomb_wave3_infantry4_squad, tomb_wave3_infantry5_squad], []))
    boss_done = true

def axe_gone(axe):
    return not (axe.is_alive() or axe.is_held())

# An axe that is used up comes back at its place. The 20 s are ours.
script sc_axes():
    while not boss_done:
        sleep(20)
        for axe in [axe_artifact_object, axe_artifact2_object, axe_artifact3_object, axe_artifact4_object]:
            if axe_gone(axe):
                axe.create()

def boss_cleared():
    return boss_done

def begin_escape():
    sc_escape.wake()

script sc_escape():
    siva_chamber_explode_windup_sequence.cue_start()
    sc_explode.wake()
    place_squads([escape_initial01_squad, escape_initial02_squad], [])
    sleep_until(squads_dead([escape_initial01_squad, escape_initial02_squad], []))
    place_squads([], [escape_inf_squad])
    sleep_until(squads_dead([], [escape_inf_squad]))
    escape_done = true

# the chamber goes up behind the party (ours: the wind-up first, by the names)
script sc_explode():
    sleep_until_timeout(siva_chamber_explode_windup_sequence.is_done(), 15)  # stand-in, ours
    siva_chamber_explode_sequence.cue_start()

def escape_cleared():
    return escape_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return hvac_dropdown_inf01_squad.area_entered()
