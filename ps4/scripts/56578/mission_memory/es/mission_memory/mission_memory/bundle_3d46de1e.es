# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_memory\mission_memory\bundle_3d46de1e.es
#
# The highway: the bundle 0x3d46de1e (slice set 88; no name found for it). Written: the 17 squads
# in three sections (the way to the rail, in five groups; the reinforcements and their dropship,
# on pt_dropship; the jumpers, the originals and the ketch's four squads, on pt_gangplank) and the
# two player triggers with their volumes (that each gates the squads of its section is inferred
# from the names). The order is ours. Not written: the two enemy objectives (main and highway),
# the ketch door device, the dropships' pilots and entry and exit points, the monitor pm_highway,
# the firing areas and influencer sets: nothing says what places them.

@activity_bundle(0x3d46de1e)
bool approach_done = false
bool reinforcements_done = false
bool ketch_done = false
trigger_volume tv_dropship
player_trigger pt_dropship bind(tv_dropship)
trigger_volume tv_gangplank
player_trigger pt_gangplank bind(tv_gangplank)
squad sq_snowpit
squad sq_busstop
squad sq_wallcliff
squad sq_carchannel
squad sq_cliffrock
squad sq_ramp
squad sq_pedestal
squad sq_pedestaldropship
squad sq_lake
squad sq_reinforcementsdropship
squad sq_reinforcements
squad sq_gangplank_jumpers
squad sq_the_originals
squad sq_ketch_sniper
squad sq_ketch_gang
squad sq_ketch_cargo_snipers
squad sq_ketch_melee
squad_member sq_pedestaldropship__pilot
control_point_set boss_dropship_entry_point_sequence
control_point_set boss_dropship_exit_point_sequence
squad_member sq_reinforcementsdropship__pilot
control_point_set reinforcements_dropship_entry_point_sequence
control_point_set reinforcements_dropship_exit_point_sequence
c_command_script __cs
mission_memory_squadwait cw_0
mission_memory_squadwait cw_1
mission_memory_squadwait cw_2
mission_memory_squadwait cw_3
mission_memory_squadwait cw_4
mission_memory_squadwait cw_5
mission_memory_squadwait cw_6
mission_memory_squadwait cw_7
mission_memory_squadwait cw_8
mission_memory_squadwait cw_9
mission_memory_squadwait cw_10
mission_memory_squadwait cw_11
mission_memory_squadwait cw_12
mission_memory_squadwait cw_13
mission_memory_squadwait cw_14
mission_memory_squadwait cw_15
mission_memory_squadwait cw_16

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_memory_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_snowpit:
        cw_0.mark()
    if sq == sq_busstop:
        cw_1.mark()
    if sq == sq_wallcliff:
        cw_2.mark()
    if sq == sq_carchannel:
        cw_3.mark()
    if sq == sq_cliffrock:
        cw_4.mark()
    if sq == sq_ramp:
        cw_5.mark()
    if sq == sq_pedestal:
        cw_6.mark()
    if sq == sq_pedestaldropship:
        cw_7.mark()
    if sq == sq_lake:
        cw_8.mark()
    if sq == sq_reinforcementsdropship:
        cw_9.mark()
    if sq == sq_reinforcements:
        cw_10.mark()
    if sq == sq_gangplank_jumpers:
        cw_11.mark()
    if sq == sq_the_originals:
        cw_12.mark()
    if sq == sq_ketch_sniper:
        cw_13.mark()
    if sq == sq_ketch_gang:
        cw_14.mark()
    if sq == sq_ketch_cargo_snipers:
        cw_15.mark()
    if sq == sq_ketch_melee:
        cw_16.mark()
    pass

def squad_gone(sq):
    if sq == sq_snowpit:
        return cw_0.gone(sq_snowpit, "sq_snowpit", false, "")
    if sq == sq_busstop:
        return cw_1.gone(sq_busstop, "sq_busstop", false, "")
    if sq == sq_wallcliff:
        return cw_2.gone(sq_wallcliff, "sq_wallcliff", false, "")
    if sq == sq_carchannel:
        return cw_3.gone(sq_carchannel, "sq_carchannel", false, "")
    if sq == sq_cliffrock:
        return cw_4.gone(sq_cliffrock, "sq_cliffrock", false, "")
    if sq == sq_ramp:
        return cw_5.gone(sq_ramp, "sq_ramp", false, "")
    if sq == sq_pedestal:
        return cw_6.gone(sq_pedestal, "sq_pedestal", false, "")
    if sq == sq_pedestaldropship:
        return cw_7.skip("sq_pedestaldropship")
    if sq == sq_lake:
        return cw_8.gone(sq_lake, "sq_lake", false, "")
    if sq == sq_reinforcementsdropship:
        return cw_9.skip("sq_reinforcementsdropship")
    if sq == sq_reinforcements:
        return cw_10.gone(sq_reinforcements, "sq_reinforcements", false, "")
    if sq == sq_gangplank_jumpers:
        return cw_11.gone(sq_gangplank_jumpers, "sq_gangplank_jumpers", true, "in the last fight of this world, before its end")
    if sq == sq_the_originals:
        return cw_12.gone(sq_the_originals, "sq_the_originals", true, "in the last fight of this world, before its end")
    if sq == sq_ketch_sniper:
        return cw_13.gone(sq_ketch_sniper, "sq_ketch_sniper", true, "in the last fight of this world, before its end")
    if sq == sq_ketch_gang:
        return cw_14.gone(sq_ketch_gang, "sq_ketch_gang", true, "in the last fight of this world, before its end")
    if sq == sq_ketch_cargo_snipers:
        return cw_15.gone(sq_ketch_cargo_snipers, "sq_ketch_cargo_snipers", true, "in the last fight of this world, before its end")
    if sq == sq_ketch_melee:
        return cw_16.gone(sq_ketch_melee, "sq_ketch_melee", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_snowpit, "sq_snowpit", false, "") or held
        held = cw_1.observe(sq_busstop, "sq_busstop", false, "") or held
        held = cw_2.observe(sq_wallcliff, "sq_wallcliff", false, "") or held
        held = cw_3.observe(sq_carchannel, "sq_carchannel", false, "") or held
        held = cw_4.observe(sq_cliffrock, "sq_cliffrock", false, "") or held
        held = cw_5.observe(sq_ramp, "sq_ramp", false, "") or held
        held = cw_6.observe(sq_pedestal, "sq_pedestal", false, "") or held
        held = cw_8.observe(sq_lake, "sq_lake", false, "") or held
        held = cw_10.observe(sq_reinforcements, "sq_reinforcements", false, "") or held
        held = cw_11.observe(sq_gangplank_jumpers, "sq_gangplank_jumpers", true, "in the last fight of this world, before its end") or held
        held = cw_12.observe(sq_the_originals, "sq_the_originals", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(sq_ketch_sniper, "sq_ketch_sniper", true, "in the last fight of this world, before its end") or held
        held = cw_14.observe(sq_ketch_gang, "sq_ketch_gang", true, "in the last fight of this world, before its end") or held
        held = cw_15.observe(sq_ketch_cargo_snipers, "sq_ketch_cargo_snipers", true, "in the last fight of this world, before its end") or held
        held = cw_16.observe(sq_ketch_melee, "sq_ketch_melee", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_memory: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_8.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending():
            if idle_after([sq_snowpit, sq_busstop, sq_wallcliff, sq_carchannel, sq_cliffrock, sq_ramp, sq_pedestal, sq_lake, sq_reinforcements, sq_gangplank_jumpers, sq_the_originals, sq_ketch_sniper, sq_ketch_gang, sq_ketch_cargo_snipers, sq_ketch_melee], []) > 0:
                cw_0.give_up("sq_snowpit", sq_snowpit, true)
                cw_1.give_up("sq_busstop", sq_busstop, true)
                cw_2.give_up("sq_wallcliff", sq_wallcliff, false)
                cw_3.give_up("sq_carchannel", sq_carchannel, true)
                cw_4.give_up("sq_cliffrock", sq_cliffrock, true)
                cw_5.give_up("sq_ramp", sq_ramp, true)
                cw_6.give_up("sq_pedestal", sq_pedestal, false)
                cw_8.give_up("sq_lake", sq_lake, true)
                cw_10.give_up("sq_reinforcements", sq_reinforcements, false)
                cw_11.give_up("sq_gangplank_jumpers", sq_gangplank_jumpers, true)
                cw_12.give_up("sq_the_originals", sq_the_originals, false)
                cw_13.give_up("sq_ketch_sniper", sq_ketch_sniper, false)
                cw_14.give_up("sq_ketch_gang", sq_ketch_gang, false)
                cw_15.give_up("sq_ketch_cargo_snipers", sq_ketch_cargo_snipers, false)
                cw_16.give_up("sq_ketch_melee", sq_ketch_melee, false)
            elif (cw_0.met(sq_snowpit) or cw_1.met(sq_busstop) or cw_2.met(sq_wallcliff) or cw_3.met(sq_carchannel) or cw_4.met(sq_cliffrock) or cw_5.met(sq_ramp) or cw_6.met(sq_pedestal) or cw_8.met(sq_lake) or cw_10.met(sq_reinforcements) or cw_11.met(sq_gangplank_jumpers) or cw_12.met(sq_the_originals) or cw_13.met(sq_ketch_sniper) or cw_14.met(sq_ketch_gang) or cw_15.met(sq_ketch_cargo_snipers) or cw_16.met(sq_ketch_melee)) and fight_quiet([sq_snowpit, sq_busstop, sq_wallcliff, sq_carchannel, sq_cliffrock, sq_ramp, sq_pedestal, sq_lake, sq_reinforcements, sq_gangplank_jumpers, sq_the_originals, sq_ketch_sniper, sq_ketch_gang, sq_ketch_cargo_snipers, sq_ketch_melee]):
                cw_0.leave_out("sq_snowpit", sq_snowpit)
                cw_1.leave_out("sq_busstop", sq_busstop)
                cw_2.leave_out("sq_wallcliff", sq_wallcliff)
                cw_3.leave_out("sq_carchannel", sq_carchannel)
                cw_4.leave_out("sq_cliffrock", sq_cliffrock)
                cw_5.leave_out("sq_ramp", sq_ramp)
                cw_6.leave_out("sq_pedestal", sq_pedestal)
                cw_8.leave_out("sq_lake", sq_lake)
                cw_10.leave_out("sq_reinforcements", sq_reinforcements)
                cw_11.leave_out("sq_gangplank_jumpers", sq_gangplank_jumpers)
                cw_12.leave_out("sq_the_originals", sq_the_originals)
                cw_13.leave_out("sq_ketch_sniper", sq_ketch_sniper)
                cw_14.leave_out("sq_ketch_gang", sq_ketch_gang)
                cw_15.leave_out("sq_ketch_cargo_snipers", sq_ketch_cargo_snipers)
                cw_16.leave_out("sq_ketch_melee", sq_ketch_melee)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_snowpit:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_busstop:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_carchannel:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_cliffrock:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_ramp:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_lake:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_gangplank_jumpers:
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
    if sq == sq_snowpit:
        return cw_0.still_for()
    if sq == sq_busstop:
        return cw_1.still_for()
    if sq == sq_wallcliff:
        return cw_2.still_for()
    if sq == sq_carchannel:
        return cw_3.still_for()
    if sq == sq_cliffrock:
        return cw_4.still_for()
    if sq == sq_ramp:
        return cw_5.still_for()
    if sq == sq_pedestal:
        return cw_6.still_for()
    if sq == sq_lake:
        return cw_8.still_for()
    if sq == sq_reinforcements:
        return cw_10.still_for()
    if sq == sq_gangplank_jumpers:
        return cw_11.still_for()
    if sq == sq_the_originals:
        return cw_12.still_for()
    if sq == sq_ketch_sniper:
        return cw_13.still_for()
    if sq == sq_ketch_gang:
        return cw_14.still_for()
    if sq == sq_ketch_cargo_snipers:
        return cw_15.still_for()
    if sq == sq_ketch_melee:
        return cw_16.still_for()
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

def begin_approach():
    sc_approach.wake()

script sc_approach():
    place_squads([sq_snowpit, sq_busstop], [])
    sleep_until(squads_dead([sq_snowpit, sq_busstop], []))
    place_squads([sq_wallcliff, sq_carchannel], [])
    sleep_until(squads_dead([sq_wallcliff, sq_carchannel], []))
    place_squads([sq_cliffrock, sq_ramp], [])
    sleep_until(squads_dead([sq_cliffrock, sq_ramp], []))
    sc_fly_sq_pedestaldropship.wake()
    sleep_until(squads_dead([sq_pedestal, sq_pedestaldropship], []))
    place_squads([sq_lake], [])
    sleep_until(squads_dead([sq_lake], []))
    approach_done = true

def approach_cleared():
    return approach_done

def begin_reinforcements():
    sc_reinforcements.wake()

script sc_reinforcements():
    pt_dropship.reset()
    sleep_until(pt_dropship.is_triggered())
    sc_fly_sq_reinforcementsdropship.wake()
    sleep_until(squads_dead([sq_reinforcementsdropship, sq_reinforcements], []))
    reinforcements_done = true

def reinforcements_cleared():
    return reinforcements_done

def begin_ketch():
    sc_ketch.wake()

script sc_ketch():
    pt_gangplank.reset()
    sleep_until(pt_gangplank.is_triggered())
    place_squads([sq_gangplank_jumpers, sq_the_originals], [])
    sleep_until(squads_dead([sq_gangplank_jumpers, sq_the_originals], []))
    place_squads([sq_ketch_sniper, sq_ketch_gang, sq_ketch_cargo_snipers, sq_ketch_melee], [])
    sleep_until(squads_dead([sq_ketch_sniper, sq_ketch_gang, sq_ketch_cargo_snipers, sq_ketch_melee], []))
    ketch_done = true

def ketch_cleared():
    return ketch_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_pedestaldropship():
    carry_mark(sq_pedestaldropship)
    sq_pedestaldropship__pilot.place()
    __cs.clear()
    __cs.snap_to(boss_dropship_entry_point_sequence, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(boss_dropship_entry_point_sequence, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_pedestaldropship__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_pedestaldropship__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    arm_squad(sq_pedestal)
    carry_mark(sq_pedestal)
    sq_pedestaldropship__pilot.drop_squad(sq_pedestal)
    sleep(2)
    sleep_until_timeout(not sq_pedestaldropship__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(boss_dropship_exit_point_sequence, 0, false)
    __cs.move_to(boss_dropship_exit_point_sequence, 1, false)
    __cs.ability("dropship", "exit_25")
    sq_pedestaldropship__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_pedestaldropship__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_pedestaldropship__pilot.remove()

script sc_fly_sq_reinforcementsdropship():
    carry_mark(sq_reinforcementsdropship)
    sq_reinforcementsdropship__pilot.place()
    __cs.clear()
    __cs.snap_to(reinforcements_dropship_entry_point_sequence, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(reinforcements_dropship_entry_point_sequence, 1, true)
    __cs.set_channel_scalar("doors", 1)
    sq_reinforcementsdropship__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_reinforcementsdropship__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    arm_squad(sq_reinforcements)
    carry_mark(sq_reinforcements)
    sq_reinforcementsdropship__pilot.drop_squad(sq_reinforcements)
    sleep(2)
    sleep_until_timeout(not sq_reinforcementsdropship__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(reinforcements_dropship_exit_point_sequence, 0, false)
    __cs.move_to(reinforcements_dropship_exit_point_sequence, 1, false)
    __cs.ability("dropship", "exit_25")
    sq_reinforcementsdropship__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_reinforcementsdropship__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_reinforcementsdropship__pilot.remove()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_snowpit.area_entered()
