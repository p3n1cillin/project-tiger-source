# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_reliquary\strike_reliquary\enc_crypt_reliquary.es
#
# The crypt: the encounter of fodder_crypt and kill_crypt, in the bundle whose group id is
# 0xd420fc29 (slice set 40, region crypt; its name was not found, so the file name is ours). The
# hallway's Fallen (the variable squads: the bundle's own names have a hallway with fodder, a
# backstop and a captain, and footage of the original shows a Captain there), the two servitors
# of the intro, and the boss fight: the anchor squad with its ultra, and the Shanks he calls in
# (the squads named stage1 minigunners, stage2 exploders and stage3 snipers: footage shows three
# stages with those covers, and turret and exploder Shanks). The row is named test_squad_anchor
# in the content; that it is the boss is our reading and stays open: it has the only ultra of
# the bundle. The Taken variable squads (names with taken) are not placed. Authored from the row
# names; the order of the squads is ours. Not written: the shank spawn machines, the sliding and
# the blind cover, the shank doors, the slide and freeze hop-ons, the boss arena monitor, the
# blight prefab and the Taken mines. The transition door and the arena's lights are device rows:
# one run of the live capture creates the door and the right side's lights at 1 while the party
# is still in Mind A, turns the right side off and the left on during the boss fight (that this
# is as the anchor squad comes is inferred) and all off at its end. The two pillars and the
# middle light follow the boss's health (sc_arena); the other later light changes of that run
# and the shank doors (object rows) are not ordered.

@activity_bundle(0xD420FC29)
bool fodder_done = false
bool intro_done = false
bool boss_done = false
objective objective_reliquary_crypt
object o_crypt_entrance_door
object o_cover_stage1
object o_cover_stage2
object o_cover_stage3
object o_capacitor_1
object o_capacitor_2
object o_capacitor_3
object o_arc_hall_b
object o_arc_hall_a
object o_arc_a
object o_arc_b
object o_arc_c
object o_arc_horiz_a
object o_arc_horiz_b
squad sq_stage1_minigunners
squad sq_stage1_minigunners_1
squad sq_stage1_minigunners_2
squad sq_stage1_minigunners_3
squad sq_stage1_minigunners_4
squad sq_stage1_minigunners_5
squad sq_stage1_minigunners_6
squad sq_stage1_minigunners_7
squad sq_stage2_exploders
squad sq_stage2_exploders_1
squad sq_stage2_exploders_2
squad sq_stage2_exploders_3
squad sq_stage2_exploders_4
squad sq_stage2_exploders_5
squad sq_stage2_exploders_6
squad sq_stage2_exploders_7
squad sq_stage3_snipers
squad sq_stage3_snipers_1
squad sq_stage3_snipers_2
squad sq_stage3_snipers_3
squad sq_stage3_snipers_4
squad sq_stage3_snipers_5
squad test_squad_anchor
squad_member test_squad_anchor__ultra
squad sq_fallen_variable
squad sq_fallen_variable_1
squad sq_fallen_variable_2
squad sq_fallen_variable_2a
squad sq_intro_servitor_1
squad sq_intro_servitor_2
device device_crypt_pillar_left
device device_crypt_pillar_right
device device_crypt_transition_door
device device_crypt_lights_arenaleft_floor
device device_crypt_lights_arenaleft_stairs
device device_crypt_lights_arenaleft_ceiling
device device_crypt_lights_arenaleft_pillar
device device_crypt_lights_arenaleft_pillar_1
device device_crypt_lights_arenaright_ceiling
device device_crypt_lights_arenaright_floor
device device_crypt_lights_arenaright_stairs
device device_crypt_lights_arenaright_hall
device device_crypt_lights_arenacenter
strike_reliquary_squadwait cw_0
strike_reliquary_squadwait cw_1
strike_reliquary_squadwait cw_2
strike_reliquary_squadwait cw_3
strike_reliquary_squadwait cw_4
strike_reliquary_squadwait cw_5
strike_reliquary_squadwait cw_6
encounter_handle bundle_43d0e587  # recorded sequences

# The wait on a squad (ours, see strike_reliquary_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_fallen_variable:
        cw_0.mark()
    if sq == sq_fallen_variable_1:
        cw_1.mark()
    if sq == sq_fallen_variable_2:
        cw_2.mark()
    if sq == sq_fallen_variable_2a:
        cw_3.mark()
    if sq == sq_intro_servitor_1:
        cw_4.mark()
    if sq == sq_intro_servitor_2:
        cw_5.mark()
    if sq == test_squad_anchor:
        cw_6.mark()
    pass

def squad_gone(sq):
    if sq == sq_fallen_variable:
        return cw_0.gone(sq_fallen_variable, "sq_fallen_variable", false, "")
    if sq == sq_fallen_variable_1:
        return cw_1.gone(sq_fallen_variable_1, "sq_fallen_variable_1", false, "")
    if sq == sq_fallen_variable_2:
        return cw_2.gone(sq_fallen_variable_2, "sq_fallen_variable_2", false, "")
    if sq == sq_fallen_variable_2a:
        return cw_3.gone(sq_fallen_variable_2a, "sq_fallen_variable_2a", false, "")
    if sq == sq_intro_servitor_1:
        return cw_4.gone(sq_intro_servitor_1, "sq_intro_servitor_1", false, "")
    if sq == sq_intro_servitor_2:
        return cw_5.gone(sq_intro_servitor_2, "sq_intro_servitor_2", false, "")
    if sq == test_squad_anchor:
        return cw_6.gone(test_squad_anchor, "test_squad_anchor", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_fallen_variable, "sq_fallen_variable", false, "") or held
        held = cw_1.observe(sq_fallen_variable_1, "sq_fallen_variable_1", false, "") or held
        held = cw_2.observe(sq_fallen_variable_2, "sq_fallen_variable_2", false, "") or held
        held = cw_3.observe(sq_fallen_variable_2a, "sq_fallen_variable_2a", false, "") or held
        held = cw_4.observe(sq_intro_servitor_1, "sq_intro_servitor_1", false, "") or held
        held = cw_5.observe(sq_intro_servitor_2, "sq_intro_servitor_2", false, "") or held
        held = cw_6.observe(test_squad_anchor, "test_squad_anchor", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_reliquary: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending():
            if idle_after([sq_fallen_variable, sq_fallen_variable_1, sq_fallen_variable_2, sq_fallen_variable_2a, sq_intro_servitor_1, sq_intro_servitor_2, test_squad_anchor], []) > 0:
                cw_0.give_up("sq_fallen_variable", sq_fallen_variable, true)
                cw_1.give_up("sq_fallen_variable_1", sq_fallen_variable_1, true)
                cw_2.give_up("sq_fallen_variable_2", sq_fallen_variable_2, true)
                cw_3.give_up("sq_fallen_variable_2a", sq_fallen_variable_2a, false)
                cw_4.give_up("sq_intro_servitor_1", sq_intro_servitor_1, true)
                cw_5.give_up("sq_intro_servitor_2", sq_intro_servitor_2, true)
                cw_6.give_up("test_squad_anchor", test_squad_anchor, true)
            elif (cw_0.met(sq_fallen_variable) or cw_1.met(sq_fallen_variable_1) or cw_2.met(sq_fallen_variable_2) or cw_3.met(sq_fallen_variable_2a) or cw_4.met(sq_intro_servitor_1) or cw_5.met(sq_intro_servitor_2) or cw_6.met(test_squad_anchor)) and fight_quiet([sq_fallen_variable, sq_fallen_variable_1, sq_fallen_variable_2, sq_fallen_variable_2a, sq_intro_servitor_1, sq_intro_servitor_2, test_squad_anchor]):
                cw_0.leave_out("sq_fallen_variable", sq_fallen_variable)
                cw_1.leave_out("sq_fallen_variable_1", sq_fallen_variable_1)
                cw_2.leave_out("sq_fallen_variable_2", sq_fallen_variable_2)
                cw_3.leave_out("sq_fallen_variable_2a", sq_fallen_variable_2a)
                cw_4.leave_out("sq_intro_servitor_1", sq_intro_servitor_1)
                cw_5.leave_out("sq_intro_servitor_2", sq_intro_servitor_2)
                cw_6.leave_out("test_squad_anchor", test_squad_anchor)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_fallen_variable:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_variable_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_fallen_variable_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_intro_servitor_1:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_intro_servitor_2:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == test_squad_anchor:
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
    if sq == sq_fallen_variable:
        return cw_0.still_for()
    if sq == sq_fallen_variable_1:
        return cw_1.still_for()
    if sq == sq_fallen_variable_2:
        return cw_2.still_for()
    if sq == sq_fallen_variable_2a:
        return cw_3.still_for()
    if sq == sq_intro_servitor_1:
        return cw_4.still_for()
    if sq == sq_intro_servitor_2:
        return cw_5.still_for()
    if sq == test_squad_anchor:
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
        carry_mark(sq)
        sq.place()

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

# Place a group and wait for it to be dead.
def fight(squads):
    place_group(squads)
    sleep_until(group_dead(squads))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_fodder():
    # the way into the crypt: stand-in, opened as the phase that walks in starts and never shut
    o_crypt_entrance_door.set_device_position(1)
    sc_fodder.wake()

script sc_fodder():
    fight([sq_fallen_variable, sq_fallen_variable_1, sq_fallen_variable_2, sq_fallen_variable_2a])
    fodder_done = true

def fodder_cleared():
    return fodder_done

def begin_intro():
    sc_intro.wake()

script sc_intro():
    fight([sq_intro_servitor_1, sq_intro_servitor_2])
    intro_done = true

def intro_cleared():
    return intro_done

def begin_boss():
    sc_boss.wake()

script sc_boss():
    switch_lights()
    sc_arcs.wake()
    sc_arena.wake()
    # the content has an order for each of his stages (boss_stage1 to 3, names found by their hashes); with none of the later two he stayed
    # in his first way to fight. Recorded: the first. At which health the others come is ours, with the arena
    test_squad_anchor.set_objective(objective_reliquary_crypt)
    test_squad_anchor.set_task("boss_stage1")
    place_group([test_squad_anchor])
    sc_calls.wake()
    sleep_until(group_dead([test_squad_anchor]))
    boss_done = true

script sc_arcs():
    while not boss_done:
        o_arc_hall_b.create()
        sleep(2)
        o_arc_hall_a.create()
        sleep(2)
        o_arc_hall_b.delete_object()
        sleep(2)
        o_arc_hall_a.delete_object()
        sleep(2)
    o_arc_hall_b.delete_object()
    o_arc_hall_a.delete_object()

# The arena changes with each third of his health, as footage of two runs of the original shows and says: the coolers stand from the
# start, go at two thirds and protective plates come about 6 s later; at one third the plates go, lower covers come, and about 10 s later
# the energy cores are open, with lightning between them. Inferred from the names: which object rows those are. The pillars and the
# middle light: a recording raises them in the fight and lowers them about two minutes later, as long as the plates stood in the footage.
script sc_arena():
    o_cover_stage1.create()
    o_cover_stage1.set_device_position(0)
    o_cover_stage2.create()
    o_cover_stage2.set_device_position(0)
    o_cover_stage3.create()
    o_cover_stage3.set_device_position(0)
    lower_middle()
    o_cover_stage1.set_device_position(1)
    sleep_until_timeout(test_squad_anchor__ultra.is_alive(), 30)  # open value: ours
    sleep_until(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66)
    test_squad_anchor.set_task("boss_stage2")
    o_cover_stage1.set_device_position(0)
    sleep_until_timeout(boss_done, 6)
    if not boss_done:
        o_cover_stage2.set_device_position(1)
        raise_middle()
    sleep_until(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33)
    test_squad_anchor.set_task("boss_stage3")
    o_cover_stage2.set_device_position(0)
    lower_middle()
    if not boss_done:
        o_cover_stage3.set_device_position(1)
    sleep_until_timeout(boss_done, 10)
    if not boss_done:
        o_capacitor_1.snap_device_position(1)
        o_capacitor_1.create()
        o_capacitor_2.snap_device_position(1)
        o_capacitor_2.create()
        o_capacitor_3.snap_device_position(1)
        o_capacitor_3.create()
        sc_lightning.wake()
    sleep_until(boss_done)
    o_cover_stage3.set_device_position(0)
    o_capacitor_1.set_device_position(0)
    o_capacitor_2.set_device_position(0)
    o_capacitor_3.set_device_position(0)

# which arcs strike together, and that they keep the hall's recorded rhythm: ours
script sc_lightning():
    while not boss_done:
        o_arc_a.create()
        o_arc_b.create()
        o_arc_c.create()
        sleep(2)
        o_arc_horiz_a.create()
        o_arc_horiz_b.create()
        sleep(2)
        o_arc_a.delete_object()
        o_arc_b.delete_object()
        o_arc_c.delete_object()
        sleep(2)
        o_arc_horiz_a.delete_object()
        o_arc_horiz_b.delete_object()
        sleep(2)
    o_arc_a.delete_object()
    o_arc_b.delete_object()
    o_arc_c.delete_object()
    o_arc_horiz_a.delete_object()
    o_arc_horiz_b.delete_object()

# He calls his Shanks in again and again, one kind for each third of his health (two runs of the original, footage: the first
# call about 15 s after he comes, then one as each stage starts and one about every 30 s). Two a call, three calls
# a stage, are ours: the original calls more in the second. Nothing waits on them.
script sc_calls():
    sleep_until_timeout(test_squad_anchor__ultra.is_alive(), 30)  # open value: ours
    sleep(15)
    if not (boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66):
        place_group([sq_stage1_minigunners, sq_stage1_minigunners_1])
    sleep_until_timeout(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66, 30)
    if not (boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66):
        place_group([sq_stage1_minigunners_2, sq_stage1_minigunners_3])
    sleep_until_timeout(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66, 30)
    if not (boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66):
        place_group([sq_stage1_minigunners_4, sq_stage1_minigunners_5])
    sleep_until_timeout(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66, 30)
    sleep_until(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.66)
    if not (boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33):
        place_group([sq_stage2_exploders, sq_stage2_exploders_1])
    sleep_until_timeout(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33, 30)
    if not (boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33):
        place_group([sq_stage2_exploders_2, sq_stage2_exploders_3])
    sleep_until_timeout(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33, 30)
    if not (boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33):
        place_group([sq_stage2_exploders_4, sq_stage2_exploders_5])
    sleep_until_timeout(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33, 30)
    sleep_until(boss_done or test_squad_anchor__ultra.get_health_fraction() <= 0.33)
    if not boss_done:
        place_group([sq_stage3_snipers, sq_stage3_snipers_1])
    sleep_until_timeout(boss_done, 30)
    if not boss_done:
        place_group([sq_stage3_snipers_2, sq_stage3_snipers_3])
    sleep_until_timeout(boss_done, 30)
    if not boss_done:
        place_group([sq_stage3_snipers_4, sq_stage3_snipers_5])
    sleep_until_timeout(boss_done, 30)

def boss_dead():
    return boss_done

def open_way():
    device_crypt_transition_door.set_device_position(1)
    device_crypt_lights_arenaright_floor.set_device_position(1)
    device_crypt_lights_arenaright_stairs.set_device_position(1)
    device_crypt_lights_arenaright_ceiling.set_device_position(1)
    device_crypt_lights_arenaright_hall.set_device_position(1)
    device_crypt_lights_arenaleft_floor.set_device_position(0)
    device_crypt_lights_arenaleft_stairs.set_device_position(0)
    device_crypt_lights_arenaleft_ceiling.set_device_position(0)
    device_crypt_lights_arenaleft_pillar.set_device_position(0)
    device_crypt_lights_arenaleft_pillar_1.set_device_position(0)

def switch_lights():
    device_crypt_lights_arenaright_floor.set_device_position(0)
    device_crypt_lights_arenaright_stairs.set_device_position(0)
    device_crypt_lights_arenaright_ceiling.set_device_position(0)
    device_crypt_lights_arenaright_hall.set_device_position(0)
    device_crypt_lights_arenaleft_floor.set_device_position(1)
    device_crypt_lights_arenaleft_stairs.set_device_position(1)
    device_crypt_lights_arenaleft_ceiling.set_device_position(1)
    device_crypt_lights_arenaleft_pillar.set_device_position(1)
    device_crypt_lights_arenaleft_pillar_1.set_device_position(1)

def lights_out():
    device_crypt_lights_arenaright_floor.set_device_position(0)
    device_crypt_lights_arenaright_stairs.set_device_position(0)
    device_crypt_lights_arenaright_ceiling.set_device_position(0)
    device_crypt_lights_arenaright_hall.set_device_position(0)
    device_crypt_lights_arenaleft_floor.set_device_position(0)
    device_crypt_lights_arenaleft_stairs.set_device_position(0)
    device_crypt_lights_arenaleft_ceiling.set_device_position(0)
    device_crypt_lights_arenaleft_pillar.set_device_position(0)
    device_crypt_lights_arenaleft_pillar_1.set_device_position(0)

def raise_middle():
    device_crypt_pillar_left.set_device_position(1)
    device_crypt_pillar_right.set_device_position(1)
    device_crypt_lights_arenacenter.set_device_position(1)

def lower_middle():
    device_crypt_pillar_left.set_device_position(0)
    device_crypt_pillar_right.set_device_position(0)
    device_crypt_lights_arenacenter.set_device_position(0)

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_stage1_minigunners.area_entered()

# objects a recording of the original has from the moment the area loads: made when it first does
def make_area():
    o_crypt_entrance_door.create()
    o_crypt_entrance_door.set_device_position(1)

@startup()
script sc_area():
    make_area()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(sq_intro_servitor_2.was_reported_alive())
    sleep_until(sq_intro_servitor_2.alive_count() == 0)
    sleep(2.9)
    bundle_43d0e587.cds_rel_030_30.cue_start()
# end of recorded sequences
