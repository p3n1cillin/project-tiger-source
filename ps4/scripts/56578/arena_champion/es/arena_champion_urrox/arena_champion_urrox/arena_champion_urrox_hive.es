# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_champion_urrox\arena_champion_urrox\arena_champion_urrox_hive.es
#
# The hive encounter of Urrox's Grudge (level 32), in the bundle 0x328b8131 (slice set 8; no name
# found for it): the rounds that use it are round 4 (vip twist), round 5 (boss). The squads each
# wave places, the twist and the boss are the live captures' for this level (order and row
# identity; the offsets are ours, see the phase). Each squad's wait is the shared rule of
# carry.mjs (arena_champion_urrox_squadwait.esu): a squad counts as fallen once the client
# reported it alive and its count held at 0 for 3 s; one the client never reports is carried on
# after 60 s, except a boss and the last fight of the level, which are never carried on. Not
# written: the hop-ons (ho_teleport_hive, ho_hivearea), the performances (the machine cues of the
# bosses), the mines, the field doors and blocks, the warden's gift, the AI objectives and nav
# points of the vip twist, the squad groups and the firing areas. Ours: the exit teleports
# (teleport_2..5) are made when a round is cleared, as the capture shows them touched then; the
# door is opened a few seconds before the cue.

@activity_bundle(0x328b8131)
bool r4_twist_flag = false
bool r5_adds_due = false
object hive_door
object teleport_2
object teleport_3
object teleport_4
object teleport_5
static_array<squad, 5> thrall_squads
static_array<squad, 5> acolyte_squads
static_array<squad, 3> knight_squads
sequence seq_roar
static_array<squad, 3> exploder_thrall_squads
static_array<squad, 3> wizard_squads
squad vip_hive_major
squad sq_boss_urox
sequence seq_fade_in
objective main_objective
arena_champion_urrox_vip twist_vip_hive
arena_champion_urrox_cutscene hive_intro
arena_champion_urrox_squadwait cw_0
arena_champion_urrox_squadwait cw_1
arena_champion_urrox_squadwait cw_2
arena_champion_urrox_squadwait cw_3
arena_champion_urrox_squadwait cw_4
arena_champion_urrox_squadwait cw_5
arena_champion_urrox_squadwait cw_6
arena_champion_urrox_squadwait cw_7
arena_champion_urrox_squadwait cw_8
arena_champion_urrox_squadwait cw_9
arena_champion_urrox_squadwait cw_10
arena_champion_urrox_squadwait cw_11
arena_champion_urrox_squadwait cw_12
arena_champion_urrox_squadwait cw_13

def arm_squad(sq):
    if sq.was_reported_alive() and sq.alive_count() == 0:
        sq.remove()  # dead since an earlier round: place() alone brings nobody a second time
    sq.set_objective(main_objective)
    order_squad(sq)

# The task of a squad (ours, by its name): without one it stays in the room it is placed in.
def order_squad(sq):
    if sq == sq_boss_urox:
        sq.set_task("boss_task")
        return
    sq.set_task("follow_player_task")

# The wait on a squad (ours, see arena_champion_urrox_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == thrall_squads[0]:
        cw_0.mark()
    if sq == thrall_squads[1]:
        cw_1.mark()
    if sq == thrall_squads[2]:
        cw_2.mark()
    if sq == thrall_squads[3]:
        cw_3.mark()
    if sq == acolyte_squads[0]:
        cw_4.mark()
    if sq == acolyte_squads[1]:
        cw_5.mark()
    if sq == knight_squads[0]:
        cw_6.mark()
    if sq == thrall_squads[4]:
        cw_7.mark()
    if sq == exploder_thrall_squads[0]:
        cw_8.mark()
    if sq == wizard_squads[0]:
        cw_9.mark()
    if sq == vip_hive_major:
        cw_10.mark()
    if sq == sq_boss_urox:
        cw_11.mark()
    if sq == acolyte_squads[2]:
        cw_12.mark()
    if sq == knight_squads[1]:
        cw_13.mark()
    pass

def squad_gone(sq):
    if sq == thrall_squads[0]:
        return cw_0.gone(thrall_squads[0], "thrall_squads[0]", true, "in the last fight of this world, before its end")
    if sq == thrall_squads[1]:
        return cw_1.gone(thrall_squads[1], "thrall_squads[1]", true, "in the last fight of this world, before its end")
    if sq == thrall_squads[2]:
        return cw_2.gone(thrall_squads[2], "thrall_squads[2]", false, "")
    if sq == thrall_squads[3]:
        return cw_3.gone(thrall_squads[3], "thrall_squads[3]", false, "")
    if sq == acolyte_squads[0]:
        return cw_4.gone(acolyte_squads[0], "acolyte_squads[0]", true, "in the last fight of this world, before its end")
    if sq == acolyte_squads[1]:
        return cw_5.gone(acolyte_squads[1], "acolyte_squads[1]", true, "in the last fight of this world, before its end")
    if sq == knight_squads[0]:
        return cw_6.gone(knight_squads[0], "knight_squads[0]", true, "in the last fight of this world, before its end")
    if sq == thrall_squads[4]:
        return cw_7.gone(thrall_squads[4], "thrall_squads[4]", false, "")
    if sq == exploder_thrall_squads[0]:
        return cw_8.gone(exploder_thrall_squads[0], "exploder_thrall_squads[0]", false, "")
    if sq == wizard_squads[0]:
        return cw_9.gone(wizard_squads[0], "wizard_squads[0]", false, "")
    if sq == vip_hive_major:
        return cw_10.gone(vip_hive_major, "vip_hive_major", false, "")
    if sq == sq_boss_urox:
        return cw_11.gone(sq_boss_urox, "sq_boss_urox", true, "in the last fight of this world, before its end")
    if sq == acolyte_squads[2]:
        return cw_12.gone(acolyte_squads[2], "acolyte_squads[2]", true, "in the last fight of this world, before its end")
    if sq == knight_squads[1]:
        return cw_13.gone(knight_squads[1], "knight_squads[1]", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(thrall_squads[0], "thrall_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(thrall_squads[1], "thrall_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(thrall_squads[2], "thrall_squads[2]", false, "") or held
        held = cw_3.observe(thrall_squads[3], "thrall_squads[3]", false, "") or held
        held = cw_4.observe(acolyte_squads[0], "acolyte_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_5.observe(acolyte_squads[1], "acolyte_squads[1]", true, "in the last fight of this world, before its end") or held
        held = cw_6.observe(knight_squads[0], "knight_squads[0]", true, "in the last fight of this world, before its end") or held
        held = cw_7.observe(thrall_squads[4], "thrall_squads[4]", false, "") or held
        held = cw_8.observe(exploder_thrall_squads[0], "exploder_thrall_squads[0]", false, "") or held
        held = cw_9.observe(wizard_squads[0], "wizard_squads[0]", false, "") or held
        held = cw_10.observe(vip_hive_major, "vip_hive_major", false, "") or held
        held = cw_11.observe(sq_boss_urox, "sq_boss_urox", true, "in the last fight of this world, before its end") or held
        held = cw_12.observe(acolyte_squads[2], "acolyte_squads[2]", true, "in the last fight of this world, before its end") or held
        held = cw_13.observe(knight_squads[1], "knight_squads[1]", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("arena_champion_urrox: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_12.pending() or cw_13.pending():
            if idle_after([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], knight_squads[0], thrall_squads[4], exploder_thrall_squads[0], wizard_squads[0], vip_hive_major, sq_boss_urox, acolyte_squads[2], knight_squads[1]], []) > 0:
                cw_0.give_up("thrall_squads[0]", thrall_squads[0], false)
                cw_1.give_up("thrall_squads[1]", thrall_squads[1], false)
                cw_2.give_up("thrall_squads[2]", thrall_squads[2], false)
                cw_3.give_up("thrall_squads[3]", thrall_squads[3], false)
                cw_4.give_up("acolyte_squads[0]", acolyte_squads[0], false)
                cw_5.give_up("acolyte_squads[1]", acolyte_squads[1], false)
                cw_6.give_up("knight_squads[0]", knight_squads[0], true)
                cw_7.give_up("thrall_squads[4]", thrall_squads[4], false)
                cw_8.give_up("exploder_thrall_squads[0]", exploder_thrall_squads[0], false)
                cw_9.give_up("wizard_squads[0]", wizard_squads[0], true)
                cw_10.give_up("vip_hive_major", vip_hive_major, true)
                cw_12.give_up("acolyte_squads[2]", acolyte_squads[2], false)
                cw_13.give_up("knight_squads[1]", knight_squads[1], true)
            elif (cw_0.met(thrall_squads[0]) or cw_1.met(thrall_squads[1]) or cw_2.met(thrall_squads[2]) or cw_3.met(thrall_squads[3]) or cw_4.met(acolyte_squads[0]) or cw_5.met(acolyte_squads[1]) or cw_6.met(knight_squads[0]) or cw_7.met(thrall_squads[4]) or cw_8.met(exploder_thrall_squads[0]) or cw_9.met(wizard_squads[0]) or cw_10.met(vip_hive_major) or cw_12.met(acolyte_squads[2]) or cw_13.met(knight_squads[1])) and fight_quiet([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], knight_squads[0], thrall_squads[4], exploder_thrall_squads[0], wizard_squads[0], vip_hive_major, sq_boss_urox, acolyte_squads[2], knight_squads[1]]):
                cw_0.leave_out("thrall_squads[0]", thrall_squads[0])
                cw_1.leave_out("thrall_squads[1]", thrall_squads[1])
                cw_2.leave_out("thrall_squads[2]", thrall_squads[2])
                cw_3.leave_out("thrall_squads[3]", thrall_squads[3])
                cw_4.leave_out("acolyte_squads[0]", acolyte_squads[0])
                cw_5.leave_out("acolyte_squads[1]", acolyte_squads[1])
                cw_6.leave_out("knight_squads[0]", knight_squads[0])
                cw_7.leave_out("thrall_squads[4]", thrall_squads[4])
                cw_8.leave_out("exploder_thrall_squads[0]", exploder_thrall_squads[0])
                cw_9.leave_out("wizard_squads[0]", wizard_squads[0])
                cw_10.leave_out("vip_hive_major", vip_hive_major)
                cw_12.leave_out("acolyte_squads[2]", acolyte_squads[2])
                cw_13.leave_out("knight_squads[1]", knight_squads[1])

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == knight_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == wizard_squads[0]:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == vip_hive_major:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_boss_urox:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == knight_squads[1]:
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
    if sq == thrall_squads[0]:
        return cw_0.still_for()
    if sq == thrall_squads[1]:
        return cw_1.still_for()
    if sq == thrall_squads[2]:
        return cw_2.still_for()
    if sq == thrall_squads[3]:
        return cw_3.still_for()
    if sq == acolyte_squads[0]:
        return cw_4.still_for()
    if sq == acolyte_squads[1]:
        return cw_5.still_for()
    if sq == knight_squads[0]:
        return cw_6.still_for()
    if sq == thrall_squads[4]:
        return cw_7.still_for()
    if sq == exploder_thrall_squads[0]:
        return cw_8.still_for()
    if sq == wizard_squads[0]:
        return cw_9.still_for()
    if sq == vip_hive_major:
        return cw_10.still_for()
    if sq == sq_boss_urox:
        return cw_11.still_for()
    if sq == acolyte_squads[2]:
        return cw_12.still_for()
    if sq == knight_squads[1]:
        return cw_13.still_for()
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
    hive_door.create()

def r4_door():
    hive_door.set_device_position(1)

def r4_exit():
    teleport_2.create()
    teleport_3.create()
    teleport_4.create()
    teleport_5.create()

def r4_wave1():
    place_group([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], knight_squads[0]])

def r4_wave1_down():
    return squads_dead([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], knight_squads[0]], [])

def r4_wave2():
    seq_roar.start()
    place_group([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], thrall_squads[4]])

def r4_wave2_down():
    return squads_dead([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], thrall_squads[4]], [])

def r4_wave3():
    place_group([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], exploder_thrall_squads[0], wizard_squads[0]])

def r4_wave3_down():
    return squads_dead([thrall_squads[0], thrall_squads[1], thrall_squads[2], thrall_squads[3], acolyte_squads[0], acolyte_squads[1], exploder_thrall_squads[0], wizard_squads[0]], [])

def r4_twist_begin():
    r4_twist.wake()

def r4_twist_done():
    return r4_twist_flag

script r4_twist():
    twist_vip_hive.begin()
    sleep(5.8)  # open value: ours (the capture shows about 6 s)
    place_group([vip_hive_major])
    sleep_until(squads_dead([vip_hive_major], []))
    twist_vip_hive.finish()
    r4_twist_flag = true

def r5_door():
    hive_door.set_device_position(1)

def r5_exit():
    teleport_2.create()
    teleport_3.create()
    teleport_4.create()
    teleport_5.create()

def r5_cinematic():
    r5_adds_due = false
    hive_intro.play()
    r5_adds_timer.restart()

script r5_adds_timer():
    sleep(11)
    r5_adds_due = true

def r5_film_over():
    return hive_intro.done()

def r5_adds_time():
    return r5_adds_due

def r5_boss():
    place_group([sq_boss_urox])

def r5_boss_freeze():
    sq_boss_urox.activate_temperament("temper_freeze")

def r5_boss_free():
    sq_boss_urox.deactivate_temperament("temper_freeze")
    sq_boss_urox.activate_temperament("0x9d133494")

def r5_boss_down():
    return squads_dead([sq_boss_urox], [])

def r5_fade():
    seq_fade_in.start()

def r5_adds():
    place_group([acolyte_squads[0], acolyte_squads[1], acolyte_squads[2], knight_squads[0], knight_squads[1], thrall_squads[0], thrall_squads[1]])

def r5_adds_down():
    return squads_dead([acolyte_squads[0], acolyte_squads[1], acolyte_squads[2], knight_squads[0], knight_squads[1], thrall_squads[0], thrall_squads[1]], [])
