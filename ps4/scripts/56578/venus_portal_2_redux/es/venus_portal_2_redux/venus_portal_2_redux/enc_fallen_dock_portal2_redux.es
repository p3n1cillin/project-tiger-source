# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\venus_portal_2_redux\venus_portal_2_redux\enc_fallen_dock_portal2_redux.es
#
# The dock: the encounter of phase_dock_objective1_redux and phase_dock_defend, in the
# bundle enc_fallen_dock_portal2_redux (slice set 48). Two Fallen squads, five Vex squads,
# three waves (a minotaur and goblins; goblins, hobgoblins and snipers; a hydra and
# harpies), a second tier (hobgoblins and a hydra), four cloud squads (each with a
# cloud member), the door terminal (pf_door_terminal) and the engagement monitor.
# The reworked world adds Taken squads and Fallen faction variants (_taken, _fallen
# names per wave); both are played with the base squads (rows still exist for the
# base ones; which the rework dropped is not known). Vex tokens, skiffs and the
# cheese volume are not written. The order is ours. Not written: the AI objective,
# the squad groups (the rows list no children), the engagement volume's use beyond
# starting the waves, the two kill volumes and the twenty props.

@activity_bundle("enc_fallen_dock_portal2_redux")
venus_portal_2_redux_door pf_door_terminal
bool clear_done = false
encounter_handle enc_variants
object o_taken_area_effect
bool defend_done = false
squad sq_taken01
squad sq_taken02
squad sq_taken_top
squad sq_taken_snipers
squad sq_wave01_taken_anchor
squad sq_wave01_taken_fodder01
squad sq_wave01_taken_fodder02
squad sq_wave02_taken_anchor
squad sq_wave02_taken_fodder01
squad sq_wave02_taken_fodder02
squad sq_wave02_taken_snipers
squad sq_wave03_taken_anchor
squad sq_wave03_taken_fodder01
squad sq_wave03_taken_fodder02
squad sq_wave01_taken_tier2
squad sq_wave03_taken_tier2
squad sq_wave03_taken_turret01
squad sq_wave03_taken_turret02
squad sq_wave01_fallen_anchor
squad sq_wave01_fallen_fodder01
squad sq_wave01_fallen_fodder02
squad sq_wave02_fallen_anchor
squad sq_wave02_fallen_fodder01
squad sq_wave02_fallen_fodder02
squad sq_wave02_fallen_snipers
squad sq_wave03_fallen_anchor
squad sq_wave03_fallen_fodder01
squad sq_wave03_fallen_fodder02
squad sq_wave01_fallen_tier2
squad sq_wave03_fallen_tier2
squad sq_fallen01
squad sq_fallen02
squad sq_vex01
squad sq_vex02
squad sq_vex_top
squad sq_vex_snipers
trigger_volume tv_engagement
player_monitor pm_engagement bind(tv_engagement)
squad sq_wave01_minotaur
squad sq_wave01_goblins01
squad sq_wave01_goblins02
squad sq_cloud01
squad sq_cloud02
squad sq_wave02_goblins01
squad sq_wave02_goblins02
squad sq_wave02_hobgoblins
squad sq_wave02_snipers
squad sq_cloud03
squad sq_wave03_hydra
squad sq_wave03_harpies01
squad sq_wave03_harpies02
squad sq_cloud04
squad sq_tier2_hobgoblins
squad sq_tier2_hydra
venus_portal_2_redux_squadwait cw_0
venus_portal_2_redux_squadwait cw_1
venus_portal_2_redux_squadwait cw_2
venus_portal_2_redux_squadwait cw_3
venus_portal_2_redux_squadwait cw_4
venus_portal_2_redux_squadwait cw_5
venus_portal_2_redux_squadwait cw_6
venus_portal_2_redux_squadwait cw_7
venus_portal_2_redux_squadwait cw_8
venus_portal_2_redux_squadwait cw_9
venus_portal_2_redux_squadwait cw_10
venus_portal_2_redux_squadwait cw_11
venus_portal_2_redux_squadwait cw_12
venus_portal_2_redux_squadwait cw_13
venus_portal_2_redux_squadwait cw_14
venus_portal_2_redux_squadwait cw_15
venus_portal_2_redux_squadwait cw_16
venus_portal_2_redux_squadwait cw_17
venus_portal_2_redux_squadwait cw_18
venus_portal_2_redux_squadwait cw_19
venus_portal_2_redux_squadwait cw_20
venus_portal_2_redux_squadwait cw_21
venus_portal_2_redux_squadwait cw_22
venus_portal_2_redux_squadwait cw_23
venus_portal_2_redux_squadwait cw_24
venus_portal_2_redux_squadwait cw_25
venus_portal_2_redux_squadwait cw_26
venus_portal_2_redux_squadwait cw_27
venus_portal_2_redux_squadwait cw_28
venus_portal_2_redux_squadwait cw_32
venus_portal_2_redux_squadwait cw_33
venus_portal_2_redux_squadwait cw_34
venus_portal_2_redux_squadwait cw_35
venus_portal_2_redux_squadwait cw_36
venus_portal_2_redux_squadwait cw_37
venus_portal_2_redux_squadwait cw_38
venus_portal_2_redux_squadwait cw_39
venus_portal_2_redux_squadwait cw_40
venus_portal_2_redux_squadwait cw_41
venus_portal_2_redux_squadwait cw_42
venus_portal_2_redux_squadwait cw_43
venus_portal_2_redux_squadwait cw_44
venus_portal_2_redux_squadwait cw_45
venus_portal_2_redux_squadwait cw_46
venus_portal_2_redux_squadwait cw_47
encounter_handle bundle_da38da7b  # recorded sequences

# The wait on a squad (ours, see venus_portal_2_redux_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen01:
        cw_0.mark()
    if sq == sq_fallen02:
        cw_1.mark()
    if sq == sq_vex01:
        cw_2.mark()
    if sq == sq_vex02:
        cw_3.mark()
    if sq == sq_vex_top:
        cw_4.mark()
    if sq == sq_vex_snipers:
        cw_5.mark()
    if sq == sq_taken01:
        cw_6.mark()
    if sq == sq_taken02:
        cw_7.mark()
    if sq == sq_taken_top:
        cw_8.mark()
    if sq == sq_taken_snipers:
        cw_9.mark()
    if sq == sq_wave01_minotaur:
        cw_10.mark()
    if sq == sq_wave01_goblins01:
        cw_11.mark()
    if sq == sq_wave01_goblins02:
        cw_12.mark()
    if sq == sq_wave01_taken_anchor:
        cw_13.mark()
    if sq == sq_wave01_taken_fodder01:
        cw_14.mark()
    if sq == sq_wave01_taken_fodder02:
        cw_15.mark()
    if sq == sq_wave01_taken_tier2:
        cw_16.mark()
    if sq == sq_wave01_fallen_anchor:
        cw_17.mark()
    if sq == sq_wave01_fallen_fodder01:
        cw_18.mark()
    if sq == sq_wave01_fallen_fodder02:
        cw_19.mark()
    if sq == sq_wave01_fallen_tier2:
        cw_20.mark()
    if sq == sq_wave02_goblins01:
        cw_21.mark()
    if sq == sq_wave02_goblins02:
        cw_22.mark()
    if sq == sq_wave02_hobgoblins:
        cw_23.mark()
    if sq == sq_wave02_snipers:
        cw_24.mark()
    if sq == sq_wave02_taken_anchor:
        cw_25.mark()
    if sq == sq_wave02_taken_fodder01:
        cw_26.mark()
    if sq == sq_wave02_taken_fodder02:
        cw_27.mark()
    if sq == sq_wave02_taken_snipers:
        cw_28.mark()
    if sq == sq_wave02_fallen_snipers:
        cw_32.mark()
    if sq == sq_wave03_hydra:
        cw_33.mark()
    if sq == sq_wave03_harpies01:
        cw_34.mark()
    if sq == sq_wave03_harpies02:
        cw_35.mark()
    if sq == sq_wave03_taken_anchor:
        cw_36.mark()
    if sq == sq_wave03_taken_fodder01:
        cw_37.mark()
    if sq == sq_wave03_taken_fodder02:
        cw_38.mark()
    if sq == sq_wave03_taken_tier2:
        cw_39.mark()
    if sq == sq_wave03_taken_turret01:
        cw_40.mark()
    if sq == sq_wave03_taken_turret02:
        cw_41.mark()
    if sq == sq_wave03_fallen_anchor:
        cw_42.mark()
    if sq == sq_wave03_fallen_fodder01:
        cw_43.mark()
    if sq == sq_wave03_fallen_fodder02:
        cw_44.mark()
    if sq == sq_wave03_fallen_tier2:
        cw_45.mark()
    if sq == sq_tier2_hobgoblins:
        cw_46.mark()
    if sq == sq_tier2_hydra:
        cw_47.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen01:
        return cw_0.gone(sq_fallen01, "sq_fallen01", false, "")
    if sq == sq_fallen02:
        return cw_1.gone(sq_fallen02, "sq_fallen02", false, "")
    if sq == sq_vex01:
        return cw_2.gone(sq_vex01, "sq_vex01", false, "")
    if sq == sq_vex02:
        return cw_3.gone(sq_vex02, "sq_vex02", false, "")
    if sq == sq_vex_top:
        return cw_4.gone(sq_vex_top, "sq_vex_top", false, "")
    if sq == sq_vex_snipers:
        return cw_5.gone(sq_vex_snipers, "sq_vex_snipers", false, "")
    if sq == sq_taken01:
        return cw_6.gone(sq_taken01, "sq_taken01", false, "")
    if sq == sq_taken02:
        return cw_7.gone(sq_taken02, "sq_taken02", false, "")
    if sq == sq_taken_top:
        return cw_8.gone(sq_taken_top, "sq_taken_top", false, "")
    if sq == sq_taken_snipers:
        return cw_9.gone(sq_taken_snipers, "sq_taken_snipers", false, "")
    if sq == sq_wave01_minotaur:
        return cw_10.gone(sq_wave01_minotaur, "sq_wave01_minotaur", false, "")
    if sq == sq_wave01_goblins01:
        return cw_11.gone(sq_wave01_goblins01, "sq_wave01_goblins01", false, "")
    if sq == sq_wave01_goblins02:
        return cw_12.gone(sq_wave01_goblins02, "sq_wave01_goblins02", false, "")
    if sq == sq_wave01_taken_anchor:
        return cw_13.gone(sq_wave01_taken_anchor, "sq_wave01_taken_anchor", false, "")
    if sq == sq_wave01_taken_fodder01:
        return cw_14.gone(sq_wave01_taken_fodder01, "sq_wave01_taken_fodder01", false, "")
    if sq == sq_wave01_taken_fodder02:
        return cw_15.gone(sq_wave01_taken_fodder02, "sq_wave01_taken_fodder02", false, "")
    if sq == sq_wave01_taken_tier2:
        return cw_16.gone(sq_wave01_taken_tier2, "sq_wave01_taken_tier2", false, "")
    if sq == sq_wave01_fallen_anchor:
        return cw_17.gone(sq_wave01_fallen_anchor, "sq_wave01_fallen_anchor", false, "")
    if sq == sq_wave01_fallen_fodder01:
        return cw_18.gone(sq_wave01_fallen_fodder01, "sq_wave01_fallen_fodder01", false, "")
    if sq == sq_wave01_fallen_fodder02:
        return cw_19.gone(sq_wave01_fallen_fodder02, "sq_wave01_fallen_fodder02", false, "")
    if sq == sq_wave01_fallen_tier2:
        return cw_20.gone(sq_wave01_fallen_tier2, "sq_wave01_fallen_tier2", false, "")
    if sq == sq_wave02_goblins01:
        return cw_21.gone(sq_wave02_goblins01, "sq_wave02_goblins01", false, "")
    if sq == sq_wave02_goblins02:
        return cw_22.gone(sq_wave02_goblins02, "sq_wave02_goblins02", false, "")
    if sq == sq_wave02_hobgoblins:
        return cw_23.gone(sq_wave02_hobgoblins, "sq_wave02_hobgoblins", false, "")
    if sq == sq_wave02_snipers:
        return cw_24.gone(sq_wave02_snipers, "sq_wave02_snipers", false, "")
    if sq == sq_wave02_taken_anchor:
        return cw_25.gone(sq_wave02_taken_anchor, "sq_wave02_taken_anchor", false, "")
    if sq == sq_wave02_taken_fodder01:
        return cw_26.gone(sq_wave02_taken_fodder01, "sq_wave02_taken_fodder01", false, "")
    if sq == sq_wave02_taken_fodder02:
        return cw_27.gone(sq_wave02_taken_fodder02, "sq_wave02_taken_fodder02", false, "")
    if sq == sq_wave02_taken_snipers:
        return cw_28.gone(sq_wave02_taken_snipers, "sq_wave02_taken_snipers", false, "")
    if sq == sq_wave02_fallen_snipers:
        return cw_32.gone(sq_wave02_fallen_snipers, "sq_wave02_fallen_snipers", false, "")
    if sq == sq_wave03_hydra:
        return cw_33.gone(sq_wave03_hydra, "sq_wave03_hydra", false, "")
    if sq == sq_wave03_harpies01:
        return cw_34.gone(sq_wave03_harpies01, "sq_wave03_harpies01", false, "")
    if sq == sq_wave03_harpies02:
        return cw_35.gone(sq_wave03_harpies02, "sq_wave03_harpies02", false, "")
    if sq == sq_wave03_taken_anchor:
        return cw_36.gone(sq_wave03_taken_anchor, "sq_wave03_taken_anchor", false, "")
    if sq == sq_wave03_taken_fodder01:
        return cw_37.gone(sq_wave03_taken_fodder01, "sq_wave03_taken_fodder01", false, "")
    if sq == sq_wave03_taken_fodder02:
        return cw_38.gone(sq_wave03_taken_fodder02, "sq_wave03_taken_fodder02", false, "")
    if sq == sq_wave03_taken_tier2:
        return cw_39.gone(sq_wave03_taken_tier2, "sq_wave03_taken_tier2", false, "")
    if sq == sq_wave03_taken_turret01:
        return cw_40.gone(sq_wave03_taken_turret01, "sq_wave03_taken_turret01", false, "")
    if sq == sq_wave03_taken_turret02:
        return cw_41.gone(sq_wave03_taken_turret02, "sq_wave03_taken_turret02", false, "")
    if sq == sq_wave03_fallen_anchor:
        return cw_42.gone(sq_wave03_fallen_anchor, "sq_wave03_fallen_anchor", false, "")
    if sq == sq_wave03_fallen_fodder01:
        return cw_43.gone(sq_wave03_fallen_fodder01, "sq_wave03_fallen_fodder01", false, "")
    if sq == sq_wave03_fallen_fodder02:
        return cw_44.gone(sq_wave03_fallen_fodder02, "sq_wave03_fallen_fodder02", false, "")
    if sq == sq_wave03_fallen_tier2:
        return cw_45.gone(sq_wave03_fallen_tier2, "sq_wave03_fallen_tier2", false, "")
    if sq == sq_tier2_hobgoblins:
        return cw_46.gone(sq_tier2_hobgoblins, "sq_tier2_hobgoblins", false, "")
    if sq == sq_tier2_hydra:
        return cw_47.gone(sq_tier2_hydra, "sq_tier2_hydra", false, "")
    return sq.alive_count() == 0

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_vex_top:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_taken_top:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_minotaur:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_goblins01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_goblins02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_taken_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_taken_fodder01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_taken_fodder02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_taken_tier2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_fallen_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_fallen_fodder01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_fallen_fodder02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave01_fallen_tier2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave02_goblins01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave02_goblins02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave02_hobgoblins:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave02_taken_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave02_taken_fodder01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave02_taken_fodder02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_hydra:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_harpies01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_harpies02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_taken_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_taken_fodder01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_taken_fodder02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_taken_tier2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_taken_turret01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_taken_turret02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_fallen_anchor:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_fallen_fodder01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_fallen_fodder02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave03_fallen_tier2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_tier2_hobgoblins:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_tier2_hydra:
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
    if sq == sq_fallen01:
        return cw_0.still_for()
    if sq == sq_fallen02:
        return cw_1.still_for()
    if sq == sq_vex01:
        return cw_2.still_for()
    if sq == sq_vex02:
        return cw_3.still_for()
    if sq == sq_vex_top:
        return cw_4.still_for()
    if sq == sq_vex_snipers:
        return cw_5.still_for()
    if sq == sq_taken01:
        return cw_6.still_for()
    if sq == sq_taken02:
        return cw_7.still_for()
    if sq == sq_taken_top:
        return cw_8.still_for()
    if sq == sq_taken_snipers:
        return cw_9.still_for()
    if sq == sq_wave01_minotaur:
        return cw_10.still_for()
    if sq == sq_wave01_goblins01:
        return cw_11.still_for()
    if sq == sq_wave01_goblins02:
        return cw_12.still_for()
    if sq == sq_wave01_taken_anchor:
        return cw_13.still_for()
    if sq == sq_wave01_taken_fodder01:
        return cw_14.still_for()
    if sq == sq_wave01_taken_fodder02:
        return cw_15.still_for()
    if sq == sq_wave01_taken_tier2:
        return cw_16.still_for()
    if sq == sq_wave01_fallen_anchor:
        return cw_17.still_for()
    if sq == sq_wave01_fallen_fodder01:
        return cw_18.still_for()
    if sq == sq_wave01_fallen_fodder02:
        return cw_19.still_for()
    if sq == sq_wave01_fallen_tier2:
        return cw_20.still_for()
    if sq == sq_wave02_goblins01:
        return cw_21.still_for()
    if sq == sq_wave02_goblins02:
        return cw_22.still_for()
    if sq == sq_wave02_hobgoblins:
        return cw_23.still_for()
    if sq == sq_wave02_snipers:
        return cw_24.still_for()
    if sq == sq_wave02_taken_anchor:
        return cw_25.still_for()
    if sq == sq_wave02_taken_fodder01:
        return cw_26.still_for()
    if sq == sq_wave02_taken_fodder02:
        return cw_27.still_for()
    if sq == sq_wave02_taken_snipers:
        return cw_28.still_for()
    if sq == sq_wave02_fallen_snipers:
        return cw_32.still_for()
    if sq == sq_wave03_hydra:
        return cw_33.still_for()
    if sq == sq_wave03_harpies01:
        return cw_34.still_for()
    if sq == sq_wave03_harpies02:
        return cw_35.still_for()
    if sq == sq_wave03_taken_anchor:
        return cw_36.still_for()
    if sq == sq_wave03_taken_fodder01:
        return cw_37.still_for()
    if sq == sq_wave03_taken_fodder02:
        return cw_38.still_for()
    if sq == sq_wave03_taken_tier2:
        return cw_39.still_for()
    if sq == sq_wave03_taken_turret01:
        return cw_40.still_for()
    if sq == sq_wave03_taken_turret02:
        return cw_41.still_for()
    if sq == sq_wave03_fallen_anchor:
        return cw_42.still_for()
    if sq == sq_wave03_fallen_fodder01:
        return cw_43.still_for()
    if sq == sq_wave03_fallen_fodder02:
        return cw_44.still_for()
    if sq == sq_wave03_fallen_tier2:
        return cw_45.still_for()
    if sq == sq_tier2_hobgoblins:
        return cw_46.still_for()
    if sq == sq_tier2_hydra:
        return cw_47.still_for()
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
        held = cw_0.observe(sq_fallen01, "sq_fallen01", false, "") or held
        held = cw_1.observe(sq_fallen02, "sq_fallen02", false, "") or held
        held = cw_2.observe(sq_vex01, "sq_vex01", false, "") or held
        held = cw_3.observe(sq_vex02, "sq_vex02", false, "") or held
        held = cw_4.observe(sq_vex_top, "sq_vex_top", false, "") or held
        held = cw_5.observe(sq_vex_snipers, "sq_vex_snipers", false, "") or held
        held = cw_6.observe(sq_taken01, "sq_taken01", false, "") or held
        held = cw_7.observe(sq_taken02, "sq_taken02", false, "") or held
        held = cw_8.observe(sq_taken_top, "sq_taken_top", false, "") or held
        held = cw_9.observe(sq_taken_snipers, "sq_taken_snipers", false, "") or held
        held = cw_10.observe(sq_wave01_minotaur, "sq_wave01_minotaur", false, "") or held
        held = cw_11.observe(sq_wave01_goblins01, "sq_wave01_goblins01", false, "") or held
        held = cw_12.observe(sq_wave01_goblins02, "sq_wave01_goblins02", false, "") or held
        held = cw_13.observe(sq_wave01_taken_anchor, "sq_wave01_taken_anchor", false, "") or held
        held = cw_14.observe(sq_wave01_taken_fodder01, "sq_wave01_taken_fodder01", false, "") or held
        held = cw_15.observe(sq_wave01_taken_fodder02, "sq_wave01_taken_fodder02", false, "") or held
        held = cw_16.observe(sq_wave01_taken_tier2, "sq_wave01_taken_tier2", false, "") or held
        held = cw_17.observe(sq_wave01_fallen_anchor, "sq_wave01_fallen_anchor", false, "") or held
        held = cw_18.observe(sq_wave01_fallen_fodder01, "sq_wave01_fallen_fodder01", false, "") or held
        held = cw_19.observe(sq_wave01_fallen_fodder02, "sq_wave01_fallen_fodder02", false, "") or held
        held = cw_20.observe(sq_wave01_fallen_tier2, "sq_wave01_fallen_tier2", false, "") or held
        held = cw_21.observe(sq_wave02_goblins01, "sq_wave02_goblins01", false, "") or held
        held = cw_22.observe(sq_wave02_goblins02, "sq_wave02_goblins02", false, "") or held
        held = cw_23.observe(sq_wave02_hobgoblins, "sq_wave02_hobgoblins", false, "") or held
        held = cw_24.observe(sq_wave02_snipers, "sq_wave02_snipers", false, "") or held
        held = cw_25.observe(sq_wave02_taken_anchor, "sq_wave02_taken_anchor", false, "") or held
        held = cw_26.observe(sq_wave02_taken_fodder01, "sq_wave02_taken_fodder01", false, "") or held
        held = cw_27.observe(sq_wave02_taken_fodder02, "sq_wave02_taken_fodder02", false, "") or held
        held = cw_28.observe(sq_wave02_taken_snipers, "sq_wave02_taken_snipers", false, "") or held
        held = cw_32.observe(sq_wave02_fallen_snipers, "sq_wave02_fallen_snipers", false, "") or held
        held = cw_33.observe(sq_wave03_hydra, "sq_wave03_hydra", false, "") or held
        held = cw_34.observe(sq_wave03_harpies01, "sq_wave03_harpies01", false, "") or held
        held = cw_35.observe(sq_wave03_harpies02, "sq_wave03_harpies02", false, "") or held
        held = cw_36.observe(sq_wave03_taken_anchor, "sq_wave03_taken_anchor", false, "") or held
        held = cw_37.observe(sq_wave03_taken_fodder01, "sq_wave03_taken_fodder01", false, "") or held
        held = cw_38.observe(sq_wave03_taken_fodder02, "sq_wave03_taken_fodder02", false, "") or held
        held = cw_39.observe(sq_wave03_taken_tier2, "sq_wave03_taken_tier2", false, "") or held
        held = cw_40.observe(sq_wave03_taken_turret01, "sq_wave03_taken_turret01", false, "") or held
        held = cw_41.observe(sq_wave03_taken_turret02, "sq_wave03_taken_turret02", false, "") or held
        held = cw_42.observe(sq_wave03_fallen_anchor, "sq_wave03_fallen_anchor", false, "") or held
        held = cw_43.observe(sq_wave03_fallen_fodder01, "sq_wave03_fallen_fodder01", false, "") or held
        held = cw_44.observe(sq_wave03_fallen_fodder02, "sq_wave03_fallen_fodder02", false, "") or held
        held = cw_45.observe(sq_wave03_fallen_tier2, "sq_wave03_fallen_tier2", false, "") or held
        held = cw_46.observe(sq_tier2_hobgoblins, "sq_tier2_hobgoblins", false, "") or held
        held = cw_47.observe(sq_tier2_hydra, "sq_tier2_hydra", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("venus_portal_2_redux: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_35.pending() or cw_36.pending() or cw_37.pending() or cw_38.pending() or cw_39.pending() or cw_40.pending() or cw_41.pending() or cw_42.pending() or cw_43.pending() or cw_44.pending() or cw_45.pending() or cw_46.pending() or cw_47.pending():
            if idle_after([sq_fallen01, sq_fallen02, sq_vex01, sq_vex02, sq_vex_top, sq_vex_snipers, sq_taken01, sq_taken02, sq_taken_top, sq_taken_snipers, sq_wave01_minotaur, sq_wave01_goblins01, sq_wave01_goblins02, sq_wave01_taken_anchor, sq_wave01_taken_fodder01, sq_wave01_taken_fodder02, sq_wave01_taken_tier2, sq_wave01_fallen_anchor, sq_wave01_fallen_fodder01, sq_wave01_fallen_fodder02, sq_wave01_fallen_tier2, sq_wave02_goblins01, sq_wave02_goblins02, sq_wave02_hobgoblins, sq_wave02_snipers, sq_wave02_taken_anchor, sq_wave02_taken_fodder01, sq_wave02_taken_fodder02, sq_wave02_taken_snipers, sq_wave02_fallen_snipers, sq_wave03_hydra, sq_wave03_harpies01, sq_wave03_harpies02, sq_wave03_taken_anchor, sq_wave03_taken_fodder01, sq_wave03_taken_fodder02, sq_wave03_taken_tier2, sq_wave03_taken_turret01, sq_wave03_taken_turret02, sq_wave03_fallen_anchor, sq_wave03_fallen_fodder01, sq_wave03_fallen_fodder02, sq_wave03_fallen_tier2, sq_tier2_hobgoblins, sq_tier2_hydra], []) > 0:
                cw_0.give_up("sq_fallen01", sq_fallen01, false)
                cw_1.give_up("sq_fallen02", sq_fallen02, false)
                cw_2.give_up("sq_vex01", sq_vex01, false)
                cw_3.give_up("sq_vex02", sq_vex02, false)
                cw_4.give_up("sq_vex_top", sq_vex_top, true)
                cw_5.give_up("sq_vex_snipers", sq_vex_snipers, false)
                cw_6.give_up("sq_taken01", sq_taken01, false)
                cw_7.give_up("sq_taken02", sq_taken02, false)
                cw_8.give_up("sq_taken_top", sq_taken_top, true)
                cw_9.give_up("sq_taken_snipers", sq_taken_snipers, false)
                cw_10.give_up("sq_wave01_minotaur", sq_wave01_minotaur, true)
                cw_11.give_up("sq_wave01_goblins01", sq_wave01_goblins01, true)
                cw_12.give_up("sq_wave01_goblins02", sq_wave01_goblins02, true)
                cw_13.give_up("sq_wave01_taken_anchor", sq_wave01_taken_anchor, true)
                cw_14.give_up("sq_wave01_taken_fodder01", sq_wave01_taken_fodder01, true)
                cw_15.give_up("sq_wave01_taken_fodder02", sq_wave01_taken_fodder02, true)
                cw_16.give_up("sq_wave01_taken_tier2", sq_wave01_taken_tier2, true)
                cw_17.give_up("sq_wave01_fallen_anchor", sq_wave01_fallen_anchor, true)
                cw_18.give_up("sq_wave01_fallen_fodder01", sq_wave01_fallen_fodder01, true)
                cw_19.give_up("sq_wave01_fallen_fodder02", sq_wave01_fallen_fodder02, true)
                cw_20.give_up("sq_wave01_fallen_tier2", sq_wave01_fallen_tier2, true)
                cw_21.give_up("sq_wave02_goblins01", sq_wave02_goblins01, true)
                cw_22.give_up("sq_wave02_goblins02", sq_wave02_goblins02, true)
                cw_23.give_up("sq_wave02_hobgoblins", sq_wave02_hobgoblins, true)
                cw_24.give_up("sq_wave02_snipers", sq_wave02_snipers, false)
                cw_25.give_up("sq_wave02_taken_anchor", sq_wave02_taken_anchor, true)
                cw_26.give_up("sq_wave02_taken_fodder01", sq_wave02_taken_fodder01, true)
                cw_27.give_up("sq_wave02_taken_fodder02", sq_wave02_taken_fodder02, true)
                cw_28.give_up("sq_wave02_taken_snipers", sq_wave02_taken_snipers, false)
                cw_32.give_up("sq_wave02_fallen_snipers", sq_wave02_fallen_snipers, false)
                cw_33.give_up("sq_wave03_hydra", sq_wave03_hydra, true)
                cw_34.give_up("sq_wave03_harpies01", sq_wave03_harpies01, true)
                cw_35.give_up("sq_wave03_harpies02", sq_wave03_harpies02, true)
                cw_36.give_up("sq_wave03_taken_anchor", sq_wave03_taken_anchor, true)
                cw_37.give_up("sq_wave03_taken_fodder01", sq_wave03_taken_fodder01, true)
                cw_38.give_up("sq_wave03_taken_fodder02", sq_wave03_taken_fodder02, true)
                cw_39.give_up("sq_wave03_taken_tier2", sq_wave03_taken_tier2, true)
                cw_40.give_up("sq_wave03_taken_turret01", sq_wave03_taken_turret01, true)
                cw_41.give_up("sq_wave03_taken_turret02", sq_wave03_taken_turret02, true)
                cw_42.give_up("sq_wave03_fallen_anchor", sq_wave03_fallen_anchor, true)
                cw_43.give_up("sq_wave03_fallen_fodder01", sq_wave03_fallen_fodder01, true)
                cw_44.give_up("sq_wave03_fallen_fodder02", sq_wave03_fallen_fodder02, true)
                cw_45.give_up("sq_wave03_fallen_tier2", sq_wave03_fallen_tier2, true)
                cw_46.give_up("sq_tier2_hobgoblins", sq_tier2_hobgoblins, true)
                cw_47.give_up("sq_tier2_hydra", sq_tier2_hydra, true)
            elif (cw_0.met(sq_fallen01) or cw_1.met(sq_fallen02) or cw_2.met(sq_vex01) or cw_3.met(sq_vex02) or cw_4.met(sq_vex_top) or cw_5.met(sq_vex_snipers) or cw_6.met(sq_taken01) or cw_7.met(sq_taken02) or cw_8.met(sq_taken_top) or cw_9.met(sq_taken_snipers) or cw_10.met(sq_wave01_minotaur) or cw_11.met(sq_wave01_goblins01) or cw_12.met(sq_wave01_goblins02) or cw_13.met(sq_wave01_taken_anchor) or cw_14.met(sq_wave01_taken_fodder01) or cw_15.met(sq_wave01_taken_fodder02) or cw_16.met(sq_wave01_taken_tier2) or cw_17.met(sq_wave01_fallen_anchor) or cw_18.met(sq_wave01_fallen_fodder01) or cw_19.met(sq_wave01_fallen_fodder02) or cw_20.met(sq_wave01_fallen_tier2) or cw_21.met(sq_wave02_goblins01) or cw_22.met(sq_wave02_goblins02) or cw_23.met(sq_wave02_hobgoblins) or cw_24.met(sq_wave02_snipers) or cw_25.met(sq_wave02_taken_anchor) or cw_26.met(sq_wave02_taken_fodder01) or cw_27.met(sq_wave02_taken_fodder02) or cw_28.met(sq_wave02_taken_snipers) or cw_32.met(sq_wave02_fallen_snipers) or cw_33.met(sq_wave03_hydra) or cw_34.met(sq_wave03_harpies01) or cw_35.met(sq_wave03_harpies02) or cw_36.met(sq_wave03_taken_anchor) or cw_37.met(sq_wave03_taken_fodder01) or cw_38.met(sq_wave03_taken_fodder02) or cw_39.met(sq_wave03_taken_tier2) or cw_40.met(sq_wave03_taken_turret01) or cw_41.met(sq_wave03_taken_turret02) or cw_42.met(sq_wave03_fallen_anchor) or cw_43.met(sq_wave03_fallen_fodder01) or cw_44.met(sq_wave03_fallen_fodder02) or cw_45.met(sq_wave03_fallen_tier2) or cw_46.met(sq_tier2_hobgoblins) or cw_47.met(sq_tier2_hydra)) and fight_quiet([sq_fallen01, sq_fallen02, sq_vex01, sq_vex02, sq_vex_top, sq_vex_snipers, sq_taken01, sq_taken02, sq_taken_top, sq_taken_snipers, sq_wave01_minotaur, sq_wave01_goblins01, sq_wave01_goblins02, sq_wave01_taken_anchor, sq_wave01_taken_fodder01, sq_wave01_taken_fodder02, sq_wave01_taken_tier2, sq_wave01_fallen_anchor, sq_wave01_fallen_fodder01, sq_wave01_fallen_fodder02, sq_wave01_fallen_tier2, sq_wave02_goblins01, sq_wave02_goblins02, sq_wave02_hobgoblins, sq_wave02_snipers, sq_wave02_taken_anchor, sq_wave02_taken_fodder01, sq_wave02_taken_fodder02, sq_wave02_taken_snipers, sq_wave02_fallen_snipers, sq_wave03_hydra, sq_wave03_harpies01, sq_wave03_harpies02, sq_wave03_taken_anchor, sq_wave03_taken_fodder01, sq_wave03_taken_fodder02, sq_wave03_taken_tier2, sq_wave03_taken_turret01, sq_wave03_taken_turret02, sq_wave03_fallen_anchor, sq_wave03_fallen_fodder01, sq_wave03_fallen_fodder02, sq_wave03_fallen_tier2, sq_tier2_hobgoblins, sq_tier2_hydra]):
                cw_0.leave_out("sq_fallen01", sq_fallen01)
                cw_1.leave_out("sq_fallen02", sq_fallen02)
                cw_2.leave_out("sq_vex01", sq_vex01)
                cw_3.leave_out("sq_vex02", sq_vex02)
                cw_4.leave_out("sq_vex_top", sq_vex_top)
                cw_5.leave_out("sq_vex_snipers", sq_vex_snipers)
                cw_6.leave_out("sq_taken01", sq_taken01)
                cw_7.leave_out("sq_taken02", sq_taken02)
                cw_8.leave_out("sq_taken_top", sq_taken_top)
                cw_9.leave_out("sq_taken_snipers", sq_taken_snipers)
                cw_10.leave_out("sq_wave01_minotaur", sq_wave01_minotaur)
                cw_11.leave_out("sq_wave01_goblins01", sq_wave01_goblins01)
                cw_12.leave_out("sq_wave01_goblins02", sq_wave01_goblins02)
                cw_13.leave_out("sq_wave01_taken_anchor", sq_wave01_taken_anchor)
                cw_14.leave_out("sq_wave01_taken_fodder01", sq_wave01_taken_fodder01)
                cw_15.leave_out("sq_wave01_taken_fodder02", sq_wave01_taken_fodder02)
                cw_16.leave_out("sq_wave01_taken_tier2", sq_wave01_taken_tier2)
                cw_17.leave_out("sq_wave01_fallen_anchor", sq_wave01_fallen_anchor)
                cw_18.leave_out("sq_wave01_fallen_fodder01", sq_wave01_fallen_fodder01)
                cw_19.leave_out("sq_wave01_fallen_fodder02", sq_wave01_fallen_fodder02)
                cw_20.leave_out("sq_wave01_fallen_tier2", sq_wave01_fallen_tier2)
                cw_21.leave_out("sq_wave02_goblins01", sq_wave02_goblins01)
                cw_22.leave_out("sq_wave02_goblins02", sq_wave02_goblins02)
                cw_23.leave_out("sq_wave02_hobgoblins", sq_wave02_hobgoblins)
                cw_24.leave_out("sq_wave02_snipers", sq_wave02_snipers)
                cw_25.leave_out("sq_wave02_taken_anchor", sq_wave02_taken_anchor)
                cw_26.leave_out("sq_wave02_taken_fodder01", sq_wave02_taken_fodder01)
                cw_27.leave_out("sq_wave02_taken_fodder02", sq_wave02_taken_fodder02)
                cw_28.leave_out("sq_wave02_taken_snipers", sq_wave02_taken_snipers)
                cw_32.leave_out("sq_wave02_fallen_snipers", sq_wave02_fallen_snipers)
                cw_33.leave_out("sq_wave03_hydra", sq_wave03_hydra)
                cw_34.leave_out("sq_wave03_harpies01", sq_wave03_harpies01)
                cw_35.leave_out("sq_wave03_harpies02", sq_wave03_harpies02)
                cw_36.leave_out("sq_wave03_taken_anchor", sq_wave03_taken_anchor)
                cw_37.leave_out("sq_wave03_taken_fodder01", sq_wave03_taken_fodder01)
                cw_38.leave_out("sq_wave03_taken_fodder02", sq_wave03_taken_fodder02)
                cw_39.leave_out("sq_wave03_taken_tier2", sq_wave03_taken_tier2)
                cw_40.leave_out("sq_wave03_taken_turret01", sq_wave03_taken_turret01)
                cw_41.leave_out("sq_wave03_taken_turret02", sq_wave03_taken_turret02)
                cw_42.leave_out("sq_wave03_fallen_anchor", sq_wave03_fallen_anchor)
                cw_43.leave_out("sq_wave03_fallen_fodder01", sq_wave03_fallen_fodder01)
                cw_44.leave_out("sq_wave03_fallen_fodder02", sq_wave03_fallen_fodder02)
                cw_45.leave_out("sq_wave03_fallen_tier2", sq_wave03_fallen_tier2)
                cw_46.leave_out("sq_tier2_hobgoblins", sq_tier2_hobgoblins)
                cw_47.leave_out("sq_tier2_hydra", sq_tier2_hydra)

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

def taken_air():
    o_taken_area_effect.snap_device_position(0.9)  # recorded
    o_taken_area_effect.create()

def begin_clear():
    if enc_variants.dock() == 1:
        taken_air()
        sc_taken_clear.wake()
    else:
        sc_clear.wake()

script sc_taken_clear():
    fight([sq_taken01, sq_taken02, sq_taken_top, sq_taken_snipers])
    clear_done = true

script sc_clear():
    place_group([sq_fallen01, sq_fallen02])
    place_group([sq_vex01, sq_vex02])
    place_group([sq_vex_top, sq_vex_snipers])
    sleep_until(group_dead([sq_fallen01, sq_fallen02]))
    sleep_until(group_dead([sq_vex01, sq_vex02]))
    sleep_until(group_dead([sq_vex_top, sq_vex_snipers]))
    clear_done = true

def clear_cleared():
    return clear_done

def arm_terminal():
    pf_door_terminal.arm()

def terminal_used():
    return pf_door_terminal.used()

# the terminal's scan lasts the defence: one run of the live capture has it at 0.4 from the use and at 1 when the defence is over
def terminal_scan():
    pf_door_terminal._object.set_device_position(0.4)

def terminal_scanned():
    pf_door_terminal._object.set_device_position(1)

# A Vex cloud stays where it is placed until the scripts take it away (hosted runs of two other missions went on reporting one alive).
# What it brings is not known, so the squads are placed by themselves. Ours: that it goes after 12 s, the time a ship stays.
script sc_clouds_go():
    sleep(12)
    sq_cloud01.remove()
    sq_cloud02.remove()

script sc_cloud03_goes():
    sleep(12)
    sq_cloud03.remove()

script sc_cloud04_goes():
    sleep(12)
    sq_cloud04.remove()

def begin_defend():
    sc_defend.wake()

# The party engages (the monitor), then three waves of the one side that holds the dock in this run; the clouds and the second
# tier are the Vex's.
script sc_defend():
    sleep_until(pm_engagement.test_any_inside())
    if enc_variants.dock() == 1:
        fight([sq_wave01_taken_anchor, sq_wave01_taken_fodder01, sq_wave01_taken_fodder02, sq_wave01_taken_tier2])
        fight([sq_wave02_taken_anchor, sq_wave02_taken_fodder01, sq_wave02_taken_fodder02, sq_wave02_taken_snipers])
        fight([sq_wave03_taken_anchor, sq_wave03_taken_fodder01, sq_wave03_taken_fodder02, sq_wave03_taken_tier2, sq_wave03_taken_turret01, sq_wave03_taken_turret02])
        defend_done = true
        return
    if enc_variants.dock() == 2:
        fight([sq_wave01_fallen_anchor, sq_wave01_fallen_fodder01, sq_wave01_fallen_fodder02, sq_wave01_fallen_tier2])
        fight([sq_wave02_fallen_snipers])
        fight([sq_wave03_fallen_anchor, sq_wave03_fallen_fodder01, sq_wave03_fallen_fodder02, sq_wave03_fallen_tier2])
        defend_done = true
        return
    fight([sq_wave01_minotaur, sq_wave01_goblins01, sq_wave01_goblins02])
    place_group([sq_cloud01, sq_cloud02])  # ours: a transport squad is placed, not waited on (it may never die or be reported; same rule as carry.mjs transportTest)
    sc_clouds_go.wake()
    fight([sq_wave02_goblins01, sq_wave02_goblins02, sq_wave02_hobgoblins, sq_wave02_snipers])
    place_group([sq_cloud03])  # ours: a transport squad is placed, not waited on (it may never die or be reported; same rule as carry.mjs transportTest)
    sc_cloud03_goes.wake()
    fight([sq_wave03_hydra, sq_wave03_harpies01, sq_wave03_harpies02])
    place_group([sq_cloud04])  # ours: a transport squad is placed, not waited on (it may never die or be reported; same rule as carry.mjs transportTest)
    sc_cloud04_goes.wake()
    fight([sq_tier2_hobgoblins, sq_tier2_hydra])
    defend_done = true

def defend_cleared():
    return defend_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_taken01.area_entered()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(pf_door_terminal.used())
    sleep(2.4)
    bundle_da38da7b.md_vns02_040_10.cue_start()
# end of recorded sequences
