# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_topknot\mission_topknot\bundle_d07a6888.es
#
# The orb: the bundle 0xd07a6888 (slice set 104; no name found for it). Written: the squads one
# run of the live capture shows change after the party enters slice 104, in that order (the first
# stage's first two minions with two turrets, the Dead King's squad, the first anchor; the second
# stage's minion and anchor; the third stage's two minions and anchor; three nodes of the fourth
# stage's first minion). Which turret squads the first stage's turrets are is read from the names
# (the first two minions'): open. Not written: the other minions, anchors and nodes, the blight
# spawners, the veil, the Dead King's camouflage and teleport destinations, the intro prefab, the
# hop-ons and filters, the monitor, the kickoff trigger and the objectives: one run of the live
# capture does not show them change and what places them is not in the rows.

@activity_bundle(0xd07a6888)
bool opening_done = false
bool closing_done = false
device orb_inner_door_device
squad_member deadking_squad__deadking
trigger_volume deadking_kickoff_volume
player_trigger deadking_kickoff_trigger bind(deadking_kickoff_volume)
squad deadking_squad
squad stage1_minion1_squad
squad stage1_minion2_squad
squad stage1_minion1_turret_squad
squad stage1_minion2_turret_squad
squad stage1_anchor1_squad
squad stage2_minion1_squad
squad stage2_anchor1_squad
squad stage3_minion1_squad
squad stage3_minion2_squad
squad stage3_anchor1_squad
squad stage4_minion1_node5_squad
squad stage4_minion1_node3_squad
squad stage4_minion1_node2_squad
mission_topknot_squadwait cw_0

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_topknot_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == deadking_squad:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == deadking_squad:
        return cw_0.gone(deadking_squad, "deadking_squad", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(deadking_squad, "deadking_squad", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_topknot: no squad report from the game yet in this world: waits hold")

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

def open_inner_door():
    orb_inner_door_device.set_device_position(1)

def begin_opening():
    sc_opening.wake()

def king_down():
    return squads_dead([deadking_squad], [])

# The Dead King stands first and his health brings the stages; their groups and clocks: Project Golden Age's recording of the original.
script sc_opening():
    place_squads([deadking_squad], [])
    deadking_kickoff_trigger.reset()
    sleep_until_timeout(deadking_kickoff_trigger.is_triggered(), 60)
    sc_stage1.wake()
    sleep_until(king_down() or deadking_squad__deadking.get_health_fraction() <= 0.75)
    sc_stage1.kill()
    if not king_down():
        sc_stage2.wake()
    sleep_until(king_down() or deadking_squad__deadking.get_health_fraction() <= 0.5)
    sc_stage2.kill()
    opening_done = true

script sc_stage1():
    place_squads([stage1_minion1_squad, stage1_minion2_squad, stage1_minion1_turret_squad, stage1_minion2_turret_squad], [])
    sleep(20.7)
    place_squads([stage1_anchor1_squad], [])
    sleep(9.3)
    stage1_minion2_turret_squad.respawn()
    sleep(14.8)
    stage1_minion2_turret_squad.respawn()
    sleep(16.1)
    for sq in [stage1_minion1_squad, stage1_minion1_turret_squad, stage1_minion2_squad, stage1_minion2_turret_squad]:
        sq.respawn()

script sc_stage2():
    sleep(14.9)
    place_squads([stage2_minion1_squad, stage2_anchor1_squad], [])

def opening_cleared():
    return opening_done

def begin_closing():
    sc_closing.wake()

script sc_closing():
    sc_stage3.wake()
    sleep_until(king_down() or deadking_squad__deadking.get_health_fraction() <= 0.25)
    sc_stage3.kill()
    if not king_down():
        sc_veil.wake()
    sleep_until(king_down())
    sc_veil.kill()
    closing_done = true

script sc_stage3():
    sleep(4.5)
    place_squads([stage3_minion1_squad, stage3_minion2_squad], [])
    sleep(36.1)
    place_squads([stage3_anchor1_squad], [])
    sleep(24.9)
    stage3_minion1_squad.respawn()

script sc_veil():
    sleep(29.7)
    place_squads([stage4_minion1_node5_squad], [])
    sleep(35.6)
    stage4_minion1_node5_squad.respawn()
    sleep(34.4)
    place_squads([stage4_minion1_node3_squad], [])
    sleep(40.1)
    place_squads([stage4_minion1_node2_squad], [])

def closing_cleared():
    return closing_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return stage1_minion1_squad.area_entered()

# Every player of the party has been here (with one player: it has been here).
def passed():
    return stage1_minion1_squad.area_passed()
