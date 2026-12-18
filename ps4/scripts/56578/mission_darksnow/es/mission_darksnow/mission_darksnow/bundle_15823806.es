# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_darksnow\mission_darksnow\bundle_15823806.es
#
# The airfield: the bundle 0x15823806 (slice set 0; no name found for it). Written: the squads one
# run of the live capture shows change after the party enters slice 0, in four groups in the order
# that run shows them: the playfight and upper phalanx squads, then the elevator phalanxes and
# psions, then the upper bridge psion, the two lower bridge phalanxes and the bridge anchor, then
# the two upper bridge phalanxes. Not written: the interior and the second bridge psion squads,
# the blight and carrier prefabs, the doors, the objects, the triggers, the firing areas and the
# squad groups: one run of the live capture does not show them change and what places them is not
# in the rows.

@activity_bundle(0x15823806)
objective mission_darksnow_airfield_objective
squad cabal_playfight_squad
squad taken_playfight_squad
squad upper_phalanx_squad
squad elevator_psion_squad01
squad elevator_psion_squad02
squad elevator_psion_squad03
squad elevator_phalanx_squad01
squad elevator_phalanx_squad02
squad upper_bridge_psion_squad01
squad upper_bridge_phalanx_squad01
squad upper_bridge_phalanx_squad02
squad lower_bridge_phalanx_squad01
squad lower_bridge_phalanx_squad02
squad bridge_anchor_squad
device airfield_door_device
trigger_volume upper_blight_volume
player_trigger upper_blight_trigger bind(upper_blight_volume)
trigger_volume bridge_blight_volume
player_trigger bridge_blight_trigger bind(bridge_blight_volume)
trigger_volume phalanx_exfil_spawn_volume
player_trigger phalanx_exfil_spawn_trigger bind(phalanx_exfil_spawn_volume)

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

# The airfield, in the values and order of the 56578 reference script (its Taken effect, blights, schism objects and carrier panels are not written).
def begin_airfield():
    for sq in [cabal_playfight_squad, taken_playfight_squad, upper_phalanx_squad, elevator_psion_squad01, elevator_psion_squad02, elevator_psion_squad03, elevator_phalanx_squad01, elevator_phalanx_squad02, upper_bridge_psion_squad01, upper_bridge_phalanx_squad01, upper_bridge_phalanx_squad02, lower_bridge_phalanx_squad01, lower_bridge_phalanx_squad02, bridge_anchor_squad]:
        sq.set_objective(mission_darksnow_airfield_objective)
    cabal_playfight_squad.set_task("cabal_playfight")
    cabal_playfight_squad.place()

def harvester_crash():
    pass

def exfil():
    taken_playfight_squad.set_task("taken_playfight")
    taken_playfight_squad.place()
    airfield_door_device.set_device_position(0)
    sc_upper.wake()
    sc_bridge_squads.wake()
    sc_phalanx_exfil.wake()

script sc_upper():
    upper_blight_trigger.reset()
    sleep_until(upper_blight_trigger.is_triggered())
    sleep(5)
    upper_phalanx_squad.set_task("upper_phalanx")
    upper_phalanx_squad.place()

script sc_bridge_squads():
    bridge_blight_trigger.reset()
    sleep_until(bridge_blight_trigger.is_triggered())
    sleep(4.9)
    upper_bridge_psion_squad01.set_task("upper_bridge_psion")
    upper_bridge_psion_squad01.place()
    lower_bridge_phalanx_squad01.set_task("lower_bridge_phalanx")
    lower_bridge_phalanx_squad01.place()
    lower_bridge_phalanx_squad02.set_task("lower_bridge_phalanx")
    lower_bridge_phalanx_squad02.place()
    bridge_anchor_squad.set_task("bridge_anchor")
    bridge_anchor_squad.place()

script sc_phalanx_exfil():
    phalanx_exfil_spawn_trigger.reset()
    sleep_until(phalanx_exfil_spawn_trigger.is_triggered())
    sleep(0.6)
    upper_bridge_phalanx_squad01.set_task("upper_bridge_phalanx")
    upper_bridge_phalanx_squad01.place()
    upper_bridge_phalanx_squad02.set_task("upper_bridge_phalanx")
    upper_bridge_phalanx_squad02.place()

# the ship arrives: everything still standing falls
def ship_arrived():
    sleep(0.1)
    for sq in [cabal_playfight_squad, taken_playfight_squad, upper_phalanx_squad, elevator_psion_squad01, elevator_psion_squad02, elevator_psion_squad03, elevator_phalanx_squad01, elevator_phalanx_squad02, upper_bridge_psion_squad01, upper_bridge_phalanx_squad01, upper_bridge_phalanx_squad02, lower_bridge_phalanx_squad01, lower_bridge_phalanx_squad02, bridge_anchor_squad]:
        sq.kill()
