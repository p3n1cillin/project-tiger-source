# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_venus_m05_vault\act_venus_m05_vault\enc_vault_m05.es
#
# The vault: the encounter of phase_vault_objective02, in the bundle enc_vault_m05 (slice set
# 208). Five waves of Fallen (wave0 to wave4, with a servitor major; no recording shows wave0 or
# wave3 placed, so they are only declared), two interior groups (int1, int2, with two vandals) and
# six follow squads, with the follow-up monitor and volume; the two ambush volumes are not used.
# Authored from the row names; the order of the groups is ours except wave4's, which recordings of
# the original show after the repairs. The interior groups stand by the conduits their places are
# nearest to (int1 the first, int2 the second): int1 comes as the power fails, int2 at the first
# repair, as in one measured run of the original. Not written: the dynamic and explosive candy
# objects, the 60 firing areas and their influencers, the squad groups (the rows list no
# children), the follow tasks (obj_vault_m05__task_follow and its stealth variant) and the kill
# volume.

@activity_bundle("enc_vault_m05")
bool defend_done = false
bool kill_done = false
player_monitor pm_follow_up
squad sq_wave0_f1
squad sq_wave0_f2
squad sq_wave3_f1
squad sq_wave3_f2
squad sq_wave3_f3
squad sq_wave3_f4
squad sq_wave3_f5
squad sq_wave1_f1
objective obj_vault_m05
squad sq_wave1_f4
squad sq_wave1_f2
squad sq_wave1_f3
squad sq_wave2_f1
squad sq_wave2_f2
squad sq_wave2_f4
squad sq_wave2_f3
squad sq_int1_f1
squad sq_int1_f2
squad sq_int1_f3
squad sq_int1_f4
squad sq_int1_f5
squad sq_int2_f1
squad sq_int2_f2
squad sq_int2_f3
squad sq_int2_f4
squad sq_int2_f5
squad sq_int2_f6
squad sq_wave4_f1
squad sq_wave4_f2
squad sq_wave4_f3
squad sq_wave4_f6
squad sq_wave4_f4
squad sq_wave4_f5
squad sq_follow_f1
squad sq_follow_f2
squad sq_follow_f3
squad sq_follow_f4
squad sq_follow_f5
squad sq_follow_f6
act_venus_m05_vault_squadwait cw_0
act_venus_m05_vault_squadwait cw_3
act_venus_m05_vault_squadwait cw_4
act_venus_m05_vault_squadwait cw_5
act_venus_m05_vault_squadwait cw_7
act_venus_m05_vault_squadwait cw_8
act_venus_m05_vault_squadwait cw_9
act_venus_m05_vault_squadwait cw_10
act_venus_m05_vault_squadwait cw_13
act_venus_m05_vault_squadwait cw_14
act_venus_m05_vault_squadwait cw_15
act_venus_m05_vault_squadwait cw_16
act_venus_m05_vault_squadwait cw_19
act_venus_m05_vault_squadwait cw_20
act_venus_m05_vault_squadwait cw_24
act_venus_m05_vault_squadwait cw_25
act_venus_m05_vault_squadwait cw_27
act_venus_m05_vault_squadwait cw_29
static_array<object, 15> candy_dynamic_objects
encounter_handle bundle_a7fdba00  # recorded sequences

def arm_squad(sq):
    sq.set_objective(obj_vault_m05)

# The wait on a squad (ours, see act_venus_m05_vault_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_wave1_f1:
        cw_0.mark()
    if sq == sq_wave1_f4:
        cw_3.mark()
    if sq == sq_wave2_f1:
        cw_4.mark()
    if sq == sq_wave2_f2:
        cw_5.mark()
    if sq == sq_wave2_f4:
        cw_7.mark()
    if sq == sq_wave4_f1:
        cw_8.mark()
    if sq == sq_wave4_f2:
        cw_9.mark()
    if sq == sq_wave4_f3:
        cw_10.mark()
    if sq == sq_wave4_f6:
        cw_13.mark()
    if sq == sq_int1_f1:
        cw_14.mark()
    if sq == sq_int1_f2:
        cw_15.mark()
    if sq == sq_int1_f3:
        cw_16.mark()
    if sq == sq_int2_f1:
        cw_19.mark()
    if sq == sq_int2_f2:
        cw_20.mark()
    if sq == sq_int2_f6:
        cw_24.mark()
    if sq == sq_follow_f1:
        cw_25.mark()
    if sq == sq_follow_f3:
        cw_27.mark()
    if sq == sq_follow_f5:
        cw_29.mark()
    pass

def squad_gone(sq):
    if sq == sq_wave1_f1:
        return cw_0.gone(sq_wave1_f1, "sq_wave1_f1", false, "")
    if sq == sq_wave1_f4:
        return cw_3.gone(sq_wave1_f4, "sq_wave1_f4", false, "")
    if sq == sq_wave2_f1:
        return cw_4.gone(sq_wave2_f1, "sq_wave2_f1", false, "")
    if sq == sq_wave2_f2:
        return cw_5.gone(sq_wave2_f2, "sq_wave2_f2", false, "")
    if sq == sq_wave2_f4:
        return cw_7.gone(sq_wave2_f4, "sq_wave2_f4", false, "")
    if sq == sq_wave4_f1:
        return cw_8.gone(sq_wave4_f1, "sq_wave4_f1", false, "")
    if sq == sq_wave4_f2:
        return cw_9.gone(sq_wave4_f2, "sq_wave4_f2", false, "")
    if sq == sq_wave4_f3:
        return cw_10.gone(sq_wave4_f3, "sq_wave4_f3", false, "")
    if sq == sq_wave4_f6:
        return cw_13.gone(sq_wave4_f6, "sq_wave4_f6", false, "")
    if sq == sq_int1_f1:
        return cw_14.gone(sq_int1_f1, "sq_int1_f1", false, "")
    if sq == sq_int1_f2:
        return cw_15.gone(sq_int1_f2, "sq_int1_f2", false, "")
    if sq == sq_int1_f3:
        return cw_16.gone(sq_int1_f3, "sq_int1_f3", false, "")
    if sq == sq_int2_f1:
        return cw_19.gone(sq_int2_f1, "sq_int2_f1", false, "")
    if sq == sq_int2_f2:
        return cw_20.gone(sq_int2_f2, "sq_int2_f2", false, "")
    if sq == sq_int2_f6:
        return cw_24.gone(sq_int2_f6, "sq_int2_f6", false, "")
    if sq == sq_follow_f1:
        return cw_25.gone(sq_follow_f1, "sq_follow_f1", true, "in the last fight of this world, before its end")
    if sq == sq_follow_f3:
        return cw_27.gone(sq_follow_f3, "sq_follow_f3", true, "in the last fight of this world, before its end")
    if sq == sq_follow_f5:
        return cw_29.gone(sq_follow_f5, "sq_follow_f5", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_wave1_f1, "sq_wave1_f1", false, "") or held
        held = cw_3.observe(sq_wave1_f4, "sq_wave1_f4", false, "") or held
        held = cw_4.observe(sq_wave2_f1, "sq_wave2_f1", false, "") or held
        held = cw_5.observe(sq_wave2_f2, "sq_wave2_f2", false, "") or held
        held = cw_7.observe(sq_wave2_f4, "sq_wave2_f4", false, "") or held
        held = cw_8.observe(sq_wave4_f1, "sq_wave4_f1", false, "") or held
        held = cw_9.observe(sq_wave4_f2, "sq_wave4_f2", false, "") or held
        held = cw_10.observe(sq_wave4_f3, "sq_wave4_f3", false, "") or held
        held = cw_13.observe(sq_wave4_f6, "sq_wave4_f6", false, "") or held
        held = cw_14.observe(sq_int1_f1, "sq_int1_f1", false, "") or held
        held = cw_15.observe(sq_int1_f2, "sq_int1_f2", false, "") or held
        held = cw_16.observe(sq_int1_f3, "sq_int1_f3", false, "") or held
        held = cw_19.observe(sq_int2_f1, "sq_int2_f1", false, "") or held
        held = cw_20.observe(sq_int2_f2, "sq_int2_f2", false, "") or held
        held = cw_24.observe(sq_int2_f6, "sq_int2_f6", false, "") or held
        held = cw_25.observe(sq_follow_f1, "sq_follow_f1", true, "in the last fight of this world, before its end") or held
        held = cw_27.observe(sq_follow_f3, "sq_follow_f3", true, "in the last fight of this world, before its end") or held
        held = cw_29.observe(sq_follow_f5, "sq_follow_f5", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_venus_m05_vault: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_19.pending() or cw_20.pending() or cw_24.pending() or cw_25.pending() or cw_27.pending() or cw_29.pending():
            if idle_after([sq_wave1_f1, sq_wave1_f4, sq_wave2_f1, sq_wave2_f2, sq_wave2_f4, sq_wave4_f1, sq_wave4_f2, sq_wave4_f3, sq_wave4_f6, sq_int1_f1, sq_int1_f2, sq_int1_f3, sq_int2_f1, sq_int2_f2, sq_int2_f6, sq_follow_f1, sq_follow_f3, sq_follow_f5], []) > 0:
                cw_0.give_up("sq_wave1_f1", sq_wave1_f1, true)
                cw_3.give_up("sq_wave1_f4", sq_wave1_f4, true)
                cw_4.give_up("sq_wave2_f1", sq_wave2_f1, false)
                cw_5.give_up("sq_wave2_f2", sq_wave2_f2, true)
                cw_7.give_up("sq_wave2_f4", sq_wave2_f4, false)
                cw_8.give_up("sq_wave4_f1", sq_wave4_f1, false)
                cw_9.give_up("sq_wave4_f2", sq_wave4_f2, false)
                cw_10.give_up("sq_wave4_f3", sq_wave4_f3, true)
                cw_13.give_up("sq_wave4_f6", sq_wave4_f6, true)
                cw_14.give_up("sq_int1_f1", sq_int1_f1, true)
                cw_15.give_up("sq_int1_f2", sq_int1_f2, true)
                cw_16.give_up("sq_int1_f3", sq_int1_f3, true)
                cw_19.give_up("sq_int2_f1", sq_int2_f1, true)
                cw_20.give_up("sq_int2_f2", sq_int2_f2, true)
                cw_24.give_up("sq_int2_f6", sq_int2_f6, true)
                cw_25.give_up("sq_follow_f1", sq_follow_f1, true)
                cw_27.give_up("sq_follow_f3", sq_follow_f3, true)
                cw_29.give_up("sq_follow_f5", sq_follow_f5, true)
            elif (cw_0.met(sq_wave1_f1) or cw_3.met(sq_wave1_f4) or cw_4.met(sq_wave2_f1) or cw_5.met(sq_wave2_f2) or cw_7.met(sq_wave2_f4) or cw_8.met(sq_wave4_f1) or cw_9.met(sq_wave4_f2) or cw_10.met(sq_wave4_f3) or cw_13.met(sq_wave4_f6) or cw_14.met(sq_int1_f1) or cw_15.met(sq_int1_f2) or cw_16.met(sq_int1_f3) or cw_19.met(sq_int2_f1) or cw_20.met(sq_int2_f2) or cw_24.met(sq_int2_f6) or cw_25.met(sq_follow_f1) or cw_27.met(sq_follow_f3) or cw_29.met(sq_follow_f5)) and fight_quiet([sq_wave1_f1, sq_wave1_f4, sq_wave2_f1, sq_wave2_f2, sq_wave2_f4, sq_wave4_f1, sq_wave4_f2, sq_wave4_f3, sq_wave4_f6, sq_int1_f1, sq_int1_f2, sq_int1_f3, sq_int2_f1, sq_int2_f2, sq_int2_f6, sq_follow_f1, sq_follow_f3, sq_follow_f5]):
                cw_0.leave_out("sq_wave1_f1", sq_wave1_f1)
                cw_3.leave_out("sq_wave1_f4", sq_wave1_f4)
                cw_4.leave_out("sq_wave2_f1", sq_wave2_f1)
                cw_5.leave_out("sq_wave2_f2", sq_wave2_f2)
                cw_7.leave_out("sq_wave2_f4", sq_wave2_f4)
                cw_8.leave_out("sq_wave4_f1", sq_wave4_f1)
                cw_9.leave_out("sq_wave4_f2", sq_wave4_f2)
                cw_10.leave_out("sq_wave4_f3", sq_wave4_f3)
                cw_13.leave_out("sq_wave4_f6", sq_wave4_f6)
                cw_14.leave_out("sq_int1_f1", sq_int1_f1)
                cw_15.leave_out("sq_int1_f2", sq_int1_f2)
                cw_16.leave_out("sq_int1_f3", sq_int1_f3)
                cw_19.leave_out("sq_int2_f1", sq_int2_f1)
                cw_20.leave_out("sq_int2_f2", sq_int2_f2)
                cw_24.leave_out("sq_int2_f6", sq_int2_f6)
                cw_25.leave_out("sq_follow_f1", sq_follow_f1)
                cw_27.leave_out("sq_follow_f3", sq_follow_f3)
                cw_29.leave_out("sq_follow_f5", sq_follow_f5)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_wave1_f1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave1_f4:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave2_f2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave4_f3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_wave4_f6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int1_f1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int1_f2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int1_f3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int2_f1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int2_f2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_int2_f6:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_follow_f1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_follow_f3:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_follow_f5:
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
    if sq == sq_wave1_f1:
        return cw_0.still_for()
    if sq == sq_wave1_f4:
        return cw_3.still_for()
    if sq == sq_wave2_f1:
        return cw_4.still_for()
    if sq == sq_wave2_f2:
        return cw_5.still_for()
    if sq == sq_wave2_f4:
        return cw_7.still_for()
    if sq == sq_wave4_f1:
        return cw_8.still_for()
    if sq == sq_wave4_f2:
        return cw_9.still_for()
    if sq == sq_wave4_f3:
        return cw_10.still_for()
    if sq == sq_wave4_f6:
        return cw_13.still_for()
    if sq == sq_int1_f1:
        return cw_14.still_for()
    if sq == sq_int1_f2:
        return cw_15.still_for()
    if sq == sq_int1_f3:
        return cw_16.still_for()
    if sq == sq_int2_f1:
        return cw_19.still_for()
    if sq == sq_int2_f2:
        return cw_20.still_for()
    if sq == sq_int2_f6:
        return cw_24.still_for()
    if sq == sq_follow_f1:
        return cw_25.still_for()
    if sq == sq_follow_f3:
        return cw_27.still_for()
    if sq == sq_follow_f5:
        return cw_29.still_for()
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

def begin_defend():
    sc_defend.wake()

# The pauses are the original's, measured in one run of it: 3 s after the first wave, 4 s after the second. The power fails there, and the
# first interior group comes with it, not at its ambush volume, which that run never armed.
script sc_defend():
    place_squads([sq_wave1_f1], [])
    sleep(6.5)
    place_squads([sq_wave1_f4], [])
    sleep_until(squads_dead([sq_wave1_f1, sq_wave1_f4], []))
    sleep(3)
    place_squads([sq_wave2_f1], [])
    sleep(10.9)
    place_squads([sq_wave2_f2, sq_wave2_f4], [])
    sleep_until(squads_dead([sq_wave2_f1, sq_wave2_f2, sq_wave2_f4], []))
    sleep(4)
    place_squads([sq_int1_f1, sq_int1_f2, sq_int1_f3], [])
    defend_done = true

def defended():
    return defend_done

# The second interior group comes with the first repair.
def begin_second_group():
    place_squads([sq_int2_f1, sq_int2_f2, sq_int2_f6], [])

# The big wave comes with the second repair; its last squad 55.7 s later in that run, or once the others are down (ours).
def begin_kill():
    sc_kill.wake()

script sc_kill():
    place_squads([sq_wave4_f1, sq_wave4_f2, sq_wave4_f3], [])
    sleep_until_timeout(squads_dead([sq_wave4_f1, sq_wave4_f2, sq_wave4_f3], []), 55.7)
    place_squads([sq_wave4_f6], [])
    sleep_until(squads_dead([sq_wave4_f1, sq_wave4_f2, sq_wave4_f3, sq_wave4_f6], []))
    sleep_until(squads_dead([sq_int1_f1, sq_int1_f2, sq_int1_f3], []))
    sleep_until(squads_dead([sq_int2_f1, sq_int2_f2, sq_int2_f6], []))
    sleep_until(pm_follow_up.was_entered() or pm_follow_up.test_any_inside())
    fight([sq_follow_f1, sq_follow_f3, sq_follow_f5], [])
    kill_done = true

def kill_cleared():
    return kill_done

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    candy_dynamic_objects[0].create()
    candy_dynamic_objects[10].create()
    candy_dynamic_objects[11].create()
    candy_dynamic_objects[12].create()
    candy_dynamic_objects[13].create()
    candy_dynamic_objects[14].create()
    candy_dynamic_objects[1].create()
    candy_dynamic_objects[2].create()
    candy_dynamic_objects[3].create()
    candy_dynamic_objects[4].create()
    candy_dynamic_objects[5].create()
    candy_dynamic_objects[6].create()
    candy_dynamic_objects[7].create()
    candy_dynamic_objects[8].create()
    candy_dynamic_objects[9].create()

@startup()
script sc_area():
    make_area()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_wave4_f1.was_reported_alive())
    sleep_until(sq_wave4_f1.alive_count() == 0)
    sleep(2.1)
    bundle_a7fdba00.seq_act_venus_m5_cue2_music.cue_mask(7)
# end of recorded sequences
