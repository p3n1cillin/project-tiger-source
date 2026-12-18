# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_touchdown\mission_touchdown\bundle_9e7d3c02.es
#
# The core's defence: the encounter of phase_touchdown_disable_core and
# phase_touchdown_goto_breech, in the bundle 0x9e7d3c02 (no name found for it). Written (the 56578
# reference script's values, order and waits): the intro minion, the wall, breech, transept and
# gateway squads at the three nodes, the core's fall, and the retreat. Not written: the Taken
# effect, the ring of blood's floor and its objects, the core gateway object, the dialogue
# sequences and the other triggers. Authored from the row names.

@activity_bundle(0x9e7d3c02)
objective defend_objective
objective transept_objective
squad intro_minion1_squad
squad wall_minion1_squad
squad wall_minion2_squad
squad breech_minion1_squad
squad breech_minion3_squad
squad breech_anchor1_squad
squad breech_anchor2_squad
squad breech_summon1_squad
squad breech_summon2_squad
squad shroud_transept_minion0_squad
squad shroud_transept_taken1_squad
squad wall_transept_minion0_squad
squad wall_transept_taken1_squad
squad breech_transept_minion0_squad
squad breech_transept_taken1_squad
squad null_transept_minion0_squad
squad null_transept_taken1_squad
squad gateway_minion1_squad
squad gateway_anchor1_squad
squad transept_h1_squad
squad breech_d1_squad
player_trigger null_trigger
player_trigger wall_trigger
player_trigger breech_trigger

def place_group(squads):
    for sq in squads:
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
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

# The nodes of the core, one handler per node, with the squads, tasks and waits of the 56578 reference script (its values and order). ours: the squads are
# pointed at their objective as the core phase starts, and the node triggers are read by the phase.
def begin_core():
    for sq in [intro_minion1_squad, wall_minion1_squad, wall_minion2_squad, breech_minion1_squad, breech_minion3_squad, breech_anchor1_squad, breech_anchor2_squad, breech_summon1_squad, breech_summon2_squad]:
        sq.set_objective(defend_objective)
    for sq in [shroud_transept_minion0_squad, shroud_transept_taken1_squad, wall_transept_minion0_squad, wall_transept_taken1_squad, breech_transept_minion0_squad, breech_transept_taken1_squad, null_transept_minion0_squad, null_transept_taken1_squad, gateway_minion1_squad, gateway_anchor1_squad, transept_h1_squad]:
        sq.set_objective(transept_objective)
    intro_minion1_squad.set_task("0xF5B47242")
    intro_minion1_squad.place()

def after_view():
    sleep(1)
    intro_minion1_squad.set_task("0x87B3B833")

def after_passage():
    sc_passage_wave.wake()

script sc_passage_wave():
    sleep(15)
    wall_minion1_squad.set_task("0x8035DEA7")
    wall_minion1_squad.place()
    wall_minion2_squad.set_task("0x8035DEA7")
    wall_minion2_squad.place()
    sleep(1)
    breech_anchor1_squad.set_task("0xEE61A05E")
    breech_anchor1_squad.place()
    breech_summon1_squad.set_task("0x5C19FE06")
    breech_summon1_squad.place()
    sleep(8)
    shroud_transept_minion0_squad.set_task("0x1ACD0C25")
    shroud_transept_minion0_squad.place()
    wall_transept_minion0_squad.set_task("0x71FFF76C")
    wall_transept_minion0_squad.place()
    breech_transept_minion0_squad.set_task("0x9CAB2474")
    breech_transept_minion0_squad.place()
    null_transept_minion0_squad.set_task("0x27AD6437")
    null_transept_minion0_squad.place()
    sc_null_side.wake()
    sc_wall_side.wake()
    sc_breech_side.wake()

script sc_null_side():
    null_trigger.reset()
    sleep_until(null_trigger.is_triggered())
    sleep(1)
    null_transept_taken1_squad.set_task("0x01C718D9")
    null_transept_taken1_squad.place()
    sleep(3)
    null_transept_minion0_squad.set_task("0x01C718D9")

script sc_wall_side():
    wall_trigger.reset()
    sleep_until(wall_trigger.is_triggered())
    sleep(1)
    wall_transept_taken1_squad.set_task("0x2C13E609")
    wall_transept_taken1_squad.place()
    sleep(3)
    breech_anchor1_squad.set_task("0x23E66702")

script sc_breech_side():
    breech_trigger.reset()
    sleep_until(breech_trigger.is_triggered())
    sleep(1)
    breech_transept_taken1_squad.set_task("0xC7CF30D1")
    breech_transept_taken1_squad.place()

def after_breech_node():
    sc_breech_node_squads.wake()

script sc_breech_node_squads():
    sleep(3)
    shroud_transept_taken1_squad.set_task("0x802903C0")
    shroud_transept_taken1_squad.place()
    sleep(3)
    gateway_anchor1_squad.set_task("0x3FD4E60E")
    gateway_anchor1_squad.place()
    sleep(2)
    gateway_minion1_squad.set_task("0x3FD4E60E")
    gateway_minion1_squad.place()
    sleep(7)
    breech_anchor2_squad.set_task("0xEE61A05E")
    breech_anchor2_squad.place()
    breech_summon2_squad.set_task("0x5C19FE06")
    breech_summon2_squad.place()
    sleep(2)
    breech_anchor2_squad.set_task("0x23E66702")
    sleep(6)
    breech_anchor1_squad.set_task("0xEE61A05E")
    breech_anchor2_squad.set_task("0xEE61A05E")
    sleep(2)
    breech_minion1_squad.set_task("0x31570B4C")
    breech_minion1_squad.place()
    sleep(2)
    breech_minion3_squad.set_task("0x31570B4C")
    breech_minion3_squad.place()

def core_falls():
    sleep(2)
    gateway_minion1_squad.set_task("0x5A26612F")
    gateway_anchor1_squad.set_task("0x5A26612F")

# the retreat: a second wave's squad 6 s into the breech phase, then the transept squads all fall back
def begin_retreat():
    sc_retreat_squads.wake()

script sc_retreat_squads():
    sleep(6)
    transept_h1_squad.set_task("0xC1615B2C")
    transept_h1_squad.place()
    sleep(4)
    for sq in [wall_transept_minion0_squad, wall_transept_taken1_squad, breech_transept_minion0_squad, breech_transept_taken1_squad, null_transept_minion0_squad]:
        sq.set_task("0x1AA01489")

def place_breech():
    pass
