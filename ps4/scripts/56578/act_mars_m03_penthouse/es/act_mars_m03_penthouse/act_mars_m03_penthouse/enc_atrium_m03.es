# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m03_penthouse\act_mars_m03_penthouse\enc_atrium_m03.es
#
# The office and atrium: the encounter of phase_m03_atrium_goto and phase_m03_atrium, in the
# bundle enc_atrium_m03 (slice set 0). Six office Cabal squads, the atrium's lower Cabal and Vex
# squads (with the Vex clouds and a minotaur) and its upper Cabal squads (with a centurion).
# Authored from the row names; the order, and which squads come at which volume, are ours (the
# rows say neither). Not written: the dummy doors (objects), the squad groups (the rows list no
# children), the third office volume (pt_office_third), the atrium's landing, balcony and up
# volumes and the encounter's AI objectives.

@activity_bundle("enc_atrium_m03")
bool office_done = false
bool atrium_done = false
trigger_volume tv_office_entry
player_trigger pt_office_entry bind(tv_office_entry)
trigger_volume tv_office_mid
player_trigger pt_office_mid bind(tv_office_mid)
trigger_volume tv_office_exit
player_trigger pt_office_exit bind(tv_office_exit)
trigger_volume tv_atrium_entry
player_trigger pt_atrium_entry bind(tv_atrium_entry)
trigger_volume tv_atrium_mid
player_trigger pt_atrium_mid bind(tv_atrium_mid)
squad sq_office_cabal_support1
squad sq_office_cabal_support2
squad sq_office_cabal_support3
squad sq_office_cabal_support4
squad sq_office_cabal_support5
squad sq_office_cabal_support6
squad sq_atrium_dn_cabal_support1
squad sq_atrium_dn_cabal_support2
squad sq_atrium_dn_cabal_support3
squad sq_atrium_dn_cabal_support4
squad sq_atrium_dn_vex_cloud1
squad sq_atrium_dn_vex_cloud2
squad sq_atrium_dn_vex_anchor1
squad sq_atrium_dn_vex_support1
squad sq_atrium_dn_vex_support2
squad sq_atrium_up_cabal_anchor1
squad sq_atrium_up_cabal_support1
squad sq_atrium_up_cabal_support2
squad sq_atrium_up_cabal_support3
act_mars_m03_penthouse_squadwait cw_0
act_mars_m03_penthouse_squadwait cw_1
act_mars_m03_penthouse_squadwait cw_2
act_mars_m03_penthouse_squadwait cw_3
act_mars_m03_penthouse_squadwait cw_4
act_mars_m03_penthouse_squadwait cw_5
act_mars_m03_penthouse_squadwait cw_6
act_mars_m03_penthouse_squadwait cw_7
act_mars_m03_penthouse_squadwait cw_8
act_mars_m03_penthouse_squadwait cw_9
act_mars_m03_penthouse_squadwait cw_10
act_mars_m03_penthouse_squadwait cw_11
act_mars_m03_penthouse_squadwait cw_12
act_mars_m03_penthouse_squadwait cw_13
act_mars_m03_penthouse_squadwait cw_14
act_mars_m03_penthouse_squadwait cw_15
act_mars_m03_penthouse_squadwait cw_16
act_mars_m03_penthouse_squadwait cw_17
act_mars_m03_penthouse_squadwait cw_18

def arm_squad(sq):
    pass

# The wait on a squad (ours, see act_mars_m03_penthouse_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_office_cabal_support1:
        cw_0.mark()
    if sq == sq_office_cabal_support2:
        cw_1.mark()
    if sq == sq_office_cabal_support3:
        cw_2.mark()
    if sq == sq_office_cabal_support4:
        cw_3.mark()
    if sq == sq_office_cabal_support5:
        cw_4.mark()
    if sq == sq_office_cabal_support6:
        cw_5.mark()
    if sq == sq_atrium_dn_cabal_support1:
        cw_6.mark()
    if sq == sq_atrium_dn_cabal_support2:
        cw_7.mark()
    if sq == sq_atrium_dn_cabal_support3:
        cw_8.mark()
    if sq == sq_atrium_dn_cabal_support4:
        cw_9.mark()
    if sq == sq_atrium_dn_vex_cloud1:
        cw_10.mark()
    if sq == sq_atrium_dn_vex_cloud2:
        cw_11.mark()
    if sq == sq_atrium_dn_vex_anchor1:
        cw_12.mark()
    if sq == sq_atrium_dn_vex_support1:
        cw_13.mark()
    if sq == sq_atrium_dn_vex_support2:
        cw_14.mark()
    if sq == sq_atrium_up_cabal_anchor1:
        cw_15.mark()
    if sq == sq_atrium_up_cabal_support1:
        cw_16.mark()
    if sq == sq_atrium_up_cabal_support2:
        cw_17.mark()
    if sq == sq_atrium_up_cabal_support3:
        cw_18.mark()
    pass

def squad_gone(sq):
    if sq == sq_office_cabal_support1:
        return cw_0.gone(sq_office_cabal_support1, "sq_office_cabal_support1", false, "")
    if sq == sq_office_cabal_support2:
        return cw_1.gone(sq_office_cabal_support2, "sq_office_cabal_support2", false, "")
    if sq == sq_office_cabal_support3:
        return cw_2.gone(sq_office_cabal_support3, "sq_office_cabal_support3", false, "")
    if sq == sq_office_cabal_support4:
        return cw_3.gone(sq_office_cabal_support4, "sq_office_cabal_support4", false, "")
    if sq == sq_office_cabal_support5:
        return cw_4.gone(sq_office_cabal_support5, "sq_office_cabal_support5", false, "")
    if sq == sq_office_cabal_support6:
        return cw_5.gone(sq_office_cabal_support6, "sq_office_cabal_support6", false, "")
    if sq == sq_atrium_dn_cabal_support1:
        return cw_6.gone(sq_atrium_dn_cabal_support1, "sq_atrium_dn_cabal_support1", false, "")
    if sq == sq_atrium_dn_cabal_support2:
        return cw_7.gone(sq_atrium_dn_cabal_support2, "sq_atrium_dn_cabal_support2", false, "")
    if sq == sq_atrium_dn_cabal_support3:
        return cw_8.gone(sq_atrium_dn_cabal_support3, "sq_atrium_dn_cabal_support3", false, "")
    if sq == sq_atrium_dn_cabal_support4:
        return cw_9.gone(sq_atrium_dn_cabal_support4, "sq_atrium_dn_cabal_support4", false, "")
    if sq == sq_atrium_dn_vex_cloud1:
        return cw_10.gone(sq_atrium_dn_vex_cloud1, "sq_atrium_dn_vex_cloud1", false, "")
    if sq == sq_atrium_dn_vex_cloud2:
        return cw_11.gone(sq_atrium_dn_vex_cloud2, "sq_atrium_dn_vex_cloud2", false, "")
    if sq == sq_atrium_dn_vex_anchor1:
        return cw_12.gone(sq_atrium_dn_vex_anchor1, "sq_atrium_dn_vex_anchor1", false, "")
    if sq == sq_atrium_dn_vex_support1:
        return cw_13.gone(sq_atrium_dn_vex_support1, "sq_atrium_dn_vex_support1", false, "")
    if sq == sq_atrium_dn_vex_support2:
        return cw_14.gone(sq_atrium_dn_vex_support2, "sq_atrium_dn_vex_support2", false, "")
    if sq == sq_atrium_up_cabal_anchor1:
        return cw_15.gone(sq_atrium_up_cabal_anchor1, "sq_atrium_up_cabal_anchor1", false, "")
    if sq == sq_atrium_up_cabal_support1:
        return cw_16.gone(sq_atrium_up_cabal_support1, "sq_atrium_up_cabal_support1", false, "")
    if sq == sq_atrium_up_cabal_support2:
        return cw_17.gone(sq_atrium_up_cabal_support2, "sq_atrium_up_cabal_support2", false, "")
    if sq == sq_atrium_up_cabal_support3:
        return cw_18.gone(sq_atrium_up_cabal_support3, "sq_atrium_up_cabal_support3", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_office_cabal_support1, "sq_office_cabal_support1", false, "") or held
        held = cw_1.observe(sq_office_cabal_support2, "sq_office_cabal_support2", false, "") or held
        held = cw_2.observe(sq_office_cabal_support3, "sq_office_cabal_support3", false, "") or held
        held = cw_3.observe(sq_office_cabal_support4, "sq_office_cabal_support4", false, "") or held
        held = cw_4.observe(sq_office_cabal_support5, "sq_office_cabal_support5", false, "") or held
        held = cw_5.observe(sq_office_cabal_support6, "sq_office_cabal_support6", false, "") or held
        held = cw_6.observe(sq_atrium_dn_cabal_support1, "sq_atrium_dn_cabal_support1", false, "") or held
        held = cw_7.observe(sq_atrium_dn_cabal_support2, "sq_atrium_dn_cabal_support2", false, "") or held
        held = cw_8.observe(sq_atrium_dn_cabal_support3, "sq_atrium_dn_cabal_support3", false, "") or held
        held = cw_9.observe(sq_atrium_dn_cabal_support4, "sq_atrium_dn_cabal_support4", false, "") or held
        held = cw_10.observe(sq_atrium_dn_vex_cloud1, "sq_atrium_dn_vex_cloud1", false, "") or held
        held = cw_11.observe(sq_atrium_dn_vex_cloud2, "sq_atrium_dn_vex_cloud2", false, "") or held
        held = cw_12.observe(sq_atrium_dn_vex_anchor1, "sq_atrium_dn_vex_anchor1", false, "") or held
        held = cw_13.observe(sq_atrium_dn_vex_support1, "sq_atrium_dn_vex_support1", false, "") or held
        held = cw_14.observe(sq_atrium_dn_vex_support2, "sq_atrium_dn_vex_support2", false, "") or held
        held = cw_15.observe(sq_atrium_up_cabal_anchor1, "sq_atrium_up_cabal_anchor1", false, "") or held
        held = cw_16.observe(sq_atrium_up_cabal_support1, "sq_atrium_up_cabal_support1", false, "") or held
        held = cw_17.observe(sq_atrium_up_cabal_support2, "sq_atrium_up_cabal_support2", false, "") or held
        held = cw_18.observe(sq_atrium_up_cabal_support3, "sq_atrium_up_cabal_support3", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_mars_m03_penthouse: no squad report from the game yet in this world: waits hold")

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

def begin_office():
    sc_office.wake()

script sc_office():
    pt_office_entry.reset()
    sleep_until(pt_office_entry.is_triggered())
    fight([sq_office_cabal_support1, sq_office_cabal_support2], [])
    pt_office_mid.reset()
    sleep_until(pt_office_mid.is_triggered())
    fight([sq_office_cabal_support3, sq_office_cabal_support4], [])
    pt_office_exit.reset()
    sleep_until(pt_office_exit.is_triggered())
    fight([sq_office_cabal_support5, sq_office_cabal_support6], [])
    office_done = true

def begin_atrium():
    sc_atrium.wake()

script sc_atrium():
    pt_atrium_entry.reset()
    sleep_until(pt_atrium_entry.is_triggered())
    fight([sq_atrium_dn_cabal_support1, sq_atrium_dn_cabal_support2, sq_atrium_dn_cabal_support3, sq_atrium_dn_cabal_support4, sq_atrium_dn_vex_cloud1, sq_atrium_dn_vex_cloud2, sq_atrium_dn_vex_anchor1, sq_atrium_dn_vex_support1, sq_atrium_dn_vex_support2], [])
    pt_atrium_mid.reset()
    sleep_until(pt_atrium_mid.is_triggered())
    fight([sq_atrium_up_cabal_anchor1, sq_atrium_up_cabal_support1, sq_atrium_up_cabal_support2, sq_atrium_up_cabal_support3], [])
    atrium_done = true
