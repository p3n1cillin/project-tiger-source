# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m6_rasputin\act_cosmo_m6_rasputin\enc_rasputin_m6.es
#
# The boss: the bundle enc_rasputin_m6 (slice set 136). Written: the console of Rasputin's
# controls (sp_placement_console), the room's light (o_core_lights) and, in the order one
# recording of the original has it: Omnigul (sq_omnigul) with the first thrall; she leaves; she
# comes back higher up (sq_omnigul_watch) in the filter of_omnigul_invulnerable with the hop-on
# ho_invulnerable on; two waves of minions; the Ultra Ogre (sq_boss) with sq_ogre_minions_r0 to
# r6; his death ends the fight, and she and what is left go. The pauses and the longest a wave is
# waited for are Project Golden Age's reading of that recording. Ours: that she leaves once the
# first Thrall are down, the filter being set before she is placed (the recording has it about 5 s
# after), the tasks (name match) and what is killed at the end. No clock ends the fight. Not
# written: the squads the recording does not place (sq_minions_init_thrall_3 and _5, the waves'
# wizard0, 1 and 5 and their a0, a1, a5 sets, sq_ogre_minions_l0 to l6, the enforcers
# sq_rasputin_enforcer01 and 02), the spawn objects, the laugh and announce sequences and the
# vestige prefab.

@activity_bundle("enc_rasputin_m6")
bool boss_done = false
object_filter of_omnigul_invulnerable
hop_on ho_invulnerable
object o_core_lights
squad sq_omnigul
objective obj_rasputin_m6
squad sq_minions_init_thrall
squad sq_minions_init_thrall_1
squad sq_minions_init_thrall_2
squad sq_minions_init_thrall_4
squad sq_omnigul_watch
squad sq_minions_wizard3
squad sq_minions_a3
squad sq_minions_b3
squad sq_minions_c3
squad sq_minions_d3
squad sq_minions_a3_1
squad sq_minions_c3_1
squad sq_minions_wizard2
squad sq_minions_wizard4
squad sq_minions_a2
squad sq_minions_a4
squad sq_minions_b2
squad sq_minions_b4
squad sq_minions_c2
squad sq_minions_c4
squad sq_minions_d2
squad sq_minions_d4
squad sq_minions_a2_1
squad sq_minions_a4_1
squad sq_minions_c2_1
squad sq_minions_c4_1
squad sq_boss
objective obj_rasputin_ogre
squad sq_ogre_minions_r0
squad sq_ogre_minions_r1
squad sq_ogre_minions_r2
squad sq_ogre_minions_r3
squad sq_ogre_minions_r4
squad sq_ogre_minions_r5
squad sq_ogre_minions_r6
object o_door_minions02
object o_door_minions01
act_cosmo_m6_rasputin_interact sp_placement_console
act_cosmo_m6_rasputin_squadwait cw_0
act_cosmo_m6_rasputin_squadwait cw_1
act_cosmo_m6_rasputin_squadwait cw_2
act_cosmo_m6_rasputin_squadwait cw_3
act_cosmo_m6_rasputin_squadwait cw_4
act_cosmo_m6_rasputin_squadwait cw_5
act_cosmo_m6_rasputin_squadwait cw_6
act_cosmo_m6_rasputin_squadwait cw_7
act_cosmo_m6_rasputin_squadwait cw_8
act_cosmo_m6_rasputin_squadwait cw_9
act_cosmo_m6_rasputin_squadwait cw_10
act_cosmo_m6_rasputin_squadwait cw_11
act_cosmo_m6_rasputin_squadwait cw_12
act_cosmo_m6_rasputin_squadwait cw_13
act_cosmo_m6_rasputin_squadwait cw_14
act_cosmo_m6_rasputin_squadwait cw_15
act_cosmo_m6_rasputin_squadwait cw_16
act_cosmo_m6_rasputin_squadwait cw_17
act_cosmo_m6_rasputin_squadwait cw_18
act_cosmo_m6_rasputin_squadwait cw_19
act_cosmo_m6_rasputin_squadwait cw_20
act_cosmo_m6_rasputin_squadwait cw_21
act_cosmo_m6_rasputin_squadwait cw_22
act_cosmo_m6_rasputin_squadwait cw_23
act_cosmo_m6_rasputin_squadwait cw_24
act_cosmo_m6_rasputin_squadwait cw_25
sequence seq_ogre_announce  # recorded sequences
sequence seq_hive_announce  # recorded sequences
encounter_handle bundle_ef78ad7a  # recorded sequences

def arm_squad(sq):
    pass

# The wait on a squad (ours, see act_cosmo_m6_rasputin_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_minions_init_thrall:
        cw_0.mark()
    if sq == sq_minions_init_thrall_1:
        cw_1.mark()
    if sq == sq_minions_init_thrall_2:
        cw_2.mark()
    if sq == sq_minions_init_thrall_4:
        cw_3.mark()
    if sq == sq_minions_wizard3:
        cw_4.mark()
    if sq == sq_minions_a3:
        cw_5.mark()
    if sq == sq_minions_b3:
        cw_6.mark()
    if sq == sq_minions_c3:
        cw_7.mark()
    if sq == sq_minions_d3:
        cw_8.mark()
    if sq == sq_minions_a3_1:
        cw_9.mark()
    if sq == sq_minions_c3_1:
        cw_10.mark()
    if sq == sq_minions_wizard2:
        cw_11.mark()
    if sq == sq_minions_wizard4:
        cw_12.mark()
    if sq == sq_minions_a2:
        cw_13.mark()
    if sq == sq_minions_a4:
        cw_14.mark()
    if sq == sq_minions_b2:
        cw_15.mark()
    if sq == sq_minions_b4:
        cw_16.mark()
    if sq == sq_minions_c2:
        cw_17.mark()
    if sq == sq_minions_c4:
        cw_18.mark()
    if sq == sq_minions_d2:
        cw_19.mark()
    if sq == sq_minions_d4:
        cw_20.mark()
    if sq == sq_minions_a2_1:
        cw_21.mark()
    if sq == sq_minions_a4_1:
        cw_22.mark()
    if sq == sq_minions_c2_1:
        cw_23.mark()
    if sq == sq_minions_c4_1:
        cw_24.mark()
    if sq == sq_boss:
        cw_25.mark()
    pass

def squad_gone(sq):
    if sq == sq_minions_init_thrall:
        return cw_0.gone(sq_minions_init_thrall, "sq_minions_init_thrall", true, "in the last fight of this world, before its end")
    if sq == sq_minions_init_thrall_1:
        return cw_1.gone(sq_minions_init_thrall_1, "sq_minions_init_thrall_1", true, "in the last fight of this world, before its end")
    if sq == sq_minions_init_thrall_2:
        return cw_2.gone(sq_minions_init_thrall_2, "sq_minions_init_thrall_2", true, "in the last fight of this world, before its end")
    if sq == sq_minions_init_thrall_4:
        return cw_3.gone(sq_minions_init_thrall_4, "sq_minions_init_thrall_4", true, "in the last fight of this world, before its end")
    if sq == sq_minions_wizard3:
        return cw_4.gone(sq_minions_wizard3, "sq_minions_wizard3", true, "in the last fight of this world, before its end")
    if sq == sq_minions_a3:
        return cw_5.gone(sq_minions_a3, "sq_minions_a3", true, "in the last fight of this world, before its end")
    if sq == sq_minions_b3:
        return cw_6.gone(sq_minions_b3, "sq_minions_b3", true, "in the last fight of this world, before its end")
    if sq == sq_minions_c3:
        return cw_7.gone(sq_minions_c3, "sq_minions_c3", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d3:
        return cw_8.gone(sq_minions_d3, "sq_minions_d3", true, "in the last fight of this world, before its end")
    if sq == sq_minions_a3_1:
        return cw_9.gone(sq_minions_a3_1, "sq_minions_a3_1", true, "in the last fight of this world, before its end")
    if sq == sq_minions_c3_1:
        return cw_10.gone(sq_minions_c3_1, "sq_minions_c3_1", true, "in the last fight of this world, before its end")
    if sq == sq_minions_wizard2:
        return cw_11.gone(sq_minions_wizard2, "sq_minions_wizard2", true, "in the last fight of this world, before its end")
    if sq == sq_minions_wizard4:
        return cw_12.gone(sq_minions_wizard4, "sq_minions_wizard4", true, "in the last fight of this world, before its end")
    if sq == sq_minions_a2:
        return cw_13.gone(sq_minions_a2, "sq_minions_a2", true, "in the last fight of this world, before its end")
    if sq == sq_minions_a4:
        return cw_14.gone(sq_minions_a4, "sq_minions_a4", true, "in the last fight of this world, before its end")
    if sq == sq_minions_b2:
        return cw_15.gone(sq_minions_b2, "sq_minions_b2", true, "in the last fight of this world, before its end")
    if sq == sq_minions_b4:
        return cw_16.gone(sq_minions_b4, "sq_minions_b4", true, "in the last fight of this world, before its end")
    if sq == sq_minions_c2:
        return cw_17.gone(sq_minions_c2, "sq_minions_c2", true, "in the last fight of this world, before its end")
    if sq == sq_minions_c4:
        return cw_18.gone(sq_minions_c4, "sq_minions_c4", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d2:
        return cw_19.gone(sq_minions_d2, "sq_minions_d2", true, "in the last fight of this world, before its end")
    if sq == sq_minions_d4:
        return cw_20.gone(sq_minions_d4, "sq_minions_d4", true, "in the last fight of this world, before its end")
    if sq == sq_minions_a2_1:
        return cw_21.gone(sq_minions_a2_1, "sq_minions_a2_1", true, "in the last fight of this world, before its end")
    if sq == sq_minions_a4_1:
        return cw_22.gone(sq_minions_a4_1, "sq_minions_a4_1", true, "in the last fight of this world, before its end")
    if sq == sq_minions_c2_1:
        return cw_23.gone(sq_minions_c2_1, "sq_minions_c2_1", true, "in the last fight of this world, before its end")
    if sq == sq_minions_c4_1:
        return cw_24.gone(sq_minions_c4_1, "sq_minions_c4_1", true, "in the last fight of this world, before its end")
    if sq == sq_boss:
        return cw_25.gone(sq_boss, "sq_boss", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_minions_init_thrall, "sq_minions_init_thrall", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_minions_init_thrall_1, "sq_minions_init_thrall_1", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(sq_minions_init_thrall_2, "sq_minions_init_thrall_2", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(sq_minions_init_thrall_4, "sq_minions_init_thrall_4", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(sq_minions_wizard3, "sq_minions_wizard3", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(sq_minions_a3, "sq_minions_a3", true, "in the last fight of this world, before its end") or held
        held = cw_6.observe(sq_minions_b3, "sq_minions_b3", true, "in the last fight of this world, before its end") or held
        held = cw_7.observe(sq_minions_c3, "sq_minions_c3", true, "in the last fight of this world, before its end") or held
        held = cw_8.observe(sq_minions_d3, "sq_minions_d3", true, "in the last fight of this world, before its end") or held
        held = cw_9.observe(sq_minions_a3_1, "sq_minions_a3_1", true, "in the last fight of this world, before its end") or held
        held = cw_10.observe(sq_minions_c3_1, "sq_minions_c3_1", true, "in the last fight of this world, before its end") or held
        held = cw_11.observe(sq_minions_wizard2, "sq_minions_wizard2", true, "in the last fight of this world, before its end") or held
        held = cw_12.observe(sq_minions_wizard4, "sq_minions_wizard4", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(sq_minions_a2, "sq_minions_a2", true, "in the last fight of this world, before its end") or held
        held = cw_14.observe(sq_minions_a4, "sq_minions_a4", true, "in the last fight of this world, before its end") or held
        held = cw_15.observe(sq_minions_b2, "sq_minions_b2", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(sq_minions_b4, "sq_minions_b4", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(sq_minions_c2, "sq_minions_c2", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(sq_minions_c4, "sq_minions_c4", true, "in the last fight of this world, before its end") or held
        held = cw_19.observe(sq_minions_d2, "sq_minions_d2", true, "in the last fight of this world, before its end") or held
        held = cw_20.observe(sq_minions_d4, "sq_minions_d4", true, "in the last fight of this world, before its end") or held
        held = cw_21.observe(sq_minions_a2_1, "sq_minions_a2_1", true, "in the last fight of this world, before its end") or held
        held = cw_22.observe(sq_minions_a4_1, "sq_minions_a4_1", true, "in the last fight of this world, before its end") or held
        held = cw_23.observe(sq_minions_c2_1, "sq_minions_c2_1", true, "in the last fight of this world, before its end") or held
        held = cw_24.observe(sq_minions_c4_1, "sq_minions_c4_1", true, "in the last fight of this world, before its end") or held
        held = cw_25.observe(sq_boss, "sq_boss", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_cosmo_m6_rasputin: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending():
            if idle_after([sq_minions_init_thrall, sq_minions_init_thrall_1, sq_minions_init_thrall_2, sq_minions_init_thrall_4, sq_minions_wizard3, sq_minions_a3, sq_minions_b3, sq_minions_c3, sq_minions_d3, sq_minions_a3_1, sq_minions_c3_1, sq_minions_wizard2, sq_minions_wizard4, sq_minions_a2, sq_minions_a4, sq_minions_b2, sq_minions_b4, sq_minions_c2, sq_minions_c4, sq_minions_d2, sq_minions_d4, sq_minions_a2_1, sq_minions_a4_1, sq_minions_c2_1, sq_minions_c4_1, sq_boss], []) > 0:
                cw_0.give_up("sq_minions_init_thrall", sq_minions_init_thrall, false)
                cw_1.give_up("sq_minions_init_thrall_1", sq_minions_init_thrall_1, false)
                cw_2.give_up("sq_minions_init_thrall_2", sq_minions_init_thrall_2, false)
                cw_3.give_up("sq_minions_init_thrall_4", sq_minions_init_thrall_4, false)
                cw_4.give_up("sq_minions_wizard3", sq_minions_wizard3, false)
                cw_5.give_up("sq_minions_a3", sq_minions_a3, false)
                cw_6.give_up("sq_minions_b3", sq_minions_b3, false)
                cw_7.give_up("sq_minions_c3", sq_minions_c3, false)
                cw_8.give_up("sq_minions_d3", sq_minions_d3, false)
                cw_9.give_up("sq_minions_a3_1", sq_minions_a3_1, false)
                cw_10.give_up("sq_minions_c3_1", sq_minions_c3_1, false)
                cw_11.give_up("sq_minions_wizard2", sq_minions_wizard2, false)
                cw_12.give_up("sq_minions_wizard4", sq_minions_wizard4, false)
                cw_13.give_up("sq_minions_a2", sq_minions_a2, false)
                cw_14.give_up("sq_minions_a4", sq_minions_a4, false)
                cw_15.give_up("sq_minions_b2", sq_minions_b2, false)
                cw_16.give_up("sq_minions_b4", sq_minions_b4, false)
                cw_17.give_up("sq_minions_c2", sq_minions_c2, false)
                cw_18.give_up("sq_minions_c4", sq_minions_c4, false)
                cw_19.give_up("sq_minions_d2", sq_minions_d2, false)
                cw_20.give_up("sq_minions_d4", sq_minions_d4, false)
                cw_21.give_up("sq_minions_a2_1", sq_minions_a2_1, false)
                cw_22.give_up("sq_minions_a4_1", sq_minions_a4_1, false)
                cw_23.give_up("sq_minions_c2_1", sq_minions_c2_1, false)
                cw_24.give_up("sq_minions_c4_1", sq_minions_c4_1, false)
            elif (cw_0.met(sq_minions_init_thrall) or cw_1.met(sq_minions_init_thrall_1) or cw_2.met(sq_minions_init_thrall_2) or cw_3.met(sq_minions_init_thrall_4) or cw_4.met(sq_minions_wizard3) or cw_5.met(sq_minions_a3) or cw_6.met(sq_minions_b3) or cw_7.met(sq_minions_c3) or cw_8.met(sq_minions_d3) or cw_9.met(sq_minions_a3_1) or cw_10.met(sq_minions_c3_1) or cw_11.met(sq_minions_wizard2) or cw_12.met(sq_minions_wizard4) or cw_13.met(sq_minions_a2) or cw_14.met(sq_minions_a4) or cw_15.met(sq_minions_b2) or cw_16.met(sq_minions_b4) or cw_17.met(sq_minions_c2) or cw_18.met(sq_minions_c4) or cw_19.met(sq_minions_d2) or cw_20.met(sq_minions_d4) or cw_21.met(sq_minions_a2_1) or cw_22.met(sq_minions_a4_1) or cw_23.met(sq_minions_c2_1) or cw_24.met(sq_minions_c4_1)) and fight_quiet([sq_minions_init_thrall, sq_minions_init_thrall_1, sq_minions_init_thrall_2, sq_minions_init_thrall_4, sq_minions_wizard3, sq_minions_a3, sq_minions_b3, sq_minions_c3, sq_minions_d3, sq_minions_a3_1, sq_minions_c3_1, sq_minions_wizard2, sq_minions_wizard4, sq_minions_a2, sq_minions_a4, sq_minions_b2, sq_minions_b4, sq_minions_c2, sq_minions_c4, sq_minions_d2, sq_minions_d4, sq_minions_a2_1, sq_minions_a4_1, sq_minions_c2_1, sq_minions_c4_1, sq_boss]):
                cw_0.leave_out("sq_minions_init_thrall", sq_minions_init_thrall)
                cw_1.leave_out("sq_minions_init_thrall_1", sq_minions_init_thrall_1)
                cw_2.leave_out("sq_minions_init_thrall_2", sq_minions_init_thrall_2)
                cw_3.leave_out("sq_minions_init_thrall_4", sq_minions_init_thrall_4)
                cw_4.leave_out("sq_minions_wizard3", sq_minions_wizard3)
                cw_5.leave_out("sq_minions_a3", sq_minions_a3)
                cw_6.leave_out("sq_minions_b3", sq_minions_b3)
                cw_7.leave_out("sq_minions_c3", sq_minions_c3)
                cw_8.leave_out("sq_minions_d3", sq_minions_d3)
                cw_9.leave_out("sq_minions_a3_1", sq_minions_a3_1)
                cw_10.leave_out("sq_minions_c3_1", sq_minions_c3_1)
                cw_11.leave_out("sq_minions_wizard2", sq_minions_wizard2)
                cw_12.leave_out("sq_minions_wizard4", sq_minions_wizard4)
                cw_13.leave_out("sq_minions_a2", sq_minions_a2)
                cw_14.leave_out("sq_minions_a4", sq_minions_a4)
                cw_15.leave_out("sq_minions_b2", sq_minions_b2)
                cw_16.leave_out("sq_minions_b4", sq_minions_b4)
                cw_17.leave_out("sq_minions_c2", sq_minions_c2)
                cw_18.leave_out("sq_minions_c4", sq_minions_c4)
                cw_19.leave_out("sq_minions_d2", sq_minions_d2)
                cw_20.leave_out("sq_minions_d4", sq_minions_d4)
                cw_21.leave_out("sq_minions_a2_1", sq_minions_a2_1)
                cw_22.leave_out("sq_minions_a4_1", sq_minions_a4_1)
                cw_23.leave_out("sq_minions_c2_1", sq_minions_c2_1)
                cw_24.leave_out("sq_minions_c4_1", sq_minions_c4_1)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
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
    if sq == sq_minions_init_thrall:
        return cw_0.still_for()
    if sq == sq_minions_init_thrall_1:
        return cw_1.still_for()
    if sq == sq_minions_init_thrall_2:
        return cw_2.still_for()
    if sq == sq_minions_init_thrall_4:
        return cw_3.still_for()
    if sq == sq_minions_wizard3:
        return cw_4.still_for()
    if sq == sq_minions_a3:
        return cw_5.still_for()
    if sq == sq_minions_b3:
        return cw_6.still_for()
    if sq == sq_minions_c3:
        return cw_7.still_for()
    if sq == sq_minions_d3:
        return cw_8.still_for()
    if sq == sq_minions_a3_1:
        return cw_9.still_for()
    if sq == sq_minions_c3_1:
        return cw_10.still_for()
    if sq == sq_minions_wizard2:
        return cw_11.still_for()
    if sq == sq_minions_wizard4:
        return cw_12.still_for()
    if sq == sq_minions_a2:
        return cw_13.still_for()
    if sq == sq_minions_a4:
        return cw_14.still_for()
    if sq == sq_minions_b2:
        return cw_15.still_for()
    if sq == sq_minions_b4:
        return cw_16.still_for()
    if sq == sq_minions_c2:
        return cw_17.still_for()
    if sq == sq_minions_c4:
        return cw_18.still_for()
    if sq == sq_minions_d2:
        return cw_19.still_for()
    if sq == sq_minions_d4:
        return cw_20.still_for()
    if sq == sq_minions_a2_1:
        return cw_21.still_for()
    if sq == sq_minions_a4_1:
        return cw_22.still_for()
    if sq == sq_minions_c2_1:
        return cw_23.still_for()
    if sq == sq_minions_c4_1:
        return cw_24.still_for()
    if sq == sq_boss:
        return cw_25.still_for()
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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_door_minions02.set_device_position(1)
    o_door_minions01.set_device_position(1)

# the console the party uses before the fight
def arm_console():
    sp_placement_console.arm()

def console_used():
    return sp_placement_console.used()

def console_disarm():
    sp_placement_console.disarm()

# 0.5 during the fight, 1 after it (open_recorded_3): both recorded, the moment of the first is ours
def alarm_lights():
    o_core_lights.set_device_position(0.5)

def begin_boss():
    sc_boss.wake()

script sc_boss():
    sq_omnigul.set_objective(obj_rasputin_m6)
    sq_omnigul.set_task("0x12D2AD5E")
    sq_omnigul.place()
    sleep(7)
    sq_minions_init_thrall.set_objective(obj_rasputin_m6)
    sq_minions_init_thrall.set_task("0xDC2B158A")
    carry_mark(sq_minions_init_thrall)
    sq_minions_init_thrall.place()
    sq_minions_init_thrall_1.set_objective(obj_rasputin_m6)
    sq_minions_init_thrall_1.set_task("0xDC2B158A")
    carry_mark(sq_minions_init_thrall_1)
    sq_minions_init_thrall_1.place()
    sq_minions_init_thrall_2.set_objective(obj_rasputin_m6)
    sq_minions_init_thrall_2.set_task("0xDC2B158A")
    carry_mark(sq_minions_init_thrall_2)
    sq_minions_init_thrall_2.place()
    sq_minions_init_thrall_4.set_objective(obj_rasputin_m6)
    sq_minions_init_thrall_4.set_task("0xDC2B158A")
    carry_mark(sq_minions_init_thrall_4)
    sq_minions_init_thrall_4.place()
    sleep_until_timeout(squads_dead([sq_minions_init_thrall, sq_minions_init_thrall_1, sq_minions_init_thrall_2, sq_minions_init_thrall_4], []), 120)
    sleep(2.6)
    # she leaves as the first Thrall are down; killed first, the fight goes on the same
    sq_omnigul.remove()
    of_omnigul_invulnerable.clear()
    of_omnigul_invulnerable.add(sq_omnigul_watch)
    ho_invulnerable.set_filter(of_omnigul_invulnerable)
    sq_omnigul_watch.set_objective(obj_rasputin_m6)
    sq_omnigul_watch.set_task("0x43AB5FF2")
    sq_omnigul_watch.place()
    sleep(13.8)
    sq_minions_wizard3.set_objective(obj_rasputin_m6)
    sq_minions_wizard3.set_task("0xDC2B158A")
    carry_mark(sq_minions_wizard3)
    sq_minions_wizard3.place()
    sq_minions_a3.set_objective(obj_rasputin_m6)
    sq_minions_a3.set_task("0xDC2B158A")
    carry_mark(sq_minions_a3)
    sq_minions_a3.place()
    sq_minions_b3.set_objective(obj_rasputin_m6)
    sq_minions_b3.set_task("0xDC2B158A")
    carry_mark(sq_minions_b3)
    sq_minions_b3.place()
    sq_minions_c3.set_objective(obj_rasputin_m6)
    sq_minions_c3.set_task("0xDC2B158A")
    carry_mark(sq_minions_c3)
    sq_minions_c3.place()
    sq_minions_d3.set_objective(obj_rasputin_m6)
    sq_minions_d3.set_task("0xDC2B158A")
    carry_mark(sq_minions_d3)
    sq_minions_d3.place()
    sq_minions_a3_1.set_objective(obj_rasputin_m6)
    sq_minions_a3_1.set_task("0xDC2B158A")
    carry_mark(sq_minions_a3_1)
    sq_minions_a3_1.place()
    sq_minions_c3_1.set_objective(obj_rasputin_m6)
    sq_minions_c3_1.set_task("0xDC2B158A")
    carry_mark(sq_minions_c3_1)
    sq_minions_c3_1.place()
    # the next wave comes once this one is down, or on the recording's clock
    sleep_until_timeout(squads_dead([sq_minions_wizard3, sq_minions_a3, sq_minions_b3, sq_minions_c3, sq_minions_d3, sq_minions_a3_1, sq_minions_c3_1], []), 31)
    sleep(4.9)
    sq_minions_wizard2.set_objective(obj_rasputin_m6)
    sq_minions_wizard2.set_task("0xDC2B158A")
    carry_mark(sq_minions_wizard2)
    sq_minions_wizard2.place()
    sq_minions_wizard4.set_objective(obj_rasputin_m6)
    sq_minions_wizard4.set_task("0xDC2B158A")
    carry_mark(sq_minions_wizard4)
    sq_minions_wizard4.place()
    sq_minions_a2.set_objective(obj_rasputin_m6)
    sq_minions_a2.set_task("0xDC2B158A")
    carry_mark(sq_minions_a2)
    sq_minions_a2.place()
    sq_minions_a4.set_objective(obj_rasputin_m6)
    sq_minions_a4.set_task("0xDC2B158A")
    carry_mark(sq_minions_a4)
    sq_minions_a4.place()
    sq_minions_b2.set_objective(obj_rasputin_m6)
    sq_minions_b2.set_task("0xDC2B158A")
    carry_mark(sq_minions_b2)
    sq_minions_b2.place()
    sq_minions_b4.set_objective(obj_rasputin_m6)
    sq_minions_b4.set_task("0xDC2B158A")
    carry_mark(sq_minions_b4)
    sq_minions_b4.place()
    sq_minions_c2.set_objective(obj_rasputin_m6)
    sq_minions_c2.set_task("0xDC2B158A")
    carry_mark(sq_minions_c2)
    sq_minions_c2.place()
    sq_minions_c4.set_objective(obj_rasputin_m6)
    sq_minions_c4.set_task("0xDC2B158A")
    carry_mark(sq_minions_c4)
    sq_minions_c4.place()
    sq_minions_d2.set_objective(obj_rasputin_m6)
    sq_minions_d2.set_task("0xDC2B158A")
    carry_mark(sq_minions_d2)
    sq_minions_d2.place()
    sq_minions_d4.set_objective(obj_rasputin_m6)
    sq_minions_d4.set_task("0xDC2B158A")
    carry_mark(sq_minions_d4)
    sq_minions_d4.place()
    sq_minions_a2_1.set_objective(obj_rasputin_m6)
    sq_minions_a2_1.set_task("0xDC2B158A")
    carry_mark(sq_minions_a2_1)
    sq_minions_a2_1.place()
    sq_minions_a4_1.set_objective(obj_rasputin_m6)
    sq_minions_a4_1.set_task("0xDC2B158A")
    carry_mark(sq_minions_a4_1)
    sq_minions_a4_1.place()
    sq_minions_c2_1.set_objective(obj_rasputin_m6)
    sq_minions_c2_1.set_task("0xDC2B158A")
    carry_mark(sq_minions_c2_1)
    sq_minions_c2_1.place()
    sq_minions_c4_1.set_objective(obj_rasputin_m6)
    sq_minions_c4_1.set_task("0xDC2B158A")
    carry_mark(sq_minions_c4_1)
    sq_minions_c4_1.place()
    sleep_until_timeout(squads_dead([sq_minions_wizard2, sq_minions_wizard4, sq_minions_a2, sq_minions_a4, sq_minions_b2, sq_minions_b4, sq_minions_c2, sq_minions_c4, sq_minions_d2, sq_minions_d4, sq_minions_a2_1, sq_minions_a4_1, sq_minions_c2_1, sq_minions_c4_1], []), 106)
    sleep(4)
    sq_boss.set_objective(obj_rasputin_ogre)
    sq_boss.set_task("0xCE573CC0")
    carry_mark(sq_boss)
    sq_boss.place()
    sleep(11.7)
    sq_ogre_minions_r0.set_objective(obj_rasputin_ogre)
    sq_ogre_minions_r0.set_task("0xE816F049")
    sq_ogre_minions_r0.place()
    sq_ogre_minions_r1.set_objective(obj_rasputin_ogre)
    sq_ogre_minions_r1.set_task("0xE816F049")
    sq_ogre_minions_r1.place()
    sq_ogre_minions_r2.set_objective(obj_rasputin_ogre)
    sq_ogre_minions_r2.set_task("0xE816F049")
    sq_ogre_minions_r2.place()
    sq_ogre_minions_r3.set_objective(obj_rasputin_ogre)
    sq_ogre_minions_r3.set_task("0xE816F049")
    sq_ogre_minions_r3.place()
    sq_ogre_minions_r4.set_objective(obj_rasputin_ogre)
    sq_ogre_minions_r4.set_task("0xE816F049")
    sq_ogre_minions_r4.place()
    sq_ogre_minions_r5.set_objective(obj_rasputin_ogre)
    sq_ogre_minions_r5.set_task("0xE816F049")
    sq_ogre_minions_r5.place()
    sq_ogre_minions_r6.set_objective(obj_rasputin_ogre)
    sq_ogre_minions_r6.set_task("0xE816F049")
    sq_ogre_minions_r6.place()
    sleep_until(squads_dead([sq_boss], []))
    ho_invulnerable.clear_filter()
    sq_omnigul_watch.remove()
    for sq in [sq_minions_init_thrall, sq_minions_init_thrall_1, sq_minions_init_thrall_2, sq_minions_init_thrall_4, sq_minions_wizard3, sq_minions_a3, sq_minions_b3, sq_minions_c3, sq_minions_d3, sq_minions_a3_1, sq_minions_c3_1, sq_minions_wizard2, sq_minions_wizard4, sq_minions_a2, sq_minions_a4, sq_minions_b2, sq_minions_b4, sq_minions_c2, sq_minions_c4, sq_minions_d2, sq_minions_d4, sq_minions_a2_1, sq_minions_a4_1, sq_minions_c2_1, sq_minions_c4_1, sq_ogre_minions_r0, sq_ogre_minions_r1, sq_ogre_minions_r2, sq_ogre_minions_r3, sq_ogre_minions_r4, sq_ogre_minions_r5, sq_ogre_minions_r6]:
        sq.kill()
    boss_done = true

def boss_cleared():
    return boss_done

# recorded opening orders: made as the phase starts, opened at the step below
def make_recorded_3():
    o_core_lights.create()

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this step) is ours
def open_recorded_3():
    o_core_lights.set_device_position(1)

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    o_door_minions01.create()
    o_door_minions01.set_device_position(1)
    o_door_minions02.create()
    o_door_minions02.set_device_position(1)

@startup()
script sc_area():
    make_area()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_boss.was_reported_alive())
    seq_ogre_announce.cue_start()

@startup()
script seq_cue_2():
    sleep_until(sq_omnigul.was_reported_alive())
    sleep(2.3)
    bundle_ef78ad7a.seq_dialog_rasputin_hive.cue_start()

@startup()
script seq_cue_3():
    sleep_until(o_core_lights.get_device_position() == 0.5)
    sleep(1.5)
    bundle_ef78ad7a.seq_dialog_rasputin_activate_controls.cue_start()

@startup()
script seq_cue_4():
    sleep_until(o_core_lights.get_device_position() == 1)
    sleep(5.9)
    bundle_ef78ad7a.seq_dialog_rasputin_outro.cue_start()
# end of recorded sequences
