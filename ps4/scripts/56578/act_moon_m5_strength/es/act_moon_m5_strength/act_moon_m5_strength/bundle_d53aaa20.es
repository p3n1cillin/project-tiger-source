# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m5_strength\act_moon_m5_strength\bundle_d53aaa20.es
#
# The chamber: the bundle 0xd53aaa20 (slice set 88; no name found for it). Written: the four gate
# objects (o_gate_rush, o_gate_intro, o_gate_selection, o_gate_swords) with their moves, the dark
# ritual squad (sq_dark_ritual) and the anomaly prefab (specops_moon_anomaly: o_darkness,
# o_traveler_shard, o_wizard_aura, its wizard-cast filter and hop-on), the waves (the exploders,
# knights and troopers of a and b, the minibosses, the thrall miniboss and the last troopers) with
# the announce sequences, the ogre's roar, the Void hop-on's filter clearing, the strength music
# and its switch masks, and the leftover troopers' kill. Every squad is placed on a task of the
# bundle's one AI objective: which task goes with which squad is one capture-timed run's reading
# (the tasks themselves are the export's; open). Device positions: 1 opens a gate, 0 shuts it; the
# value is the one other missions' devices are read with, not read from these rows. Not written:
# sq_thrall, sq_thrall_intro, sq_thrall_exploders_a2 and _b3, sq_minibosses_tier2, the lasers,
# ghosts and the damage void, the hazard filter, the action points and the squad groups: nothing
# says what places them. Which of the squads of the waves the client reports and how is not known
# here.

@activity_bundle(0xd53aaa20)
bool first_wave_done = false
bool waves_complete = false
bool ritual_started = false
object o_gate_rush
object o_gate_intro
object o_gate_selection
object o_gate_swords
objective obj_strength_ch1
squad sq_dark_ritual
squad sq_thrall_exploders_a1
squad sq_knights_a
squad sq_troopers_a
squad sq_thrall_exploders_b1
squad sq_thrall_exploders_b2
squad sq_knights_b
squad sq_troopers_b
squad sq_minibosses
squad sq_thrall_miniboss
squad sq_troopers_c
trigger_volume tv_gate
player_trigger pt_gate bind(tv_gate)
trigger_volume tv_gate_rush
player_trigger pt_gate_rush bind(tv_gate_rush)
sequence seq_wave_announce1
sequence seq_wave_announce3
sequence seq_ogreroar_close
hop_on ho_void_t01
act_moon_m5_strength_anomaly specops_moon_anomaly
encounter_handle bundle_f385d0ca

def arm_squad(sq):
    sq.set_objective(obj_strength_ch1)

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    for sq in squads:
        if sq.alive_count() > 0:
            return false
    return true

def arrays_dead(groups):
    for group in groups:
        for sq in group:
            if sq.alive_count() > 0:
                return false
    return true

def squads_dead(squads, groups):
    return group_dead(squads) and arrays_dead(groups)

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_ritual():
    sc_ritual.wake()

def begin_waves():
    sc_waves.wake()

def begin_shard():
    sc_shard.wake()

def first_wave_cleared():
    return first_wave_done

def all_waves_done():
    return waves_complete

def place_on_task(sq, task):
    sq.set_objective(obj_strength_ch1)
    sq.set_task(task)
    sq.place()

# A squad placed on its task is waited on until it has been seen standing and then fallen. The wait to see it standing is capped (an open
# value, ours): a squad the party killed before it was waited on is never seen standing again, and would hold the waves for ever.
def sleep_until_dead(sq):
    sleep_until_timeout(sq.alive_count() > 0, 20)
    sleep_until(sq.alive_count() == 0)

# The four gates exist from the start. The rush gate moves when its trigger fires, a pause later: the position value 1 is the one the
# other missions' gates are sent (read from a different mission's device, not from these rows). Stand-in (ours): if the trigger is never
# reported, the gate moves when the ritual starts, so a party is never shut out of the chamber.
@startup()
script sc_chamber_main():
    o_gate_rush.create()
    o_gate_intro.create()
    o_gate_selection.create()
    o_gate_swords.create()
    sq_dark_ritual.set_objective(obj_strength_ch1)
    sleep_until(pt_gate_rush.is_triggered() or ritual_started)
    sleep(1)  # open value: from one capture run
    o_gate_rush.set_device_position(1)

# The strength music starts when the party passes the gate and steps up with the ritual and the waves (the waves' steps are in sc_waves).
@startup()
script sc_strength_music():
    sleep_until(pt_gate.is_triggered())
    sleep(1)  # open value: from one capture run
    bundle_f385d0ca.strength_music_start()
    bundle_f385d0ca.strength_music_mask(1)
    sleep(2)  # open value: from one capture run
    bundle_f385d0ca.strength_line()
    sleep_until(sq_dark_ritual.alive_count() > 0)
    sleep(1)  # open value: from one capture run
    bundle_f385d0ca.strength_music_mask(3)
    sleep_until(specops_moon_anomaly.o_darkness.get_device_position() >= 0.5)
    sleep(1)  # open value: from one capture run
    bundle_f385d0ca.strength_music_mask(7)

# The three wizards cast on the shard; the first to fall breaks the casting.
script sc_ritual():
    ritual_started = true
    sleep(6)  # open value: from one capture run
    place_on_task(sq_dark_ritual, "0xE3CC09AD")  # which task is the wizards' is from one capture run
    sleep(1)  # open value: from one capture run
    specops_moon_anomaly.arm()
    specops_moon_anomaly.cast_by(sq_dark_ritual)
    o_gate_intro.set_device_position(1)
    sleep_until(sq_dark_ritual.alive_count() >= 3)
    sleep_until(sq_dark_ritual.alive_count() < 3)
    specops_moon_anomaly.set_position(0.5)  # extrapolated value (see the anomaly class)
    specops_moon_anomaly.break_cast()

# The waves, in the order and with the gate moves one capture-timed run shows; the pauses are open values, the waits on a squad's death
# are not. Gate position 0 shuts a gate, 1 opens it (the same extrapolation as above).
script sc_waves():
    o_gate_intro.set_device_position(0)
    pt_gate.reset()
    sleep(7)  # open value: from one capture run
    place_on_task(sq_thrall_exploders_a1, "0x8FC74ADA")
    o_gate_selection.set_device_position(1)
    seq_wave_announce1.start()
    bundle_f385d0ca.strength_music_mask(15)
    sleep(8)  # open value: from one capture run
    place_on_task(sq_knights_a, "0xBB715615")
    place_on_task(sq_troopers_a, "0x7E57303C")
    sleep(9)  # open value: from one capture run
    sq_troopers_a.set_task("0x263BE300")
    sleep_until_dead(sq_troopers_a)
    first_wave_done = true
    sleep(1)  # open value: from one capture run
    place_on_task(sq_thrall_exploders_b1, "0x8FC74ADA")
    sleep(5)  # open value: from one capture run
    place_on_task(sq_thrall_exploders_b2, "0x8FC74ADA")
    o_gate_intro.set_device_position(1)
    seq_wave_announce3.start()
    bundle_f385d0ca.strength_music_mask(31)
    sleep(5)  # open value: from one capture run
    place_on_task(sq_knights_b, "0x8FC74ADA")
    place_on_task(sq_troopers_b, "0x6F64E317")
    sleep_until_dead(sq_knights_b)
    sq_troopers_b.set_task("0xEF8C8A0E")
    sleep_until_dead(sq_troopers_b)
    sleep(9)  # open value: from one capture run
    seq_ogreroar_close.start()
    sleep(1)  # open value: from one capture run
    place_on_task(sq_minibosses, "0x9FB5090E")
    o_gate_swords.set_device_position(1)
    bundle_f385d0ca.strength_music_mask(63)
    sleep(1)  # open value: from one capture run
    place_on_task(sq_thrall_miniboss, "0x8FC74ADA")
    sleep(1)  # open value: from one capture run
    place_on_task(sq_troopers_c, "0xB0A871C3")
    sleep_until_dead(sq_minibosses)
    sleep(1)  # open value: from one capture run
    sq_troopers_c.kill()
    ho_void_t01.clear_filter()
    bundle_f385d0ca.strength_music_mask(127)
    waves_complete = true

# The end of the ritual: the anomaly rises, then the aura, the shard and the darkness are taken away.
script sc_shard():
    sleep(1)  # open value: from one capture run
    specops_moon_anomaly.set_position(1)  # extrapolated value (see the anomaly class)
    sleep(5)  # open value: from one capture run
    specops_moon_anomaly.o_wizard_aura.delete_object()
    sleep(7)  # open value: from one capture run
    specops_moon_anomaly.o_traveler_shard.delete_object()
    sleep(11)  # open value: from one capture run
    specops_moon_anomaly.o_darkness.delete_object()
