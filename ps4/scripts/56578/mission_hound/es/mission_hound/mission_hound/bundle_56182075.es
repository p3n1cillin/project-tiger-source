# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_hound\mission_hound\bundle_56182075.es
#
# The trenches: the bundle 0x56182075 (slice set 160; no name found for it). Written: its 30
# squads, in two groups by the names: the trench squads (the three trench dreg squads, the
# captain, Vandal, Servitor and shank squads) and the tank squads (the Siva tank and its skiff
# squad, the three skiffs, the reinforcement squads, the melee squads and the reinforcement
# captain). The guards come in three groups, each bunker's captain when his bunker's trigger
# fires, and the reinforcements while the tank stands, by its health; the groups, the order and
# the health marks are ours. Not written: the scorch objects, the server light-up objects, and the
# two enemy objectives.

@activity_bundle(0x56182075)
bool trenches_done = false
bool tank_done = false
squad_member hound_trenches_siva_tank_squad__tank
objective hound_bunker_sivatank_enemy_obj
trigger_volume hound_bunker01_captain_trigger_volume
player_trigger hound_bunker01_captain_player_trigger bind(hound_bunker01_captain_trigger_volume)
trigger_volume hound_bunker02_captain_trigger_volume
player_trigger hound_bunker02_captain_player_trigger bind(hound_bunker02_captain_trigger_volume)
trigger_volume hound_bunker03_captain_trigger_volume
player_trigger hound_bunker03_captain_player_trigger bind(hound_bunker03_captain_trigger_volume)
squad hound_trench_1_dreg_squad
squad hound_trench_2_dreg_squad
squad hound_trench_3_dreg_squad
squad hound_trenches_dreg_2_capt_1_squad
squad hound_trenches_vandal_2_shank_1_squad
squad hound_trenches_shank_2_capt_1_squad
squad hound_trenches_dreg_3_squad
squad hound_trenches_vandal_1_squad
squad hound_trenches_vandal_1_squad_1
squad hound_trenches_serv_2_squad
squad hound_trenches_dreg_2_squad
squad hound_trenches_vandal_1_dreg_2_squad
squad hound_trenches_dreg_4_squad
squad hound_trenches_vandal_1_shank_2_squad
squad hound_trenches_shank_2_squad
squad hound_trenches_capt_1_squad_1
squad hound_trenches_capt_1_squad_2
squad hound_trenches_capt_1_squad_3
squad hound_trenches_siva_tank_squad
squad hound_trenches_sivatank_skiff_squad
squad hound_trenches_skiff_1_squad
squad hound_trenches_skiff_2_squad
squad hound_trenches_skiff_3_squad
squad hound_trenches_reinforce_left_squad
squad hound_trenches_reinforce_left_squad_2
squad hound_trenches_reinforce_right_squad
squad hound_trenches_reinforce_right_squad_2
squad hound_trenches_melee_left_squad
squad hound_trenches_melee_right_squad
squad hound_trenches_reinforce_captain_squad
squad_member hound_trenches_sivatank_skiff_squad__pilot
control_point_set hound_trenches_sivatank_dropship_arrive_sequence
control_point_set hound_trenches_sivatank_dropship_exit_sequence
squad_member hound_trenches_skiff_1_squad__pilot
control_point_set hound_trenches_dropship_1_arrive_sequence
control_point_set hound_trenches_dropship_1_exit_sequence
squad_member hound_trenches_skiff_2_squad__pilot
control_point_set hound_trenches_dropship_2_arrive_sequence
control_point_set hound_trenches_dropship_2_exit_sequence
squad_member hound_trenches_skiff_3_squad__pilot
control_point_set hound_trenches_dropship_3_arrive_sequence
control_point_set hound_trenches_dropship_3_exit_sequence
c_command_script __cs
mission_hound_squadwait cw_0
mission_hound_squadwait cw_1
mission_hound_squadwait cw_2
mission_hound_squadwait cw_3
mission_hound_squadwait cw_4
mission_hound_squadwait cw_5
mission_hound_squadwait cw_6
mission_hound_squadwait cw_7
mission_hound_squadwait cw_8
mission_hound_squadwait cw_9
mission_hound_squadwait cw_10
mission_hound_squadwait cw_11
mission_hound_squadwait cw_12
mission_hound_squadwait cw_13
mission_hound_squadwait cw_14
mission_hound_squadwait cw_15

# The wait on a squad (ours, see mission_hound_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
mission_hound_area_o_siva_tendril_cloud turret_aagun_destruct_1
mission_hound_area_o_siva_tendril_cloud turret_aagun_destruct_2
mission_hound_area_o_siva_tendril_cloud turret_aagun_destruct_3
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_1
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_2
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_3
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_4
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_5
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_6
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_8
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_10
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_11
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_12
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_13
mission_hound_area_o_siva_tendril_cloud hound_turret_siva_tendril_cloud_14
mission_hound_area_o_siva_tendril_cloud hound_tendril_cloud_bunker01_1
mission_hound_area_o_siva_tendril_cloud hound_tendril_cloud_bunker01_2
mission_hound_area_o_siva_tendril_cloud hound_tendril_cloud_bunker02_1
mission_hound_area_o_siva_tendril_cloud hound_tendril_cloud_bunker02_2
mission_hound_area_o_siva_tendril_cloud hound_tendril_cloud_bunker03_1
mission_hound_area_o_siva_tendril_cloud hound_tendril_cloud_bunker03_2
def carry_mark(sq):
    if sq == hound_trench_1_dreg_squad:
        cw_0.mark()
    if sq == hound_trench_2_dreg_squad:
        cw_1.mark()
    if sq == hound_trench_3_dreg_squad:
        cw_2.mark()
    if sq == hound_trenches_dreg_2_capt_1_squad:
        cw_3.mark()
    if sq == hound_trenches_vandal_2_shank_1_squad:
        cw_4.mark()
    if sq == hound_trenches_shank_2_capt_1_squad:
        cw_5.mark()
    if sq == hound_trenches_dreg_3_squad:
        cw_6.mark()
    if sq == hound_trenches_vandal_1_squad:
        cw_7.mark()
    if sq == hound_trenches_vandal_1_squad_1:
        cw_8.mark()
    if sq == hound_trenches_serv_2_squad:
        cw_9.mark()
    if sq == hound_trenches_dreg_2_squad:
        cw_10.mark()
    if sq == hound_trenches_vandal_1_dreg_2_squad:
        cw_11.mark()
    if sq == hound_trenches_dreg_4_squad:
        cw_12.mark()
    if sq == hound_trenches_vandal_1_shank_2_squad:
        cw_13.mark()
    if sq == hound_trenches_shank_2_squad:
        cw_14.mark()
    if sq == hound_trenches_siva_tank_squad:
        cw_15.mark()
    pass

def squad_gone(sq):
    if sq == hound_trench_1_dreg_squad:
        return cw_0.gone(hound_trench_1_dreg_squad, "hound_trench_1_dreg_squad", false, "")
    if sq == hound_trench_2_dreg_squad:
        return cw_1.gone(hound_trench_2_dreg_squad, "hound_trench_2_dreg_squad", false, "")
    if sq == hound_trench_3_dreg_squad:
        return cw_2.gone(hound_trench_3_dreg_squad, "hound_trench_3_dreg_squad", false, "")
    if sq == hound_trenches_dreg_2_capt_1_squad:
        return cw_3.gone(hound_trenches_dreg_2_capt_1_squad, "hound_trenches_dreg_2_capt_1_squad", false, "")
    if sq == hound_trenches_vandal_2_shank_1_squad:
        return cw_4.gone(hound_trenches_vandal_2_shank_1_squad, "hound_trenches_vandal_2_shank_1_squad", false, "")
    if sq == hound_trenches_shank_2_capt_1_squad:
        return cw_5.gone(hound_trenches_shank_2_capt_1_squad, "hound_trenches_shank_2_capt_1_squad", false, "")
    if sq == hound_trenches_dreg_3_squad:
        return cw_6.gone(hound_trenches_dreg_3_squad, "hound_trenches_dreg_3_squad", false, "")
    if sq == hound_trenches_vandal_1_squad:
        return cw_7.gone(hound_trenches_vandal_1_squad, "hound_trenches_vandal_1_squad", false, "")
    if sq == hound_trenches_vandal_1_squad_1:
        return cw_8.gone(hound_trenches_vandal_1_squad_1, "hound_trenches_vandal_1_squad_1", false, "")
    if sq == hound_trenches_serv_2_squad:
        return cw_9.gone(hound_trenches_serv_2_squad, "hound_trenches_serv_2_squad", false, "")
    if sq == hound_trenches_dreg_2_squad:
        return cw_10.gone(hound_trenches_dreg_2_squad, "hound_trenches_dreg_2_squad", false, "")
    if sq == hound_trenches_vandal_1_dreg_2_squad:
        return cw_11.gone(hound_trenches_vandal_1_dreg_2_squad, "hound_trenches_vandal_1_dreg_2_squad", false, "")
    if sq == hound_trenches_dreg_4_squad:
        return cw_12.gone(hound_trenches_dreg_4_squad, "hound_trenches_dreg_4_squad", false, "")
    if sq == hound_trenches_vandal_1_shank_2_squad:
        return cw_13.gone(hound_trenches_vandal_1_shank_2_squad, "hound_trenches_vandal_1_shank_2_squad", false, "")
    if sq == hound_trenches_shank_2_squad:
        return cw_14.gone(hound_trenches_shank_2_squad, "hound_trenches_shank_2_squad", false, "")
    if sq == hound_trenches_siva_tank_squad:
        return cw_15.gone(hound_trenches_siva_tank_squad, "hound_trenches_siva_tank_squad", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(hound_trench_1_dreg_squad, "hound_trench_1_dreg_squad", false, "") or held
        held = cw_1.observe(hound_trench_2_dreg_squad, "hound_trench_2_dreg_squad", false, "") or held
        held = cw_2.observe(hound_trench_3_dreg_squad, "hound_trench_3_dreg_squad", false, "") or held
        held = cw_3.observe(hound_trenches_dreg_2_capt_1_squad, "hound_trenches_dreg_2_capt_1_squad", false, "") or held
        held = cw_4.observe(hound_trenches_vandal_2_shank_1_squad, "hound_trenches_vandal_2_shank_1_squad", false, "") or held
        held = cw_5.observe(hound_trenches_shank_2_capt_1_squad, "hound_trenches_shank_2_capt_1_squad", false, "") or held
        held = cw_6.observe(hound_trenches_dreg_3_squad, "hound_trenches_dreg_3_squad", false, "") or held
        held = cw_7.observe(hound_trenches_vandal_1_squad, "hound_trenches_vandal_1_squad", false, "") or held
        held = cw_8.observe(hound_trenches_vandal_1_squad_1, "hound_trenches_vandal_1_squad_1", false, "") or held
        held = cw_9.observe(hound_trenches_serv_2_squad, "hound_trenches_serv_2_squad", false, "") or held
        held = cw_10.observe(hound_trenches_dreg_2_squad, "hound_trenches_dreg_2_squad", false, "") or held
        held = cw_11.observe(hound_trenches_vandal_1_dreg_2_squad, "hound_trenches_vandal_1_dreg_2_squad", false, "") or held
        held = cw_12.observe(hound_trenches_dreg_4_squad, "hound_trenches_dreg_4_squad", false, "") or held
        held = cw_13.observe(hound_trenches_vandal_1_shank_2_squad, "hound_trenches_vandal_1_shank_2_squad", false, "") or held
        held = cw_14.observe(hound_trenches_shank_2_squad, "hound_trenches_shank_2_squad", false, "") or held
        held = cw_15.observe(hound_trenches_siva_tank_squad, "hound_trenches_siva_tank_squad", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_hound: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending():
            if idle_after([hound_trench_1_dreg_squad, hound_trench_2_dreg_squad, hound_trench_3_dreg_squad, hound_trenches_dreg_2_capt_1_squad, hound_trenches_vandal_2_shank_1_squad, hound_trenches_shank_2_capt_1_squad, hound_trenches_dreg_3_squad, hound_trenches_vandal_1_squad, hound_trenches_vandal_1_squad_1, hound_trenches_serv_2_squad, hound_trenches_dreg_2_squad, hound_trenches_vandal_1_dreg_2_squad, hound_trenches_dreg_4_squad, hound_trenches_vandal_1_shank_2_squad, hound_trenches_shank_2_squad, hound_trenches_siva_tank_squad], []) > 0:
                cw_0.give_up("hound_trench_1_dreg_squad", hound_trench_1_dreg_squad, true)
                cw_1.give_up("hound_trench_2_dreg_squad", hound_trench_2_dreg_squad, true)
                cw_2.give_up("hound_trench_3_dreg_squad", hound_trench_3_dreg_squad, true)
                cw_3.give_up("hound_trenches_dreg_2_capt_1_squad", hound_trenches_dreg_2_capt_1_squad, false)
                cw_4.give_up("hound_trenches_vandal_2_shank_1_squad", hound_trenches_vandal_2_shank_1_squad, false)
                cw_5.give_up("hound_trenches_shank_2_capt_1_squad", hound_trenches_shank_2_capt_1_squad, false)
                cw_6.give_up("hound_trenches_dreg_3_squad", hound_trenches_dreg_3_squad, true)
                cw_7.give_up("hound_trenches_vandal_1_squad", hound_trenches_vandal_1_squad, true)
                cw_8.give_up("hound_trenches_vandal_1_squad_1", hound_trenches_vandal_1_squad_1, true)
                cw_9.give_up("hound_trenches_serv_2_squad", hound_trenches_serv_2_squad, true)
                cw_10.give_up("hound_trenches_dreg_2_squad", hound_trenches_dreg_2_squad, true)
                cw_11.give_up("hound_trenches_vandal_1_dreg_2_squad", hound_trenches_vandal_1_dreg_2_squad, false)
                cw_12.give_up("hound_trenches_dreg_4_squad", hound_trenches_dreg_4_squad, true)
                cw_13.give_up("hound_trenches_vandal_1_shank_2_squad", hound_trenches_vandal_1_shank_2_squad, false)
                cw_14.give_up("hound_trenches_shank_2_squad", hound_trenches_shank_2_squad, true)
                cw_15.give_up("hound_trenches_siva_tank_squad", hound_trenches_siva_tank_squad, true)
            elif (cw_0.met(hound_trench_1_dreg_squad) or cw_1.met(hound_trench_2_dreg_squad) or cw_2.met(hound_trench_3_dreg_squad) or cw_3.met(hound_trenches_dreg_2_capt_1_squad) or cw_4.met(hound_trenches_vandal_2_shank_1_squad) or cw_5.met(hound_trenches_shank_2_capt_1_squad) or cw_6.met(hound_trenches_dreg_3_squad) or cw_7.met(hound_trenches_vandal_1_squad) or cw_8.met(hound_trenches_vandal_1_squad_1) or cw_9.met(hound_trenches_serv_2_squad) or cw_10.met(hound_trenches_dreg_2_squad) or cw_11.met(hound_trenches_vandal_1_dreg_2_squad) or cw_12.met(hound_trenches_dreg_4_squad) or cw_13.met(hound_trenches_vandal_1_shank_2_squad) or cw_14.met(hound_trenches_shank_2_squad) or cw_15.met(hound_trenches_siva_tank_squad)) and fight_quiet([hound_trench_1_dreg_squad, hound_trench_2_dreg_squad, hound_trench_3_dreg_squad, hound_trenches_dreg_2_capt_1_squad, hound_trenches_vandal_2_shank_1_squad, hound_trenches_shank_2_capt_1_squad, hound_trenches_dreg_3_squad, hound_trenches_vandal_1_squad, hound_trenches_vandal_1_squad_1, hound_trenches_serv_2_squad, hound_trenches_dreg_2_squad, hound_trenches_vandal_1_dreg_2_squad, hound_trenches_dreg_4_squad, hound_trenches_vandal_1_shank_2_squad, hound_trenches_shank_2_squad, hound_trenches_siva_tank_squad]):
                cw_0.leave_out("hound_trench_1_dreg_squad", hound_trench_1_dreg_squad)
                cw_1.leave_out("hound_trench_2_dreg_squad", hound_trench_2_dreg_squad)
                cw_2.leave_out("hound_trench_3_dreg_squad", hound_trench_3_dreg_squad)
                cw_3.leave_out("hound_trenches_dreg_2_capt_1_squad", hound_trenches_dreg_2_capt_1_squad)
                cw_4.leave_out("hound_trenches_vandal_2_shank_1_squad", hound_trenches_vandal_2_shank_1_squad)
                cw_5.leave_out("hound_trenches_shank_2_capt_1_squad", hound_trenches_shank_2_capt_1_squad)
                cw_6.leave_out("hound_trenches_dreg_3_squad", hound_trenches_dreg_3_squad)
                cw_7.leave_out("hound_trenches_vandal_1_squad", hound_trenches_vandal_1_squad)
                cw_8.leave_out("hound_trenches_vandal_1_squad_1", hound_trenches_vandal_1_squad_1)
                cw_9.leave_out("hound_trenches_serv_2_squad", hound_trenches_serv_2_squad)
                cw_10.leave_out("hound_trenches_dreg_2_squad", hound_trenches_dreg_2_squad)
                cw_11.leave_out("hound_trenches_vandal_1_dreg_2_squad", hound_trenches_vandal_1_dreg_2_squad)
                cw_12.leave_out("hound_trenches_dreg_4_squad", hound_trenches_dreg_4_squad)
                cw_13.leave_out("hound_trenches_vandal_1_shank_2_squad", hound_trenches_vandal_1_shank_2_squad)
                cw_14.leave_out("hound_trenches_shank_2_squad", hound_trenches_shank_2_squad)
                cw_15.leave_out("hound_trenches_siva_tank_squad", hound_trenches_siva_tank_squad)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == hound_trench_1_dreg_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trench_2_dreg_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trench_3_dreg_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_dreg_3_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_vandal_1_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_vandal_1_squad_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_serv_2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_dreg_2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_dreg_4_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_shank_2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == hound_trenches_siva_tank_squad:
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
    if sq == hound_trench_1_dreg_squad:
        return cw_0.still_for()
    if sq == hound_trench_2_dreg_squad:
        return cw_1.still_for()
    if sq == hound_trench_3_dreg_squad:
        return cw_2.still_for()
    if sq == hound_trenches_dreg_2_capt_1_squad:
        return cw_3.still_for()
    if sq == hound_trenches_vandal_2_shank_1_squad:
        return cw_4.still_for()
    if sq == hound_trenches_shank_2_capt_1_squad:
        return cw_5.still_for()
    if sq == hound_trenches_dreg_3_squad:
        return cw_6.still_for()
    if sq == hound_trenches_vandal_1_squad:
        return cw_7.still_for()
    if sq == hound_trenches_vandal_1_squad_1:
        return cw_8.still_for()
    if sq == hound_trenches_serv_2_squad:
        return cw_9.still_for()
    if sq == hound_trenches_dreg_2_squad:
        return cw_10.still_for()
    if sq == hound_trenches_vandal_1_dreg_2_squad:
        return cw_11.still_for()
    if sq == hound_trenches_dreg_4_squad:
        return cw_12.still_for()
    if sq == hound_trenches_vandal_1_shank_2_squad:
        return cw_13.still_for()
    if sq == hound_trenches_shank_2_squad:
        return cw_14.still_for()
    if sq == hound_trenches_siva_tank_squad:
        return cw_15.still_for()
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

def place_arrays(groups):
    for group in groups:
        for sq in group:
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

def begin_trenches():
    sc_trenches.wake()

script sc_trenches():
    if not targets_gone_5():
        place_squads([hound_trench_1_dreg_squad, hound_trench_2_dreg_squad, hound_trench_3_dreg_squad, hound_trenches_dreg_2_capt_1_squad, hound_trenches_vandal_2_shank_1_squad], [])
        sleep_until(squads_dead([hound_trench_1_dreg_squad, hound_trench_2_dreg_squad, hound_trench_3_dreg_squad, hound_trenches_dreg_2_capt_1_squad, hound_trenches_vandal_2_shank_1_squad], []) or targets_gone_5())
    if not targets_gone_5():
        place_squads([hound_trenches_shank_2_capt_1_squad, hound_trenches_dreg_3_squad, hound_trenches_vandal_1_squad, hound_trenches_vandal_1_squad_1, hound_trenches_serv_2_squad], [])
        sleep_until(squads_dead([hound_trenches_shank_2_capt_1_squad, hound_trenches_dreg_3_squad, hound_trenches_vandal_1_squad, hound_trenches_vandal_1_squad_1, hound_trenches_serv_2_squad], []) or targets_gone_5())
    if not targets_gone_5():
        place_squads([hound_trenches_dreg_2_squad, hound_trenches_vandal_1_dreg_2_squad, hound_trenches_dreg_4_squad, hound_trenches_vandal_1_shank_2_squad, hound_trenches_shank_2_squad], [])
        sleep_until(squads_dead([hound_trenches_dreg_2_squad, hound_trenches_vandal_1_dreg_2_squad, hound_trenches_dreg_4_squad, hound_trenches_vandal_1_shank_2_squad, hound_trenches_shank_2_squad], []) or targets_gone_5())
    trenches_done = true

# the captain of a gun's bunker comes as a player walks in there: the trigger of the same number lies at that gun
@startup()
script sc_captain_1():
    hound_bunker01_captain_player_trigger.reset()
    sleep_until(hound_bunker01_captain_player_trigger.is_triggered())
    place_squads([hound_trenches_capt_1_squad_1], [])

# the captain of a gun's bunker comes as a player walks in there: the trigger of the same number lies at that gun
@startup()
script sc_captain_2():
    hound_bunker02_captain_player_trigger.reset()
    sleep_until(hound_bunker02_captain_player_trigger.is_triggered())
    place_squads([hound_trenches_capt_1_squad_2], [])

# the captain of a gun's bunker comes as a player walks in there: the trigger of the same number lies at that gun
@startup()
script sc_captain_3():
    hound_bunker03_captain_player_trigger.reset()
    sleep_until(hound_bunker03_captain_player_trigger.is_triggered())
    place_squads([hound_trenches_capt_1_squad_3], [])

def trenches_cleared():
    return trenches_done

def begin_tank():
    sc_tank.wake()

script sc_tank():
    # by its name the tank would get the trenches' orders; outside its own area the game counts it as 0 (seen in the lab)
    for sq in [hound_trenches_siva_tank_squad, hound_trenches_reinforce_left_squad, hound_trenches_reinforce_left_squad_2, hound_trenches_reinforce_right_squad, hound_trenches_reinforce_right_squad_2, hound_trenches_melee_left_squad, hound_trenches_melee_right_squad, hound_trenches_reinforce_captain_squad]:
        sq.set_objective(hound_bunker_sivatank_enemy_obj)
    sc_fly_hound_trenches_sivatank_skiff_squad.wake()
    place_squads([hound_trenches_siva_tank_squad], [])
    sc_reinforcements.wake()
    sleep_until(squads_dead([hound_trenches_siva_tank_squad], []))
    tank_done = true

# the reinforcements come while the tank stands, as its health falls (the marks are ours)
script sc_reinforcements():
    sleep_until(tank_done or hound_trenches_siva_tank_squad__tank.get_health_fraction() <= 0.8)
    if not tank_done and hound_trenches_siva_tank_squad__tank.get_health_fraction() > 0:
        sc_fly_hound_trenches_skiff_1_squad.wake()
        sc_fly_hound_trenches_skiff_2_squad.wake()
        sc_fly_hound_trenches_skiff_3_squad.wake()
    sleep_until(tank_done or hound_trenches_siva_tank_squad__tank.get_health_fraction() <= 0.6)
    if not tank_done and hound_trenches_siva_tank_squad__tank.get_health_fraction() > 0:
        place_squads([hound_trenches_reinforce_left_squad, hound_trenches_reinforce_left_squad_2], [])
    sleep_until(tank_done or hound_trenches_siva_tank_squad__tank.get_health_fraction() <= 0.4)
    if not tank_done and hound_trenches_siva_tank_squad__tank.get_health_fraction() > 0:
        place_squads([hound_trenches_reinforce_right_squad, hound_trenches_reinforce_right_squad_2], [])
    sleep_until(tank_done or hound_trenches_siva_tank_squad__tank.get_health_fraction() <= 0.2)
    if not tank_done and hound_trenches_siva_tank_squad__tank.get_health_fraction() > 0:
        place_squads([hound_trenches_melee_left_squad, hound_trenches_melee_right_squad, hound_trenches_reinforce_captain_squad], [])

def tank_cleared():
    return tank_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_hound_trenches_sivatank_skiff_squad():
    carry_mark(hound_trenches_sivatank_skiff_squad)
    hound_trenches_sivatank_skiff_squad__pilot.place()
    __cs.clear()
    __cs.snap_to(hound_trenches_sivatank_dropship_arrive_sequence, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(hound_trenches_sivatank_dropship_arrive_sequence, 1, false)
    __cs.move_to(hound_trenches_sivatank_dropship_arrive_sequence, 2, false)
    __cs.move_to(hound_trenches_sivatank_dropship_arrive_sequence, 3, true)
    __cs.set_channel_scalar("doors", 1)
    hound_trenches_sivatank_skiff_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_sivatank_skiff_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(hound_trenches_sivatank_dropship_exit_sequence, 0, false)
    __cs.ability("dropship", "exit_25")
    hound_trenches_sivatank_skiff_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_sivatank_skiff_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    hound_trenches_sivatank_skiff_squad__pilot.remove()

script sc_fly_hound_trenches_skiff_1_squad():
    carry_mark(hound_trenches_skiff_1_squad)
    hound_trenches_skiff_1_squad__pilot.place()
    __cs.clear()
    __cs.snap_to(hound_trenches_dropship_1_arrive_sequence, 0)
    __cs.ability("dropship", "enter_45")
    __cs.set_channel_scalar("doors", 1)
    hound_trenches_skiff_1_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_skiff_1_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(hound_trenches_dropship_1_exit_sequence, 0, false)
    __cs.move_to(hound_trenches_dropship_1_exit_sequence, 1, false)
    __cs.ability("dropship", "exit_25")
    hound_trenches_skiff_1_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_skiff_1_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    hound_trenches_skiff_1_squad__pilot.remove()

script sc_fly_hound_trenches_skiff_2_squad():
    carry_mark(hound_trenches_skiff_2_squad)
    hound_trenches_skiff_2_squad__pilot.place()
    __cs.clear()
    __cs.snap_to(hound_trenches_dropship_2_arrive_sequence, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    hound_trenches_skiff_2_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_skiff_2_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(hound_trenches_dropship_2_exit_sequence, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    hound_trenches_skiff_2_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_skiff_2_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    hound_trenches_skiff_2_squad__pilot.remove()

script sc_fly_hound_trenches_skiff_3_squad():
    carry_mark(hound_trenches_skiff_3_squad)
    hound_trenches_skiff_3_squad__pilot.place()
    __cs.clear()
    __cs.snap_to(hound_trenches_dropship_3_arrive_sequence, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    hound_trenches_skiff_3_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_skiff_3_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(hound_trenches_dropship_3_exit_sequence, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    hound_trenches_skiff_3_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(hound_trenches_skiff_3_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    hound_trenches_skiff_3_squad__pilot.remove()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return hound_trench_1_dreg_squad.area_entered()

# Every player of the party has been here (with one player: it has been here).
def passed():
    return hound_trench_1_dreg_squad.area_passed()

# objects of the area: the rows are the content's, the step they are placed in is ours
def place_area_5():
    turret_aagun_destruct_1.o_siva_tendril_cloud.create()
    turret_aagun_destruct_2.o_siva_tendril_cloud.create()
    turret_aagun_destruct_3.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_1.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_2.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_3.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_4.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_5.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_6.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_8.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_10.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_11.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_12.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_13.o_siva_tendril_cloud.create()
    hound_turret_siva_tendril_cloud_14.o_siva_tendril_cloud.create()
    hound_tendril_cloud_bunker01_1.o_siva_tendril_cloud.create()
    hound_tendril_cloud_bunker01_2.o_siva_tendril_cloud.create()
    hound_tendril_cloud_bunker02_1.o_siva_tendril_cloud.create()
    hound_tendril_cloud_bunker02_2.o_siva_tendril_cloud.create()
    hound_tendril_cloud_bunker03_1.o_siva_tendril_cloud.create()
    hound_tendril_cloud_bunker03_2.o_siva_tendril_cloud.create()

# objects of the area: all reported destroyed by the client
def targets_gone_5():
    if turret_aagun_destruct_1.o_siva_tendril_cloud.is_alive():
        return false
    if turret_aagun_destruct_2.o_siva_tendril_cloud.is_alive():
        return false
    if turret_aagun_destruct_3.o_siva_tendril_cloud.is_alive():
        return false
    return true
