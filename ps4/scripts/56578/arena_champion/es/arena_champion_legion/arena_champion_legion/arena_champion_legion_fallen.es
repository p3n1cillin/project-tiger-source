# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_champion_legion\arena_champion_legion\arena_champion_legion_fallen.es
#
# The fallen encounter of Broken Legion (level 32), in the bundle 0x983f4ca1 (slice set 8; no name
# found for it): the rounds that use it are round 3 (vip twist). The squads each wave places, the
# twist and the boss are the live captures' for this level (order and row identity; the offsets
# are ours, see the phase). Each squad's wait is the shared rule of carry.mjs
# (arena_champion_legion_squadwait.esu): a squad counts as fallen once the client reported it
# alive and its count held at 0 for 3 s; one the client never reports is carried on after 60 s,
# except a boss and the last fight of the level, which are never carried on. Not written: the
# hop-ons (ho_teleport_fallen, ho_fallenarea), the performances (the machine cues of the bosses),
# the mines, the field doors and blocks, the warden's gift, the AI objectives and nav points of
# the vip twist, the squad groups and the firing areas. Ours: the exit teleports (teleport_2..5)
# are made when a round is cleared, as the capture shows them touched then; the door is opened a
# few seconds before the cue.

@activity_bundle(0x983f4ca1)
bool r3_twist_flag = false
object fallen_door
object teleport_2
object teleport_3
object teleport_4
object teleport_5
static_array<squad, 4> dreg_squads
static_array<squad, 2> shank_squads
static_array<squad, 2> vandal_blade_squads
static_array<squad, 3> captain_squads
static_array<squad, 3> captain_major_squads
sequence seq_roar
static_array<squad, 1> vandal_stealth_squads
static_array<squad, 2> vandal_major_squads
static_array<squad, 3> servitor_major_squads
static_array<squad, 2> captain_blade_squads
static_array<squad, 2> captain_stealth_squads
squad vip_fallen_major
objective main_objective
arena_champion_legion_vip twist_vip_fallen
arena_champion_legion_squadwait cw_0
arena_champion_legion_squadwait cw_1
arena_champion_legion_squadwait cw_2
arena_champion_legion_squadwait cw_3
arena_champion_legion_squadwait cw_4
arena_champion_legion_squadwait cw_5
arena_champion_legion_squadwait cw_6
arena_champion_legion_squadwait cw_7
arena_champion_legion_squadwait cw_8
arena_champion_legion_squadwait cw_9
arena_champion_legion_squadwait cw_10
arena_champion_legion_squadwait cw_11
arena_champion_legion_squadwait cw_12
arena_champion_legion_squadwait cw_13
arena_champion_legion_squadwait cw_14
arena_champion_legion_squadwait cw_15
arena_champion_legion_squadwait cw_16
arena_champion_legion_squadwait cw_17
arena_champion_legion_squadwait cw_18
arena_champion_legion_squadwait cw_19

def arm_squad(sq):
    if sq.was_reported_alive() and sq.alive_count() == 0:
        sq.remove()  # dead since an earlier round: place() alone brings nobody a second time
    sq.set_objective(main_objective)
    order_squad(sq)

# The task of a squad (ours, by its name): without one it stays in the room it is placed in.
def order_squad(sq):
    sq.set_task("follow_player_task")

# The wait on a squad (ours, see arena_champion_legion_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == dreg_squads[0]:
        cw_0.mark()
    if sq == dreg_squads[1]:
        cw_1.mark()
    if sq == dreg_squads[2]:
        cw_2.mark()
    if sq == shank_squads[0]:
        cw_3.mark()
    if sq == shank_squads[1]:
        cw_4.mark()
    if sq == vandal_blade_squads[0]:
        cw_5.mark()
    if sq == captain_squads[0]:
        cw_6.mark()
    if sq == captain_squads[1]:
        cw_7.mark()
    if sq == captain_squads[2]:
        cw_8.mark()
    if sq == captain_major_squads[0]:
        cw_9.mark()
    if sq == captain_major_squads[1]:
        cw_10.mark()
    if sq == vandal_stealth_squads[0]:
        cw_11.mark()
    if sq == vandal_major_squads[0]:
        cw_12.mark()
    if sq == servitor_major_squads[0]:
        cw_13.mark()
    if sq == servitor_major_squads[1]:
        cw_14.mark()
    if sq == captain_blade_squads[0]:
        cw_15.mark()
    if sq == captain_stealth_squads[0]:
        cw_16.mark()
    if sq == captain_stealth_squads[1]:
        cw_17.mark()
    if sq == captain_major_squads[2]:
        cw_18.mark()
    if sq == vip_fallen_major:
        cw_19.mark()
    pass

def squad_gone(sq):
    if sq == dreg_squads[0]:
        return cw_0.gone(dreg_squads[0], "dreg_squads[0]", false, "")
    if sq == dreg_squads[1]:
        return cw_1.gone(dreg_squads[1], "dreg_squads[1]", false, "")
    if sq == dreg_squads[2]:
        return cw_2.gone(dreg_squads[2], "dreg_squads[2]", false, "")
    if sq == shank_squads[0]:
        return cw_3.gone(shank_squads[0], "shank_squads[0]", false, "")
    if sq == shank_squads[1]:
        return cw_4.gone(shank_squads[1], "shank_squads[1]", false, "")
    if sq == vandal_blade_squads[0]:
        return cw_5.gone(vandal_blade_squads[0], "vandal_blade_squads[0]", false, "")
    if sq == captain_squads[0]:
        return cw_6.gone(captain_squads[0], "captain_squads[0]", false, "")
    if sq == captain_squads[1]:
        return cw_7.gone(captain_squads[1], "captain_squads[1]", false, "")
    if sq == captain_squads[2]:
        return cw_8.gone(captain_squads[2], "captain_squads[2]", false, "")
    if sq == captain_major_squads[0]:
        return cw_9.gone(captain_major_squads[0], "captain_major_squads[0]", false, "")
    if sq == captain_major_squads[1]:
        return cw_10.gone(captain_major_squads[1], "captain_major_squads[1]", false, "")
    if sq == vandal_stealth_squads[0]:
        return cw_11.gone(vandal_stealth_squads[0], "vandal_stealth_squads[0]", false, "")
    if sq == vandal_major_squads[0]:
        return cw_12.gone(vandal_major_squads[0], "vandal_major_squads[0]", false, "")
    if sq == servitor_major_squads[0]:
        return cw_13.gone(servitor_major_squads[0], "servitor_major_squads[0]", false, "")
    if sq == servitor_major_squads[1]:
        return cw_14.gone(servitor_major_squads[1], "servitor_major_squads[1]", false, "")
    if sq == captain_blade_squads[0]:
        return cw_15.gone(captain_blade_squads[0], "captain_blade_squads[0]", false, "")
    if sq == captain_stealth_squads[0]:
        return cw_16.gone(captain_stealth_squads[0], "captain_stealth_squads[0]", false, "")
    if sq == captain_stealth_squads[1]:
        return cw_17.gone(captain_stealth_squads[1], "captain_stealth_squads[1]", false, "")
    if sq == captain_major_squads[2]:
        return cw_18.gone(captain_major_squads[2], "captain_major_squads[2]", false, "")
    if sq == vip_fallen_major:
        return cw_19.gone(vip_fallen_major, "vip_fallen_major", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(dreg_squads[0], "dreg_squads[0]", false, "") or held
        held = cw_1.observe(dreg_squads[1], "dreg_squads[1]", false, "") or held
        held = cw_2.observe(dreg_squads[2], "dreg_squads[2]", false, "") or held
        held = cw_3.observe(shank_squads[0], "shank_squads[0]", false, "") or held
        held = cw_4.observe(shank_squads[1], "shank_squads[1]", false, "") or held
        held = cw_5.observe(vandal_blade_squads[0], "vandal_blade_squads[0]", false, "") or held
        held = cw_6.observe(captain_squads[0], "captain_squads[0]", false, "") or held
        held = cw_7.observe(captain_squads[1], "captain_squads[1]", false, "") or held
        held = cw_8.observe(captain_squads[2], "captain_squads[2]", false, "") or held
        held = cw_9.observe(captain_major_squads[0], "captain_major_squads[0]", false, "") or held
        held = cw_10.observe(captain_major_squads[1], "captain_major_squads[1]", false, "") or held
        held = cw_11.observe(vandal_stealth_squads[0], "vandal_stealth_squads[0]", false, "") or held
        held = cw_12.observe(vandal_major_squads[0], "vandal_major_squads[0]", false, "") or held
        held = cw_13.observe(servitor_major_squads[0], "servitor_major_squads[0]", false, "") or held
        held = cw_14.observe(servitor_major_squads[1], "servitor_major_squads[1]", false, "") or held
        held = cw_15.observe(captain_blade_squads[0], "captain_blade_squads[0]", false, "") or held
        held = cw_16.observe(captain_stealth_squads[0], "captain_stealth_squads[0]", false, "") or held
        held = cw_17.observe(captain_stealth_squads[1], "captain_stealth_squads[1]", false, "") or held
        held = cw_18.observe(captain_major_squads[2], "captain_major_squads[2]", false, "") or held
        held = cw_19.observe(vip_fallen_major, "vip_fallen_major", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("arena_champion_legion: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending():
            if idle_after([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], vandal_blade_squads[0], captain_squads[0], captain_squads[1], captain_squads[2], captain_major_squads[0], captain_major_squads[1], vandal_stealth_squads[0], vandal_major_squads[0], servitor_major_squads[0], servitor_major_squads[1], captain_blade_squads[0], captain_stealth_squads[0], captain_stealth_squads[1], captain_major_squads[2], vip_fallen_major], []) > 0:
                cw_0.give_up("dreg_squads[0]", dreg_squads[0], false)
                cw_1.give_up("dreg_squads[1]", dreg_squads[1], false)
                cw_2.give_up("dreg_squads[2]", dreg_squads[2], false)
                cw_3.give_up("shank_squads[0]", shank_squads[0], false)
                cw_4.give_up("shank_squads[1]", shank_squads[1], false)
                cw_5.give_up("vandal_blade_squads[0]", vandal_blade_squads[0], false)
                cw_6.give_up("captain_squads[0]", captain_squads[0], true)
                cw_7.give_up("captain_squads[1]", captain_squads[1], true)
                cw_8.give_up("captain_squads[2]", captain_squads[2], true)
                cw_9.give_up("captain_major_squads[0]", captain_major_squads[0], true)
                cw_10.give_up("captain_major_squads[1]", captain_major_squads[1], true)
                cw_11.give_up("vandal_stealth_squads[0]", vandal_stealth_squads[0], false)
                cw_12.give_up("vandal_major_squads[0]", vandal_major_squads[0], true)
                cw_13.give_up("servitor_major_squads[0]", servitor_major_squads[0], true)
                cw_14.give_up("servitor_major_squads[1]", servitor_major_squads[1], true)
                cw_15.give_up("captain_blade_squads[0]", captain_blade_squads[0], true)
                cw_16.give_up("captain_stealth_squads[0]", captain_stealth_squads[0], true)
                cw_17.give_up("captain_stealth_squads[1]", captain_stealth_squads[1], true)
                cw_18.give_up("captain_major_squads[2]", captain_major_squads[2], true)
            elif (cw_0.met(dreg_squads[0]) or cw_1.met(dreg_squads[1]) or cw_2.met(dreg_squads[2]) or cw_3.met(shank_squads[0]) or cw_4.met(shank_squads[1]) or cw_5.met(vandal_blade_squads[0]) or cw_6.met(captain_squads[0]) or cw_7.met(captain_squads[1]) or cw_8.met(captain_squads[2]) or cw_9.met(captain_major_squads[0]) or cw_10.met(captain_major_squads[1]) or cw_11.met(vandal_stealth_squads[0]) or cw_12.met(vandal_major_squads[0]) or cw_13.met(servitor_major_squads[0]) or cw_14.met(servitor_major_squads[1]) or cw_15.met(captain_blade_squads[0]) or cw_16.met(captain_stealth_squads[0]) or cw_17.met(captain_stealth_squads[1]) or cw_18.met(captain_major_squads[2])) and fight_quiet([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], vandal_blade_squads[0], captain_squads[0], captain_squads[1], captain_squads[2], captain_major_squads[0], captain_major_squads[1], vandal_stealth_squads[0], vandal_major_squads[0], servitor_major_squads[0], servitor_major_squads[1], captain_blade_squads[0], captain_stealth_squads[0], captain_stealth_squads[1], captain_major_squads[2], vip_fallen_major]):
                cw_0.leave_out("dreg_squads[0]", dreg_squads[0])
                cw_1.leave_out("dreg_squads[1]", dreg_squads[1])
                cw_2.leave_out("dreg_squads[2]", dreg_squads[2])
                cw_3.leave_out("shank_squads[0]", shank_squads[0])
                cw_4.leave_out("shank_squads[1]", shank_squads[1])
                cw_5.leave_out("vandal_blade_squads[0]", vandal_blade_squads[0])
                cw_6.leave_out("captain_squads[0]", captain_squads[0])
                cw_7.leave_out("captain_squads[1]", captain_squads[1])
                cw_8.leave_out("captain_squads[2]", captain_squads[2])
                cw_9.leave_out("captain_major_squads[0]", captain_major_squads[0])
                cw_10.leave_out("captain_major_squads[1]", captain_major_squads[1])
                cw_11.leave_out("vandal_stealth_squads[0]", vandal_stealth_squads[0])
                cw_12.leave_out("vandal_major_squads[0]", vandal_major_squads[0])
                cw_13.leave_out("servitor_major_squads[0]", servitor_major_squads[0])
                cw_14.leave_out("servitor_major_squads[1]", servitor_major_squads[1])
                cw_15.leave_out("captain_blade_squads[0]", captain_blade_squads[0])
                cw_16.leave_out("captain_stealth_squads[0]", captain_stealth_squads[0])
                cw_17.leave_out("captain_stealth_squads[1]", captain_stealth_squads[1])
                cw_18.leave_out("captain_major_squads[2]", captain_major_squads[2])

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == captain_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_major_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_major_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vandal_major_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == servitor_major_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == servitor_major_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_blade_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_stealth_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_stealth_squads[1]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == captain_major_squads[2]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vip_fallen_major:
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
    if sq == dreg_squads[0]:
        return cw_0.still_for()
    if sq == dreg_squads[1]:
        return cw_1.still_for()
    if sq == dreg_squads[2]:
        return cw_2.still_for()
    if sq == shank_squads[0]:
        return cw_3.still_for()
    if sq == shank_squads[1]:
        return cw_4.still_for()
    if sq == vandal_blade_squads[0]:
        return cw_5.still_for()
    if sq == captain_squads[0]:
        return cw_6.still_for()
    if sq == captain_squads[1]:
        return cw_7.still_for()
    if sq == captain_squads[2]:
        return cw_8.still_for()
    if sq == captain_major_squads[0]:
        return cw_9.still_for()
    if sq == captain_major_squads[1]:
        return cw_10.still_for()
    if sq == vandal_stealth_squads[0]:
        return cw_11.still_for()
    if sq == vandal_major_squads[0]:
        return cw_12.still_for()
    if sq == servitor_major_squads[0]:
        return cw_13.still_for()
    if sq == servitor_major_squads[1]:
        return cw_14.still_for()
    if sq == captain_blade_squads[0]:
        return cw_15.still_for()
    if sq == captain_stealth_squads[0]:
        return cw_16.still_for()
    if sq == captain_stealth_squads[1]:
        return cw_17.still_for()
    if sq == captain_major_squads[2]:
        return cw_18.still_for()
    if sq == vip_fallen_major:
        return cw_19.still_for()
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

def shut_doors():
    fallen_door.create()

def r3_door():
    fallen_door.set_device_position(1)

def r3_exit():
    teleport_2.create()
    teleport_3.create()
    teleport_4.create()
    teleport_5.create()

def r3_wave1():
    place_group([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], vandal_blade_squads[0], captain_squads[0], captain_squads[1], captain_squads[2], captain_major_squads[0], captain_major_squads[1]])

def r3_wave1_down():
    return squads_dead([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], vandal_blade_squads[0], captain_squads[0], captain_squads[1], captain_squads[2], captain_major_squads[0], captain_major_squads[1]], [])

def r3_wave2():
    seq_roar.start()
    place_group([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], vandal_stealth_squads[0], vandal_major_squads[0], servitor_major_squads[0], servitor_major_squads[1], captain_blade_squads[0]])

def r3_wave2_down():
    return squads_dead([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], vandal_stealth_squads[0], vandal_major_squads[0], servitor_major_squads[0], servitor_major_squads[1], captain_blade_squads[0]], [])

def r3_wave3():
    place_group([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], captain_stealth_squads[0], captain_stealth_squads[1], captain_major_squads[2]])

def r3_wave3_down():
    return squads_dead([dreg_squads[0], dreg_squads[1], dreg_squads[2], shank_squads[0], shank_squads[1], captain_stealth_squads[0], captain_stealth_squads[1], captain_major_squads[2]], [])

def r3_twist_begin():
    r3_twist.wake()

def r3_twist_done():
    return r3_twist_flag

script r3_twist():
    twist_vip_fallen.begin()
    sleep(5.8)  # open value: ours (the capture shows about 6 s)
    place_group([vip_fallen_major])
    sleep_until(squads_dead([vip_fallen_major], []))
    twist_vip_fallen.finish()
    r3_twist_flag = true
