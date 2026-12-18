# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pursuit\mission_pursuit\bundle_a4930efa.es
#
# The thieves' den: the bundle 0xa4930efa (slice set 184; no name found for it). The mesa's
# captain and dregs are put on their tasks from the ledge phase on; Skolas, the ledge skiff and
# the ledge dreg come in at the intro trigger; once the mesa's captain is dead the pit comes in
# three rounds two seconds apart, each when the one before is dead, the squads that fought an
# earlier round brought back on their tasks. Tasks, gaps and order are the 56578 reference
# script's values. Not written: the flee performance, the skiff's holds and exits, the pit's push
# (a task change when a round is down to four), the announcement audio.

@activity_bundle(0xa4930efa)
bool pit_done = false
bool mesa_done = false
trigger_volume intro_spawn_trigger_volume
player_trigger intro_spawn_player_trigger bind(intro_spawn_trigger_volume)
objective main_objective
squad skolas_squad
squad ledge_skiff_squad
squad mesa_captain_spear_squad
static_array<squad, 2> pit_dreg_squads
static_array<squad, 2> pit_captain_major_squads
static_array<squad, 1> pit_servitor_major_squads
static_array<squad, 2> pit_shank_sniper_squads
static_array<squad, 2> pit_vandal_squads
static_array<squad, 1> pit_captain_blade_squads
static_array<squad, 2> pit_shank_exploder_squads
static_array<squad, 1> pit_vandal_stealth_squads
static_array<squad, 2> pit_shank_turret_squads
static_array<squad, 2> pit_vandal_major_squads
static_array<squad, 1> pit_captain_spear_squads
static_array<squad, 2> mesa_dreg_squads
static_array<squad, 1> ledge_dreg_squads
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

# The wait on a squad (ours, see mission_pursuit_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == mesa_captain_spear_squad:
        cw_0.mark()
    if sq == pit_shank_sniper_squads[0]:
        cw_1.mark()
    if sq == pit_shank_sniper_squads[1]:
        cw_2.mark()
    if sq == pit_dreg_squads[0]:
        cw_3.mark()
    if sq == pit_dreg_squads[1]:
        cw_4.mark()
    if sq == pit_vandal_squads[0]:
        cw_5.mark()
    if sq == pit_vandal_squads[1]:
        cw_6.mark()
    if sq == pit_captain_blade_squads[0]:
        cw_7.mark()
    if sq == pit_captain_major_squads[0]:
        cw_8.mark()
    if sq == pit_captain_major_squads[1]:
        cw_9.mark()
    if sq == pit_shank_exploder_squads[0]:
        cw_10.mark()
    if sq == pit_shank_exploder_squads[1]:
        cw_11.mark()
    if sq == pit_vandal_stealth_squads[0]:
        cw_12.mark()
    if sq == pit_servitor_major_squads[0]:
        cw_13.mark()
    if sq == pit_shank_turret_squads[0]:
        cw_14.mark()
    if sq == pit_shank_turret_squads[1]:
        cw_15.mark()
    if sq == pit_vandal_major_squads[0]:
        cw_16.mark()
    if sq == pit_vandal_major_squads[1]:
        cw_17.mark()
    if sq == pit_captain_spear_squads[0]:
        cw_18.mark()
    pass

def squad_gone(sq):
    if sq == mesa_captain_spear_squad:
        return cw_0.gone(mesa_captain_spear_squad, "mesa_captain_spear_squad", false, "")
    if sq == pit_shank_sniper_squads[0]:
        return cw_1.gone(pit_shank_sniper_squads[0], "pit_shank_sniper_squads[0]", false, "")
    if sq == pit_shank_sniper_squads[1]:
        return cw_2.gone(pit_shank_sniper_squads[1], "pit_shank_sniper_squads[1]", false, "")
    if sq == pit_dreg_squads[0]:
        return cw_3.gone(pit_dreg_squads[0], "pit_dreg_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_dreg_squads[1]:
        return cw_4.gone(pit_dreg_squads[1], "pit_dreg_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_squads[0]:
        return cw_5.gone(pit_vandal_squads[0], "pit_vandal_squads[0]", false, "")
    if sq == pit_vandal_squads[1]:
        return cw_6.gone(pit_vandal_squads[1], "pit_vandal_squads[1]", false, "")
    if sq == pit_captain_blade_squads[0]:
        return cw_7.gone(pit_captain_blade_squads[0], "pit_captain_blade_squads[0]", false, "")
    if sq == pit_captain_major_squads[0]:
        return cw_8.gone(pit_captain_major_squads[0], "pit_captain_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_captain_major_squads[1]:
        return cw_9.gone(pit_captain_major_squads[1], "pit_captain_major_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_exploder_squads[0]:
        return cw_10.gone(pit_shank_exploder_squads[0], "pit_shank_exploder_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_exploder_squads[1]:
        return cw_11.gone(pit_shank_exploder_squads[1], "pit_shank_exploder_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_stealth_squads[0]:
        return cw_12.gone(pit_vandal_stealth_squads[0], "pit_vandal_stealth_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_servitor_major_squads[0]:
        return cw_13.gone(pit_servitor_major_squads[0], "pit_servitor_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_turret_squads[0]:
        return cw_14.gone(pit_shank_turret_squads[0], "pit_shank_turret_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_turret_squads[1]:
        return cw_15.gone(pit_shank_turret_squads[1], "pit_shank_turret_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_major_squads[0]:
        return cw_16.gone(pit_vandal_major_squads[0], "pit_vandal_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_major_squads[1]:
        return cw_17.gone(pit_vandal_major_squads[1], "pit_vandal_major_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_captain_spear_squads[0]:
        return cw_18.gone(pit_captain_spear_squads[0], "pit_captain_spear_squads[0]", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(mesa_captain_spear_squad, "mesa_captain_spear_squad", false, "") or held
        held = cw_1.observe(pit_shank_sniper_squads[0], "pit_shank_sniper_squads[0]", false, "") or held
        held = cw_2.observe(pit_shank_sniper_squads[1], "pit_shank_sniper_squads[1]", false, "") or held
        held = cw_3.observe(pit_dreg_squads[0], "pit_dreg_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(pit_dreg_squads[1], "pit_dreg_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(pit_vandal_squads[0], "pit_vandal_squads[0]", false, "") or held
        held = cw_6.observe(pit_vandal_squads[1], "pit_vandal_squads[1]", false, "") or held
        held = cw_7.observe(pit_captain_blade_squads[0], "pit_captain_blade_squads[0]", false, "") or held
        held = cw_8.observe(pit_captain_major_squads[0], "pit_captain_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_9.observe(pit_captain_major_squads[1], "pit_captain_major_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_10.observe(pit_shank_exploder_squads[0], "pit_shank_exploder_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_11.observe(pit_shank_exploder_squads[1], "pit_shank_exploder_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_12.observe(pit_vandal_stealth_squads[0], "pit_vandal_stealth_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(pit_servitor_major_squads[0], "pit_servitor_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_14.observe(pit_shank_turret_squads[0], "pit_shank_turret_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_15.observe(pit_shank_turret_squads[1], "pit_shank_turret_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(pit_vandal_major_squads[0], "pit_vandal_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(pit_vandal_major_squads[1], "pit_vandal_major_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(pit_captain_spear_squads[0], "pit_captain_spear_squads[0]", true, "in the last fight of this world, before its end") or held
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

def begin_den():
    den_garrison.wake()
    ledge_arrival.wake()
    pit_rounds.wake()

script den_garrison():
    mesa_captain_spear_squad.set_objective(main_objective)
    mesa_captain_spear_squad.set_task("0xD1F61C6C")
    carry_mark(mesa_captain_spear_squad)
    mesa_captain_spear_squad.place()
    mesa_dreg_squads[0].set_objective(main_objective)
    mesa_dreg_squads[0].set_task("0x676B5A20")
    mesa_dreg_squads[0].place()
    mesa_dreg_squads[1].set_objective(main_objective)
    mesa_dreg_squads[1].set_task("0x676B5A20")
    mesa_dreg_squads[1].place()

# whoever comes in over the ledge meets Skolas
script ledge_arrival():
    intro_spawn_player_trigger.reset()
    sleep_until(intro_spawn_player_trigger.is_triggered())
    skolas_squad.set_objective(main_objective)
    skolas_squad.set_task("0x13CBF8A2")
    skolas_squad.place()
    ledge_skiff_squad.set_objective(main_objective)
    ledge_skiff_squad.place()
    ledge_dreg_squads[0].set_objective(main_objective)
    ledge_dreg_squads[0].set_task("0x44FC63DF")
    ledge_dreg_squads[0].place()

# the pit opens when the mesa's captain is dead
script pit_rounds():
    sleep_until(squads_dead([mesa_captain_spear_squad], []))
    mesa_done = true
    sleep(2)
    pit_shank_sniper_squads[0].set_objective(main_objective)
    pit_shank_sniper_squads[0].set_task("0x2F4E5F51")
    carry_mark(pit_shank_sniper_squads[0])
    pit_shank_sniper_squads[0].place()
    pit_shank_sniper_squads[1].set_objective(main_objective)
    pit_shank_sniper_squads[1].set_task("0x2F4E5F51")
    carry_mark(pit_shank_sniper_squads[1])
    pit_shank_sniper_squads[1].place()
    pit_dreg_squads[0].set_objective(main_objective)
    pit_dreg_squads[0].set_task("0x2F4E5F51")
    carry_mark(pit_dreg_squads[0])
    pit_dreg_squads[0].place()
    pit_dreg_squads[1].set_objective(main_objective)
    pit_dreg_squads[1].set_task("0x2F4E5F51")
    carry_mark(pit_dreg_squads[1])
    pit_dreg_squads[1].place()
    pit_vandal_squads[0].set_objective(main_objective)
    pit_vandal_squads[0].set_task("0x2F4E5F51")
    carry_mark(pit_vandal_squads[0])
    pit_vandal_squads[0].place()
    pit_vandal_squads[1].set_objective(main_objective)
    pit_vandal_squads[1].set_task("0x2F4E5F51")
    carry_mark(pit_vandal_squads[1])
    pit_vandal_squads[1].place()
    pit_captain_blade_squads[0].set_objective(main_objective)
    pit_captain_blade_squads[0].set_task("0x91A32283")
    carry_mark(pit_captain_blade_squads[0])
    pit_captain_blade_squads[0].place()
    pit_captain_major_squads[0].set_objective(main_objective)
    pit_captain_major_squads[0].set_task("0x49B509E0")
    carry_mark(pit_captain_major_squads[0])
    pit_captain_major_squads[0].place()
    pit_captain_major_squads[1].set_objective(main_objective)
    pit_captain_major_squads[1].set_task("0x49B509E0")
    carry_mark(pit_captain_major_squads[1])
    pit_captain_major_squads[1].place()
    sleep_until(squads_dead([pit_shank_sniper_squads[0], pit_shank_sniper_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_vandal_squads[0], pit_vandal_squads[1], pit_captain_blade_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1]], []))
    sleep(2)
    pit_shank_exploder_squads[0].set_objective(main_objective)
    pit_shank_exploder_squads[0].set_task("0x91A32283")
    carry_mark(pit_shank_exploder_squads[0])
    pit_shank_exploder_squads[0].place()
    pit_shank_exploder_squads[1].set_objective(main_objective)
    pit_shank_exploder_squads[1].set_task("0x91A32283")
    carry_mark(pit_shank_exploder_squads[1])
    pit_shank_exploder_squads[1].place()
    pit_dreg_squads[0].set_objective(main_objective)
    pit_dreg_squads[0].set_task("0x2F4E5F51")
    pit_dreg_squads[0].respawn()
    pit_dreg_squads[1].set_objective(main_objective)
    pit_dreg_squads[1].set_task("0x2F4E5F51")
    pit_dreg_squads[1].respawn()
    pit_vandal_stealth_squads[0].set_objective(main_objective)
    pit_vandal_stealth_squads[0].set_task("0x91A32283")
    carry_mark(pit_vandal_stealth_squads[0])
    pit_vandal_stealth_squads[0].place()
    pit_servitor_major_squads[0].set_objective(main_objective)
    pit_servitor_major_squads[0].set_task("0x49B509E0")
    carry_mark(pit_servitor_major_squads[0])
    pit_servitor_major_squads[0].place()
    pit_captain_major_squads[0].set_objective(main_objective)
    pit_captain_major_squads[0].set_task("0x49B509E0")
    pit_captain_major_squads[0].respawn()
    pit_captain_major_squads[1].set_objective(main_objective)
    pit_captain_major_squads[1].set_task("0x49B509E0")
    pit_captain_major_squads[1].respawn()
    sleep_until(squads_dead([pit_shank_exploder_squads[0], pit_shank_exploder_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_vandal_stealth_squads[0], pit_servitor_major_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1]], []))
    sleep(2)
    pit_shank_turret_squads[0].set_objective(main_objective)
    pit_shank_turret_squads[0].set_task("0x2F4E5F51")
    carry_mark(pit_shank_turret_squads[0])
    pit_shank_turret_squads[0].place()
    pit_shank_turret_squads[1].set_objective(main_objective)
    pit_shank_turret_squads[1].set_task("0x2F4E5F51")
    carry_mark(pit_shank_turret_squads[1])
    pit_shank_turret_squads[1].place()
    pit_vandal_major_squads[0].set_objective(main_objective)
    pit_vandal_major_squads[0].set_task("0x2F4E5F51")
    carry_mark(pit_vandal_major_squads[0])
    pit_vandal_major_squads[0].place()
    pit_vandal_major_squads[1].set_objective(main_objective)
    pit_vandal_major_squads[1].set_task("0x2F4E5F51")
    carry_mark(pit_vandal_major_squads[1])
    pit_vandal_major_squads[1].place()
    pit_dreg_squads[0].set_objective(main_objective)
    pit_dreg_squads[0].set_task("0x2F4E5F51")
    pit_dreg_squads[0].respawn()
    pit_dreg_squads[1].set_objective(main_objective)
    pit_dreg_squads[1].set_task("0x2F4E5F51")
    pit_dreg_squads[1].respawn()
    pit_servitor_major_squads[0].set_objective(main_objective)
    pit_servitor_major_squads[0].set_task("0x49B509E0")
    pit_servitor_major_squads[0].respawn()
    pit_captain_major_squads[0].set_objective(main_objective)
    pit_captain_major_squads[0].set_task("0x49B509E0")
    pit_captain_major_squads[0].respawn()
    pit_captain_major_squads[1].set_objective(main_objective)
    pit_captain_major_squads[1].set_task("0x49B509E0")
    pit_captain_major_squads[1].respawn()
    pit_captain_spear_squads[0].set_objective(main_objective)
    pit_captain_spear_squads[0].set_task("0x49B509E0")
    carry_mark(pit_captain_spear_squads[0])
    pit_captain_spear_squads[0].place()
    sleep_until(squads_dead([pit_shank_turret_squads[0], pit_shank_turret_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_vandal_major_squads[0], pit_vandal_major_squads[1], pit_servitor_major_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1], pit_captain_spear_squads[0]], []))
    pit_done = true

def mesa_cleared():
    return mesa_done

def pit_cleared():
    return pit_done
