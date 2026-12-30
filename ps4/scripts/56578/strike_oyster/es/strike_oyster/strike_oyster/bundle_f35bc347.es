# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_oyster\strike_oyster\bundle_f35bc347.es
#
# The moon bay: the encounter of the six moon-bay phases, in the bundle 0xf35bc347 (slice set 56;
# no name found for it). The eye (sword vandals, the bouncer captain, snipers, shock vandals,
# shanks, dagger dregs, exit dregs, bait and the eye's boss, member sq_eye_boss__boss); the bay's
# squads (front, mid and far, left and right, the balcony snipers, suicide shanks, panic vandals,
# exit dregs and shanks); the tank (sq_tank, pilot member __pilot, and sq_tank_drop with its
# holder); the chase (shanks, dregs, vandals); the boss fight (the boss's tank, sq_boss_tank, and
# the final boss, sq_boss_final, members __boss, with the right and left escorts, expedition
# shanks and dregs, the shanks' rain and the shriekers) and the end dregs. Every squad of the eye
# and of the bay also has an _alt copy (the plain set is placed, ours). Authored from the row
# names; the order, and which squad belongs to which phase, are ours (the rows say neither). The
# side door (o_side_door) is made with the eye and never ordered, by analogy with the recording of
# strike_vampire (the same door in the same place). Not written: the two door devices, the bubble
# shield, the 82 anti-cheese objects with their monitors and volumes and the teleport objects and
# hop-ons, the damage and invulnerability hop-ons, the spider tank's state, the dropship
# passengers, the 28 tendril clouds, the kill volumes, the spawn-override volume, the AI
# objectives and the control volume.

@activity_bundle(0xf35bc347)
bool eye_done = false
bool bay_done = false
bool tank_done = false
bool chase_done = false
bool boss_done = false
bool end_done = false
bool right_out = false
bool left_out = false
trigger_volume tv_eye_start
player_trigger pt_eye_start bind(tv_eye_start)
trigger_volume tv_boss_trigger
player_trigger pt_boss_trigger bind(tv_boss_trigger)
object o_side_door
squad_member sq_eye_boss__boss
squad_member sq_tank__pilot
squad_member sq_boss_tank__boss
squad_member sq_boss_final__boss
action_point ps_eye_teleport
action_point ps_boss_teleport
action_point ps_final_boss_teleport
objective obj_moonbay_eye
objective obj_moonbay_chase
objective obj_moonbay_boss
hop_on ho_boss_damage_spider_tank
hop_on ho_boss_damage_chase
hop_on ho_boss_damage_final
object_filter of_boss_eye
object_filter of_boss_tank
object_filter of_boss_final
object_filter of_clear
squad sq_eye_boss
static_array<squad, 2> sq_eye_sword_vandal
squad sq_eye_capt_bouncer
squad sq_eye_snipers
squad sq_eye_shock_vandals
squad sq_eye_dagger_dregs
squad sq_eye_shanks
static_array<squad, 3> sq_eye_exit_dregs
squad sq_captain_left_flank
squad sq_far_left_vandals
squad sq_front_left_dreg
squad sq_mid_left_dreg
squad sq_tank
squad sq_front_right_vandals
squad sq_far_right_dregs
squad sq_front_right_captain
squad sq_mid_right_captain
squad sq_mid_right_vandals
squad sq_exit_dregs
squad sq_exit_shanks
squad sq_far_suicide_shanks
squad sq_near_suicide_shanks
squad sq_far_balcony_sniper_left
squad sq_far_balcony_sniper_center
squad sq_far_balcony_sniper_right
squad sq_near_balcony_snipers
squad sq_maj_captain_left_flank
squad sq_left_flank_vandals
squad sq_front_left_captain
squad sq_front_left_vandals
squad sq_panic_vandal_front
squad sq_panic_vandal_back
squad sq_boss_tank
squad sq_chase_dregs
squad sq_chase_shanks
squad sq_chase_vandals
squad sq_boss_final
squad sq_shrieker_left
squad sq_shrieker_center
squad sq_shrieker_right
static_array<squad, 2> sq_boss_right_vandal
static_array<squad, 5> sq_boss_right_shank
static_array<squad, 2> sq_boss_right_capt
static_array<squad, 4> sq_boss_left_dreg
static_array<squad, 7> sq_boss_left_sniper
static_array<squad, 2> sq_boss_left_maj_shank
squad sq_boss_left_capt
static_array<squad, 4> sq_boss_third_exp_shanks
static_array<squad, 4> sq_boss_third_dreggs
static_array<squad, 4> sq_boss_shanks_rain
static_array<squad, 4> sq_end_dregs
strike_oyster_squadwait cw_0
strike_oyster_squadwait cw_1
strike_oyster_squadwait cw_2
strike_oyster_squadwait cw_3
strike_oyster_squadwait cw_4
strike_oyster_squadwait cw_5
strike_oyster_squadwait cw_6
strike_oyster_squadwait cw_7
strike_oyster_squadwait cw_8
strike_oyster_squadwait cw_9
strike_oyster_squadwait cw_10
strike_oyster_squadwait cw_11
strike_oyster_squadwait cw_12
strike_oyster_squadwait cw_13
strike_oyster_squadwait cw_14
strike_oyster_squadwait cw_15
strike_oyster_squadwait cw_16
strike_oyster_squadwait cw_17
strike_oyster_squadwait cw_18
strike_oyster_squadwait cw_19
strike_oyster_squadwait cw_20
strike_oyster_squadwait cw_21
strike_oyster_squadwait cw_22
strike_oyster_squadwait cw_23

# The wait on a squad (ours, see strike_oyster_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_boss_final:
        cw_0.mark()
    if sq == sq_boss_right_vandal[0]:
        cw_1.mark()
    if sq == sq_boss_right_vandal[1]:
        cw_2.mark()
    if sq == sq_boss_right_shank[0]:
        cw_3.mark()
    if sq == sq_boss_right_shank[1]:
        cw_4.mark()
    if sq == sq_boss_right_shank[2]:
        cw_5.mark()
    if sq == sq_boss_right_shank[3]:
        cw_6.mark()
    if sq == sq_boss_right_shank[4]:
        cw_7.mark()
    if sq == sq_boss_right_capt[0]:
        cw_8.mark()
    if sq == sq_boss_right_capt[1]:
        cw_9.mark()
    if sq == sq_boss_left_capt:
        cw_10.mark()
    if sq == sq_boss_left_dreg[0]:
        cw_11.mark()
    if sq == sq_boss_left_dreg[1]:
        cw_12.mark()
    if sq == sq_boss_left_dreg[2]:
        cw_13.mark()
    if sq == sq_boss_left_dreg[3]:
        cw_14.mark()
    if sq == sq_boss_left_sniper[0]:
        cw_15.mark()
    if sq == sq_boss_left_sniper[1]:
        cw_16.mark()
    if sq == sq_boss_left_sniper[2]:
        cw_17.mark()
    if sq == sq_boss_left_sniper[3]:
        cw_18.mark()
    if sq == sq_boss_left_sniper[4]:
        cw_19.mark()
    if sq == sq_boss_left_sniper[5]:
        cw_20.mark()
    if sq == sq_boss_left_sniper[6]:
        cw_21.mark()
    if sq == sq_boss_left_maj_shank[0]:
        cw_22.mark()
    if sq == sq_boss_left_maj_shank[1]:
        cw_23.mark()
    pass

def squad_gone(sq):
    if sq == sq_boss_final:
        return cw_0.gone(sq_boss_final, "sq_boss_final", true, "in the last fight of this world, before its end")
    if sq == sq_boss_right_vandal[0]:
        return cw_1.gone(sq_boss_right_vandal[0], "sq_boss_right_vandal[0]", false, "")
    if sq == sq_boss_right_vandal[1]:
        return cw_2.gone(sq_boss_right_vandal[1], "sq_boss_right_vandal[1]", false, "")
    if sq == sq_boss_right_shank[0]:
        return cw_3.gone(sq_boss_right_shank[0], "sq_boss_right_shank[0]", false, "")
    if sq == sq_boss_right_shank[1]:
        return cw_4.gone(sq_boss_right_shank[1], "sq_boss_right_shank[1]", false, "")
    if sq == sq_boss_right_shank[2]:
        return cw_5.gone(sq_boss_right_shank[2], "sq_boss_right_shank[2]", false, "")
    if sq == sq_boss_right_shank[3]:
        return cw_6.gone(sq_boss_right_shank[3], "sq_boss_right_shank[3]", false, "")
    if sq == sq_boss_right_shank[4]:
        return cw_7.gone(sq_boss_right_shank[4], "sq_boss_right_shank[4]", false, "")
    if sq == sq_boss_right_capt[0]:
        return cw_8.gone(sq_boss_right_capt[0], "sq_boss_right_capt[0]", false, "")
    if sq == sq_boss_right_capt[1]:
        return cw_9.gone(sq_boss_right_capt[1], "sq_boss_right_capt[1]", false, "")
    if sq == sq_boss_left_capt:
        return cw_10.gone(sq_boss_left_capt, "sq_boss_left_capt", false, "")
    if sq == sq_boss_left_dreg[0]:
        return cw_11.gone(sq_boss_left_dreg[0], "sq_boss_left_dreg[0]", false, "")
    if sq == sq_boss_left_dreg[1]:
        return cw_12.gone(sq_boss_left_dreg[1], "sq_boss_left_dreg[1]", false, "")
    if sq == sq_boss_left_dreg[2]:
        return cw_13.gone(sq_boss_left_dreg[2], "sq_boss_left_dreg[2]", false, "")
    if sq == sq_boss_left_dreg[3]:
        return cw_14.gone(sq_boss_left_dreg[3], "sq_boss_left_dreg[3]", false, "")
    if sq == sq_boss_left_sniper[0]:
        return cw_15.gone(sq_boss_left_sniper[0], "sq_boss_left_sniper[0]", false, "")
    if sq == sq_boss_left_sniper[1]:
        return cw_16.gone(sq_boss_left_sniper[1], "sq_boss_left_sniper[1]", false, "")
    if sq == sq_boss_left_sniper[2]:
        return cw_17.gone(sq_boss_left_sniper[2], "sq_boss_left_sniper[2]", false, "")
    if sq == sq_boss_left_sniper[3]:
        return cw_18.gone(sq_boss_left_sniper[3], "sq_boss_left_sniper[3]", false, "")
    if sq == sq_boss_left_sniper[4]:
        return cw_19.gone(sq_boss_left_sniper[4], "sq_boss_left_sniper[4]", false, "")
    if sq == sq_boss_left_sniper[5]:
        return cw_20.gone(sq_boss_left_sniper[5], "sq_boss_left_sniper[5]", false, "")
    if sq == sq_boss_left_sniper[6]:
        return cw_21.gone(sq_boss_left_sniper[6], "sq_boss_left_sniper[6]", false, "")
    if sq == sq_boss_left_maj_shank[0]:
        return cw_22.gone(sq_boss_left_maj_shank[0], "sq_boss_left_maj_shank[0]", false, "")
    if sq == sq_boss_left_maj_shank[1]:
        return cw_23.gone(sq_boss_left_maj_shank[1], "sq_boss_left_maj_shank[1]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_boss_final, "sq_boss_final", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_boss_right_vandal[0], "sq_boss_right_vandal[0]", false, "") or held
        held = cw_2.observe(sq_boss_right_vandal[1], "sq_boss_right_vandal[1]", false, "") or held
        held = cw_3.observe(sq_boss_right_shank[0], "sq_boss_right_shank[0]", false, "") or held
        held = cw_4.observe(sq_boss_right_shank[1], "sq_boss_right_shank[1]", false, "") or held
        held = cw_5.observe(sq_boss_right_shank[2], "sq_boss_right_shank[2]", false, "") or held
        held = cw_6.observe(sq_boss_right_shank[3], "sq_boss_right_shank[3]", false, "") or held
        held = cw_7.observe(sq_boss_right_shank[4], "sq_boss_right_shank[4]", false, "") or held
        held = cw_8.observe(sq_boss_right_capt[0], "sq_boss_right_capt[0]", false, "") or held
        held = cw_9.observe(sq_boss_right_capt[1], "sq_boss_right_capt[1]", false, "") or held
        held = cw_10.observe(sq_boss_left_capt, "sq_boss_left_capt", false, "") or held
        held = cw_11.observe(sq_boss_left_dreg[0], "sq_boss_left_dreg[0]", false, "") or held
        held = cw_12.observe(sq_boss_left_dreg[1], "sq_boss_left_dreg[1]", false, "") or held
        held = cw_13.observe(sq_boss_left_dreg[2], "sq_boss_left_dreg[2]", false, "") or held
        held = cw_14.observe(sq_boss_left_dreg[3], "sq_boss_left_dreg[3]", false, "") or held
        held = cw_15.observe(sq_boss_left_sniper[0], "sq_boss_left_sniper[0]", false, "") or held
        held = cw_16.observe(sq_boss_left_sniper[1], "sq_boss_left_sniper[1]", false, "") or held
        held = cw_17.observe(sq_boss_left_sniper[2], "sq_boss_left_sniper[2]", false, "") or held
        held = cw_18.observe(sq_boss_left_sniper[3], "sq_boss_left_sniper[3]", false, "") or held
        held = cw_19.observe(sq_boss_left_sniper[4], "sq_boss_left_sniper[4]", false, "") or held
        held = cw_20.observe(sq_boss_left_sniper[5], "sq_boss_left_sniper[5]", false, "") or held
        held = cw_21.observe(sq_boss_left_sniper[6], "sq_boss_left_sniper[6]", false, "") or held
        held = cw_22.observe(sq_boss_left_maj_shank[0], "sq_boss_left_maj_shank[0]", false, "") or held
        held = cw_23.observe(sq_boss_left_maj_shank[1], "sq_boss_left_maj_shank[1]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_oyster: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending():
            if idle_after([sq_boss_final, sq_boss_right_vandal[0], sq_boss_right_vandal[1], sq_boss_right_shank[0], sq_boss_right_shank[1], sq_boss_right_shank[2], sq_boss_right_shank[3], sq_boss_right_shank[4], sq_boss_right_capt[0], sq_boss_right_capt[1], sq_boss_left_capt, sq_boss_left_dreg[0], sq_boss_left_dreg[1], sq_boss_left_dreg[2], sq_boss_left_dreg[3], sq_boss_left_sniper[0], sq_boss_left_sniper[1], sq_boss_left_sniper[2], sq_boss_left_sniper[3], sq_boss_left_sniper[4], sq_boss_left_sniper[5], sq_boss_left_sniper[6], sq_boss_left_maj_shank[0], sq_boss_left_maj_shank[1]], []) > 0:
                cw_0.give_up("sq_boss_final", sq_boss_final, true)
                cw_1.give_up("sq_boss_right_vandal[0]", sq_boss_right_vandal[0], false)
                cw_2.give_up("sq_boss_right_vandal[1]", sq_boss_right_vandal[1], false)
                cw_3.give_up("sq_boss_right_shank[0]", sq_boss_right_shank[0], true)
                cw_4.give_up("sq_boss_right_shank[1]", sq_boss_right_shank[1], true)
                cw_5.give_up("sq_boss_right_shank[2]", sq_boss_right_shank[2], true)
                cw_6.give_up("sq_boss_right_shank[3]", sq_boss_right_shank[3], true)
                cw_7.give_up("sq_boss_right_shank[4]", sq_boss_right_shank[4], true)
                cw_8.give_up("sq_boss_right_capt[0]", sq_boss_right_capt[0], true)
                cw_9.give_up("sq_boss_right_capt[1]", sq_boss_right_capt[1], true)
                cw_10.give_up("sq_boss_left_capt", sq_boss_left_capt, true)
                cw_11.give_up("sq_boss_left_dreg[0]", sq_boss_left_dreg[0], false)
                cw_12.give_up("sq_boss_left_dreg[1]", sq_boss_left_dreg[1], false)
                cw_13.give_up("sq_boss_left_dreg[2]", sq_boss_left_dreg[2], false)
                cw_14.give_up("sq_boss_left_dreg[3]", sq_boss_left_dreg[3], false)
                cw_15.give_up("sq_boss_left_sniper[0]", sq_boss_left_sniper[0], true)
                cw_16.give_up("sq_boss_left_sniper[1]", sq_boss_left_sniper[1], true)
                cw_17.give_up("sq_boss_left_sniper[2]", sq_boss_left_sniper[2], true)
                cw_18.give_up("sq_boss_left_sniper[3]", sq_boss_left_sniper[3], true)
                cw_19.give_up("sq_boss_left_sniper[4]", sq_boss_left_sniper[4], true)
                cw_20.give_up("sq_boss_left_sniper[5]", sq_boss_left_sniper[5], true)
                cw_21.give_up("sq_boss_left_sniper[6]", sq_boss_left_sniper[6], true)
                cw_22.give_up("sq_boss_left_maj_shank[0]", sq_boss_left_maj_shank[0], true)
                cw_23.give_up("sq_boss_left_maj_shank[1]", sq_boss_left_maj_shank[1], true)
            elif (cw_0.met(sq_boss_final) or cw_1.met(sq_boss_right_vandal[0]) or cw_2.met(sq_boss_right_vandal[1]) or cw_3.met(sq_boss_right_shank[0]) or cw_4.met(sq_boss_right_shank[1]) or cw_5.met(sq_boss_right_shank[2]) or cw_6.met(sq_boss_right_shank[3]) or cw_7.met(sq_boss_right_shank[4]) or cw_8.met(sq_boss_right_capt[0]) or cw_9.met(sq_boss_right_capt[1]) or cw_10.met(sq_boss_left_capt) or cw_11.met(sq_boss_left_dreg[0]) or cw_12.met(sq_boss_left_dreg[1]) or cw_13.met(sq_boss_left_dreg[2]) or cw_14.met(sq_boss_left_dreg[3]) or cw_15.met(sq_boss_left_sniper[0]) or cw_16.met(sq_boss_left_sniper[1]) or cw_17.met(sq_boss_left_sniper[2]) or cw_18.met(sq_boss_left_sniper[3]) or cw_19.met(sq_boss_left_sniper[4]) or cw_20.met(sq_boss_left_sniper[5]) or cw_21.met(sq_boss_left_sniper[6]) or cw_22.met(sq_boss_left_maj_shank[0]) or cw_23.met(sq_boss_left_maj_shank[1])) and fight_quiet([sq_boss_final, sq_boss_right_vandal[0], sq_boss_right_vandal[1], sq_boss_right_shank[0], sq_boss_right_shank[1], sq_boss_right_shank[2], sq_boss_right_shank[3], sq_boss_right_shank[4], sq_boss_right_capt[0], sq_boss_right_capt[1], sq_boss_left_capt, sq_boss_left_dreg[0], sq_boss_left_dreg[1], sq_boss_left_dreg[2], sq_boss_left_dreg[3], sq_boss_left_sniper[0], sq_boss_left_sniper[1], sq_boss_left_sniper[2], sq_boss_left_sniper[3], sq_boss_left_sniper[4], sq_boss_left_sniper[5], sq_boss_left_sniper[6], sq_boss_left_maj_shank[0], sq_boss_left_maj_shank[1]]):
                cw_0.leave_out("sq_boss_final", sq_boss_final)
                cw_1.leave_out("sq_boss_right_vandal[0]", sq_boss_right_vandal[0])
                cw_2.leave_out("sq_boss_right_vandal[1]", sq_boss_right_vandal[1])
                cw_3.leave_out("sq_boss_right_shank[0]", sq_boss_right_shank[0])
                cw_4.leave_out("sq_boss_right_shank[1]", sq_boss_right_shank[1])
                cw_5.leave_out("sq_boss_right_shank[2]", sq_boss_right_shank[2])
                cw_6.leave_out("sq_boss_right_shank[3]", sq_boss_right_shank[3])
                cw_7.leave_out("sq_boss_right_shank[4]", sq_boss_right_shank[4])
                cw_8.leave_out("sq_boss_right_capt[0]", sq_boss_right_capt[0])
                cw_9.leave_out("sq_boss_right_capt[1]", sq_boss_right_capt[1])
                cw_10.leave_out("sq_boss_left_capt", sq_boss_left_capt)
                cw_11.leave_out("sq_boss_left_dreg[0]", sq_boss_left_dreg[0])
                cw_12.leave_out("sq_boss_left_dreg[1]", sq_boss_left_dreg[1])
                cw_13.leave_out("sq_boss_left_dreg[2]", sq_boss_left_dreg[2])
                cw_14.leave_out("sq_boss_left_dreg[3]", sq_boss_left_dreg[3])
                cw_15.leave_out("sq_boss_left_sniper[0]", sq_boss_left_sniper[0])
                cw_16.leave_out("sq_boss_left_sniper[1]", sq_boss_left_sniper[1])
                cw_17.leave_out("sq_boss_left_sniper[2]", sq_boss_left_sniper[2])
                cw_18.leave_out("sq_boss_left_sniper[3]", sq_boss_left_sniper[3])
                cw_19.leave_out("sq_boss_left_sniper[4]", sq_boss_left_sniper[4])
                cw_20.leave_out("sq_boss_left_sniper[5]", sq_boss_left_sniper[5])
                cw_21.leave_out("sq_boss_left_sniper[6]", sq_boss_left_sniper[6])
                cw_22.leave_out("sq_boss_left_maj_shank[0]", sq_boss_left_maj_shank[0])
                cw_23.leave_out("sq_boss_left_maj_shank[1]", sq_boss_left_maj_shank[1])

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_boss_final:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_right_shank[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_right_shank[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_right_shank[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_right_shank[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_right_shank[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_right_capt[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_right_capt[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_capt:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_sniper[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_sniper[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_sniper[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_sniper[3]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_sniper[4]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_sniper[5]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_sniper[6]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_maj_shank[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_left_maj_shank[1]:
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
    if sq == sq_boss_final:
        return cw_0.still_for()
    if sq == sq_boss_right_vandal[0]:
        return cw_1.still_for()
    if sq == sq_boss_right_vandal[1]:
        return cw_2.still_for()
    if sq == sq_boss_right_shank[0]:
        return cw_3.still_for()
    if sq == sq_boss_right_shank[1]:
        return cw_4.still_for()
    if sq == sq_boss_right_shank[2]:
        return cw_5.still_for()
    if sq == sq_boss_right_shank[3]:
        return cw_6.still_for()
    if sq == sq_boss_right_shank[4]:
        return cw_7.still_for()
    if sq == sq_boss_right_capt[0]:
        return cw_8.still_for()
    if sq == sq_boss_right_capt[1]:
        return cw_9.still_for()
    if sq == sq_boss_left_capt:
        return cw_10.still_for()
    if sq == sq_boss_left_dreg[0]:
        return cw_11.still_for()
    if sq == sq_boss_left_dreg[1]:
        return cw_12.still_for()
    if sq == sq_boss_left_dreg[2]:
        return cw_13.still_for()
    if sq == sq_boss_left_dreg[3]:
        return cw_14.still_for()
    if sq == sq_boss_left_sniper[0]:
        return cw_15.still_for()
    if sq == sq_boss_left_sniper[1]:
        return cw_16.still_for()
    if sq == sq_boss_left_sniper[2]:
        return cw_17.still_for()
    if sq == sq_boss_left_sniper[3]:
        return cw_18.still_for()
    if sq == sq_boss_left_sniper[4]:
        return cw_19.still_for()
    if sq == sq_boss_left_sniper[5]:
        return cw_20.still_for()
    if sq == sq_boss_left_sniper[6]:
        return cw_21.still_for()
    if sq == sq_boss_left_maj_shank[0]:
        return cw_22.still_for()
    if sq == sq_boss_left_maj_shank[1]:
        return cw_23.still_for()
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

def begin_eye():
    o_side_door.create()  # never ordered in the recording of the earlier version
    sc_eye.wake()

# From here on as Project Golden Age's notes on a recording of the original (one run) have it: who comes when, where Taniks goes and the
# times. That he moves on at these shares of his health is inferred there; the time the recording took is the other way on. A group that
# comes again is filled up to its size.
command_script cs_jump(points, kind, place):
    point_targeted_ability("teleport", kind, points, place)

# The recording puts one of the bundle's effects on each form he comes in, and takes the one before off: with it part of his health is gone already.
def goes_on(effect, before, who, squad):
    before.set_filter(of_clear)
    who.add(squad)
    effect.set_filter(who)

def again(squads):
    for sq in squads:
        sq.respawn()

def worn(sq, member, share, limit):
    sleep_until_timeout(sq.was_reported_alive() and (not member.is_alive() or member.get_health_fraction() <= share), limit)

script sc_eye():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from tester runs
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    pt_eye_start.reset()
    sq_eye_boss.set_objective(obj_moonbay_eye)
    place_squads([sq_eye_boss], [])
    goes_on(ho_boss_damage_spider_tank, ho_boss_damage_final, of_boss_eye, sq_eye_boss)
    sleep_until_timeout(pt_eye_start.is_triggered(), 60)  # ours: the arrival safety net
    again([sq_eye_sword_vandal[0], sq_eye_capt_bouncer, sq_eye_snipers, sq_eye_shock_vandals])
    sc_eye_opening.wake()
    worn(sq_eye_boss, sq_eye_boss__boss, 0.66, 139)
    sc_eye_opening.kill()
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 2))
    sq_eye_boss.set_task("0x5AF39931")
    sleep(2)
    again([sq_eye_dagger_dregs, sq_eye_shanks])
    again([sq_eye_snipers])
    worn(sq_eye_boss, sq_eye_boss__boss, 0.33, 47)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 3))
    sleep(3.2)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 4))
    sleep(2.6)
    again([sq_eye_exit_dregs[2]])
    sleep(0.3)
    sq_eye_boss.remove()
    eye_done = true
    sleep(1.7)
    again([sq_eye_exit_dregs[0], sq_eye_exit_dregs[1]])

script sc_eye_opening():
    sleep(5.1)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "command_script", 0))
    sq_eye_boss.set_task("0x5AF39931")
    sleep(7)
    sq_eye_boss__boss.execute(cs_jump(ps_eye_teleport, "0x364339B3", 1))
    sq_eye_boss.set_task("0x41511913")
    sleep(5.7)
    again([sq_eye_sword_vandal[1]])

def eye_cleared():
    return eye_done

def begin_bay():
    sc_bay.wake()

script sc_bay():
    again([sq_captain_left_flank, sq_far_left_vandals, sq_front_left_dreg, sq_mid_left_dreg])
    bay_done = true

def bay_cleared():
    return bay_done

def begin_tank():
    sc_tank.wake()

# groups keep coming while the tank stands
script sc_tank():
    place_squads([sq_tank], [])
    again([sq_front_right_vandals, sq_far_right_dregs, sq_front_right_captain, sq_mid_right_captain, sq_mid_right_vandals])
    sc_tank_support.wake()
    wait_fall(sq_tank__pilot)
    sc_tank_support.kill()
    again([sq_exit_dregs, sq_exit_shanks])
    for sq in [sq_front_left_dreg, sq_captain_left_flank, sq_mid_left_dreg, sq_far_left_vandals, sq_front_right_vandals, sq_far_right_dregs, sq_mid_right_vandals, sq_front_right_captain, sq_mid_right_captain, sq_far_suicide_shanks, sq_near_suicide_shanks, sq_far_balcony_sniper_left, sq_far_balcony_sniper_center, sq_far_balcony_sniper_right, sq_near_balcony_snipers, sq_maj_captain_left_flank, sq_left_flank_vandals, sq_front_left_captain, sq_front_left_vandals, sq_panic_vandal_front, sq_panic_vandal_back]:
        sq.kill()
    tank_done = true

script sc_tank_support():
    sleep(122)
    again([sq_far_suicide_shanks])
    sleep(3)
    again([sq_near_suicide_shanks])
    sleep(3)
    again([sq_far_suicide_shanks])
    sleep(3)
    again([sq_near_suicide_shanks])
    sleep(48.3)
    again([sq_far_suicide_shanks])
    sleep(2.9)
    again([sq_near_suicide_shanks])
    sleep(2.9)
    again([sq_far_suicide_shanks])
    sleep(3.1)
    again([sq_near_suicide_shanks])
    sleep(79.9)
    again([sq_far_balcony_sniper_left, sq_far_balcony_sniper_center, sq_far_balcony_sniper_right])
    sleep(3.4)
    again([sq_far_left_vandals])
    sleep(3.1)
    again([sq_captain_left_flank, sq_front_left_captain, sq_left_flank_vandals, sq_near_balcony_snipers])
    sleep(89.3)
    again([sq_panic_vandal_back, sq_panic_vandal_front])
    sleep(10.1)
    again([sq_far_balcony_sniper_left, sq_far_balcony_sniper_center, sq_far_balcony_sniper_right])
    sleep(116.8)
    again([sq_panic_vandal_back, sq_panic_vandal_front])
    sleep(10.4)
    again([sq_far_balcony_sniper_left, sq_far_balcony_sniper_center, sq_far_balcony_sniper_right])

def tank_cleared():
    return tank_done

def begin_chase():
    sc_chase.wake()

# Taniks himself, in the depot (his squad is named for it): he slips away once more, and the way on opens behind him
script sc_chase():
    sq_boss_tank.set_objective(obj_moonbay_chase)
    sq_boss_tank.set_task("0x5681D7FD")
    place_squads([sq_boss_tank], [])
    goes_on(ho_boss_damage_chase, ho_boss_damage_final, of_boss_tank, sq_boss_tank)
    worn(sq_boss_tank, sq_boss_tank__boss, 0.75, 46)
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "0x364339B3", 0))
    sq_boss_tank.set_task("0x41511913")
    sc_chase_squads.wake()
    worn(sq_boss_tank, sq_boss_tank__boss, 0.25, 46.6)
    sc_chase_squads.kill()
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "command_script", 3))
    sleep(3.1)
    sq_boss_tank.remove()
    chase_done = true

script sc_chase_squads():
    sleep(1.8)
    again([sq_chase_dregs])
    sleep(4.4)
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "command_script", 1))
    sq_boss_tank.set_task("0x5AF39931")
    sleep(2.8)
    again([sq_chase_shanks])
    sleep(4)
    again([sq_chase_shanks])
    sleep(7.8)
    again([sq_chase_shanks])
    sleep(4.6)
    sq_boss_tank__boss.execute(cs_jump(ps_boss_teleport, "command_script", 2))
    sq_boss_tank.set_task("0xD8EE3E89")
    sleep(1.7)
    again([sq_chase_vandals])
    sleep(9.1)
    again([sq_chase_vandals])
    sleep(8.9)
    again([sq_chase_vandals])

def chase_cleared():
    return chase_done

def begin_boss():
    sc_boss.wake()

# Taniks: he leaves the middle twice, for the right side and for the left, and comes back when that side is down. His death ends the fight.
script sc_boss():
    pt_boss_trigger.reset()
    sleep_until_timeout(pt_boss_trigger.is_triggered(), 180)  # ours: the arrival safety net
    sq_boss_final.set_objective(obj_moonbay_boss)
    sq_boss_final.set_task("center")
    place_squads([sq_boss_final], [])
    goes_on(ho_boss_damage_final, ho_boss_damage_spider_tank, of_boss_final, sq_boss_final)
    place_squads([sq_shrieker_left, sq_shrieker_center, sq_shrieker_right], [])
    sc_moves.wake()
    wait_fall(sq_boss_final__boss)
    sleep_until(squads_dead([sq_boss_final], []))
    sc_moves.kill()
    sc_right.kill()
    sc_left.kill()
    for sq in [sq_boss_left_capt, sq_shrieker_left, sq_shrieker_center, sq_shrieker_right, sq_boss_right_vandal[0], sq_boss_right_vandal[1], sq_boss_right_shank[0], sq_boss_right_shank[1], sq_boss_right_shank[2], sq_boss_right_shank[3], sq_boss_right_shank[4], sq_boss_right_capt[0], sq_boss_right_capt[1], sq_boss_left_dreg[0], sq_boss_left_dreg[1], sq_boss_left_dreg[2], sq_boss_left_dreg[3], sq_boss_left_sniper[0], sq_boss_left_sniper[1], sq_boss_left_sniper[2], sq_boss_left_sniper[3], sq_boss_left_sniper[4], sq_boss_left_sniper[5], sq_boss_left_sniper[6], sq_boss_left_maj_shank[0], sq_boss_left_maj_shank[1], sq_boss_third_exp_shanks[0], sq_boss_third_exp_shanks[1], sq_boss_third_exp_shanks[2], sq_boss_third_exp_shanks[3], sq_boss_third_dreggs[0], sq_boss_third_dreggs[1], sq_boss_third_dreggs[2], sq_boss_third_dreggs[3], sq_boss_shanks_rain[0], sq_boss_shanks_rain[1], sq_boss_shanks_rain[2], sq_boss_shanks_rain[3]]:
        sq.kill()
    boss_done = true

# He comes with 0.61 of his health (seen in the game with the recording's effect on him), so he leaves at two thirds and at one third of that.
script sc_moves():
    sleep(2.3)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "0x364339B3", 0))
    sq_boss_final.set_task("center")
    worn(sq_boss_final, sq_boss_final__boss, 0.4, 49)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "0x364339B3", 1))
    sq_boss_final.set_task("right")
    sc_right.wake()
    sleep_until_timeout(right_out and squads_dead([], [sq_boss_right_vandal, sq_boss_right_shank, sq_boss_right_capt]), 70)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "command_script", 0))
    sq_boss_final.set_task("center")
    worn(sq_boss_final, sq_boss_final__boss, 0.2, 50)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "0x364339B3", 2))
    sq_boss_final.set_task("left")
    sc_left.wake()
    sleep_until_timeout(left_out and squads_dead([sq_boss_left_capt], [sq_boss_left_dreg, sq_boss_left_sniper, sq_boss_left_maj_shank]), 67)
    sq_boss_final__boss.execute(cs_jump(ps_final_boss_teleport, "command_script", 0))
    sq_boss_final.set_task("center")
    place_squads([], [sq_boss_third_exp_shanks, sq_boss_third_dreggs, sq_boss_shanks_rain])

script sc_right():
    sleep(12.1)
    again([sq_boss_right_vandal[0]])
    sleep(5.1)
    again([sq_boss_right_vandal[1]])
    sleep(4.7)
    again([sq_boss_right_shank[0]])
    sleep(8)
    again([sq_boss_right_shank[1]])
    sleep(8.2)
    again([sq_boss_right_shank[2]])
    sleep(7.7)
    again([sq_boss_right_shank[3]])
    sleep(8.3)
    again([sq_boss_right_shank[4]])
    sleep(8)
    again([sq_boss_right_capt[0], sq_boss_right_capt[1]])
    right_out = true

script sc_left():
    sleep(12)
    again([sq_boss_left_capt, sq_boss_left_dreg[0], sq_boss_left_sniper[0], sq_boss_left_sniper[1]])
    sleep(4.8)
    again([sq_boss_left_dreg[1], sq_boss_left_sniper[2]])
    sleep(8.2)
    again([sq_boss_left_dreg[2], sq_boss_left_sniper[3]])
    sleep(9.9)
    again([sq_boss_left_dreg[3], sq_boss_left_sniper[4]])
    sleep(5)
    again([sq_boss_left_sniper[5]])
    sleep(6)
    again([sq_boss_left_maj_shank[0], sq_boss_left_maj_shank[1]])
    left_out = true

def boss_cleared():
    return boss_done

def begin_end():
    sc_end.wake()

script sc_end():
    place_squads([], [sq_end_dregs])
    end_done = true

def end_cleared():
    return end_done

# Every player of the party has been here (with one player: it has been here).
def passed():
    return sq_eye_capt_bouncer.area_passed()
