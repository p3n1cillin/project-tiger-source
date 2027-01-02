# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_oath\strike_oath\enc_oath_silo.es
#
# The silo: the encounter of phase_hubsilo and phase_boss, in the bundle enc_oath_silo (slice set
# 128). Four silo stages, each with its rooms (stage 1: three silo squads and five room squads;
# stage 4 the last silo squad and rooms 4 and 5), the boss (Korvik, squad sq_oath_boss member
# __korvik, and the blind ogre, sq_oath_boss_1 member __blind_ogre) with five add squads and
# fifteen add shank squads, and the scan object. The _b set of each stage is the Hive variant and
# is not written. Authored from the row names; which room goes with which silo stage is the number
# in its name, and the order inside a stage is ours. The ogre's invulnerability hop-on
# (ogre_invul, the bundle's only hop-on) goes on the ogre while the Ghost's scan waits and comes
# off when the scan completes: the scan is the only ogre-named moment the rows give, and that the
# protection covers the scan is the name's reading. Not written: the chains, the pheromone clouds,
# the seventeen doors (devices), the four boss points, the quarantine volume, the ammo drops and
# the squad groups (the rows list no children). The nanite colonies are made by objects.mjs.

@activity_bundle("enc_oath_silo")
bool silo_done = false
bool boss_done = false
trigger_volume tv_silo2
player_trigger pt_silo2 bind(tv_silo2)
trigger_volume tv_silo3
player_trigger pt_silo3 bind(tv_silo3)
trigger_volume tv_silo4
player_trigger pt_silo4 bind(tv_silo4)
object o_scanogre
squad_member sq_oath_boss__korvik
squad_member sq_oath_boss_1__blind_ogre
hop_on ogre_invul
object_filter filter_ogre
squad sq_oath_silo1
squad sq_oath_silo1_1
squad sq_oath_silo1_2
squad sq_oath_room1
squad sq_oath_room1_1
squad sq_oath_room1_2
squad sq_oath_room1_3
squad sq_oath_room1_4
squad sq_oath_silo2
squad sq_oath_silo2_1
squad sq_oath_silo2_2
squad sq_oath_silo2_3
squad sq_oath_room2
squad sq_oath_room2_1
squad sq_oath_silo3
squad sq_oath_silo3_1
squad sq_oath_silo3_2
squad sq_oath_room3
squad sq_oath_room3_1
squad sq_oath_room3_2
squad sq_oath_room3_3
squad sq_oath_room3_4
squad sq_oath_room3_5
squad sq_oath_room3_6
squad sq_oath_silo4
squad sq_oath_silo4_1
squad sq_oath_room4
squad sq_oath_room4_1
squad sq_oath_room5
squad sq_oath_room5_1
squad sq_oath_room5_2
squad sq_oath_boss
squad sq_oath_boss_1
static_array<squad, 5> sq_oath_adds
static_array<squad, 15> sq_oath_addshank
interactable scan_use
strike_oath_squadwait cw_0
strike_oath_squadwait cw_1
strike_oath_squadwait cw_2
strike_oath_squadwait cw_3
strike_oath_squadwait cw_4
strike_oath_squadwait cw_5
strike_oath_squadwait cw_6
strike_oath_squadwait cw_7
strike_oath_squadwait cw_8
strike_oath_squadwait cw_9
strike_oath_squadwait cw_10
strike_oath_squadwait cw_11
strike_oath_squadwait cw_12
strike_oath_squadwait cw_13
strike_oath_squadwait cw_14
strike_oath_squadwait cw_15
strike_oath_squadwait cw_16
strike_oath_squadwait cw_17
strike_oath_squadwait cw_18
strike_oath_squadwait cw_19
strike_oath_squadwait cw_20
strike_oath_squadwait cw_21
strike_oath_squadwait cw_22
strike_oath_squadwait cw_23
strike_oath_squadwait cw_24
strike_oath_squadwait cw_25
strike_oath_squadwait cw_26
strike_oath_squadwait cw_27
strike_oath_squadwait cw_28
strike_oath_squadwait cw_29
strike_oath_squadwait cw_30
strike_oath_squadwait cw_31
static_array<strike_oath_area_o_siva_tendril_cloud, 3> nanite_colony_d
static_array<strike_oath_area_o_siva_tendril_cloud, 3> nanite_colony_e
static_array<strike_oath_area_o_siva_tendril_cloud, 3> nanite_colony_f

def arm_squad(sq):
    pass

# The wait on a squad (ours, see strike_oath_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_oath_silo1:
        cw_0.mark()
    if sq == sq_oath_silo1_1:
        cw_1.mark()
    if sq == sq_oath_silo1_2:
        cw_2.mark()
    if sq == sq_oath_room1:
        cw_3.mark()
    if sq == sq_oath_room1_1:
        cw_4.mark()
    if sq == sq_oath_room1_2:
        cw_5.mark()
    if sq == sq_oath_room1_3:
        cw_6.mark()
    if sq == sq_oath_room1_4:
        cw_7.mark()
    if sq == sq_oath_silo2:
        cw_8.mark()
    if sq == sq_oath_silo2_1:
        cw_9.mark()
    if sq == sq_oath_silo2_2:
        cw_10.mark()
    if sq == sq_oath_silo2_3:
        cw_11.mark()
    if sq == sq_oath_room2:
        cw_12.mark()
    if sq == sq_oath_room2_1:
        cw_13.mark()
    if sq == sq_oath_silo3:
        cw_14.mark()
    if sq == sq_oath_silo3_1:
        cw_15.mark()
    if sq == sq_oath_silo3_2:
        cw_16.mark()
    if sq == sq_oath_room3:
        cw_17.mark()
    if sq == sq_oath_room3_1:
        cw_18.mark()
    if sq == sq_oath_room3_2:
        cw_19.mark()
    if sq == sq_oath_room3_3:
        cw_20.mark()
    if sq == sq_oath_room3_4:
        cw_21.mark()
    if sq == sq_oath_room3_5:
        cw_22.mark()
    if sq == sq_oath_room3_6:
        cw_23.mark()
    if sq == sq_oath_silo4:
        cw_24.mark()
    if sq == sq_oath_silo4_1:
        cw_25.mark()
    if sq == sq_oath_room4:
        cw_26.mark()
    if sq == sq_oath_room4_1:
        cw_27.mark()
    if sq == sq_oath_room5:
        cw_28.mark()
    if sq == sq_oath_room5_1:
        cw_29.mark()
    if sq == sq_oath_room5_2:
        cw_30.mark()
    if sq == sq_oath_boss:
        cw_31.mark()
    pass

def squad_gone(sq):
    if sq == sq_oath_silo1:
        return cw_0.gone(sq_oath_silo1, "sq_oath_silo1", false, "")
    if sq == sq_oath_silo1_1:
        return cw_1.gone(sq_oath_silo1_1, "sq_oath_silo1_1", false, "")
    if sq == sq_oath_silo1_2:
        return cw_2.gone(sq_oath_silo1_2, "sq_oath_silo1_2", false, "")
    if sq == sq_oath_room1:
        return cw_3.gone(sq_oath_room1, "sq_oath_room1", false, "")
    if sq == sq_oath_room1_1:
        return cw_4.gone(sq_oath_room1_1, "sq_oath_room1_1", false, "")
    if sq == sq_oath_room1_2:
        return cw_5.gone(sq_oath_room1_2, "sq_oath_room1_2", false, "")
    if sq == sq_oath_room1_3:
        return cw_6.gone(sq_oath_room1_3, "sq_oath_room1_3", false, "")
    if sq == sq_oath_room1_4:
        return cw_7.gone(sq_oath_room1_4, "sq_oath_room1_4", false, "")
    if sq == sq_oath_silo2:
        return cw_8.gone(sq_oath_silo2, "sq_oath_silo2", false, "")
    if sq == sq_oath_silo2_1:
        return cw_9.gone(sq_oath_silo2_1, "sq_oath_silo2_1", false, "")
    if sq == sq_oath_silo2_2:
        return cw_10.gone(sq_oath_silo2_2, "sq_oath_silo2_2", false, "")
    if sq == sq_oath_silo2_3:
        return cw_11.gone(sq_oath_silo2_3, "sq_oath_silo2_3", false, "")
    if sq == sq_oath_room2:
        return cw_12.gone(sq_oath_room2, "sq_oath_room2", false, "")
    if sq == sq_oath_room2_1:
        return cw_13.gone(sq_oath_room2_1, "sq_oath_room2_1", false, "")
    if sq == sq_oath_silo3:
        return cw_14.gone(sq_oath_silo3, "sq_oath_silo3", false, "")
    if sq == sq_oath_silo3_1:
        return cw_15.gone(sq_oath_silo3_1, "sq_oath_silo3_1", false, "")
    if sq == sq_oath_silo3_2:
        return cw_16.gone(sq_oath_silo3_2, "sq_oath_silo3_2", false, "")
    if sq == sq_oath_room3:
        return cw_17.gone(sq_oath_room3, "sq_oath_room3", false, "")
    if sq == sq_oath_room3_1:
        return cw_18.gone(sq_oath_room3_1, "sq_oath_room3_1", false, "")
    if sq == sq_oath_room3_2:
        return cw_19.gone(sq_oath_room3_2, "sq_oath_room3_2", false, "")
    if sq == sq_oath_room3_3:
        return cw_20.gone(sq_oath_room3_3, "sq_oath_room3_3", false, "")
    if sq == sq_oath_room3_4:
        return cw_21.gone(sq_oath_room3_4, "sq_oath_room3_4", false, "")
    if sq == sq_oath_room3_5:
        return cw_22.gone(sq_oath_room3_5, "sq_oath_room3_5", false, "")
    if sq == sq_oath_room3_6:
        return cw_23.gone(sq_oath_room3_6, "sq_oath_room3_6", false, "")
    if sq == sq_oath_silo4:
        return cw_24.gone(sq_oath_silo4, "sq_oath_silo4", false, "")
    if sq == sq_oath_silo4_1:
        return cw_25.gone(sq_oath_silo4_1, "sq_oath_silo4_1", false, "")
    if sq == sq_oath_room4:
        return cw_26.gone(sq_oath_room4, "sq_oath_room4", false, "")
    if sq == sq_oath_room4_1:
        return cw_27.gone(sq_oath_room4_1, "sq_oath_room4_1", false, "")
    if sq == sq_oath_room5:
        return cw_28.gone(sq_oath_room5, "sq_oath_room5", false, "")
    if sq == sq_oath_room5_1:
        return cw_29.gone(sq_oath_room5_1, "sq_oath_room5_1", false, "")
    if sq == sq_oath_room5_2:
        return cw_30.gone(sq_oath_room5_2, "sq_oath_room5_2", false, "")
    if sq == sq_oath_boss:
        return cw_31.gone(sq_oath_boss, "sq_oath_boss", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_oath_silo1, "sq_oath_silo1", false, "") or held
        held = cw_1.observe(sq_oath_silo1_1, "sq_oath_silo1_1", false, "") or held
        held = cw_2.observe(sq_oath_silo1_2, "sq_oath_silo1_2", false, "") or held
        held = cw_3.observe(sq_oath_room1, "sq_oath_room1", false, "") or held
        held = cw_4.observe(sq_oath_room1_1, "sq_oath_room1_1", false, "") or held
        held = cw_5.observe(sq_oath_room1_2, "sq_oath_room1_2", false, "") or held
        held = cw_6.observe(sq_oath_room1_3, "sq_oath_room1_3", false, "") or held
        held = cw_7.observe(sq_oath_room1_4, "sq_oath_room1_4", false, "") or held
        held = cw_8.observe(sq_oath_silo2, "sq_oath_silo2", false, "") or held
        held = cw_9.observe(sq_oath_silo2_1, "sq_oath_silo2_1", false, "") or held
        held = cw_10.observe(sq_oath_silo2_2, "sq_oath_silo2_2", false, "") or held
        held = cw_11.observe(sq_oath_silo2_3, "sq_oath_silo2_3", false, "") or held
        held = cw_12.observe(sq_oath_room2, "sq_oath_room2", false, "") or held
        held = cw_13.observe(sq_oath_room2_1, "sq_oath_room2_1", false, "") or held
        held = cw_14.observe(sq_oath_silo3, "sq_oath_silo3", false, "") or held
        held = cw_15.observe(sq_oath_silo3_1, "sq_oath_silo3_1", false, "") or held
        held = cw_16.observe(sq_oath_silo3_2, "sq_oath_silo3_2", false, "") or held
        held = cw_17.observe(sq_oath_room3, "sq_oath_room3", false, "") or held
        held = cw_18.observe(sq_oath_room3_1, "sq_oath_room3_1", false, "") or held
        held = cw_19.observe(sq_oath_room3_2, "sq_oath_room3_2", false, "") or held
        held = cw_20.observe(sq_oath_room3_3, "sq_oath_room3_3", false, "") or held
        held = cw_21.observe(sq_oath_room3_4, "sq_oath_room3_4", false, "") or held
        held = cw_22.observe(sq_oath_room3_5, "sq_oath_room3_5", false, "") or held
        held = cw_23.observe(sq_oath_room3_6, "sq_oath_room3_6", false, "") or held
        held = cw_24.observe(sq_oath_silo4, "sq_oath_silo4", false, "") or held
        held = cw_25.observe(sq_oath_silo4_1, "sq_oath_silo4_1", false, "") or held
        held = cw_26.observe(sq_oath_room4, "sq_oath_room4", false, "") or held
        held = cw_27.observe(sq_oath_room4_1, "sq_oath_room4_1", false, "") or held
        held = cw_28.observe(sq_oath_room5, "sq_oath_room5", false, "") or held
        held = cw_29.observe(sq_oath_room5_1, "sq_oath_room5_1", false, "") or held
        held = cw_30.observe(sq_oath_room5_2, "sq_oath_room5_2", false, "") or held
        held = cw_31.observe(sq_oath_boss, "sq_oath_boss", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_oath: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending():
            if idle_after([sq_oath_silo1, sq_oath_silo1_1, sq_oath_silo1_2, sq_oath_room1, sq_oath_room1_1, sq_oath_room1_2, sq_oath_room1_3, sq_oath_room1_4, sq_oath_silo2, sq_oath_silo2_1, sq_oath_silo2_2, sq_oath_silo2_3, sq_oath_room2, sq_oath_room2_1, sq_oath_silo3, sq_oath_silo3_1, sq_oath_silo3_2, sq_oath_room3, sq_oath_room3_1, sq_oath_room3_2, sq_oath_room3_3, sq_oath_room3_4, sq_oath_room3_5, sq_oath_room3_6, sq_oath_silo4, sq_oath_silo4_1, sq_oath_room4, sq_oath_room4_1, sq_oath_room5, sq_oath_room5_1, sq_oath_room5_2, sq_oath_boss], []) > 0:
                cw_0.give_up("sq_oath_silo1", sq_oath_silo1, true)
                cw_1.give_up("sq_oath_silo1_1", sq_oath_silo1_1, true)
                cw_2.give_up("sq_oath_silo1_2", sq_oath_silo1_2, true)
                cw_3.give_up("sq_oath_room1", sq_oath_room1, true)
                cw_4.give_up("sq_oath_room1_1", sq_oath_room1_1, true)
                cw_5.give_up("sq_oath_room1_2", sq_oath_room1_2, true)
                cw_6.give_up("sq_oath_room1_3", sq_oath_room1_3, true)
                cw_7.give_up("sq_oath_room1_4", sq_oath_room1_4, true)
                cw_8.give_up("sq_oath_silo2", sq_oath_silo2, true)
                cw_9.give_up("sq_oath_silo2_1", sq_oath_silo2_1, true)
                cw_10.give_up("sq_oath_silo2_2", sq_oath_silo2_2, true)
                cw_11.give_up("sq_oath_silo2_3", sq_oath_silo2_3, true)
                cw_12.give_up("sq_oath_room2", sq_oath_room2, false)
                cw_13.give_up("sq_oath_room2_1", sq_oath_room2_1, true)
                cw_14.give_up("sq_oath_silo3", sq_oath_silo3, true)
                cw_15.give_up("sq_oath_silo3_1", sq_oath_silo3_1, true)
                cw_16.give_up("sq_oath_silo3_2", sq_oath_silo3_2, true)
                cw_17.give_up("sq_oath_room3", sq_oath_room3, true)
                cw_18.give_up("sq_oath_room3_1", sq_oath_room3_1, true)
                cw_19.give_up("sq_oath_room3_2", sq_oath_room3_2, true)
                cw_20.give_up("sq_oath_room3_3", sq_oath_room3_3, true)
                cw_21.give_up("sq_oath_room3_4", sq_oath_room3_4, true)
                cw_22.give_up("sq_oath_room3_5", sq_oath_room3_5, true)
                cw_23.give_up("sq_oath_room3_6", sq_oath_room3_6, true)
                cw_24.give_up("sq_oath_silo4", sq_oath_silo4, true)
                cw_25.give_up("sq_oath_silo4_1", sq_oath_silo4_1, true)
                cw_26.give_up("sq_oath_room4", sq_oath_room4, true)
                cw_27.give_up("sq_oath_room4_1", sq_oath_room4_1, true)
                cw_28.give_up("sq_oath_room5", sq_oath_room5, true)
                cw_29.give_up("sq_oath_room5_1", sq_oath_room5_1, true)
                cw_30.give_up("sq_oath_room5_2", sq_oath_room5_2, true)
            elif (cw_0.met(sq_oath_silo1) or cw_1.met(sq_oath_silo1_1) or cw_2.met(sq_oath_silo1_2) or cw_3.met(sq_oath_room1) or cw_4.met(sq_oath_room1_1) or cw_5.met(sq_oath_room1_2) or cw_6.met(sq_oath_room1_3) or cw_7.met(sq_oath_room1_4) or cw_8.met(sq_oath_silo2) or cw_9.met(sq_oath_silo2_1) or cw_10.met(sq_oath_silo2_2) or cw_11.met(sq_oath_silo2_3) or cw_12.met(sq_oath_room2) or cw_13.met(sq_oath_room2_1) or cw_14.met(sq_oath_silo3) or cw_15.met(sq_oath_silo3_1) or cw_16.met(sq_oath_silo3_2) or cw_17.met(sq_oath_room3) or cw_18.met(sq_oath_room3_1) or cw_19.met(sq_oath_room3_2) or cw_20.met(sq_oath_room3_3) or cw_21.met(sq_oath_room3_4) or cw_22.met(sq_oath_room3_5) or cw_23.met(sq_oath_room3_6) or cw_24.met(sq_oath_silo4) or cw_25.met(sq_oath_silo4_1) or cw_26.met(sq_oath_room4) or cw_27.met(sq_oath_room4_1) or cw_28.met(sq_oath_room5) or cw_29.met(sq_oath_room5_1) or cw_30.met(sq_oath_room5_2)) and fight_quiet([sq_oath_silo1, sq_oath_silo1_1, sq_oath_silo1_2, sq_oath_room1, sq_oath_room1_1, sq_oath_room1_2, sq_oath_room1_3, sq_oath_room1_4, sq_oath_silo2, sq_oath_silo2_1, sq_oath_silo2_2, sq_oath_silo2_3, sq_oath_room2, sq_oath_room2_1, sq_oath_silo3, sq_oath_silo3_1, sq_oath_silo3_2, sq_oath_room3, sq_oath_room3_1, sq_oath_room3_2, sq_oath_room3_3, sq_oath_room3_4, sq_oath_room3_5, sq_oath_room3_6, sq_oath_silo4, sq_oath_silo4_1, sq_oath_room4, sq_oath_room4_1, sq_oath_room5, sq_oath_room5_1, sq_oath_room5_2, sq_oath_boss]):
                cw_0.leave_out("sq_oath_silo1", sq_oath_silo1)
                cw_1.leave_out("sq_oath_silo1_1", sq_oath_silo1_1)
                cw_2.leave_out("sq_oath_silo1_2", sq_oath_silo1_2)
                cw_3.leave_out("sq_oath_room1", sq_oath_room1)
                cw_4.leave_out("sq_oath_room1_1", sq_oath_room1_1)
                cw_5.leave_out("sq_oath_room1_2", sq_oath_room1_2)
                cw_6.leave_out("sq_oath_room1_3", sq_oath_room1_3)
                cw_7.leave_out("sq_oath_room1_4", sq_oath_room1_4)
                cw_8.leave_out("sq_oath_silo2", sq_oath_silo2)
                cw_9.leave_out("sq_oath_silo2_1", sq_oath_silo2_1)
                cw_10.leave_out("sq_oath_silo2_2", sq_oath_silo2_2)
                cw_11.leave_out("sq_oath_silo2_3", sq_oath_silo2_3)
                cw_12.leave_out("sq_oath_room2", sq_oath_room2)
                cw_13.leave_out("sq_oath_room2_1", sq_oath_room2_1)
                cw_14.leave_out("sq_oath_silo3", sq_oath_silo3)
                cw_15.leave_out("sq_oath_silo3_1", sq_oath_silo3_1)
                cw_16.leave_out("sq_oath_silo3_2", sq_oath_silo3_2)
                cw_17.leave_out("sq_oath_room3", sq_oath_room3)
                cw_18.leave_out("sq_oath_room3_1", sq_oath_room3_1)
                cw_19.leave_out("sq_oath_room3_2", sq_oath_room3_2)
                cw_20.leave_out("sq_oath_room3_3", sq_oath_room3_3)
                cw_21.leave_out("sq_oath_room3_4", sq_oath_room3_4)
                cw_22.leave_out("sq_oath_room3_5", sq_oath_room3_5)
                cw_23.leave_out("sq_oath_room3_6", sq_oath_room3_6)
                cw_24.leave_out("sq_oath_silo4", sq_oath_silo4)
                cw_25.leave_out("sq_oath_silo4_1", sq_oath_silo4_1)
                cw_26.leave_out("sq_oath_room4", sq_oath_room4)
                cw_27.leave_out("sq_oath_room4_1", sq_oath_room4_1)
                cw_28.leave_out("sq_oath_room5", sq_oath_room5)
                cw_29.leave_out("sq_oath_room5_1", sq_oath_room5_1)
                cw_30.leave_out("sq_oath_room5_2", sq_oath_room5_2)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_oath_silo1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo1_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo1_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room1_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room1_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room1_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room1_4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo2_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo2_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo2_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room2_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo3_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo3_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room3_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room3_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room3_3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room3_4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room3_5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room3_6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_silo4_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room4_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room5:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room5_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_room5_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_oath_boss:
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
    if sq == sq_oath_silo1:
        return cw_0.still_for()
    if sq == sq_oath_silo1_1:
        return cw_1.still_for()
    if sq == sq_oath_silo1_2:
        return cw_2.still_for()
    if sq == sq_oath_room1:
        return cw_3.still_for()
    if sq == sq_oath_room1_1:
        return cw_4.still_for()
    if sq == sq_oath_room1_2:
        return cw_5.still_for()
    if sq == sq_oath_room1_3:
        return cw_6.still_for()
    if sq == sq_oath_room1_4:
        return cw_7.still_for()
    if sq == sq_oath_silo2:
        return cw_8.still_for()
    if sq == sq_oath_silo2_1:
        return cw_9.still_for()
    if sq == sq_oath_silo2_2:
        return cw_10.still_for()
    if sq == sq_oath_silo2_3:
        return cw_11.still_for()
    if sq == sq_oath_room2:
        return cw_12.still_for()
    if sq == sq_oath_room2_1:
        return cw_13.still_for()
    if sq == sq_oath_silo3:
        return cw_14.still_for()
    if sq == sq_oath_silo3_1:
        return cw_15.still_for()
    if sq == sq_oath_silo3_2:
        return cw_16.still_for()
    if sq == sq_oath_room3:
        return cw_17.still_for()
    if sq == sq_oath_room3_1:
        return cw_18.still_for()
    if sq == sq_oath_room3_2:
        return cw_19.still_for()
    if sq == sq_oath_room3_3:
        return cw_20.still_for()
    if sq == sq_oath_room3_4:
        return cw_21.still_for()
    if sq == sq_oath_room3_5:
        return cw_22.still_for()
    if sq == sq_oath_room3_6:
        return cw_23.still_for()
    if sq == sq_oath_silo4:
        return cw_24.still_for()
    if sq == sq_oath_silo4_1:
        return cw_25.still_for()
    if sq == sq_oath_room4:
        return cw_26.still_for()
    if sq == sq_oath_room4_1:
        return cw_27.still_for()
    if sq == sq_oath_room5:
        return cw_28.still_for()
    if sq == sq_oath_room5_1:
        return cw_29.still_for()
    if sq == sq_oath_room5_2:
        return cw_30.still_for()
    if sq == sq_oath_boss:
        return cw_31.still_for()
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

def user_import():
    scan_use.import_only_bind(o_scanogre)

def begin_silo():
    sc_silo.wake()

script sc_silo():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from tester runs
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    pt_silo2.reset()
    pt_silo3.reset()
    pt_silo4.reset()
    place_squads([sq_oath_silo1, sq_oath_silo1_1, sq_oath_silo1_2, sq_oath_room1, sq_oath_room1_1, sq_oath_room1_2, sq_oath_room1_3, sq_oath_room1_4], [])
    squads_dead([sq_oath_silo1, sq_oath_silo1_1, sq_oath_silo1_2, sq_oath_room1, sq_oath_room1_1, sq_oath_room1_2, sq_oath_room1_3, sq_oath_room1_4], [])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_silo2.is_triggered() or pt_silo3.is_triggered() or pt_silo4.is_triggered())
    place_squads([sq_oath_silo2, sq_oath_silo2_1, sq_oath_silo2_2, sq_oath_silo2_3, sq_oath_room2, sq_oath_room2_1], [])
    squads_dead([sq_oath_silo2, sq_oath_silo2_1, sq_oath_silo2_2, sq_oath_silo2_3, sq_oath_room2, sq_oath_room2_1], [])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_silo3.is_triggered() or pt_silo4.is_triggered())
    place_squads([sq_oath_silo3, sq_oath_silo3_1, sq_oath_silo3_2, sq_oath_room3, sq_oath_room3_1, sq_oath_room3_2, sq_oath_room3_3, sq_oath_room3_4, sq_oath_room3_5, sq_oath_room3_6], [])
    squads_dead([sq_oath_silo3, sq_oath_silo3_1, sq_oath_silo3_2, sq_oath_room3, sq_oath_room3_1, sq_oath_room3_2, sq_oath_room3_3, sq_oath_room3_4, sq_oath_room3_5, sq_oath_room3_6], [])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_silo4.is_triggered())
    fight([sq_oath_silo4, sq_oath_silo4_1, sq_oath_room4, sq_oath_room4_1, sq_oath_room5, sq_oath_room5_1, sq_oath_room5_2], [])
    sleep_until(squads_dead([sq_oath_silo1, sq_oath_silo1_1, sq_oath_silo1_2, sq_oath_room1, sq_oath_room1_1, sq_oath_room1_2, sq_oath_room1_3, sq_oath_room1_4], []))
    sleep_until(squads_dead([sq_oath_silo2, sq_oath_silo2_1, sq_oath_silo2_2, sq_oath_silo2_3, sq_oath_room2, sq_oath_room2_1], []))
    sleep_until(squads_dead([sq_oath_silo3, sq_oath_silo3_1, sq_oath_silo3_2, sq_oath_room3, sq_oath_room3_1, sq_oath_room3_2, sq_oath_room3_3, sq_oath_room3_4, sq_oath_room3_5, sq_oath_room3_6], []))
    silo_done = true

def silo_cleared():
    return silo_done

def arm_scan():
    o_scanogre.create()
    scan_use.enable_all_players()
    # The ogre is invulnerable while the scan waits (the row's name): a party could otherwise skip the scan by shooting it.
    filter_ogre.add(sq_oath_boss_1)
    ogre_invul.set_filter(filter_ogre)
    sc_scan_end.wake()

def scanned():
    return scan_use.is_active()

def begin_boss():
    sc_boss.wake()

# Kovik's death ends the fight: footage of the original has the mission complete a few seconds after it, with the ogre still up
# (very probably him).
script sc_boss():
    place_squads([sq_oath_boss, sq_oath_boss_1], [sq_oath_adds, sq_oath_addshank])
    wait_fall(sq_oath_boss__korvik)
    sleep_until(squads_dead([sq_oath_boss], []))
    boss_done = true

def boss_cleared():
    return boss_done

# The Ghost's scan ends: the object goes to 1 after the use, and the ogre's invulnerability (the row's name) with it.
script sc_scan_end():
    sleep_until(scan_use.is_active())
    sleep(6)  # ours: the scan's length is not observed
    o_scanogre.set_device_position(1)
    ogre_invul.clear_filter()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_oath_silo1.area_entered()

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_oath_silo1.area_passed()

# objects of the area: the rows are the content's, the step they are placed in is ours
def place_area_5():
    nanite_colony_d[0].o_siva_tendril_cloud.create()
    nanite_colony_d[1].o_siva_tendril_cloud.create()
    nanite_colony_d[2].o_siva_tendril_cloud.create()
    nanite_colony_e[0].o_siva_tendril_cloud.create()
    nanite_colony_e[1].o_siva_tendril_cloud.create()
    nanite_colony_e[2].o_siva_tendril_cloud.create()
    nanite_colony_f[0].o_siva_tendril_cloud.create()
    nanite_colony_f[1].o_siva_tendril_cloud.create()
    nanite_colony_f[2].o_siva_tendril_cloud.create()
