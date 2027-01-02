# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_dolphin_dlc03\strike_dolphin_dlc03\enc_dolphin_dome_hive_dlc03.es
#
# The Hive dome: the encounter of phase05 and phase06, in the bundle enc_dolphin_dome_hive_dlc03
# (slice set 80). Ground Hive (three squads and their reinforcements), the hillside (Hive,
# wizards, six exploder thralls, a boomer, cleavers), the Fallen of the hill (four initial squads,
# four hall ambushes, the ledge, four skirmish squads, two ogres, two Hive squads and a skiff with
# its pilot), and Omnigul: she shows herself (sq_bossbattle_boss01, her member wizard01) and is
# fought in her room (sq_finalboss) with the three waves of adds (with their anchors), the thralls
# and exploder thralls. Which squads come when is ours. Not written: the five doppelgangers with
# the Knights and the Hive of their rounds (a recording of the year 1 strike never sent them), the
# skiff's bomb command, the reinforcement timer, the pheromone clouds, the Hive lock and arena
# door controller objects, the boss's heavy and special ammo drops, the invincibility and
# debuff-removal hop-ons, the Ghost prefab, the boss room's volume, the teleport, the AI
# objectives but the rounds' obj_witch_battle (the witch intro and doppelganger objectives, the
# hill's, the adds' and the boss's), the debuff filter, the squad groups (the rows list no
# children). The tendril clouds are made by objects.mjs.

@activity_bundle("enc_dolphin_dome_hive_dlc03")
bool hillside_done = false
bool boss_done = false
trigger_volume tv_fallen_hill_spawn
player_trigger pt_fallen_hill_spawn bind(tv_fallen_hill_spawn)
trigger_volume tv_fallen_hill_start_skirmish
player_trigger pt_fallen_hill_start_skirmish bind(tv_fallen_hill_start_skirmish)
trigger_volume tv_fallen_hill_skiff_drop
player_trigger pt_fallen_hill_skiff_drop bind(tv_fallen_hill_skiff_drop)
trigger_volume tv_spawn_boss_init
player_trigger pt_spawn_boss_init bind(tv_spawn_boss_init)
trigger_volume tv_spawn_boss_attack01
player_trigger pt_spawn_boss_attack01 bind(tv_spawn_boss_attack01)
trigger_volume tv_hill01
player_trigger pt_hill01 bind(tv_hill01)
trigger_volume tv_final_hillside
player_trigger pt_final_hillside bind(tv_final_hillside)
trigger_volume tv_spawn_boss_attack02
player_trigger pt_spawn_boss_attack02 bind(tv_spawn_boss_attack02)
trigger_volume tv_boss_fight
player_trigger pt_boss_fight bind(tv_boss_fight)
squad_member sq_bossbattle_boss01__wizard01
squad_member sq_finalboss__boss
objective obj_witch_battle
sequence seq_wizard_laugh
squad sq_ground_hive01
squad sq_ground_hive02
squad sq_ground_hive03
squad sq_ground_reinforce
static_array<squad, 4> sq_hill_fallen_initial
static_array<squad, 4> sq_hill_fallen_hall_ambush
squad sq_hill_fallen_ledge
static_array<squad, 4> sq_hill_fallen_skirmish
static_array<squad, 2> sq_hill_fallen_hive
squad sq_hill_fallen_ogre
squad sq_hill_fallen_ogre_1
squad sq_hill_fallen_skiff
squad sq_hillside_hive01
squad sq_hillside_hive02
squad sq_hillside_hive03
squad sq_hillside_hive04
squad sq_hillside_thrall01
squad sq_hillside_thrall02
squad sq_hillside_thrall03
squad sq_hillside_cleavers
squad sq_hillside_wizards
squad sq_hillside_thrall04
squad sq_hillside_thrall05
squad sq_hillside_thrall06
squad sq_hillside_boomer01
squad sq_hillside_reinforce
squad sq_bossbattle_boss01
squad sq_finalboss
squad sq_acolytes1
squad sq_bossbattle_boomer1
squad sq_bossbattle_boomer2
squad sq_bossbattle_boomer3
squad sq_boss_add_wave1
squad sq_boss_add_wave1_1
squad sq_boss_add_wave1_2
squad sq_boss_add_wave1_3
squad sq_boss_add_wave1_4
squad sq_boss_add_wave1_5
squad sq_boss_add_wave1_6
squad sq_boss_add_wave1_7
squad sq_boss_add_wave1_8
squad sq_boss_add_wave1_9
squad sq_boss_anchor_wave1
squad sq_boss_anchor_wave1_1
squad sq_boss_anchor_wave1_2
squad sq_boss_anchor_wave1_3
squad sq_boss_anchor_wave1_4
squad sq_bossbattle_wizard1
squad sq_boss_add_wave2
squad sq_boss_add_wave2_1
squad sq_boss_add_wave2_2
squad sq_boss_add_wave2_3
squad sq_boss_add_wave2_4
squad sq_boss_add_wave2_5
squad sq_boss_add_wave2_6
squad sq_boss_add_wave2_7
squad sq_boss_add_wave2_8
squad sq_boss_add_wave2_9
squad sq_boss_add_wave2_10
squad sq_boss_add_wave2_11
squad sq_boss_add_wave2_12
squad sq_boss_add_wave2_13
squad sq_boss_add_wave2_14
squad sq_boss_anchor_wave2
squad sq_boss_anchor_wave2_1
squad sq_boss_anchor_wave2_2
squad sq_bossbattle_wizard2
static_array<squad, 6> sq_boss_add_wave3
static_array<squad, 3> sq_boss_anchor_wave3
squad sq_boss_thrall
squad sq_boss_thrall_1
squad sq_boss_thrall_2
squad sq_boss_thrall_3
squad sq_boss_thrall_4
squad sq_boss_thrall_5
squad sq_boss_thrall_6
squad sq_boss_thrall_7
squad sq_boss_thrall_8
squad sq_boss_thrall_9
squad sq_boss_thrall_10
squad sq_boss_expl_thrall
squad sq_boss_expl_thrall_1
squad sq_boss_expl_thrall_2
squad sq_boss_expl_thrall_3
squad sq_boss_expl_thrall_4
squad sq_boss_expl_thrall_5
squad sq_boss_expl_thrall_6
squad sq_boss_expl_thrall_7
squad sq_boss_expl_thrall_8
squad sq_boss_expl_thrall_9
squad sq_boss_expl_thrall_10
squad sq_bossbattle_wizard2_major
squad_member sq_hill_fallen_skiff__pilot
control_point_set cmd_skiff_idle
control_point_set cmd_skiff_exit
strike_dolphin_dlc03_interact pf_strike_ghost02
c_command_script __cs
strike_dolphin_dlc03_squadwait cw_0
strike_dolphin_dlc03_squadwait cw_1
strike_dolphin_dlc03_squadwait cw_2
strike_dolphin_dlc03_squadwait cw_3
strike_dolphin_dlc03_squadwait cw_4
strike_dolphin_dlc03_squadwait cw_5
strike_dolphin_dlc03_squadwait cw_6
strike_dolphin_dlc03_squadwait cw_7
strike_dolphin_dlc03_squadwait cw_8
strike_dolphin_dlc03_squadwait cw_9
strike_dolphin_dlc03_squadwait cw_10
strike_dolphin_dlc03_squadwait cw_11
strike_dolphin_dlc03_squadwait cw_12
strike_dolphin_dlc03_squadwait cw_13
strike_dolphin_dlc03_squadwait cw_14
strike_dolphin_dlc03_squadwait cw_15
strike_dolphin_dlc03_squadwait cw_16
strike_dolphin_dlc03_squadwait cw_17
strike_dolphin_dlc03_squadwait cw_18
strike_dolphin_dlc03_squadwait cw_19
strike_dolphin_dlc03_squadwait cw_20
strike_dolphin_dlc03_squadwait cw_21
strike_dolphin_dlc03_squadwait cw_22
strike_dolphin_dlc03_squadwait cw_23
strike_dolphin_dlc03_squadwait cw_24
strike_dolphin_dlc03_squadwait cw_25
strike_dolphin_dlc03_squadwait cw_26
strike_dolphin_dlc03_squadwait cw_27
strike_dolphin_dlc03_squadwait cw_28
strike_dolphin_dlc03_squadwait cw_29
strike_dolphin_dlc03_squadwait cw_30
strike_dolphin_dlc03_squadwait cw_31
strike_dolphin_dlc03_squadwait cw_32
strike_dolphin_dlc03_squadwait cw_33
strike_dolphin_dlc03_squadwait cw_34
strike_dolphin_dlc03_squadwait cw_35
static_array<strike_dolphin_dlc03_area_o_siva_tendril_cloud, 7> pf_siva_tendril_cloud

def arm_squad(sq):
    pass

# The wait on a squad (ours, see strike_dolphin_dlc03_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_ground_hive01:
        cw_0.mark()
    if sq == sq_ground_hive02:
        cw_1.mark()
    if sq == sq_ground_hive03:
        cw_2.mark()
    if sq == sq_ground_reinforce:
        cw_3.mark()
    if sq == sq_hill_fallen_ledge:
        cw_4.mark()
    if sq == sq_hill_fallen_initial[0]:
        cw_5.mark()
    if sq == sq_hill_fallen_initial[1]:
        cw_6.mark()
    if sq == sq_hill_fallen_initial[2]:
        cw_7.mark()
    if sq == sq_hill_fallen_initial[3]:
        cw_8.mark()
    if sq == sq_hill_fallen_hall_ambush[0]:
        cw_9.mark()
    if sq == sq_hill_fallen_hall_ambush[1]:
        cw_10.mark()
    if sq == sq_hill_fallen_hall_ambush[2]:
        cw_11.mark()
    if sq == sq_hill_fallen_hall_ambush[3]:
        cw_12.mark()
    if sq == sq_hill_fallen_ogre:
        cw_13.mark()
    if sq == sq_hill_fallen_ogre_1:
        cw_14.mark()
    if sq == sq_hill_fallen_skirmish[0]:
        cw_15.mark()
    if sq == sq_hill_fallen_skirmish[1]:
        cw_16.mark()
    if sq == sq_hill_fallen_skirmish[2]:
        cw_17.mark()
    if sq == sq_hill_fallen_skirmish[3]:
        cw_18.mark()
    if sq == sq_hill_fallen_hive[0]:
        cw_19.mark()
    if sq == sq_hill_fallen_hive[1]:
        cw_20.mark()
    if sq == sq_hill_fallen_skiff:
        cw_21.mark()
    if sq == sq_hillside_hive01:
        cw_22.mark()
    if sq == sq_hillside_hive02:
        cw_23.mark()
    if sq == sq_hillside_hive03:
        cw_24.mark()
    if sq == sq_hillside_hive04:
        cw_25.mark()
    if sq == sq_hillside_thrall01:
        cw_26.mark()
    if sq == sq_hillside_thrall02:
        cw_27.mark()
    if sq == sq_hillside_thrall03:
        cw_28.mark()
    if sq == sq_hillside_cleavers:
        cw_29.mark()
    if sq == sq_hillside_wizards:
        cw_30.mark()
    if sq == sq_hillside_thrall04:
        cw_31.mark()
    if sq == sq_hillside_thrall05:
        cw_32.mark()
    if sq == sq_hillside_thrall06:
        cw_33.mark()
    if sq == sq_hillside_boomer01:
        cw_34.mark()
    if sq == sq_hillside_reinforce:
        cw_35.mark()
    pass

def squad_gone(sq):
    if sq == sq_ground_hive01:
        return cw_0.gone(sq_ground_hive01, "sq_ground_hive01", false, "")
    if sq == sq_ground_hive02:
        return cw_1.gone(sq_ground_hive02, "sq_ground_hive02", false, "")
    if sq == sq_ground_hive03:
        return cw_2.gone(sq_ground_hive03, "sq_ground_hive03", false, "")
    if sq == sq_ground_reinforce:
        return cw_3.gone(sq_ground_reinforce, "sq_ground_reinforce", false, "")
    if sq == sq_hill_fallen_ledge:
        return cw_4.gone(sq_hill_fallen_ledge, "sq_hill_fallen_ledge", false, "")
    if sq == sq_hill_fallen_initial[0]:
        return cw_5.gone(sq_hill_fallen_initial[0], "sq_hill_fallen_initial[0]", false, "")
    if sq == sq_hill_fallen_initial[1]:
        return cw_6.gone(sq_hill_fallen_initial[1], "sq_hill_fallen_initial[1]", false, "")
    if sq == sq_hill_fallen_initial[2]:
        return cw_7.gone(sq_hill_fallen_initial[2], "sq_hill_fallen_initial[2]", false, "")
    if sq == sq_hill_fallen_initial[3]:
        return cw_8.gone(sq_hill_fallen_initial[3], "sq_hill_fallen_initial[3]", false, "")
    if sq == sq_hill_fallen_hall_ambush[0]:
        return cw_9.gone(sq_hill_fallen_hall_ambush[0], "sq_hill_fallen_hall_ambush[0]", false, "")
    if sq == sq_hill_fallen_hall_ambush[1]:
        return cw_10.gone(sq_hill_fallen_hall_ambush[1], "sq_hill_fallen_hall_ambush[1]", false, "")
    if sq == sq_hill_fallen_hall_ambush[2]:
        return cw_11.gone(sq_hill_fallen_hall_ambush[2], "sq_hill_fallen_hall_ambush[2]", false, "")
    if sq == sq_hill_fallen_hall_ambush[3]:
        return cw_12.gone(sq_hill_fallen_hall_ambush[3], "sq_hill_fallen_hall_ambush[3]", false, "")
    if sq == sq_hill_fallen_ogre:
        return cw_13.gone(sq_hill_fallen_ogre, "sq_hill_fallen_ogre", false, "")
    if sq == sq_hill_fallen_ogre_1:
        return cw_14.gone(sq_hill_fallen_ogre_1, "sq_hill_fallen_ogre_1", false, "")
    if sq == sq_hill_fallen_skirmish[0]:
        return cw_15.gone(sq_hill_fallen_skirmish[0], "sq_hill_fallen_skirmish[0]", false, "")
    if sq == sq_hill_fallen_skirmish[1]:
        return cw_16.gone(sq_hill_fallen_skirmish[1], "sq_hill_fallen_skirmish[1]", false, "")
    if sq == sq_hill_fallen_skirmish[2]:
        return cw_17.gone(sq_hill_fallen_skirmish[2], "sq_hill_fallen_skirmish[2]", false, "")
    if sq == sq_hill_fallen_skirmish[3]:
        return cw_18.gone(sq_hill_fallen_skirmish[3], "sq_hill_fallen_skirmish[3]", false, "")
    if sq == sq_hill_fallen_hive[0]:
        return cw_19.gone(sq_hill_fallen_hive[0], "sq_hill_fallen_hive[0]", false, "")
    if sq == sq_hill_fallen_hive[1]:
        return cw_20.gone(sq_hill_fallen_hive[1], "sq_hill_fallen_hive[1]", false, "")
    if sq == sq_hill_fallen_skiff:
        return cw_21.skip("sq_hill_fallen_skiff")
    if sq == sq_hillside_hive01:
        return cw_22.gone(sq_hillside_hive01, "sq_hillside_hive01", false, "")
    if sq == sq_hillside_hive02:
        return cw_23.gone(sq_hillside_hive02, "sq_hillside_hive02", false, "")
    if sq == sq_hillside_hive03:
        return cw_24.gone(sq_hillside_hive03, "sq_hillside_hive03", false, "")
    if sq == sq_hillside_hive04:
        return cw_25.gone(sq_hillside_hive04, "sq_hillside_hive04", false, "")
    if sq == sq_hillside_thrall01:
        return cw_26.gone(sq_hillside_thrall01, "sq_hillside_thrall01", false, "")
    if sq == sq_hillside_thrall02:
        return cw_27.gone(sq_hillside_thrall02, "sq_hillside_thrall02", false, "")
    if sq == sq_hillside_thrall03:
        return cw_28.gone(sq_hillside_thrall03, "sq_hillside_thrall03", false, "")
    if sq == sq_hillside_cleavers:
        return cw_29.gone(sq_hillside_cleavers, "sq_hillside_cleavers", false, "")
    if sq == sq_hillside_wizards:
        return cw_30.gone(sq_hillside_wizards, "sq_hillside_wizards", false, "")
    if sq == sq_hillside_thrall04:
        return cw_31.gone(sq_hillside_thrall04, "sq_hillside_thrall04", false, "")
    if sq == sq_hillside_thrall05:
        return cw_32.gone(sq_hillside_thrall05, "sq_hillside_thrall05", false, "")
    if sq == sq_hillside_thrall06:
        return cw_33.gone(sq_hillside_thrall06, "sq_hillside_thrall06", false, "")
    if sq == sq_hillside_boomer01:
        return cw_34.gone(sq_hillside_boomer01, "sq_hillside_boomer01", false, "")
    if sq == sq_hillside_reinforce:
        return cw_35.gone(sq_hillside_reinforce, "sq_hillside_reinforce", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_ground_hive01, "sq_ground_hive01", false, "") or held
        held = cw_1.observe(sq_ground_hive02, "sq_ground_hive02", false, "") or held
        held = cw_2.observe(sq_ground_hive03, "sq_ground_hive03", false, "") or held
        held = cw_3.observe(sq_ground_reinforce, "sq_ground_reinforce", false, "") or held
        held = cw_4.observe(sq_hill_fallen_ledge, "sq_hill_fallen_ledge", false, "") or held
        held = cw_5.observe(sq_hill_fallen_initial[0], "sq_hill_fallen_initial[0]", false, "") or held
        held = cw_6.observe(sq_hill_fallen_initial[1], "sq_hill_fallen_initial[1]", false, "") or held
        held = cw_7.observe(sq_hill_fallen_initial[2], "sq_hill_fallen_initial[2]", false, "") or held
        held = cw_8.observe(sq_hill_fallen_initial[3], "sq_hill_fallen_initial[3]", false, "") or held
        held = cw_9.observe(sq_hill_fallen_hall_ambush[0], "sq_hill_fallen_hall_ambush[0]", false, "") or held
        held = cw_10.observe(sq_hill_fallen_hall_ambush[1], "sq_hill_fallen_hall_ambush[1]", false, "") or held
        held = cw_11.observe(sq_hill_fallen_hall_ambush[2], "sq_hill_fallen_hall_ambush[2]", false, "") or held
        held = cw_12.observe(sq_hill_fallen_hall_ambush[3], "sq_hill_fallen_hall_ambush[3]", false, "") or held
        held = cw_13.observe(sq_hill_fallen_ogre, "sq_hill_fallen_ogre", false, "") or held
        held = cw_14.observe(sq_hill_fallen_ogre_1, "sq_hill_fallen_ogre_1", false, "") or held
        held = cw_15.observe(sq_hill_fallen_skirmish[0], "sq_hill_fallen_skirmish[0]", false, "") or held
        held = cw_16.observe(sq_hill_fallen_skirmish[1], "sq_hill_fallen_skirmish[1]", false, "") or held
        held = cw_17.observe(sq_hill_fallen_skirmish[2], "sq_hill_fallen_skirmish[2]", false, "") or held
        held = cw_18.observe(sq_hill_fallen_skirmish[3], "sq_hill_fallen_skirmish[3]", false, "") or held
        held = cw_19.observe(sq_hill_fallen_hive[0], "sq_hill_fallen_hive[0]", false, "") or held
        held = cw_20.observe(sq_hill_fallen_hive[1], "sq_hill_fallen_hive[1]", false, "") or held
        held = cw_22.observe(sq_hillside_hive01, "sq_hillside_hive01", false, "") or held
        held = cw_23.observe(sq_hillside_hive02, "sq_hillside_hive02", false, "") or held
        held = cw_24.observe(sq_hillside_hive03, "sq_hillside_hive03", false, "") or held
        held = cw_25.observe(sq_hillside_hive04, "sq_hillside_hive04", false, "") or held
        held = cw_26.observe(sq_hillside_thrall01, "sq_hillside_thrall01", false, "") or held
        held = cw_27.observe(sq_hillside_thrall02, "sq_hillside_thrall02", false, "") or held
        held = cw_28.observe(sq_hillside_thrall03, "sq_hillside_thrall03", false, "") or held
        held = cw_29.observe(sq_hillside_cleavers, "sq_hillside_cleavers", false, "") or held
        held = cw_30.observe(sq_hillside_wizards, "sq_hillside_wizards", false, "") or held
        held = cw_31.observe(sq_hillside_thrall04, "sq_hillside_thrall04", false, "") or held
        held = cw_32.observe(sq_hillside_thrall05, "sq_hillside_thrall05", false, "") or held
        held = cw_33.observe(sq_hillside_thrall06, "sq_hillside_thrall06", false, "") or held
        held = cw_34.observe(sq_hillside_boomer01, "sq_hillside_boomer01", false, "") or held
        held = cw_35.observe(sq_hillside_reinforce, "sq_hillside_reinforce", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_dolphin_dlc03: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_35.pending():
            if idle_after([sq_ground_hive01, sq_ground_hive02, sq_ground_hive03, sq_ground_reinforce, sq_hill_fallen_ledge, sq_hill_fallen_initial[0], sq_hill_fallen_initial[1], sq_hill_fallen_initial[2], sq_hill_fallen_initial[3], sq_hill_fallen_hall_ambush[0], sq_hill_fallen_hall_ambush[1], sq_hill_fallen_hall_ambush[2], sq_hill_fallen_hall_ambush[3], sq_hill_fallen_ogre, sq_hill_fallen_ogre_1, sq_hill_fallen_skirmish[0], sq_hill_fallen_skirmish[1], sq_hill_fallen_skirmish[2], sq_hill_fallen_skirmish[3], sq_hill_fallen_hive[0], sq_hill_fallen_hive[1], sq_hillside_hive01, sq_hillside_hive02, sq_hillside_hive03, sq_hillside_hive04, sq_hillside_thrall01, sq_hillside_thrall02, sq_hillside_thrall03, sq_hillside_cleavers, sq_hillside_wizards, sq_hillside_thrall04, sq_hillside_thrall05, sq_hillside_thrall06, sq_hillside_boomer01, sq_hillside_reinforce], []) > 0:
                cw_0.give_up("sq_ground_hive01", sq_ground_hive01, false)
                cw_1.give_up("sq_ground_hive02", sq_ground_hive02, false)
                cw_2.give_up("sq_ground_hive03", sq_ground_hive03, false)
                cw_3.give_up("sq_ground_reinforce", sq_ground_reinforce, false)
                cw_4.give_up("sq_hill_fallen_ledge", sq_hill_fallen_ledge, true)
                cw_5.give_up("sq_hill_fallen_initial[0]", sq_hill_fallen_initial[0], false)
                cw_6.give_up("sq_hill_fallen_initial[1]", sq_hill_fallen_initial[1], false)
                cw_7.give_up("sq_hill_fallen_initial[2]", sq_hill_fallen_initial[2], false)
                cw_8.give_up("sq_hill_fallen_initial[3]", sq_hill_fallen_initial[3], true)
                cw_9.give_up("sq_hill_fallen_hall_ambush[0]", sq_hill_fallen_hall_ambush[0], true)
                cw_10.give_up("sq_hill_fallen_hall_ambush[1]", sq_hill_fallen_hall_ambush[1], true)
                cw_11.give_up("sq_hill_fallen_hall_ambush[2]", sq_hill_fallen_hall_ambush[2], true)
                cw_12.give_up("sq_hill_fallen_hall_ambush[3]", sq_hill_fallen_hall_ambush[3], true)
                cw_13.give_up("sq_hill_fallen_ogre", sq_hill_fallen_ogre, true)
                cw_14.give_up("sq_hill_fallen_ogre_1", sq_hill_fallen_ogre_1, true)
                cw_15.give_up("sq_hill_fallen_skirmish[0]", sq_hill_fallen_skirmish[0], false)
                cw_16.give_up("sq_hill_fallen_skirmish[1]", sq_hill_fallen_skirmish[1], true)
                cw_17.give_up("sq_hill_fallen_skirmish[2]", sq_hill_fallen_skirmish[2], false)
                cw_18.give_up("sq_hill_fallen_skirmish[3]", sq_hill_fallen_skirmish[3], true)
                cw_19.give_up("sq_hill_fallen_hive[0]", sq_hill_fallen_hive[0], true)
                cw_20.give_up("sq_hill_fallen_hive[1]", sq_hill_fallen_hive[1], true)
                cw_22.give_up("sq_hillside_hive01", sq_hillside_hive01, true)
                cw_23.give_up("sq_hillside_hive02", sq_hillside_hive02, false)
                cw_24.give_up("sq_hillside_hive03", sq_hillside_hive03, false)
                cw_25.give_up("sq_hillside_hive04", sq_hillside_hive04, false)
                cw_26.give_up("sq_hillside_thrall01", sq_hillside_thrall01, false)
                cw_27.give_up("sq_hillside_thrall02", sq_hillside_thrall02, false)
                cw_28.give_up("sq_hillside_thrall03", sq_hillside_thrall03, false)
                cw_29.give_up("sq_hillside_cleavers", sq_hillside_cleavers, false)
                cw_30.give_up("sq_hillside_wizards", sq_hillside_wizards, false)
                cw_31.give_up("sq_hillside_thrall04", sq_hillside_thrall04, false)
                cw_32.give_up("sq_hillside_thrall05", sq_hillside_thrall05, false)
                cw_33.give_up("sq_hillside_thrall06", sq_hillside_thrall06, false)
                cw_34.give_up("sq_hillside_boomer01", sq_hillside_boomer01, true)
                cw_35.give_up("sq_hillside_reinforce", sq_hillside_reinforce, true)
            elif (cw_0.met(sq_ground_hive01) or cw_1.met(sq_ground_hive02) or cw_2.met(sq_ground_hive03) or cw_3.met(sq_ground_reinforce) or cw_4.met(sq_hill_fallen_ledge) or cw_5.met(sq_hill_fallen_initial[0]) or cw_6.met(sq_hill_fallen_initial[1]) or cw_7.met(sq_hill_fallen_initial[2]) or cw_8.met(sq_hill_fallen_initial[3]) or cw_9.met(sq_hill_fallen_hall_ambush[0]) or cw_10.met(sq_hill_fallen_hall_ambush[1]) or cw_11.met(sq_hill_fallen_hall_ambush[2]) or cw_12.met(sq_hill_fallen_hall_ambush[3]) or cw_13.met(sq_hill_fallen_ogre) or cw_14.met(sq_hill_fallen_ogre_1) or cw_15.met(sq_hill_fallen_skirmish[0]) or cw_16.met(sq_hill_fallen_skirmish[1]) or cw_17.met(sq_hill_fallen_skirmish[2]) or cw_18.met(sq_hill_fallen_skirmish[3]) or cw_19.met(sq_hill_fallen_hive[0]) or cw_20.met(sq_hill_fallen_hive[1]) or cw_22.met(sq_hillside_hive01) or cw_23.met(sq_hillside_hive02) or cw_24.met(sq_hillside_hive03) or cw_25.met(sq_hillside_hive04) or cw_26.met(sq_hillside_thrall01) or cw_27.met(sq_hillside_thrall02) or cw_28.met(sq_hillside_thrall03) or cw_29.met(sq_hillside_cleavers) or cw_30.met(sq_hillside_wizards) or cw_31.met(sq_hillside_thrall04) or cw_32.met(sq_hillside_thrall05) or cw_33.met(sq_hillside_thrall06) or cw_34.met(sq_hillside_boomer01) or cw_35.met(sq_hillside_reinforce)) and fight_quiet([sq_ground_hive01, sq_ground_hive02, sq_ground_hive03, sq_ground_reinforce, sq_hill_fallen_ledge, sq_hill_fallen_initial[0], sq_hill_fallen_initial[1], sq_hill_fallen_initial[2], sq_hill_fallen_initial[3], sq_hill_fallen_hall_ambush[0], sq_hill_fallen_hall_ambush[1], sq_hill_fallen_hall_ambush[2], sq_hill_fallen_hall_ambush[3], sq_hill_fallen_ogre, sq_hill_fallen_ogre_1, sq_hill_fallen_skirmish[0], sq_hill_fallen_skirmish[1], sq_hill_fallen_skirmish[2], sq_hill_fallen_skirmish[3], sq_hill_fallen_hive[0], sq_hill_fallen_hive[1], sq_hillside_hive01, sq_hillside_hive02, sq_hillside_hive03, sq_hillside_hive04, sq_hillside_thrall01, sq_hillside_thrall02, sq_hillside_thrall03, sq_hillside_cleavers, sq_hillside_wizards, sq_hillside_thrall04, sq_hillside_thrall05, sq_hillside_thrall06, sq_hillside_boomer01, sq_hillside_reinforce]):
                cw_0.leave_out("sq_ground_hive01", sq_ground_hive01)
                cw_1.leave_out("sq_ground_hive02", sq_ground_hive02)
                cw_2.leave_out("sq_ground_hive03", sq_ground_hive03)
                cw_3.leave_out("sq_ground_reinforce", sq_ground_reinforce)
                cw_4.leave_out("sq_hill_fallen_ledge", sq_hill_fallen_ledge)
                cw_5.leave_out("sq_hill_fallen_initial[0]", sq_hill_fallen_initial[0])
                cw_6.leave_out("sq_hill_fallen_initial[1]", sq_hill_fallen_initial[1])
                cw_7.leave_out("sq_hill_fallen_initial[2]", sq_hill_fallen_initial[2])
                cw_8.leave_out("sq_hill_fallen_initial[3]", sq_hill_fallen_initial[3])
                cw_9.leave_out("sq_hill_fallen_hall_ambush[0]", sq_hill_fallen_hall_ambush[0])
                cw_10.leave_out("sq_hill_fallen_hall_ambush[1]", sq_hill_fallen_hall_ambush[1])
                cw_11.leave_out("sq_hill_fallen_hall_ambush[2]", sq_hill_fallen_hall_ambush[2])
                cw_12.leave_out("sq_hill_fallen_hall_ambush[3]", sq_hill_fallen_hall_ambush[3])
                cw_13.leave_out("sq_hill_fallen_ogre", sq_hill_fallen_ogre)
                cw_14.leave_out("sq_hill_fallen_ogre_1", sq_hill_fallen_ogre_1)
                cw_15.leave_out("sq_hill_fallen_skirmish[0]", sq_hill_fallen_skirmish[0])
                cw_16.leave_out("sq_hill_fallen_skirmish[1]", sq_hill_fallen_skirmish[1])
                cw_17.leave_out("sq_hill_fallen_skirmish[2]", sq_hill_fallen_skirmish[2])
                cw_18.leave_out("sq_hill_fallen_skirmish[3]", sq_hill_fallen_skirmish[3])
                cw_19.leave_out("sq_hill_fallen_hive[0]", sq_hill_fallen_hive[0])
                cw_20.leave_out("sq_hill_fallen_hive[1]", sq_hill_fallen_hive[1])
                cw_22.leave_out("sq_hillside_hive01", sq_hillside_hive01)
                cw_23.leave_out("sq_hillside_hive02", sq_hillside_hive02)
                cw_24.leave_out("sq_hillside_hive03", sq_hillside_hive03)
                cw_25.leave_out("sq_hillside_hive04", sq_hillside_hive04)
                cw_26.leave_out("sq_hillside_thrall01", sq_hillside_thrall01)
                cw_27.leave_out("sq_hillside_thrall02", sq_hillside_thrall02)
                cw_28.leave_out("sq_hillside_thrall03", sq_hillside_thrall03)
                cw_29.leave_out("sq_hillside_cleavers", sq_hillside_cleavers)
                cw_30.leave_out("sq_hillside_wizards", sq_hillside_wizards)
                cw_31.leave_out("sq_hillside_thrall04", sq_hillside_thrall04)
                cw_32.leave_out("sq_hillside_thrall05", sq_hillside_thrall05)
                cw_33.leave_out("sq_hillside_thrall06", sq_hillside_thrall06)
                cw_34.leave_out("sq_hillside_boomer01", sq_hillside_boomer01)
                cw_35.leave_out("sq_hillside_reinforce", sq_hillside_reinforce)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_hill_fallen_ledge:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_initial[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_hall_ambush[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_hall_ambush[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_hall_ambush[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_hall_ambush[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_ogre:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_ogre_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_skirmish[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_skirmish[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_hive[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hill_fallen_hive[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hillside_hive01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hillside_boomer01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hillside_reinforce:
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
    if sq == sq_ground_hive01:
        return cw_0.still_for()
    if sq == sq_ground_hive02:
        return cw_1.still_for()
    if sq == sq_ground_hive03:
        return cw_2.still_for()
    if sq == sq_ground_reinforce:
        return cw_3.still_for()
    if sq == sq_hill_fallen_ledge:
        return cw_4.still_for()
    if sq == sq_hill_fallen_initial[0]:
        return cw_5.still_for()
    if sq == sq_hill_fallen_initial[1]:
        return cw_6.still_for()
    if sq == sq_hill_fallen_initial[2]:
        return cw_7.still_for()
    if sq == sq_hill_fallen_initial[3]:
        return cw_8.still_for()
    if sq == sq_hill_fallen_hall_ambush[0]:
        return cw_9.still_for()
    if sq == sq_hill_fallen_hall_ambush[1]:
        return cw_10.still_for()
    if sq == sq_hill_fallen_hall_ambush[2]:
        return cw_11.still_for()
    if sq == sq_hill_fallen_hall_ambush[3]:
        return cw_12.still_for()
    if sq == sq_hill_fallen_ogre:
        return cw_13.still_for()
    if sq == sq_hill_fallen_ogre_1:
        return cw_14.still_for()
    if sq == sq_hill_fallen_skirmish[0]:
        return cw_15.still_for()
    if sq == sq_hill_fallen_skirmish[1]:
        return cw_16.still_for()
    if sq == sq_hill_fallen_skirmish[2]:
        return cw_17.still_for()
    if sq == sq_hill_fallen_skirmish[3]:
        return cw_18.still_for()
    if sq == sq_hill_fallen_hive[0]:
        return cw_19.still_for()
    if sq == sq_hill_fallen_hive[1]:
        return cw_20.still_for()
    if sq == sq_hillside_hive01:
        return cw_22.still_for()
    if sq == sq_hillside_hive02:
        return cw_23.still_for()
    if sq == sq_hillside_hive03:
        return cw_24.still_for()
    if sq == sq_hillside_hive04:
        return cw_25.still_for()
    if sq == sq_hillside_thrall01:
        return cw_26.still_for()
    if sq == sq_hillside_thrall02:
        return cw_27.still_for()
    if sq == sq_hillside_thrall03:
        return cw_28.still_for()
    if sq == sq_hillside_cleavers:
        return cw_29.still_for()
    if sq == sq_hillside_wizards:
        return cw_30.still_for()
    if sq == sq_hillside_thrall04:
        return cw_31.still_for()
    if sq == sq_hillside_thrall05:
        return cw_32.still_for()
    if sq == sq_hillside_thrall06:
        return cw_33.still_for()
    if sq == sq_hillside_boomer01:
        return cw_34.still_for()
    if sq == sq_hillside_reinforce:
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

def arm_console():
    pf_strike_ghost02.arm()

def console_used():
    return pf_strike_ghost02.used()

def disarm_console():
    pf_strike_ghost02.disarm()

def begin_ground():
    sc_ground.wake()

script sc_ground():
    fight([sq_ground_hive01], [])
    fight([sq_ground_hive02, sq_ground_hive03], [])
    fight([sq_ground_reinforce], [])

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_ground_hive01.area_entered()

def begin_hillside():
    sc_hillside.wake()

# The Fallen of the hill at their volumes; the Hive of the hillside at the attack volumes in the order
# of their names (ours).
script sc_hillside():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. reset() forgets an earlier fire and
    # the party that has passed is not reported again: arm only what has not fired.
    if not pt_fallen_hill_spawn.is_triggered():
        pt_fallen_hill_spawn.reset()
    if not pt_fallen_hill_start_skirmish.is_triggered():
        pt_fallen_hill_start_skirmish.reset()
    if not pt_fallen_hill_skiff_drop.is_triggered():
        pt_fallen_hill_skiff_drop.reset()
    if not pt_spawn_boss_attack01.is_triggered():
        pt_spawn_boss_attack01.reset()
    if not pt_hill01.is_triggered():
        pt_hill01.reset()
    if not pt_spawn_boss_attack02.is_triggered():
        pt_spawn_boss_attack02.reset()
    if not pt_final_hillside.is_triggered():
        pt_final_hillside.reset()
    sleep_until(pt_fallen_hill_spawn.is_triggered())
    place_squads([sq_hill_fallen_ledge], [sq_hill_fallen_initial, sq_hill_fallen_hall_ambush])
    squads_dead([sq_hill_fallen_ledge], [sq_hill_fallen_initial, sq_hill_fallen_hall_ambush])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_fallen_hill_start_skirmish.is_triggered())
    place_squads([sq_hill_fallen_ogre, sq_hill_fallen_ogre_1], [sq_hill_fallen_skirmish, sq_hill_fallen_hive])
    squads_dead([sq_hill_fallen_ogre, sq_hill_fallen_ogre_1], [sq_hill_fallen_skirmish, sq_hill_fallen_hive])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_fallen_hill_skiff_drop.is_triggered())
    sc_fly_sq_hill_fallen_skiff.wake()
    squads_dead([sq_hill_fallen_skiff], [])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_spawn_boss_attack01.is_triggered())
    place_squads([sq_hillside_hive01, sq_hillside_hive02], [])
    squads_dead([sq_hillside_hive01, sq_hillside_hive02], [])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_hill01.is_triggered())
    place_squads([sq_hillside_hive03, sq_hillside_hive04, sq_hillside_thrall01, sq_hillside_thrall02, sq_hillside_thrall03, sq_hillside_cleavers], [])
    squads_dead([sq_hillside_hive03, sq_hillside_hive04, sq_hillside_thrall01, sq_hillside_thrall02, sq_hillside_thrall03, sq_hillside_cleavers], [])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_spawn_boss_attack02.is_triggered())
    place_squads([sq_hillside_wizards, sq_hillside_thrall04, sq_hillside_thrall05, sq_hillside_thrall06, sq_hillside_boomer01, sq_hillside_reinforce], [])
    squads_dead([sq_hillside_wizards, sq_hillside_thrall04, sq_hillside_thrall05, sq_hillside_thrall06, sq_hillside_boomer01, sq_hillside_reinforce], [])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_final_hillside.is_triggered())
    sleep_until(squads_dead([sq_hill_fallen_ledge], [sq_hill_fallen_initial, sq_hill_fallen_hall_ambush]))
    sleep_until(squads_dead([sq_hill_fallen_ogre, sq_hill_fallen_ogre_1], [sq_hill_fallen_skirmish, sq_hill_fallen_hive]))
    sleep_until(squads_dead([sq_hill_fallen_skiff], []))
    sleep_until(squads_dead([sq_hillside_hive01, sq_hillside_hive02], []))
    sleep_until(squads_dead([sq_hillside_hive03, sq_hillside_hive04, sq_hillside_thrall01, sq_hillside_thrall02, sq_hillside_thrall03, sq_hillside_cleavers], []))
    sleep_until(squads_dead([sq_hillside_wizards, sq_hillside_thrall04, sq_hillside_thrall05, sq_hillside_thrall06, sq_hillside_boomer01, sq_hillside_reinforce], []))
    hillside_done = true

def hillside_cleared():
    return hillside_done

def begin_boss():
    sc_boss.wake()

# One Omnigul, as a recording of the year 1 strike shows it (cosmo_portal_2), by analogy: she shows herself, then fights in her room
# until she dies, and that alone ends it. The three waves the rows of this version name come at three quarters, half and a quarter of
# her health, or after the times of that recording (which wave comes when is ours). Her helpers get the objective those of year 1 have:
# left to the host, some take the one of the room before (nearest).
script sc_boss():
    place_squads([sq_bossbattle_boss01], [])
    # she leaves at half health (ours, as in cosmo_portal_2; that she flees is a tester's account of the original); killed first, the fight goes on the same
    sleep_until_timeout(sq_bossbattle_boss01__wizard01.is_alive(), 30)  # open value: ours
    sleep_until(not sq_bossbattle_boss01__wizard01.is_alive() or sq_bossbattle_boss01__wizard01.get_health_fraction() <= 0.5)
    sq_bossbattle_boss01.remove()
    for sq in [sq_acolytes1, sq_bossbattle_boomer1, sq_bossbattle_boomer2, sq_bossbattle_boomer3, sq_bossbattle_wizard1, sq_bossbattle_wizard2, sq_bossbattle_wizard2_major]:
        sq.set_objective(obj_witch_battle)
    seq_wizard_laugh.start()
    place_squads([sq_finalboss], [])
    place_squads([sq_acolytes1, sq_bossbattle_boomer1, sq_bossbattle_boomer2, sq_bossbattle_boomer3], [])
    sc_waves.wake()
    wait_fall(sq_finalboss__boss)
    sc_waves.kill()
    boss_done = true

script sc_waves():
    sleep_until_timeout(sq_finalboss.was_reported_alive() and sq_finalboss__boss.get_health_fraction() <= 0.75, 130)
    seq_wizard_laugh.start()
    place_squads([sq_boss_add_wave1, sq_boss_add_wave1_1, sq_boss_add_wave1_2, sq_boss_add_wave1_3, sq_boss_add_wave1_4, sq_boss_add_wave1_5, sq_boss_add_wave1_6, sq_boss_add_wave1_7, sq_boss_add_wave1_8, sq_boss_add_wave1_9, sq_boss_anchor_wave1, sq_boss_anchor_wave1_1, sq_boss_anchor_wave1_2, sq_boss_anchor_wave1_3, sq_boss_anchor_wave1_4, sq_bossbattle_wizard1], [])
    sleep_until_timeout(sq_finalboss.was_reported_alive() and sq_finalboss__boss.get_health_fraction() <= 0.5, 245)
    seq_wizard_laugh.start()
    place_squads([sq_boss_add_wave2, sq_boss_add_wave2_1, sq_boss_add_wave2_2, sq_boss_add_wave2_3, sq_boss_add_wave2_4, sq_boss_add_wave2_5, sq_boss_add_wave2_6, sq_boss_add_wave2_7, sq_boss_add_wave2_8, sq_boss_add_wave2_9, sq_boss_add_wave2_10, sq_boss_add_wave2_11, sq_boss_add_wave2_12, sq_boss_add_wave2_13, sq_boss_add_wave2_14, sq_boss_anchor_wave2, sq_boss_anchor_wave2_1, sq_boss_anchor_wave2_2, sq_bossbattle_wizard2], [])
    sleep_until_timeout(sq_finalboss.was_reported_alive() and sq_finalboss__boss.get_health_fraction() <= 0.25, 265)
    seq_wizard_laugh.start()
    place_squads([sq_boss_thrall, sq_boss_thrall_1, sq_boss_thrall_2, sq_boss_thrall_3, sq_boss_thrall_4, sq_boss_thrall_5, sq_boss_thrall_6, sq_boss_thrall_7, sq_boss_thrall_8, sq_boss_thrall_9, sq_boss_thrall_10, sq_boss_expl_thrall, sq_boss_expl_thrall_1, sq_boss_expl_thrall_2, sq_boss_expl_thrall_3, sq_boss_expl_thrall_4, sq_boss_expl_thrall_5, sq_boss_expl_thrall_6, sq_boss_expl_thrall_7, sq_boss_expl_thrall_8, sq_boss_expl_thrall_9, sq_boss_expl_thrall_10, sq_bossbattle_wizard2_major], [sq_boss_add_wave3, sq_boss_anchor_wave3])

def boss_dead():
    return boss_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_hill_fallen_skiff():
    carry_mark(sq_hill_fallen_skiff)
    sq_hill_fallen_skiff__pilot.place()
    __cs.clear()
    __cs.snap_to(cmd_skiff_idle, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_hill_fallen_skiff__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_hill_fallen_skiff__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cmd_skiff_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_hill_fallen_skiff__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_hill_fallen_skiff__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_hill_fallen_skiff__pilot.remove()

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_ground_hive01.area_passed()

# objects of the area: the rows are the content's, the step they are placed in is ours
def place_area_7():
    pf_siva_tendril_cloud[0].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[1].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[2].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[3].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[4].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[5].o_siva_tendril_cloud.create()
    pf_siva_tendril_cloud[6].o_siva_tendril_cloud.create()
