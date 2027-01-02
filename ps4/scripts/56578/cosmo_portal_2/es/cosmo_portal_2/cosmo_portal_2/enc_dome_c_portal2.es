# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\cosmo_portal_2\cosmo_portal_2\enc_dome_c_portal2.es
#
# Dome C: the encounter of phase01 to phase04, in the bundle enc_dome_c_portal2
# (slice set 72). Fallen squads on the ground floor (initials, captains, shanks,
# stealth and snipers), the majors and the phase-two squads, the array's ground
# and drop squads, the last squad, and the Hive and Fallen trash that come at
# the two trash volumes. Authored from the row names; which squad belongs to
# which phase, and the order inside a phase, are ours (the rows say neither).
# The first Fallen dropship flies in, waits and leaves (tools/strike-gen/ships.mjs).
# Not written: the lasers' behaviour and blocking grids' behaviour, the squad groups (the
# rows list no children), the AI objectives, the firing areas, the kill volumes
# and the Ghost prefab.

@activity_bundle("enc_dome_c_portal2")
cosmo_portal_2_interact pf_strike_ghost01
bool ground_done = false
bool majors_done = false
bool array_done = false
bool end_done = false
object o_fallen_laser01
object o_fallen_laser02
object o_fallen_laser03
object o_fallen_blockinggrid01
object o_fallen_blockinggrid02
squad sq_fallen_initial01
squad sq_fallen_captain01
squad sq_fallen_sniper01
squad sq_fallen_sniper02
squad sq_fallen_initial02
squad sq_fallen_initial02_major
squad sq_fallen_captain02
squad sq_fallen_sniper03
squad sq_fallen_sniper04
squad sq_fallen_initial03
squad sq_fallen_initial03_major
squad sq_fallen_captain03
squad sq_fallen_captain03_major
squad sq_fallen_sniper05
squad sq_fallen_sniper06
squad sq_fallen_captain04
squad sq_fallen_captain05
squad sq_fallen_shanks
squad sq_fallen_shanks_1
squad sq_fallen_stealth
squad sq_fallen_stealth_1
squad sq_phase02_initial01
squad sq_phase02_initial02
squad sq_phase02_initial03
squad sq_phase02_initial04
squad sq_objective_major00
squad sq_objective_major00_adds
squad sq_phase02_reinforce01
squad sq_phase02_reinforce01_1
squad sq_objective_major01
squad sq_objective_major01_adds
squad sq_phase02_reinforce02
squad sq_phase02_reinforce02_1
squad sq_objective_groundsquad01
squad sq_objective_groundsquad02
squad sq_dropship_fallen01
squad sq_objective_dropsquad01
squad sq_objective_dropsquad02
squad sq_dropship_fallen02
squad sq_objective_dropsquad03
squad sq_objective_dropsquad04
squad sq_dropship_fallen03
squad sq_objective_dropsquad05
squad sq_objective_dropsquad06
object o_basement_door01
squad sq_objective_endsquad
trigger_volume tv_hivetrash01
player_trigger pt_hivetrash01 bind(tv_hivetrash01)
squad sq_hive_trash00
squad sq_hive_trash01
squad sq_hive_trash02
squad sq_fallen_trash00
squad sq_fallen_trash01
squad sq_fallen_trash02
trigger_volume tv_hivetrash02
player_trigger pt_hivetrash02 bind(tv_hivetrash02)
squad sq_hive_trash03
squad sq_hive_trash04
squad sq_hive_trash05
squad sq_hive_trash06
squad sq_fallen_trash03
squad sq_fallen_trash04
squad sq_fallen_trash05
squad sq_fallen_trash06
squad sq_fallen_trash_boss01
squad sq_fallen_trash_boss02
squad_member sq_dropship_fallen01__pilot
control_point_set cp_dropship_fallen01_enter
control_point_set cp_dropship_fallen01_exit
c_command_script __cs
cosmo_portal_2_squadwait cw_0
cosmo_portal_2_squadwait cw_1
cosmo_portal_2_squadwait cw_2
cosmo_portal_2_squadwait cw_3
cosmo_portal_2_squadwait cw_4
cosmo_portal_2_squadwait cw_5
cosmo_portal_2_squadwait cw_6
cosmo_portal_2_squadwait cw_7
cosmo_portal_2_squadwait cw_8
cosmo_portal_2_squadwait cw_10
cosmo_portal_2_squadwait cw_11
cosmo_portal_2_squadwait cw_12
cosmo_portal_2_squadwait cw_13
cosmo_portal_2_squadwait cw_14
cosmo_portal_2_squadwait cw_15
cosmo_portal_2_squadwait cw_16
cosmo_portal_2_squadwait cw_17
cosmo_portal_2_squadwait cw_18
cosmo_portal_2_squadwait cw_19
cosmo_portal_2_squadwait cw_20
cosmo_portal_2_squadwait cw_22
cosmo_portal_2_squadwait cw_23
cosmo_portal_2_squadwait cw_24
cosmo_portal_2_squadwait cw_25
cosmo_portal_2_squadwait cw_26
cosmo_portal_2_squadwait cw_27
cosmo_portal_2_squadwait cw_28
cosmo_portal_2_squadwait cw_29
cosmo_portal_2_squadwait cw_30
cosmo_portal_2_squadwait cw_31
cosmo_portal_2_squadwait cw_32
cosmo_portal_2_squadwait cw_33
cosmo_portal_2_squadwait cw_34
cosmo_portal_2_squadwait cw_39
cosmo_portal_2_squadwait cw_40
cosmo_portal_2_squadwait cw_41
cosmo_portal_2_squadwait cw_44
cosmo_portal_2_squadwait cw_45
cosmo_portal_2_squadwait cw_46
cosmo_portal_2_squadwait cw_47
encounter_handle bundle_63a7c9c8  # recorded sequences

# The wait on a squad (ours, see cosmo_portal_2_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen_initial01:
        cw_0.mark()
    if sq == sq_fallen_captain01:
        cw_1.mark()
    if sq == sq_fallen_initial02:
        cw_2.mark()
    if sq == sq_fallen_initial02_major:
        cw_3.mark()
    if sq == sq_fallen_captain02:
        cw_4.mark()
    if sq == sq_fallen_initial03:
        cw_5.mark()
    if sq == sq_fallen_initial03_major:
        cw_6.mark()
    if sq == sq_fallen_captain03:
        cw_7.mark()
    if sq == sq_fallen_captain03_major:
        cw_8.mark()
    if sq == sq_fallen_captain05:
        cw_10.mark()
    if sq == sq_fallen_shanks:
        cw_11.mark()
    if sq == sq_fallen_shanks_1:
        cw_12.mark()
    if sq == sq_fallen_stealth:
        cw_13.mark()
    if sq == sq_fallen_stealth_1:
        cw_14.mark()
    if sq == sq_phase02_initial01:
        cw_15.mark()
    if sq == sq_phase02_initial02:
        cw_16.mark()
    if sq == sq_phase02_initial03:
        cw_17.mark()
    if sq == sq_phase02_initial04:
        cw_18.mark()
    if sq == sq_objective_major00:
        cw_19.mark()
    if sq == sq_objective_major00_adds:
        cw_20.mark()
    if sq == sq_objective_major01_adds:
        cw_22.mark()
    if sq == sq_objective_groundsquad01:
        cw_23.mark()
    if sq == sq_objective_groundsquad02:
        cw_24.mark()
    if sq == sq_objective_dropsquad01:
        cw_25.mark()
    if sq == sq_objective_dropsquad02:
        cw_26.mark()
    if sq == sq_objective_dropsquad03:
        cw_27.mark()
    if sq == sq_objective_dropsquad04:
        cw_28.mark()
    if sq == sq_objective_dropsquad05:
        cw_29.mark()
    if sq == sq_objective_dropsquad06:
        cw_30.mark()
    if sq == sq_objective_endsquad:
        cw_31.mark()
    if sq == sq_hive_trash00:
        cw_32.mark()
    if sq == sq_hive_trash01:
        cw_33.mark()
    if sq == sq_hive_trash02:
        cw_34.mark()
    if sq == sq_hive_trash04:
        cw_39.mark()
    if sq == sq_hive_trash05:
        cw_40.mark()
    if sq == sq_hive_trash06:
        cw_41.mark()
    if sq == sq_fallen_trash05:
        cw_44.mark()
    if sq == sq_fallen_trash06:
        cw_45.mark()
    if sq == sq_fallen_trash_boss01:
        cw_46.mark()
    if sq == sq_fallen_trash_boss02:
        cw_47.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen_initial01:
        return cw_0.gone(sq_fallen_initial01, "sq_fallen_initial01", false, "")
    if sq == sq_fallen_captain01:
        return cw_1.gone(sq_fallen_captain01, "sq_fallen_captain01", false, "")
    if sq == sq_fallen_initial02:
        return cw_2.gone(sq_fallen_initial02, "sq_fallen_initial02", false, "")
    if sq == sq_fallen_initial02_major:
        return cw_3.gone(sq_fallen_initial02_major, "sq_fallen_initial02_major", false, "")
    if sq == sq_fallen_captain02:
        return cw_4.gone(sq_fallen_captain02, "sq_fallen_captain02", false, "")
    if sq == sq_fallen_initial03:
        return cw_5.gone(sq_fallen_initial03, "sq_fallen_initial03", false, "")
    if sq == sq_fallen_initial03_major:
        return cw_6.gone(sq_fallen_initial03_major, "sq_fallen_initial03_major", false, "")
    if sq == sq_fallen_captain03:
        return cw_7.gone(sq_fallen_captain03, "sq_fallen_captain03", false, "")
    if sq == sq_fallen_captain03_major:
        return cw_8.gone(sq_fallen_captain03_major, "sq_fallen_captain03_major", false, "")
    if sq == sq_fallen_captain05:
        return cw_10.gone(sq_fallen_captain05, "sq_fallen_captain05", false, "")
    if sq == sq_fallen_shanks:
        return cw_11.gone(sq_fallen_shanks, "sq_fallen_shanks", false, "")
    if sq == sq_fallen_shanks_1:
        return cw_12.gone(sq_fallen_shanks_1, "sq_fallen_shanks_1", false, "")
    if sq == sq_fallen_stealth:
        return cw_13.gone(sq_fallen_stealth, "sq_fallen_stealth", false, "")
    if sq == sq_fallen_stealth_1:
        return cw_14.gone(sq_fallen_stealth_1, "sq_fallen_stealth_1", false, "")
    if sq == sq_phase02_initial01:
        return cw_15.gone(sq_phase02_initial01, "sq_phase02_initial01", false, "")
    if sq == sq_phase02_initial02:
        return cw_16.gone(sq_phase02_initial02, "sq_phase02_initial02", false, "")
    if sq == sq_phase02_initial03:
        return cw_17.gone(sq_phase02_initial03, "sq_phase02_initial03", false, "")
    if sq == sq_phase02_initial04:
        return cw_18.gone(sq_phase02_initial04, "sq_phase02_initial04", false, "")
    if sq == sq_objective_major00:
        return cw_19.gone(sq_objective_major00, "sq_objective_major00", false, "")
    if sq == sq_objective_major00_adds:
        return cw_20.gone(sq_objective_major00_adds, "sq_objective_major00_adds", false, "")
    if sq == sq_objective_major01_adds:
        return cw_22.gone(sq_objective_major01_adds, "sq_objective_major01_adds", false, "")
    if sq == sq_objective_groundsquad01:
        return cw_23.gone(sq_objective_groundsquad01, "sq_objective_groundsquad01", false, "")
    if sq == sq_objective_groundsquad02:
        return cw_24.gone(sq_objective_groundsquad02, "sq_objective_groundsquad02", false, "")
    if sq == sq_objective_dropsquad01:
        return cw_25.gone(sq_objective_dropsquad01, "sq_objective_dropsquad01", false, "")
    if sq == sq_objective_dropsquad02:
        return cw_26.gone(sq_objective_dropsquad02, "sq_objective_dropsquad02", false, "")
    if sq == sq_objective_dropsquad03:
        return cw_27.gone(sq_objective_dropsquad03, "sq_objective_dropsquad03", false, "")
    if sq == sq_objective_dropsquad04:
        return cw_28.gone(sq_objective_dropsquad04, "sq_objective_dropsquad04", false, "")
    if sq == sq_objective_dropsquad05:
        return cw_29.gone(sq_objective_dropsquad05, "sq_objective_dropsquad05", false, "")
    if sq == sq_objective_dropsquad06:
        return cw_30.gone(sq_objective_dropsquad06, "sq_objective_dropsquad06", false, "")
    if sq == sq_objective_endsquad:
        return cw_31.gone(sq_objective_endsquad, "sq_objective_endsquad", false, "")
    if sq == sq_hive_trash00:
        return cw_32.gone(sq_hive_trash00, "sq_hive_trash00", false, "")
    if sq == sq_hive_trash01:
        return cw_33.gone(sq_hive_trash01, "sq_hive_trash01", false, "")
    if sq == sq_hive_trash02:
        return cw_34.gone(sq_hive_trash02, "sq_hive_trash02", false, "")
    if sq == sq_hive_trash04:
        return cw_39.gone(sq_hive_trash04, "sq_hive_trash04", false, "")
    if sq == sq_hive_trash05:
        return cw_40.gone(sq_hive_trash05, "sq_hive_trash05", false, "")
    if sq == sq_hive_trash06:
        return cw_41.gone(sq_hive_trash06, "sq_hive_trash06", false, "")
    if sq == sq_fallen_trash05:
        return cw_44.gone(sq_fallen_trash05, "sq_fallen_trash05", false, "")
    if sq == sq_fallen_trash06:
        return cw_45.gone(sq_fallen_trash06, "sq_fallen_trash06", false, "")
    if sq == sq_fallen_trash_boss01:
        return cw_46.gone(sq_fallen_trash_boss01, "sq_fallen_trash_boss01", false, "")
    if sq == sq_fallen_trash_boss02:
        return cw_47.gone(sq_fallen_trash_boss02, "sq_fallen_trash_boss02", false, "")
    return sq.alive_count() == 0

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_fallen_captain01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_captain02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_captain03:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_captain03_major:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_captain05:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_shanks:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_shanks_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_stealth:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_stealth_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_major00_adds:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_major01_adds:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_groundsquad01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_dropsquad01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_dropsquad02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_dropsquad03:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_dropsquad04:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_dropsquad05:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_dropsquad06:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_objective_endsquad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hive_trash00:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hive_trash01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hive_trash02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hive_trash04:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hive_trash05:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hive_trash06:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_trash_boss01:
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
    if sq == sq_fallen_initial01:
        return cw_0.still_for()
    if sq == sq_fallen_captain01:
        return cw_1.still_for()
    if sq == sq_fallen_initial02:
        return cw_2.still_for()
    if sq == sq_fallen_initial02_major:
        return cw_3.still_for()
    if sq == sq_fallen_captain02:
        return cw_4.still_for()
    if sq == sq_fallen_initial03:
        return cw_5.still_for()
    if sq == sq_fallen_initial03_major:
        return cw_6.still_for()
    if sq == sq_fallen_captain03:
        return cw_7.still_for()
    if sq == sq_fallen_captain03_major:
        return cw_8.still_for()
    if sq == sq_fallen_captain05:
        return cw_10.still_for()
    if sq == sq_fallen_shanks:
        return cw_11.still_for()
    if sq == sq_fallen_shanks_1:
        return cw_12.still_for()
    if sq == sq_fallen_stealth:
        return cw_13.still_for()
    if sq == sq_fallen_stealth_1:
        return cw_14.still_for()
    if sq == sq_phase02_initial01:
        return cw_15.still_for()
    if sq == sq_phase02_initial02:
        return cw_16.still_for()
    if sq == sq_phase02_initial03:
        return cw_17.still_for()
    if sq == sq_phase02_initial04:
        return cw_18.still_for()
    if sq == sq_objective_major00:
        return cw_19.still_for()
    if sq == sq_objective_major00_adds:
        return cw_20.still_for()
    if sq == sq_objective_major01_adds:
        return cw_22.still_for()
    if sq == sq_objective_groundsquad01:
        return cw_23.still_for()
    if sq == sq_objective_groundsquad02:
        return cw_24.still_for()
    if sq == sq_objective_dropsquad01:
        return cw_25.still_for()
    if sq == sq_objective_dropsquad02:
        return cw_26.still_for()
    if sq == sq_objective_dropsquad03:
        return cw_27.still_for()
    if sq == sq_objective_dropsquad04:
        return cw_28.still_for()
    if sq == sq_objective_dropsquad05:
        return cw_29.still_for()
    if sq == sq_objective_dropsquad06:
        return cw_30.still_for()
    if sq == sq_objective_endsquad:
        return cw_31.still_for()
    if sq == sq_hive_trash00:
        return cw_32.still_for()
    if sq == sq_hive_trash01:
        return cw_33.still_for()
    if sq == sq_hive_trash02:
        return cw_34.still_for()
    if sq == sq_hive_trash04:
        return cw_39.still_for()
    if sq == sq_hive_trash05:
        return cw_40.still_for()
    if sq == sq_hive_trash06:
        return cw_41.still_for()
    if sq == sq_fallen_trash05:
        return cw_44.still_for()
    if sq == sq_fallen_trash06:
        return cw_45.still_for()
    if sq == sq_fallen_trash_boss01:
        return cw_46.still_for()
    if sq == sq_fallen_trash_boss02:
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
        held = cw_0.observe(sq_fallen_initial01, "sq_fallen_initial01", false, "") or held
        held = cw_1.observe(sq_fallen_captain01, "sq_fallen_captain01", false, "") or held
        held = cw_2.observe(sq_fallen_initial02, "sq_fallen_initial02", false, "") or held
        held = cw_3.observe(sq_fallen_initial02_major, "sq_fallen_initial02_major", false, "") or held
        held = cw_4.observe(sq_fallen_captain02, "sq_fallen_captain02", false, "") or held
        held = cw_5.observe(sq_fallen_initial03, "sq_fallen_initial03", false, "") or held
        held = cw_6.observe(sq_fallen_initial03_major, "sq_fallen_initial03_major", false, "") or held
        held = cw_7.observe(sq_fallen_captain03, "sq_fallen_captain03", false, "") or held
        held = cw_8.observe(sq_fallen_captain03_major, "sq_fallen_captain03_major", false, "") or held
        held = cw_10.observe(sq_fallen_captain05, "sq_fallen_captain05", false, "") or held
        held = cw_11.observe(sq_fallen_shanks, "sq_fallen_shanks", false, "") or held
        held = cw_12.observe(sq_fallen_shanks_1, "sq_fallen_shanks_1", false, "") or held
        held = cw_13.observe(sq_fallen_stealth, "sq_fallen_stealth", false, "") or held
        held = cw_14.observe(sq_fallen_stealth_1, "sq_fallen_stealth_1", false, "") or held
        held = cw_15.observe(sq_phase02_initial01, "sq_phase02_initial01", false, "") or held
        held = cw_16.observe(sq_phase02_initial02, "sq_phase02_initial02", false, "") or held
        held = cw_17.observe(sq_phase02_initial03, "sq_phase02_initial03", false, "") or held
        held = cw_18.observe(sq_phase02_initial04, "sq_phase02_initial04", false, "") or held
        held = cw_19.observe(sq_objective_major00, "sq_objective_major00", false, "") or held
        held = cw_20.observe(sq_objective_major00_adds, "sq_objective_major00_adds", false, "") or held
        held = cw_22.observe(sq_objective_major01_adds, "sq_objective_major01_adds", false, "") or held
        held = cw_23.observe(sq_objective_groundsquad01, "sq_objective_groundsquad01", false, "") or held
        held = cw_24.observe(sq_objective_groundsquad02, "sq_objective_groundsquad02", false, "") or held
        held = cw_25.observe(sq_objective_dropsquad01, "sq_objective_dropsquad01", false, "") or held
        held = cw_26.observe(sq_objective_dropsquad02, "sq_objective_dropsquad02", false, "") or held
        held = cw_27.observe(sq_objective_dropsquad03, "sq_objective_dropsquad03", false, "") or held
        held = cw_28.observe(sq_objective_dropsquad04, "sq_objective_dropsquad04", false, "") or held
        held = cw_29.observe(sq_objective_dropsquad05, "sq_objective_dropsquad05", false, "") or held
        held = cw_30.observe(sq_objective_dropsquad06, "sq_objective_dropsquad06", false, "") or held
        held = cw_31.observe(sq_objective_endsquad, "sq_objective_endsquad", false, "") or held
        held = cw_32.observe(sq_hive_trash00, "sq_hive_trash00", false, "") or held
        held = cw_33.observe(sq_hive_trash01, "sq_hive_trash01", false, "") or held
        held = cw_34.observe(sq_hive_trash02, "sq_hive_trash02", false, "") or held
        held = cw_39.observe(sq_hive_trash04, "sq_hive_trash04", false, "") or held
        held = cw_40.observe(sq_hive_trash05, "sq_hive_trash05", false, "") or held
        held = cw_41.observe(sq_hive_trash06, "sq_hive_trash06", false, "") or held
        held = cw_44.observe(sq_fallen_trash05, "sq_fallen_trash05", false, "") or held
        held = cw_45.observe(sq_fallen_trash06, "sq_fallen_trash06", false, "") or held
        held = cw_46.observe(sq_fallen_trash_boss01, "sq_fallen_trash_boss01", false, "") or held
        held = cw_47.observe(sq_fallen_trash_boss02, "sq_fallen_trash_boss02", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("cosmo_portal_2: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending() or cw_26.pending() or cw_27.pending() or cw_28.pending() or cw_29.pending() or cw_30.pending() or cw_31.pending() or cw_32.pending() or cw_33.pending() or cw_34.pending() or cw_39.pending() or cw_40.pending() or cw_41.pending() or cw_44.pending() or cw_45.pending() or cw_46.pending() or cw_47.pending():
            if idle_after([sq_fallen_initial01, sq_fallen_captain01, sq_fallen_initial02, sq_fallen_initial02_major, sq_fallen_captain02, sq_fallen_initial03, sq_fallen_initial03_major, sq_fallen_captain03, sq_fallen_captain03_major, sq_fallen_captain05, sq_fallen_shanks, sq_fallen_shanks_1, sq_fallen_stealth, sq_fallen_stealth_1, sq_phase02_initial01, sq_phase02_initial02, sq_phase02_initial03, sq_phase02_initial04, sq_objective_major00, sq_objective_major00_adds, sq_objective_groundsquad01, sq_objective_groundsquad02, sq_objective_dropsquad01, sq_objective_dropsquad02, sq_objective_dropsquad03, sq_objective_dropsquad04, sq_objective_dropsquad05, sq_objective_dropsquad06, sq_objective_endsquad, sq_hive_trash00, sq_hive_trash01, sq_hive_trash02, sq_hive_trash04, sq_hive_trash05, sq_hive_trash06, sq_fallen_trash05, sq_fallen_trash06, sq_fallen_trash_boss01, sq_fallen_trash_boss02], []) > 0:
                cw_0.give_up("sq_fallen_initial01", sq_fallen_initial01, false)
                cw_1.give_up("sq_fallen_captain01", sq_fallen_captain01, true)
                cw_2.give_up("sq_fallen_initial02", sq_fallen_initial02, false)
                cw_3.give_up("sq_fallen_initial02_major", sq_fallen_initial02_major, false)
                cw_4.give_up("sq_fallen_captain02", sq_fallen_captain02, true)
                cw_5.give_up("sq_fallen_initial03", sq_fallen_initial03, false)
                cw_6.give_up("sq_fallen_initial03_major", sq_fallen_initial03_major, false)
                cw_7.give_up("sq_fallen_captain03", sq_fallen_captain03, true)
                cw_8.give_up("sq_fallen_captain03_major", sq_fallen_captain03_major, true)
                cw_10.give_up("sq_fallen_captain05", sq_fallen_captain05, true)
                cw_11.give_up("sq_fallen_shanks", sq_fallen_shanks, true)
                cw_12.give_up("sq_fallen_shanks_1", sq_fallen_shanks_1, true)
                cw_13.give_up("sq_fallen_stealth", sq_fallen_stealth, true)
                cw_14.give_up("sq_fallen_stealth_1", sq_fallen_stealth_1, true)
                cw_15.give_up("sq_phase02_initial01", sq_phase02_initial01, false)
                cw_16.give_up("sq_phase02_initial02", sq_phase02_initial02, false)
                cw_17.give_up("sq_phase02_initial03", sq_phase02_initial03, false)
                cw_18.give_up("sq_phase02_initial04", sq_phase02_initial04, false)
                cw_19.give_up("sq_objective_major00", sq_objective_major00, false)
                cw_20.give_up("sq_objective_major00_adds", sq_objective_major00_adds, true)
                cw_22.give_up("sq_objective_major01_adds", sq_objective_major01_adds, true)
                cw_23.give_up("sq_objective_groundsquad01", sq_objective_groundsquad01, true)
                cw_24.give_up("sq_objective_groundsquad02", sq_objective_groundsquad02, false)
                cw_25.give_up("sq_objective_dropsquad01", sq_objective_dropsquad01, true)
                cw_26.give_up("sq_objective_dropsquad02", sq_objective_dropsquad02, true)
                cw_27.give_up("sq_objective_dropsquad03", sq_objective_dropsquad03, true)
                cw_28.give_up("sq_objective_dropsquad04", sq_objective_dropsquad04, true)
                cw_29.give_up("sq_objective_dropsquad05", sq_objective_dropsquad05, true)
                cw_30.give_up("sq_objective_dropsquad06", sq_objective_dropsquad06, true)
                cw_31.give_up("sq_objective_endsquad", sq_objective_endsquad, true)
                cw_32.give_up("sq_hive_trash00", sq_hive_trash00, true)
                cw_33.give_up("sq_hive_trash01", sq_hive_trash01, true)
                cw_34.give_up("sq_hive_trash02", sq_hive_trash02, true)
                cw_39.give_up("sq_hive_trash04", sq_hive_trash04, true)
                cw_40.give_up("sq_hive_trash05", sq_hive_trash05, true)
                cw_41.give_up("sq_hive_trash06", sq_hive_trash06, true)
                cw_44.give_up("sq_fallen_trash05", sq_fallen_trash05, false)
                cw_45.give_up("sq_fallen_trash06", sq_fallen_trash06, false)
                cw_46.give_up("sq_fallen_trash_boss01", sq_fallen_trash_boss01, true)
                cw_47.give_up("sq_fallen_trash_boss02", sq_fallen_trash_boss02, false)
            elif (cw_0.met(sq_fallen_initial01) or cw_1.met(sq_fallen_captain01) or cw_2.met(sq_fallen_initial02) or cw_3.met(sq_fallen_initial02_major) or cw_4.met(sq_fallen_captain02) or cw_5.met(sq_fallen_initial03) or cw_6.met(sq_fallen_initial03_major) or cw_7.met(sq_fallen_captain03) or cw_8.met(sq_fallen_captain03_major) or cw_10.met(sq_fallen_captain05) or cw_11.met(sq_fallen_shanks) or cw_12.met(sq_fallen_shanks_1) or cw_13.met(sq_fallen_stealth) or cw_14.met(sq_fallen_stealth_1) or cw_15.met(sq_phase02_initial01) or cw_16.met(sq_phase02_initial02) or cw_17.met(sq_phase02_initial03) or cw_18.met(sq_phase02_initial04) or cw_19.met(sq_objective_major00) or cw_20.met(sq_objective_major00_adds) or cw_22.met(sq_objective_major01_adds) or cw_23.met(sq_objective_groundsquad01) or cw_24.met(sq_objective_groundsquad02) or cw_25.met(sq_objective_dropsquad01) or cw_26.met(sq_objective_dropsquad02) or cw_27.met(sq_objective_dropsquad03) or cw_28.met(sq_objective_dropsquad04) or cw_29.met(sq_objective_dropsquad05) or cw_30.met(sq_objective_dropsquad06) or cw_31.met(sq_objective_endsquad) or cw_32.met(sq_hive_trash00) or cw_33.met(sq_hive_trash01) or cw_34.met(sq_hive_trash02) or cw_39.met(sq_hive_trash04) or cw_40.met(sq_hive_trash05) or cw_41.met(sq_hive_trash06) or cw_44.met(sq_fallen_trash05) or cw_45.met(sq_fallen_trash06) or cw_46.met(sq_fallen_trash_boss01) or cw_47.met(sq_fallen_trash_boss02)) and fight_quiet([sq_fallen_initial01, sq_fallen_captain01, sq_fallen_initial02, sq_fallen_initial02_major, sq_fallen_captain02, sq_fallen_initial03, sq_fallen_initial03_major, sq_fallen_captain03, sq_fallen_captain03_major, sq_fallen_captain05, sq_fallen_shanks, sq_fallen_shanks_1, sq_fallen_stealth, sq_fallen_stealth_1, sq_phase02_initial01, sq_phase02_initial02, sq_phase02_initial03, sq_phase02_initial04, sq_objective_major00, sq_objective_major00_adds, sq_objective_groundsquad01, sq_objective_groundsquad02, sq_objective_dropsquad01, sq_objective_dropsquad02, sq_objective_dropsquad03, sq_objective_dropsquad04, sq_objective_dropsquad05, sq_objective_dropsquad06, sq_objective_endsquad, sq_hive_trash00, sq_hive_trash01, sq_hive_trash02, sq_hive_trash04, sq_hive_trash05, sq_hive_trash06, sq_fallen_trash05, sq_fallen_trash06, sq_fallen_trash_boss01, sq_fallen_trash_boss02]):
                cw_0.leave_out("sq_fallen_initial01", sq_fallen_initial01)
                cw_1.leave_out("sq_fallen_captain01", sq_fallen_captain01)
                cw_2.leave_out("sq_fallen_initial02", sq_fallen_initial02)
                cw_3.leave_out("sq_fallen_initial02_major", sq_fallen_initial02_major)
                cw_4.leave_out("sq_fallen_captain02", sq_fallen_captain02)
                cw_5.leave_out("sq_fallen_initial03", sq_fallen_initial03)
                cw_6.leave_out("sq_fallen_initial03_major", sq_fallen_initial03_major)
                cw_7.leave_out("sq_fallen_captain03", sq_fallen_captain03)
                cw_8.leave_out("sq_fallen_captain03_major", sq_fallen_captain03_major)
                cw_10.leave_out("sq_fallen_captain05", sq_fallen_captain05)
                cw_11.leave_out("sq_fallen_shanks", sq_fallen_shanks)
                cw_12.leave_out("sq_fallen_shanks_1", sq_fallen_shanks_1)
                cw_13.leave_out("sq_fallen_stealth", sq_fallen_stealth)
                cw_14.leave_out("sq_fallen_stealth_1", sq_fallen_stealth_1)
                cw_15.leave_out("sq_phase02_initial01", sq_phase02_initial01)
                cw_16.leave_out("sq_phase02_initial02", sq_phase02_initial02)
                cw_17.leave_out("sq_phase02_initial03", sq_phase02_initial03)
                cw_18.leave_out("sq_phase02_initial04", sq_phase02_initial04)
                cw_19.leave_out("sq_objective_major00", sq_objective_major00)
                cw_20.leave_out("sq_objective_major00_adds", sq_objective_major00_adds)
                cw_22.leave_out("sq_objective_major01_adds", sq_objective_major01_adds)
                cw_23.leave_out("sq_objective_groundsquad01", sq_objective_groundsquad01)
                cw_24.leave_out("sq_objective_groundsquad02", sq_objective_groundsquad02)
                cw_25.leave_out("sq_objective_dropsquad01", sq_objective_dropsquad01)
                cw_26.leave_out("sq_objective_dropsquad02", sq_objective_dropsquad02)
                cw_27.leave_out("sq_objective_dropsquad03", sq_objective_dropsquad03)
                cw_28.leave_out("sq_objective_dropsquad04", sq_objective_dropsquad04)
                cw_29.leave_out("sq_objective_dropsquad05", sq_objective_dropsquad05)
                cw_30.leave_out("sq_objective_dropsquad06", sq_objective_dropsquad06)
                cw_31.leave_out("sq_objective_endsquad", sq_objective_endsquad)
                cw_32.leave_out("sq_hive_trash00", sq_hive_trash00)
                cw_33.leave_out("sq_hive_trash01", sq_hive_trash01)
                cw_34.leave_out("sq_hive_trash02", sq_hive_trash02)
                cw_39.leave_out("sq_hive_trash04", sq_hive_trash04)
                cw_40.leave_out("sq_hive_trash05", sq_hive_trash05)
                cw_41.leave_out("sq_hive_trash06", sq_hive_trash06)
                cw_44.leave_out("sq_fallen_trash05", sq_fallen_trash05)
                cw_45.leave_out("sq_fallen_trash06", sq_fallen_trash06)
                cw_46.leave_out("sq_fallen_trash_boss01", sq_fallen_trash_boss01)
                cw_47.leave_out("sq_fallen_trash_boss02", sq_fallen_trash_boss02)

def arm_console():
    pf_strike_ghost01.arm()

def console_used():
    return pf_strike_ghost01.used()

def disarm_console():
    pf_strike_ghost01.disarm()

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

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_ground():
    o_fallen_laser01.create()
    o_fallen_laser02.create()
    o_fallen_laser03.create()
    o_fallen_blockinggrid01.create()
    o_fallen_blockinggrid02.create()
    sc_ground.wake()

# Four rounds: the initial squads, then the captains, then the stealth squads and
# shanks; the snipers come two at a time with the first three rounds.
script sc_ground():
    place_group([sq_fallen_initial01, sq_fallen_captain01, sq_fallen_sniper01, sq_fallen_sniper02])
    place_group([sq_fallen_initial02, sq_fallen_captain02])
    sleep_until(group_dead([sq_fallen_initial01, sq_fallen_captain01]))
    place_group([sq_fallen_initial02_major, sq_fallen_sniper03, sq_fallen_sniper04])
    sleep_until(group_dead([sq_fallen_initial02, sq_fallen_initial02_major, sq_fallen_captain02]))
    place_group([sq_fallen_initial03, sq_fallen_initial03_major, sq_fallen_captain03, sq_fallen_captain03_major, sq_fallen_sniper05, sq_fallen_sniper06])
    sleep(2)  # read from recordings of the original: the spacing of one recording
    place_group([sq_fallen_captain05])
    sleep_until(group_dead([sq_fallen_initial03, sq_fallen_initial03_major, sq_fallen_captain03, sq_fallen_captain03_major]))
    place_group([sq_fallen_shanks, sq_fallen_shanks_1, sq_fallen_stealth, sq_fallen_stealth_1])
    sleep_until(group_dead([sq_fallen_captain05, sq_fallen_shanks, sq_fallen_shanks_1, sq_fallen_stealth, sq_fallen_stealth_1]))
    o_fallen_laser01.delete_object()
    o_fallen_laser02.delete_object()
    o_fallen_laser03.delete_object()
    o_fallen_blockinggrid01.delete_object()
    o_fallen_blockinggrid02.delete_object()
    ground_done = true

def ground_cleared():
    return ground_done

def begin_majors():
    sc_majors.wake()

script sc_majors():
    place_group([sq_phase02_initial01, sq_phase02_initial02, sq_phase02_initial03, sq_phase02_initial04])
    sleep_until_timeout(group_dead([sq_phase02_initial01, sq_phase02_initial02, sq_phase02_initial03, sq_phase02_initial04]), 65)  # read from recordings of the original, one observation
    place_group([sq_phase02_reinforce01])
    sleep_until_timeout(group_dead([sq_phase02_initial01, sq_phase02_initial02, sq_phase02_initial03, sq_phase02_initial04]), 5)  # read from recordings of the original, one observation
    place_group([sq_phase02_reinforce01_1])
    sleep_until(group_dead([sq_phase02_initial01, sq_phase02_initial02, sq_phase02_initial03, sq_phase02_initial04]))
    place_group([sq_objective_major00, sq_objective_major00_adds])
    place_group([sq_phase02_reinforce02, sq_phase02_reinforce02_1])
    sleep_until(group_dead([sq_objective_major00, sq_objective_major00_adds]))
    # a Servitor in a later room, on the way on; the next fight is back in this one, so nothing waits for it, and it is no body of a fight that stands idle (ours)
    place_group([sq_objective_major01_adds])
    majors_done = true

def majors_cleared():
    return majors_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_dropship_fallen01():
    carry_mark(sq_dropship_fallen01)
    sq_dropship_fallen01__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_dropship_fallen01_enter, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_fallen01__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_fallen01__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cp_dropship_fallen01_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_fallen01__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_fallen01__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_fallen01__pilot.remove()

def begin_array():
    sc_array.wake()

# Two ground squads, then the six drop squads in pairs behind their dropships.
script sc_array():
    place_group([sq_objective_groundsquad01, sq_objective_groundsquad02])
    sleep_until(group_dead([sq_objective_groundsquad01, sq_objective_groundsquad02]))
    sc_fly_sq_dropship_fallen01.wake()
    place_group([sq_objective_dropsquad01, sq_objective_dropsquad02])
    sleep_until_timeout(group_dead([sq_objective_dropsquad01, sq_objective_dropsquad02]), 45)  # read from recordings of the original, one observation
    place_group([sq_objective_dropsquad03])
    sleep_until(group_dead([sq_objective_dropsquad01, sq_objective_dropsquad02]))
    place_group([sq_objective_dropsquad04])
    sleep_until_timeout(group_dead([sq_objective_dropsquad03, sq_objective_dropsquad04]), 4)  # read from recordings of the original: the spacing of one recording
    place_group([sq_objective_dropsquad05])
    sleep(1)  # read from recordings of the original: the spacing of one recording
    place_group([sq_objective_dropsquad06])
    sleep_until(group_dead([sq_objective_dropsquad03, sq_objective_dropsquad04]))
    sleep_until(group_dead([sq_objective_dropsquad05, sq_objective_dropsquad06]))
    array_done = true

def array_cleared():
    return array_done

def begin_end():
    sc_end.wake()

# The last Fallen squad, then the Hive trash at the first trash volume and the
# rest, with the Fallen trash and its two bosses, at the second.
script sc_end():
    # Armed when the scene starts, not after the fights before it: a trigger the party passed during an
    # earlier fight stays fired, so a group that waits on it is placed. Ours, inferred from the tester's run
    # (a phase that never ended behind a fight); the trigger rows say nothing about the order.
    # reset() forgets an earlier fire and the party that has passed is not reported again: arm only what has not fired.
    if not pt_hivetrash01.is_triggered():
        pt_hivetrash01.reset()
    if not pt_hivetrash02.is_triggered():
        pt_hivetrash02.reset()
    place_group([sq_objective_endsquad])
    # The way on opens when the last squad is down, before the fights that wait on a
    # volume (a volume behind a shut door could never be entered). Stand-in: when the
    # original opened it is not in our data, and neither is the 180 s after which it
    # opens with a squad member still standing.
    sleep_until_timeout(group_dead([sq_objective_endsquad]), 180)
    o_basement_door01.set_device_position(1)
    group_dead([sq_objective_endsquad])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_hivetrash01.is_triggered())
    place_group([sq_hive_trash00, sq_hive_trash01, sq_hive_trash02])
    group_dead([sq_hive_trash00, sq_hive_trash01, sq_hive_trash02])  # the next group does not wait for them (onward.mjs)
    sleep_until(pt_hivetrash02.is_triggered())
    place_group([sq_hive_trash04, sq_hive_trash05, sq_hive_trash06, sq_fallen_trash05, sq_fallen_trash06, sq_fallen_trash_boss01, sq_fallen_trash_boss02])
    sleep_until(group_dead([sq_hive_trash04, sq_hive_trash05, sq_hive_trash06, sq_fallen_trash05, sq_fallen_trash06, sq_fallen_trash_boss01, sq_fallen_trash_boss02]))
    sleep_until(group_dead([sq_objective_endsquad]))
    sleep_until(group_dead([sq_hive_trash00, sq_hive_trash01, sq_hive_trash02]))
    end_done = true

def end_cleared():
    return end_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_fallen_initial01.area_entered()

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    o_basement_door01.create()
    o_basement_door01.set_device_position(1)

@startup()
script sc_area():
    make_area()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_fallen_stealth.was_reported_alive())
    sleep_until(sq_fallen_stealth.alive_count() == 0)
    sleep(0.7)
    bundle_63a7c9c8.md_010_42.cue_start()

@startup()
script seq_cue_2():
    sleep_until(sq_hive_trash04.was_reported_alive())
    sleep_until(sq_hive_trash04.alive_count() == 0)
    sleep(0.6)
    bundle_63a7c9c8.md_010_43.cue_start()

@startup()
script seq_cue_3():
    sleep_until(sq_objective_major00.was_reported_alive())
    sleep_until(sq_objective_major00.alive_count() == 0)
    sleep(1.5)
    bundle_63a7c9c8.md_020_10.cue_start()
    bundle_63a7c9c8.music_cue1.cue_stop()
# end of recorded sequences
