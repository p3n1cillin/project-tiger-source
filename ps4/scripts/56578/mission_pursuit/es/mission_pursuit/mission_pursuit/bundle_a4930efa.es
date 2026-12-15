# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pursuit\mission_pursuit\bundle_a4930efa.es
#
# The thieves' den: the bundle 0xa4930efa (slice set 184; no name found for it). Written: the
# squads one run of the live capture shows change, in that order: Skolas's squad, the ledge skiff,
# the ledge Dreg 0; the pit's first wave (Shank snipers 0 and 1, Dregs 0 and 1, Vandals 0 and 1,
# the blade captain, major captains 0 and 1), second wave (Shank exploders 0 and 1, the stealth
# Vandal, the major servitor) and third wave (Shank turrets 0 and 1, major Vandals 0 and 1, the
# spear captain); the mesa captain and Dregs 0 and 1; and the three triggers with volumes it
# crosses (intro_spawn_player_trigger, ledge_player_trigger, skolas_flee_player_trigger). Not
# written: the flee performance, the pit announce audio and nav point, the skiff's entry and exit
# points, the firing areas and the squad groups: one run of the live capture does not show them
# change and what places them is not in the rows.

@activity_bundle(0xa4930efa)
bool ledge_done = false
bool mesa_done = false
bool pit_done = false
trigger_volume intro_spawn_trigger_volume
player_trigger intro_spawn_player_trigger bind(intro_spawn_trigger_volume)
trigger_volume ledge_trigger_volume
player_trigger ledge_player_trigger bind(ledge_trigger_volume)
trigger_volume skolas_flee_trigger_volume
player_trigger skolas_flee_player_trigger bind(skolas_flee_trigger_volume)
static_array<squad, 1> ledge_dreg_squads
static_array<squad, 2> mesa_dreg_squads
static_array<squad, 2> pit_shank_sniper_squads
static_array<squad, 2> pit_dreg_squads
static_array<squad, 2> pit_vandal_squads
static_array<squad, 1> pit_captain_blade_squads
static_array<squad, 2> pit_captain_major_squads
static_array<squad, 2> pit_shank_exploder_squads
static_array<squad, 1> pit_vandal_stealth_squads
static_array<squad, 1> pit_servitor_major_squads
static_array<squad, 2> pit_shank_turret_squads
static_array<squad, 2> pit_vandal_major_squads
static_array<squad, 1> pit_captain_spear_squads
squad skolas_squad
squad ledge_skiff_squad
squad mesa_captain_spear_squad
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
mission_pursuit_squadwait cw_13
mission_pursuit_squadwait cw_14
mission_pursuit_squadwait cw_15
mission_pursuit_squadwait cw_16
mission_pursuit_squadwait cw_17
mission_pursuit_squadwait cw_18
mission_pursuit_squadwait cw_19
mission_pursuit_squadwait cw_20
mission_pursuit_squadwait cw_21
mission_pursuit_squadwait cw_22

def arm_squad(sq):
    sq.set_objective(main_objective)

# The wait on a squad (ours, see mission_pursuit_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == ledge_skiff_squad:
        cw_0.mark()
    if sq == ledge_dreg_squads[0]:
        cw_1.mark()
    if sq == mesa_captain_spear_squad:
        cw_2.mark()
    if sq == mesa_dreg_squads[0]:
        cw_3.mark()
    if sq == mesa_dreg_squads[1]:
        cw_4.mark()
    if sq == pit_shank_sniper_squads[0]:
        cw_5.mark()
    if sq == pit_shank_sniper_squads[1]:
        cw_6.mark()
    if sq == pit_dreg_squads[0]:
        cw_7.mark()
    if sq == pit_dreg_squads[1]:
        cw_8.mark()
    if sq == pit_vandal_squads[0]:
        cw_9.mark()
    if sq == pit_vandal_squads[1]:
        cw_10.mark()
    if sq == pit_captain_blade_squads[0]:
        cw_11.mark()
    if sq == pit_captain_major_squads[0]:
        cw_12.mark()
    if sq == pit_captain_major_squads[1]:
        cw_13.mark()
    if sq == pit_shank_exploder_squads[0]:
        cw_14.mark()
    if sq == pit_shank_exploder_squads[1]:
        cw_15.mark()
    if sq == pit_vandal_stealth_squads[0]:
        cw_16.mark()
    if sq == pit_servitor_major_squads[0]:
        cw_17.mark()
    if sq == pit_shank_turret_squads[0]:
        cw_18.mark()
    if sq == pit_shank_turret_squads[1]:
        cw_19.mark()
    if sq == pit_vandal_major_squads[0]:
        cw_20.mark()
    if sq == pit_vandal_major_squads[1]:
        cw_21.mark()
    if sq == pit_captain_spear_squads[0]:
        cw_22.mark()
    pass

def squad_gone(sq):
    if sq == ledge_skiff_squad:
        return cw_0.skip("ledge_skiff_squad")
    if sq == ledge_dreg_squads[0]:
        return cw_1.gone(ledge_dreg_squads[0], "ledge_dreg_squads[0]", false, "")
    if sq == mesa_captain_spear_squad:
        return cw_2.gone(mesa_captain_spear_squad, "mesa_captain_spear_squad", false, "")
    if sq == mesa_dreg_squads[0]:
        return cw_3.gone(mesa_dreg_squads[0], "mesa_dreg_squads[0]", false, "")
    if sq == mesa_dreg_squads[1]:
        return cw_4.gone(mesa_dreg_squads[1], "mesa_dreg_squads[1]", false, "")
    if sq == pit_shank_sniper_squads[0]:
        return cw_5.gone(pit_shank_sniper_squads[0], "pit_shank_sniper_squads[0]", false, "")
    if sq == pit_shank_sniper_squads[1]:
        return cw_6.gone(pit_shank_sniper_squads[1], "pit_shank_sniper_squads[1]", false, "")
    if sq == pit_dreg_squads[0]:
        return cw_7.gone(pit_dreg_squads[0], "pit_dreg_squads[0]", false, "")
    if sq == pit_dreg_squads[1]:
        return cw_8.gone(pit_dreg_squads[1], "pit_dreg_squads[1]", false, "")
    if sq == pit_vandal_squads[0]:
        return cw_9.gone(pit_vandal_squads[0], "pit_vandal_squads[0]", false, "")
    if sq == pit_vandal_squads[1]:
        return cw_10.gone(pit_vandal_squads[1], "pit_vandal_squads[1]", false, "")
    if sq == pit_captain_blade_squads[0]:
        return cw_11.gone(pit_captain_blade_squads[0], "pit_captain_blade_squads[0]", false, "")
    if sq == pit_captain_major_squads[0]:
        return cw_12.gone(pit_captain_major_squads[0], "pit_captain_major_squads[0]", false, "")
    if sq == pit_captain_major_squads[1]:
        return cw_13.gone(pit_captain_major_squads[1], "pit_captain_major_squads[1]", false, "")
    if sq == pit_shank_exploder_squads[0]:
        return cw_14.gone(pit_shank_exploder_squads[0], "pit_shank_exploder_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_exploder_squads[1]:
        return cw_15.gone(pit_shank_exploder_squads[1], "pit_shank_exploder_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_stealth_squads[0]:
        return cw_16.gone(pit_vandal_stealth_squads[0], "pit_vandal_stealth_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_servitor_major_squads[0]:
        return cw_17.gone(pit_servitor_major_squads[0], "pit_servitor_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_turret_squads[0]:
        return cw_18.gone(pit_shank_turret_squads[0], "pit_shank_turret_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_turret_squads[1]:
        return cw_19.gone(pit_shank_turret_squads[1], "pit_shank_turret_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_major_squads[0]:
        return cw_20.gone(pit_vandal_major_squads[0], "pit_vandal_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_major_squads[1]:
        return cw_21.gone(pit_vandal_major_squads[1], "pit_vandal_major_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_captain_spear_squads[0]:
        return cw_22.gone(pit_captain_spear_squads[0], "pit_captain_spear_squads[0]", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_1.observe(ledge_dreg_squads[0], "ledge_dreg_squads[0]", false, "") or held
        held = cw_2.observe(mesa_captain_spear_squad, "mesa_captain_spear_squad", false, "") or held
        held = cw_3.observe(mesa_dreg_squads[0], "mesa_dreg_squads[0]", false, "") or held
        held = cw_4.observe(mesa_dreg_squads[1], "mesa_dreg_squads[1]", false, "") or held
        held = cw_5.observe(pit_shank_sniper_squads[0], "pit_shank_sniper_squads[0]", false, "") or held
        held = cw_6.observe(pit_shank_sniper_squads[1], "pit_shank_sniper_squads[1]", false, "") or held
        held = cw_7.observe(pit_dreg_squads[0], "pit_dreg_squads[0]", false, "") or held
        held = cw_8.observe(pit_dreg_squads[1], "pit_dreg_squads[1]", false, "") or held
        held = cw_9.observe(pit_vandal_squads[0], "pit_vandal_squads[0]", false, "") or held
        held = cw_10.observe(pit_vandal_squads[1], "pit_vandal_squads[1]", false, "") or held
        held = cw_11.observe(pit_captain_blade_squads[0], "pit_captain_blade_squads[0]", false, "") or held
        held = cw_12.observe(pit_captain_major_squads[0], "pit_captain_major_squads[0]", false, "") or held
        held = cw_13.observe(pit_captain_major_squads[1], "pit_captain_major_squads[1]", false, "") or held
        held = cw_14.observe(pit_shank_exploder_squads[0], "pit_shank_exploder_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_15.observe(pit_shank_exploder_squads[1], "pit_shank_exploder_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(pit_vandal_stealth_squads[0], "pit_vandal_stealth_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(pit_servitor_major_squads[0], "pit_servitor_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(pit_shank_turret_squads[0], "pit_shank_turret_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_19.observe(pit_shank_turret_squads[1], "pit_shank_turret_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_20.observe(pit_vandal_major_squads[0], "pit_vandal_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_21.observe(pit_vandal_major_squads[1], "pit_vandal_major_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_22.observe(pit_captain_spear_squads[0], "pit_captain_spear_squads[0]", true, "in the last fight of this world, before its end") or held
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

def begin_ledge():
    sc_ledge.wake()

script sc_ledge():
    intro_spawn_player_trigger.reset()
    sleep_until(intro_spawn_player_trigger.is_triggered())
    place_squads([skolas_squad, ledge_skiff_squad, ledge_dreg_squads[0]], [])
    sleep_until(squads_dead([ledge_skiff_squad, ledge_dreg_squads[0]], []))
    ledge_player_trigger.reset()
    sleep_until(ledge_player_trigger.is_triggered())
    skolas_flee_player_trigger.reset()
    sleep_until(skolas_flee_player_trigger.is_triggered())
    ledge_done = true

def ledge_cleared():
    return ledge_done

def begin_mesa():
    sc_mesa.wake()

script sc_mesa():
    place_squads([mesa_captain_spear_squad, mesa_dreg_squads[0], mesa_dreg_squads[1]], [])
    sleep_until(squads_dead([mesa_captain_spear_squad, mesa_dreg_squads[0], mesa_dreg_squads[1]], []))
    mesa_done = true

def mesa_cleared():
    return mesa_done

def begin_pit():
    sc_pit.wake()

script sc_pit():
    place_squads([pit_shank_sniper_squads[0], pit_shank_sniper_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_vandal_squads[0], pit_vandal_squads[1], pit_captain_blade_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1]], [])
    sleep_until(squads_dead([pit_shank_sniper_squads[0], pit_shank_sniper_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_vandal_squads[0], pit_vandal_squads[1], pit_captain_blade_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1]], []))
    place_squads([pit_shank_exploder_squads[0], pit_shank_exploder_squads[1], pit_vandal_stealth_squads[0], pit_servitor_major_squads[0]], [])
    sleep_until(squads_dead([pit_shank_exploder_squads[0], pit_shank_exploder_squads[1], pit_vandal_stealth_squads[0], pit_servitor_major_squads[0]], []))
    place_squads([pit_shank_turret_squads[0], pit_shank_turret_squads[1], pit_vandal_major_squads[0], pit_vandal_major_squads[1], pit_captain_spear_squads[0]], [])
    sleep_until(squads_dead([pit_shank_turret_squads[0], pit_shank_turret_squads[1], pit_vandal_major_squads[0], pit_vandal_major_squads[1], pit_captain_spear_squads[0]], []))
    pit_done = true

def pit_cleared():
    return pit_done
