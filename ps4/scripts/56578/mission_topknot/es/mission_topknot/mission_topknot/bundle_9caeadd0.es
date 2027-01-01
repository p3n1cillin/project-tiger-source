# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_topknot\mission_topknot\bundle_9caeadd0.es
#
# The tower: the bundle 0x9caeadd0 (slice set 136; no name found for it). Written: the squads one
# run of the live capture shows change after the party enters slice 136, in that order (the first
# three door minions, then the sixth and seventh, the first door anchor, the fourth and fifth door
# minions; the visage; the gladiator and the ogre; then the first arena anchor, the first arena
# minion and the fourth arena anchor). The split into the door steps, the visage and the henchmen
# steps is ours. Not written: the other door and arena squads, the portal blight, the gladiator's
# immune hop-on and filter, his and the Visage's performances, the monitors, the triggers and the
# objectives: one run of the live capture does not show them change and what places them is not in
# the rows.

@activity_bundle(0x9caeadd0)
bool door_done = false
bool backfield_in = false
bool henchmen_done = false
trigger_volume midfield_volume
player_trigger midfield_trigger bind(midfield_volume)
trigger_volume backfield_volume
player_trigger backfield_trigger bind(backfield_volume)
device entrance_lure_device
device encounter_lure_device
performance ogre_machine
hop_on ogre_immune_hopon
object_filter ogre_immune_filter
squad door_minion1_squad
squad door_minion2_squad
squad door_minion3_squad
squad door_minion6_squad
squad door_minion7_squad
squad door_anchor1_squad
squad door_minion4_squad
squad door_minion5_squad
squad visage_squad
squad gladiator_squad
squad ogre_squad
squad arena_anchor1_squad
squad arena_minion1_squad
squad arena_anchor4_squad
mission_topknot_squadwait cw_0
mission_topknot_squadwait cw_1
mission_topknot_squadwait cw_2
mission_topknot_squadwait cw_3
mission_topknot_squadwait cw_4
mission_topknot_squadwait cw_5
mission_topknot_squadwait cw_6
mission_topknot_squadwait cw_7
mission_topknot_squadwait cw_8
mission_topknot_squadwait cw_9
mission_topknot_squadwait cw_10
encounter_handle bundle_a8d24bcb  # recorded sequences

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_topknot_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == door_minion1_squad:
        cw_0.mark()
    if sq == door_minion2_squad:
        cw_1.mark()
    if sq == door_minion3_squad:
        cw_2.mark()
    if sq == door_minion4_squad:
        cw_3.mark()
    if sq == door_minion5_squad:
        cw_4.mark()
    if sq == door_minion6_squad:
        cw_5.mark()
    if sq == door_minion7_squad:
        cw_6.mark()
    if sq == door_anchor1_squad:
        cw_7.mark()
    if sq == visage_squad:
        cw_8.mark()
    if sq == gladiator_squad:
        cw_9.mark()
    if sq == ogre_squad:
        cw_10.mark()
    pass

def squad_gone(sq):
    if sq == door_minion1_squad:
        return cw_0.gone(door_minion1_squad, "door_minion1_squad", false, "")
    if sq == door_minion2_squad:
        return cw_1.gone(door_minion2_squad, "door_minion2_squad", false, "")
    if sq == door_minion3_squad:
        return cw_2.gone(door_minion3_squad, "door_minion3_squad", false, "")
    if sq == door_minion4_squad:
        return cw_3.gone(door_minion4_squad, "door_minion4_squad", false, "")
    if sq == door_minion5_squad:
        return cw_4.gone(door_minion5_squad, "door_minion5_squad", false, "")
    if sq == door_minion6_squad:
        return cw_5.gone(door_minion6_squad, "door_minion6_squad", false, "")
    if sq == door_minion7_squad:
        return cw_6.gone(door_minion7_squad, "door_minion7_squad", false, "")
    if sq == door_anchor1_squad:
        return cw_7.gone(door_anchor1_squad, "door_anchor1_squad", false, "")
    if sq == visage_squad:
        return cw_8.gone(visage_squad, "visage_squad", false, "")
    if sq == gladiator_squad:
        return cw_9.gone(gladiator_squad, "gladiator_squad", true, "in the last fight of this world, before its end")
    if sq == ogre_squad:
        return cw_10.gone(ogre_squad, "ogre_squad", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(door_minion1_squad, "door_minion1_squad", false, "") or held
        held = cw_1.observe(door_minion2_squad, "door_minion2_squad", false, "") or held
        held = cw_2.observe(door_minion3_squad, "door_minion3_squad", false, "") or held
        held = cw_3.observe(door_minion4_squad, "door_minion4_squad", false, "") or held
        held = cw_4.observe(door_minion5_squad, "door_minion5_squad", false, "") or held
        held = cw_5.observe(door_minion6_squad, "door_minion6_squad", false, "") or held
        held = cw_6.observe(door_minion7_squad, "door_minion7_squad", false, "") or held
        held = cw_7.observe(door_anchor1_squad, "door_anchor1_squad", false, "") or held
        held = cw_8.observe(visage_squad, "visage_squad", false, "") or held
        held = cw_9.observe(gladiator_squad, "gladiator_squad", true, "in the last fight of this world, before its end") or held
        held = cw_10.observe(ogre_squad, "ogre_squad", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_topknot: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending():
            if idle_after([door_minion1_squad, door_minion2_squad, door_minion3_squad, door_minion4_squad, door_minion5_squad, door_minion6_squad, door_minion7_squad, door_anchor1_squad, visage_squad, gladiator_squad, ogre_squad], []) > 0:
                cw_0.give_up("door_minion1_squad", door_minion1_squad, false)
                cw_1.give_up("door_minion2_squad", door_minion2_squad, false)
                cw_2.give_up("door_minion3_squad", door_minion3_squad, false)
                cw_3.give_up("door_minion4_squad", door_minion4_squad, false)
                cw_4.give_up("door_minion5_squad", door_minion5_squad, false)
                cw_5.give_up("door_minion6_squad", door_minion6_squad, false)
                cw_6.give_up("door_minion7_squad", door_minion7_squad, false)
                cw_7.give_up("door_anchor1_squad", door_anchor1_squad, true)
                cw_8.give_up("visage_squad", visage_squad, true)
                cw_9.give_up("gladiator_squad", gladiator_squad, true)
                cw_10.give_up("ogre_squad", ogre_squad, true)
            elif (cw_0.met(door_minion1_squad) or cw_1.met(door_minion2_squad) or cw_2.met(door_minion3_squad) or cw_3.met(door_minion4_squad) or cw_4.met(door_minion5_squad) or cw_5.met(door_minion6_squad) or cw_6.met(door_minion7_squad) or cw_7.met(door_anchor1_squad) or cw_8.met(visage_squad) or cw_9.met(gladiator_squad) or cw_10.met(ogre_squad)) and fight_quiet([door_minion1_squad, door_minion2_squad, door_minion3_squad, door_minion4_squad, door_minion5_squad, door_minion6_squad, door_minion7_squad, door_anchor1_squad, visage_squad, gladiator_squad, ogre_squad]):
                cw_0.leave_out("door_minion1_squad", door_minion1_squad)
                cw_1.leave_out("door_minion2_squad", door_minion2_squad)
                cw_2.leave_out("door_minion3_squad", door_minion3_squad)
                cw_3.leave_out("door_minion4_squad", door_minion4_squad)
                cw_4.leave_out("door_minion5_squad", door_minion5_squad)
                cw_5.leave_out("door_minion6_squad", door_minion6_squad)
                cw_6.leave_out("door_minion7_squad", door_minion7_squad)
                cw_7.leave_out("door_anchor1_squad", door_anchor1_squad)
                cw_8.leave_out("visage_squad", visage_squad)
                cw_9.leave_out("gladiator_squad", gladiator_squad)
                cw_10.leave_out("ogre_squad", ogre_squad)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == door_anchor1_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == visage_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == gladiator_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == ogre_squad:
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
    if sq == door_minion1_squad:
        return cw_0.still_for()
    if sq == door_minion2_squad:
        return cw_1.still_for()
    if sq == door_minion3_squad:
        return cw_2.still_for()
    if sq == door_minion4_squad:
        return cw_3.still_for()
    if sq == door_minion5_squad:
        return cw_4.still_for()
    if sq == door_minion6_squad:
        return cw_5.still_for()
    if sq == door_minion7_squad:
        return cw_6.still_for()
    if sq == door_anchor1_squad:
        return cw_7.still_for()
    if sq == visage_squad:
        return cw_8.still_for()
    if sq == gladiator_squad:
        return cw_9.still_for()
    if sq == ogre_squad:
        return cw_10.still_for()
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

def rest_lures():
    entrance_lure_device.set_device_position(0)
    encounter_lure_device.set_device_position(0)

def open_entrance_lure():
    entrance_lure_device.set_device_position(1)

def open_encounter_lure():
    encounter_lure_device.set_device_position(1)

def begin_door():
    sc_door.wake()

# The order is one run of the live capture; the clocks are Project Golden Age's recording of the original. While the door's champion lives his two groups fill up again.
script sc_door():
    place_squads([door_minion1_squad, door_minion2_squad, door_minion3_squad], [])
    sc_backfield.wake()
    midfield_trigger.reset()
    sleep_until_timeout(midfield_trigger.is_triggered(), 4.3)
    place_squads([door_minion6_squad, door_minion7_squad], [])
    sleep(4)
    place_squads([door_anchor1_squad], [])
    sc_refill.wake()
    sleep_until(backfield_in and squads_dead([door_minion1_squad, door_minion2_squad, door_minion3_squad, door_minion4_squad, door_minion5_squad, door_minion6_squad, door_minion7_squad, door_anchor1_squad], []))
    sc_refill.kill()
    door_done = true

script sc_backfield():
    backfield_trigger.reset()
    sleep_until_timeout(backfield_trigger.is_triggered(), 34)
    place_squads([door_minion4_squad, door_minion5_squad], [])
    backfield_in = true

# The recording adds seven to the one and six to the other within 70 s, one at a time; a refill here brings what is missing.
script sc_refill():
    for round in [1, 2, 3]:
        sleep(14)
        if not squads_dead([door_anchor1_squad], []):
            door_minion6_squad.respawn()
        sleep(10)
        if not squads_dead([door_anchor1_squad], []):
            door_minion7_squad.respawn()

def door_cleared():
    return door_done

def place_visage():
    place_squads([visage_squad], [])

def visage_gone():
    return squads_dead([visage_squad], [])

def begin_henchmen():
    sc_henchmen.wake()

# The order is one run of the live capture; the clocks are Project Golden Age's recording of the original. The room keeps filling while the Colossus and the Ogre stand; their deaths end it.
script sc_henchmen():
    place_squads([gladiator_squad], [])
    sc_arena.wake()
    sleep(12.2)
    ogre_immune_filter.clear()
    ogre_immune_filter.add(ogre_squad)
    ogre_immune_hopon.set_filter(ogre_immune_filter)
    place_squads([ogre_squad], [])
    ogre_machine.start_performance("0x36CD86BB", "complete")
    sc_entrance.wake()
    sleep_until(squads_dead([gladiator_squad, ogre_squad], []))
    sc_arena.kill()
    henchmen_done = true

# His entrance: the content's own (spawn_monster_closet_intro). That nobody can hurt him meanwhile is inferred from the names of
# the rows; the 5 s are ours. They run on the clock alone, so he cannot stay out of reach.
script sc_entrance():
    sleep(5)
    ogre_immune_hopon.clear_filter()

script sc_arena():
    sleep(7)
    place_squads([arena_anchor1_squad], [])
    sleep(20)
    place_squads([arena_minion1_squad], [])
    sleep(24.9)
    arena_anchor1_squad.respawn()
    sleep(20.1)
    arena_minion1_squad.respawn()
    sleep(25.8)
    arena_anchor1_squad.respawn()
    place_squads([arena_anchor4_squad], [])
    sleep(19)
    arena_minion1_squad.respawn()

def henchmen_cleared():
    return henchmen_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return door_minion1_squad.area_entered()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(visage_squad.was_reported_alive())
    bundle_a8d24bcb.top0070_dialogue.cue_start()

@startup()
script seq_cue_2():
    sleep_until(visage_squad.was_reported_alive())
    sleep(0.9)
    bundle_a8d24bcb.top0080_dialogue.cue_start()
# end of recorded sequences
