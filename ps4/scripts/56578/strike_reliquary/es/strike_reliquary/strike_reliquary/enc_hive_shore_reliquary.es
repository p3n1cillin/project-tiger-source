# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_reliquary\strike_reliquary\enc_hive_shore_reliquary.es
#
# The Hive shore: the encounter of warsat_hiveshore and goto_hiveshore, in the bundle whose
# group id is 0x3e36929d (slice set 120, region hive_shore; its name was not found, so the file
# name is ours and the bundle is written as its hash). The Warsat
# (pf_private_countdown_hive_shore) falls, its three waves come once a player reaches it, and it
# is done when they are dead and its bar is full; the war satellite's three waves (the squads
# named sq_warsat_wave1 to 3 with their anchors, with two cutters). The door's device stands at
# 1 while it is shut. Not written: the pod door object (o_pod_door). The
# unprefixed squads are Hive; the bundle holds a Fallen and a Taken variant
# of each wave (sq_fallen_warsat_*, sq_taken_warsat_*), and a run plays one of the three, as
# players of the original describe it. That each is as likely as the others, and which wave the
# ships come with (the cutters the Hive's, the skiff the Fallen's), is ours. Authored from the
# row names; the order inside a wave is ours. Not written: the countdown prefab's sequences,
# monitor and trigger, the blight prefabs, the Taken mines, the ammo crates and the fx object.
# The Hive shore door and its rumble are device rows, ordered at the moments one run of the live
# capture has them: the door at 1 (shut: seen in the lab game) from the way to the Hive shore
# on, at 0.45 and rumbling once it is opened, still 2.6 s later.

@activity_bundle(0x3E36929D)
bool warsat_done = false
encounter_handle enc_mind_a_reliquary
squad sq_warsat_wave1
squad sq_warsat_wave1_anchor
squad sq_warsat_wave1_1
squad sq_warsat_wave1_anchor_1
squad sq_warsat_wave1_2
squad sq_warsat_wave1_anchor_2
squad sq_warsat_wave2
squad sq_warsat_wave2_anchor
squad sq_warsat_wave2_1
squad sq_warsat_wave2_anchor_1
squad sq_warsat_wave2_2
squad sq_warsat_wave2_anchor_2
squad sq_warsat_wave3
squad sq_warsat_wave3_anchor
squad sq_warsat_wave3_1
squad sq_warsat_wave3_anchor_1
squad sq_warsat_wave3_anchor_1_named
squad sq_warsat_wave3_2
squad sq_warsat_wave3_anchor_2
squad sq_warsat_cutter
squad sq_warsat_cutter_1
squad sq_taken_warsat_wave1
squad sq_taken_warsat_wave1_anchor
squad sq_taken_warsat_wave1_1
squad sq_taken_warsat_wave1_anchor_1
squad sq_taken_warsat_wave1_2
squad sq_taken_warsat_wave1_anchor_2
squad sq_taken_warsat_wave2
squad sq_taken_warsat_wave2a
squad sq_taken_warsat_wave2_anchor
squad sq_taken_warsat_wave2_1
squad sq_taken_warsat_wave2_1a
squad sq_taken_warsat_wave2_anchor_1
squad sq_taken_warsat_wave2_anchor_1_named
squad sq_taken_warsat_wave2_2
squad sq_taken_warsat_wave2_2a
squad sq_taken_warsat_wave2_anchor_2
squad sq_taken_warsat_wave3
squad sq_taken_warsat_wave3a
squad sq_taken_warsat_wave3_anchor
squad sq_taken_warsat_wave3_1
squad sq_taken_warsat_wave3_1a
squad sq_taken_warsat_wave3_anchor_1
squad sq_taken_warsat_wave3_2
squad sq_taken_warsat_wave3_2a
squad sq_taken_warsat_wave3_anchor_2
squad sq_warsat_skiff
squad sq_fallen_warsat_wave1
squad sq_fallen_warsat_wave1_anchor
squad sq_fallen_warsat_wave1_1
squad sq_fallen_warsat_wave1_anchor_1
squad sq_fallen_warsat_wave1_2
squad sq_fallen_warsat_wave1_anchor_2
squad sq_fallen_warsat_wave2
squad sq_fallen_warsat_wave2_anchor
squad sq_fallen_warsat_wave2_1
squad sq_fallen_warsat_wave2_anchor_1
squad sq_fallen_warsat_wave2_2
squad sq_fallen_warsat_wave2_anchor_2
squad sq_fallen_warsat_wave3
squad sq_fallen_warsat_wave3_anchor
squad sq_fallen_warsat_wave3_1
squad sq_fallen_warsat_wave3_anchor_1
squad sq_fallen_warsat_wave3_2
squad sq_fallen_warsat_wave3_anchor_2
squad_member sq_warsat_cutter__cutter
squad_member sq_warsat_cutter_1__cutter
squad_member sq_warsat_skiff__skiff
control_point_set cps_hiveshore_enter
control_point_set cps_hiveshore_exit
control_point_set cps_hiveshore_enter_1
control_point_set cps_hiveshore_exit_1
control_point_set cps_fallen_enter
control_point_set cps_fallen_exit
c_command_script __cs
device device_hive_shore_door
trigger_volume tv_door_entry
player_trigger pt_door_entry bind(tv_door_entry)
device device_door_rumble
strike_reliquary_warsat pf_private_countdown_hive_shore
strike_reliquary_squadwait cw_0
strike_reliquary_squadwait cw_1
strike_reliquary_squadwait cw_2
strike_reliquary_squadwait cw_3
strike_reliquary_squadwait cw_4
strike_reliquary_squadwait cw_5
strike_reliquary_squadwait cw_6
strike_reliquary_squadwait cw_7
strike_reliquary_squadwait cw_8
strike_reliquary_squadwait cw_9
strike_reliquary_squadwait cw_10
strike_reliquary_squadwait cw_11
strike_reliquary_squadwait cw_12
strike_reliquary_squadwait cw_13
strike_reliquary_squadwait cw_14
strike_reliquary_squadwait cw_15
strike_reliquary_squadwait cw_16
strike_reliquary_squadwait cw_17
strike_reliquary_squadwait cw_18
strike_reliquary_squadwait cw_19
strike_reliquary_squadwait cw_20
strike_reliquary_squadwait cw_21
strike_reliquary_squadwait cw_22
strike_reliquary_squadwait cw_23
strike_reliquary_squadwait cw_24
strike_reliquary_squadwait cw_25
strike_reliquary_squadwait cw_26
strike_reliquary_squadwait cw_27
strike_reliquary_squadwait cw_28
strike_reliquary_squadwait cw_29
strike_reliquary_squadwait cw_30
strike_reliquary_squadwait cw_31
strike_reliquary_squadwait cw_32
strike_reliquary_squadwait cw_33
strike_reliquary_squadwait cw_34
strike_reliquary_squadwait cw_35
strike_reliquary_squadwait cw_36
strike_reliquary_squadwait cw_37
strike_reliquary_squadwait cw_38
strike_reliquary_squadwait cw_39
strike_reliquary_squadwait cw_40
strike_reliquary_squadwait cw_41
strike_reliquary_squadwait cw_42
strike_reliquary_squadwait cw_43
strike_reliquary_squadwait cw_44
strike_reliquary_squadwait cw_45
strike_reliquary_squadwait cw_46
strike_reliquary_squadwait cw_47
strike_reliquary_squadwait cw_48
strike_reliquary_squadwait cw_49
strike_reliquary_squadwait cw_50
strike_reliquary_squadwait cw_51
strike_reliquary_squadwait cw_52
strike_reliquary_squadwait cw_53
strike_reliquary_squadwait cw_54
strike_reliquary_squadwait cw_55
strike_reliquary_squadwait cw_56
strike_reliquary_squadwait cw_57
strike_reliquary_squadwait cw_58
strike_reliquary_squadwait cw_59
strike_reliquary_squadwait cw_60
strike_reliquary_squadwait cw_61
strike_reliquary_squadwait cw_62
strike_reliquary_squadwait cw_63
strike_reliquary_squadwait cw_64

# The wait on a squad (ours, see strike_reliquary_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_warsat_wave1:
        cw_0.mark()
    if sq == sq_warsat_wave1_anchor:
        cw_1.mark()
    if sq == sq_warsat_wave1_1:
        cw_2.mark()
    if sq == sq_warsat_wave1_anchor_1:
        cw_3.mark()
    if sq == sq_warsat_wave1_2:
        cw_4.mark()
    if sq == sq_warsat_wave1_anchor_2:
        cw_5.mark()
    if sq == sq_warsat_wave2:
        cw_6.mark()
    if sq == sq_warsat_wave2_anchor:
        cw_7.mark()
    if sq == sq_warsat_wave2_1:
        cw_8.mark()
    if sq == sq_warsat_wave2_anchor_1:
        cw_9.mark()
    if sq == sq_warsat_wave2_2:
        cw_10.mark()
    if sq == sq_warsat_wave2_anchor_2:
        cw_11.mark()
    if sq == sq_warsat_cutter:
        cw_12.mark()
    if sq == sq_warsat_cutter_1:
        cw_13.mark()
    if sq == sq_warsat_wave3:
        cw_14.mark()
    if sq == sq_warsat_wave3_anchor:
        cw_15.mark()
    if sq == sq_warsat_wave3_1:
        cw_16.mark()
    if sq == sq_warsat_wave3_anchor_1:
        cw_17.mark()
    if sq == sq_warsat_wave3_anchor_1_named:
        cw_18.mark()
    if sq == sq_warsat_wave3_2:
        cw_19.mark()
    if sq == sq_warsat_wave3_anchor_2:
        cw_20.mark()
    if sq == sq_fallen_warsat_wave1:
        cw_21.mark()
    if sq == sq_fallen_warsat_wave1_anchor:
        cw_22.mark()
    if sq == sq_fallen_warsat_wave1_1:
        cw_23.mark()
    if sq == sq_fallen_warsat_wave1_anchor_1:
        cw_24.mark()
    if sq == sq_fallen_warsat_wave1_2:
        cw_25.mark()
    if sq == sq_fallen_warsat_wave1_anchor_2:
        cw_26.mark()
    if sq == sq_fallen_warsat_wave2:
        cw_27.mark()
    if sq == sq_fallen_warsat_wave2_anchor:
        cw_28.mark()
    if sq == sq_fallen_warsat_wave2_1:
        cw_29.mark()
    if sq == sq_fallen_warsat_wave2_anchor_1:
        cw_30.mark()
    if sq == sq_fallen_warsat_wave2_2:
        cw_31.mark()
    if sq == sq_fallen_warsat_wave2_anchor_2:
        cw_32.mark()
    if sq == sq_warsat_skiff:
        cw_33.mark()
    if sq == sq_fallen_warsat_wave3:
        cw_34.mark()
    if sq == sq_fallen_warsat_wave3_anchor:
        cw_35.mark()
    if sq == sq_fallen_warsat_wave3_1:
        cw_36.mark()
    if sq == sq_fallen_warsat_wave3_anchor_1:
        cw_37.mark()
    if sq == sq_fallen_warsat_wave3_2:
        cw_38.mark()
    if sq == sq_fallen_warsat_wave3_anchor_2:
        cw_39.mark()
    if sq == sq_taken_warsat_wave1:
        cw_40.mark()
    if sq == sq_taken_warsat_wave1_anchor:
        cw_41.mark()
    if sq == sq_taken_warsat_wave1_1:
        cw_42.mark()
    if sq == sq_taken_warsat_wave1_anchor_1:
        cw_43.mark()
    if sq == sq_taken_warsat_wave1_2:
        cw_44.mark()
    if sq == sq_taken_warsat_wave1_anchor_2:
        cw_45.mark()
    if sq == sq_taken_warsat_wave2:
        cw_46.mark()
    if sq == sq_taken_warsat_wave2a:
        cw_47.mark()
    if sq == sq_taken_warsat_wave2_anchor:
        cw_48.mark()
    if sq == sq_taken_warsat_wave2_1:
        cw_49.mark()
    if sq == sq_taken_warsat_wave2_1a:
        cw_50.mark()
    if sq == sq_taken_warsat_wave2_anchor_1:
        cw_51.mark()
    if sq == sq_taken_warsat_wave2_anchor_1_named:
        cw_52.mark()
    if sq == sq_taken_warsat_wave2_2:
        cw_53.mark()
    if sq == sq_taken_warsat_wave2_2a:
        cw_54.mark()
    if sq == sq_taken_warsat_wave2_anchor_2:
        cw_55.mark()
    if sq == sq_taken_warsat_wave3:
        cw_56.mark()
    if sq == sq_taken_warsat_wave3a:
        cw_57.mark()
    if sq == sq_taken_warsat_wave3_anchor:
        cw_58.mark()
    if sq == sq_taken_warsat_wave3_1:
        cw_59.mark()
    if sq == sq_taken_warsat_wave3_1a:
        cw_60.mark()
    if sq == sq_taken_warsat_wave3_anchor_1:
        cw_61.mark()
    if sq == sq_taken_warsat_wave3_2:
        cw_62.mark()
    if sq == sq_taken_warsat_wave3_2a:
        cw_63.mark()
    if sq == sq_taken_warsat_wave3_anchor_2:
        cw_64.mark()
    pass

def squad_gone(sq):
    if sq == sq_warsat_wave1:
        return cw_0.gone(sq_warsat_wave1, "sq_warsat_wave1", false, "")
    if sq == sq_warsat_wave1_anchor:
        return cw_1.gone(sq_warsat_wave1_anchor, "sq_warsat_wave1_anchor", false, "")
    if sq == sq_warsat_wave1_1:
        return cw_2.gone(sq_warsat_wave1_1, "sq_warsat_wave1_1", false, "")
    if sq == sq_warsat_wave1_anchor_1:
        return cw_3.gone(sq_warsat_wave1_anchor_1, "sq_warsat_wave1_anchor_1", false, "")
    if sq == sq_warsat_wave1_2:
        return cw_4.gone(sq_warsat_wave1_2, "sq_warsat_wave1_2", false, "")
    if sq == sq_warsat_wave1_anchor_2:
        return cw_5.gone(sq_warsat_wave1_anchor_2, "sq_warsat_wave1_anchor_2", false, "")
    if sq == sq_warsat_wave2:
        return cw_6.gone(sq_warsat_wave2, "sq_warsat_wave2", false, "")
    if sq == sq_warsat_wave2_anchor:
        return cw_7.gone(sq_warsat_wave2_anchor, "sq_warsat_wave2_anchor", false, "")
    if sq == sq_warsat_wave2_1:
        return cw_8.gone(sq_warsat_wave2_1, "sq_warsat_wave2_1", false, "")
    if sq == sq_warsat_wave2_anchor_1:
        return cw_9.gone(sq_warsat_wave2_anchor_1, "sq_warsat_wave2_anchor_1", false, "")
    if sq == sq_warsat_wave2_2:
        return cw_10.gone(sq_warsat_wave2_2, "sq_warsat_wave2_2", false, "")
    if sq == sq_warsat_wave2_anchor_2:
        return cw_11.gone(sq_warsat_wave2_anchor_2, "sq_warsat_wave2_anchor_2", false, "")
    if sq == sq_warsat_cutter:
        return cw_12.skip("sq_warsat_cutter")
    if sq == sq_warsat_cutter_1:
        return cw_13.skip("sq_warsat_cutter_1")
    if sq == sq_warsat_wave3:
        return cw_14.gone(sq_warsat_wave3, "sq_warsat_wave3", false, "")
    if sq == sq_warsat_wave3_anchor:
        return cw_15.gone(sq_warsat_wave3_anchor, "sq_warsat_wave3_anchor", false, "")
    if sq == sq_warsat_wave3_1:
        return cw_16.gone(sq_warsat_wave3_1, "sq_warsat_wave3_1", false, "")
    if sq == sq_warsat_wave3_anchor_1:
        return cw_17.gone(sq_warsat_wave3_anchor_1, "sq_warsat_wave3_anchor_1", false, "")
    if sq == sq_warsat_wave3_anchor_1_named:
        return cw_18.gone(sq_warsat_wave3_anchor_1_named, "sq_warsat_wave3_anchor_1_named", false, "")
    if sq == sq_warsat_wave3_2:
        return cw_19.gone(sq_warsat_wave3_2, "sq_warsat_wave3_2", false, "")
    if sq == sq_warsat_wave3_anchor_2:
        return cw_20.gone(sq_warsat_wave3_anchor_2, "sq_warsat_wave3_anchor_2", false, "")
    if sq == sq_fallen_warsat_wave1:
        return cw_21.gone(sq_fallen_warsat_wave1, "sq_fallen_warsat_wave1", false, "")
    if sq == sq_fallen_warsat_wave1_anchor:
        return cw_22.gone(sq_fallen_warsat_wave1_anchor, "sq_fallen_warsat_wave1_anchor", false, "")
    if sq == sq_fallen_warsat_wave1_1:
        return cw_23.gone(sq_fallen_warsat_wave1_1, "sq_fallen_warsat_wave1_1", false, "")
    if sq == sq_fallen_warsat_wave1_anchor_1:
        return cw_24.gone(sq_fallen_warsat_wave1_anchor_1, "sq_fallen_warsat_wave1_anchor_1", false, "")
    if sq == sq_fallen_warsat_wave1_2:
        return cw_25.gone(sq_fallen_warsat_wave1_2, "sq_fallen_warsat_wave1_2", false, "")
    if sq == sq_fallen_warsat_wave1_anchor_2:
        return cw_26.gone(sq_fallen_warsat_wave1_anchor_2, "sq_fallen_warsat_wave1_anchor_2", false, "")
    if sq == sq_fallen_warsat_wave2:
        return cw_27.gone(sq_fallen_warsat_wave2, "sq_fallen_warsat_wave2", false, "")
    if sq == sq_fallen_warsat_wave2_anchor:
        return cw_28.gone(sq_fallen_warsat_wave2_anchor, "sq_fallen_warsat_wave2_anchor", false, "")
    if sq == sq_fallen_warsat_wave2_1:
        return cw_29.gone(sq_fallen_warsat_wave2_1, "sq_fallen_warsat_wave2_1", false, "")
    if sq == sq_fallen_warsat_wave2_anchor_1:
        return cw_30.gone(sq_fallen_warsat_wave2_anchor_1, "sq_fallen_warsat_wave2_anchor_1", false, "")
    if sq == sq_fallen_warsat_wave2_2:
        return cw_31.gone(sq_fallen_warsat_wave2_2, "sq_fallen_warsat_wave2_2", false, "")
    if sq == sq_fallen_warsat_wave2_anchor_2:
        return cw_32.gone(sq_fallen_warsat_wave2_anchor_2, "sq_fallen_warsat_wave2_anchor_2", false, "")
    if sq == sq_warsat_skiff:
        return cw_33.skip("sq_warsat_skiff")
    if sq == sq_fallen_warsat_wave3:
        return cw_34.gone(sq_fallen_warsat_wave3, "sq_fallen_warsat_wave3", false, "")
    if sq == sq_fallen_warsat_wave3_anchor:
        return cw_35.gone(sq_fallen_warsat_wave3_anchor, "sq_fallen_warsat_wave3_anchor", false, "")
    if sq == sq_fallen_warsat_wave3_1:
        return cw_36.gone(sq_fallen_warsat_wave3_1, "sq_fallen_warsat_wave3_1", false, "")
    if sq == sq_fallen_warsat_wave3_anchor_1:
        return cw_37.gone(sq_fallen_warsat_wave3_anchor_1, "sq_fallen_warsat_wave3_anchor_1", false, "")
    if sq == sq_fallen_warsat_wave3_2:
        return cw_38.gone(sq_fallen_warsat_wave3_2, "sq_fallen_warsat_wave3_2", false, "")
    if sq == sq_fallen_warsat_wave3_anchor_2:
        return cw_39.gone(sq_fallen_warsat_wave3_anchor_2, "sq_fallen_warsat_wave3_anchor_2", false, "")
    if sq == sq_taken_warsat_wave1:
        return cw_40.gone(sq_taken_warsat_wave1, "sq_taken_warsat_wave1", false, "")
    if sq == sq_taken_warsat_wave1_anchor:
        return cw_41.gone(sq_taken_warsat_wave1_anchor, "sq_taken_warsat_wave1_anchor", false, "")
    if sq == sq_taken_warsat_wave1_1:
        return cw_42.gone(sq_taken_warsat_wave1_1, "sq_taken_warsat_wave1_1", false, "")
    if sq == sq_taken_warsat_wave1_anchor_1:
        return cw_43.gone(sq_taken_warsat_wave1_anchor_1, "sq_taken_warsat_wave1_anchor_1", false, "")
    if sq == sq_taken_warsat_wave1_2:
        return cw_44.gone(sq_taken_warsat_wave1_2, "sq_taken_warsat_wave1_2", false, "")
    if sq == sq_taken_warsat_wave1_anchor_2:
        return cw_45.gone(sq_taken_warsat_wave1_anchor_2, "sq_taken_warsat_wave1_anchor_2", false, "")
    if sq == sq_taken_warsat_wave2:
        return cw_46.gone(sq_taken_warsat_wave2, "sq_taken_warsat_wave2", false, "")
    if sq == sq_taken_warsat_wave2a:
        return cw_47.gone(sq_taken_warsat_wave2a, "sq_taken_warsat_wave2a", false, "")
    if sq == sq_taken_warsat_wave2_anchor:
        return cw_48.gone(sq_taken_warsat_wave2_anchor, "sq_taken_warsat_wave2_anchor", false, "")
    if sq == sq_taken_warsat_wave2_1:
        return cw_49.gone(sq_taken_warsat_wave2_1, "sq_taken_warsat_wave2_1", false, "")
    if sq == sq_taken_warsat_wave2_1a:
        return cw_50.gone(sq_taken_warsat_wave2_1a, "sq_taken_warsat_wave2_1a", false, "")
    if sq == sq_taken_warsat_wave2_anchor_1:
        return cw_51.gone(sq_taken_warsat_wave2_anchor_1, "sq_taken_warsat_wave2_anchor_1", false, "")
    if sq == sq_taken_warsat_wave2_anchor_1_named:
        return cw_52.gone(sq_taken_warsat_wave2_anchor_1_named, "sq_taken_warsat_wave2_anchor_1_named", false, "")
    if sq == sq_taken_warsat_wave2_2:
        return cw_53.gone(sq_taken_warsat_wave2_2, "sq_taken_warsat_wave2_2", false, "")
    if sq == sq_taken_warsat_wave2_2a:
        return cw_54.gone(sq_taken_warsat_wave2_2a, "sq_taken_warsat_wave2_2a", false, "")
    if sq == sq_taken_warsat_wave2_anchor_2:
        return cw_55.gone(sq_taken_warsat_wave2_anchor_2, "sq_taken_warsat_wave2_anchor_2", false, "")
    if sq == sq_taken_warsat_wave3:
        return cw_56.gone(sq_taken_warsat_wave3, "sq_taken_warsat_wave3", false, "")
    if sq == sq_taken_warsat_wave3a:
        return cw_57.gone(sq_taken_warsat_wave3a, "sq_taken_warsat_wave3a", false, "")
    if sq == sq_taken_warsat_wave3_anchor:
        return cw_58.gone(sq_taken_warsat_wave3_anchor, "sq_taken_warsat_wave3_anchor", false, "")
    if sq == sq_taken_warsat_wave3_1:
        return cw_59.gone(sq_taken_warsat_wave3_1, "sq_taken_warsat_wave3_1", false, "")
    if sq == sq_taken_warsat_wave3_1a:
        return cw_60.gone(sq_taken_warsat_wave3_1a, "sq_taken_warsat_wave3_1a", false, "")
    if sq == sq_taken_warsat_wave3_anchor_1:
        return cw_61.gone(sq_taken_warsat_wave3_anchor_1, "sq_taken_warsat_wave3_anchor_1", false, "")
    if sq == sq_taken_warsat_wave3_2:
        return cw_62.gone(sq_taken_warsat_wave3_2, "sq_taken_warsat_wave3_2", false, "")
    if sq == sq_taken_warsat_wave3_2a:
        return cw_63.gone(sq_taken_warsat_wave3_2a, "sq_taken_warsat_wave3_2a", false, "")
    if sq == sq_taken_warsat_wave3_anchor_2:
        return cw_64.gone(sq_taken_warsat_wave3_anchor_2, "sq_taken_warsat_wave3_anchor_2", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_warsat_wave1, "sq_warsat_wave1", false, "") or held
        held = cw_1.observe(sq_warsat_wave1_anchor, "sq_warsat_wave1_anchor", false, "") or held
        held = cw_2.observe(sq_warsat_wave1_1, "sq_warsat_wave1_1", false, "") or held
        held = cw_3.observe(sq_warsat_wave1_anchor_1, "sq_warsat_wave1_anchor_1", false, "") or held
        held = cw_4.observe(sq_warsat_wave1_2, "sq_warsat_wave1_2", false, "") or held
        held = cw_5.observe(sq_warsat_wave1_anchor_2, "sq_warsat_wave1_anchor_2", false, "") or held
        held = cw_6.observe(sq_warsat_wave2, "sq_warsat_wave2", false, "") or held
        held = cw_7.observe(sq_warsat_wave2_anchor, "sq_warsat_wave2_anchor", false, "") or held
        held = cw_8.observe(sq_warsat_wave2_1, "sq_warsat_wave2_1", false, "") or held
        held = cw_9.observe(sq_warsat_wave2_anchor_1, "sq_warsat_wave2_anchor_1", false, "") or held
        held = cw_10.observe(sq_warsat_wave2_2, "sq_warsat_wave2_2", false, "") or held
        held = cw_11.observe(sq_warsat_wave2_anchor_2, "sq_warsat_wave2_anchor_2", false, "") or held
        held = cw_14.observe(sq_warsat_wave3, "sq_warsat_wave3", false, "") or held
        held = cw_15.observe(sq_warsat_wave3_anchor, "sq_warsat_wave3_anchor", false, "") or held
        held = cw_16.observe(sq_warsat_wave3_1, "sq_warsat_wave3_1", false, "") or held
        held = cw_17.observe(sq_warsat_wave3_anchor_1, "sq_warsat_wave3_anchor_1", false, "") or held
        held = cw_18.observe(sq_warsat_wave3_anchor_1_named, "sq_warsat_wave3_anchor_1_named", false, "") or held
        held = cw_19.observe(sq_warsat_wave3_2, "sq_warsat_wave3_2", false, "") or held
        held = cw_20.observe(sq_warsat_wave3_anchor_2, "sq_warsat_wave3_anchor_2", false, "") or held
        held = cw_21.observe(sq_fallen_warsat_wave1, "sq_fallen_warsat_wave1", false, "") or held
        held = cw_22.observe(sq_fallen_warsat_wave1_anchor, "sq_fallen_warsat_wave1_anchor", false, "") or held
        held = cw_23.observe(sq_fallen_warsat_wave1_1, "sq_fallen_warsat_wave1_1", false, "") or held
        held = cw_24.observe(sq_fallen_warsat_wave1_anchor_1, "sq_fallen_warsat_wave1_anchor_1", false, "") or held
        held = cw_25.observe(sq_fallen_warsat_wave1_2, "sq_fallen_warsat_wave1_2", false, "") or held
        held = cw_26.observe(sq_fallen_warsat_wave1_anchor_2, "sq_fallen_warsat_wave1_anchor_2", false, "") or held
        held = cw_27.observe(sq_fallen_warsat_wave2, "sq_fallen_warsat_wave2", false, "") or held
        held = cw_28.observe(sq_fallen_warsat_wave2_anchor, "sq_fallen_warsat_wave2_anchor", false, "") or held
        held = cw_29.observe(sq_fallen_warsat_wave2_1, "sq_fallen_warsat_wave2_1", false, "") or held
        held = cw_30.observe(sq_fallen_warsat_wave2_anchor_1, "sq_fallen_warsat_wave2_anchor_1", false, "") or held
        held = cw_31.observe(sq_fallen_warsat_wave2_2, "sq_fallen_warsat_wave2_2", false, "") or held
        held = cw_32.observe(sq_fallen_warsat_wave2_anchor_2, "sq_fallen_warsat_wave2_anchor_2", false, "") or held
        held = cw_34.observe(sq_fallen_warsat_wave3, "sq_fallen_warsat_wave3", false, "") or held
        held = cw_35.observe(sq_fallen_warsat_wave3_anchor, "sq_fallen_warsat_wave3_anchor", false, "") or held
        held = cw_36.observe(sq_fallen_warsat_wave3_1, "sq_fallen_warsat_wave3_1", false, "") or held
        held = cw_37.observe(sq_fallen_warsat_wave3_anchor_1, "sq_fallen_warsat_wave3_anchor_1", false, "") or held
        held = cw_38.observe(sq_fallen_warsat_wave3_2, "sq_fallen_warsat_wave3_2", false, "") or held
        held = cw_39.observe(sq_fallen_warsat_wave3_anchor_2, "sq_fallen_warsat_wave3_anchor_2", false, "") or held
        held = cw_40.observe(sq_taken_warsat_wave1, "sq_taken_warsat_wave1", false, "") or held
        held = cw_41.observe(sq_taken_warsat_wave1_anchor, "sq_taken_warsat_wave1_anchor", false, "") or held
        held = cw_42.observe(sq_taken_warsat_wave1_1, "sq_taken_warsat_wave1_1", false, "") or held
        held = cw_43.observe(sq_taken_warsat_wave1_anchor_1, "sq_taken_warsat_wave1_anchor_1", false, "") or held
        held = cw_44.observe(sq_taken_warsat_wave1_2, "sq_taken_warsat_wave1_2", false, "") or held
        held = cw_45.observe(sq_taken_warsat_wave1_anchor_2, "sq_taken_warsat_wave1_anchor_2", false, "") or held
        held = cw_46.observe(sq_taken_warsat_wave2, "sq_taken_warsat_wave2", false, "") or held
        held = cw_47.observe(sq_taken_warsat_wave2a, "sq_taken_warsat_wave2a", false, "") or held
        held = cw_48.observe(sq_taken_warsat_wave2_anchor, "sq_taken_warsat_wave2_anchor", false, "") or held
        held = cw_49.observe(sq_taken_warsat_wave2_1, "sq_taken_warsat_wave2_1", false, "") or held
        held = cw_50.observe(sq_taken_warsat_wave2_1a, "sq_taken_warsat_wave2_1a", false, "") or held
        held = cw_51.observe(sq_taken_warsat_wave2_anchor_1, "sq_taken_warsat_wave2_anchor_1", false, "") or held
        held = cw_52.observe(sq_taken_warsat_wave2_anchor_1_named, "sq_taken_warsat_wave2_anchor_1_named", false, "") or held
        held = cw_53.observe(sq_taken_warsat_wave2_2, "sq_taken_warsat_wave2_2", false, "") or held
        held = cw_54.observe(sq_taken_warsat_wave2_2a, "sq_taken_warsat_wave2_2a", false, "") or held
        held = cw_55.observe(sq_taken_warsat_wave2_anchor_2, "sq_taken_warsat_wave2_anchor_2", false, "") or held
        held = cw_56.observe(sq_taken_warsat_wave3, "sq_taken_warsat_wave3", false, "") or held
        held = cw_57.observe(sq_taken_warsat_wave3a, "sq_taken_warsat_wave3a", false, "") or held
        held = cw_58.observe(sq_taken_warsat_wave3_anchor, "sq_taken_warsat_wave3_anchor", false, "") or held
        held = cw_59.observe(sq_taken_warsat_wave3_1, "sq_taken_warsat_wave3_1", false, "") or held
        held = cw_60.observe(sq_taken_warsat_wave3_1a, "sq_taken_warsat_wave3_1a", false, "") or held
        held = cw_61.observe(sq_taken_warsat_wave3_anchor_1, "sq_taken_warsat_wave3_anchor_1", false, "") or held
        held = cw_62.observe(sq_taken_warsat_wave3_2, "sq_taken_warsat_wave3_2", false, "") or held
        held = cw_63.observe(sq_taken_warsat_wave3_2a, "sq_taken_warsat_wave3_2a", false, "") or held
        held = cw_64.observe(sq_taken_warsat_wave3_anchor_2, "sq_taken_warsat_wave3_anchor_2", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_reliquary: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending() or cw_34.pending() or cw_35.pending() or cw_36.pending() or cw_37.pending() or cw_38.pending() or cw_39.pending() or cw_40.pending() or cw_41.pending() or cw_42.pending() or cw_43.pending() or cw_44.pending() or cw_45.pending() or cw_46.pending() or cw_47.pending() or cw_48.pending() or cw_49.pending() or cw_50.pending() or cw_51.pending() or cw_52.pending() or cw_53.pending() or cw_54.pending() or cw_55.pending() or cw_56.pending() or cw_57.pending() or cw_58.pending() or cw_59.pending() or cw_60.pending() or cw_61.pending() or cw_62.pending() or cw_63.pending() or cw_64.pending():
            if idle_after([sq_warsat_wave1, sq_warsat_wave1_anchor, sq_warsat_wave1_1, sq_warsat_wave1_anchor_1, sq_warsat_wave1_2, sq_warsat_wave1_anchor_2, sq_warsat_wave2, sq_warsat_wave2_anchor, sq_warsat_wave2_1, sq_warsat_wave2_anchor_1, sq_warsat_wave2_2, sq_warsat_wave2_anchor_2, sq_warsat_wave3, sq_warsat_wave3_anchor, sq_warsat_wave3_1, sq_warsat_wave3_anchor_1, sq_warsat_wave3_anchor_1_named, sq_warsat_wave3_2, sq_warsat_wave3_anchor_2, sq_fallen_warsat_wave1, sq_fallen_warsat_wave1_anchor, sq_fallen_warsat_wave1_1, sq_fallen_warsat_wave1_anchor_1, sq_fallen_warsat_wave1_2, sq_fallen_warsat_wave1_anchor_2, sq_fallen_warsat_wave2, sq_fallen_warsat_wave2_anchor, sq_fallen_warsat_wave2_1, sq_fallen_warsat_wave2_anchor_1, sq_fallen_warsat_wave2_2, sq_fallen_warsat_wave2_anchor_2, sq_fallen_warsat_wave3, sq_fallen_warsat_wave3_anchor, sq_fallen_warsat_wave3_1, sq_fallen_warsat_wave3_anchor_1, sq_fallen_warsat_wave3_2, sq_fallen_warsat_wave3_anchor_2, sq_taken_warsat_wave1, sq_taken_warsat_wave1_anchor, sq_taken_warsat_wave1_1, sq_taken_warsat_wave1_anchor_1, sq_taken_warsat_wave1_2, sq_taken_warsat_wave1_anchor_2, sq_taken_warsat_wave2, sq_taken_warsat_wave2a, sq_taken_warsat_wave2_anchor, sq_taken_warsat_wave2_1, sq_taken_warsat_wave2_1a, sq_taken_warsat_wave2_anchor_1, sq_taken_warsat_wave2_anchor_1_named, sq_taken_warsat_wave2_2, sq_taken_warsat_wave2_2a, sq_taken_warsat_wave2_anchor_2, sq_taken_warsat_wave3, sq_taken_warsat_wave3a, sq_taken_warsat_wave3_anchor, sq_taken_warsat_wave3_1, sq_taken_warsat_wave3_1a, sq_taken_warsat_wave3_anchor_1, sq_taken_warsat_wave3_2, sq_taken_warsat_wave3_2a, sq_taken_warsat_wave3_anchor_2], []) > 0:
                cw_0.give_up("sq_warsat_wave1", sq_warsat_wave1, true)
                cw_1.give_up("sq_warsat_wave1_anchor", sq_warsat_wave1_anchor, true)
                cw_2.give_up("sq_warsat_wave1_1", sq_warsat_wave1_1, true)
                cw_3.give_up("sq_warsat_wave1_anchor_1", sq_warsat_wave1_anchor_1, true)
                cw_4.give_up("sq_warsat_wave1_2", sq_warsat_wave1_2, true)
                cw_5.give_up("sq_warsat_wave1_anchor_2", sq_warsat_wave1_anchor_2, true)
                cw_6.give_up("sq_warsat_wave2", sq_warsat_wave2, true)
                cw_7.give_up("sq_warsat_wave2_anchor", sq_warsat_wave2_anchor, true)
                cw_8.give_up("sq_warsat_wave2_1", sq_warsat_wave2_1, true)
                cw_9.give_up("sq_warsat_wave2_anchor_1", sq_warsat_wave2_anchor_1, true)
                cw_10.give_up("sq_warsat_wave2_2", sq_warsat_wave2_2, false)
                cw_11.give_up("sq_warsat_wave2_anchor_2", sq_warsat_wave2_anchor_2, true)
                cw_14.give_up("sq_warsat_wave3", sq_warsat_wave3, false)
                cw_15.give_up("sq_warsat_wave3_anchor", sq_warsat_wave3_anchor, true)
                cw_16.give_up("sq_warsat_wave3_1", sq_warsat_wave3_1, false)
                cw_17.give_up("sq_warsat_wave3_anchor_1", sq_warsat_wave3_anchor_1, true)
                cw_18.give_up("sq_warsat_wave3_anchor_1_named", sq_warsat_wave3_anchor_1_named, true)
                cw_19.give_up("sq_warsat_wave3_2", sq_warsat_wave3_2, false)
                cw_20.give_up("sq_warsat_wave3_anchor_2", sq_warsat_wave3_anchor_2, true)
                cw_21.give_up("sq_fallen_warsat_wave1", sq_fallen_warsat_wave1, true)
                cw_22.give_up("sq_fallen_warsat_wave1_anchor", sq_fallen_warsat_wave1_anchor, true)
                cw_23.give_up("sq_fallen_warsat_wave1_1", sq_fallen_warsat_wave1_1, false)
                cw_24.give_up("sq_fallen_warsat_wave1_anchor_1", sq_fallen_warsat_wave1_anchor_1, true)
                cw_25.give_up("sq_fallen_warsat_wave1_2", sq_fallen_warsat_wave1_2, false)
                cw_26.give_up("sq_fallen_warsat_wave1_anchor_2", sq_fallen_warsat_wave1_anchor_2, true)
                cw_27.give_up("sq_fallen_warsat_wave2", sq_fallen_warsat_wave2, true)
                cw_28.give_up("sq_fallen_warsat_wave2_anchor", sq_fallen_warsat_wave2_anchor, true)
                cw_29.give_up("sq_fallen_warsat_wave2_1", sq_fallen_warsat_wave2_1, true)
                cw_30.give_up("sq_fallen_warsat_wave2_anchor_1", sq_fallen_warsat_wave2_anchor_1, false)
                cw_31.give_up("sq_fallen_warsat_wave2_2", sq_fallen_warsat_wave2_2, false)
                cw_32.give_up("sq_fallen_warsat_wave2_anchor_2", sq_fallen_warsat_wave2_anchor_2, false)
                cw_34.give_up("sq_fallen_warsat_wave3", sq_fallen_warsat_wave3, true)
                cw_35.give_up("sq_fallen_warsat_wave3_anchor", sq_fallen_warsat_wave3_anchor, true)
                cw_36.give_up("sq_fallen_warsat_wave3_1", sq_fallen_warsat_wave3_1, false)
                cw_37.give_up("sq_fallen_warsat_wave3_anchor_1", sq_fallen_warsat_wave3_anchor_1, true)
                cw_38.give_up("sq_fallen_warsat_wave3_2", sq_fallen_warsat_wave3_2, false)
                cw_39.give_up("sq_fallen_warsat_wave3_anchor_2", sq_fallen_warsat_wave3_anchor_2, true)
                cw_40.give_up("sq_taken_warsat_wave1", sq_taken_warsat_wave1, true)
                cw_41.give_up("sq_taken_warsat_wave1_anchor", sq_taken_warsat_wave1_anchor, true)
                cw_42.give_up("sq_taken_warsat_wave1_1", sq_taken_warsat_wave1_1, false)
                cw_43.give_up("sq_taken_warsat_wave1_anchor_1", sq_taken_warsat_wave1_anchor_1, true)
                cw_44.give_up("sq_taken_warsat_wave1_2", sq_taken_warsat_wave1_2, true)
                cw_45.give_up("sq_taken_warsat_wave1_anchor_2", sq_taken_warsat_wave1_anchor_2, true)
                cw_46.give_up("sq_taken_warsat_wave2", sq_taken_warsat_wave2, true)
                cw_47.give_up("sq_taken_warsat_wave2a", sq_taken_warsat_wave2a, true)
                cw_48.give_up("sq_taken_warsat_wave2_anchor", sq_taken_warsat_wave2_anchor, true)
                cw_49.give_up("sq_taken_warsat_wave2_1", sq_taken_warsat_wave2_1, true)
                cw_50.give_up("sq_taken_warsat_wave2_1a", sq_taken_warsat_wave2_1a, true)
                cw_51.give_up("sq_taken_warsat_wave2_anchor_1", sq_taken_warsat_wave2_anchor_1, true)
                cw_52.give_up("sq_taken_warsat_wave2_anchor_1_named", sq_taken_warsat_wave2_anchor_1_named, true)
                cw_53.give_up("sq_taken_warsat_wave2_2", sq_taken_warsat_wave2_2, true)
                cw_54.give_up("sq_taken_warsat_wave2_2a", sq_taken_warsat_wave2_2a, true)
                cw_55.give_up("sq_taken_warsat_wave2_anchor_2", sq_taken_warsat_wave2_anchor_2, true)
                cw_56.give_up("sq_taken_warsat_wave3", sq_taken_warsat_wave3, true)
                cw_57.give_up("sq_taken_warsat_wave3a", sq_taken_warsat_wave3a, true)
                cw_58.give_up("sq_taken_warsat_wave3_anchor", sq_taken_warsat_wave3_anchor, true)
                cw_59.give_up("sq_taken_warsat_wave3_1", sq_taken_warsat_wave3_1, true)
                cw_60.give_up("sq_taken_warsat_wave3_1a", sq_taken_warsat_wave3_1a, true)
                cw_61.give_up("sq_taken_warsat_wave3_anchor_1", sq_taken_warsat_wave3_anchor_1, true)
                cw_62.give_up("sq_taken_warsat_wave3_2", sq_taken_warsat_wave3_2, true)
                cw_63.give_up("sq_taken_warsat_wave3_2a", sq_taken_warsat_wave3_2a, true)
                cw_64.give_up("sq_taken_warsat_wave3_anchor_2", sq_taken_warsat_wave3_anchor_2, true)
            elif (cw_0.met(sq_warsat_wave1) or cw_1.met(sq_warsat_wave1_anchor) or cw_2.met(sq_warsat_wave1_1) or cw_3.met(sq_warsat_wave1_anchor_1) or cw_4.met(sq_warsat_wave1_2) or cw_5.met(sq_warsat_wave1_anchor_2) or cw_6.met(sq_warsat_wave2) or cw_7.met(sq_warsat_wave2_anchor) or cw_8.met(sq_warsat_wave2_1) or cw_9.met(sq_warsat_wave2_anchor_1) or cw_10.met(sq_warsat_wave2_2) or cw_11.met(sq_warsat_wave2_anchor_2) or cw_14.met(sq_warsat_wave3) or cw_15.met(sq_warsat_wave3_anchor) or cw_16.met(sq_warsat_wave3_1) or cw_17.met(sq_warsat_wave3_anchor_1) or cw_18.met(sq_warsat_wave3_anchor_1_named) or cw_19.met(sq_warsat_wave3_2) or cw_20.met(sq_warsat_wave3_anchor_2) or cw_21.met(sq_fallen_warsat_wave1) or cw_22.met(sq_fallen_warsat_wave1_anchor) or cw_23.met(sq_fallen_warsat_wave1_1) or cw_24.met(sq_fallen_warsat_wave1_anchor_1) or cw_25.met(sq_fallen_warsat_wave1_2) or cw_26.met(sq_fallen_warsat_wave1_anchor_2) or cw_27.met(sq_fallen_warsat_wave2) or cw_28.met(sq_fallen_warsat_wave2_anchor) or cw_29.met(sq_fallen_warsat_wave2_1) or cw_30.met(sq_fallen_warsat_wave2_anchor_1) or cw_31.met(sq_fallen_warsat_wave2_2) or cw_32.met(sq_fallen_warsat_wave2_anchor_2) or cw_34.met(sq_fallen_warsat_wave3) or cw_35.met(sq_fallen_warsat_wave3_anchor) or cw_36.met(sq_fallen_warsat_wave3_1) or cw_37.met(sq_fallen_warsat_wave3_anchor_1) or cw_38.met(sq_fallen_warsat_wave3_2) or cw_39.met(sq_fallen_warsat_wave3_anchor_2) or cw_40.met(sq_taken_warsat_wave1) or cw_41.met(sq_taken_warsat_wave1_anchor) or cw_42.met(sq_taken_warsat_wave1_1) or cw_43.met(sq_taken_warsat_wave1_anchor_1) or cw_44.met(sq_taken_warsat_wave1_2) or cw_45.met(sq_taken_warsat_wave1_anchor_2) or cw_46.met(sq_taken_warsat_wave2) or cw_47.met(sq_taken_warsat_wave2a) or cw_48.met(sq_taken_warsat_wave2_anchor) or cw_49.met(sq_taken_warsat_wave2_1) or cw_50.met(sq_taken_warsat_wave2_1a) or cw_51.met(sq_taken_warsat_wave2_anchor_1) or cw_52.met(sq_taken_warsat_wave2_anchor_1_named) or cw_53.met(sq_taken_warsat_wave2_2) or cw_54.met(sq_taken_warsat_wave2_2a) or cw_55.met(sq_taken_warsat_wave2_anchor_2) or cw_56.met(sq_taken_warsat_wave3) or cw_57.met(sq_taken_warsat_wave3a) or cw_58.met(sq_taken_warsat_wave3_anchor) or cw_59.met(sq_taken_warsat_wave3_1) or cw_60.met(sq_taken_warsat_wave3_1a) or cw_61.met(sq_taken_warsat_wave3_anchor_1) or cw_62.met(sq_taken_warsat_wave3_2) or cw_63.met(sq_taken_warsat_wave3_2a) or cw_64.met(sq_taken_warsat_wave3_anchor_2)) and fight_quiet([sq_warsat_wave1, sq_warsat_wave1_anchor, sq_warsat_wave1_1, sq_warsat_wave1_anchor_1, sq_warsat_wave1_2, sq_warsat_wave1_anchor_2, sq_warsat_wave2, sq_warsat_wave2_anchor, sq_warsat_wave2_1, sq_warsat_wave2_anchor_1, sq_warsat_wave2_2, sq_warsat_wave2_anchor_2, sq_warsat_wave3, sq_warsat_wave3_anchor, sq_warsat_wave3_1, sq_warsat_wave3_anchor_1, sq_warsat_wave3_anchor_1_named, sq_warsat_wave3_2, sq_warsat_wave3_anchor_2, sq_fallen_warsat_wave1, sq_fallen_warsat_wave1_anchor, sq_fallen_warsat_wave1_1, sq_fallen_warsat_wave1_anchor_1, sq_fallen_warsat_wave1_2, sq_fallen_warsat_wave1_anchor_2, sq_fallen_warsat_wave2, sq_fallen_warsat_wave2_anchor, sq_fallen_warsat_wave2_1, sq_fallen_warsat_wave2_anchor_1, sq_fallen_warsat_wave2_2, sq_fallen_warsat_wave2_anchor_2, sq_fallen_warsat_wave3, sq_fallen_warsat_wave3_anchor, sq_fallen_warsat_wave3_1, sq_fallen_warsat_wave3_anchor_1, sq_fallen_warsat_wave3_2, sq_fallen_warsat_wave3_anchor_2, sq_taken_warsat_wave1, sq_taken_warsat_wave1_anchor, sq_taken_warsat_wave1_1, sq_taken_warsat_wave1_anchor_1, sq_taken_warsat_wave1_2, sq_taken_warsat_wave1_anchor_2, sq_taken_warsat_wave2, sq_taken_warsat_wave2a, sq_taken_warsat_wave2_anchor, sq_taken_warsat_wave2_1, sq_taken_warsat_wave2_1a, sq_taken_warsat_wave2_anchor_1, sq_taken_warsat_wave2_anchor_1_named, sq_taken_warsat_wave2_2, sq_taken_warsat_wave2_2a, sq_taken_warsat_wave2_anchor_2, sq_taken_warsat_wave3, sq_taken_warsat_wave3a, sq_taken_warsat_wave3_anchor, sq_taken_warsat_wave3_1, sq_taken_warsat_wave3_1a, sq_taken_warsat_wave3_anchor_1, sq_taken_warsat_wave3_2, sq_taken_warsat_wave3_2a, sq_taken_warsat_wave3_anchor_2]):
                cw_0.leave_out("sq_warsat_wave1", sq_warsat_wave1)
                cw_1.leave_out("sq_warsat_wave1_anchor", sq_warsat_wave1_anchor)
                cw_2.leave_out("sq_warsat_wave1_1", sq_warsat_wave1_1)
                cw_3.leave_out("sq_warsat_wave1_anchor_1", sq_warsat_wave1_anchor_1)
                cw_4.leave_out("sq_warsat_wave1_2", sq_warsat_wave1_2)
                cw_5.leave_out("sq_warsat_wave1_anchor_2", sq_warsat_wave1_anchor_2)
                cw_6.leave_out("sq_warsat_wave2", sq_warsat_wave2)
                cw_7.leave_out("sq_warsat_wave2_anchor", sq_warsat_wave2_anchor)
                cw_8.leave_out("sq_warsat_wave2_1", sq_warsat_wave2_1)
                cw_9.leave_out("sq_warsat_wave2_anchor_1", sq_warsat_wave2_anchor_1)
                cw_10.leave_out("sq_warsat_wave2_2", sq_warsat_wave2_2)
                cw_11.leave_out("sq_warsat_wave2_anchor_2", sq_warsat_wave2_anchor_2)
                cw_14.leave_out("sq_warsat_wave3", sq_warsat_wave3)
                cw_15.leave_out("sq_warsat_wave3_anchor", sq_warsat_wave3_anchor)
                cw_16.leave_out("sq_warsat_wave3_1", sq_warsat_wave3_1)
                cw_17.leave_out("sq_warsat_wave3_anchor_1", sq_warsat_wave3_anchor_1)
                cw_18.leave_out("sq_warsat_wave3_anchor_1_named", sq_warsat_wave3_anchor_1_named)
                cw_19.leave_out("sq_warsat_wave3_2", sq_warsat_wave3_2)
                cw_20.leave_out("sq_warsat_wave3_anchor_2", sq_warsat_wave3_anchor_2)
                cw_21.leave_out("sq_fallen_warsat_wave1", sq_fallen_warsat_wave1)
                cw_22.leave_out("sq_fallen_warsat_wave1_anchor", sq_fallen_warsat_wave1_anchor)
                cw_23.leave_out("sq_fallen_warsat_wave1_1", sq_fallen_warsat_wave1_1)
                cw_24.leave_out("sq_fallen_warsat_wave1_anchor_1", sq_fallen_warsat_wave1_anchor_1)
                cw_25.leave_out("sq_fallen_warsat_wave1_2", sq_fallen_warsat_wave1_2)
                cw_26.leave_out("sq_fallen_warsat_wave1_anchor_2", sq_fallen_warsat_wave1_anchor_2)
                cw_27.leave_out("sq_fallen_warsat_wave2", sq_fallen_warsat_wave2)
                cw_28.leave_out("sq_fallen_warsat_wave2_anchor", sq_fallen_warsat_wave2_anchor)
                cw_29.leave_out("sq_fallen_warsat_wave2_1", sq_fallen_warsat_wave2_1)
                cw_30.leave_out("sq_fallen_warsat_wave2_anchor_1", sq_fallen_warsat_wave2_anchor_1)
                cw_31.leave_out("sq_fallen_warsat_wave2_2", sq_fallen_warsat_wave2_2)
                cw_32.leave_out("sq_fallen_warsat_wave2_anchor_2", sq_fallen_warsat_wave2_anchor_2)
                cw_34.leave_out("sq_fallen_warsat_wave3", sq_fallen_warsat_wave3)
                cw_35.leave_out("sq_fallen_warsat_wave3_anchor", sq_fallen_warsat_wave3_anchor)
                cw_36.leave_out("sq_fallen_warsat_wave3_1", sq_fallen_warsat_wave3_1)
                cw_37.leave_out("sq_fallen_warsat_wave3_anchor_1", sq_fallen_warsat_wave3_anchor_1)
                cw_38.leave_out("sq_fallen_warsat_wave3_2", sq_fallen_warsat_wave3_2)
                cw_39.leave_out("sq_fallen_warsat_wave3_anchor_2", sq_fallen_warsat_wave3_anchor_2)
                cw_40.leave_out("sq_taken_warsat_wave1", sq_taken_warsat_wave1)
                cw_41.leave_out("sq_taken_warsat_wave1_anchor", sq_taken_warsat_wave1_anchor)
                cw_42.leave_out("sq_taken_warsat_wave1_1", sq_taken_warsat_wave1_1)
                cw_43.leave_out("sq_taken_warsat_wave1_anchor_1", sq_taken_warsat_wave1_anchor_1)
                cw_44.leave_out("sq_taken_warsat_wave1_2", sq_taken_warsat_wave1_2)
                cw_45.leave_out("sq_taken_warsat_wave1_anchor_2", sq_taken_warsat_wave1_anchor_2)
                cw_46.leave_out("sq_taken_warsat_wave2", sq_taken_warsat_wave2)
                cw_47.leave_out("sq_taken_warsat_wave2a", sq_taken_warsat_wave2a)
                cw_48.leave_out("sq_taken_warsat_wave2_anchor", sq_taken_warsat_wave2_anchor)
                cw_49.leave_out("sq_taken_warsat_wave2_1", sq_taken_warsat_wave2_1)
                cw_50.leave_out("sq_taken_warsat_wave2_1a", sq_taken_warsat_wave2_1a)
                cw_51.leave_out("sq_taken_warsat_wave2_anchor_1", sq_taken_warsat_wave2_anchor_1)
                cw_52.leave_out("sq_taken_warsat_wave2_anchor_1_named", sq_taken_warsat_wave2_anchor_1_named)
                cw_53.leave_out("sq_taken_warsat_wave2_2", sq_taken_warsat_wave2_2)
                cw_54.leave_out("sq_taken_warsat_wave2_2a", sq_taken_warsat_wave2_2a)
                cw_55.leave_out("sq_taken_warsat_wave2_anchor_2", sq_taken_warsat_wave2_anchor_2)
                cw_56.leave_out("sq_taken_warsat_wave3", sq_taken_warsat_wave3)
                cw_57.leave_out("sq_taken_warsat_wave3a", sq_taken_warsat_wave3a)
                cw_58.leave_out("sq_taken_warsat_wave3_anchor", sq_taken_warsat_wave3_anchor)
                cw_59.leave_out("sq_taken_warsat_wave3_1", sq_taken_warsat_wave3_1)
                cw_60.leave_out("sq_taken_warsat_wave3_1a", sq_taken_warsat_wave3_1a)
                cw_61.leave_out("sq_taken_warsat_wave3_anchor_1", sq_taken_warsat_wave3_anchor_1)
                cw_62.leave_out("sq_taken_warsat_wave3_2", sq_taken_warsat_wave3_2)
                cw_63.leave_out("sq_taken_warsat_wave3_2a", sq_taken_warsat_wave3_2a)
                cw_64.leave_out("sq_taken_warsat_wave3_anchor_2", sq_taken_warsat_wave3_anchor_2)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_warsat_wave1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave1_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave1_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave1_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave1_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave1_anchor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave2_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave2_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave2_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave2_anchor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave3_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave3_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave3_anchor_1_named:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_warsat_wave3_anchor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave1_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave1_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave1_anchor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave2_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave2_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave3_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave3_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_warsat_wave3_anchor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave1_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave1_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave1_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave1_anchor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_1a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_anchor_1_named:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_2a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave2_anchor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3_1a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3_anchor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3_2a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_warsat_wave3_anchor_2:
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
    if sq == sq_warsat_wave1:
        return cw_0.still_for()
    if sq == sq_warsat_wave1_anchor:
        return cw_1.still_for()
    if sq == sq_warsat_wave1_1:
        return cw_2.still_for()
    if sq == sq_warsat_wave1_anchor_1:
        return cw_3.still_for()
    if sq == sq_warsat_wave1_2:
        return cw_4.still_for()
    if sq == sq_warsat_wave1_anchor_2:
        return cw_5.still_for()
    if sq == sq_warsat_wave2:
        return cw_6.still_for()
    if sq == sq_warsat_wave2_anchor:
        return cw_7.still_for()
    if sq == sq_warsat_wave2_1:
        return cw_8.still_for()
    if sq == sq_warsat_wave2_anchor_1:
        return cw_9.still_for()
    if sq == sq_warsat_wave2_2:
        return cw_10.still_for()
    if sq == sq_warsat_wave2_anchor_2:
        return cw_11.still_for()
    if sq == sq_warsat_wave3:
        return cw_14.still_for()
    if sq == sq_warsat_wave3_anchor:
        return cw_15.still_for()
    if sq == sq_warsat_wave3_1:
        return cw_16.still_for()
    if sq == sq_warsat_wave3_anchor_1:
        return cw_17.still_for()
    if sq == sq_warsat_wave3_anchor_1_named:
        return cw_18.still_for()
    if sq == sq_warsat_wave3_2:
        return cw_19.still_for()
    if sq == sq_warsat_wave3_anchor_2:
        return cw_20.still_for()
    if sq == sq_fallen_warsat_wave1:
        return cw_21.still_for()
    if sq == sq_fallen_warsat_wave1_anchor:
        return cw_22.still_for()
    if sq == sq_fallen_warsat_wave1_1:
        return cw_23.still_for()
    if sq == sq_fallen_warsat_wave1_anchor_1:
        return cw_24.still_for()
    if sq == sq_fallen_warsat_wave1_2:
        return cw_25.still_for()
    if sq == sq_fallen_warsat_wave1_anchor_2:
        return cw_26.still_for()
    if sq == sq_fallen_warsat_wave2:
        return cw_27.still_for()
    if sq == sq_fallen_warsat_wave2_anchor:
        return cw_28.still_for()
    if sq == sq_fallen_warsat_wave2_1:
        return cw_29.still_for()
    if sq == sq_fallen_warsat_wave2_anchor_1:
        return cw_30.still_for()
    if sq == sq_fallen_warsat_wave2_2:
        return cw_31.still_for()
    if sq == sq_fallen_warsat_wave2_anchor_2:
        return cw_32.still_for()
    if sq == sq_fallen_warsat_wave3:
        return cw_34.still_for()
    if sq == sq_fallen_warsat_wave3_anchor:
        return cw_35.still_for()
    if sq == sq_fallen_warsat_wave3_1:
        return cw_36.still_for()
    if sq == sq_fallen_warsat_wave3_anchor_1:
        return cw_37.still_for()
    if sq == sq_fallen_warsat_wave3_2:
        return cw_38.still_for()
    if sq == sq_fallen_warsat_wave3_anchor_2:
        return cw_39.still_for()
    if sq == sq_taken_warsat_wave1:
        return cw_40.still_for()
    if sq == sq_taken_warsat_wave1_anchor:
        return cw_41.still_for()
    if sq == sq_taken_warsat_wave1_1:
        return cw_42.still_for()
    if sq == sq_taken_warsat_wave1_anchor_1:
        return cw_43.still_for()
    if sq == sq_taken_warsat_wave1_2:
        return cw_44.still_for()
    if sq == sq_taken_warsat_wave1_anchor_2:
        return cw_45.still_for()
    if sq == sq_taken_warsat_wave2:
        return cw_46.still_for()
    if sq == sq_taken_warsat_wave2a:
        return cw_47.still_for()
    if sq == sq_taken_warsat_wave2_anchor:
        return cw_48.still_for()
    if sq == sq_taken_warsat_wave2_1:
        return cw_49.still_for()
    if sq == sq_taken_warsat_wave2_1a:
        return cw_50.still_for()
    if sq == sq_taken_warsat_wave2_anchor_1:
        return cw_51.still_for()
    if sq == sq_taken_warsat_wave2_anchor_1_named:
        return cw_52.still_for()
    if sq == sq_taken_warsat_wave2_2:
        return cw_53.still_for()
    if sq == sq_taken_warsat_wave2_2a:
        return cw_54.still_for()
    if sq == sq_taken_warsat_wave2_anchor_2:
        return cw_55.still_for()
    if sq == sq_taken_warsat_wave3:
        return cw_56.still_for()
    if sq == sq_taken_warsat_wave3a:
        return cw_57.still_for()
    if sq == sq_taken_warsat_wave3_anchor:
        return cw_58.still_for()
    if sq == sq_taken_warsat_wave3_1:
        return cw_59.still_for()
    if sq == sq_taken_warsat_wave3_1a:
        return cw_60.still_for()
    if sq == sq_taken_warsat_wave3_anchor_1:
        return cw_61.still_for()
    if sq == sq_taken_warsat_wave3_2:
        return cw_62.still_for()
    if sq == sq_taken_warsat_wave3_2a:
        return cw_63.still_for()
    if sq == sq_taken_warsat_wave3_anchor_2:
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

def begin_warsat():
    sc_warsat.wake()

script sc_warsat():
    pf_private_countdown_hive_shore.falls()
    sc_bar.wake()
    kind = enc_mind_a_reliquary.warsat_race()
    if kind == 0:
        fight([sq_warsat_wave1, sq_warsat_wave1_anchor, sq_warsat_wave1_1, sq_warsat_wave1_anchor_1, sq_warsat_wave1_2, sq_warsat_wave1_anchor_2])
        sc_fly_sq_warsat_cutter.wake()
        sc_fly_sq_warsat_cutter_1.wake()
        place_group([sq_warsat_wave2, sq_warsat_wave2_anchor, sq_warsat_wave2_1, sq_warsat_wave2_anchor_1, sq_warsat_wave2_2, sq_warsat_wave2_anchor_2])
        sleep_until(group_dead([sq_warsat_wave2, sq_warsat_wave2_anchor, sq_warsat_wave2_1, sq_warsat_wave2_anchor_1, sq_warsat_wave2_2, sq_warsat_wave2_anchor_2, sq_warsat_cutter, sq_warsat_cutter_1]))
        fight([sq_warsat_wave3, sq_warsat_wave3_anchor, sq_warsat_wave3_1, sq_warsat_wave3_anchor_1, sq_warsat_wave3_anchor_1_named, sq_warsat_wave3_2, sq_warsat_wave3_anchor_2])
    if kind == 1:
        fight([sq_fallen_warsat_wave1, sq_fallen_warsat_wave1_anchor, sq_fallen_warsat_wave1_1, sq_fallen_warsat_wave1_anchor_1, sq_fallen_warsat_wave1_2, sq_fallen_warsat_wave1_anchor_2])
        fight([sq_fallen_warsat_wave2, sq_fallen_warsat_wave2_anchor, sq_fallen_warsat_wave2_1, sq_fallen_warsat_wave2_anchor_1, sq_fallen_warsat_wave2_2, sq_fallen_warsat_wave2_anchor_2])
        sc_fly_sq_warsat_skiff.wake()
        place_group([sq_fallen_warsat_wave3, sq_fallen_warsat_wave3_anchor, sq_fallen_warsat_wave3_1, sq_fallen_warsat_wave3_anchor_1, sq_fallen_warsat_wave3_2, sq_fallen_warsat_wave3_anchor_2])
        sleep_until(group_dead([sq_warsat_skiff, sq_fallen_warsat_wave3, sq_fallen_warsat_wave3_anchor, sq_fallen_warsat_wave3_1, sq_fallen_warsat_wave3_anchor_1, sq_fallen_warsat_wave3_2, sq_fallen_warsat_wave3_anchor_2]))
    if kind == 2:
        fight([sq_taken_warsat_wave1, sq_taken_warsat_wave1_anchor, sq_taken_warsat_wave1_1, sq_taken_warsat_wave1_anchor_1, sq_taken_warsat_wave1_2, sq_taken_warsat_wave1_anchor_2])
        fight([sq_taken_warsat_wave2, sq_taken_warsat_wave2a, sq_taken_warsat_wave2_anchor, sq_taken_warsat_wave2_1, sq_taken_warsat_wave2_1a, sq_taken_warsat_wave2_anchor_1, sq_taken_warsat_wave2_anchor_1_named, sq_taken_warsat_wave2_2, sq_taken_warsat_wave2_2a, sq_taken_warsat_wave2_anchor_2])
        fight([sq_taken_warsat_wave3, sq_taken_warsat_wave3a, sq_taken_warsat_wave3_anchor, sq_taken_warsat_wave3_1, sq_taken_warsat_wave3_1a, sq_taken_warsat_wave3_anchor_1, sq_taken_warsat_wave3_2, sq_taken_warsat_wave3_2a, sq_taken_warsat_wave3_anchor_2])
    pf_private_countdown_hive_shore.spent()
    warsat_done = true

script sc_bar():
    pf_private_countdown_hive_shore.fills()

def warsat_per_cent():
    return pf_private_countdown_hive_shore.per_cent()

def warsat_cleared():
    return warsat_done

def shut_shore_door():
    device_hive_shore_door.set_device_position(1)

def watch_shore_door():
    pt_door_entry.reset()

def at_shore_door():
    return pt_door_entry.is_triggered()

def lower_shore_door():
    device_hive_shore_door.set_device_position(0.45)

def start_rumble():
    device_door_rumble.set_device_position(1)

def stop_rumble():
    device_door_rumble.set_device_position(0)

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_warsat_cutter():
    carry_mark(sq_warsat_cutter)
    sq_warsat_cutter__cutter.place()
    __cs.clear()
    __cs.snap_to(cps_hiveshore_enter, 0)
    __cs.ability("dropship", "enter_1")
    sq_warsat_cutter__cutter.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_warsat_cutter__cutter.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.move_to(cps_hiveshore_exit, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_warsat_cutter__cutter.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_warsat_cutter__cutter.get_command_script_state() != e_command_script_state.executing, 40)
    sq_warsat_cutter__cutter.remove()

script sc_fly_sq_warsat_cutter_1():
    carry_mark(sq_warsat_cutter_1)
    sq_warsat_cutter_1__cutter.place()
    __cs.clear()
    __cs.snap_to(cps_hiveshore_enter_1, 0)
    __cs.ability("dropship", "enter_1")
    sq_warsat_cutter_1__cutter.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_warsat_cutter_1__cutter.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.move_to(cps_hiveshore_exit_1, 0, false)
    __cs.ability("dropship", "exit_1")
    sq_warsat_cutter_1__cutter.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_warsat_cutter_1__cutter.get_command_script_state() != e_command_script_state.executing, 40)
    sq_warsat_cutter_1__cutter.remove()

script sc_fly_sq_warsat_skiff():
    carry_mark(sq_warsat_skiff)
    sq_warsat_skiff__skiff.place()
    __cs.clear()
    __cs.snap_to(cps_fallen_enter, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_warsat_skiff__skiff.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_warsat_skiff__skiff.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cps_fallen_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_warsat_skiff__skiff.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_warsat_skiff__skiff.get_command_script_state() != e_command_script_state.executing, 40)
    sq_warsat_skiff__skiff.remove()
