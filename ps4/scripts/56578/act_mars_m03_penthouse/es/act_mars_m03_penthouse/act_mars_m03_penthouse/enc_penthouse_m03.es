# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m03_penthouse\act_mars_m03_penthouse\enc_penthouse_m03.es
#
# The penthouse: the encounter of phase_m03_penthouse and phase_m03_penthouse_darkness, in the
# bundle enc_penthouse_m03 (slice set 136). Room 0 to 3: the first room's support, the second
# room's anchor and six supports, two supports of the third, and the last room's three waves with
# a major centurion. Authored from the row names; the order, and which squads come at which
# volume, are ours (the rows say neither). Not written: the courtyard door (object), the squad
# groups (the rows list no children), the second room's exit volume (pt_room2_exit) and the
# encounter's AI objectives.

@activity_bundle("enc_penthouse_m03")
bool waves_done = false
bool major_done = false
trigger_volume tv_room0_entry
player_trigger pt_room0_entry bind(tv_room0_entry)
trigger_volume tv_room1_entry
player_trigger pt_room1_entry bind(tv_room1_entry)
trigger_volume tv_room1_mid
player_trigger pt_room1_mid bind(tv_room1_mid)
trigger_volume tv_room2and3
player_trigger pt_room2and3 bind(tv_room2and3)
trigger_volume tv_room3_whole
player_trigger pt_room3_whole bind(tv_room3_whole)
squad_member sq_room3_wave3_major1__major_centurion
squad sq_room0_support1
squad sq_room1_anchor1
squad sq_room1_support1
squad sq_room1_support2
squad sq_room1_support3
squad sq_room1_support4
squad sq_room1_support5
squad sq_room1_support6
squad sq_room2_support1
squad sq_room2_support2
squad sq_room3_wave1_support1
squad sq_room3_wave1_support2
squad sq_room3_wave1_support3
squad sq_room3_wave2_support1
squad sq_room3_wave2_support2
squad sq_room3_wave2_support3
squad sq_room3_wave3_support1
squad sq_room3_wave3_support2
squad sq_room3_wave3_support3
squad sq_room3_wave3_major1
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
    if sq == sq_room0_support1:
        cw_0.mark()
    if sq == sq_room1_anchor1:
        cw_1.mark()
    if sq == sq_room1_support1:
        cw_2.mark()
    if sq == sq_room1_support2:
        cw_3.mark()
    if sq == sq_room1_support3:
        cw_4.mark()
    if sq == sq_room1_support4:
        cw_5.mark()
    if sq == sq_room1_support5:
        cw_6.mark()
    if sq == sq_room1_support6:
        cw_7.mark()
    if sq == sq_room2_support1:
        cw_8.mark()
    if sq == sq_room2_support2:
        cw_9.mark()
    if sq == sq_room3_wave1_support1:
        cw_10.mark()
    if sq == sq_room3_wave1_support2:
        cw_11.mark()
    if sq == sq_room3_wave1_support3:
        cw_12.mark()
    if sq == sq_room3_wave2_support1:
        cw_13.mark()
    if sq == sq_room3_wave2_support2:
        cw_14.mark()
    if sq == sq_room3_wave2_support3:
        cw_15.mark()
    if sq == sq_room3_wave3_support1:
        cw_16.mark()
    if sq == sq_room3_wave3_support2:
        cw_17.mark()
    if sq == sq_room3_wave3_support3:
        cw_18.mark()
    pass

def squad_gone(sq):
    if sq == sq_room0_support1:
        return cw_0.gone(sq_room0_support1, "sq_room0_support1", false, "")
    if sq == sq_room1_anchor1:
        return cw_1.gone(sq_room1_anchor1, "sq_room1_anchor1", false, "")
    if sq == sq_room1_support1:
        return cw_2.gone(sq_room1_support1, "sq_room1_support1", false, "")
    if sq == sq_room1_support2:
        return cw_3.gone(sq_room1_support2, "sq_room1_support2", false, "")
    if sq == sq_room1_support3:
        return cw_4.gone(sq_room1_support3, "sq_room1_support3", false, "")
    if sq == sq_room1_support4:
        return cw_5.gone(sq_room1_support4, "sq_room1_support4", false, "")
    if sq == sq_room1_support5:
        return cw_6.gone(sq_room1_support5, "sq_room1_support5", false, "")
    if sq == sq_room1_support6:
        return cw_7.gone(sq_room1_support6, "sq_room1_support6", false, "")
    if sq == sq_room2_support1:
        return cw_8.gone(sq_room2_support1, "sq_room2_support1", false, "")
    if sq == sq_room2_support2:
        return cw_9.gone(sq_room2_support2, "sq_room2_support2", false, "")
    if sq == sq_room3_wave1_support1:
        return cw_10.gone(sq_room3_wave1_support1, "sq_room3_wave1_support1", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave1_support2:
        return cw_11.gone(sq_room3_wave1_support2, "sq_room3_wave1_support2", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave1_support3:
        return cw_12.gone(sq_room3_wave1_support3, "sq_room3_wave1_support3", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave2_support1:
        return cw_13.gone(sq_room3_wave2_support1, "sq_room3_wave2_support1", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave2_support2:
        return cw_14.gone(sq_room3_wave2_support2, "sq_room3_wave2_support2", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave2_support3:
        return cw_15.gone(sq_room3_wave2_support3, "sq_room3_wave2_support3", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave3_support1:
        return cw_16.gone(sq_room3_wave3_support1, "sq_room3_wave3_support1", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave3_support2:
        return cw_17.gone(sq_room3_wave3_support2, "sq_room3_wave3_support2", true, "in the last fight of this world, before its end")
    if sq == sq_room3_wave3_support3:
        return cw_18.gone(sq_room3_wave3_support3, "sq_room3_wave3_support3", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_room0_support1, "sq_room0_support1", false, "") or held
        held = cw_1.observe(sq_room1_anchor1, "sq_room1_anchor1", false, "") or held
        held = cw_2.observe(sq_room1_support1, "sq_room1_support1", false, "") or held
        held = cw_3.observe(sq_room1_support2, "sq_room1_support2", false, "") or held
        held = cw_4.observe(sq_room1_support3, "sq_room1_support3", false, "") or held
        held = cw_5.observe(sq_room1_support4, "sq_room1_support4", false, "") or held
        held = cw_6.observe(sq_room1_support5, "sq_room1_support5", false, "") or held
        held = cw_7.observe(sq_room1_support6, "sq_room1_support6", false, "") or held
        held = cw_8.observe(sq_room2_support1, "sq_room2_support1", false, "") or held
        held = cw_9.observe(sq_room2_support2, "sq_room2_support2", false, "") or held
        held = cw_10.observe(sq_room3_wave1_support1, "sq_room3_wave1_support1", true, "in the last fight of this world, before its end") or held
        held = cw_11.observe(sq_room3_wave1_support2, "sq_room3_wave1_support2", true, "in the last fight of this world, before its end") or held
        held = cw_12.observe(sq_room3_wave1_support3, "sq_room3_wave1_support3", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(sq_room3_wave2_support1, "sq_room3_wave2_support1", true, "in the last fight of this world, before its end") or held
        held = cw_14.observe(sq_room3_wave2_support2, "sq_room3_wave2_support2", true, "in the last fight of this world, before its end") or held
        held = cw_15.observe(sq_room3_wave2_support3, "sq_room3_wave2_support3", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(sq_room3_wave3_support1, "sq_room3_wave3_support1", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(sq_room3_wave3_support2, "sq_room3_wave3_support2", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(sq_room3_wave3_support3, "sq_room3_wave3_support3", true, "in the last fight of this world, before its end") or held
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

def begin_rooms():
    sc_rooms.wake()

script sc_rooms():
    pt_room0_entry.reset()
    sleep_until(pt_room0_entry.is_triggered())
    fight([sq_room0_support1], [])
    pt_room1_entry.reset()
    sleep_until(pt_room1_entry.is_triggered())
    fight([sq_room1_anchor1, sq_room1_support1, sq_room1_support2, sq_room1_support3], [])
    pt_room1_mid.reset()
    sleep_until(pt_room1_mid.is_triggered())
    fight([sq_room1_support4, sq_room1_support5, sq_room1_support6], [])
    pt_room2and3.reset()
    sleep_until(pt_room2and3.is_triggered())
    fight([sq_room2_support1, sq_room2_support2], [])

def begin_room3():
    sc_room3.wake()

script sc_room3():
    pt_room3_whole.reset()
    sleep_until(pt_room3_whole.is_triggered())
    fight([sq_room3_wave1_support1, sq_room3_wave1_support2, sq_room3_wave1_support3], [])
    fight([sq_room3_wave2_support1, sq_room3_wave2_support2, sq_room3_wave2_support3], [])
    fight([sq_room3_wave3_support1, sq_room3_wave3_support2, sq_room3_wave3_support3], [])
    waves_done = true

def waves_cleared():
    return waves_done

def begin_major():
    sc_major.wake()

script sc_major():
    place_squads([sq_room3_wave3_major1], [])
    wait_fall(sq_room3_wave3_major1__major_centurion)
    major_done = true

def major_dead():
    return major_done
