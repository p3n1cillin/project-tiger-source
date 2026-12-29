# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_peekaboo\quest_peekaboo\bundle_feb5625c.es
#
# Blighted Coven (261). Phase and wave order are ours, inferred from 56578 names and slice
# membership. Each of the four exterior blights counts as purged once it is destroyed or its own
# defenders are dead (ours). Inside, clear the numbered groups and reach quarantine before the
# wizards, whose deaths end the mission.

@activity_bundle(0xfeb5625c)
bool a_purged = false
bool b_purged = false
bool c_purged = false
bool d_purged = false
bool attack_done = false
squad polyp_a_anchor_squad
squad polyp_a_reinforcement_squad
squad polyp_a_turret_squad
squad polyp_b_anchor_squad
squad polyp_b_reinforcement_squad
squad polyp_b_turret_squad
squad polyp_c_anchor_squad
squad polyp_c_reinforcement_squad
squad polyp_c_turret_squad
squad polyp_d_anchor_squad
squad polyp_d_reinforcement_squad
squad polyp_d_turret_squad
squad polyp_d_shadow_squad
static_array<squad, 4> sniper_squads
objective ai_objective
quest_peekaboo_polyp polyp_a
quest_peekaboo_polyp polyp_b
quest_peekaboo_polyp polyp_c
quest_peekaboo_polyp polyp_d
quest_peekaboo_squadwait cw_0
quest_peekaboo_squadwait cw_1
quest_peekaboo_squadwait cw_2
quest_peekaboo_squadwait cw_3
quest_peekaboo_squadwait cw_4
quest_peekaboo_squadwait cw_5
quest_peekaboo_squadwait cw_6
quest_peekaboo_squadwait cw_7
quest_peekaboo_squadwait cw_8
quest_peekaboo_squadwait cw_9
quest_peekaboo_squadwait cw_10
quest_peekaboo_squadwait cw_11
quest_peekaboo_squadwait cw_12

def arm_squad(sq):
    sq.set_objective(ai_objective)

# The wait on a squad (ours, see quest_peekaboo_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == polyp_a_anchor_squad:
        cw_0.mark()
    if sq == polyp_a_reinforcement_squad:
        cw_1.mark()
    if sq == polyp_a_turret_squad:
        cw_2.mark()
    if sq == polyp_b_anchor_squad:
        cw_3.mark()
    if sq == polyp_b_reinforcement_squad:
        cw_4.mark()
    if sq == polyp_b_turret_squad:
        cw_5.mark()
    if sq == polyp_c_anchor_squad:
        cw_6.mark()
    if sq == polyp_c_reinforcement_squad:
        cw_7.mark()
    if sq == polyp_c_turret_squad:
        cw_8.mark()
    if sq == polyp_d_anchor_squad:
        cw_9.mark()
    if sq == polyp_d_reinforcement_squad:
        cw_10.mark()
    if sq == polyp_d_turret_squad:
        cw_11.mark()
    if sq == polyp_d_shadow_squad:
        cw_12.mark()
    pass

def squad_gone(sq):
    if sq == polyp_a_anchor_squad:
        return cw_0.gone(polyp_a_anchor_squad, "polyp_a_anchor_squad", false, "")
    if sq == polyp_a_reinforcement_squad:
        return cw_1.gone(polyp_a_reinforcement_squad, "polyp_a_reinforcement_squad", false, "")
    if sq == polyp_a_turret_squad:
        return cw_2.gone(polyp_a_turret_squad, "polyp_a_turret_squad", false, "")
    if sq == polyp_b_anchor_squad:
        return cw_3.gone(polyp_b_anchor_squad, "polyp_b_anchor_squad", false, "")
    if sq == polyp_b_reinforcement_squad:
        return cw_4.gone(polyp_b_reinforcement_squad, "polyp_b_reinforcement_squad", false, "")
    if sq == polyp_b_turret_squad:
        return cw_5.gone(polyp_b_turret_squad, "polyp_b_turret_squad", false, "")
    if sq == polyp_c_anchor_squad:
        return cw_6.gone(polyp_c_anchor_squad, "polyp_c_anchor_squad", false, "")
    if sq == polyp_c_reinforcement_squad:
        return cw_7.gone(polyp_c_reinforcement_squad, "polyp_c_reinforcement_squad", false, "")
    if sq == polyp_c_turret_squad:
        return cw_8.gone(polyp_c_turret_squad, "polyp_c_turret_squad", false, "")
    if sq == polyp_d_anchor_squad:
        return cw_9.gone(polyp_d_anchor_squad, "polyp_d_anchor_squad", false, "")
    if sq == polyp_d_reinforcement_squad:
        return cw_10.gone(polyp_d_reinforcement_squad, "polyp_d_reinforcement_squad", false, "")
    if sq == polyp_d_turret_squad:
        return cw_11.gone(polyp_d_turret_squad, "polyp_d_turret_squad", false, "")
    if sq == polyp_d_shadow_squad:
        return cw_12.gone(polyp_d_shadow_squad, "polyp_d_shadow_squad", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(polyp_a_anchor_squad, "polyp_a_anchor_squad", false, "") or held
        held = cw_1.observe(polyp_a_reinforcement_squad, "polyp_a_reinforcement_squad", false, "") or held
        held = cw_2.observe(polyp_a_turret_squad, "polyp_a_turret_squad", false, "") or held
        held = cw_3.observe(polyp_b_anchor_squad, "polyp_b_anchor_squad", false, "") or held
        held = cw_4.observe(polyp_b_reinforcement_squad, "polyp_b_reinforcement_squad", false, "") or held
        held = cw_5.observe(polyp_b_turret_squad, "polyp_b_turret_squad", false, "") or held
        held = cw_6.observe(polyp_c_anchor_squad, "polyp_c_anchor_squad", false, "") or held
        held = cw_7.observe(polyp_c_reinforcement_squad, "polyp_c_reinforcement_squad", false, "") or held
        held = cw_8.observe(polyp_c_turret_squad, "polyp_c_turret_squad", false, "") or held
        held = cw_9.observe(polyp_d_anchor_squad, "polyp_d_anchor_squad", false, "") or held
        held = cw_10.observe(polyp_d_reinforcement_squad, "polyp_d_reinforcement_squad", false, "") or held
        held = cw_11.observe(polyp_d_turret_squad, "polyp_d_turret_squad", false, "") or held
        held = cw_12.observe(polyp_d_shadow_squad, "polyp_d_shadow_squad", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("quest_peekaboo: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending():
            if idle_after([polyp_a_anchor_squad, polyp_a_reinforcement_squad, polyp_a_turret_squad, polyp_b_anchor_squad, polyp_b_reinforcement_squad, polyp_b_turret_squad, polyp_c_anchor_squad, polyp_c_reinforcement_squad, polyp_c_turret_squad, polyp_d_anchor_squad, polyp_d_reinforcement_squad, polyp_d_turret_squad, polyp_d_shadow_squad], []) > 0:
                cw_0.give_up("polyp_a_anchor_squad", polyp_a_anchor_squad, true)
                cw_1.give_up("polyp_a_reinforcement_squad", polyp_a_reinforcement_squad, true)
                cw_2.give_up("polyp_a_turret_squad", polyp_a_turret_squad, true)
                cw_3.give_up("polyp_b_anchor_squad", polyp_b_anchor_squad, true)
                cw_4.give_up("polyp_b_reinforcement_squad", polyp_b_reinforcement_squad, true)
                cw_5.give_up("polyp_b_turret_squad", polyp_b_turret_squad, true)
                cw_6.give_up("polyp_c_anchor_squad", polyp_c_anchor_squad, true)
                cw_7.give_up("polyp_c_reinforcement_squad", polyp_c_reinforcement_squad, true)
                cw_8.give_up("polyp_c_turret_squad", polyp_c_turret_squad, true)
                cw_9.give_up("polyp_d_anchor_squad", polyp_d_anchor_squad, true)
                cw_10.give_up("polyp_d_reinforcement_squad", polyp_d_reinforcement_squad, true)
                cw_11.give_up("polyp_d_turret_squad", polyp_d_turret_squad, true)
                cw_12.give_up("polyp_d_shadow_squad", polyp_d_shadow_squad, true)
            elif (cw_0.met(polyp_a_anchor_squad) or cw_1.met(polyp_a_reinforcement_squad) or cw_2.met(polyp_a_turret_squad) or cw_3.met(polyp_b_anchor_squad) or cw_4.met(polyp_b_reinforcement_squad) or cw_5.met(polyp_b_turret_squad) or cw_6.met(polyp_c_anchor_squad) or cw_7.met(polyp_c_reinforcement_squad) or cw_8.met(polyp_c_turret_squad) or cw_9.met(polyp_d_anchor_squad) or cw_10.met(polyp_d_reinforcement_squad) or cw_11.met(polyp_d_turret_squad) or cw_12.met(polyp_d_shadow_squad)) and fight_quiet([polyp_a_anchor_squad, polyp_a_reinforcement_squad, polyp_a_turret_squad, polyp_b_anchor_squad, polyp_b_reinforcement_squad, polyp_b_turret_squad, polyp_c_anchor_squad, polyp_c_reinforcement_squad, polyp_c_turret_squad, polyp_d_anchor_squad, polyp_d_reinforcement_squad, polyp_d_turret_squad, polyp_d_shadow_squad]):
                cw_0.leave_out("polyp_a_anchor_squad", polyp_a_anchor_squad)
                cw_1.leave_out("polyp_a_reinforcement_squad", polyp_a_reinforcement_squad)
                cw_2.leave_out("polyp_a_turret_squad", polyp_a_turret_squad)
                cw_3.leave_out("polyp_b_anchor_squad", polyp_b_anchor_squad)
                cw_4.leave_out("polyp_b_reinforcement_squad", polyp_b_reinforcement_squad)
                cw_5.leave_out("polyp_b_turret_squad", polyp_b_turret_squad)
                cw_6.leave_out("polyp_c_anchor_squad", polyp_c_anchor_squad)
                cw_7.leave_out("polyp_c_reinforcement_squad", polyp_c_reinforcement_squad)
                cw_8.leave_out("polyp_c_turret_squad", polyp_c_turret_squad)
                cw_9.leave_out("polyp_d_anchor_squad", polyp_d_anchor_squad)
                cw_10.leave_out("polyp_d_reinforcement_squad", polyp_d_reinforcement_squad)
                cw_11.leave_out("polyp_d_turret_squad", polyp_d_turret_squad)
                cw_12.leave_out("polyp_d_shadow_squad", polyp_d_shadow_squad)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == polyp_a_anchor_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_a_reinforcement_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_a_turret_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_b_anchor_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_b_reinforcement_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_b_turret_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_c_anchor_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_c_reinforcement_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_c_turret_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_d_anchor_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_d_reinforcement_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_d_turret_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == polyp_d_shadow_squad:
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
    if sq == polyp_a_anchor_squad:
        return cw_0.still_for()
    if sq == polyp_a_reinforcement_squad:
        return cw_1.still_for()
    if sq == polyp_a_turret_squad:
        return cw_2.still_for()
    if sq == polyp_b_anchor_squad:
        return cw_3.still_for()
    if sq == polyp_b_reinforcement_squad:
        return cw_4.still_for()
    if sq == polyp_b_turret_squad:
        return cw_5.still_for()
    if sq == polyp_c_anchor_squad:
        return cw_6.still_for()
    if sq == polyp_c_reinforcement_squad:
        return cw_7.still_for()
    if sq == polyp_c_turret_squad:
        return cw_8.still_for()
    if sq == polyp_d_anchor_squad:
        return cw_9.still_for()
    if sq == polyp_d_reinforcement_squad:
        return cw_10.still_for()
    if sq == polyp_d_turret_squad:
        return cw_11.still_for()
    if sq == polyp_d_shadow_squad:
        return cw_12.still_for()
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

def begin_attack():
    sc_attack.wake()

script sc_attack():
    polyp_a.raise()
    polyp_b.raise()
    polyp_c.raise()
    polyp_d.raise()
    place_squads([polyp_a_anchor_squad, polyp_a_reinforcement_squad, polyp_a_turret_squad, polyp_b_anchor_squad, polyp_b_reinforcement_squad, polyp_b_turret_squad, polyp_c_anchor_squad, polyp_c_reinforcement_squad, polyp_c_turret_squad, polyp_d_anchor_squad, polyp_d_reinforcement_squad, polyp_d_turret_squad, polyp_d_shadow_squad], [sniper_squads])
    sc_blight_a.wake()
    sc_blight_b.wake()
    sc_blight_c.wake()
    sc_blight_d.wake()
    sleep_until(purged() == 4)
    attack_done = true

def attack_cleared():
    return attack_done

def purged():
    n = 0
    if a_purged:
        n = n + 1
    if b_purged:
        n = n + 1
    if c_purged:
        n = n + 1
    if d_purged:
        n = n + 1
    return n

script sc_blight_a():
    sleep_until(polyp_a.is_destroyed() or squads_dead([polyp_a_anchor_squad, polyp_a_reinforcement_squad, polyp_a_turret_squad], []))
    polyp_a.remove()
    a_purged = true

script sc_blight_b():
    sleep_until(polyp_b.is_destroyed() or squads_dead([polyp_b_anchor_squad, polyp_b_reinforcement_squad, polyp_b_turret_squad], []))
    polyp_b.remove()
    b_purged = true

script sc_blight_c():
    sleep_until(polyp_c.is_destroyed() or squads_dead([polyp_c_anchor_squad, polyp_c_reinforcement_squad, polyp_c_turret_squad], []))
    polyp_c.remove()
    c_purged = true

script sc_blight_d():
    sleep_until(polyp_d.is_destroyed() or squads_dead([polyp_d_anchor_squad, polyp_d_reinforcement_squad, polyp_d_turret_squad, polyp_d_shadow_squad], []))
    polyp_d.remove()
    d_purged = true
