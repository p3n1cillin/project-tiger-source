# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_research\mission_research\bundle_c7ffb218.es
#
# The research lab: the bundle 0xc7ffb218 (the world's one slice set; no name found for it).
# Written: the five turret objects, the two salvage bombs and the alarm, and the squads in groups
# by their names (the ambush: three waves, the first hawk and three skiffs; the first bomb: the
# left side and two skiffs; the second bomb: the right side and two skiffs; the boss: the boss,
# four fodder and the second hawk). The groups, the order and which phase places which are ours
# (inferred from the names). Not written: the four enemy objectives (ambush, left, right and
# boss), the squad members (pilots and the boss), the squad group, the firing areas and influencer
# sets: nothing says what places them.

@activity_bundle(0xc7ffb218)
bool ambush_done = false
bool bomb1_done = false
bool bomb2_done = false
bool boss_done = false
object o_turret_1
object o_turret_2
object o_turret_3
object o_turret_4
object o_turret_5
object o_alarm_1
squad sq_hawk_1
squad sq_wave1_frontleft
squad sq_wave1_frontright
squad sq_wave1_back
squad sq_skiff_front
squad sq_wave2_back
squad sq_wave2_frontright
squad sq_wave2_frontleft
squad sq_skiff_front2
squad sq_skiff_back
squad sq_wave3_frontright
squad sq_wave3_frontleft
squad sq_wave3_back
object o_salvage_bomb_1
squad sq_skiff_bomb1
squad sq_skiff2_bomb1
squad sq_left_arch
squad sq_left_ledge
squad sq_left_courtyard
squad sq_left_catwalk
squad sq_left_hallway
squad sq_left_fodder
squad sq_left_bomb_guards
squad sq_left_upper
squad sq_left_rooftop
squad sq_left_back_rooftop_1
squad sq_left_back_rooftop_2
squad sq_left_back_hallway
object o_salvage_bomb_2
squad sq_skiff_bomb2
squad sq_skiff2_bomb2
squad sq_right_arch
squad sq_right_ledge
squad sq_right_courtyard
squad sq_right_catwalk
squad sq_right_hallway
squad sq_right_fodder
squad sq_right_bomb_guards
squad sq_right_upper
squad sq_right_rooftop
squad sq_right_back_rooftop_1
squad sq_right_back_rooftop_2
squad sq_right_back_hallway
squad sq_hawk_2
squad sq_boss_fodder1
squad sq_boss_fodder2
squad sq_boss_fodder3
squad sq_boss_fodder4
squad sq_boss
squad_member sq_hawk_1__pilot
control_point_set cps_hawk_1
squad_member sq_hawk_2__pilot
control_point_set cps_hawk_2
squad_member sq_skiff_front__pilot
control_point_set cps_skiff_front_entry
control_point_set cps_skiff_front_exit
squad_member sq_skiff_front2__pilot
control_point_set cps_skiff_front2_entry
control_point_set cps_skiff_front2_exit
squad_member sq_skiff_back__pilot
control_point_set cps_skiff_back_entry
control_point_set cps_skiff_back_exit
squad_member sq_skiff_bomb1__pilot
control_point_set cps_skiff_bomb1_entry
control_point_set cps_skiff_bomb1_exit
squad_member sq_skiff2_bomb1__pilot
control_point_set cps_skiff2_bomb1_entry
control_point_set cps_skiff2_bomb1_exit
squad_member sq_skiff_bomb2__pilot
control_point_set cps_skiff_bomb2_entry
control_point_set cps_skiff_bomb2_exit
squad_member sq_skiff2_bomb2__pilot
control_point_set cps_skiff2_bomb2_entry
control_point_set cps_skiff2_bomb2_exit
c_command_script __cs
mission_research_squadwait cw_0
mission_research_squadwait cw_1
mission_research_squadwait cw_2
mission_research_squadwait cw_3
mission_research_squadwait cw_4
mission_research_squadwait cw_5
mission_research_squadwait cw_6
mission_research_squadwait cw_7
mission_research_squadwait cw_8
mission_research_squadwait cw_9
mission_research_squadwait cw_10
mission_research_squadwait cw_11
mission_research_squadwait cw_12
mission_research_squadwait cw_13
mission_research_squadwait cw_14
mission_research_squadwait cw_15
mission_research_squadwait cw_16
mission_research_squadwait cw_17
mission_research_squadwait cw_18
mission_research_squadwait cw_19
mission_research_squadwait cw_20
mission_research_squadwait cw_21
mission_research_squadwait cw_22
mission_research_squadwait cw_23
mission_research_squadwait cw_24
mission_research_squadwait cw_25
mission_research_squadwait cw_26
mission_research_squadwait cw_27
mission_research_squadwait cw_28
mission_research_squadwait cw_29
mission_research_squadwait cw_30
mission_research_squadwait cw_31
mission_research_squadwait cw_32
mission_research_squadwait cw_33
mission_research_squadwait cw_34
mission_research_squadwait cw_35
mission_research_squadwait cw_36
mission_research_squadwait cw_37
mission_research_squadwait cw_38
mission_research_squadwait cw_39
mission_research_squadwait cw_40
mission_research_squadwait cw_41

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
    pass

# The wait on a squad (ours, see mission_research_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_hawk_1:
        cw_0.mark()
    if sq == sq_wave1_frontleft:
        cw_1.mark()
    if sq == sq_wave1_frontright:
        cw_2.mark()
    if sq == sq_wave1_back:
        cw_3.mark()
    if sq == sq_skiff_front:
        cw_4.mark()
    if sq == sq_wave2_back:
        cw_5.mark()
    if sq == sq_wave2_frontright:
        cw_6.mark()
    if sq == sq_wave2_frontleft:
        cw_7.mark()
    if sq == sq_skiff_front2:
        cw_8.mark()
    if sq == sq_skiff_back:
        cw_9.mark()
    if sq == sq_wave3_frontright:
        cw_10.mark()
    if sq == sq_wave3_frontleft:
        cw_11.mark()
    if sq == sq_wave3_back:
        cw_12.mark()
    if sq == sq_skiff_bomb1:
        cw_13.mark()
    if sq == sq_skiff2_bomb1:
        cw_14.mark()
    if sq == sq_left_arch:
        cw_15.mark()
    if sq == sq_left_ledge:
        cw_16.mark()
    if sq == sq_left_courtyard:
        cw_17.mark()
    if sq == sq_left_catwalk:
        cw_18.mark()
    if sq == sq_left_hallway:
        cw_19.mark()
    if sq == sq_left_fodder:
        cw_20.mark()
    if sq == sq_left_bomb_guards:
        cw_21.mark()
    if sq == sq_left_upper:
        cw_22.mark()
    if sq == sq_left_rooftop:
        cw_23.mark()
    if sq == sq_left_back_rooftop_1:
        cw_24.mark()
    if sq == sq_left_back_rooftop_2:
        cw_25.mark()
    if sq == sq_left_back_hallway:
        cw_26.mark()
    if sq == sq_skiff_bomb2:
        cw_27.mark()
    if sq == sq_skiff2_bomb2:
        cw_28.mark()
    if sq == sq_right_arch:
        cw_29.mark()
    if sq == sq_right_ledge:
        cw_30.mark()
    if sq == sq_right_courtyard:
        cw_31.mark()
    if sq == sq_right_catwalk:
        cw_32.mark()
    if sq == sq_right_hallway:
        cw_33.mark()
    if sq == sq_right_fodder:
        cw_34.mark()
    if sq == sq_right_bomb_guards:
        cw_35.mark()
    if sq == sq_right_upper:
        cw_36.mark()
    if sq == sq_right_rooftop:
        cw_37.mark()
    if sq == sq_right_back_rooftop_1:
        cw_38.mark()
    if sq == sq_right_back_rooftop_2:
        cw_39.mark()
    if sq == sq_right_back_hallway:
        cw_40.mark()
    if sq == sq_boss:
        cw_41.mark()
    pass

def squad_gone(sq):
    if sq == sq_hawk_1:
        return cw_0.skip("sq_hawk_1")
    if sq == sq_wave1_frontleft:
        return cw_1.gone(sq_wave1_frontleft, "sq_wave1_frontleft", false, "")
    if sq == sq_wave1_frontright:
        return cw_2.gone(sq_wave1_frontright, "sq_wave1_frontright", false, "")
    if sq == sq_wave1_back:
        return cw_3.gone(sq_wave1_back, "sq_wave1_back", false, "")
    if sq == sq_skiff_front:
        return cw_4.skip("sq_skiff_front")
    if sq == sq_wave2_back:
        return cw_5.gone(sq_wave2_back, "sq_wave2_back", false, "")
    if sq == sq_wave2_frontright:
        return cw_6.gone(sq_wave2_frontright, "sq_wave2_frontright", false, "")
    if sq == sq_wave2_frontleft:
        return cw_7.gone(sq_wave2_frontleft, "sq_wave2_frontleft", false, "")
    if sq == sq_skiff_front2:
        return cw_8.skip("sq_skiff_front2")
    if sq == sq_skiff_back:
        return cw_9.skip("sq_skiff_back")
    if sq == sq_wave3_frontright:
        return cw_10.gone(sq_wave3_frontright, "sq_wave3_frontright", false, "")
    if sq == sq_wave3_frontleft:
        return cw_11.gone(sq_wave3_frontleft, "sq_wave3_frontleft", false, "")
    if sq == sq_wave3_back:
        return cw_12.gone(sq_wave3_back, "sq_wave3_back", false, "")
    if sq == sq_skiff_bomb1:
        return cw_13.skip("sq_skiff_bomb1")
    if sq == sq_skiff2_bomb1:
        return cw_14.skip("sq_skiff2_bomb1")
    if sq == sq_left_arch:
        return cw_15.gone(sq_left_arch, "sq_left_arch", false, "")
    if sq == sq_left_ledge:
        return cw_16.gone(sq_left_ledge, "sq_left_ledge", false, "")
    if sq == sq_left_courtyard:
        return cw_17.gone(sq_left_courtyard, "sq_left_courtyard", false, "")
    if sq == sq_left_catwalk:
        return cw_18.gone(sq_left_catwalk, "sq_left_catwalk", false, "")
    if sq == sq_left_hallway:
        return cw_19.gone(sq_left_hallway, "sq_left_hallway", false, "")
    if sq == sq_left_fodder:
        return cw_20.gone(sq_left_fodder, "sq_left_fodder", false, "")
    if sq == sq_left_bomb_guards:
        return cw_21.gone(sq_left_bomb_guards, "sq_left_bomb_guards", false, "")
    if sq == sq_left_upper:
        return cw_22.gone(sq_left_upper, "sq_left_upper", false, "")
    if sq == sq_left_rooftop:
        return cw_23.gone(sq_left_rooftop, "sq_left_rooftop", false, "")
    if sq == sq_left_back_rooftop_1:
        return cw_24.gone(sq_left_back_rooftop_1, "sq_left_back_rooftop_1", false, "")
    if sq == sq_left_back_rooftop_2:
        return cw_25.gone(sq_left_back_rooftop_2, "sq_left_back_rooftop_2", false, "")
    if sq == sq_left_back_hallway:
        return cw_26.gone(sq_left_back_hallway, "sq_left_back_hallway", false, "")
    if sq == sq_skiff_bomb2:
        return cw_27.skip("sq_skiff_bomb2")
    if sq == sq_skiff2_bomb2:
        return cw_28.skip("sq_skiff2_bomb2")
    if sq == sq_right_arch:
        return cw_29.gone(sq_right_arch, "sq_right_arch", false, "")
    if sq == sq_right_ledge:
        return cw_30.gone(sq_right_ledge, "sq_right_ledge", false, "")
    if sq == sq_right_courtyard:
        return cw_31.gone(sq_right_courtyard, "sq_right_courtyard", false, "")
    if sq == sq_right_catwalk:
        return cw_32.gone(sq_right_catwalk, "sq_right_catwalk", false, "")
    if sq == sq_right_hallway:
        return cw_33.gone(sq_right_hallway, "sq_right_hallway", false, "")
    if sq == sq_right_fodder:
        return cw_34.gone(sq_right_fodder, "sq_right_fodder", false, "")
    if sq == sq_right_bomb_guards:
        return cw_35.gone(sq_right_bomb_guards, "sq_right_bomb_guards", false, "")
    if sq == sq_right_upper:
        return cw_36.gone(sq_right_upper, "sq_right_upper", false, "")
    if sq == sq_right_rooftop:
        return cw_37.gone(sq_right_rooftop, "sq_right_rooftop", false, "")
    if sq == sq_right_back_rooftop_1:
        return cw_38.gone(sq_right_back_rooftop_1, "sq_right_back_rooftop_1", false, "")
    if sq == sq_right_back_rooftop_2:
        return cw_39.gone(sq_right_back_rooftop_2, "sq_right_back_rooftop_2", false, "")
    if sq == sq_right_back_hallway:
        return cw_40.gone(sq_right_back_hallway, "sq_right_back_hallway", false, "")
    if sq == sq_boss:
        return cw_41.gone(sq_boss, "sq_boss", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_1.observe(sq_wave1_frontleft, "sq_wave1_frontleft", false, "") or held
        held = cw_2.observe(sq_wave1_frontright, "sq_wave1_frontright", false, "") or held
        held = cw_3.observe(sq_wave1_back, "sq_wave1_back", false, "") or held
        held = cw_5.observe(sq_wave2_back, "sq_wave2_back", false, "") or held
        held = cw_6.observe(sq_wave2_frontright, "sq_wave2_frontright", false, "") or held
        held = cw_7.observe(sq_wave2_frontleft, "sq_wave2_frontleft", false, "") or held
        held = cw_10.observe(sq_wave3_frontright, "sq_wave3_frontright", false, "") or held
        held = cw_11.observe(sq_wave3_frontleft, "sq_wave3_frontleft", false, "") or held
        held = cw_12.observe(sq_wave3_back, "sq_wave3_back", false, "") or held
        held = cw_15.observe(sq_left_arch, "sq_left_arch", false, "") or held
        held = cw_16.observe(sq_left_ledge, "sq_left_ledge", false, "") or held
        held = cw_17.observe(sq_left_courtyard, "sq_left_courtyard", false, "") or held
        held = cw_18.observe(sq_left_catwalk, "sq_left_catwalk", false, "") or held
        held = cw_19.observe(sq_left_hallway, "sq_left_hallway", false, "") or held
        held = cw_20.observe(sq_left_fodder, "sq_left_fodder", false, "") or held
        held = cw_21.observe(sq_left_bomb_guards, "sq_left_bomb_guards", false, "") or held
        held = cw_22.observe(sq_left_upper, "sq_left_upper", false, "") or held
        held = cw_23.observe(sq_left_rooftop, "sq_left_rooftop", false, "") or held
        held = cw_24.observe(sq_left_back_rooftop_1, "sq_left_back_rooftop_1", false, "") or held
        held = cw_25.observe(sq_left_back_rooftop_2, "sq_left_back_rooftop_2", false, "") or held
        held = cw_26.observe(sq_left_back_hallway, "sq_left_back_hallway", false, "") or held
        held = cw_29.observe(sq_right_arch, "sq_right_arch", false, "") or held
        held = cw_30.observe(sq_right_ledge, "sq_right_ledge", false, "") or held
        held = cw_31.observe(sq_right_courtyard, "sq_right_courtyard", false, "") or held
        held = cw_32.observe(sq_right_catwalk, "sq_right_catwalk", false, "") or held
        held = cw_33.observe(sq_right_hallway, "sq_right_hallway", false, "") or held
        held = cw_34.observe(sq_right_fodder, "sq_right_fodder", false, "") or held
        held = cw_35.observe(sq_right_bomb_guards, "sq_right_bomb_guards", false, "") or held
        held = cw_36.observe(sq_right_upper, "sq_right_upper", false, "") or held
        held = cw_37.observe(sq_right_rooftop, "sq_right_rooftop", false, "") or held
        held = cw_38.observe(sq_right_back_rooftop_1, "sq_right_back_rooftop_1", false, "") or held
        held = cw_39.observe(sq_right_back_rooftop_2, "sq_right_back_rooftop_2", false, "") or held
        held = cw_40.observe(sq_right_back_hallway, "sq_right_back_hallway", false, "") or held
        held = cw_41.observe(sq_boss, "sq_boss", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_research: no squad report from the game yet in this world: waits hold")
        if cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_35.pending() or cw_36.pending() or cw_37.pending() or cw_38.pending() or cw_39.pending() or cw_40.pending():
            if idle_after([sq_wave1_frontleft, sq_wave1_frontright, sq_wave1_back, sq_wave2_back, sq_wave2_frontright, sq_wave2_frontleft, sq_wave3_frontright, sq_wave3_frontleft, sq_wave3_back, sq_left_arch, sq_left_ledge, sq_left_courtyard, sq_left_catwalk, sq_left_hallway, sq_left_fodder, sq_left_bomb_guards, sq_left_upper, sq_left_rooftop, sq_left_back_rooftop_1, sq_left_back_rooftop_2, sq_left_back_hallway, sq_right_arch, sq_right_ledge, sq_right_courtyard, sq_right_catwalk, sq_right_hallway, sq_right_fodder, sq_right_bomb_guards, sq_right_upper, sq_right_rooftop, sq_right_back_rooftop_1, sq_right_back_rooftop_2, sq_right_back_hallway, sq_boss], []) > 0:
                cw_1.give_up("sq_wave1_frontleft", sq_wave1_frontleft, true)
                cw_2.give_up("sq_wave1_frontright", sq_wave1_frontright, true)
                cw_3.give_up("sq_wave1_back", sq_wave1_back, true)
                cw_5.give_up("sq_wave2_back", sq_wave2_back, true)
                cw_6.give_up("sq_wave2_frontright", sq_wave2_frontright, true)
                cw_7.give_up("sq_wave2_frontleft", sq_wave2_frontleft, true)
                cw_10.give_up("sq_wave3_frontright", sq_wave3_frontright, false)
                cw_11.give_up("sq_wave3_frontleft", sq_wave3_frontleft, false)
                cw_12.give_up("sq_wave3_back", sq_wave3_back, false)
                cw_15.give_up("sq_left_arch", sq_left_arch, true)
                cw_16.give_up("sq_left_ledge", sq_left_ledge, true)
                cw_17.give_up("sq_left_courtyard", sq_left_courtyard, false)
                cw_18.give_up("sq_left_catwalk", sq_left_catwalk, false)
                cw_19.give_up("sq_left_hallway", sq_left_hallway, true)
                cw_20.give_up("sq_left_fodder", sq_left_fodder, false)
                cw_21.give_up("sq_left_bomb_guards", sq_left_bomb_guards, true)
                cw_22.give_up("sq_left_upper", sq_left_upper, true)
                cw_23.give_up("sq_left_rooftop", sq_left_rooftop, false)
                cw_24.give_up("sq_left_back_rooftop_1", sq_left_back_rooftop_1, false)
                cw_25.give_up("sq_left_back_rooftop_2", sq_left_back_rooftop_2, false)
                cw_26.give_up("sq_left_back_hallway", sq_left_back_hallway, false)
                cw_29.give_up("sq_right_arch", sq_right_arch, true)
                cw_30.give_up("sq_right_ledge", sq_right_ledge, true)
                cw_31.give_up("sq_right_courtyard", sq_right_courtyard, false)
                cw_32.give_up("sq_right_catwalk", sq_right_catwalk, false)
                cw_33.give_up("sq_right_hallway", sq_right_hallway, true)
                cw_34.give_up("sq_right_fodder", sq_right_fodder, false)
                cw_35.give_up("sq_right_bomb_guards", sq_right_bomb_guards, true)
                cw_36.give_up("sq_right_upper", sq_right_upper, true)
                cw_37.give_up("sq_right_rooftop", sq_right_rooftop, false)
                cw_38.give_up("sq_right_back_rooftop_1", sq_right_back_rooftop_1, false)
                cw_39.give_up("sq_right_back_rooftop_2", sq_right_back_rooftop_2, false)
                cw_40.give_up("sq_right_back_hallway", sq_right_back_hallway, false)
            elif (cw_1.met(sq_wave1_frontleft) or cw_2.met(sq_wave1_frontright) or cw_3.met(sq_wave1_back) or cw_5.met(sq_wave2_back) or cw_6.met(sq_wave2_frontright) or cw_7.met(sq_wave2_frontleft) or cw_10.met(sq_wave3_frontright) or cw_11.met(sq_wave3_frontleft) or cw_12.met(sq_wave3_back) or cw_15.met(sq_left_arch) or cw_16.met(sq_left_ledge) or cw_17.met(sq_left_courtyard) or cw_18.met(sq_left_catwalk) or cw_19.met(sq_left_hallway) or cw_20.met(sq_left_fodder) or cw_21.met(sq_left_bomb_guards) or cw_22.met(sq_left_upper) or cw_23.met(sq_left_rooftop) or cw_24.met(sq_left_back_rooftop_1) or cw_25.met(sq_left_back_rooftop_2) or cw_26.met(sq_left_back_hallway) or cw_29.met(sq_right_arch) or cw_30.met(sq_right_ledge) or cw_31.met(sq_right_courtyard) or cw_32.met(sq_right_catwalk) or cw_33.met(sq_right_hallway) or cw_34.met(sq_right_fodder) or cw_35.met(sq_right_bomb_guards) or cw_36.met(sq_right_upper) or cw_37.met(sq_right_rooftop) or cw_38.met(sq_right_back_rooftop_1) or cw_39.met(sq_right_back_rooftop_2) or cw_40.met(sq_right_back_hallway)) and fight_quiet([sq_wave1_frontleft, sq_wave1_frontright, sq_wave1_back, sq_wave2_back, sq_wave2_frontright, sq_wave2_frontleft, sq_wave3_frontright, sq_wave3_frontleft, sq_wave3_back, sq_left_arch, sq_left_ledge, sq_left_courtyard, sq_left_catwalk, sq_left_hallway, sq_left_fodder, sq_left_bomb_guards, sq_left_upper, sq_left_rooftop, sq_left_back_rooftop_1, sq_left_back_rooftop_2, sq_left_back_hallway, sq_right_arch, sq_right_ledge, sq_right_courtyard, sq_right_catwalk, sq_right_hallway, sq_right_fodder, sq_right_bomb_guards, sq_right_upper, sq_right_rooftop, sq_right_back_rooftop_1, sq_right_back_rooftop_2, sq_right_back_hallway, sq_boss]):
                cw_1.leave_out("sq_wave1_frontleft", sq_wave1_frontleft)
                cw_2.leave_out("sq_wave1_frontright", sq_wave1_frontright)
                cw_3.leave_out("sq_wave1_back", sq_wave1_back)
                cw_5.leave_out("sq_wave2_back", sq_wave2_back)
                cw_6.leave_out("sq_wave2_frontright", sq_wave2_frontright)
                cw_7.leave_out("sq_wave2_frontleft", sq_wave2_frontleft)
                cw_10.leave_out("sq_wave3_frontright", sq_wave3_frontright)
                cw_11.leave_out("sq_wave3_frontleft", sq_wave3_frontleft)
                cw_12.leave_out("sq_wave3_back", sq_wave3_back)
                cw_15.leave_out("sq_left_arch", sq_left_arch)
                cw_16.leave_out("sq_left_ledge", sq_left_ledge)
                cw_17.leave_out("sq_left_courtyard", sq_left_courtyard)
                cw_18.leave_out("sq_left_catwalk", sq_left_catwalk)
                cw_19.leave_out("sq_left_hallway", sq_left_hallway)
                cw_20.leave_out("sq_left_fodder", sq_left_fodder)
                cw_21.leave_out("sq_left_bomb_guards", sq_left_bomb_guards)
                cw_22.leave_out("sq_left_upper", sq_left_upper)
                cw_23.leave_out("sq_left_rooftop", sq_left_rooftop)
                cw_24.leave_out("sq_left_back_rooftop_1", sq_left_back_rooftop_1)
                cw_25.leave_out("sq_left_back_rooftop_2", sq_left_back_rooftop_2)
                cw_26.leave_out("sq_left_back_hallway", sq_left_back_hallway)
                cw_29.leave_out("sq_right_arch", sq_right_arch)
                cw_30.leave_out("sq_right_ledge", sq_right_ledge)
                cw_31.leave_out("sq_right_courtyard", sq_right_courtyard)
                cw_32.leave_out("sq_right_catwalk", sq_right_catwalk)
                cw_33.leave_out("sq_right_hallway", sq_right_hallway)
                cw_34.leave_out("sq_right_fodder", sq_right_fodder)
                cw_35.leave_out("sq_right_bomb_guards", sq_right_bomb_guards)
                cw_36.leave_out("sq_right_upper", sq_right_upper)
                cw_37.leave_out("sq_right_rooftop", sq_right_rooftop)
                cw_38.leave_out("sq_right_back_rooftop_1", sq_right_back_rooftop_1)
                cw_39.leave_out("sq_right_back_rooftop_2", sq_right_back_rooftop_2)
                cw_40.leave_out("sq_right_back_hallway", sq_right_back_hallway)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_wave1_frontleft:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave1_frontright:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave1_back:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_back:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_frontright:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_frontleft:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_left_arch:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_left_ledge:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_left_hallway:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_left_bomb_guards:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_left_upper:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_right_arch:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_right_ledge:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_right_hallway:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_right_bomb_guards:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_right_upper:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss:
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
    if sq == sq_wave1_frontleft:
        return cw_1.still_for()
    if sq == sq_wave1_frontright:
        return cw_2.still_for()
    if sq == sq_wave1_back:
        return cw_3.still_for()
    if sq == sq_wave2_back:
        return cw_5.still_for()
    if sq == sq_wave2_frontright:
        return cw_6.still_for()
    if sq == sq_wave2_frontleft:
        return cw_7.still_for()
    if sq == sq_wave3_frontright:
        return cw_10.still_for()
    if sq == sq_wave3_frontleft:
        return cw_11.still_for()
    if sq == sq_wave3_back:
        return cw_12.still_for()
    if sq == sq_left_arch:
        return cw_15.still_for()
    if sq == sq_left_ledge:
        return cw_16.still_for()
    if sq == sq_left_courtyard:
        return cw_17.still_for()
    if sq == sq_left_catwalk:
        return cw_18.still_for()
    if sq == sq_left_hallway:
        return cw_19.still_for()
    if sq == sq_left_fodder:
        return cw_20.still_for()
    if sq == sq_left_bomb_guards:
        return cw_21.still_for()
    if sq == sq_left_upper:
        return cw_22.still_for()
    if sq == sq_left_rooftop:
        return cw_23.still_for()
    if sq == sq_left_back_rooftop_1:
        return cw_24.still_for()
    if sq == sq_left_back_rooftop_2:
        return cw_25.still_for()
    if sq == sq_left_back_hallway:
        return cw_26.still_for()
    if sq == sq_right_arch:
        return cw_29.still_for()
    if sq == sq_right_ledge:
        return cw_30.still_for()
    if sq == sq_right_courtyard:
        return cw_31.still_for()
    if sq == sq_right_catwalk:
        return cw_32.still_for()
    if sq == sq_right_hallway:
        return cw_33.still_for()
    if sq == sq_right_fodder:
        return cw_34.still_for()
    if sq == sq_right_bomb_guards:
        return cw_35.still_for()
    if sq == sq_right_upper:
        return cw_36.still_for()
    if sq == sq_right_rooftop:
        return cw_37.still_for()
    if sq == sq_right_back_rooftop_1:
        return cw_38.still_for()
    if sq == sq_right_back_rooftop_2:
        return cw_39.still_for()
    if sq == sq_right_back_hallway:
        return cw_40.still_for()
    if sq == sq_boss:
        return cw_41.still_for()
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

def raise_turrets():
    o_turret_1.create()
    o_turret_2.create()
    o_turret_3.create()
    o_turret_4.create()
    o_turret_5.create()

def begin_ambush():
    sc_ambush.wake()

script sc_ambush():
    o_alarm_1.create()
    sc_fly_sq_hawk_1.wake()
    sc_fly_sq_skiff_front.wake()
    place_squads([sq_wave1_frontleft, sq_wave1_frontright, sq_wave1_back], [])
    sleep_until(squads_dead([sq_hawk_1, sq_wave1_frontleft, sq_wave1_frontright, sq_wave1_back, sq_skiff_front], []) or squads_low([sq_hawk_1, sq_wave1_frontleft, sq_wave1_frontright, sq_wave1_back, sq_skiff_front], [], 2))
    sc_fly_sq_skiff_front2.wake()
    sc_fly_sq_skiff_back.wake()
    place_squads([sq_wave2_back, sq_wave2_frontright, sq_wave2_frontleft], [])
    sleep_until(squads_dead([sq_wave2_back, sq_wave2_frontright, sq_wave2_frontleft, sq_skiff_front2, sq_skiff_back], []) or squads_low([sq_wave2_back, sq_wave2_frontright, sq_wave2_frontleft, sq_skiff_front2, sq_skiff_back], [], 2))
    place_squads([sq_wave3_frontright, sq_wave3_frontleft, sq_wave3_back], [])
    sleep_until(squads_dead([sq_wave3_frontright, sq_wave3_frontleft, sq_wave3_back], []))
    ambush_done = true

def ambush_cleared():
    return ambush_done

def begin_bomb1():
    sc_bomb1.wake()

script sc_bomb1():
    o_salvage_bomb_1.create()
    sc_fly_sq_skiff_bomb1.wake()
    sc_fly_sq_skiff2_bomb1.wake()
    sleep_until(squads_dead([sq_skiff_bomb1, sq_skiff2_bomb1], []))
    place_squads([sq_left_arch, sq_left_ledge, sq_left_courtyard, sq_left_catwalk, sq_left_hallway, sq_left_fodder], [])
    sleep_until(squads_dead([sq_left_arch, sq_left_ledge, sq_left_courtyard, sq_left_catwalk, sq_left_hallway, sq_left_fodder], []) or squads_low([sq_left_arch, sq_left_ledge, sq_left_courtyard, sq_left_catwalk, sq_left_hallway, sq_left_fodder], [], 2))
    place_squads([sq_left_bomb_guards, sq_left_upper, sq_left_rooftop, sq_left_back_rooftop_1, sq_left_back_rooftop_2, sq_left_back_hallway], [])
    sleep_until(squads_dead([sq_left_bomb_guards, sq_left_upper, sq_left_rooftop, sq_left_back_rooftop_1, sq_left_back_rooftop_2, sq_left_back_hallway], []))
    bomb1_done = true

def bomb1_cleared():
    return bomb1_done

def begin_bomb2():
    sc_bomb2.wake()

script sc_bomb2():
    o_salvage_bomb_2.create()
    sc_fly_sq_skiff_bomb2.wake()
    sc_fly_sq_skiff2_bomb2.wake()
    sleep_until(squads_dead([sq_skiff_bomb2, sq_skiff2_bomb2], []))
    place_squads([sq_right_arch, sq_right_ledge, sq_right_courtyard, sq_right_catwalk, sq_right_hallway, sq_right_fodder], [])
    sleep_until(squads_dead([sq_right_arch, sq_right_ledge, sq_right_courtyard, sq_right_catwalk, sq_right_hallway, sq_right_fodder], []) or squads_low([sq_right_arch, sq_right_ledge, sq_right_courtyard, sq_right_catwalk, sq_right_hallway, sq_right_fodder], [], 2))
    place_squads([sq_right_bomb_guards, sq_right_upper, sq_right_rooftop, sq_right_back_rooftop_1, sq_right_back_rooftop_2, sq_right_back_hallway], [])
    sleep_until(squads_dead([sq_right_bomb_guards, sq_right_upper, sq_right_rooftop, sq_right_back_rooftop_1, sq_right_back_rooftop_2, sq_right_back_hallway], []))
    bomb2_done = true

def bomb2_cleared():
    return bomb2_done

def begin_boss():
    sc_boss.wake()

script sc_boss():
    sc_fly_sq_hawk_2.wake()
    place_squads([sq_boss_fodder1, sq_boss_fodder2, sq_boss_fodder3, sq_boss_fodder4], [])
    place_squads([sq_boss], [])
    sleep_until(squads_dead([sq_boss], []))
    boss_done = true

def boss_cleared():
    return boss_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_hawk_1():
    carry_mark(sq_hawk_1)
    sq_hawk_1__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_hawk_1, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_hawk_1, 1, false)
    __cs.move_to(cps_hawk_1, 2, true)
    sq_hawk_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_hawk_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.ability("dropship", "exit_45")
    sq_hawk_1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_hawk_1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_hawk_1__pilot.remove()

script sc_fly_sq_hawk_2():
    carry_mark(sq_hawk_2)
    sq_hawk_2__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_hawk_2, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_hawk_2, 1, false)
    __cs.move_to(cps_hawk_2, 2, true)
    sq_hawk_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_hawk_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.ability("dropship", "exit_45")
    sq_hawk_2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_hawk_2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_hawk_2__pilot.remove()

script sc_fly_sq_skiff_front():
    carry_mark(sq_skiff_front)
    sq_skiff_front__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff_front_entry, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_skiff_front__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_front__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff_front_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_skiff_front__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_front__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff_front__pilot.remove()

script sc_fly_sq_skiff_front2():
    carry_mark(sq_skiff_front2)
    sq_skiff_front2__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff_front2_entry, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_skiff_front2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_front2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff_front2_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_skiff_front2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_front2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff_front2__pilot.remove()

script sc_fly_sq_skiff_back():
    carry_mark(sq_skiff_back)
    sq_skiff_back__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff_back_entry, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_skiff_back__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_back__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff_back_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_skiff_back__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_back__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff_back__pilot.remove()

script sc_fly_sq_skiff_bomb1():
    carry_mark(sq_skiff_bomb1)
    sq_skiff_bomb1__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff_bomb1_entry, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_skiff_bomb1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_bomb1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff_bomb1_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_skiff_bomb1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_bomb1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff_bomb1__pilot.remove()

script sc_fly_sq_skiff2_bomb1():
    carry_mark(sq_skiff2_bomb1)
    sq_skiff2_bomb1__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff2_bomb1_entry, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_skiff2_bomb1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff2_bomb1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff2_bomb1_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_skiff2_bomb1__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff2_bomb1__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff2_bomb1__pilot.remove()

script sc_fly_sq_skiff_bomb2():
    carry_mark(sq_skiff_bomb2)
    sq_skiff_bomb2__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff_bomb2_entry, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_skiff_bomb2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_bomb2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff_bomb2_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_skiff_bomb2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff_bomb2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff_bomb2__pilot.remove()

script sc_fly_sq_skiff2_bomb2():
    carry_mark(sq_skiff2_bomb2)
    sq_skiff2_bomb2__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_skiff2_bomb2_entry, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_skiff2_bomb2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff2_bomb2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_skiff2_bomb2_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_skiff2_bomb2__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_skiff2_bomb2__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_skiff2_bomb2__pilot.remove()
