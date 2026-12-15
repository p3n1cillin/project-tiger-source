# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_darksnow\mission_darksnow\bundle_0e747941.es
#
# The base: the bundle 0x0e747941 (slice set 8; no name found for it). Written: the squads one run
# of the live capture shows change after the party enters slice 8, in the order that run shows
# them: the visage squad and the four psion squads with the knight (visage_squad,
# init_psion_squad01, init_psion_squad02, taken_knight_squad, init_psion_squad03,
# init_psion_squad04), then door_phalanx_squad, hall_cabal_squad, hall_psion_squad and
# cabal_playfight_squad, then the hall phalanxes and anchors. Not written: the ambush, back-hall,
# portal and casualty squads, the lures and strobes, the objects, the triggers, the doors and the
# audio hop-on, the firing areas and the squad groups: one run of the live capture does not show
# them change and what places them is not in the rows. The split into the three groups the phases
# place is ours.

@activity_bundle(0x0e747941)
squad visage_squad
objective mission_darksnow_base_objective
squad init_psion_squad01
squad init_psion_squad02
squad taken_knight_squad
squad init_psion_squad03
squad init_psion_squad04
squad door_phalanx_squad
squad hall_cabal_squad
squad hall_psion_squad
squad cabal_playfight_squad
squad hall_phalanx_squad01
squad hall_phalanx_squad02
squad hall_phalanx_squad03
squad hall_anchor_squad01
squad hall_anchor_squad02
squad hall_anchor_phalanx_squad01
mission_darksnow_squadwait cw_0

def arm_squad(sq):
    sq.set_objective(mission_darksnow_base_objective)

# The wait on a squad (ours, see mission_darksnow_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == taken_knight_squad:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == taken_knight_squad:
        return cw_0.gone(taken_knight_squad, "taken_knight_squad", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(taken_knight_squad, "taken_knight_squad", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_darksnow: no squad report from the game yet in this world: waits hold")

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

def place_entry():
    place_squads([visage_squad], [])
    place_squads([init_psion_squad01], [])
    place_squads([init_psion_squad02], [])

def place_reveal():
    place_squads([taken_knight_squad], [])
    place_squads([init_psion_squad03], [])
    place_squads([init_psion_squad04], [])
    place_squads([door_phalanx_squad], [])
    place_squads([hall_cabal_squad], [])
    place_squads([hall_psion_squad], [])
    place_squads([cabal_playfight_squad], [])

def knight_dead():
    return squads_dead([taken_knight_squad], [])

def place_hall():
    place_squads([hall_phalanx_squad01], [])
    place_squads([hall_phalanx_squad02], [])
    place_squads([hall_phalanx_squad03], [])
    place_squads([hall_anchor_squad01], [])
    place_squads([hall_anchor_squad02], [])
    place_squads([hall_anchor_phalanx_squad01], [])
