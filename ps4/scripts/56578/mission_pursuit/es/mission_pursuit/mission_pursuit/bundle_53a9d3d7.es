# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pursuit\mission_pursuit\bundle_53a9d3d7.es
#
# The cliff: the bundle 0x53a9d3d7 (slice set 48; no name found for it). The 56578 reference
# script's: as the dock phase begins Skolas, the flat's dregs, the cliff's shank snipers and
# exploders (the exploders come out at their trigger) and the summit's vandals and captain stand
# on their tasks and the laser web is created; when Skolas is found the web's two pushers are
# deleted, he is cued three seconds on and flees ten and a half seconds after that; the cliff
# skiff comes in at its trigger and drops the cliff's dregs and servitors at the reference's gaps
# (placed here: the skiff's flight is not written); the web opens, its objects deleted, once the
# summit's captain is dead. Skolas's flee performance is declared and not driven (its verbs are
# not in the rows).

@activity_bundle(0x53a9d3d7)
bool skolas_gone = false
bool summit_clear = false
trigger_volume cliff_shank_exploder_trigger_volume
player_trigger cliff_shank_exploder_player_trigger bind(cliff_shank_exploder_trigger_volume)
trigger_volume cliff_skiff_trigger_volume
player_trigger cliff_skiff_player_trigger bind(cliff_skiff_trigger_volume)
performance skolas_flee_performance
objective main_objective
object laserweb_object
object laserweb_pusher_1_object
object laserweb_pusher_2_object
object laserweb_nutblock_1_object
object laserweb_nutblock_2_object
object laserweb_nutblock_3_object
object laserweb_nutblock_4_object
object laserweb_nutblock_5_object
object laserweb_nutblock_6_object
static_array<squad, 3> flat_dreg_squads
static_array<squad, 4> cliff_shank_exploder_squads
static_array<squad, 2> cliff_shank_sniper_squads
static_array<squad, 3> cliff_dreg_squads
static_array<squad, 2> cliff_servitor_squads
static_array<squad, 2> summit_vandal_squads
squad skolas_squad
squad cliff_skiff_squad
static_array<squad, 1> summit_captain_major_squads
mission_pursuit_squadwait cw_0
mission_pursuit_squadwait cw_1

# The wait on a squad (ours, see mission_pursuit_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == summit_captain_major_squads[0]:
        cw_0.mark()
    if sq == skolas_squad:
        cw_1.mark()
    pass

def squad_gone(sq):
    if sq == summit_captain_major_squads[0]:
        return cw_0.gone(summit_captain_major_squads[0], "summit_captain_major_squads[0]", false, "")
    if sq == skolas_squad:
        return cw_1.gone(skolas_squad, "skolas_squad", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(summit_captain_major_squads[0], "summit_captain_major_squads[0]", false, "") or held
        held = cw_1.observe(skolas_squad, "skolas_squad", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_pursuit: no squad report from the game yet in this world: waits hold")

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

def begin_dock():
    sc_dock.wake()
    sc_cliff_exploders.wake()
    sc_cliff_skiff.wake()

script sc_dock():
    skolas_squad.set_objective(main_objective)
    carry_mark(skolas_squad)
    skolas_squad.place()
    laserweb_object.create()
    laserweb_pusher_1_object.create()
    laserweb_pusher_2_object.create()
    laserweb_nutblock_1_object.create()
    laserweb_nutblock_2_object.create()
    laserweb_nutblock_3_object.create()
    laserweb_nutblock_4_object.create()
    laserweb_nutblock_5_object.create()
    laserweb_nutblock_6_object.create()
    flat_dreg_squads[0].set_objective(main_objective)
    flat_dreg_squads[0].set_task("0x4B2A75D7")
    flat_dreg_squads[0].place()
    flat_dreg_squads[1].set_objective(main_objective)
    flat_dreg_squads[1].set_task("0x4B2A75D7")
    flat_dreg_squads[1].place()
    flat_dreg_squads[2].set_objective(main_objective)
    flat_dreg_squads[2].set_task("0x4B2A75D7")
    flat_dreg_squads[2].place()
    cliff_shank_sniper_squads[0].set_objective(main_objective)
    cliff_shank_sniper_squads[0].set_task("0x596A4DB1")
    cliff_shank_sniper_squads[0].place()
    cliff_shank_sniper_squads[1].set_objective(main_objective)
    cliff_shank_sniper_squads[1].set_task("0x596A4DB1")
    cliff_shank_sniper_squads[1].place()
    summit_vandal_squads[0].set_objective(main_objective)
    summit_vandal_squads[0].set_task("0x0E29646F")
    summit_vandal_squads[0].place()
    summit_vandal_squads[1].set_objective(main_objective)
    summit_vandal_squads[1].set_task("0x0E29646F")
    summit_vandal_squads[1].place()
    summit_captain_major_squads[0].set_objective(main_objective)
    summit_captain_major_squads[0].set_task("0xFDBD64ED")
    carry_mark(summit_captain_major_squads[0])
    summit_captain_major_squads[0].place()
    sleep_until(squads_dead([summit_captain_major_squads[0]], []))
    laserweb_object.set_device_position(1)
    laserweb_pusher_1_object.delete_object()
    laserweb_pusher_2_object.delete_object()
    laserweb_nutblock_1_object.delete_object()
    laserweb_nutblock_2_object.delete_object()
    laserweb_nutblock_3_object.delete_object()
    laserweb_nutblock_4_object.delete_object()
    laserweb_nutblock_5_object.delete_object()
    laserweb_nutblock_6_object.delete_object()
    summit_clear = true

# the player has found Skolas
def begin_skolas():
    sc_skolas.wake()

script sc_skolas():
    laserweb_pusher_1_object.delete_object()
    laserweb_pusher_2_object.delete_object()
    sleep(3)
    sleep(10.5)
    sleep_until(squads_dead([skolas_squad], []))
    skolas_gone = true

script sc_cliff_exploders():
    cliff_shank_exploder_player_trigger.reset()
    sleep_until(cliff_shank_exploder_player_trigger.is_triggered())
    cliff_shank_exploder_squads[0].set_objective(main_objective)
    cliff_shank_exploder_squads[0].set_task("0x9C6FEEFB")
    cliff_shank_exploder_squads[0].place()
    cliff_shank_exploder_squads[1].set_objective(main_objective)
    cliff_shank_exploder_squads[1].set_task("0x9C6FEEFB")
    cliff_shank_exploder_squads[1].place()
    cliff_shank_exploder_squads[2].set_objective(main_objective)
    cliff_shank_exploder_squads[2].set_task("0x9C6FEEFB")
    cliff_shank_exploder_squads[2].place()
    cliff_shank_exploder_squads[3].set_objective(main_objective)
    cliff_shank_exploder_squads[3].set_task("0x9C6FEEFB")
    cliff_shank_exploder_squads[3].place()

# the cliff skiff drops a squad every four or five seconds
script sc_cliff_skiff():
    cliff_skiff_player_trigger.reset()
    sleep_until(cliff_skiff_player_trigger.is_triggered())
    cliff_skiff_squad.set_objective(main_objective)
    cliff_skiff_squad.place()
    sleep(4.2)
    cliff_dreg_squads[0].set_objective(main_objective)
    cliff_dreg_squads[0].set_task("0x43DEF13A")
    cliff_dreg_squads[0].place()
    sleep(5.2)
    cliff_servitor_squads[0].set_objective(main_objective)
    cliff_servitor_squads[0].set_task("0x5FE00D10")
    cliff_servitor_squads[0].place()
    cliff_servitor_squads[1].set_objective(main_objective)
    cliff_servitor_squads[1].set_task("0x5FE00D10")
    cliff_servitor_squads[1].place()
    sleep(3.8)
    cliff_dreg_squads[1].set_objective(main_objective)
    cliff_dreg_squads[1].set_task("0x43DEF13A")
    cliff_dreg_squads[1].place()
    sleep(5.2)
    cliff_dreg_squads[2].set_objective(main_objective)
    cliff_dreg_squads[2].set_task("0x43DEF13A")
    cliff_dreg_squads[2].place()

def skolas_fled():
    return skolas_gone

def summit_cleared():
    return summit_clear
