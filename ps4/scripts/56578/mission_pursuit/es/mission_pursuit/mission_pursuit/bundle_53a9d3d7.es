# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pursuit\mission_pursuit\bundle_53a9d3d7.es
#
# The cliff: the bundle 0x53a9d3d7 (slice set 48; no name found for it). Written: the squads one
# run of the live capture shows change, in that order: the flat Dregs 0 to 2, the cliff Shank
# exploders 0 to 3, the cliff skiff, the cliff Dreg 0, the cliff servitors 0 and 1, the cliff
# Dregs 1 and 2, then the nine laser web objects; the two cliff triggers with volumes it crosses
# (cliff_shank_exploder_player_trigger and cliff_skiff_player_trigger); and the flee performance
# of Skolas, declared and not driven (its verbs are not in the rows). Not written: Skolas's squad
# and the flee trigger of this bundle, the cliff Shank snipers, the summit Vandals and captain,
# the skiff's entry and exit points, the teleport point, the kill volumes, the dock monitor, the
# firing areas and the squad groups: one run of the live capture does not show them change and
# what places them is not in the rows.

@activity_bundle(0x53a9d3d7)
bool flat_done = false
bool cliff_done = false
bool summit_done = false
trigger_volume cliff_shank_exploder_trigger_volume
player_trigger cliff_shank_exploder_player_trigger bind(cliff_shank_exploder_trigger_volume)
trigger_volume cliff_skiff_trigger_volume
player_trigger cliff_skiff_player_trigger bind(cliff_skiff_trigger_volume)
performance skolas_flee_performance
static_array<squad, 3> flat_dreg_squads
static_array<squad, 4> cliff_shank_exploder_squads
static_array<squad, 3> cliff_dreg_squads
static_array<squad, 2> cliff_servitor_squads
squad cliff_skiff_squad
object laserweb_object
object laserweb_pusher_1_object
object laserweb_pusher_2_object
object laserweb_nutblock_1_object
object laserweb_nutblock_2_object
object laserweb_nutblock_3_object
object laserweb_nutblock_4_object
object laserweb_nutblock_5_object
object laserweb_nutblock_6_object
objective main_objective
mission_pursuit_squadwait cw_0
mission_pursuit_squadwait cw_1
mission_pursuit_squadwait cw_2
mission_pursuit_squadwait cw_3
mission_pursuit_squadwait cw_4
mission_pursuit_squadwait cw_5
mission_pursuit_squadwait cw_6
mission_pursuit_squadwait cw_7
mission_pursuit_squadwait cw_8
mission_pursuit_squadwait cw_9
mission_pursuit_squadwait cw_10
mission_pursuit_squadwait cw_11
mission_pursuit_squadwait cw_12

def arm_squad(sq):
    sq.set_objective(main_objective)

# The wait on a squad (ours, see mission_pursuit_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == flat_dreg_squads[0]:
        cw_0.mark()
    if sq == flat_dreg_squads[1]:
        cw_1.mark()
    if sq == flat_dreg_squads[2]:
        cw_2.mark()
    if sq == cliff_shank_exploder_squads[0]:
        cw_3.mark()
    if sq == cliff_shank_exploder_squads[1]:
        cw_4.mark()
    if sq == cliff_shank_exploder_squads[2]:
        cw_5.mark()
    if sq == cliff_shank_exploder_squads[3]:
        cw_6.mark()
    if sq == cliff_skiff_squad:
        cw_7.mark()
    if sq == cliff_dreg_squads[0]:
        cw_8.mark()
    if sq == cliff_servitor_squads[0]:
        cw_9.mark()
    if sq == cliff_servitor_squads[1]:
        cw_10.mark()
    if sq == cliff_dreg_squads[1]:
        cw_11.mark()
    if sq == cliff_dreg_squads[2]:
        cw_12.mark()
    pass

def squad_gone(sq):
    if sq == flat_dreg_squads[0]:
        return cw_0.gone(flat_dreg_squads[0], "flat_dreg_squads[0]", false, "")
    if sq == flat_dreg_squads[1]:
        return cw_1.gone(flat_dreg_squads[1], "flat_dreg_squads[1]", false, "")
    if sq == flat_dreg_squads[2]:
        return cw_2.gone(flat_dreg_squads[2], "flat_dreg_squads[2]", false, "")
    if sq == cliff_shank_exploder_squads[0]:
        return cw_3.gone(cliff_shank_exploder_squads[0], "cliff_shank_exploder_squads[0]", false, "")
    if sq == cliff_shank_exploder_squads[1]:
        return cw_4.gone(cliff_shank_exploder_squads[1], "cliff_shank_exploder_squads[1]", false, "")
    if sq == cliff_shank_exploder_squads[2]:
        return cw_5.gone(cliff_shank_exploder_squads[2], "cliff_shank_exploder_squads[2]", false, "")
    if sq == cliff_shank_exploder_squads[3]:
        return cw_6.gone(cliff_shank_exploder_squads[3], "cliff_shank_exploder_squads[3]", false, "")
    if sq == cliff_skiff_squad:
        return cw_7.skip("cliff_skiff_squad")
    if sq == cliff_dreg_squads[0]:
        return cw_8.gone(cliff_dreg_squads[0], "cliff_dreg_squads[0]", false, "")
    if sq == cliff_servitor_squads[0]:
        return cw_9.gone(cliff_servitor_squads[0], "cliff_servitor_squads[0]", false, "")
    if sq == cliff_servitor_squads[1]:
        return cw_10.gone(cliff_servitor_squads[1], "cliff_servitor_squads[1]", false, "")
    if sq == cliff_dreg_squads[1]:
        return cw_11.gone(cliff_dreg_squads[1], "cliff_dreg_squads[1]", false, "")
    if sq == cliff_dreg_squads[2]:
        return cw_12.gone(cliff_dreg_squads[2], "cliff_dreg_squads[2]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(flat_dreg_squads[0], "flat_dreg_squads[0]", false, "") or held
        held = cw_1.observe(flat_dreg_squads[1], "flat_dreg_squads[1]", false, "") or held
        held = cw_2.observe(flat_dreg_squads[2], "flat_dreg_squads[2]", false, "") or held
        held = cw_3.observe(cliff_shank_exploder_squads[0], "cliff_shank_exploder_squads[0]", false, "") or held
        held = cw_4.observe(cliff_shank_exploder_squads[1], "cliff_shank_exploder_squads[1]", false, "") or held
        held = cw_5.observe(cliff_shank_exploder_squads[2], "cliff_shank_exploder_squads[2]", false, "") or held
        held = cw_6.observe(cliff_shank_exploder_squads[3], "cliff_shank_exploder_squads[3]", false, "") or held
        held = cw_8.observe(cliff_dreg_squads[0], "cliff_dreg_squads[0]", false, "") or held
        held = cw_9.observe(cliff_servitor_squads[0], "cliff_servitor_squads[0]", false, "") or held
        held = cw_10.observe(cliff_servitor_squads[1], "cliff_servitor_squads[1]", false, "") or held
        held = cw_11.observe(cliff_dreg_squads[1], "cliff_dreg_squads[1]", false, "") or held
        held = cw_12.observe(cliff_dreg_squads[2], "cliff_dreg_squads[2]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_pursuit: no squad report from the game yet in this world: waits hold")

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

def begin_flat():
    sc_flat.wake()

script sc_flat():
    place_squads([flat_dreg_squads[0], flat_dreg_squads[1], flat_dreg_squads[2]], [])
    sleep_until(squads_dead([flat_dreg_squads[0], flat_dreg_squads[1], flat_dreg_squads[2]], []))
    flat_done = true

def flat_cleared():
    return flat_done

def begin_cliff():
    sc_cliff.wake()

script sc_cliff():
    cliff_shank_exploder_player_trigger.reset()
    sleep_until(cliff_shank_exploder_player_trigger.is_triggered())
    place_squads([cliff_shank_exploder_squads[0], cliff_shank_exploder_squads[1], cliff_shank_exploder_squads[2], cliff_shank_exploder_squads[3]], [])
    cliff_skiff_player_trigger.reset()
    sleep_until(cliff_skiff_player_trigger.is_triggered())
    place_squads([cliff_skiff_squad], [])
    place_squads([cliff_dreg_squads[0]], [])
    place_squads([cliff_servitor_squads[0], cliff_servitor_squads[1]], [])
    sleep_until(squads_dead([cliff_shank_exploder_squads[0], cliff_shank_exploder_squads[1], cliff_shank_exploder_squads[2], cliff_shank_exploder_squads[3], cliff_skiff_squad, cliff_dreg_squads[0], cliff_servitor_squads[0], cliff_servitor_squads[1]], []))
    cliff_done = true

def cliff_cleared():
    return cliff_done

def begin_summit():
    sc_summit.wake()

script sc_summit():
    place_squads([cliff_dreg_squads[1]], [])
    sleep_until(squads_dead([cliff_dreg_squads[1]], []))
    place_squads([cliff_dreg_squads[2]], [])
    sleep_until(squads_dead([cliff_dreg_squads[2]], []))
    laserweb_object.create()
    laserweb_pusher_1_object.create()
    laserweb_pusher_2_object.create()
    laserweb_nutblock_1_object.create()
    laserweb_nutblock_2_object.create()
    laserweb_nutblock_3_object.create()
    laserweb_nutblock_4_object.create()
    laserweb_nutblock_5_object.create()
    laserweb_nutblock_6_object.create()
    summit_done = true

def summit_cleared():
    return summit_done
