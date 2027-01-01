# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m7_selection\act_moon_m7_selection\enc_selection_m7.es
#
# The selection chamber: the bundle enc_selection_m7 (slice set 80). Written: the left and right
# twist troopers (sq_twist_left_trooper, sq_twist_right_trooper), the squads one run of the live
# capture serves. Written after Project Golden Age's recording of the original: the twist,
# chamber, cave, hall and deck squads at their volumes, the arena's Wizards and Knights at its
# own, and the three Thrall spawners' round while the Soul lives. Written: the oversoul prefab's
# squad (sp_specops_oversoul.sq_oversoul), placed as the boss phase starts (one run of the live
# capture shows it populated from the slice load) and waited on once the arena squads are dead
# (ours). His temperaments and wake follow one run of the live capture; whether he can be hurt
# while bound is open. Not written: the cave's Wizard, the arena's Thrall and minion squads (not
# in that recording), the boss objective obj_selection_m7_boss, the flame sequences, the
# enforcers, the oversoul's crystal, darkness and cast objects, the triggers and monitors): one
# run of the live capture does not serve them and what places them is not in the rows.

@activity_bundle("enc_selection_m7")
bool arena_done = false
bool arena_up = false
bool soul_up = false
trigger_volume tv_twist
player_trigger pt_twist bind(tv_twist)
trigger_volume tv_twist_chamber
player_trigger pt_twist_chamber bind(tv_twist_chamber)
trigger_volume tv_cave
player_trigger pt_cave bind(tv_cave)
trigger_volume tv_hall
player_trigger pt_hall bind(tv_hall)
trigger_volume tv_deck
player_trigger pt_deck bind(tv_deck)
trigger_volume tv_deck_ogre
player_trigger pt_deck_ogre bind(tv_deck_ogre)
trigger_volume tv_arena
player_trigger pt_arena bind(tv_arena)
squad sq_twist_trooper_a
squad sq_twist_trooper_b
squad sq_twist_trooper_c
squad sq_twist_trooper_d
squad sq_twist_knight_a
squad sq_twist_trooper_e
squad sq_twist_knight_b
squad sq_cave_trooper_a
squad sq_cave_trooper_b
squad sq_cave_trooper_c
squad sq_cave_thrall_a
squad sq_cave_thrall_b
squad sq_cave_thrall_c
squad sq_hall_trooper_a
squad sq_hall_trooper_b
squad sq_hall_knight
squad sq_hall_knight_cleaver
squad sq_deck_ogre
squad sq_deck_thrall_a
squad sq_deck_thrall_b
squad sq_arena_a_wizard_a
squad sq_arena_a_wizard_b
squad sq_arena_a_wizard_c
squad sq_arena_a_wizard_d
squad sq_arena_a_knight_a
squad sq_arena_a_knight_b
squad sq_arena_a_knight_c
squad sq_arena_a_knight_d
squad sq_twist_left_trooper
squad sq_twist_right_trooper
squad sq_arena_a_trooper_a
squad sq_arena_a_trooper_b
squad sq_arena_a_trooper_c
squad sq_arena_a_trooper_d
act_moon_m7_selection_oversoul sp_specops_oversoul
act_moon_m7_selection_thrall_spawn hive_crota_thrall_spawn_1
act_moon_m7_selection_thrall_spawn hive_crota_thrall_spawn_2
act_moon_m7_selection_thrall_spawn hive_crota_thrall_spawn_3
encounter_handle bundle_995fbd7f
act_moon_m7_selection_squadwait cw_0
act_moon_m7_selection_squadwait cw_1
act_moon_m7_selection_squadwait cw_2
act_moon_m7_selection_squadwait cw_3
sequence seq_ogre_announce  # recorded sequences

bool seq_at_d9e9400c = false  # recorded sequences
def arm_squad(sq):
    pass

# The wait on a squad (ours, see act_moon_m7_selection_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_arena_a_wizard_a:
        cw_0.mark()
    if sq == sq_arena_a_wizard_b:
        cw_1.mark()
    if sq == sq_arena_a_wizard_c:
        cw_2.mark()
    if sq == sq_arena_a_wizard_d:
        cw_3.mark()
    pass

def squad_gone(sq):
    if sq == sq_arena_a_wizard_a:
        return cw_0.gone(sq_arena_a_wizard_a, "sq_arena_a_wizard_a", false, "")
    if sq == sq_arena_a_wizard_b:
        return cw_1.gone(sq_arena_a_wizard_b, "sq_arena_a_wizard_b", false, "")
    if sq == sq_arena_a_wizard_c:
        return cw_2.gone(sq_arena_a_wizard_c, "sq_arena_a_wizard_c", false, "")
    if sq == sq_arena_a_wizard_d:
        return cw_3.gone(sq_arena_a_wizard_d, "sq_arena_a_wizard_d", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_arena_a_wizard_a, "sq_arena_a_wizard_a", false, "") or held
        held = cw_1.observe(sq_arena_a_wizard_b, "sq_arena_a_wizard_b", false, "") or held
        held = cw_2.observe(sq_arena_a_wizard_c, "sq_arena_a_wizard_c", false, "") or held
        held = cw_3.observe(sq_arena_a_wizard_d, "sq_arena_a_wizard_d", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m7_selection: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending():
            if idle_after([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d], []) > 0:
                cw_0.give_up("sq_arena_a_wizard_a", sq_arena_a_wizard_a, true)
                cw_1.give_up("sq_arena_a_wizard_b", sq_arena_a_wizard_b, true)
                cw_2.give_up("sq_arena_a_wizard_c", sq_arena_a_wizard_c, true)
                cw_3.give_up("sq_arena_a_wizard_d", sq_arena_a_wizard_d, true)
            elif (cw_0.met(sq_arena_a_wizard_a) or cw_1.met(sq_arena_a_wizard_b) or cw_2.met(sq_arena_a_wizard_c) or cw_3.met(sq_arena_a_wizard_d)) and fight_quiet([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d]):
                cw_0.leave_out("sq_arena_a_wizard_a", sq_arena_a_wizard_a)
                cw_1.leave_out("sq_arena_a_wizard_b", sq_arena_a_wizard_b)
                cw_2.leave_out("sq_arena_a_wizard_c", sq_arena_a_wizard_c)
                cw_3.leave_out("sq_arena_a_wizard_d", sq_arena_a_wizard_d)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_arena_a_wizard_a:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_arena_a_wizard_b:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_arena_a_wizard_c:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_arena_a_wizard_d:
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
    if sq == sq_arena_a_wizard_a:
        return cw_0.still_for()
    if sq == sq_arena_a_wizard_b:
        return cw_1.still_for()
    if sq == sq_arena_a_wizard_c:
        return cw_2.still_for()
    if sq == sq_arena_a_wizard_d:
        return cw_3.still_for()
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

# The rooms on the way in: Project Golden Age's recording of the original. Ours: a room also fills when the next one's volume is crossed.
def begin_way():
    sc_twist.wake()
    sc_chamber.wake()
    sc_cave.wake()
    sc_hall.wake()

script sc_twist():
    sleep_until(sq_twist_trooper_a.area_entered())
    pt_twist.reset()
    pt_twist_chamber.reset()
    sleep_until(pt_twist.is_triggered() or pt_twist_chamber.is_triggered())
    place_squads([sq_twist_trooper_a, sq_twist_trooper_b, sq_twist_trooper_c, sq_twist_trooper_d, sq_twist_knight_a], [])

script sc_chamber():
    sleep_until(sq_twist_trooper_e.area_entered())
    pt_cave.reset()
    sleep_until(pt_twist_chamber.is_triggered() or pt_cave.is_triggered())
    place_squads([sq_twist_trooper_e, sq_twist_knight_b], [])

script sc_cave():
    sleep_until(sq_cave_trooper_a.area_entered())
    pt_hall.reset()
    sleep_until(pt_cave.is_triggered() or pt_hall.is_triggered())
    place_squads([sq_cave_trooper_a, sq_cave_trooper_b, sq_cave_trooper_c, sq_cave_thrall_a, sq_cave_thrall_b, sq_cave_thrall_c], [])

script sc_hall():
    sleep_until(sq_hall_trooper_a.area_entered())
    sleep_until(pt_hall.is_triggered())
    place_squads([sq_hall_trooper_a, sq_hall_trooper_b, sq_hall_knight, sq_hall_knight_cleaver], [])

def begin_deck():
    place_soul()  # he hangs there before the party sees the arena
    sc_deck.wake()
    sc_arena_up.wake()

script sc_deck():
    sleep_until(sq_deck_ogre.area_entered())
    pt_deck.reset()
    pt_deck_ogre.reset()
    sleep_until(pt_deck.is_triggered() or pt_deck_ogre.is_triggered())
    place_squads([sq_deck_ogre, sq_deck_thrall_a, sq_deck_thrall_b], [])

script sc_arena_up():
    pt_arena.reset()
    sleep_until(pt_arena.is_triggered())
    place_arena()

def place_arena():
    if not arena_up:
        arena_up = true
        seq_at_d9e9400c = true  # recorded sequences
        place_squads([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d, sq_arena_a_knight_a, sq_arena_a_knight_b, sq_arena_a_knight_c, sq_arena_a_knight_d], [])

def place_twist():
    place_squads([sq_twist_left_trooper, sq_twist_right_trooper], [])

def place_soul():
    if not soul_up:
        soul_up = true
        sp_specops_oversoul.place_oversoul()

def begin_arena():
    sc_arena.wake()

# The arena squads and the oversoul (placed earlier, by place_soul()) are the fight (ours). The wake is 3.7 s after the last Waker in one run of the live
# capture: the shared wait already holds a count at 0 for 3 s before it says dead, so nothing is added. The later times are that run's, but for the berserk's.
script sc_arena():
    place_arena()
    sc_spawners.wake()
    sleep_until(squads_dead([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d], []))
    sp_specops_oversoul.wake()
    sleep(3)
    bundle_995fbd7f.wake_cues()
    sleep(5)
    place_squads([sq_arena_a_trooper_a, sq_arena_a_trooper_b, sq_arena_a_trooper_c, sq_arena_a_trooper_d], [])
    sleep_until_timeout(sp_specops_oversoul.oversoul_dead(), 42)  # ours: 50 s after the wake; the trigger is not known
    if not sp_specops_oversoul.oversoul_dead():
        sp_specops_oversoul.go_berserk()
    sleep_until(sp_specops_oversoul.oversoul_dead())
    sleep(3)  # as with every other squad: a count of 0 must last, a client can report one while a body changes hands
    sleep_until(sp_specops_oversoul.oversoul_dead())
    # the oversoul's death is the end, whoever else still stands (a player waited a minute with nothing left to shoot)
    sc_spawners.kill()
    bundle_995fbd7f.stop_music()
    arena_done = true

# The Thrall keep coming while the Soul lives.
script sc_spawners():
    while true:
        sleep(17.5)
        hive_crota_thrall_spawn_3.first_spot(5)
        sleep(37.1)
        hive_crota_thrall_spawn_1.second_spot()
        sleep(31.2)
        hive_crota_thrall_spawn_2.first_spot(5)
        sleep(29.6)
        hive_crota_thrall_spawn_3.second_spot()
        sleep(36.9)
        hive_crota_thrall_spawn_1.first_spot(4)
        sleep(10.5)
        hive_crota_thrall_spawn_2.first_spot(3)
        sleep(25.4)
        hive_crota_thrall_spawn_1.second_spot()
        sleep(10.2)
        hive_crota_thrall_spawn_2.second_spot()
        sleep(9.8)
        hive_crota_thrall_spawn_3.second_spot()
        sleep(23.3)
        hive_crota_thrall_spawn_1.first_spot(3)
        sleep(10.5)
        hive_crota_thrall_spawn_2.first_spot(3)
        sleep(10)
        hive_crota_thrall_spawn_3.first_spot(3)
        sleep(5.2)

def arena_cleared():
    return arena_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_twist_left_trooper.area_entered()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_deck_ogre.was_reported_alive())
    seq_ogre_announce.cue_start()

@startup()
script seq_cue_2():
    sleep_until(seq_at_d9e9400c)
    sleep(7.6)
    bundle_995fbd7f.seq_dialog_selection_boss.cue_start()

@startup()
script seq_cue_3():
    sleep_until(seq_at_d9e9400c)
    sleep(5.7)
    bundle_995fbd7f.seq_dialog_selection_crota_roar_3.cue_start()

@startup()
script seq_cue_4():
    sleep_until(sq_twist_trooper_a.area_entered())
    sleep(2)
    bundle_995fbd7f.seq_dialog_selection_kill_progress_a.cue_start()

@startup()
script seq_cue_5():
    sleep_until(sq_cave_trooper_a.was_reported_alive())
    bundle_995fbd7f.seq_dialog_selection_kill_progress_b.cue_start()

@startup()
script seq_cue_6():
    sleep_until(sq_deck_ogre.was_reported_alive())
    sleep(7)
    seq_ogre_announce.cue_stop()

@startup()
script seq_cue_7():
    sleep_until(seq_at_d9e9400c)
    sleep(12.7)
    bundle_995fbd7f.seq_dialog_selection_crota_roar_3.cue_stop()
# end of recorded sequences
