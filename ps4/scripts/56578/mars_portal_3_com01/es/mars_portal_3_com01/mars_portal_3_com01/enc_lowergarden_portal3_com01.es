# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_3_com01\mars_portal_3_com01\enc_lowergarden_portal3_com01.es
#
# The lower garden: the encounter of phase_lowergarden, in the bundle
# enc_lowergarden_portal3_com01 (slice set 104). Authored from the row names alone (no
# capture, no script of ours for the base world): the first Vex (four squads and a
# sniper), the harpies and snipers, the Taken (base, sniper, centre, left, right and
# their turrets), the polyps (a, and b with turrets, stealth squads and snipers),
# the two blight bosses, the exits c, d and e (d_1 has a minotaur member) and the two
# named blight squads, and the seven volumes (the gate, the approach, two
# entrances, the centre and two exits). Which squads go with which of the phase's
# objectives, and the order, are ours; the volumes are waited on in the order of
# their names. The Vex barriers at the way on are made and stay down. Not written: the blight and polyp prefabs, the AI objectives,
# the squad groups (the rows list no children), the kill volumes and the props.

@activity_bundle("enc_lowergarden_portal3_com01")
bool lower_done = false
bool waves_done = false
encounter_handle enc_variants
object o_lowergarden_taken_area_fx
mars_portal_3_com01_wave smp_lower1
mars_portal_3_com01_wave smp_lower2
mars_portal_3_com01_wave smp_lower3
mars_portal_3_com01_wave smp_lower4
mars_portal_3_com01_wave smp_lower5
mars_portal_3_com01_wave cloud_sniper1
mars_portal_3_com01_wave cloud_sniper2
mars_portal_3_com01_wave cloud_sniper3
mars_portal_3_com01_wave cloud_sniper4
mars_portal_3_com01_wave cloud_sniper5
mars_portal_3_com01_wave vexcloud_lowgarden
mars_portal_3_com01_wave wave_1_back
mars_portal_3_com01_wave wave_1_front
mars_portal_3_com01_wave wave_1_front_1
mars_portal_3_com01_wave wave_2_front
mars_portal_3_com01_wave wave_2_top
mars_portal_3_com01_wave wave_2_top_1
mars_portal_3_com01_wave wave_2_harpy1
mars_portal_3_com01_wave wave_2_harpy2
mars_portal_3_com01_wave wave_3_back
mars_portal_3_com01_wave wave_3_harpy1
mars_portal_3_com01_wave wave_3_harpy2
mars_portal_3_com01_wave cloud_hydra_top
mars_portal_3_com01_wave cloud_hydra_left
mars_portal_3_com01_wave cloud_hydra_right
mars_portal_3_com01_wave cloud_hydra_front
mars_portal_3_com01_wave wave_boss
bool taken_kill_done = false
bool taken_polyps_done = false
bool taken_boss_done = false
squad sq_harpy_right
squad sq_harpy_left
squad sq_sniper_right
squad sq_sniper_left
squad sq_initial_vex_left_1
squad sq_initial_vex_left_2
squad sq_initial_vex_right_1
squad sq_initial_vex_right_2
squad sq_initial_vex_sniper
squad sq_initial_taken_base
squad sq_initial_taken_sniper
squad sq_initial_taken_center
squad sq_taken_turret_center
squad sq_initial_taken_left
squad sq_taken_turret_left
squad sq_initial_taken_right
squad sq_taken_turret_right
squad sq_taken_polyp_a_1
squad sq_taken_polyp_b_1
squad sq_taken_turret_b_1
squad sq_taken_polyp_b_2
squad sq_taken_turret_b_2
squad sq_taken_polyp_b_3
squad sq_taken_turret_b_3
squad sq_taken_stealth_b_1
squad sq_taken_stealth_b_2
squad sq_taken_stealth_b_3
squad sq_taken_sniper_b_1
squad sq_taken_sniper_b_2
squad sq_taken_sniper_b_3
squad sq_taken_blight_boss_1
squad sq_taken_blight_boss_2
squad sq_taken_exit_c_1
squad sq_taken_exit_c_2
squad sq_taken_exit_c_3
squad sq_taken_exit_d_1
squad sq_taken_exit_d_2
squad sq_taken_exit_e_1
squad sq_taken_exit_e_2
squad sq_taken_blight_named_1
squad sq_taken_blight_named_2
squad_member sq_taken_exit_d_1__minotaur
trigger_volume tv_gate
player_trigger pt_gate bind(tv_gate)
trigger_volume tv_lower_approach
player_trigger pt_lower_approach bind(tv_lower_approach)
trigger_volume tv_lower_entrance_1
player_trigger pt_lower_entrance_1 bind(tv_lower_entrance_1)
trigger_volume tv_lower_entrance_2
player_trigger pt_lower_entrance_2 bind(tv_lower_entrance_2)
trigger_volume tv_lower_center
player_trigger pt_lower_center bind(tv_lower_center)
trigger_volume tv_lower_exit_1
player_trigger pt_lower_exit_1 bind(tv_lower_exit_1)
trigger_volume tv_lower_exit_2
player_trigger pt_lower_exit_2 bind(tv_lower_exit_2)
mars_portal_3_com01_squadwait cw_1
mars_portal_3_com01_squadwait cw_2
mars_portal_3_com01_squadwait cw_3
mars_portal_3_com01_squadwait cw_4
mars_portal_3_com01_squadwait cw_5
mars_portal_3_com01_squadwait cw_6
mars_portal_3_com01_squadwait cw_7
mars_portal_3_com01_squadwait cw_8
mars_portal_3_com01_squadwait cw_9
mars_portal_3_com01_squadwait cw_10
mars_portal_3_com01_squadwait cw_11
mars_portal_3_com01_squadwait cw_12
mars_portal_3_com01_squadwait cw_13
mars_portal_3_com01_squadwait cw_14
mars_portal_3_com01_squadwait cw_15
mars_portal_3_com01_squadwait cw_16
mars_portal_3_com01_squadwait cw_17
mars_portal_3_com01_squadwait cw_18
mars_portal_3_com01_squadwait cw_19
mars_portal_3_com01_squadwait cw_20
mars_portal_3_com01_squadwait cw_21
mars_portal_3_com01_squadwait cw_22
mars_portal_3_com01_squadwait cw_23
mars_portal_3_com01_squadwait cw_24
mars_portal_3_com01_squadwait cw_26
mars_portal_3_com01_squadwait cw_29
mars_portal_3_com01_squadwait cw_30
mars_portal_3_com01_squadwait cw_32
mars_portal_3_com01_squadwait cw_33
mars_portal_3_com01_squadwait cw_34
mars_portal_3_com01_squadwait cw_35
mars_portal_3_com01_squadwait cw_36
mars_portal_3_com01_squadwait cw_37
mars_portal_3_com01_squadwait cw_38
mars_portal_3_com01_squadwait cw_39
mars_portal_3_com01_squadwait cw_40
mars_portal_3_com01_squadwait cw_41
mars_portal_3_com01_squadwait cw_42
mars_portal_3_com01_squadwait cw_43
mars_portal_3_com01_squadwait cw_44
mars_portal_3_com01_squadwait cw_45
mars_portal_3_com01_squadwait cw_46
mars_portal_3_com01_squadwait cw_47
mars_portal_3_com01_squadwait cw_48
mars_portal_3_com01_squadwait cw_49
mars_portal_3_com01_squadwait cw_50
mars_portal_3_com01_squadwait cw_51
mars_portal_3_com01_squadwait cw_52
mars_portal_3_com01_squadwait cw_53
mars_portal_3_com01_squadwait cw_54
mars_portal_3_com01_squadwait cw_55
mars_portal_3_com01_squadwait cw_56
mars_portal_3_com01_squadwait cw_57
mars_portal_3_com01_squadwait cw_58
mars_portal_3_com01_squadwait cw_59
mars_portal_3_com01_squadwait cw_60
mars_portal_3_com01_squadwait cw_61
mars_portal_3_com01_squadwait cw_62
mars_portal_3_com01_squadwait cw_63
mars_portal_3_com01_squadwait cw_64
mars_portal_3_com01_squadwait cw_65
mars_portal_3_com01_squadwait cw_66
mars_portal_3_com01_squadwait cw_67

# The wait on a squad (ours, see mars_portal_3_com01_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
device d_original_door
device d_taken_door
object o_lowergarden_door
def carry_mark(sq):
    if sq == sq_initial_vex_left_2:
        cw_1.mark()
    if sq == sq_initial_vex_right_1:
        cw_2.mark()
    if sq == sq_initial_vex_right_2:
        cw_3.mark()
    if sq == sq_initial_vex_sniper:
        cw_4.mark()
    if sq == sq_harpy_right:
        cw_5.mark()
    if sq == sq_harpy_left:
        cw_6.mark()
    if sq == sq_sniper_right:
        cw_7.mark()
    if sq == sq_sniper_left:
        cw_8.mark()
    if sq == sq_initial_taken_base:
        cw_9.mark()
    if sq == sq_initial_taken_sniper:
        cw_10.mark()
    if sq == sq_initial_taken_center:
        cw_11.mark()
    if sq == sq_taken_turret_center:
        cw_12.mark()
    if sq == sq_initial_taken_left:
        cw_13.mark()
    if sq == sq_taken_turret_left:
        cw_14.mark()
    if sq == sq_initial_taken_right:
        cw_15.mark()
    if sq == sq_taken_turret_right:
        cw_16.mark()
    if sq == sq_taken_polyp_a_1:
        cw_17.mark()
    if sq == sq_taken_polyp_b_1:
        cw_18.mark()
    if sq == sq_taken_turret_b_1:
        cw_19.mark()
    if sq == sq_taken_polyp_b_2:
        cw_20.mark()
    if sq == sq_taken_turret_b_2:
        cw_21.mark()
    if sq == sq_taken_polyp_b_3:
        cw_22.mark()
    if sq == sq_taken_turret_b_3:
        cw_23.mark()
    if sq == sq_taken_stealth_b_1:
        cw_24.mark()
    if sq == sq_taken_stealth_b_3:
        cw_26.mark()
    if sq == sq_taken_sniper_b_3:
        cw_29.mark()
    if sq == sq_taken_blight_boss_1:
        cw_30.mark()
    if sq == sq_taken_exit_c_1:
        cw_32.mark()
    if sq == sq_taken_exit_c_2:
        cw_33.mark()
    if sq == sq_taken_exit_c_3:
        cw_34.mark()
    if sq == sq_taken_exit_d_1:
        cw_35.mark()
    if sq == sq_taken_exit_d_2:
        cw_36.mark()
    if sq == sq_taken_exit_e_1:
        cw_37.mark()
    if sq == sq_taken_exit_e_2:
        cw_38.mark()
    if sq == sq_taken_blight_named_1:
        cw_39.mark()
    if sq == sq_taken_blight_named_2:
        cw_40.mark()
    if sq == smp_lower1._squad[0]:
        cw_41.mark()
    if sq == smp_lower2._squad[0]:
        cw_42.mark()
    if sq == smp_lower3._squad[0]:
        cw_43.mark()
    if sq == smp_lower4._squad[0]:
        cw_44.mark()
    if sq == smp_lower5._squad[0]:
        cw_45.mark()
    if sq == cloud_sniper1._squad[0]:
        cw_46.mark()
    if sq == cloud_sniper2._squad[0]:
        cw_47.mark()
    if sq == cloud_sniper3._squad[0]:
        cw_48.mark()
    if sq == cloud_sniper4._squad[0]:
        cw_49.mark()
    if sq == cloud_sniper5._squad[0]:
        cw_50.mark()
    if sq == vexcloud_lowgarden._squad[0]:
        cw_51.mark()
    if sq == wave_1_back._squad[0]:
        cw_52.mark()
    if sq == wave_1_front._squad[0]:
        cw_53.mark()
    if sq == wave_1_front_1._squad[0]:
        cw_54.mark()
    if sq == wave_2_front._squad[0]:
        cw_55.mark()
    if sq == wave_2_top._squad[0]:
        cw_56.mark()
    if sq == wave_2_top_1._squad[0]:
        cw_57.mark()
    if sq == wave_2_harpy1._squad[0]:
        cw_58.mark()
    if sq == wave_2_harpy2._squad[0]:
        cw_59.mark()
    if sq == wave_3_back._squad[0]:
        cw_60.mark()
    if sq == wave_3_harpy1._squad[0]:
        cw_61.mark()
    if sq == wave_3_harpy2._squad[0]:
        cw_62.mark()
    if sq == cloud_hydra_top._squad[0]:
        cw_63.mark()
    if sq == cloud_hydra_left._squad[0]:
        cw_64.mark()
    if sq == cloud_hydra_right._squad[0]:
        cw_65.mark()
    if sq == cloud_hydra_front._squad[0]:
        cw_66.mark()
    if sq == wave_boss._squad[0]:
        cw_67.mark()
    pass

def squad_gone(sq):
    if sq == sq_initial_vex_left_2:
        return cw_1.gone(sq_initial_vex_left_2, "sq_initial_vex_left_2", false, "")
    if sq == sq_initial_vex_right_1:
        return cw_2.gone(sq_initial_vex_right_1, "sq_initial_vex_right_1", false, "")
    if sq == sq_initial_vex_right_2:
        return cw_3.gone(sq_initial_vex_right_2, "sq_initial_vex_right_2", false, "")
    if sq == sq_initial_vex_sniper:
        return cw_4.gone(sq_initial_vex_sniper, "sq_initial_vex_sniper", false, "")
    if sq == sq_harpy_right:
        return cw_5.gone(sq_harpy_right, "sq_harpy_right", false, "")
    if sq == sq_harpy_left:
        return cw_6.gone(sq_harpy_left, "sq_harpy_left", false, "")
    if sq == sq_sniper_right:
        return cw_7.gone(sq_sniper_right, "sq_sniper_right", false, "")
    if sq == sq_sniper_left:
        return cw_8.gone(sq_sniper_left, "sq_sniper_left", false, "")
    if sq == sq_initial_taken_base:
        return cw_9.gone(sq_initial_taken_base, "sq_initial_taken_base", false, "")
    if sq == sq_initial_taken_sniper:
        return cw_10.gone(sq_initial_taken_sniper, "sq_initial_taken_sniper", false, "")
    if sq == sq_initial_taken_center:
        return cw_11.gone(sq_initial_taken_center, "sq_initial_taken_center", false, "")
    if sq == sq_taken_turret_center:
        return cw_12.gone(sq_taken_turret_center, "sq_taken_turret_center", false, "")
    if sq == sq_initial_taken_left:
        return cw_13.gone(sq_initial_taken_left, "sq_initial_taken_left", false, "")
    if sq == sq_taken_turret_left:
        return cw_14.gone(sq_taken_turret_left, "sq_taken_turret_left", false, "")
    if sq == sq_initial_taken_right:
        return cw_15.gone(sq_initial_taken_right, "sq_initial_taken_right", false, "")
    if sq == sq_taken_turret_right:
        return cw_16.gone(sq_taken_turret_right, "sq_taken_turret_right", false, "")
    if sq == sq_taken_polyp_a_1:
        return cw_17.gone(sq_taken_polyp_a_1, "sq_taken_polyp_a_1", false, "")
    if sq == sq_taken_polyp_b_1:
        return cw_18.gone(sq_taken_polyp_b_1, "sq_taken_polyp_b_1", false, "")
    if sq == sq_taken_turret_b_1:
        return cw_19.gone(sq_taken_turret_b_1, "sq_taken_turret_b_1", false, "")
    if sq == sq_taken_polyp_b_2:
        return cw_20.gone(sq_taken_polyp_b_2, "sq_taken_polyp_b_2", false, "")
    if sq == sq_taken_turret_b_2:
        return cw_21.gone(sq_taken_turret_b_2, "sq_taken_turret_b_2", false, "")
    if sq == sq_taken_polyp_b_3:
        return cw_22.gone(sq_taken_polyp_b_3, "sq_taken_polyp_b_3", false, "")
    if sq == sq_taken_turret_b_3:
        return cw_23.gone(sq_taken_turret_b_3, "sq_taken_turret_b_3", false, "")
    if sq == sq_taken_stealth_b_1:
        return cw_24.gone(sq_taken_stealth_b_1, "sq_taken_stealth_b_1", false, "")
    if sq == sq_taken_stealth_b_3:
        return cw_26.gone(sq_taken_stealth_b_3, "sq_taken_stealth_b_3", false, "")
    if sq == sq_taken_sniper_b_3:
        return cw_29.gone(sq_taken_sniper_b_3, "sq_taken_sniper_b_3", false, "")
    if sq == sq_taken_blight_boss_1:
        return cw_30.gone(sq_taken_blight_boss_1, "sq_taken_blight_boss_1", false, "")
    if sq == sq_taken_exit_c_1:
        return cw_32.gone(sq_taken_exit_c_1, "sq_taken_exit_c_1", false, "")
    if sq == sq_taken_exit_c_2:
        return cw_33.gone(sq_taken_exit_c_2, "sq_taken_exit_c_2", false, "")
    if sq == sq_taken_exit_c_3:
        return cw_34.gone(sq_taken_exit_c_3, "sq_taken_exit_c_3", false, "")
    if sq == sq_taken_exit_d_1:
        return cw_35.gone(sq_taken_exit_d_1, "sq_taken_exit_d_1", false, "")
    if sq == sq_taken_exit_d_2:
        return cw_36.gone(sq_taken_exit_d_2, "sq_taken_exit_d_2", false, "")
    if sq == sq_taken_exit_e_1:
        return cw_37.gone(sq_taken_exit_e_1, "sq_taken_exit_e_1", false, "")
    if sq == sq_taken_exit_e_2:
        return cw_38.gone(sq_taken_exit_e_2, "sq_taken_exit_e_2", false, "")
    if sq == sq_taken_blight_named_1:
        return cw_39.gone(sq_taken_blight_named_1, "sq_taken_blight_named_1", false, "")
    if sq == sq_taken_blight_named_2:
        return cw_40.gone(sq_taken_blight_named_2, "sq_taken_blight_named_2", false, "")
    if sq == smp_lower1._squad[0]:
        return cw_41.gone(smp_lower1._squad[0], "smp_lower1._squad[0]", false, "")
    if sq == smp_lower2._squad[0]:
        return cw_42.gone(smp_lower2._squad[0], "smp_lower2._squad[0]", false, "")
    if sq == smp_lower3._squad[0]:
        return cw_43.gone(smp_lower3._squad[0], "smp_lower3._squad[0]", false, "")
    if sq == smp_lower4._squad[0]:
        return cw_44.gone(smp_lower4._squad[0], "smp_lower4._squad[0]", false, "")
    if sq == smp_lower5._squad[0]:
        return cw_45.gone(smp_lower5._squad[0], "smp_lower5._squad[0]", false, "")
    if sq == cloud_sniper1._squad[0]:
        return cw_46.gone(cloud_sniper1._squad[0], "cloud_sniper1._squad[0]", false, "")
    if sq == cloud_sniper2._squad[0]:
        return cw_47.gone(cloud_sniper2._squad[0], "cloud_sniper2._squad[0]", false, "")
    if sq == cloud_sniper3._squad[0]:
        return cw_48.gone(cloud_sniper3._squad[0], "cloud_sniper3._squad[0]", false, "")
    if sq == cloud_sniper4._squad[0]:
        return cw_49.gone(cloud_sniper4._squad[0], "cloud_sniper4._squad[0]", false, "")
    if sq == cloud_sniper5._squad[0]:
        return cw_50.gone(cloud_sniper5._squad[0], "cloud_sniper5._squad[0]", false, "")
    if sq == vexcloud_lowgarden._squad[0]:
        return cw_51.gone(vexcloud_lowgarden._squad[0], "vexcloud_lowgarden._squad[0]", false, "")
    if sq == wave_1_back._squad[0]:
        return cw_52.gone(wave_1_back._squad[0], "wave_1_back._squad[0]", false, "")
    if sq == wave_1_front._squad[0]:
        return cw_53.gone(wave_1_front._squad[0], "wave_1_front._squad[0]", false, "")
    if sq == wave_1_front_1._squad[0]:
        return cw_54.gone(wave_1_front_1._squad[0], "wave_1_front_1._squad[0]", false, "")
    if sq == wave_2_front._squad[0]:
        return cw_55.gone(wave_2_front._squad[0], "wave_2_front._squad[0]", false, "")
    if sq == wave_2_top._squad[0]:
        return cw_56.gone(wave_2_top._squad[0], "wave_2_top._squad[0]", false, "")
    if sq == wave_2_top_1._squad[0]:
        return cw_57.gone(wave_2_top_1._squad[0], "wave_2_top_1._squad[0]", false, "")
    if sq == wave_2_harpy1._squad[0]:
        return cw_58.gone(wave_2_harpy1._squad[0], "wave_2_harpy1._squad[0]", false, "")
    if sq == wave_2_harpy2._squad[0]:
        return cw_59.gone(wave_2_harpy2._squad[0], "wave_2_harpy2._squad[0]", false, "")
    if sq == wave_3_back._squad[0]:
        return cw_60.gone(wave_3_back._squad[0], "wave_3_back._squad[0]", false, "")
    if sq == wave_3_harpy1._squad[0]:
        return cw_61.gone(wave_3_harpy1._squad[0], "wave_3_harpy1._squad[0]", false, "")
    if sq == wave_3_harpy2._squad[0]:
        return cw_62.gone(wave_3_harpy2._squad[0], "wave_3_harpy2._squad[0]", false, "")
    if sq == cloud_hydra_top._squad[0]:
        return cw_63.gone(cloud_hydra_top._squad[0], "cloud_hydra_top._squad[0]", false, "")
    if sq == cloud_hydra_left._squad[0]:
        return cw_64.gone(cloud_hydra_left._squad[0], "cloud_hydra_left._squad[0]", false, "")
    if sq == cloud_hydra_right._squad[0]:
        return cw_65.gone(cloud_hydra_right._squad[0], "cloud_hydra_right._squad[0]", false, "")
    if sq == cloud_hydra_front._squad[0]:
        return cw_66.gone(cloud_hydra_front._squad[0], "cloud_hydra_front._squad[0]", false, "")
    if sq == wave_boss._squad[0]:
        return cw_67.gone(wave_boss._squad[0], "wave_boss._squad[0]", false, "")
    return sq.alive_count() == 0

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_initial_vex_right_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_harpy_right:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_harpy_left:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_initial_taken_base:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_initial_taken_center:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_turret_center:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_initial_taken_left:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_turret_left:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_initial_taken_right:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_turret_right:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_polyp_a_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_polyp_b_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_turret_b_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_polyp_b_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_turret_b_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_polyp_b_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_turret_b_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_stealth_b_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_blight_boss_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_exit_c_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_exit_d_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_exit_e_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_exit_e_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_blight_named_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_blight_named_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == smp_lower3._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == smp_lower4._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_sniper1._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_sniper2._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_sniper3._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_sniper4._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_sniper5._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vexcloud_lowgarden._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wave_2_top._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wave_2_top_1._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wave_2_harpy1._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wave_2_harpy2._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wave_3_harpy1._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wave_3_harpy2._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_hydra_top._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_hydra_left._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_hydra_right._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == cloud_hydra_front._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wave_boss._squad[0]:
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
    if sq == sq_initial_vex_left_2:
        return cw_1.still_for()
    if sq == sq_initial_vex_right_1:
        return cw_2.still_for()
    if sq == sq_initial_vex_right_2:
        return cw_3.still_for()
    if sq == sq_initial_vex_sniper:
        return cw_4.still_for()
    if sq == sq_harpy_right:
        return cw_5.still_for()
    if sq == sq_harpy_left:
        return cw_6.still_for()
    if sq == sq_sniper_right:
        return cw_7.still_for()
    if sq == sq_sniper_left:
        return cw_8.still_for()
    if sq == sq_initial_taken_base:
        return cw_9.still_for()
    if sq == sq_initial_taken_sniper:
        return cw_10.still_for()
    if sq == sq_initial_taken_center:
        return cw_11.still_for()
    if sq == sq_taken_turret_center:
        return cw_12.still_for()
    if sq == sq_initial_taken_left:
        return cw_13.still_for()
    if sq == sq_taken_turret_left:
        return cw_14.still_for()
    if sq == sq_initial_taken_right:
        return cw_15.still_for()
    if sq == sq_taken_turret_right:
        return cw_16.still_for()
    if sq == sq_taken_polyp_a_1:
        return cw_17.still_for()
    if sq == sq_taken_polyp_b_1:
        return cw_18.still_for()
    if sq == sq_taken_turret_b_1:
        return cw_19.still_for()
    if sq == sq_taken_polyp_b_2:
        return cw_20.still_for()
    if sq == sq_taken_turret_b_2:
        return cw_21.still_for()
    if sq == sq_taken_polyp_b_3:
        return cw_22.still_for()
    if sq == sq_taken_turret_b_3:
        return cw_23.still_for()
    if sq == sq_taken_stealth_b_1:
        return cw_24.still_for()
    if sq == sq_taken_stealth_b_3:
        return cw_26.still_for()
    if sq == sq_taken_sniper_b_3:
        return cw_29.still_for()
    if sq == sq_taken_blight_boss_1:
        return cw_30.still_for()
    if sq == sq_taken_exit_c_1:
        return cw_32.still_for()
    if sq == sq_taken_exit_c_2:
        return cw_33.still_for()
    if sq == sq_taken_exit_c_3:
        return cw_34.still_for()
    if sq == sq_taken_exit_d_1:
        return cw_35.still_for()
    if sq == sq_taken_exit_d_2:
        return cw_36.still_for()
    if sq == sq_taken_exit_e_1:
        return cw_37.still_for()
    if sq == sq_taken_exit_e_2:
        return cw_38.still_for()
    if sq == sq_taken_blight_named_1:
        return cw_39.still_for()
    if sq == sq_taken_blight_named_2:
        return cw_40.still_for()
    if sq == smp_lower1._squad[0]:
        return cw_41.still_for()
    if sq == smp_lower2._squad[0]:
        return cw_42.still_for()
    if sq == smp_lower3._squad[0]:
        return cw_43.still_for()
    if sq == smp_lower4._squad[0]:
        return cw_44.still_for()
    if sq == smp_lower5._squad[0]:
        return cw_45.still_for()
    if sq == cloud_sniper1._squad[0]:
        return cw_46.still_for()
    if sq == cloud_sniper2._squad[0]:
        return cw_47.still_for()
    if sq == cloud_sniper3._squad[0]:
        return cw_48.still_for()
    if sq == cloud_sniper4._squad[0]:
        return cw_49.still_for()
    if sq == cloud_sniper5._squad[0]:
        return cw_50.still_for()
    if sq == vexcloud_lowgarden._squad[0]:
        return cw_51.still_for()
    if sq == wave_1_back._squad[0]:
        return cw_52.still_for()
    if sq == wave_1_front._squad[0]:
        return cw_53.still_for()
    if sq == wave_1_front_1._squad[0]:
        return cw_54.still_for()
    if sq == wave_2_front._squad[0]:
        return cw_55.still_for()
    if sq == wave_2_top._squad[0]:
        return cw_56.still_for()
    if sq == wave_2_top_1._squad[0]:
        return cw_57.still_for()
    if sq == wave_2_harpy1._squad[0]:
        return cw_58.still_for()
    if sq == wave_2_harpy2._squad[0]:
        return cw_59.still_for()
    if sq == wave_3_back._squad[0]:
        return cw_60.still_for()
    if sq == wave_3_harpy1._squad[0]:
        return cw_61.still_for()
    if sq == wave_3_harpy2._squad[0]:
        return cw_62.still_for()
    if sq == cloud_hydra_top._squad[0]:
        return cw_63.still_for()
    if sq == cloud_hydra_left._squad[0]:
        return cw_64.still_for()
    if sq == cloud_hydra_right._squad[0]:
        return cw_65.still_for()
    if sq == cloud_hydra_front._squad[0]:
        return cw_66.still_for()
    if sq == wave_boss._squad[0]:
        return cw_67.still_for()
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

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_1.observe(sq_initial_vex_left_2, "sq_initial_vex_left_2", false, "") or held
        held = cw_2.observe(sq_initial_vex_right_1, "sq_initial_vex_right_1", false, "") or held
        held = cw_3.observe(sq_initial_vex_right_2, "sq_initial_vex_right_2", false, "") or held
        held = cw_4.observe(sq_initial_vex_sniper, "sq_initial_vex_sniper", false, "") or held
        held = cw_5.observe(sq_harpy_right, "sq_harpy_right", false, "") or held
        held = cw_6.observe(sq_harpy_left, "sq_harpy_left", false, "") or held
        held = cw_7.observe(sq_sniper_right, "sq_sniper_right", false, "") or held
        held = cw_8.observe(sq_sniper_left, "sq_sniper_left", false, "") or held
        held = cw_9.observe(sq_initial_taken_base, "sq_initial_taken_base", false, "") or held
        held = cw_10.observe(sq_initial_taken_sniper, "sq_initial_taken_sniper", false, "") or held
        held = cw_11.observe(sq_initial_taken_center, "sq_initial_taken_center", false, "") or held
        held = cw_12.observe(sq_taken_turret_center, "sq_taken_turret_center", false, "") or held
        held = cw_13.observe(sq_initial_taken_left, "sq_initial_taken_left", false, "") or held
        held = cw_14.observe(sq_taken_turret_left, "sq_taken_turret_left", false, "") or held
        held = cw_15.observe(sq_initial_taken_right, "sq_initial_taken_right", false, "") or held
        held = cw_16.observe(sq_taken_turret_right, "sq_taken_turret_right", false, "") or held
        held = cw_17.observe(sq_taken_polyp_a_1, "sq_taken_polyp_a_1", false, "") or held
        held = cw_18.observe(sq_taken_polyp_b_1, "sq_taken_polyp_b_1", false, "") or held
        held = cw_19.observe(sq_taken_turret_b_1, "sq_taken_turret_b_1", false, "") or held
        held = cw_20.observe(sq_taken_polyp_b_2, "sq_taken_polyp_b_2", false, "") or held
        held = cw_21.observe(sq_taken_turret_b_2, "sq_taken_turret_b_2", false, "") or held
        held = cw_22.observe(sq_taken_polyp_b_3, "sq_taken_polyp_b_3", false, "") or held
        held = cw_23.observe(sq_taken_turret_b_3, "sq_taken_turret_b_3", false, "") or held
        held = cw_24.observe(sq_taken_stealth_b_1, "sq_taken_stealth_b_1", false, "") or held
        held = cw_26.observe(sq_taken_stealth_b_3, "sq_taken_stealth_b_3", false, "") or held
        held = cw_29.observe(sq_taken_sniper_b_3, "sq_taken_sniper_b_3", false, "") or held
        held = cw_30.observe(sq_taken_blight_boss_1, "sq_taken_blight_boss_1", false, "") or held
        held = cw_32.observe(sq_taken_exit_c_1, "sq_taken_exit_c_1", false, "") or held
        held = cw_33.observe(sq_taken_exit_c_2, "sq_taken_exit_c_2", false, "") or held
        held = cw_34.observe(sq_taken_exit_c_3, "sq_taken_exit_c_3", false, "") or held
        held = cw_35.observe(sq_taken_exit_d_1, "sq_taken_exit_d_1", false, "") or held
        held = cw_36.observe(sq_taken_exit_d_2, "sq_taken_exit_d_2", false, "") or held
        held = cw_37.observe(sq_taken_exit_e_1, "sq_taken_exit_e_1", false, "") or held
        held = cw_38.observe(sq_taken_exit_e_2, "sq_taken_exit_e_2", false, "") or held
        held = cw_39.observe(sq_taken_blight_named_1, "sq_taken_blight_named_1", false, "") or held
        held = cw_40.observe(sq_taken_blight_named_2, "sq_taken_blight_named_2", false, "") or held
        held = cw_41.observe(smp_lower1._squad[0], "smp_lower1._squad[0]", false, "") or held
        held = cw_42.observe(smp_lower2._squad[0], "smp_lower2._squad[0]", false, "") or held
        held = cw_43.observe(smp_lower3._squad[0], "smp_lower3._squad[0]", false, "") or held
        held = cw_44.observe(smp_lower4._squad[0], "smp_lower4._squad[0]", false, "") or held
        held = cw_45.observe(smp_lower5._squad[0], "smp_lower5._squad[0]", false, "") or held
        held = cw_46.observe(cloud_sniper1._squad[0], "cloud_sniper1._squad[0]", false, "") or held
        held = cw_47.observe(cloud_sniper2._squad[0], "cloud_sniper2._squad[0]", false, "") or held
        held = cw_48.observe(cloud_sniper3._squad[0], "cloud_sniper3._squad[0]", false, "") or held
        held = cw_49.observe(cloud_sniper4._squad[0], "cloud_sniper4._squad[0]", false, "") or held
        held = cw_50.observe(cloud_sniper5._squad[0], "cloud_sniper5._squad[0]", false, "") or held
        held = cw_51.observe(vexcloud_lowgarden._squad[0], "vexcloud_lowgarden._squad[0]", false, "") or held
        held = cw_52.observe(wave_1_back._squad[0], "wave_1_back._squad[0]", false, "") or held
        held = cw_53.observe(wave_1_front._squad[0], "wave_1_front._squad[0]", false, "") or held
        held = cw_54.observe(wave_1_front_1._squad[0], "wave_1_front_1._squad[0]", false, "") or held
        held = cw_55.observe(wave_2_front._squad[0], "wave_2_front._squad[0]", false, "") or held
        held = cw_56.observe(wave_2_top._squad[0], "wave_2_top._squad[0]", false, "") or held
        held = cw_57.observe(wave_2_top_1._squad[0], "wave_2_top_1._squad[0]", false, "") or held
        held = cw_58.observe(wave_2_harpy1._squad[0], "wave_2_harpy1._squad[0]", false, "") or held
        held = cw_59.observe(wave_2_harpy2._squad[0], "wave_2_harpy2._squad[0]", false, "") or held
        held = cw_60.observe(wave_3_back._squad[0], "wave_3_back._squad[0]", false, "") or held
        held = cw_61.observe(wave_3_harpy1._squad[0], "wave_3_harpy1._squad[0]", false, "") or held
        held = cw_62.observe(wave_3_harpy2._squad[0], "wave_3_harpy2._squad[0]", false, "") or held
        held = cw_63.observe(cloud_hydra_top._squad[0], "cloud_hydra_top._squad[0]", false, "") or held
        held = cw_64.observe(cloud_hydra_left._squad[0], "cloud_hydra_left._squad[0]", false, "") or held
        held = cw_65.observe(cloud_hydra_right._squad[0], "cloud_hydra_right._squad[0]", false, "") or held
        held = cw_66.observe(cloud_hydra_front._squad[0], "cloud_hydra_front._squad[0]", false, "") or held
        held = cw_67.observe(wave_boss._squad[0], "wave_boss._squad[0]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mars_portal_3_com01: no squad report from the game yet in this world: waits hold")
        if cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_26.pending() or cw_29.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_35.pending() or cw_36.pending() or cw_37.pending() or cw_38.pending() or cw_39.pending() or cw_40.pending() or cw_41.pending() or cw_42.pending() or cw_43.pending() or cw_44.pending() or cw_45.pending() or cw_46.pending() or cw_47.pending() or cw_48.pending() or cw_49.pending() or cw_50.pending() or cw_51.pending() or cw_52.pending() or cw_53.pending() or cw_54.pending() or cw_55.pending() or cw_56.pending() or cw_57.pending() or cw_58.pending() or cw_59.pending() or cw_60.pending() or cw_61.pending() or cw_62.pending() or cw_63.pending() or cw_64.pending() or cw_65.pending() or cw_66.pending() or cw_67.pending():
            if idle_after([sq_initial_vex_left_2, sq_initial_vex_right_1, sq_initial_vex_right_2, sq_initial_vex_sniper, sq_harpy_right, sq_harpy_left, sq_sniper_right, sq_sniper_left, sq_initial_taken_base, sq_initial_taken_sniper, sq_initial_taken_center, sq_taken_turret_center, sq_initial_taken_left, sq_taken_turret_left, sq_initial_taken_right, sq_taken_turret_right, sq_taken_polyp_a_1, sq_taken_polyp_b_1, sq_taken_turret_b_1, sq_taken_polyp_b_2, sq_taken_turret_b_2, sq_taken_polyp_b_3, sq_taken_turret_b_3, sq_taken_stealth_b_1, sq_taken_stealth_b_3, sq_taken_sniper_b_3, sq_taken_blight_boss_1, sq_taken_exit_c_1, sq_taken_exit_c_2, sq_taken_exit_c_3, sq_taken_exit_d_1, sq_taken_exit_d_2, sq_taken_exit_e_1, sq_taken_exit_e_2, sq_taken_blight_named_1, sq_taken_blight_named_2, smp_lower1._squad[0], smp_lower2._squad[0], smp_lower3._squad[0], smp_lower4._squad[0], smp_lower5._squad[0], cloud_sniper1._squad[0], cloud_sniper2._squad[0], cloud_sniper3._squad[0], cloud_sniper4._squad[0], cloud_sniper5._squad[0], vexcloud_lowgarden._squad[0], wave_1_back._squad[0], wave_1_front._squad[0], wave_1_front_1._squad[0], wave_2_front._squad[0], wave_2_top._squad[0], wave_2_top_1._squad[0], wave_2_harpy1._squad[0], wave_2_harpy2._squad[0], wave_3_back._squad[0], wave_3_harpy1._squad[0], wave_3_harpy2._squad[0], cloud_hydra_top._squad[0], cloud_hydra_left._squad[0], cloud_hydra_right._squad[0], cloud_hydra_front._squad[0], wave_boss._squad[0]], []) > 0:
                cw_1.give_up("sq_initial_vex_left_2", sq_initial_vex_left_2, false)
                cw_2.give_up("sq_initial_vex_right_1", sq_initial_vex_right_1, true)
                cw_3.give_up("sq_initial_vex_right_2", sq_initial_vex_right_2, false)
                cw_4.give_up("sq_initial_vex_sniper", sq_initial_vex_sniper, false)
                cw_5.give_up("sq_harpy_right", sq_harpy_right, true)
                cw_6.give_up("sq_harpy_left", sq_harpy_left, true)
                cw_7.give_up("sq_sniper_right", sq_sniper_right, false)
                cw_8.give_up("sq_sniper_left", sq_sniper_left, false)
                cw_9.give_up("sq_initial_taken_base", sq_initial_taken_base, true)
                cw_10.give_up("sq_initial_taken_sniper", sq_initial_taken_sniper, false)
                cw_11.give_up("sq_initial_taken_center", sq_initial_taken_center, true)
                cw_12.give_up("sq_taken_turret_center", sq_taken_turret_center, true)
                cw_13.give_up("sq_initial_taken_left", sq_initial_taken_left, true)
                cw_14.give_up("sq_taken_turret_left", sq_taken_turret_left, true)
                cw_15.give_up("sq_initial_taken_right", sq_initial_taken_right, true)
                cw_16.give_up("sq_taken_turret_right", sq_taken_turret_right, true)
                cw_17.give_up("sq_taken_polyp_a_1", sq_taken_polyp_a_1, true)
                cw_18.give_up("sq_taken_polyp_b_1", sq_taken_polyp_b_1, true)
                cw_19.give_up("sq_taken_turret_b_1", sq_taken_turret_b_1, true)
                cw_20.give_up("sq_taken_polyp_b_2", sq_taken_polyp_b_2, true)
                cw_21.give_up("sq_taken_turret_b_2", sq_taken_turret_b_2, true)
                cw_22.give_up("sq_taken_polyp_b_3", sq_taken_polyp_b_3, true)
                cw_23.give_up("sq_taken_turret_b_3", sq_taken_turret_b_3, true)
                cw_24.give_up("sq_taken_stealth_b_1", sq_taken_stealth_b_1, true)
                cw_26.give_up("sq_taken_stealth_b_3", sq_taken_stealth_b_3, false)
                cw_29.give_up("sq_taken_sniper_b_3", sq_taken_sniper_b_3, false)
                cw_32.give_up("sq_taken_exit_c_1", sq_taken_exit_c_1, false)
                cw_33.give_up("sq_taken_exit_c_2", sq_taken_exit_c_2, false)
                cw_34.give_up("sq_taken_exit_c_3", sq_taken_exit_c_3, true)
                cw_35.give_up("sq_taken_exit_d_1", sq_taken_exit_d_1, true)
                cw_36.give_up("sq_taken_exit_d_2", sq_taken_exit_d_2, false)
                cw_37.give_up("sq_taken_exit_e_1", sq_taken_exit_e_1, true)
                cw_38.give_up("sq_taken_exit_e_2", sq_taken_exit_e_2, true)
                cw_39.give_up("sq_taken_blight_named_1", sq_taken_blight_named_1, true)
                cw_40.give_up("sq_taken_blight_named_2", sq_taken_blight_named_2, true)
                cw_41.give_up("smp_lower1._squad[0]", smp_lower1._squad[0], false)
                cw_42.give_up("smp_lower2._squad[0]", smp_lower2._squad[0], false)
                cw_43.give_up("smp_lower3._squad[0]", smp_lower3._squad[0], true)
                cw_44.give_up("smp_lower4._squad[0]", smp_lower4._squad[0], true)
                cw_45.give_up("smp_lower5._squad[0]", smp_lower5._squad[0], false)
                cw_46.give_up("cloud_sniper1._squad[0]", cloud_sniper1._squad[0], true)
                cw_47.give_up("cloud_sniper2._squad[0]", cloud_sniper2._squad[0], true)
                cw_48.give_up("cloud_sniper3._squad[0]", cloud_sniper3._squad[0], true)
                cw_49.give_up("cloud_sniper4._squad[0]", cloud_sniper4._squad[0], true)
                cw_50.give_up("cloud_sniper5._squad[0]", cloud_sniper5._squad[0], true)
                cw_51.give_up("vexcloud_lowgarden._squad[0]", vexcloud_lowgarden._squad[0], true)
                cw_52.give_up("wave_1_back._squad[0]", wave_1_back._squad[0], false)
                cw_53.give_up("wave_1_front._squad[0]", wave_1_front._squad[0], false)
                cw_54.give_up("wave_1_front_1._squad[0]", wave_1_front_1._squad[0], false)
                cw_55.give_up("wave_2_front._squad[0]", wave_2_front._squad[0], false)
                cw_56.give_up("wave_2_top._squad[0]", wave_2_top._squad[0], true)
                cw_57.give_up("wave_2_top_1._squad[0]", wave_2_top_1._squad[0], true)
                cw_58.give_up("wave_2_harpy1._squad[0]", wave_2_harpy1._squad[0], true)
                cw_59.give_up("wave_2_harpy2._squad[0]", wave_2_harpy2._squad[0], true)
                cw_60.give_up("wave_3_back._squad[0]", wave_3_back._squad[0], false)
                cw_61.give_up("wave_3_harpy1._squad[0]", wave_3_harpy1._squad[0], true)
                cw_62.give_up("wave_3_harpy2._squad[0]", wave_3_harpy2._squad[0], true)
                cw_63.give_up("cloud_hydra_top._squad[0]", cloud_hydra_top._squad[0], true)
                cw_64.give_up("cloud_hydra_left._squad[0]", cloud_hydra_left._squad[0], true)
                cw_65.give_up("cloud_hydra_right._squad[0]", cloud_hydra_right._squad[0], true)
                cw_66.give_up("cloud_hydra_front._squad[0]", cloud_hydra_front._squad[0], true)
                cw_67.give_up("wave_boss._squad[0]", wave_boss._squad[0], true)
            elif (cw_1.met(sq_initial_vex_left_2) or cw_2.met(sq_initial_vex_right_1) or cw_3.met(sq_initial_vex_right_2) or cw_4.met(sq_initial_vex_sniper) or cw_5.met(sq_harpy_right) or cw_6.met(sq_harpy_left) or cw_7.met(sq_sniper_right) or cw_8.met(sq_sniper_left) or cw_9.met(sq_initial_taken_base) or cw_10.met(sq_initial_taken_sniper) or cw_11.met(sq_initial_taken_center) or cw_12.met(sq_taken_turret_center) or cw_13.met(sq_initial_taken_left) or cw_14.met(sq_taken_turret_left) or cw_15.met(sq_initial_taken_right) or cw_16.met(sq_taken_turret_right) or cw_17.met(sq_taken_polyp_a_1) or cw_18.met(sq_taken_polyp_b_1) or cw_19.met(sq_taken_turret_b_1) or cw_20.met(sq_taken_polyp_b_2) or cw_21.met(sq_taken_turret_b_2) or cw_22.met(sq_taken_polyp_b_3) or cw_23.met(sq_taken_turret_b_3) or cw_24.met(sq_taken_stealth_b_1) or cw_26.met(sq_taken_stealth_b_3) or cw_29.met(sq_taken_sniper_b_3) or cw_32.met(sq_taken_exit_c_1) or cw_33.met(sq_taken_exit_c_2) or cw_34.met(sq_taken_exit_c_3) or cw_35.met(sq_taken_exit_d_1) or cw_36.met(sq_taken_exit_d_2) or cw_37.met(sq_taken_exit_e_1) or cw_38.met(sq_taken_exit_e_2) or cw_39.met(sq_taken_blight_named_1) or cw_40.met(sq_taken_blight_named_2) or cw_41.met(smp_lower1._squad[0]) or cw_42.met(smp_lower2._squad[0]) or cw_43.met(smp_lower3._squad[0]) or cw_44.met(smp_lower4._squad[0]) or cw_45.met(smp_lower5._squad[0]) or cw_46.met(cloud_sniper1._squad[0]) or cw_47.met(cloud_sniper2._squad[0]) or cw_48.met(cloud_sniper3._squad[0]) or cw_49.met(cloud_sniper4._squad[0]) or cw_50.met(cloud_sniper5._squad[0]) or cw_51.met(vexcloud_lowgarden._squad[0]) or cw_52.met(wave_1_back._squad[0]) or cw_53.met(wave_1_front._squad[0]) or cw_54.met(wave_1_front_1._squad[0]) or cw_55.met(wave_2_front._squad[0]) or cw_56.met(wave_2_top._squad[0]) or cw_57.met(wave_2_top_1._squad[0]) or cw_58.met(wave_2_harpy1._squad[0]) or cw_59.met(wave_2_harpy2._squad[0]) or cw_60.met(wave_3_back._squad[0]) or cw_61.met(wave_3_harpy1._squad[0]) or cw_62.met(wave_3_harpy2._squad[0]) or cw_63.met(cloud_hydra_top._squad[0]) or cw_64.met(cloud_hydra_left._squad[0]) or cw_65.met(cloud_hydra_right._squad[0]) or cw_66.met(cloud_hydra_front._squad[0]) or cw_67.met(wave_boss._squad[0])) and fight_quiet([sq_initial_vex_left_2, sq_initial_vex_right_1, sq_initial_vex_right_2, sq_initial_vex_sniper, sq_harpy_right, sq_harpy_left, sq_sniper_right, sq_sniper_left, sq_initial_taken_base, sq_initial_taken_sniper, sq_initial_taken_center, sq_taken_turret_center, sq_initial_taken_left, sq_taken_turret_left, sq_initial_taken_right, sq_taken_turret_right, sq_taken_polyp_a_1, sq_taken_polyp_b_1, sq_taken_turret_b_1, sq_taken_polyp_b_2, sq_taken_turret_b_2, sq_taken_polyp_b_3, sq_taken_turret_b_3, sq_taken_stealth_b_1, sq_taken_stealth_b_3, sq_taken_sniper_b_3, sq_taken_blight_boss_1, sq_taken_exit_c_1, sq_taken_exit_c_2, sq_taken_exit_c_3, sq_taken_exit_d_1, sq_taken_exit_d_2, sq_taken_exit_e_1, sq_taken_exit_e_2, sq_taken_blight_named_1, sq_taken_blight_named_2, smp_lower1._squad[0], smp_lower2._squad[0], smp_lower3._squad[0], smp_lower4._squad[0], smp_lower5._squad[0], cloud_sniper1._squad[0], cloud_sniper2._squad[0], cloud_sniper3._squad[0], cloud_sniper4._squad[0], cloud_sniper5._squad[0], vexcloud_lowgarden._squad[0], wave_1_back._squad[0], wave_1_front._squad[0], wave_1_front_1._squad[0], wave_2_front._squad[0], wave_2_top._squad[0], wave_2_top_1._squad[0], wave_2_harpy1._squad[0], wave_2_harpy2._squad[0], wave_3_back._squad[0], wave_3_harpy1._squad[0], wave_3_harpy2._squad[0], cloud_hydra_top._squad[0], cloud_hydra_left._squad[0], cloud_hydra_right._squad[0], cloud_hydra_front._squad[0], wave_boss._squad[0]]):
                cw_1.leave_out("sq_initial_vex_left_2", sq_initial_vex_left_2)
                cw_2.leave_out("sq_initial_vex_right_1", sq_initial_vex_right_1)
                cw_3.leave_out("sq_initial_vex_right_2", sq_initial_vex_right_2)
                cw_4.leave_out("sq_initial_vex_sniper", sq_initial_vex_sniper)
                cw_5.leave_out("sq_harpy_right", sq_harpy_right)
                cw_6.leave_out("sq_harpy_left", sq_harpy_left)
                cw_7.leave_out("sq_sniper_right", sq_sniper_right)
                cw_8.leave_out("sq_sniper_left", sq_sniper_left)
                cw_9.leave_out("sq_initial_taken_base", sq_initial_taken_base)
                cw_10.leave_out("sq_initial_taken_sniper", sq_initial_taken_sniper)
                cw_11.leave_out("sq_initial_taken_center", sq_initial_taken_center)
                cw_12.leave_out("sq_taken_turret_center", sq_taken_turret_center)
                cw_13.leave_out("sq_initial_taken_left", sq_initial_taken_left)
                cw_14.leave_out("sq_taken_turret_left", sq_taken_turret_left)
                cw_15.leave_out("sq_initial_taken_right", sq_initial_taken_right)
                cw_16.leave_out("sq_taken_turret_right", sq_taken_turret_right)
                cw_17.leave_out("sq_taken_polyp_a_1", sq_taken_polyp_a_1)
                cw_18.leave_out("sq_taken_polyp_b_1", sq_taken_polyp_b_1)
                cw_19.leave_out("sq_taken_turret_b_1", sq_taken_turret_b_1)
                cw_20.leave_out("sq_taken_polyp_b_2", sq_taken_polyp_b_2)
                cw_21.leave_out("sq_taken_turret_b_2", sq_taken_turret_b_2)
                cw_22.leave_out("sq_taken_polyp_b_3", sq_taken_polyp_b_3)
                cw_23.leave_out("sq_taken_turret_b_3", sq_taken_turret_b_3)
                cw_24.leave_out("sq_taken_stealth_b_1", sq_taken_stealth_b_1)
                cw_26.leave_out("sq_taken_stealth_b_3", sq_taken_stealth_b_3)
                cw_29.leave_out("sq_taken_sniper_b_3", sq_taken_sniper_b_3)
                cw_32.leave_out("sq_taken_exit_c_1", sq_taken_exit_c_1)
                cw_33.leave_out("sq_taken_exit_c_2", sq_taken_exit_c_2)
                cw_34.leave_out("sq_taken_exit_c_3", sq_taken_exit_c_3)
                cw_35.leave_out("sq_taken_exit_d_1", sq_taken_exit_d_1)
                cw_36.leave_out("sq_taken_exit_d_2", sq_taken_exit_d_2)
                cw_37.leave_out("sq_taken_exit_e_1", sq_taken_exit_e_1)
                cw_38.leave_out("sq_taken_exit_e_2", sq_taken_exit_e_2)
                cw_39.leave_out("sq_taken_blight_named_1", sq_taken_blight_named_1)
                cw_40.leave_out("sq_taken_blight_named_2", sq_taken_blight_named_2)
                cw_41.leave_out("smp_lower1._squad[0]", smp_lower1._squad[0])
                cw_42.leave_out("smp_lower2._squad[0]", smp_lower2._squad[0])
                cw_43.leave_out("smp_lower3._squad[0]", smp_lower3._squad[0])
                cw_44.leave_out("smp_lower4._squad[0]", smp_lower4._squad[0])
                cw_45.leave_out("smp_lower5._squad[0]", smp_lower5._squad[0])
                cw_46.leave_out("cloud_sniper1._squad[0]", cloud_sniper1._squad[0])
                cw_47.leave_out("cloud_sniper2._squad[0]", cloud_sniper2._squad[0])
                cw_48.leave_out("cloud_sniper3._squad[0]", cloud_sniper3._squad[0])
                cw_49.leave_out("cloud_sniper4._squad[0]", cloud_sniper4._squad[0])
                cw_50.leave_out("cloud_sniper5._squad[0]", cloud_sniper5._squad[0])
                cw_51.leave_out("vexcloud_lowgarden._squad[0]", vexcloud_lowgarden._squad[0])
                cw_52.leave_out("wave_1_back._squad[0]", wave_1_back._squad[0])
                cw_53.leave_out("wave_1_front._squad[0]", wave_1_front._squad[0])
                cw_54.leave_out("wave_1_front_1._squad[0]", wave_1_front_1._squad[0])
                cw_55.leave_out("wave_2_front._squad[0]", wave_2_front._squad[0])
                cw_56.leave_out("wave_2_top._squad[0]", wave_2_top._squad[0])
                cw_57.leave_out("wave_2_top_1._squad[0]", wave_2_top_1._squad[0])
                cw_58.leave_out("wave_2_harpy1._squad[0]", wave_2_harpy1._squad[0])
                cw_59.leave_out("wave_2_harpy2._squad[0]", wave_2_harpy2._squad[0])
                cw_60.leave_out("wave_3_back._squad[0]", wave_3_back._squad[0])
                cw_61.leave_out("wave_3_harpy1._squad[0]", wave_3_harpy1._squad[0])
                cw_62.leave_out("wave_3_harpy2._squad[0]", wave_3_harpy2._squad[0])
                cw_63.leave_out("cloud_hydra_top._squad[0]", cloud_hydra_top._squad[0])
                cw_64.leave_out("cloud_hydra_left._squad[0]", cloud_hydra_left._squad[0])
                cw_65.leave_out("cloud_hydra_right._squad[0]", cloud_hydra_right._squad[0])
                cw_66.leave_out("cloud_hydra_front._squad[0]", cloud_hydra_front._squad[0])
                cw_67.leave_out("wave_boss._squad[0]", wave_boss._squad[0])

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

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_lower():
    # Armed before anything waits on it: nothing else resets this trigger, and a trigger nobody armed is never reported (ours).
    pt_gate.reset()
    sc_lower.wake()

script sc_lower():
    pt_lower_approach.reset()
    sleep_until(pt_lower_approach.is_triggered())
    fight([sq_initial_vex_left_2, sq_initial_vex_right_1, sq_initial_vex_right_2, sq_initial_vex_sniper])
    fight([sq_harpy_right, sq_harpy_left, sq_sniper_right, sq_sniper_left])
    lower_done = true

def lower_cleared():
    return lower_done

def wave(squads):
    place_group(squads)
    sleep(8)
    sleep_until_timeout(group_dead(squads), 90)  # pacing, ours: it only brings the next wave

# The Precursors, when the Vex hold this garden: the waves of the non-Taken twin (mars_portal_3), whose rows are all here too.
def begin_waves():
    sc_waves.wake()

script sc_waves():
    smp_lower1.arm()
    smp_lower2.arm()
    smp_lower3.arm()
    smp_lower4.arm()
    smp_lower5.arm()
    wave([smp_lower1._squad[0], smp_lower2._squad[0], smp_lower3._squad[0], smp_lower4._squad[0], smp_lower5._squad[0]])
    cloud_sniper1.arm()
    cloud_sniper2.arm()
    cloud_sniper3.arm()
    cloud_sniper4.arm()
    cloud_sniper5.arm()
    vexcloud_lowgarden.arm()
    wave([cloud_sniper1._squad[0], cloud_sniper2._squad[0], cloud_sniper3._squad[0], cloud_sniper4._squad[0], cloud_sniper5._squad[0], vexcloud_lowgarden._squad[0]])
    wave_1_back.arm()
    wave_1_front.arm()
    wave_1_front_1.arm()
    wave([wave_1_back._squad[0], wave_1_front._squad[0], wave_1_front_1._squad[0]])
    wave_2_front.arm()
    wave_2_top.arm()
    wave_2_top_1.arm()
    wave_2_harpy1.arm()
    wave_2_harpy2.arm()
    wave([wave_2_front._squad[0], wave_2_top._squad[0], wave_2_top_1._squad[0], wave_2_harpy1._squad[0], wave_2_harpy2._squad[0]])
    wave_3_back.arm()
    wave_3_harpy1.arm()
    wave_3_harpy2.arm()
    wave([wave_3_back._squad[0], wave_3_harpy1._squad[0], wave_3_harpy2._squad[0]])
    cloud_hydra_top.arm()
    cloud_hydra_left.arm()
    cloud_hydra_right.arm()
    cloud_hydra_front.arm()
    wave([cloud_hydra_top._squad[0], cloud_hydra_left._squad[0], cloud_hydra_right._squad[0], cloud_hydra_front._squad[0]])
    wave_boss.arm()
    wave([wave_boss._squad[0]])
    sleep_until(group_dead([smp_lower1._squad[0], smp_lower2._squad[0], smp_lower3._squad[0], smp_lower4._squad[0], smp_lower5._squad[0], cloud_sniper1._squad[0], cloud_sniper2._squad[0], cloud_sniper3._squad[0], cloud_sniper4._squad[0], cloud_sniper5._squad[0], vexcloud_lowgarden._squad[0], wave_1_back._squad[0], wave_1_front._squad[0], wave_1_front_1._squad[0], wave_2_front._squad[0], wave_2_top._squad[0], wave_2_top_1._squad[0], wave_2_harpy1._squad[0], wave_2_harpy2._squad[0], wave_3_back._squad[0], wave_3_harpy1._squad[0], wave_3_harpy2._squad[0], cloud_hydra_top._squad[0], cloud_hydra_left._squad[0], cloud_hydra_right._squad[0], cloud_hydra_front._squad[0]]))
    # the boss: no time limit
    sleep_until(group_dead([wave_boss._squad[0]]))
    waves_done = true

def waves_cleared():
    return waves_done

def begin_taken_kill():
    o_lowergarden_taken_area_fx.snap_device_position(0.9)  # recorded
    o_lowergarden_taken_area_fx.create()
    sc_taken_kill.wake()

script sc_taken_kill():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from the tester's run
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    pt_lower_entrance_1.reset()
    pt_lower_entrance_2.reset()
    sleep_until(pt_lower_entrance_1.is_triggered() or pt_lower_entrance_2.is_triggered())
    place_group([sq_initial_taken_base, sq_initial_taken_sniper, sq_initial_taken_center, sq_taken_turret_center])
    fight([sq_initial_taken_left, sq_taken_turret_left, sq_initial_taken_right, sq_taken_turret_right])  # recorded: with the others
    sleep_until(group_dead([sq_initial_taken_base, sq_initial_taken_sniper, sq_initial_taken_center, sq_taken_turret_center]))
    taken_kill_done = true

def taken_kill_cleared():
    return taken_kill_done

def begin_taken_polyps():
    sc_taken_polyps.wake()

script sc_taken_polyps():
    pt_lower_center.reset()
    sleep_until(pt_lower_center.is_triggered())
    fight([sq_taken_polyp_a_1])
    fight([sq_taken_polyp_b_1, sq_taken_turret_b_1, sq_taken_polyp_b_2, sq_taken_turret_b_2, sq_taken_polyp_b_3, sq_taken_turret_b_3])
    fight([sq_taken_stealth_b_1, sq_taken_stealth_b_3, sq_taken_sniper_b_3])
    taken_polyps_done = true

def taken_polyps_cleared():
    return taken_polyps_done

def begin_taken_boss():
    sc_taken_boss.wake()

script sc_taken_boss():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from the tester's run
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    pt_lower_exit_1.reset()
    pt_lower_exit_2.reset()
    sleep_until(pt_lower_exit_1.is_triggered())
    fight([sq_taken_blight_boss_1])
    fight([sq_taken_exit_c_1, sq_taken_exit_c_2, sq_taken_exit_c_3])
    sleep_until(pt_lower_exit_2.is_triggered())
    fight([sq_taken_exit_d_1, sq_taken_exit_d_2, sq_taken_exit_e_1, sq_taken_exit_e_2])
    fight([sq_taken_blight_named_1, sq_taken_blight_named_2])
    taken_boss_done = true

def taken_boss_cleared():
    return taken_boss_done

# The Vex barriers across the way on: 0 is nothing there, 1 is the barrier standing. They are only made. d_original_door moves
# o_lowergarden_door, which is the barrier of the non-Taken twin (mars_portal_3: same model, same place), and a tester's clip shows
# that one shutting the party in at 1. d_taken_door moves a second one of the same model. A recording of the original orders them
# to 1; if and when it takes them down again is not known here, and both exit volumes are behind them. Left down: ours.
@startup()
script sc_doors():
    d_original_door.create()
    d_taken_door.create()
    o_lowergarden_door.create()
