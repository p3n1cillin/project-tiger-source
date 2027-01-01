# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m7_selection\act_moon_m7_selection\enc_strength_m7.es
#
# Strength: the bundle enc_strength_m7 (slice set 88). Written after Project Golden Age's
# recording of the original: the first exploders and the three shriekers on arrival, the others at
# the strength triggers. Not written: the wizard (not in that recording) and the monitors.

@activity_bundle("enc_strength_m7")
trigger_volume tv_strength2
player_trigger pt_strength2 bind(tv_strength2)
trigger_volume tv_strength4
player_trigger pt_strength4 bind(tv_strength4)
trigger_volume tv_strength5
player_trigger pt_strength5 bind(tv_strength5)
squad sq_m7_exploder1
squad sq_m7_shrieker1
squad sq_m7_shrieker2
squad sq_m7_shrieker3
objective obj_strength_m7
squad sq_m7_exploder2
squad sq_m7_exploder3
squad sq_m7_exploder4
squad sq_m7_exploder5
squad sq_m7_exploder6
object o_gate_intro
object o_gate_selection
object o_gate_selection_b
object o_gate_rush
act_moon_m7_selection_squadwait cw_0
encounter_handle bundle_995fbd7f  # recorded sequences

bool seq_at_d0e4590c = false  # recorded sequences
def arm_squad(sq):
    sq.set_objective(obj_strength_m7)

# The wait on a squad (ours, see act_moon_m7_selection_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_m7_exploder3:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == sq_m7_exploder3:
        return cw_0.gone(sq_m7_exploder3, "sq_m7_exploder3", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_m7_exploder3, "sq_m7_exploder3", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_moon_m7_selection: no squad report from the game yet in this world: waits hold")
        if cw_0.pending():
            if idle_after([sq_m7_exploder3], []) > 0:
                cw_0.give_up("sq_m7_exploder3", sq_m7_exploder3, false)
            elif (cw_0.met(sq_m7_exploder3)) and fight_quiet([sq_m7_exploder3]):
                cw_0.leave_out("sq_m7_exploder3", sq_m7_exploder3)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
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
    if sq == sq_m7_exploder3:
        return cw_0.still_for()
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
    o_gate_intro.set_device_position(1)
    o_gate_selection.set_device_position(1)
    o_gate_selection_b.set_device_position(1)
    o_gate_rush.set_device_position(1)

# Who comes when: Project Golden Age's recording of the original.
def place_exploders():
    place_squads([sq_m7_exploder1, sq_m7_shrieker1, sq_m7_shrieker2, sq_m7_shrieker3], [])
    sc_room2.wake()
    sc_room3.wake()
    sc_room5.wake()

script sc_room2():
    sleep_until(sq_m7_exploder2.area_entered())
    pt_strength2.reset()
    pt_strength4.reset()
    sleep_until(pt_strength2.is_triggered() or pt_strength4.is_triggered())
    place_squads([sq_m7_exploder2], [])
    sleep(30.6)
    sq_m7_exploder2.respawn()
    sleep(5.3)
    sq_m7_exploder2.respawn()

script sc_room3():
    sleep_until(sq_m7_exploder3.area_entered())
    pt_strength5.reset()
    sleep_until(pt_strength4.is_triggered() or pt_strength5.is_triggered())
    place_squads([sq_m7_exploder3], [])
    sleep_until_timeout(squads_dead([sq_m7_exploder3], []), 34)
    place_squads([sq_m7_exploder4], [])

script sc_room5():
    sleep_until(sq_m7_exploder5.area_entered())
    sleep_until(pt_strength5.is_triggered())
    place_squads([sq_m7_exploder5, sq_m7_exploder6], [])
    seq_at_d0e4590c = true  # recorded sequences

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    o_gate_intro.create()
    o_gate_intro.set_device_position(1)
    o_gate_rush.create()
    o_gate_rush.set_device_position(1)
    o_gate_selection.create()
    o_gate_selection.set_device_position(1)
    o_gate_selection_b.create()
    o_gate_selection_b.set_device_position(1)

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(seq_at_d0e4590c)
    bundle_995fbd7f.seq_dialog_selection_crota_roar_2.cue_start()

@startup()
script seq_cue_2():
    sleep_until(seq_at_d0e4590c)
    sleep(7)
    bundle_995fbd7f.seq_dialog_selection_crota_roar_2.cue_stop()
# end of recorded sequences
