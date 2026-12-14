# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m4_uppercitadel\act_moon_m4_uppercitadel\enc_uppercitadel_m4.es
#
# The Upper Citadel: the encounter of phase_m4_uppercitadel and phase_m4_uppercitadel_darkness, in
# the bundle enc_uppercitadel_m4 (slice set 96). The overlook's anchor (with a knight) and
# supports, the chain room's anchor (with a wizard), melee and support squads and its four waves,
# and the sword prefab (sp_shared_uppercitadel_simple and the encounter's AI objectives are not
# written). Authored from the row names; the order, and which squads come at which volume, are
# ours (the rows say neither). Not written: the doors and gate locks (objects), the relic
# container (om_relic_container and its volume), the wizard's spawn performance, the kill volumes,
# the squad groups (the rows list no children), the overlook exit volume and the sword's shatter
# hop-on. Stand-ins (ours): the two waits on the chain room's volumes have a 45 s cap (an open
# value): the first counts from the start of the chain room phase (which follows the cleared
# overlook and the relic step), the second from when the room's own squads are dead. Which
# objective each squad has is read from its name: the room's own objective for the overlook and
# the room's first squads, and obj_uppercitadel_m4_w0 to _w3 for the waves of that number.

@activity_bundle("enc_uppercitadel_m4")
bool overlook_done = false
bool chainroom_done = false
trigger_volume tv_chainroom_enter
player_trigger pt_chainroom_enter bind(tv_chainroom_enter)
trigger_volume tv_chainroom_pool_approach
player_trigger pt_chainroom_pool_approach bind(tv_chainroom_pool_approach)
squad sq_overlook_anchor1
squad sq_overlook_support1
squad sq_overlook_support3
squad sq_overlook_support4
objective obj_uppercitadel_m4
squad sq_chainroom_anchor1
squad sq_chainroom_melee1
squad sq_chainroom_melee2
squad sq_chainroom_support1
squad sq_chainroom_support2
squad sq_chainroom_support3
squad sq_chainroom_support4
squad sq_chainroom_wave0_melee1
squad sq_chainroom_wave0_melee2
squad sq_chainroom_wave0_melee3
squad sq_chainroom_wave0_melee4
squad sq_chainroom_wave0_melee5
squad sq_chainroom_wave0_support1
squad sq_chainroom_wave0_support2
squad sq_chainroom_wave0_support3
squad sq_chainroom_wave0_support4
objective obj_uppercitadel_m4_w0
squad sq_chainroom_wave1_major1
squad sq_chainroom_wave1_melee1
squad sq_chainroom_wave1_melee2
squad sq_chainroom_wave1_melee3
objective obj_uppercitadel_m4_w1
squad sq_chainroom_wave2_major1
squad sq_chainroom_wave2_support1
squad sq_chainroom_wave2_support2
squad sq_chainroom_wave2_support3
objective obj_uppercitadel_m4_w2
squad sq_chainroom_wave3_major1
squad sq_chainroom_wave3_melee1
squad sq_chainroom_wave3_melee2
squad sq_chainroom_wave3_melee3
squad sq_chainroom_wave3_support1
squad sq_chainroom_wave3_support2
squad sq_chainroom_wave3_support3
objective obj_uppercitadel_m4_w3
object o_gate_lock01
object o_gate_lock02
object o_gate_lock03
act_moon_m4_uppercitadel_relic pf_sword_relic

def arm_squad(sq):
    pass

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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_gate_lock01.create()
    o_gate_lock01.set_device_position(1)
    o_gate_lock02.create()
    o_gate_lock02.set_device_position(1)
    o_gate_lock03.create()
    o_gate_lock03.set_device_position(1)

def begin_overlook():
    sc_overlook.wake()

script sc_overlook():
    sq_overlook_anchor1.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_overlook_anchor1.place()
    sq_overlook_support1.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_overlook_support1.place()
    sq_overlook_support3.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_overlook_support3.place()
    sq_overlook_support4.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_overlook_support4.place()
    sleep_until(squads_dead([sq_overlook_anchor1, sq_overlook_support1, sq_overlook_support3, sq_overlook_support4], []))
    overlook_done = true

def overlook_cleared():
    return overlook_done

def arm_relic():
    pf_sword_relic.arm()

def begin_chainroom():
    sc_chainroom.wake()

# The room's own squads at its entry, then the four waves once the party is at the pool.
script sc_chainroom():
    sleep_until_timeout(pt_chainroom_enter.is_triggered(), 45)  # open value: ours; the cap counts from the start of this phase, which follows the cleared overlook
    sq_chainroom_anchor1.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_chainroom_anchor1.place()
    sq_chainroom_melee1.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_chainroom_melee1.place()
    sq_chainroom_melee2.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_chainroom_melee2.place()
    sq_chainroom_support1.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_chainroom_support1.place()
    sq_chainroom_support2.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_chainroom_support2.place()
    sq_chainroom_support3.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_chainroom_support3.place()
    sq_chainroom_support4.set_objective(obj_uppercitadel_m4)  # ours (the room's own objective)
    sq_chainroom_support4.place()
    sleep_until(squads_dead([sq_chainroom_anchor1, sq_chainroom_melee1, sq_chainroom_melee2, sq_chainroom_support1, sq_chainroom_support2, sq_chainroom_support3, sq_chainroom_support4], []))
    sleep_until_timeout(pt_chainroom_pool_approach.is_triggered(), 45)  # open value: ours; the cap counts from when the room's squads are dead
    sq_chainroom_wave0_melee1.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_melee1.place()
    sq_chainroom_wave0_melee2.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_melee2.place()
    sq_chainroom_wave0_melee3.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_melee3.place()
    sq_chainroom_wave0_melee4.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_melee4.place()
    sq_chainroom_wave0_melee5.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_melee5.place()
    sq_chainroom_wave0_support1.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_support1.place()
    sq_chainroom_wave0_support2.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_support2.place()
    sq_chainroom_wave0_support3.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_support3.place()
    sq_chainroom_wave0_support4.set_objective(obj_uppercitadel_m4_w0)  # ours (wave 0, by name)
    sq_chainroom_wave0_support4.place()
    sleep_until(squads_dead([sq_chainroom_wave0_melee1, sq_chainroom_wave0_melee2, sq_chainroom_wave0_melee3, sq_chainroom_wave0_melee4, sq_chainroom_wave0_melee5, sq_chainroom_wave0_support1, sq_chainroom_wave0_support2, sq_chainroom_wave0_support3, sq_chainroom_wave0_support4], []))
    sq_chainroom_wave1_major1.set_objective(obj_uppercitadel_m4_w1)  # ours (wave 1, by name)
    sq_chainroom_wave1_major1.place()
    sq_chainroom_wave1_melee1.set_objective(obj_uppercitadel_m4_w1)  # ours (wave 1, by name)
    sq_chainroom_wave1_melee1.place()
    sq_chainroom_wave1_melee2.set_objective(obj_uppercitadel_m4_w1)  # ours (wave 1, by name)
    sq_chainroom_wave1_melee2.place()
    sq_chainroom_wave1_melee3.set_objective(obj_uppercitadel_m4_w1)  # ours (wave 1, by name)
    sq_chainroom_wave1_melee3.place()
    sleep_until(squads_dead([sq_chainroom_wave1_major1, sq_chainroom_wave1_melee1, sq_chainroom_wave1_melee2, sq_chainroom_wave1_melee3], []))
    sq_chainroom_wave2_major1.set_objective(obj_uppercitadel_m4_w2)  # ours (wave 2, by name)
    sq_chainroom_wave2_major1.place()
    sq_chainroom_wave2_support1.set_objective(obj_uppercitadel_m4_w2)  # ours (wave 2, by name)
    sq_chainroom_wave2_support1.place()
    sq_chainroom_wave2_support2.set_objective(obj_uppercitadel_m4_w2)  # ours (wave 2, by name)
    sq_chainroom_wave2_support2.place()
    sq_chainroom_wave2_support3.set_objective(obj_uppercitadel_m4_w2)  # ours (wave 2, by name)
    sq_chainroom_wave2_support3.place()
    sleep_until(squads_dead([sq_chainroom_wave2_major1, sq_chainroom_wave2_support1, sq_chainroom_wave2_support2, sq_chainroom_wave2_support3], []))
    sq_chainroom_wave3_major1.set_objective(obj_uppercitadel_m4_w3)  # ours (wave 3, by name)
    sq_chainroom_wave3_major1.place()
    sq_chainroom_wave3_melee1.set_objective(obj_uppercitadel_m4_w3)  # ours (wave 3, by name)
    sq_chainroom_wave3_melee1.place()
    sq_chainroom_wave3_melee2.set_objective(obj_uppercitadel_m4_w3)  # ours (wave 3, by name)
    sq_chainroom_wave3_melee2.place()
    sq_chainroom_wave3_melee3.set_objective(obj_uppercitadel_m4_w3)  # ours (wave 3, by name)
    sq_chainroom_wave3_melee3.place()
    sq_chainroom_wave3_support1.set_objective(obj_uppercitadel_m4_w3)  # ours (wave 3, by name)
    sq_chainroom_wave3_support1.place()
    sq_chainroom_wave3_support2.set_objective(obj_uppercitadel_m4_w3)  # ours (wave 3, by name)
    sq_chainroom_wave3_support2.place()
    sq_chainroom_wave3_support3.set_objective(obj_uppercitadel_m4_w3)  # ours (wave 3, by name)
    sq_chainroom_wave3_support3.place()
    sleep_until(squads_dead([sq_chainroom_wave3_major1, sq_chainroom_wave3_melee1, sq_chainroom_wave3_melee2, sq_chainroom_wave3_melee3, sq_chainroom_wave3_support1, sq_chainroom_wave3_support2, sq_chainroom_wave3_support3], []))
    chainroom_done = true

def chainroom_cleared():
    return chainroom_done
