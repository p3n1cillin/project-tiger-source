# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m1_launchtubes\act_moon_m1_launchtubes\bundle_43f9e8c0.es
#
# The launch tubes: in the bundle 0x43f9e8c0 (no name found for it), woken on entering slice 25 in
# the capture. The gate and the court take their tasks, delays and order from the 56578 reference
# notes of it, written here from tables. shut_gate() makes the great gate (created without a
# position, so shut) and its three rune locks; unlock_gate() deletes the locks (the reference
# deletes them, never creates them) and orders the gate open. begin_gate() is the player back at
# the gate after the Hive cinematic: two seconds on the gate's Knights and first thrall go in on
# their tasks, two on the thrall is retasked to the loiter task and the other three thralls come
# in on the objective a second apart (the reference only sets the objective; placing them there,
# on the first thrall's task, is ours: the original's gate fight has more thralls). The court: the
# turret group at pt_spawn_court_turret and the interior groups at pt_spawn_court_interior, each
# on its task, the volumes reset as the gate opens; the Knight (sq_court_high_b) goes in on its
# task when the party reaches the Ghost, its spawn performance started (place_knight(); the
# reference only sets the court groups' tasks; the original's Acolytes stand in the hall on
# arrival, so this places them at the same volumes). Written, ours: the helipad, tube and end
# squads, placed in the capture's order; the reference does not script them. The waits for a
# volume have no cap, as the reference has none. Not written: the gate's music, the Ghost's line
# and the tubes' ramps.

@activity_bundle(0x43f9e8c0)
bool helipad_done = false
object o_gate_intro
object o_gate_lock01
object o_gate_lock02
object o_gate_lock03
squad sq_gate_knights
squad sq_gate_thrall_intro
squad sq_gate_thrall_a
squad sq_gate_thrall_c
squad sq_gate_thrall_d
squad sq_court_low_a
squad sq_court_high_a
squad sq_court_high_a_b
squad sq_court_high_b
performance sq_court_high_b_major_spawn_performance
trigger_volume tv_spawn_court_turret
player_trigger pt_spawn_court_turret bind(tv_spawn_court_turret)
trigger_volume tv_spawn_court_interior
player_trigger pt_spawn_court_interior bind(tv_spawn_court_interior)
squad sq_hp_1_troopers_l
squad sq_hp_1_troopers_r
squad sq_hp_2_thrall
squad sq_hp_3_thrall
squad sq_hp_2_troopers
squad sq_hp_2_troopers_tower
objective obj_launchtubes_ch01_m03_friendly
object o_gate_exit_ketch
object o_gate_exit
object o_gate_blocker
act_moon_m1_launchtubes_squadwait cw_0
act_moon_m1_launchtubes_squadwait cw_1
act_moon_m1_launchtubes_squadwait cw_2
act_moon_m1_launchtubes_squadwait cw_3
act_moon_m1_launchtubes_squadwait cw_4
act_moon_m1_launchtubes_squadwait cw_5
act_moon_m1_launchtubes_squadwait cw_6
encounter_handle bundle_d66ce681  # recorded sequences

def arm_squad(sq):
    sq.set_objective(obj_launchtubes_ch01_m03_friendly)

# The wait on a squad (ours, see act_moon_m1_launchtubes_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_hp_1_troopers_l:
        cw_0.mark()
    if sq == sq_hp_1_troopers_r:
        cw_1.mark()
    if sq == sq_hp_2_thrall:
        cw_2.mark()
    if sq == sq_hp_3_thrall:
        cw_3.mark()
    if sq == sq_hp_2_troopers:
        cw_4.mark()
    if sq == sq_hp_2_troopers_tower:
        cw_5.mark()
    if sq == sq_court_high_b:
        cw_6.mark()
    pass

def squad_gone(sq):
    if sq == sq_hp_1_troopers_l:
        return cw_0.gone(sq_hp_1_troopers_l, "sq_hp_1_troopers_l", false, "")
    if sq == sq_hp_1_troopers_r:
        return cw_1.gone(sq_hp_1_troopers_r, "sq_hp_1_troopers_r", false, "")
    if sq == sq_hp_2_thrall:
        return cw_2.gone(sq_hp_2_thrall, "sq_hp_2_thrall", false, "")
    if sq == sq_hp_3_thrall:
        return cw_3.gone(sq_hp_3_thrall, "sq_hp_3_thrall", false, "")
    if sq == sq_hp_2_troopers:
        return cw_4.gone(sq_hp_2_troopers, "sq_hp_2_troopers", false, "")
    if sq == sq_hp_2_troopers_tower:
        return cw_5.gone(sq_hp_2_troopers_tower, "sq_hp_2_troopers_tower", false, "")
    if sq == sq_court_high_b:
        return cw_6.gone(sq_court_high_b, "sq_court_high_b", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_hp_1_troopers_l, "sq_hp_1_troopers_l", false, "") or held
        held = cw_1.observe(sq_hp_1_troopers_r, "sq_hp_1_troopers_r", false, "") or held
        held = cw_2.observe(sq_hp_2_thrall, "sq_hp_2_thrall", false, "") or held
        held = cw_3.observe(sq_hp_3_thrall, "sq_hp_3_thrall", false, "") or held
        held = cw_4.observe(sq_hp_2_troopers, "sq_hp_2_troopers", false, "") or held
        held = cw_5.observe(sq_hp_2_troopers_tower, "sq_hp_2_troopers_tower", false, "") or held
        held = cw_6.observe(sq_court_high_b, "sq_court_high_b", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m1_launchtubes: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending():
            if idle_after([sq_hp_1_troopers_l, sq_hp_1_troopers_r, sq_hp_2_thrall, sq_hp_3_thrall, sq_hp_2_troopers, sq_hp_2_troopers_tower, sq_court_high_b], []) > 0:
                cw_0.give_up("sq_hp_1_troopers_l", sq_hp_1_troopers_l, true)
                cw_1.give_up("sq_hp_1_troopers_r", sq_hp_1_troopers_r, true)
                cw_2.give_up("sq_hp_2_thrall", sq_hp_2_thrall, false)
                cw_3.give_up("sq_hp_3_thrall", sq_hp_3_thrall, false)
                cw_4.give_up("sq_hp_2_troopers", sq_hp_2_troopers, true)
                cw_5.give_up("sq_hp_2_troopers_tower", sq_hp_2_troopers_tower, true)
                cw_6.give_up("sq_court_high_b", sq_court_high_b, true)
            elif (cw_0.met(sq_hp_1_troopers_l) or cw_1.met(sq_hp_1_troopers_r) or cw_2.met(sq_hp_2_thrall) or cw_3.met(sq_hp_3_thrall) or cw_4.met(sq_hp_2_troopers) or cw_5.met(sq_hp_2_troopers_tower) or cw_6.met(sq_court_high_b)) and fight_quiet([sq_hp_1_troopers_l, sq_hp_1_troopers_r, sq_hp_2_thrall, sq_hp_3_thrall, sq_hp_2_troopers, sq_hp_2_troopers_tower, sq_court_high_b]):
                cw_0.leave_out("sq_hp_1_troopers_l", sq_hp_1_troopers_l)
                cw_1.leave_out("sq_hp_1_troopers_r", sq_hp_1_troopers_r)
                cw_2.leave_out("sq_hp_2_thrall", sq_hp_2_thrall)
                cw_3.leave_out("sq_hp_3_thrall", sq_hp_3_thrall)
                cw_4.leave_out("sq_hp_2_troopers", sq_hp_2_troopers)
                cw_5.leave_out("sq_hp_2_troopers_tower", sq_hp_2_troopers_tower)
                cw_6.leave_out("sq_court_high_b", sq_court_high_b)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_hp_1_troopers_l:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hp_1_troopers_r:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hp_2_troopers:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_hp_2_troopers_tower:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_court_high_b:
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
    if sq == sq_hp_1_troopers_l:
        return cw_0.still_for()
    if sq == sq_hp_1_troopers_r:
        return cw_1.still_for()
    if sq == sq_hp_2_thrall:
        return cw_2.still_for()
    if sq == sq_hp_3_thrall:
        return cw_3.still_for()
    if sq == sq_hp_2_troopers:
        return cw_4.still_for()
    if sq == sq_hp_2_troopers_tower:
        return cw_5.still_for()
    if sq == sq_court_high_b:
        return cw_6.still_for()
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
    o_gate_exit_ketch.create()
    o_gate_exit.create()
    o_gate_blocker.create()

def begin_helipad():
    helipad.wake()

script helipad():
    place_squads([sq_hp_1_troopers_l, sq_hp_1_troopers_r, sq_hp_2_thrall, sq_hp_3_thrall, sq_hp_2_troopers_tower], [])
    arm_squad(sq_hp_2_troopers)
    sq_hp_2_troopers.set_task("0xFD01CE49")  # ours (name match)
    carry_mark(sq_hp_2_troopers)
    sq_hp_2_troopers.place()
    sleep_until(squads_dead([sq_hp_1_troopers_l, sq_hp_1_troopers_r, sq_hp_2_thrall, sq_hp_3_thrall, sq_hp_2_troopers, sq_hp_2_troopers_tower], []))
    helipad_done = true

def shut_gate():
    o_gate_intro.create()
    o_gate_lock01.create()
    o_gate_lock02.create()
    o_gate_lock03.create()

# Before the film, not after it: see the header.
def unlock_gate():
    o_gate_lock01.delete_object()
    o_gate_lock02.delete_object()
    o_gate_lock03.delete_object()
    o_gate_intro.set_device_position(1)

def begin_gate():
    # ours: once more for a slow client, as the recording repeats it (608.4 s). The film dropped the bundle, so it may be
    # ignored; on a gate that is not there (after a hard wipe) it makes nothing.
    o_gate_intro.snap_device_position(1)
    open_gate.wake()
    at_spawn_court_turret.wake()
    at_spawn_court_interior.wake()

script open_gate():
    sleep(2)
    pt_spawn_court_turret.reset()
    pt_spawn_court_interior.reset()
    arm_squad(sq_gate_knights)
    arm_squad(sq_gate_thrall_intro)
    sq_gate_knights.set_task("0x08537110")
    sq_gate_knights.place()
    sq_gate_thrall_intro.set_task("0xEC99A71D")
    sq_gate_thrall_intro.place()
    sleep(2)
    arm_squad(sq_gate_thrall_c)
    sq_gate_thrall_c.set_task("0xA422EB12")  # ours: the intro thrall's task
    sq_gate_thrall_c.place()
    keep_c.wake()
    sq_gate_thrall_intro.set_task("0xA422EB12")
    sleep(1)
    arm_squad(sq_gate_thrall_d)
    sq_gate_thrall_d.set_task("0xA422EB12")  # ours: the intro thrall's task
    sq_gate_thrall_d.place()
    keep_d.wake()
    sleep(1)
    arm_squad(sq_gate_thrall_a)
    sq_gate_thrall_a.set_task("0xA422EB12")  # ours: the intro thrall's task
    sq_gate_thrall_a.place()
    keep_a.wake()

# Three stand at a time and the fallen are replaced, nine or ten in all (Project Golden Age's recording).
def keep_three(sq, total):
    placed = 3
    sleep_until_timeout(sq.was_reported_alive(), 10)
    while placed < total and sq.was_reported_alive():
        sleep_until(sq.alive_count() < 3)
        placed = placed + 3 - sq.alive_count()
        sq.respawn()
        sleep(2)

script keep_c():
    keep_three(sq_gate_thrall_c, 9)

script keep_d():
    keep_three(sq_gate_thrall_d, 9)

script keep_a():
    keep_three(sq_gate_thrall_a, 10)

def court_interior_reached():
    return pt_spawn_court_interior.is_triggered()

script at_spawn_court_turret():
    sleep_until(pt_spawn_court_turret.is_triggered())
    arm_squad(sq_court_low_a)
    sq_court_low_a.set_task("0x229BBEA8")
    sq_court_low_a.place()

script at_spawn_court_interior():
    sleep_until(pt_spawn_court_interior.is_triggered())
    arm_squad(sq_court_high_a)
    sq_court_high_a.set_task("0x9F6DB313")
    sq_court_high_a.place()
    arm_squad(sq_court_high_a_b)
    sq_court_high_a_b.set_task("0x9F6DB313")
    sq_court_high_a_b.place()

# The Knight comes in when the player reaches the Ghost (the phase calls this once it has).
def place_knight():
    arm_squad(sq_court_high_b)
    sq_court_high_b.set_task("0x5DC1A5B7")
    carry_mark(sq_court_high_b)
    sq_court_high_b.place()
    sq_court_high_b_major_spawn_performance.start_performance("0x567ACCC7")

# The fight behind the gate ends with the Knight: the tubes beyond stay empty in Project Golden Age's recording.
def begin_court():
    place_knight()

def knight_dead():
    return squads_dead([sq_court_high_b], [])

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_gate_knights.area_entered()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_gate_thrall_c.was_reported_alive())
    sleep_until(sq_gate_thrall_c.alive_count() == 0)
    sleep(0.4)
    bundle_d66ce681.seq_music_launchtubes.cue_mask(31)

@startup()
script seq_cue_2():
    sleep_until(sq_court_high_a_b.was_reported_alive())
    sleep_until(sq_court_high_a_b.alive_count() == 0)
    sleep(0.5)
    bundle_d66ce681.seq_music_launchtubes.cue_mask(63)

@startup()
script seq_cue_3():
    sleep_until(sq_court_high_a.was_reported_alive())
    sleep_until(sq_court_high_a.alive_count() == 0)
    bundle_d66ce681.seq_music_launchtubes.cue_stop()
# end of recorded sequences
