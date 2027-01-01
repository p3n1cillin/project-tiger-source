# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pursuit\mission_pursuit\bundle_a4930efa.es
#
# The thieves' den: the bundle 0xa4930efa (slice set 184; no name found for it). begin_den() runs
# four lanes: the mesa's standing squads, the ledge arrival (Skolas, the ledge skiff and dreg) at
# the intro trigger, and the pit, which opens in three rounds once the mesa's captain is dead. A
# round is sent as a group and the next one starts two seconds after the last of it is dead; the
# dregs and majors that come in more than one round are re-placed. Skolas is taken away once the
# den's own flee trigger has fired (a content row; that it sends him off is inferred from its
# name; armed from the start, so crossing it early counts) or, whichever is first, once the mesa's
# captain is dead (ours: Petra's line that he is gone, played from the recording, follows the end
# of the mesa objective). At the trigger he runs first, as on the cliff (the same performance and
# the same five seconds). begin_mesa() is for the phase after the ledge: once the whole team has
# died there, this bundle starts again and only the mesa and the pit are wanted, not Skolas
# (ours).

@activity_bundle(0xa4930efa)
bool skolas_flee_crossed = false
bool mesa_cleared = false
bool pit_cleared = false
bool den_begun = false
trigger_volume intro_spawn_trigger_volume
player_trigger intro_spawn_player_trigger bind(intro_spawn_trigger_volume)
trigger_volume skolas_flee_trigger_volume
player_trigger skolas_flee_player_trigger bind(skolas_flee_trigger_volume)
performance skolas_flee_performance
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
squad_member ledge_skiff_squad__pilot
control_point_set ledge_skiff_enter_point_sequence
control_point_set ledge_skiff_exit_point_sequence
c_command_script __cs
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
sequence pit_fallen_wave_announce_audio  # recorded sequences

# The wait on a squad (ours, see mission_pursuit_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == mesa_captain_spear_squad:
        cw_0.mark()
    if sq == pit_captain_blade_squads[0]:
        cw_1.mark()
    if sq == pit_captain_major_squads[0]:
        cw_2.mark()
    if sq == pit_captain_major_squads[1]:
        cw_3.mark()
    if sq == pit_dreg_squads[0]:
        cw_4.mark()
    if sq == pit_dreg_squads[1]:
        cw_5.mark()
    if sq == pit_shank_sniper_squads[0]:
        cw_6.mark()
    if sq == pit_shank_sniper_squads[1]:
        cw_7.mark()
    if sq == pit_vandal_squads[0]:
        cw_8.mark()
    if sq == pit_vandal_squads[1]:
        cw_9.mark()
    if sq == pit_servitor_major_squads[0]:
        cw_10.mark()
    if sq == pit_shank_exploder_squads[0]:
        cw_11.mark()
    if sq == pit_shank_exploder_squads[1]:
        cw_12.mark()
    if sq == pit_vandal_stealth_squads[0]:
        cw_13.mark()
    if sq == pit_captain_spear_squads[0]:
        cw_14.mark()
    if sq == pit_shank_turret_squads[0]:
        cw_15.mark()
    if sq == pit_shank_turret_squads[1]:
        cw_16.mark()
    if sq == pit_vandal_major_squads[0]:
        cw_17.mark()
    if sq == pit_vandal_major_squads[1]:
        cw_18.mark()
    pass

def squad_gone(sq):
    if sq == mesa_captain_spear_squad:
        return cw_0.gone(mesa_captain_spear_squad, "mesa_captain_spear_squad", false, "")
    if sq == pit_captain_blade_squads[0]:
        return cw_1.gone(pit_captain_blade_squads[0], "pit_captain_blade_squads[0]", false, "")
    if sq == pit_captain_major_squads[0]:
        return cw_2.gone(pit_captain_major_squads[0], "pit_captain_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_captain_major_squads[1]:
        return cw_3.gone(pit_captain_major_squads[1], "pit_captain_major_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_dreg_squads[0]:
        return cw_4.gone(pit_dreg_squads[0], "pit_dreg_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_dreg_squads[1]:
        return cw_5.gone(pit_dreg_squads[1], "pit_dreg_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_sniper_squads[0]:
        return cw_6.gone(pit_shank_sniper_squads[0], "pit_shank_sniper_squads[0]", false, "")
    if sq == pit_shank_sniper_squads[1]:
        return cw_7.gone(pit_shank_sniper_squads[1], "pit_shank_sniper_squads[1]", false, "")
    if sq == pit_vandal_squads[0]:
        return cw_8.gone(pit_vandal_squads[0], "pit_vandal_squads[0]", false, "")
    if sq == pit_vandal_squads[1]:
        return cw_9.gone(pit_vandal_squads[1], "pit_vandal_squads[1]", false, "")
    if sq == pit_servitor_major_squads[0]:
        return cw_10.gone(pit_servitor_major_squads[0], "pit_servitor_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_exploder_squads[0]:
        return cw_11.gone(pit_shank_exploder_squads[0], "pit_shank_exploder_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_exploder_squads[1]:
        return cw_12.gone(pit_shank_exploder_squads[1], "pit_shank_exploder_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_stealth_squads[0]:
        return cw_13.gone(pit_vandal_stealth_squads[0], "pit_vandal_stealth_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_captain_spear_squads[0]:
        return cw_14.gone(pit_captain_spear_squads[0], "pit_captain_spear_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_turret_squads[0]:
        return cw_15.gone(pit_shank_turret_squads[0], "pit_shank_turret_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_shank_turret_squads[1]:
        return cw_16.gone(pit_shank_turret_squads[1], "pit_shank_turret_squads[1]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_major_squads[0]:
        return cw_17.gone(pit_vandal_major_squads[0], "pit_vandal_major_squads[0]", true, "in the last fight of this world, before its end")
    if sq == pit_vandal_major_squads[1]:
        return cw_18.gone(pit_vandal_major_squads[1], "pit_vandal_major_squads[1]", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(mesa_captain_spear_squad, "mesa_captain_spear_squad", false, "") or held
        held = cw_1.observe(pit_captain_blade_squads[0], "pit_captain_blade_squads[0]", false, "") or held
        held = cw_2.observe(pit_captain_major_squads[0], "pit_captain_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(pit_captain_major_squads[1], "pit_captain_major_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(pit_dreg_squads[0], "pit_dreg_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(pit_dreg_squads[1], "pit_dreg_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_6.observe(pit_shank_sniper_squads[0], "pit_shank_sniper_squads[0]", false, "") or held
        held = cw_7.observe(pit_shank_sniper_squads[1], "pit_shank_sniper_squads[1]", false, "") or held
        held = cw_8.observe(pit_vandal_squads[0], "pit_vandal_squads[0]", false, "") or held
        held = cw_9.observe(pit_vandal_squads[1], "pit_vandal_squads[1]", false, "") or held
        held = cw_10.observe(pit_servitor_major_squads[0], "pit_servitor_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_11.observe(pit_shank_exploder_squads[0], "pit_shank_exploder_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_12.observe(pit_shank_exploder_squads[1], "pit_shank_exploder_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(pit_vandal_stealth_squads[0], "pit_vandal_stealth_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_14.observe(pit_captain_spear_squads[0], "pit_captain_spear_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_15.observe(pit_shank_turret_squads[0], "pit_shank_turret_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(pit_shank_turret_squads[1], "pit_shank_turret_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_17.observe(pit_vandal_major_squads[0], "pit_vandal_major_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_18.observe(pit_vandal_major_squads[1], "pit_vandal_major_squads[1]", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_pursuit: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending():
            if idle_after([mesa_captain_spear_squad, pit_captain_blade_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_shank_sniper_squads[0], pit_shank_sniper_squads[1], pit_vandal_squads[0], pit_vandal_squads[1], pit_servitor_major_squads[0], pit_shank_exploder_squads[0], pit_shank_exploder_squads[1], pit_vandal_stealth_squads[0], pit_captain_spear_squads[0], pit_shank_turret_squads[0], pit_shank_turret_squads[1], pit_vandal_major_squads[0], pit_vandal_major_squads[1]], []) > 0:
                cw_0.give_up("mesa_captain_spear_squad", mesa_captain_spear_squad, true)
                cw_1.give_up("pit_captain_blade_squads[0]", pit_captain_blade_squads[0], true)
                cw_2.give_up("pit_captain_major_squads[0]", pit_captain_major_squads[0], true)
                cw_3.give_up("pit_captain_major_squads[1]", pit_captain_major_squads[1], true)
                cw_4.give_up("pit_dreg_squads[0]", pit_dreg_squads[0], false)
                cw_5.give_up("pit_dreg_squads[1]", pit_dreg_squads[1], false)
                cw_6.give_up("pit_shank_sniper_squads[0]", pit_shank_sniper_squads[0], false)
                cw_7.give_up("pit_shank_sniper_squads[1]", pit_shank_sniper_squads[1], false)
                cw_8.give_up("pit_vandal_squads[0]", pit_vandal_squads[0], false)
                cw_9.give_up("pit_vandal_squads[1]", pit_vandal_squads[1], false)
                cw_10.give_up("pit_servitor_major_squads[0]", pit_servitor_major_squads[0], true)
                cw_11.give_up("pit_shank_exploder_squads[0]", pit_shank_exploder_squads[0], false)
                cw_12.give_up("pit_shank_exploder_squads[1]", pit_shank_exploder_squads[1], false)
                cw_13.give_up("pit_vandal_stealth_squads[0]", pit_vandal_stealth_squads[0], false)
                cw_14.give_up("pit_captain_spear_squads[0]", pit_captain_spear_squads[0], true)
                cw_15.give_up("pit_shank_turret_squads[0]", pit_shank_turret_squads[0], false)
                cw_16.give_up("pit_shank_turret_squads[1]", pit_shank_turret_squads[1], false)
                cw_17.give_up("pit_vandal_major_squads[0]", pit_vandal_major_squads[0], true)
                cw_18.give_up("pit_vandal_major_squads[1]", pit_vandal_major_squads[1], true)
            elif (cw_0.met(mesa_captain_spear_squad) or cw_1.met(pit_captain_blade_squads[0]) or cw_2.met(pit_captain_major_squads[0]) or cw_3.met(pit_captain_major_squads[1]) or cw_4.met(pit_dreg_squads[0]) or cw_5.met(pit_dreg_squads[1]) or cw_6.met(pit_shank_sniper_squads[0]) or cw_7.met(pit_shank_sniper_squads[1]) or cw_8.met(pit_vandal_squads[0]) or cw_9.met(pit_vandal_squads[1]) or cw_10.met(pit_servitor_major_squads[0]) or cw_11.met(pit_shank_exploder_squads[0]) or cw_12.met(pit_shank_exploder_squads[1]) or cw_13.met(pit_vandal_stealth_squads[0]) or cw_14.met(pit_captain_spear_squads[0]) or cw_15.met(pit_shank_turret_squads[0]) or cw_16.met(pit_shank_turret_squads[1]) or cw_17.met(pit_vandal_major_squads[0]) or cw_18.met(pit_vandal_major_squads[1])) and fight_quiet([mesa_captain_spear_squad, pit_captain_blade_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_shank_sniper_squads[0], pit_shank_sniper_squads[1], pit_vandal_squads[0], pit_vandal_squads[1], pit_servitor_major_squads[0], pit_shank_exploder_squads[0], pit_shank_exploder_squads[1], pit_vandal_stealth_squads[0], pit_captain_spear_squads[0], pit_shank_turret_squads[0], pit_shank_turret_squads[1], pit_vandal_major_squads[0], pit_vandal_major_squads[1]]):
                cw_0.leave_out("mesa_captain_spear_squad", mesa_captain_spear_squad)
                cw_1.leave_out("pit_captain_blade_squads[0]", pit_captain_blade_squads[0])
                cw_2.leave_out("pit_captain_major_squads[0]", pit_captain_major_squads[0])
                cw_3.leave_out("pit_captain_major_squads[1]", pit_captain_major_squads[1])
                cw_4.leave_out("pit_dreg_squads[0]", pit_dreg_squads[0])
                cw_5.leave_out("pit_dreg_squads[1]", pit_dreg_squads[1])
                cw_6.leave_out("pit_shank_sniper_squads[0]", pit_shank_sniper_squads[0])
                cw_7.leave_out("pit_shank_sniper_squads[1]", pit_shank_sniper_squads[1])
                cw_8.leave_out("pit_vandal_squads[0]", pit_vandal_squads[0])
                cw_9.leave_out("pit_vandal_squads[1]", pit_vandal_squads[1])
                cw_10.leave_out("pit_servitor_major_squads[0]", pit_servitor_major_squads[0])
                cw_11.leave_out("pit_shank_exploder_squads[0]", pit_shank_exploder_squads[0])
                cw_12.leave_out("pit_shank_exploder_squads[1]", pit_shank_exploder_squads[1])
                cw_13.leave_out("pit_vandal_stealth_squads[0]", pit_vandal_stealth_squads[0])
                cw_14.leave_out("pit_captain_spear_squads[0]", pit_captain_spear_squads[0])
                cw_15.leave_out("pit_shank_turret_squads[0]", pit_shank_turret_squads[0])
                cw_16.leave_out("pit_shank_turret_squads[1]", pit_shank_turret_squads[1])
                cw_17.leave_out("pit_vandal_major_squads[0]", pit_vandal_major_squads[0])
                cw_18.leave_out("pit_vandal_major_squads[1]", pit_vandal_major_squads[1])

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == mesa_captain_spear_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == pit_captain_blade_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == pit_captain_major_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == pit_captain_major_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == pit_servitor_major_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == pit_captain_spear_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == pit_vandal_major_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == pit_vandal_major_squads[1]:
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
    if sq == mesa_captain_spear_squad:
        return cw_0.still_for()
    if sq == pit_captain_blade_squads[0]:
        return cw_1.still_for()
    if sq == pit_captain_major_squads[0]:
        return cw_2.still_for()
    if sq == pit_captain_major_squads[1]:
        return cw_3.still_for()
    if sq == pit_dreg_squads[0]:
        return cw_4.still_for()
    if sq == pit_dreg_squads[1]:
        return cw_5.still_for()
    if sq == pit_shank_sniper_squads[0]:
        return cw_6.still_for()
    if sq == pit_shank_sniper_squads[1]:
        return cw_7.still_for()
    if sq == pit_vandal_squads[0]:
        return cw_8.still_for()
    if sq == pit_vandal_squads[1]:
        return cw_9.still_for()
    if sq == pit_servitor_major_squads[0]:
        return cw_10.still_for()
    if sq == pit_shank_exploder_squads[0]:
        return cw_11.still_for()
    if sq == pit_shank_exploder_squads[1]:
        return cw_12.still_for()
    if sq == pit_vandal_stealth_squads[0]:
        return cw_13.still_for()
    if sq == pit_captain_spear_squads[0]:
        return cw_14.still_for()
    if sq == pit_shank_turret_squads[0]:
        return cw_15.still_for()
    if sq == pit_shank_turret_squads[1]:
        return cw_16.still_for()
    if sq == pit_vandal_major_squads[0]:
        return cw_17.still_for()
    if sq == pit_vandal_major_squads[1]:
        return cw_18.still_for()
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

def place_arrays(groups):
    for group in groups:
        for sq in group:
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

def begin_den():
    den_begun = true
    begin_den_0.wake()
    begin_den_1.wake()
    begin_den_2.wake()
    begin_den_3.wake()

script begin_den_0():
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

script begin_den_1():
    intro_spawn_player_trigger.reset()
    sleep_until(intro_spawn_player_trigger.is_triggered())
    skolas_squad.set_objective(main_objective)
    skolas_squad.set_task("0x13CBF8A2")
    skolas_squad.place()
    ledge_skiff_squad.set_objective(main_objective)
    sc_fly_ledge_skiff_squad.wake()
    ledge_dreg_squads[0].set_objective(main_objective)
    ledge_dreg_squads[0].set_task("0x44FC63DF")
    ledge_dreg_squads[0].place()
    sleep_until(skolas_flee_crossed or mesa_cleared)
    if skolas_flee_crossed:
        skolas_flee_performance.start_performance("0xD5B8056C")
        sleep(5)  # ours: the time he has to run
    skolas_squad.remove()

script begin_den_2():
    skolas_flee_player_trigger.reset()
    sleep_until(skolas_flee_player_trigger.is_triggered())
    skolas_flee_crossed = true

script begin_den_3():
    sleep_until(squads_dead([mesa_captain_spear_squad], []))
    mesa_cleared = true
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
    sleep_until(squads_dead([pit_captain_blade_squads[0], pit_captain_major_squads[0], pit_captain_major_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_shank_sniper_squads[0], pit_shank_sniper_squads[1], pit_vandal_squads[0], pit_vandal_squads[1]], []))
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
    sleep_until(squads_dead([pit_captain_major_squads[0], pit_captain_major_squads[1], pit_dreg_squads[0], pit_dreg_squads[1], pit_servitor_major_squads[0], pit_shank_exploder_squads[0], pit_shank_exploder_squads[1], pit_vandal_stealth_squads[0]], []))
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
    sleep_until(squads_dead([pit_captain_major_squads[0], pit_captain_major_squads[1], pit_captain_spear_squads[0], pit_dreg_squads[0], pit_dreg_squads[1], pit_servitor_major_squads[0], pit_shank_turret_squads[0], pit_shank_turret_squads[1], pit_vandal_major_squads[0], pit_vandal_major_squads[1]], []))
    pit_cleared = true

def is_skolas_flee_crossed():
    return skolas_flee_crossed

def is_mesa_cleared():
    return mesa_cleared

def is_pit_cleared():
    return pit_cleared

# The mesa and the pit alone, unless they are on already: a wake() of a thread that waits would end its wait.
def begin_mesa():
    if not den_begun:
        den_begun = true
        begin_den_0.wake()
        begin_den_3.wake()

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_ledge_skiff_squad():
    carry_mark(ledge_skiff_squad)
    ledge_skiff_squad__pilot.place()
    __cs.clear()
    __cs.snap_to(ledge_skiff_enter_point_sequence, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    ledge_skiff_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(ledge_skiff_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(ledge_skiff_exit_point_sequence, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    ledge_skiff_squad__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(ledge_skiff_squad__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    ledge_skiff_squad__pilot.remove()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(mesa_captain_spear_squad.was_reported_alive())
    sleep_until(mesa_captain_spear_squad.alive_count() == 0)
    sleep(0.8)
    pit_fallen_wave_announce_audio.cue_start()

@startup()
script seq_cue_2():
    sleep_until(mesa_captain_spear_squad.was_reported_alive())
    sleep_until(mesa_captain_spear_squad.alive_count() == 0)
    sleep(7.8)
    pit_fallen_wave_announce_audio.cue_stop()
# end of recorded sequences
