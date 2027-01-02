# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mars_portal_3_com01\mars_portal_3_com01\enc_uppergarden_portal3_com01.es
#
# The upper garden: the encounter of phase_uppergarden and phase_upper_uppergarden,
# in the bundle enc_uppergarden_portal3_com01 (slice set 200). Authored from the row
# names alone (no capture, no script of ours for the base world): the climb (the
# first Taken and Vex, the hypo, ledge, pit, annex, stair and bottom squads, a
# harpy), the exterior (snipers with jester-major members, supports, turrets,
# polyps and beasts, the blight, two named majors), the turret with its cyclops member
# and minions, and the interior (the necromancer major, the shadows, snipers, exit
# squads and a named necromancer). Which squads go with which objective, and the
# order, are ours; the volumes are waited on in the order of their names. Not
# written: the doors (devices d_door_*, objects o_door_*), the polyp prefabs, the
# AI objectives, the squad groups (the rows list no children), the kill volumes and
# the props.

@activity_bundle("enc_uppergarden_portal3_com01")
bool climb_done = false
encounter_handle enc_variants
object o_uppergarden_taken_area_fx
mars_portal_3_com01_wave vexcloud_upper_a1
mars_portal_3_com01_wave vexcloud_upper_a2
mars_portal_3_com01_wave vexcloud_upper_a3
mars_portal_3_com01_wave vexcloud_upper_b1
mars_portal_3_com01_wave vexcloud_upper_b2
mars_portal_3_com01_wave vexcloud_upper_b3
mars_portal_3_com01_wave vexcloud_upper_c1
mars_portal_3_com01_wave vexcloud_upper_c2
mars_portal_3_com01_wave vexcloud_upper_d1
mars_portal_3_com01_wave vexcloud_upper_d2
mars_portal_3_com01_wave vexcloud_upper_e1
mars_portal_3_com01_wave vexcloud_upper_e2
mars_portal_3_com01_wave vexcloud_upper_e3
mars_portal_3_com01_wave vexcloud_upper_f1
mars_portal_3_com01_wave vexcloud_upper_f2
mars_portal_3_com01_wave vexcloud_upper_f3
mars_portal_3_com01_wave vexcloud_adds_2a
mars_portal_3_com01_wave vexcloud_adds_2b
mars_portal_3_com01_wave vexcloud_adds_2c
mars_portal_3_com01_wave vexcloud_adds_3a
mars_portal_3_com01_wave vexcloud_adds_3b
bool exterior_done = false
bool cyclops_done = false
bool interior_done = false
squad sq_turret_minions
squad sq_turret
squad sq_hypo
squad sq_ledge
squad sq_pit
squad sq_annex
squad sq_stair_a
squad sq_stair_b
squad sq_stair_c
squad sq_stair_d
squad sq_bottom
squad sq_harpy1
squad sq_stair_upper
squad sq_bottom_1
squad sq_initial_taken_1
squad sq_initial_taken_2
squad sq_initial_vex_1
squad sq_initial_vex_2
squad sq_ext_sniper_1
squad sq_ext_support_1
squad sq_ext_turret_1
squad sq_ext_sniper_2
squad sq_ext_support_2
squad sq_ext_turret_2
squad sq_ext_polyp_1
squad sq_ext_beast_1
squad sq_ext_polyp_2
squad sq_ext_beast_2
squad sq_ext_polyp_add
squad sq_ext_beast_add
squad sq_ext_blight_beast
squad sq_ext_blight_sniper
squad sq_int_necro
squad sq_int_shadow_summon
squad sq_int_shadow_1
squad sq_int_shadow_2
squad sq_int_shadow_3
squad sq_int_sniper_1
squad sq_int_sniper_2
squad sq_int_sniper_3
squad sq_int_exit_taken_1
squad sq_int_exit_taken_2
squad sq_int_exit_vex
squad sq_int_exit_blight
squad sq_ext_named_1
squad sq_ext_named_2
squad sq_int_named
squad_member sq_turret__cyclops
squad_member sq_int_necro__necromancer_major
trigger_volume tv_stair
player_trigger pt_stair bind(tv_stair)
trigger_volume tv_upper_stair
player_trigger pt_upper_stair bind(tv_upper_stair)
trigger_volume tv_trigger_b
player_trigger pt_trigger_b bind(tv_trigger_b)
trigger_volume tv_trigger_c
player_trigger pt_trigger_c bind(tv_trigger_c)
trigger_volume tv_trigger_d
player_trigger pt_trigger_d bind(tv_trigger_d)
trigger_volume tv_trigger_e
player_trigger pt_trigger_e bind(tv_trigger_e)
trigger_volume tv_trigger_f
player_trigger pt_trigger_f bind(tv_trigger_f)
trigger_volume tv_ext_stair_start
player_trigger pt_ext_stair_start bind(tv_ext_stair_start)
trigger_volume tv_ext_stair_a
player_trigger pt_ext_stair_a bind(tv_ext_stair_a)
trigger_volume tv_ext_stair_b
player_trigger pt_ext_stair_b bind(tv_ext_stair_b)
trigger_volume tv_ext_stair_c
player_trigger pt_ext_stair_c bind(tv_ext_stair_c)
trigger_volume tv_ext_stair_d
player_trigger pt_ext_stair_d bind(tv_ext_stair_d)
trigger_volume tv_ext_stair_e
player_trigger pt_ext_stair_e bind(tv_ext_stair_e)
trigger_volume tv_ext_stair_f
player_trigger pt_ext_stair_f bind(tv_ext_stair_f)
trigger_volume tv_int_stair_start
player_trigger pt_int_stair_start bind(tv_int_stair_start)
trigger_volume tv_int_stair_a
player_trigger pt_int_stair_a bind(tv_int_stair_a)
trigger_volume tv_int_stair_b
player_trigger pt_int_stair_b bind(tv_int_stair_b)
trigger_volume tv_int_stair_c
player_trigger pt_int_stair_c bind(tv_int_stair_c)
trigger_volume tv_int_stair_d
player_trigger pt_int_stair_d bind(tv_int_stair_d)
trigger_volume tv_int_stair_exit
player_trigger pt_int_stair_exit bind(tv_int_stair_exit)
mars_portal_3_com01_squadwait cw_0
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
mars_portal_3_com01_squadwait cw_25
mars_portal_3_com01_squadwait cw_26
mars_portal_3_com01_squadwait cw_27
mars_portal_3_com01_squadwait cw_28
mars_portal_3_com01_squadwait cw_29
mars_portal_3_com01_squadwait cw_30
mars_portal_3_com01_squadwait cw_31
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

# The wait on a squad (ours, see mars_portal_3_com01_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
device d_door_hypogeum
device d_door_lowergarden
def carry_mark(sq):
    if sq == sq_initial_taken_1:
        cw_0.mark()
    if sq == sq_initial_taken_2:
        cw_1.mark()
    if sq == sq_initial_vex_1:
        cw_2.mark()
    if sq == sq_initial_vex_2:
        cw_3.mark()
    if sq == sq_hypo:
        cw_4.mark()
    if sq == sq_ledge:
        cw_5.mark()
    if sq == sq_pit:
        cw_6.mark()
    if sq == sq_annex:
        cw_7.mark()
    if sq == sq_stair_a:
        cw_8.mark()
    if sq == sq_stair_b:
        cw_9.mark()
    if sq == sq_stair_c:
        cw_10.mark()
    if sq == sq_stair_d:
        cw_11.mark()
    if sq == sq_bottom:
        cw_12.mark()
    if sq == sq_bottom_1:
        cw_13.mark()
    if sq == sq_harpy1:
        cw_14.mark()
    if sq == sq_stair_upper:
        cw_15.mark()
    if sq == sq_ext_sniper_1:
        cw_16.mark()
    if sq == sq_ext_support_1:
        cw_17.mark()
    if sq == sq_ext_turret_1:
        cw_18.mark()
    if sq == sq_ext_sniper_2:
        cw_19.mark()
    if sq == sq_ext_support_2:
        cw_20.mark()
    if sq == sq_ext_turret_2:
        cw_21.mark()
    if sq == sq_ext_polyp_1:
        cw_22.mark()
    if sq == sq_ext_beast_1:
        cw_23.mark()
    if sq == sq_ext_polyp_2:
        cw_24.mark()
    if sq == sq_ext_beast_2:
        cw_25.mark()
    if sq == sq_ext_polyp_add:
        cw_26.mark()
    if sq == sq_ext_beast_add:
        cw_27.mark()
    if sq == sq_ext_blight_beast:
        cw_28.mark()
    if sq == sq_ext_blight_sniper:
        cw_29.mark()
    if sq == sq_ext_named_1:
        cw_30.mark()
    if sq == sq_ext_named_2:
        cw_31.mark()
    if sq == sq_turret_minions:
        cw_32.mark()
    if sq == sq_int_shadow_summon:
        cw_33.mark()
    if sq == sq_int_shadow_1:
        cw_34.mark()
    if sq == sq_int_shadow_2:
        cw_35.mark()
    if sq == sq_int_shadow_3:
        cw_36.mark()
    if sq == sq_int_sniper_1:
        cw_37.mark()
    if sq == sq_int_sniper_2:
        cw_38.mark()
    if sq == sq_int_sniper_3:
        cw_39.mark()
    if sq == sq_int_exit_taken_1:
        cw_40.mark()
    if sq == sq_int_exit_taken_2:
        cw_41.mark()
    if sq == sq_int_exit_vex:
        cw_42.mark()
    if sq == sq_int_exit_blight:
        cw_43.mark()
    if sq == vexcloud_upper_a1._squad[0]:
        cw_44.mark()
    if sq == vexcloud_upper_a2._squad[0]:
        cw_45.mark()
    if sq == vexcloud_upper_a3._squad[0]:
        cw_46.mark()
    if sq == vexcloud_upper_b1._squad[0]:
        cw_47.mark()
    if sq == vexcloud_upper_b2._squad[0]:
        cw_48.mark()
    if sq == vexcloud_upper_b3._squad[0]:
        cw_49.mark()
    if sq == vexcloud_upper_c1._squad[0]:
        cw_50.mark()
    if sq == vexcloud_upper_c2._squad[0]:
        cw_51.mark()
    if sq == vexcloud_upper_d1._squad[0]:
        cw_52.mark()
    if sq == vexcloud_upper_d2._squad[0]:
        cw_53.mark()
    if sq == vexcloud_upper_e1._squad[0]:
        cw_54.mark()
    if sq == vexcloud_upper_e2._squad[0]:
        cw_55.mark()
    if sq == vexcloud_upper_e3._squad[0]:
        cw_56.mark()
    if sq == vexcloud_upper_f1._squad[0]:
        cw_57.mark()
    if sq == vexcloud_upper_f2._squad[0]:
        cw_58.mark()
    if sq == vexcloud_upper_f3._squad[0]:
        cw_59.mark()
    if sq == vexcloud_adds_2a._squad[0]:
        cw_60.mark()
    if sq == vexcloud_adds_2b._squad[0]:
        cw_61.mark()
    if sq == vexcloud_adds_2c._squad[0]:
        cw_62.mark()
    if sq == vexcloud_adds_3a._squad[0]:
        cw_63.mark()
    if sq == vexcloud_adds_3b._squad[0]:
        cw_64.mark()
    pass

def squad_gone(sq):
    if sq == sq_initial_taken_1:
        return cw_0.gone(sq_initial_taken_1, "sq_initial_taken_1", false, "")
    if sq == sq_initial_taken_2:
        return cw_1.gone(sq_initial_taken_2, "sq_initial_taken_2", false, "")
    if sq == sq_initial_vex_1:
        return cw_2.gone(sq_initial_vex_1, "sq_initial_vex_1", false, "")
    if sq == sq_initial_vex_2:
        return cw_3.gone(sq_initial_vex_2, "sq_initial_vex_2", false, "")
    if sq == sq_hypo:
        return cw_4.gone(sq_hypo, "sq_hypo", false, "")
    if sq == sq_ledge:
        return cw_5.gone(sq_ledge, "sq_ledge", false, "")
    if sq == sq_pit:
        return cw_6.gone(sq_pit, "sq_pit", false, "")
    if sq == sq_annex:
        return cw_7.gone(sq_annex, "sq_annex", false, "")
    if sq == sq_stair_a:
        return cw_8.gone(sq_stair_a, "sq_stair_a", false, "")
    if sq == sq_stair_b:
        return cw_9.gone(sq_stair_b, "sq_stair_b", false, "")
    if sq == sq_stair_c:
        return cw_10.gone(sq_stair_c, "sq_stair_c", false, "")
    if sq == sq_stair_d:
        return cw_11.gone(sq_stair_d, "sq_stair_d", false, "")
    if sq == sq_bottom:
        return cw_12.gone(sq_bottom, "sq_bottom", false, "")
    if sq == sq_bottom_1:
        return cw_13.gone(sq_bottom_1, "sq_bottom_1", false, "")
    if sq == sq_harpy1:
        return cw_14.gone(sq_harpy1, "sq_harpy1", false, "")
    if sq == sq_stair_upper:
        return cw_15.gone(sq_stair_upper, "sq_stair_upper", false, "")
    if sq == sq_ext_sniper_1:
        return cw_16.gone(sq_ext_sniper_1, "sq_ext_sniper_1", false, "")
    if sq == sq_ext_support_1:
        return cw_17.gone(sq_ext_support_1, "sq_ext_support_1", false, "")
    if sq == sq_ext_turret_1:
        return cw_18.gone(sq_ext_turret_1, "sq_ext_turret_1", false, "")
    if sq == sq_ext_sniper_2:
        return cw_19.gone(sq_ext_sniper_2, "sq_ext_sniper_2", false, "")
    if sq == sq_ext_support_2:
        return cw_20.gone(sq_ext_support_2, "sq_ext_support_2", false, "")
    if sq == sq_ext_turret_2:
        return cw_21.gone(sq_ext_turret_2, "sq_ext_turret_2", false, "")
    if sq == sq_ext_polyp_1:
        return cw_22.gone(sq_ext_polyp_1, "sq_ext_polyp_1", false, "")
    if sq == sq_ext_beast_1:
        return cw_23.gone(sq_ext_beast_1, "sq_ext_beast_1", false, "")
    if sq == sq_ext_polyp_2:
        return cw_24.gone(sq_ext_polyp_2, "sq_ext_polyp_2", false, "")
    if sq == sq_ext_beast_2:
        return cw_25.gone(sq_ext_beast_2, "sq_ext_beast_2", false, "")
    if sq == sq_ext_polyp_add:
        return cw_26.gone(sq_ext_polyp_add, "sq_ext_polyp_add", false, "")
    if sq == sq_ext_beast_add:
        return cw_27.gone(sq_ext_beast_add, "sq_ext_beast_add", false, "")
    if sq == sq_ext_blight_beast:
        return cw_28.gone(sq_ext_blight_beast, "sq_ext_blight_beast", false, "")
    if sq == sq_ext_blight_sniper:
        return cw_29.gone(sq_ext_blight_sniper, "sq_ext_blight_sniper", false, "")
    if sq == sq_ext_named_1:
        return cw_30.gone(sq_ext_named_1, "sq_ext_named_1", false, "")
    if sq == sq_ext_named_2:
        return cw_31.gone(sq_ext_named_2, "sq_ext_named_2", false, "")
    if sq == sq_turret_minions:
        return cw_32.gone(sq_turret_minions, "sq_turret_minions", false, "")
    if sq == sq_int_shadow_summon:
        return cw_33.gone(sq_int_shadow_summon, "sq_int_shadow_summon", false, "")
    if sq == sq_int_shadow_1:
        return cw_34.gone(sq_int_shadow_1, "sq_int_shadow_1", false, "")
    if sq == sq_int_shadow_2:
        return cw_35.gone(sq_int_shadow_2, "sq_int_shadow_2", false, "")
    if sq == sq_int_shadow_3:
        return cw_36.gone(sq_int_shadow_3, "sq_int_shadow_3", false, "")
    if sq == sq_int_sniper_1:
        return cw_37.gone(sq_int_sniper_1, "sq_int_sniper_1", false, "")
    if sq == sq_int_sniper_2:
        return cw_38.gone(sq_int_sniper_2, "sq_int_sniper_2", false, "")
    if sq == sq_int_sniper_3:
        return cw_39.gone(sq_int_sniper_3, "sq_int_sniper_3", false, "")
    if sq == sq_int_exit_taken_1:
        return cw_40.gone(sq_int_exit_taken_1, "sq_int_exit_taken_1", false, "")
    if sq == sq_int_exit_taken_2:
        return cw_41.gone(sq_int_exit_taken_2, "sq_int_exit_taken_2", false, "")
    if sq == sq_int_exit_vex:
        return cw_42.gone(sq_int_exit_vex, "sq_int_exit_vex", false, "")
    if sq == sq_int_exit_blight:
        return cw_43.gone(sq_int_exit_blight, "sq_int_exit_blight", false, "")
    if sq == vexcloud_upper_a1._squad[0]:
        return cw_44.gone(vexcloud_upper_a1._squad[0], "vexcloud_upper_a1._squad[0]", false, "")
    if sq == vexcloud_upper_a2._squad[0]:
        return cw_45.gone(vexcloud_upper_a2._squad[0], "vexcloud_upper_a2._squad[0]", false, "")
    if sq == vexcloud_upper_a3._squad[0]:
        return cw_46.gone(vexcloud_upper_a3._squad[0], "vexcloud_upper_a3._squad[0]", false, "")
    if sq == vexcloud_upper_b1._squad[0]:
        return cw_47.gone(vexcloud_upper_b1._squad[0], "vexcloud_upper_b1._squad[0]", false, "")
    if sq == vexcloud_upper_b2._squad[0]:
        return cw_48.gone(vexcloud_upper_b2._squad[0], "vexcloud_upper_b2._squad[0]", false, "")
    if sq == vexcloud_upper_b3._squad[0]:
        return cw_49.gone(vexcloud_upper_b3._squad[0], "vexcloud_upper_b3._squad[0]", false, "")
    if sq == vexcloud_upper_c1._squad[0]:
        return cw_50.gone(vexcloud_upper_c1._squad[0], "vexcloud_upper_c1._squad[0]", false, "")
    if sq == vexcloud_upper_c2._squad[0]:
        return cw_51.gone(vexcloud_upper_c2._squad[0], "vexcloud_upper_c2._squad[0]", false, "")
    if sq == vexcloud_upper_d1._squad[0]:
        return cw_52.gone(vexcloud_upper_d1._squad[0], "vexcloud_upper_d1._squad[0]", false, "")
    if sq == vexcloud_upper_d2._squad[0]:
        return cw_53.gone(vexcloud_upper_d2._squad[0], "vexcloud_upper_d2._squad[0]", false, "")
    if sq == vexcloud_upper_e1._squad[0]:
        return cw_54.gone(vexcloud_upper_e1._squad[0], "vexcloud_upper_e1._squad[0]", false, "")
    if sq == vexcloud_upper_e2._squad[0]:
        return cw_55.gone(vexcloud_upper_e2._squad[0], "vexcloud_upper_e2._squad[0]", false, "")
    if sq == vexcloud_upper_e3._squad[0]:
        return cw_56.gone(vexcloud_upper_e3._squad[0], "vexcloud_upper_e3._squad[0]", false, "")
    if sq == vexcloud_upper_f1._squad[0]:
        return cw_57.gone(vexcloud_upper_f1._squad[0], "vexcloud_upper_f1._squad[0]", false, "")
    if sq == vexcloud_upper_f2._squad[0]:
        return cw_58.gone(vexcloud_upper_f2._squad[0], "vexcloud_upper_f2._squad[0]", false, "")
    if sq == vexcloud_upper_f3._squad[0]:
        return cw_59.gone(vexcloud_upper_f3._squad[0], "vexcloud_upper_f3._squad[0]", false, "")
    if sq == vexcloud_adds_2a._squad[0]:
        return cw_60.gone(vexcloud_adds_2a._squad[0], "vexcloud_adds_2a._squad[0]", false, "")
    if sq == vexcloud_adds_2b._squad[0]:
        return cw_61.gone(vexcloud_adds_2b._squad[0], "vexcloud_adds_2b._squad[0]", false, "")
    if sq == vexcloud_adds_2c._squad[0]:
        return cw_62.gone(vexcloud_adds_2c._squad[0], "vexcloud_adds_2c._squad[0]", false, "")
    if sq == vexcloud_adds_3a._squad[0]:
        return cw_63.gone(vexcloud_adds_3a._squad[0], "vexcloud_adds_3a._squad[0]", false, "")
    if sq == vexcloud_adds_3b._squad[0]:
        return cw_64.gone(vexcloud_adds_3b._squad[0], "vexcloud_adds_3b._squad[0]", false, "")
    return sq.alive_count() == 0

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_initial_taken_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_initial_taken_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_initial_vex_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_initial_vex_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hypo:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ledge:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_pit:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_annex:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_stair_a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_stair_b:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_stair_c:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_stair_d:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_bottom_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_harpy1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_stair_upper:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_support_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_turret_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_support_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_turret_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_polyp_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_beast_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_polyp_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_beast_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_polyp_add:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_named_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ext_named_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_turret_minions:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_shadow_summon:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_shadow_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_shadow_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_shadow_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_exit_taken_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_exit_taken_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_exit_vex:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int_exit_blight:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vexcloud_upper_b3._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vexcloud_upper_c1._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vexcloud_upper_d1._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vexcloud_upper_d2._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vexcloud_upper_e3._squad[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vexcloud_upper_f2._squad[0]:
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
    if sq == sq_initial_taken_1:
        return cw_0.still_for()
    if sq == sq_initial_taken_2:
        return cw_1.still_for()
    if sq == sq_initial_vex_1:
        return cw_2.still_for()
    if sq == sq_initial_vex_2:
        return cw_3.still_for()
    if sq == sq_hypo:
        return cw_4.still_for()
    if sq == sq_ledge:
        return cw_5.still_for()
    if sq == sq_pit:
        return cw_6.still_for()
    if sq == sq_annex:
        return cw_7.still_for()
    if sq == sq_stair_a:
        return cw_8.still_for()
    if sq == sq_stair_b:
        return cw_9.still_for()
    if sq == sq_stair_c:
        return cw_10.still_for()
    if sq == sq_stair_d:
        return cw_11.still_for()
    if sq == sq_bottom:
        return cw_12.still_for()
    if sq == sq_bottom_1:
        return cw_13.still_for()
    if sq == sq_harpy1:
        return cw_14.still_for()
    if sq == sq_stair_upper:
        return cw_15.still_for()
    if sq == sq_ext_sniper_1:
        return cw_16.still_for()
    if sq == sq_ext_support_1:
        return cw_17.still_for()
    if sq == sq_ext_turret_1:
        return cw_18.still_for()
    if sq == sq_ext_sniper_2:
        return cw_19.still_for()
    if sq == sq_ext_support_2:
        return cw_20.still_for()
    if sq == sq_ext_turret_2:
        return cw_21.still_for()
    if sq == sq_ext_polyp_1:
        return cw_22.still_for()
    if sq == sq_ext_beast_1:
        return cw_23.still_for()
    if sq == sq_ext_polyp_2:
        return cw_24.still_for()
    if sq == sq_ext_beast_2:
        return cw_25.still_for()
    if sq == sq_ext_polyp_add:
        return cw_26.still_for()
    if sq == sq_ext_beast_add:
        return cw_27.still_for()
    if sq == sq_ext_blight_beast:
        return cw_28.still_for()
    if sq == sq_ext_blight_sniper:
        return cw_29.still_for()
    if sq == sq_ext_named_1:
        return cw_30.still_for()
    if sq == sq_ext_named_2:
        return cw_31.still_for()
    if sq == sq_turret_minions:
        return cw_32.still_for()
    if sq == sq_int_shadow_summon:
        return cw_33.still_for()
    if sq == sq_int_shadow_1:
        return cw_34.still_for()
    if sq == sq_int_shadow_2:
        return cw_35.still_for()
    if sq == sq_int_shadow_3:
        return cw_36.still_for()
    if sq == sq_int_sniper_1:
        return cw_37.still_for()
    if sq == sq_int_sniper_2:
        return cw_38.still_for()
    if sq == sq_int_sniper_3:
        return cw_39.still_for()
    if sq == sq_int_exit_taken_1:
        return cw_40.still_for()
    if sq == sq_int_exit_taken_2:
        return cw_41.still_for()
    if sq == sq_int_exit_vex:
        return cw_42.still_for()
    if sq == sq_int_exit_blight:
        return cw_43.still_for()
    if sq == vexcloud_upper_a1._squad[0]:
        return cw_44.still_for()
    if sq == vexcloud_upper_a2._squad[0]:
        return cw_45.still_for()
    if sq == vexcloud_upper_a3._squad[0]:
        return cw_46.still_for()
    if sq == vexcloud_upper_b1._squad[0]:
        return cw_47.still_for()
    if sq == vexcloud_upper_b2._squad[0]:
        return cw_48.still_for()
    if sq == vexcloud_upper_b3._squad[0]:
        return cw_49.still_for()
    if sq == vexcloud_upper_c1._squad[0]:
        return cw_50.still_for()
    if sq == vexcloud_upper_c2._squad[0]:
        return cw_51.still_for()
    if sq == vexcloud_upper_d1._squad[0]:
        return cw_52.still_for()
    if sq == vexcloud_upper_d2._squad[0]:
        return cw_53.still_for()
    if sq == vexcloud_upper_e1._squad[0]:
        return cw_54.still_for()
    if sq == vexcloud_upper_e2._squad[0]:
        return cw_55.still_for()
    if sq == vexcloud_upper_e3._squad[0]:
        return cw_56.still_for()
    if sq == vexcloud_upper_f1._squad[0]:
        return cw_57.still_for()
    if sq == vexcloud_upper_f2._squad[0]:
        return cw_58.still_for()
    if sq == vexcloud_upper_f3._squad[0]:
        return cw_59.still_for()
    if sq == vexcloud_adds_2a._squad[0]:
        return cw_60.still_for()
    if sq == vexcloud_adds_2b._squad[0]:
        return cw_61.still_for()
    if sq == vexcloud_adds_2c._squad[0]:
        return cw_62.still_for()
    if sq == vexcloud_adds_3a._squad[0]:
        return cw_63.still_for()
    if sq == vexcloud_adds_3b._squad[0]:
        return cw_64.still_for()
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
        held = cw_0.observe(sq_initial_taken_1, "sq_initial_taken_1", false, "") or held
        held = cw_1.observe(sq_initial_taken_2, "sq_initial_taken_2", false, "") or held
        held = cw_2.observe(sq_initial_vex_1, "sq_initial_vex_1", false, "") or held
        held = cw_3.observe(sq_initial_vex_2, "sq_initial_vex_2", false, "") or held
        held = cw_4.observe(sq_hypo, "sq_hypo", false, "") or held
        held = cw_5.observe(sq_ledge, "sq_ledge", false, "") or held
        held = cw_6.observe(sq_pit, "sq_pit", false, "") or held
        held = cw_7.observe(sq_annex, "sq_annex", false, "") or held
        held = cw_8.observe(sq_stair_a, "sq_stair_a", false, "") or held
        held = cw_9.observe(sq_stair_b, "sq_stair_b", false, "") or held
        held = cw_10.observe(sq_stair_c, "sq_stair_c", false, "") or held
        held = cw_11.observe(sq_stair_d, "sq_stair_d", false, "") or held
        held = cw_12.observe(sq_bottom, "sq_bottom", false, "") or held
        held = cw_13.observe(sq_bottom_1, "sq_bottom_1", false, "") or held
        held = cw_14.observe(sq_harpy1, "sq_harpy1", false, "") or held
        held = cw_15.observe(sq_stair_upper, "sq_stair_upper", false, "") or held
        held = cw_16.observe(sq_ext_sniper_1, "sq_ext_sniper_1", false, "") or held
        held = cw_17.observe(sq_ext_support_1, "sq_ext_support_1", false, "") or held
        held = cw_18.observe(sq_ext_turret_1, "sq_ext_turret_1", false, "") or held
        held = cw_19.observe(sq_ext_sniper_2, "sq_ext_sniper_2", false, "") or held
        held = cw_20.observe(sq_ext_support_2, "sq_ext_support_2", false, "") or held
        held = cw_21.observe(sq_ext_turret_2, "sq_ext_turret_2", false, "") or held
        held = cw_22.observe(sq_ext_polyp_1, "sq_ext_polyp_1", false, "") or held
        held = cw_23.observe(sq_ext_beast_1, "sq_ext_beast_1", false, "") or held
        held = cw_24.observe(sq_ext_polyp_2, "sq_ext_polyp_2", false, "") or held
        held = cw_25.observe(sq_ext_beast_2, "sq_ext_beast_2", false, "") or held
        held = cw_26.observe(sq_ext_polyp_add, "sq_ext_polyp_add", false, "") or held
        held = cw_27.observe(sq_ext_beast_add, "sq_ext_beast_add", false, "") or held
        held = cw_28.observe(sq_ext_blight_beast, "sq_ext_blight_beast", false, "") or held
        held = cw_29.observe(sq_ext_blight_sniper, "sq_ext_blight_sniper", false, "") or held
        held = cw_30.observe(sq_ext_named_1, "sq_ext_named_1", false, "") or held
        held = cw_31.observe(sq_ext_named_2, "sq_ext_named_2", false, "") or held
        held = cw_32.observe(sq_turret_minions, "sq_turret_minions", false, "") or held
        held = cw_33.observe(sq_int_shadow_summon, "sq_int_shadow_summon", false, "") or held
        held = cw_34.observe(sq_int_shadow_1, "sq_int_shadow_1", false, "") or held
        held = cw_35.observe(sq_int_shadow_2, "sq_int_shadow_2", false, "") or held
        held = cw_36.observe(sq_int_shadow_3, "sq_int_shadow_3", false, "") or held
        held = cw_37.observe(sq_int_sniper_1, "sq_int_sniper_1", false, "") or held
        held = cw_38.observe(sq_int_sniper_2, "sq_int_sniper_2", false, "") or held
        held = cw_39.observe(sq_int_sniper_3, "sq_int_sniper_3", false, "") or held
        held = cw_40.observe(sq_int_exit_taken_1, "sq_int_exit_taken_1", false, "") or held
        held = cw_41.observe(sq_int_exit_taken_2, "sq_int_exit_taken_2", false, "") or held
        held = cw_42.observe(sq_int_exit_vex, "sq_int_exit_vex", false, "") or held
        held = cw_43.observe(sq_int_exit_blight, "sq_int_exit_blight", false, "") or held
        held = cw_44.observe(vexcloud_upper_a1._squad[0], "vexcloud_upper_a1._squad[0]", false, "") or held
        held = cw_45.observe(vexcloud_upper_a2._squad[0], "vexcloud_upper_a2._squad[0]", false, "") or held
        held = cw_46.observe(vexcloud_upper_a3._squad[0], "vexcloud_upper_a3._squad[0]", false, "") or held
        held = cw_47.observe(vexcloud_upper_b1._squad[0], "vexcloud_upper_b1._squad[0]", false, "") or held
        held = cw_48.observe(vexcloud_upper_b2._squad[0], "vexcloud_upper_b2._squad[0]", false, "") or held
        held = cw_49.observe(vexcloud_upper_b3._squad[0], "vexcloud_upper_b3._squad[0]", false, "") or held
        held = cw_50.observe(vexcloud_upper_c1._squad[0], "vexcloud_upper_c1._squad[0]", false, "") or held
        held = cw_51.observe(vexcloud_upper_c2._squad[0], "vexcloud_upper_c2._squad[0]", false, "") or held
        held = cw_52.observe(vexcloud_upper_d1._squad[0], "vexcloud_upper_d1._squad[0]", false, "") or held
        held = cw_53.observe(vexcloud_upper_d2._squad[0], "vexcloud_upper_d2._squad[0]", false, "") or held
        held = cw_54.observe(vexcloud_upper_e1._squad[0], "vexcloud_upper_e1._squad[0]", false, "") or held
        held = cw_55.observe(vexcloud_upper_e2._squad[0], "vexcloud_upper_e2._squad[0]", false, "") or held
        held = cw_56.observe(vexcloud_upper_e3._squad[0], "vexcloud_upper_e3._squad[0]", false, "") or held
        held = cw_57.observe(vexcloud_upper_f1._squad[0], "vexcloud_upper_f1._squad[0]", false, "") or held
        held = cw_58.observe(vexcloud_upper_f2._squad[0], "vexcloud_upper_f2._squad[0]", false, "") or held
        held = cw_59.observe(vexcloud_upper_f3._squad[0], "vexcloud_upper_f3._squad[0]", false, "") or held
        held = cw_60.observe(vexcloud_adds_2a._squad[0], "vexcloud_adds_2a._squad[0]", false, "") or held
        held = cw_61.observe(vexcloud_adds_2b._squad[0], "vexcloud_adds_2b._squad[0]", false, "") or held
        held = cw_62.observe(vexcloud_adds_2c._squad[0], "vexcloud_adds_2c._squad[0]", false, "") or held
        held = cw_63.observe(vexcloud_adds_3a._squad[0], "vexcloud_adds_3a._squad[0]", false, "") or held
        held = cw_64.observe(vexcloud_adds_3b._squad[0], "vexcloud_adds_3b._squad[0]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mars_portal_3_com01: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_35.pending() or cw_36.pending() or cw_37.pending() or cw_38.pending() or cw_39.pending() or cw_40.pending() or cw_41.pending() or cw_42.pending() or cw_43.pending() or cw_44.pending() or cw_45.pending() or cw_46.pending() or cw_47.pending() or cw_48.pending() or cw_49.pending() or cw_50.pending() or cw_51.pending() or cw_52.pending() or cw_53.pending() or cw_54.pending() or cw_55.pending() or cw_56.pending() or cw_57.pending() or cw_58.pending() or cw_59.pending() or cw_60.pending() or cw_61.pending() or cw_62.pending() or cw_63.pending() or cw_64.pending():
            if idle_after([sq_initial_taken_1, sq_initial_taken_2, sq_initial_vex_1, sq_initial_vex_2, sq_hypo, sq_ledge, sq_pit, sq_annex, sq_stair_a, sq_stair_b, sq_stair_c, sq_stair_d, sq_bottom, sq_bottom_1, sq_harpy1, sq_stair_upper, sq_ext_sniper_1, sq_ext_support_1, sq_ext_turret_1, sq_ext_sniper_2, sq_ext_support_2, sq_ext_turret_2, sq_ext_polyp_1, sq_ext_beast_1, sq_ext_polyp_2, sq_ext_beast_2, sq_ext_polyp_add, sq_ext_beast_add, sq_ext_blight_beast, sq_ext_blight_sniper, sq_ext_named_1, sq_ext_named_2, sq_turret_minions, sq_int_shadow_summon, sq_int_shadow_1, sq_int_shadow_2, sq_int_shadow_3, sq_int_sniper_1, sq_int_sniper_2, sq_int_sniper_3, sq_int_exit_taken_1, sq_int_exit_taken_2, sq_int_exit_vex, sq_int_exit_blight, vexcloud_upper_a1._squad[0], vexcloud_upper_a2._squad[0], vexcloud_upper_a3._squad[0], vexcloud_upper_b1._squad[0], vexcloud_upper_b2._squad[0], vexcloud_upper_b3._squad[0], vexcloud_upper_c1._squad[0], vexcloud_upper_c2._squad[0], vexcloud_upper_d1._squad[0], vexcloud_upper_d2._squad[0], vexcloud_upper_e1._squad[0], vexcloud_upper_e2._squad[0], vexcloud_upper_e3._squad[0], vexcloud_upper_f1._squad[0], vexcloud_upper_f2._squad[0], vexcloud_upper_f3._squad[0], vexcloud_adds_2a._squad[0], vexcloud_adds_2b._squad[0], vexcloud_adds_2c._squad[0], vexcloud_adds_3a._squad[0], vexcloud_adds_3b._squad[0]], []) > 0:
                cw_0.give_up("sq_initial_taken_1", sq_initial_taken_1, true)
                cw_1.give_up("sq_initial_taken_2", sq_initial_taken_2, true)
                cw_2.give_up("sq_initial_vex_1", sq_initial_vex_1, true)
                cw_3.give_up("sq_initial_vex_2", sq_initial_vex_2, true)
                cw_4.give_up("sq_hypo", sq_hypo, true)
                cw_5.give_up("sq_ledge", sq_ledge, true)
                cw_6.give_up("sq_pit", sq_pit, true)
                cw_7.give_up("sq_annex", sq_annex, true)
                cw_8.give_up("sq_stair_a", sq_stair_a, true)
                cw_9.give_up("sq_stair_b", sq_stair_b, true)
                cw_10.give_up("sq_stair_c", sq_stair_c, true)
                cw_11.give_up("sq_stair_d", sq_stair_d, true)
                cw_12.give_up("sq_bottom", sq_bottom, false)
                cw_13.give_up("sq_bottom_1", sq_bottom_1, true)
                cw_14.give_up("sq_harpy1", sq_harpy1, true)
                cw_15.give_up("sq_stair_upper", sq_stair_upper, true)
                cw_16.give_up("sq_ext_sniper_1", sq_ext_sniper_1, false)
                cw_17.give_up("sq_ext_support_1", sq_ext_support_1, true)
                cw_18.give_up("sq_ext_turret_1", sq_ext_turret_1, true)
                cw_19.give_up("sq_ext_sniper_2", sq_ext_sniper_2, false)
                cw_20.give_up("sq_ext_support_2", sq_ext_support_2, true)
                cw_21.give_up("sq_ext_turret_2", sq_ext_turret_2, true)
                cw_22.give_up("sq_ext_polyp_1", sq_ext_polyp_1, true)
                cw_23.give_up("sq_ext_beast_1", sq_ext_beast_1, true)
                cw_24.give_up("sq_ext_polyp_2", sq_ext_polyp_2, true)
                cw_25.give_up("sq_ext_beast_2", sq_ext_beast_2, true)
                cw_26.give_up("sq_ext_polyp_add", sq_ext_polyp_add, true)
                cw_27.give_up("sq_ext_beast_add", sq_ext_beast_add, false)
                cw_28.give_up("sq_ext_blight_beast", sq_ext_blight_beast, false)
                cw_29.give_up("sq_ext_blight_sniper", sq_ext_blight_sniper, false)
                cw_30.give_up("sq_ext_named_1", sq_ext_named_1, true)
                cw_31.give_up("sq_ext_named_2", sq_ext_named_2, true)
                cw_32.give_up("sq_turret_minions", sq_turret_minions, true)
                cw_33.give_up("sq_int_shadow_summon", sq_int_shadow_summon, true)
                cw_34.give_up("sq_int_shadow_1", sq_int_shadow_1, true)
                cw_35.give_up("sq_int_shadow_2", sq_int_shadow_2, true)
                cw_36.give_up("sq_int_shadow_3", sq_int_shadow_3, true)
                cw_37.give_up("sq_int_sniper_1", sq_int_sniper_1, false)
                cw_38.give_up("sq_int_sniper_2", sq_int_sniper_2, false)
                cw_39.give_up("sq_int_sniper_3", sq_int_sniper_3, false)
                cw_40.give_up("sq_int_exit_taken_1", sq_int_exit_taken_1, true)
                cw_41.give_up("sq_int_exit_taken_2", sq_int_exit_taken_2, true)
                cw_42.give_up("sq_int_exit_vex", sq_int_exit_vex, true)
                cw_43.give_up("sq_int_exit_blight", sq_int_exit_blight, true)
                cw_44.give_up("vexcloud_upper_a1._squad[0]", vexcloud_upper_a1._squad[0], false)
                cw_45.give_up("vexcloud_upper_a2._squad[0]", vexcloud_upper_a2._squad[0], false)
                cw_46.give_up("vexcloud_upper_a3._squad[0]", vexcloud_upper_a3._squad[0], false)
                cw_47.give_up("vexcloud_upper_b1._squad[0]", vexcloud_upper_b1._squad[0], false)
                cw_48.give_up("vexcloud_upper_b2._squad[0]", vexcloud_upper_b2._squad[0], false)
                cw_49.give_up("vexcloud_upper_b3._squad[0]", vexcloud_upper_b3._squad[0], true)
                cw_50.give_up("vexcloud_upper_c1._squad[0]", vexcloud_upper_c1._squad[0], true)
                cw_51.give_up("vexcloud_upper_c2._squad[0]", vexcloud_upper_c2._squad[0], false)
                cw_52.give_up("vexcloud_upper_d1._squad[0]", vexcloud_upper_d1._squad[0], true)
                cw_53.give_up("vexcloud_upper_d2._squad[0]", vexcloud_upper_d2._squad[0], true)
                cw_54.give_up("vexcloud_upper_e1._squad[0]", vexcloud_upper_e1._squad[0], false)
                cw_55.give_up("vexcloud_upper_e2._squad[0]", vexcloud_upper_e2._squad[0], false)
                cw_56.give_up("vexcloud_upper_e3._squad[0]", vexcloud_upper_e3._squad[0], true)
                cw_57.give_up("vexcloud_upper_f1._squad[0]", vexcloud_upper_f1._squad[0], false)
                cw_58.give_up("vexcloud_upper_f2._squad[0]", vexcloud_upper_f2._squad[0], true)
                cw_59.give_up("vexcloud_upper_f3._squad[0]", vexcloud_upper_f3._squad[0], false)
                cw_60.give_up("vexcloud_adds_2a._squad[0]", vexcloud_adds_2a._squad[0], false)
                cw_61.give_up("vexcloud_adds_2b._squad[0]", vexcloud_adds_2b._squad[0], false)
                cw_62.give_up("vexcloud_adds_2c._squad[0]", vexcloud_adds_2c._squad[0], false)
                cw_63.give_up("vexcloud_adds_3a._squad[0]", vexcloud_adds_3a._squad[0], false)
                cw_64.give_up("vexcloud_adds_3b._squad[0]", vexcloud_adds_3b._squad[0], false)
            elif (cw_0.met(sq_initial_taken_1) or cw_1.met(sq_initial_taken_2) or cw_2.met(sq_initial_vex_1) or cw_3.met(sq_initial_vex_2) or cw_4.met(sq_hypo) or cw_5.met(sq_ledge) or cw_6.met(sq_pit) or cw_7.met(sq_annex) or cw_8.met(sq_stair_a) or cw_9.met(sq_stair_b) or cw_10.met(sq_stair_c) or cw_11.met(sq_stair_d) or cw_12.met(sq_bottom) or cw_13.met(sq_bottom_1) or cw_14.met(sq_harpy1) or cw_15.met(sq_stair_upper) or cw_16.met(sq_ext_sniper_1) or cw_17.met(sq_ext_support_1) or cw_18.met(sq_ext_turret_1) or cw_19.met(sq_ext_sniper_2) or cw_20.met(sq_ext_support_2) or cw_21.met(sq_ext_turret_2) or cw_22.met(sq_ext_polyp_1) or cw_23.met(sq_ext_beast_1) or cw_24.met(sq_ext_polyp_2) or cw_25.met(sq_ext_beast_2) or cw_26.met(sq_ext_polyp_add) or cw_27.met(sq_ext_beast_add) or cw_28.met(sq_ext_blight_beast) or cw_29.met(sq_ext_blight_sniper) or cw_30.met(sq_ext_named_1) or cw_31.met(sq_ext_named_2) or cw_32.met(sq_turret_minions) or cw_33.met(sq_int_shadow_summon) or cw_34.met(sq_int_shadow_1) or cw_35.met(sq_int_shadow_2) or cw_36.met(sq_int_shadow_3) or cw_37.met(sq_int_sniper_1) or cw_38.met(sq_int_sniper_2) or cw_39.met(sq_int_sniper_3) or cw_40.met(sq_int_exit_taken_1) or cw_41.met(sq_int_exit_taken_2) or cw_42.met(sq_int_exit_vex) or cw_43.met(sq_int_exit_blight) or cw_44.met(vexcloud_upper_a1._squad[0]) or cw_45.met(vexcloud_upper_a2._squad[0]) or cw_46.met(vexcloud_upper_a3._squad[0]) or cw_47.met(vexcloud_upper_b1._squad[0]) or cw_48.met(vexcloud_upper_b2._squad[0]) or cw_49.met(vexcloud_upper_b3._squad[0]) or cw_50.met(vexcloud_upper_c1._squad[0]) or cw_51.met(vexcloud_upper_c2._squad[0]) or cw_52.met(vexcloud_upper_d1._squad[0]) or cw_53.met(vexcloud_upper_d2._squad[0]) or cw_54.met(vexcloud_upper_e1._squad[0]) or cw_55.met(vexcloud_upper_e2._squad[0]) or cw_56.met(vexcloud_upper_e3._squad[0]) or cw_57.met(vexcloud_upper_f1._squad[0]) or cw_58.met(vexcloud_upper_f2._squad[0]) or cw_59.met(vexcloud_upper_f3._squad[0]) or cw_60.met(vexcloud_adds_2a._squad[0]) or cw_61.met(vexcloud_adds_2b._squad[0]) or cw_62.met(vexcloud_adds_2c._squad[0]) or cw_63.met(vexcloud_adds_3a._squad[0]) or cw_64.met(vexcloud_adds_3b._squad[0])) and fight_quiet([sq_initial_taken_1, sq_initial_taken_2, sq_initial_vex_1, sq_initial_vex_2, sq_hypo, sq_ledge, sq_pit, sq_annex, sq_stair_a, sq_stair_b, sq_stair_c, sq_stair_d, sq_bottom, sq_bottom_1, sq_harpy1, sq_stair_upper, sq_ext_sniper_1, sq_ext_support_1, sq_ext_turret_1, sq_ext_sniper_2, sq_ext_support_2, sq_ext_turret_2, sq_ext_polyp_1, sq_ext_beast_1, sq_ext_polyp_2, sq_ext_beast_2, sq_ext_polyp_add, sq_ext_beast_add, sq_ext_blight_beast, sq_ext_blight_sniper, sq_ext_named_1, sq_ext_named_2, sq_turret_minions, sq_int_shadow_summon, sq_int_shadow_1, sq_int_shadow_2, sq_int_shadow_3, sq_int_sniper_1, sq_int_sniper_2, sq_int_sniper_3, sq_int_exit_taken_1, sq_int_exit_taken_2, sq_int_exit_vex, sq_int_exit_blight, vexcloud_upper_a1._squad[0], vexcloud_upper_a2._squad[0], vexcloud_upper_a3._squad[0], vexcloud_upper_b1._squad[0], vexcloud_upper_b2._squad[0], vexcloud_upper_b3._squad[0], vexcloud_upper_c1._squad[0], vexcloud_upper_c2._squad[0], vexcloud_upper_d1._squad[0], vexcloud_upper_d2._squad[0], vexcloud_upper_e1._squad[0], vexcloud_upper_e2._squad[0], vexcloud_upper_e3._squad[0], vexcloud_upper_f1._squad[0], vexcloud_upper_f2._squad[0], vexcloud_upper_f3._squad[0], vexcloud_adds_2a._squad[0], vexcloud_adds_2b._squad[0], vexcloud_adds_2c._squad[0], vexcloud_adds_3a._squad[0], vexcloud_adds_3b._squad[0]]):
                cw_0.leave_out("sq_initial_taken_1", sq_initial_taken_1)
                cw_1.leave_out("sq_initial_taken_2", sq_initial_taken_2)
                cw_2.leave_out("sq_initial_vex_1", sq_initial_vex_1)
                cw_3.leave_out("sq_initial_vex_2", sq_initial_vex_2)
                cw_4.leave_out("sq_hypo", sq_hypo)
                cw_5.leave_out("sq_ledge", sq_ledge)
                cw_6.leave_out("sq_pit", sq_pit)
                cw_7.leave_out("sq_annex", sq_annex)
                cw_8.leave_out("sq_stair_a", sq_stair_a)
                cw_9.leave_out("sq_stair_b", sq_stair_b)
                cw_10.leave_out("sq_stair_c", sq_stair_c)
                cw_11.leave_out("sq_stair_d", sq_stair_d)
                cw_12.leave_out("sq_bottom", sq_bottom)
                cw_13.leave_out("sq_bottom_1", sq_bottom_1)
                cw_14.leave_out("sq_harpy1", sq_harpy1)
                cw_15.leave_out("sq_stair_upper", sq_stair_upper)
                cw_16.leave_out("sq_ext_sniper_1", sq_ext_sniper_1)
                cw_17.leave_out("sq_ext_support_1", sq_ext_support_1)
                cw_18.leave_out("sq_ext_turret_1", sq_ext_turret_1)
                cw_19.leave_out("sq_ext_sniper_2", sq_ext_sniper_2)
                cw_20.leave_out("sq_ext_support_2", sq_ext_support_2)
                cw_21.leave_out("sq_ext_turret_2", sq_ext_turret_2)
                cw_22.leave_out("sq_ext_polyp_1", sq_ext_polyp_1)
                cw_23.leave_out("sq_ext_beast_1", sq_ext_beast_1)
                cw_24.leave_out("sq_ext_polyp_2", sq_ext_polyp_2)
                cw_25.leave_out("sq_ext_beast_2", sq_ext_beast_2)
                cw_26.leave_out("sq_ext_polyp_add", sq_ext_polyp_add)
                cw_27.leave_out("sq_ext_beast_add", sq_ext_beast_add)
                cw_28.leave_out("sq_ext_blight_beast", sq_ext_blight_beast)
                cw_29.leave_out("sq_ext_blight_sniper", sq_ext_blight_sniper)
                cw_30.leave_out("sq_ext_named_1", sq_ext_named_1)
                cw_31.leave_out("sq_ext_named_2", sq_ext_named_2)
                cw_32.leave_out("sq_turret_minions", sq_turret_minions)
                cw_33.leave_out("sq_int_shadow_summon", sq_int_shadow_summon)
                cw_34.leave_out("sq_int_shadow_1", sq_int_shadow_1)
                cw_35.leave_out("sq_int_shadow_2", sq_int_shadow_2)
                cw_36.leave_out("sq_int_shadow_3", sq_int_shadow_3)
                cw_37.leave_out("sq_int_sniper_1", sq_int_sniper_1)
                cw_38.leave_out("sq_int_sniper_2", sq_int_sniper_2)
                cw_39.leave_out("sq_int_sniper_3", sq_int_sniper_3)
                cw_40.leave_out("sq_int_exit_taken_1", sq_int_exit_taken_1)
                cw_41.leave_out("sq_int_exit_taken_2", sq_int_exit_taken_2)
                cw_42.leave_out("sq_int_exit_vex", sq_int_exit_vex)
                cw_43.leave_out("sq_int_exit_blight", sq_int_exit_blight)
                cw_44.leave_out("vexcloud_upper_a1._squad[0]", vexcloud_upper_a1._squad[0])
                cw_45.leave_out("vexcloud_upper_a2._squad[0]", vexcloud_upper_a2._squad[0])
                cw_46.leave_out("vexcloud_upper_a3._squad[0]", vexcloud_upper_a3._squad[0])
                cw_47.leave_out("vexcloud_upper_b1._squad[0]", vexcloud_upper_b1._squad[0])
                cw_48.leave_out("vexcloud_upper_b2._squad[0]", vexcloud_upper_b2._squad[0])
                cw_49.leave_out("vexcloud_upper_b3._squad[0]", vexcloud_upper_b3._squad[0])
                cw_50.leave_out("vexcloud_upper_c1._squad[0]", vexcloud_upper_c1._squad[0])
                cw_51.leave_out("vexcloud_upper_c2._squad[0]", vexcloud_upper_c2._squad[0])
                cw_52.leave_out("vexcloud_upper_d1._squad[0]", vexcloud_upper_d1._squad[0])
                cw_53.leave_out("vexcloud_upper_d2._squad[0]", vexcloud_upper_d2._squad[0])
                cw_54.leave_out("vexcloud_upper_e1._squad[0]", vexcloud_upper_e1._squad[0])
                cw_55.leave_out("vexcloud_upper_e2._squad[0]", vexcloud_upper_e2._squad[0])
                cw_56.leave_out("vexcloud_upper_e3._squad[0]", vexcloud_upper_e3._squad[0])
                cw_57.leave_out("vexcloud_upper_f1._squad[0]", vexcloud_upper_f1._squad[0])
                cw_58.leave_out("vexcloud_upper_f2._squad[0]", vexcloud_upper_f2._squad[0])
                cw_59.leave_out("vexcloud_upper_f3._squad[0]", vexcloud_upper_f3._squad[0])
                cw_60.leave_out("vexcloud_adds_2a._squad[0]", vexcloud_adds_2a._squad[0])
                cw_61.leave_out("vexcloud_adds_2b._squad[0]", vexcloud_adds_2b._squad[0])
                cw_62.leave_out("vexcloud_adds_2c._squad[0]", vexcloud_adds_2c._squad[0])
                cw_63.leave_out("vexcloud_adds_3a._squad[0]", vexcloud_adds_3a._squad[0])
                cw_64.leave_out("vexcloud_adds_3b._squad[0]", vexcloud_adds_3b._squad[0])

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

object o_door_lowergarden
object o_door_hypogeum
object o_door_x1
object o_door_y1

# The way up and on stands open. Stand-in: when the original opened each door is not in the game's data, so two are
# opened as this encounter loads and never shut. o_door_x1 and o_door_y1 are walls that 1 raises across the way: they
# are only made. A recording of the non-Taken twin (mars_portal_3, the same door names) has them at 0 only.
@startup()
script sc_doors():
    o_door_lowergarden.create()
    o_door_lowergarden.set_device_position(1)
    o_door_hypogeum.create()
    o_door_hypogeum.set_device_position(1)
    o_door_x1.create()
    o_door_y1.create()

def begin_climb():
    if enc_variants.upper():
        o_uppergarden_taken_area_fx.snap_device_position(0.9)  # by analogy with the other areas' effects, whose 0.9 is recorded
        o_uppergarden_taken_area_fx.create()
        sc_taken_climb.wake()
    else:
        sc_climb.wake()

script sc_climb():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from the tester's run
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    pt_stair.reset()
    pt_upper_stair.reset()
    sleep_until(pt_stair.is_triggered() or pt_upper_stair.is_triggered())
    fight([sq_hypo, sq_ledge, sq_pit, sq_annex])
    fight([sq_stair_a, sq_stair_b, sq_stair_c, sq_stair_d])
    sleep_until(pt_upper_stair.is_triggered())
    fight([sq_bottom, sq_bottom_1, sq_harpy1, sq_stair_upper])
    climb_done = true

# The Taken and the Vex they fight at the way in (ours: that the two belong to the Taken variant; the names pair them).
script sc_taken_climb():
    fight([sq_initial_taken_1, sq_initial_taken_2, sq_initial_vex_1, sq_initial_vex_2])
    climb_done = true

def climb_cleared():
    return climb_done

def begin_exterior():
    sc_exterior.wake()

script sc_exterior():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from the tester's run
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    pt_ext_stair_start.reset()
    pt_ext_stair_a.reset()
    sleep_until(pt_ext_stair_start.is_triggered() or pt_ext_stair_a.is_triggered())
    fight([sq_ext_sniper_1, sq_ext_support_1, sq_ext_turret_1])
    sleep_until(pt_ext_stair_a.is_triggered())
    fight([sq_ext_sniper_2, sq_ext_support_2, sq_ext_turret_2])
    fight([sq_ext_polyp_1, sq_ext_beast_1, sq_ext_polyp_2, sq_ext_beast_2])
    fight([sq_ext_polyp_add, sq_ext_beast_add, sq_ext_blight_beast, sq_ext_blight_sniper])
    fight([sq_ext_named_1, sq_ext_named_2])
    exterior_done = true

def exterior_cleared():
    return exterior_done

def wave(squads):
    place_group(squads)
    sleep(8)
    sleep_until_timeout(group_dead(squads), 90)  # pacing, ours: it only brings the next wave

# The Vex path: the waves and the cyclops of the non-Taken twin (mars_portal_3), whose rows are all here too.
def begin_cyclops():
    sc_waves.wake()

script sc_waves():
    vexcloud_upper_a1.arm()
    vexcloud_upper_a2.arm()
    vexcloud_upper_a3.arm()
    wave([vexcloud_upper_a1._squad[0], vexcloud_upper_a2._squad[0], vexcloud_upper_a3._squad[0]])
    pt_trigger_b.reset()
    sleep_until_timeout(pt_trigger_b.is_triggered(), 30)  # open value: ours
    vexcloud_upper_b1.arm()
    vexcloud_upper_b2.arm()
    vexcloud_upper_b3.arm()
    wave([vexcloud_upper_b1._squad[0], vexcloud_upper_b2._squad[0], vexcloud_upper_b3._squad[0]])
    pt_trigger_c.reset()
    sleep_until_timeout(pt_trigger_c.is_triggered(), 30)  # open value: ours
    vexcloud_upper_c1.arm()
    vexcloud_upper_c2.arm()
    wave([vexcloud_upper_c1._squad[0], vexcloud_upper_c2._squad[0]])
    pt_trigger_d.reset()
    sleep_until_timeout(pt_trigger_d.is_triggered(), 30)  # open value: ours
    vexcloud_upper_d1.arm()
    vexcloud_upper_d2.arm()
    wave([vexcloud_upper_d1._squad[0], vexcloud_upper_d2._squad[0]])
    pt_trigger_e.reset()
    sleep_until_timeout(pt_trigger_e.is_triggered(), 30)  # open value: ours
    vexcloud_upper_e1.arm()
    vexcloud_upper_e2.arm()
    vexcloud_upper_e3.arm()
    wave([vexcloud_upper_e1._squad[0], vexcloud_upper_e2._squad[0], vexcloud_upper_e3._squad[0]])
    pt_trigger_f.reset()
    sleep_until_timeout(pt_trigger_f.is_triggered(), 30)  # open value: ours
    vexcloud_upper_f1.arm()
    vexcloud_upper_f2.arm()
    vexcloud_upper_f3.arm()
    wave([vexcloud_upper_f1._squad[0], vexcloud_upper_f2._squad[0], vexcloud_upper_f3._squad[0]])
    sleep_until(group_dead([vexcloud_upper_a1._squad[0], vexcloud_upper_a2._squad[0], vexcloud_upper_a3._squad[0], vexcloud_upper_b1._squad[0], vexcloud_upper_b2._squad[0], vexcloud_upper_b3._squad[0], vexcloud_upper_c1._squad[0], vexcloud_upper_c2._squad[0], vexcloud_upper_d1._squad[0], vexcloud_upper_d2._squad[0], vexcloud_upper_e1._squad[0], vexcloud_upper_e2._squad[0], vexcloud_upper_e3._squad[0], vexcloud_upper_f1._squad[0], vexcloud_upper_f2._squad[0], vexcloud_upper_f3._squad[0]]))
    sc_cyclops.wake()

script sc_cyclops():
    fight([sq_turret_minions])
    vexcloud_adds_2a.arm()
    vexcloud_adds_2b.arm()
    vexcloud_adds_2c.arm()
    wave([vexcloud_adds_2a._squad[0], vexcloud_adds_2b._squad[0], vexcloud_adds_2c._squad[0]])
    place_group([sq_turret])
    vexcloud_adds_3a.arm()
    vexcloud_adds_3a._squad[0].place()
    vexcloud_adds_3b.arm()
    vexcloud_adds_3b._squad[0].place()
    wait_fall(sq_turret__cyclops)
    cyclops_done = true

def cyclops_dead():
    return cyclops_done

# The party is on the stairs inside, past the way in.
def in_interior():
    return pt_int_stair_start.is_triggered() or pt_int_stair_exit.is_triggered()

def begin_interior():
    sc_interior.wake()

script sc_interior():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from the tester's run
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    pt_int_stair_start.reset()
    pt_int_stair_exit.reset()
    sleep_until(pt_int_stair_start.is_triggered() or pt_int_stair_exit.is_triggered())
    fight([sq_int_shadow_summon, sq_int_shadow_1, sq_int_shadow_2, sq_int_shadow_3])
    fight([sq_int_sniper_1, sq_int_sniper_2, sq_int_sniper_3])
    sleep_until(pt_int_stair_exit.is_triggered())
    fight([sq_int_exit_taken_1, sq_int_exit_taken_2, sq_int_exit_vex, sq_int_exit_blight])
    place_group([sq_int_necro, sq_int_named])
    wait_fall(sq_int_necro__necromancer_major)
    interior_done = true

def interior_cleared():
    return interior_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_hypo.area_entered()

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this step) is ours
def open_recorded_1():
    d_door_hypogeum.create()
    d_door_hypogeum.set_device_position(1)
    d_door_lowergarden.create()
    d_door_lowergarden.set_device_position(1)

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_hypo.area_passed()
