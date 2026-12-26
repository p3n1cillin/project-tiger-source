# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_promise\raid_promise\raid_promise_nest_boss.es
#
# The Splicer's Den: the encounter of nest_boss_phase, in bundle 2639388952
# (fnv1("raid_promise_nest_boss")). The community's second Vosik fight
# (Destinypedia, unverified): a trigger on the middle platform starts it, adds
# come in lanes, monitors light and the party must be in a safe house when they
# run out, and Vosik is brought down. Authored from the row names and the
# community description; ours, not data: the fight starts when a player is in
# the fight volume (pm_start_fight); three rounds of adds (anchors, then the
# centre, right, left and rush squads), each lighting five of the fifteen
# monitors (a third each) and opening the four safe houses; the monitors become
# shootable once the round's adds are down; the "_p2" squads come at half the
# boss's health (community: below half, unverified; the squad names suggest the
# second phase, inferred). Not written: the hard-mode monitors and blockers, the
# grenade dispensers and doors, the shields and the other ho_*/of_* hooks, the
# alpha strike and the countdown length (README, open items).

@activity_bundle("raid_promise_nest_boss")
objective obj_machine
objective obj_add_waves
squad sq_machine
squad_member sq_machine__boss
static_array<squad, 4> sq_center_adds
static_array<squad, 2> sq_right_adds
static_array<squad, 2> sq_left_adds
static_array<squad, 4> sq_rush_adds
static_array<squad, 3> sq_add_anchors
static_array<squad, 3> sq_add_anchors_p2
static_array<squad, 2> sq_right_adds_p2
static_array<squad, 2> sq_left_adds_p2
static_array<squad, 4> sq_center_adds_p2
static_array<raid_promise_nest_monitor, 15> promise_nest_boss_monitor
static_array<raid_promise_safe_house, 4> promise_safe_house
trigger_volume tv_start_fight
player_monitor pm_start_fight bind(tv_start_fight)
bool boss_dead = false
raid_promise_squadwait cw_0
raid_promise_squadwait cw_1
raid_promise_squadwait cw_2
raid_promise_squadwait cw_3
raid_promise_squadwait cw_4
raid_promise_squadwait cw_5
raid_promise_squadwait cw_6
raid_promise_squadwait cw_7
raid_promise_squadwait cw_8
raid_promise_squadwait cw_9
raid_promise_squadwait cw_10
raid_promise_squadwait cw_11
raid_promise_squadwait cw_12
raid_promise_squadwait cw_13
raid_promise_squadwait cw_14
raid_promise_squadwait cw_15
raid_promise_squadwait cw_16
raid_promise_squadwait cw_17
raid_promise_squadwait cw_18
raid_promise_squadwait cw_19
raid_promise_squadwait cw_20
raid_promise_squadwait cw_21
raid_promise_squadwait cw_22
raid_promise_squadwait cw_23
raid_promise_squadwait cw_24
raid_promise_squadwait cw_25

# The wait on a squad (ours, see raid_promise_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_add_anchors[0]:
        cw_0.mark()
    if sq == sq_center_adds[0]:
        cw_1.mark()
    if sq == sq_right_adds[0]:
        cw_2.mark()
    if sq == sq_left_adds[0]:
        cw_3.mark()
    if sq == sq_rush_adds[0]:
        cw_4.mark()
    if sq == sq_add_anchors[1]:
        cw_5.mark()
    if sq == sq_center_adds[1]:
        cw_6.mark()
    if sq == sq_right_adds[1]:
        cw_7.mark()
    if sq == sq_left_adds[1]:
        cw_8.mark()
    if sq == sq_rush_adds[1]:
        cw_9.mark()
    if sq == sq_add_anchors[2]:
        cw_10.mark()
    if sq == sq_center_adds[2]:
        cw_11.mark()
    if sq == sq_rush_adds[2]:
        cw_12.mark()
    if sq == sq_center_adds[3]:
        cw_13.mark()
    if sq == sq_rush_adds[3]:
        cw_14.mark()
    if sq == sq_add_anchors_p2[0]:
        cw_15.mark()
    if sq == sq_add_anchors_p2[1]:
        cw_16.mark()
    if sq == sq_add_anchors_p2[2]:
        cw_17.mark()
    if sq == sq_center_adds_p2[0]:
        cw_18.mark()
    if sq == sq_center_adds_p2[1]:
        cw_19.mark()
    if sq == sq_center_adds_p2[2]:
        cw_20.mark()
    if sq == sq_center_adds_p2[3]:
        cw_21.mark()
    if sq == sq_right_adds_p2[0]:
        cw_22.mark()
    if sq == sq_right_adds_p2[1]:
        cw_23.mark()
    if sq == sq_left_adds_p2[0]:
        cw_24.mark()
    if sq == sq_left_adds_p2[1]:
        cw_25.mark()
    pass

def squad_gone(sq):
    if sq == sq_add_anchors[0]:
        return cw_0.gone(sq_add_anchors[0], "sq_add_anchors[0]", false, "")
    if sq == sq_center_adds[0]:
        return cw_1.gone(sq_center_adds[0], "sq_center_adds[0]", false, "")
    if sq == sq_right_adds[0]:
        return cw_2.gone(sq_right_adds[0], "sq_right_adds[0]", false, "")
    if sq == sq_left_adds[0]:
        return cw_3.gone(sq_left_adds[0], "sq_left_adds[0]", false, "")
    if sq == sq_rush_adds[0]:
        return cw_4.gone(sq_rush_adds[0], "sq_rush_adds[0]", false, "")
    if sq == sq_add_anchors[1]:
        return cw_5.gone(sq_add_anchors[1], "sq_add_anchors[1]", false, "")
    if sq == sq_center_adds[1]:
        return cw_6.gone(sq_center_adds[1], "sq_center_adds[1]", false, "")
    if sq == sq_right_adds[1]:
        return cw_7.gone(sq_right_adds[1], "sq_right_adds[1]", false, "")
    if sq == sq_left_adds[1]:
        return cw_8.gone(sq_left_adds[1], "sq_left_adds[1]", false, "")
    if sq == sq_rush_adds[1]:
        return cw_9.gone(sq_rush_adds[1], "sq_rush_adds[1]", false, "")
    if sq == sq_add_anchors[2]:
        return cw_10.gone(sq_add_anchors[2], "sq_add_anchors[2]", false, "")
    if sq == sq_center_adds[2]:
        return cw_11.gone(sq_center_adds[2], "sq_center_adds[2]", false, "")
    if sq == sq_rush_adds[2]:
        return cw_12.gone(sq_rush_adds[2], "sq_rush_adds[2]", false, "")
    if sq == sq_center_adds[3]:
        return cw_13.gone(sq_center_adds[3], "sq_center_adds[3]", false, "")
    if sq == sq_rush_adds[3]:
        return cw_14.gone(sq_rush_adds[3], "sq_rush_adds[3]", false, "")
    if sq == sq_add_anchors_p2[0]:
        return cw_15.gone(sq_add_anchors_p2[0], "sq_add_anchors_p2[0]", false, "")
    if sq == sq_add_anchors_p2[1]:
        return cw_16.gone(sq_add_anchors_p2[1], "sq_add_anchors_p2[1]", false, "")
    if sq == sq_add_anchors_p2[2]:
        return cw_17.gone(sq_add_anchors_p2[2], "sq_add_anchors_p2[2]", false, "")
    if sq == sq_center_adds_p2[0]:
        return cw_18.gone(sq_center_adds_p2[0], "sq_center_adds_p2[0]", false, "")
    if sq == sq_center_adds_p2[1]:
        return cw_19.gone(sq_center_adds_p2[1], "sq_center_adds_p2[1]", false, "")
    if sq == sq_center_adds_p2[2]:
        return cw_20.gone(sq_center_adds_p2[2], "sq_center_adds_p2[2]", false, "")
    if sq == sq_center_adds_p2[3]:
        return cw_21.gone(sq_center_adds_p2[3], "sq_center_adds_p2[3]", false, "")
    if sq == sq_right_adds_p2[0]:
        return cw_22.gone(sq_right_adds_p2[0], "sq_right_adds_p2[0]", false, "")
    if sq == sq_right_adds_p2[1]:
        return cw_23.gone(sq_right_adds_p2[1], "sq_right_adds_p2[1]", false, "")
    if sq == sq_left_adds_p2[0]:
        return cw_24.gone(sq_left_adds_p2[0], "sq_left_adds_p2[0]", false, "")
    if sq == sq_left_adds_p2[1]:
        return cw_25.gone(sq_left_adds_p2[1], "sq_left_adds_p2[1]", false, "")
    return sq.alive_count() == 0

# Ours: a fight that had a clock before, or the last fight of the world (never its boss), also goes on once nothing in it has changed for
# 180 s (no loss, no new body, no new squad; 600 s with one body left) while the party was in the area with nobody down
def squad_still(sq):
    if sq == sq_add_anchors[0]:
        return cw_0.still_for()
    if sq == sq_center_adds[0]:
        return cw_1.still_for()
    if sq == sq_right_adds[0]:
        return cw_2.still_for()
    if sq == sq_left_adds[0]:
        return cw_3.still_for()
    if sq == sq_rush_adds[0]:
        return cw_4.still_for()
    if sq == sq_add_anchors[1]:
        return cw_5.still_for()
    if sq == sq_center_adds[1]:
        return cw_6.still_for()
    if sq == sq_right_adds[1]:
        return cw_7.still_for()
    if sq == sq_left_adds[1]:
        return cw_8.still_for()
    if sq == sq_rush_adds[1]:
        return cw_9.still_for()
    if sq == sq_add_anchors[2]:
        return cw_10.still_for()
    if sq == sq_center_adds[2]:
        return cw_11.still_for()
    if sq == sq_rush_adds[2]:
        return cw_12.still_for()
    if sq == sq_center_adds[3]:
        return cw_13.still_for()
    if sq == sq_rush_adds[3]:
        return cw_14.still_for()
    if sq == sq_add_anchors_p2[0]:
        return cw_15.still_for()
    if sq == sq_add_anchors_p2[1]:
        return cw_16.still_for()
    if sq == sq_add_anchors_p2[2]:
        return cw_17.still_for()
    if sq == sq_center_adds_p2[0]:
        return cw_18.still_for()
    if sq == sq_center_adds_p2[1]:
        return cw_19.still_for()
    if sq == sq_center_adds_p2[2]:
        return cw_20.still_for()
    if sq == sq_center_adds_p2[3]:
        return cw_21.still_for()
    if sq == sq_right_adds_p2[0]:
        return cw_22.still_for()
    if sq == sq_right_adds_p2[1]:
        return cw_23.still_for()
    if sq == sq_left_adds_p2[0]:
        return cw_24.still_for()
    if sq == sq_left_adds_p2[1]:
        return cw_25.still_for()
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
    if least >= 600:
        return 600
    return 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_add_anchors[0], "sq_add_anchors[0]", false, "") or held
        held = cw_1.observe(sq_center_adds[0], "sq_center_adds[0]", false, "") or held
        held = cw_2.observe(sq_right_adds[0], "sq_right_adds[0]", false, "") or held
        held = cw_3.observe(sq_left_adds[0], "sq_left_adds[0]", false, "") or held
        held = cw_4.observe(sq_rush_adds[0], "sq_rush_adds[0]", false, "") or held
        held = cw_5.observe(sq_add_anchors[1], "sq_add_anchors[1]", false, "") or held
        held = cw_6.observe(sq_center_adds[1], "sq_center_adds[1]", false, "") or held
        held = cw_7.observe(sq_right_adds[1], "sq_right_adds[1]", false, "") or held
        held = cw_8.observe(sq_left_adds[1], "sq_left_adds[1]", false, "") or held
        held = cw_9.observe(sq_rush_adds[1], "sq_rush_adds[1]", false, "") or held
        held = cw_10.observe(sq_add_anchors[2], "sq_add_anchors[2]", false, "") or held
        held = cw_11.observe(sq_center_adds[2], "sq_center_adds[2]", false, "") or held
        held = cw_12.observe(sq_rush_adds[2], "sq_rush_adds[2]", false, "") or held
        held = cw_13.observe(sq_center_adds[3], "sq_center_adds[3]", false, "") or held
        held = cw_14.observe(sq_rush_adds[3], "sq_rush_adds[3]", false, "") or held
        held = cw_15.observe(sq_add_anchors_p2[0], "sq_add_anchors_p2[0]", false, "") or held
        held = cw_16.observe(sq_add_anchors_p2[1], "sq_add_anchors_p2[1]", false, "") or held
        held = cw_17.observe(sq_add_anchors_p2[2], "sq_add_anchors_p2[2]", false, "") or held
        held = cw_18.observe(sq_center_adds_p2[0], "sq_center_adds_p2[0]", false, "") or held
        held = cw_19.observe(sq_center_adds_p2[1], "sq_center_adds_p2[1]", false, "") or held
        held = cw_20.observe(sq_center_adds_p2[2], "sq_center_adds_p2[2]", false, "") or held
        held = cw_21.observe(sq_center_adds_p2[3], "sq_center_adds_p2[3]", false, "") or held
        held = cw_22.observe(sq_right_adds_p2[0], "sq_right_adds_p2[0]", false, "") or held
        held = cw_23.observe(sq_right_adds_p2[1], "sq_right_adds_p2[1]", false, "") or held
        held = cw_24.observe(sq_left_adds_p2[0], "sq_left_adds_p2[0]", false, "") or held
        held = cw_25.observe(sq_left_adds_p2[1], "sq_left_adds_p2[1]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("raid_promise: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending() or cw_16.pending() or cw_17.pending() or cw_18.pending() or cw_19.pending() or cw_20.pending() or cw_21.pending() or cw_22.pending() or cw_23.pending() or cw_24.pending() or cw_25.pending():
            if idle_after([sq_add_anchors[0], sq_center_adds[0], sq_right_adds[0], sq_left_adds[0], sq_rush_adds[0], sq_add_anchors[1], sq_center_adds[1], sq_right_adds[1], sq_left_adds[1], sq_rush_adds[1], sq_add_anchors[2], sq_center_adds[2], sq_rush_adds[2], sq_center_adds[3], sq_rush_adds[3], sq_add_anchors_p2[0], sq_add_anchors_p2[1], sq_add_anchors_p2[2], sq_center_adds_p2[0], sq_center_adds_p2[1], sq_center_adds_p2[2], sq_center_adds_p2[3], sq_right_adds_p2[0], sq_right_adds_p2[1], sq_left_adds_p2[0], sq_left_adds_p2[1]], []) > 0:
                cw_0.give_up("sq_add_anchors[0]", sq_add_anchors[0], false)
                cw_1.give_up("sq_center_adds[0]", sq_center_adds[0], false)
                cw_2.give_up("sq_right_adds[0]", sq_right_adds[0], false)
                cw_3.give_up("sq_left_adds[0]", sq_left_adds[0], false)
                cw_4.give_up("sq_rush_adds[0]", sq_rush_adds[0], false)
                cw_5.give_up("sq_add_anchors[1]", sq_add_anchors[1], false)
                cw_6.give_up("sq_center_adds[1]", sq_center_adds[1], false)
                cw_7.give_up("sq_right_adds[1]", sq_right_adds[1], false)
                cw_8.give_up("sq_left_adds[1]", sq_left_adds[1], false)
                cw_9.give_up("sq_rush_adds[1]", sq_rush_adds[1], false)
                cw_10.give_up("sq_add_anchors[2]", sq_add_anchors[2], false)
                cw_11.give_up("sq_center_adds[2]", sq_center_adds[2], false)
                cw_12.give_up("sq_rush_adds[2]", sq_rush_adds[2], false)
                cw_13.give_up("sq_center_adds[3]", sq_center_adds[3], false)
                cw_14.give_up("sq_rush_adds[3]", sq_rush_adds[3], false)
                cw_15.give_up("sq_add_anchors_p2[0]", sq_add_anchors_p2[0], false)
                cw_16.give_up("sq_add_anchors_p2[1]", sq_add_anchors_p2[1], false)
                cw_17.give_up("sq_add_anchors_p2[2]", sq_add_anchors_p2[2], false)
                cw_18.give_up("sq_center_adds_p2[0]", sq_center_adds_p2[0], false)
                cw_19.give_up("sq_center_adds_p2[1]", sq_center_adds_p2[1], false)
                cw_20.give_up("sq_center_adds_p2[2]", sq_center_adds_p2[2], false)
                cw_21.give_up("sq_center_adds_p2[3]", sq_center_adds_p2[3], false)
                cw_22.give_up("sq_right_adds_p2[0]", sq_right_adds_p2[0], false)
                cw_23.give_up("sq_right_adds_p2[1]", sq_right_adds_p2[1], false)
                cw_24.give_up("sq_left_adds_p2[0]", sq_left_adds_p2[0], false)
                cw_25.give_up("sq_left_adds_p2[1]", sq_left_adds_p2[1], false)

def begin():
    sc_nest_boss.wake()

def place_group(squads, objective_row):
    for sq in squads:
        sq.set_objective(objective_row)
        carry_mark(sq)
        sq.place()

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

# The monitors a round lights: five a round, round 0 the first five.
def light_round(round):
    for i in range(round * 5, round * 5 + 5):
        promise_nest_boss_monitor[i].light()
    for house in promise_safe_house:
        house.open_up()

def settle_round(round):
    for i in range(round * 5, round * 5 + 5):
        promise_nest_boss_monitor[i].open_to_fire()
    for i in range(round * 5, round * 5 + 5):
        promise_nest_boss_monitor[i].clear()
    for house in promise_safe_house:
        house.seal()

def round_squads(round):
    if round == 0:
        return [sq_add_anchors[0], sq_center_adds[0], sq_right_adds[0], sq_left_adds[0], sq_rush_adds[0]]
    elif round == 1:
        return [sq_add_anchors[1], sq_center_adds[1], sq_right_adds[1], sq_left_adds[1], sq_rush_adds[1]]
    return [sq_add_anchors[2], sq_center_adds[2], sq_rush_adds[2], sq_center_adds[3], sq_rush_adds[3]]

def second_phase():
    return [sq_add_anchors_p2[0], sq_add_anchors_p2[1], sq_add_anchors_p2[2], sq_center_adds_p2[0], sq_center_adds_p2[1], sq_center_adds_p2[2], sq_center_adds_p2[3], sq_right_adds_p2[0], sq_right_adds_p2[1], sq_left_adds_p2[0], sq_left_adds_p2[1]]

script sc_nest_boss():
    for house in promise_safe_house:
        house.seal()
    sleep_until(pm_start_fight.test_any_inside())
    place_group([sq_machine], obj_machine)
    for round in range(0, 3):
        place_group(round_squads(round), obj_add_waves)
        light_round(round)
        sleep_until(group_dead(round_squads(round)))
        settle_round(round)
    sleep_until(sq_machine__boss.get_health_fraction() < 0.5)  # community, unverified
    place_group(second_phase(), obj_add_waves)
    sleep_until(group_dead(second_phase()))
    sleep_until_timeout(sq_machine__boss.is_alive(), 30)  # open value: a boss killed before it is seen standing must not hang the phase
    sleep_until(not sq_machine__boss.is_alive())
    boss_dead = true

def cleared():
    return boss_dead

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_machine.area_entered()
