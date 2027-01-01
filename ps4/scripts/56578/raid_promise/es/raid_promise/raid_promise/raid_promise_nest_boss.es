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
# community description.
# Timing, shield effects, switch targets and bank rotation are provisional.
# Heroic editions use the three large monitors and the four blockers.

@activity_bundle("raid_promise_nest_boss")
device d_door_nest_boss
static_array<device, 3> d_nest_grenade_center
static_array<device, 3> d_nest_grenade_left
static_array<device, 3> d_nest_grenade_right
objective obj_machine
objective obj_add_waves
objective obj_melee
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
static_array<raid_promise_nest_monitor, 3> promise_nest_boss_monitor_hard
static_array<object, 4> o_hardmode_blocker
static_array<raid_promise_safe_house, 4> promise_safe_house
trigger_volume tv_start_fight
player_monitor pm_start_fight bind(tv_start_fight)
bool boss_dead = false
object_filter of_boss
object_filter of_area_wipe
hop_on ho_inner_shield
hop_on ho_inner_shield_hardmode
hop_on ho_outer_shield
hop_on ho_warning
hop_on ho_wipe
object room_wipe_light_object
incident_listener il_thrown
incident_listener il_shield_down
int breaks_before = 0
static_array<bool, 4> shelter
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
bool seq_at_e74d32b8 = false  # recorded sequences
bool seq_at_e6e82835 = false  # recorded sequences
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

incident_listener feed

def begin():
    sc_nest_boss.wake()

def place_group(squads, objective_row):
    for sq in squads:
        # Reopen a cleared wave only after a sustained zero. Leave surviving lanes alone.
        cleared_wave = objective_row != obj_machine and sq.held_down(3)
        if cleared_wave:
            sq.remove()
        if objective_row == obj_machine or cleared_wave or not sq.was_reported_alive():
            if is_rush(sq):
                sq.set_objective(obj_melee)
            else:
                sq.set_objective(objective_row)
            carry_mark(sq)
            sq.place()

# The rows have a melee order and four rush squads, and no other squad it could be for (Project Golden Age reads it so too).
def is_rush(sq):
    for rush in sq_rush_adds:
        if sq == rush:
            return true
    return false

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def dispensers(round, position):
    d_nest_grenade_center[round].set_device_position(position)
    d_nest_grenade_left[round].set_device_position(position)
    d_nest_grenade_right[round].set_device_position(position)

def defeated():
    return sq_machine.was_reported_alive() and sq_machine.held_down(3) and sq_machine.alive_count() == 0

def finish_fight():
    for house in promise_safe_house:
        house.open_up()
    d_door_nest_boss.set_device_position(1)
    boss_dead = true
    seq_at_e6e82835 = true  # recorded sequences

def round_squads(round):
    if round == 0:
        return [sq_add_anchors[0], sq_center_adds[0], sq_right_adds[0], sq_left_adds[0], sq_rush_adds[0]]
    elif round == 1:
        return [sq_add_anchors[1], sq_center_adds[1], sq_right_adds[1], sq_left_adds[1], sq_rush_adds[1]]
    return [sq_add_anchors[2], sq_center_adds[2], sq_rush_adds[2], sq_center_adds[3], sq_rush_adds[3]]

def second_phase():
    return [sq_add_anchors_p2[0], sq_add_anchors_p2[1], sq_add_anchors_p2[2], sq_center_adds_p2[0], sq_center_adds_p2[1], sq_center_adds_p2[2], sq_center_adds_p2[3], sq_right_adds_p2[0], sq_right_adds_p2[1], sq_left_adds_p2[0], sq_left_adds_p2[1]]

# Heroic, Age of Triumph and its featured challenge.
def heroic():
    return obj_machine.is_activity_hash("0x52bb19d0") or obj_machine.is_activity_hash("0x19a3bc56") or obj_machine.is_activity_hash("0xc80c4bbf")

script sc_nest_boss():
    il_thrown.bind_incident_name_hash("0x7F697195")
    il_shield_down.bind_incident_name_hash("0x5A92ABAE")
    if heroic():
        for blocker in o_hardmode_blocker:
            blocker.create()
    for house in promise_safe_house:
        house.reset_room()
    sleep_until(pm_start_fight.test_any_inside())
    place_group([sq_machine], obj_machine)
    seq_at_e74d32b8 = true  # recorded sequences
    feed.announce("0x51D0A849")  # Vosik enters the field
    of_boss.add(sq_machine)
    round = 0
    late = false
    while not defeated():
        raise_shield()
        while not defeated() and not broken():
            if sq_machine__boss.get_health_fraction() < 0.5:
                if not late:
                    place_group(second_phase(), obj_add_waves)
                    late = true
            elif not late:
                place_group(round_squads(round), obj_add_waves)
            il_thrown.reset()
            dispensers(round, 1)
            sleep_until(il_thrown.get_count() > 0 or broken() or defeated())
            if not broken() and not defeated():
                sleep_until_timeout(broken() or defeated(), 2)
            dispensers(round, 0)
            failed = false
            if not broken() and not defeated():
                if heroic():
                    failed = missed(promise_nest_boss_monitor_hard[round])
                else:
                    monitor = round * 5 + mathlib.random_int_inclusive(0, 4)
                    failed = missed(promise_nest_boss_monitor[monitor])
            round = round + 1
            if round >= 3:
                round = 0
            if failed:
                break
            if not broken() and not defeated():
                sleep_until_timeout(broken() or defeated(), 6)
        if not defeated() and broken():
            lower_shield()
            sleep_until_timeout(defeated(), 15)
        if not defeated():
            density()
    lower_shield()
    finish_fight()

def raise_shield():
    breaks_before = sq_machine__boss.get_shield_break_count()
    il_shield_down.reset()
    ho_outer_shield.set_filter_once(of_boss)
    if heroic():
        ho_inner_shield_hardmode.set_filter_once(of_boss)
    else:
        ho_inner_shield.set_filter_once(of_boss)

def lower_shield():
    ho_outer_shield.clear_filter()
    ho_inner_shield.clear_filter()
    ho_inner_shield_hardmode.clear_filter()

def broken():
    return il_shield_down.get_count() > 0 or sq_machine__boss.get_shield_break_count() > breaks_before

def missed(screen):
    screen.light()
    sleep_until_timeout(screen.destroyed() or broken() or defeated(), 10)
    failed = not screen.destroyed() and not broken() and not defeated()
    screen.clear()
    return failed

def density():
    lower_shield()
    room_wipe_light_object.create()
    ho_warning.set_all_players()
    start = mathlib.random_int_inclusive(0, 3)
    count = 0
    for i in range(0, 4):
        shelter[i] = false
        index = start + i
        if index >= 4:
            index = index - 4
        if count < 2 and not promise_safe_house[index].spent:
            promise_safe_house[index].offer()
            count = count + 1
    for step in range(0, 20):
        sleep(0.5)
        if defeated():
            break
        for i in range(0, 4):
            if promise_safe_house[i].check_switch():
                shelter[i] = true
    ho_warning.clear_filter()
    if not defeated():
        of_area_wipe.clear()
        of_area_wipe.add_all_players()
        for i in range(0, 4):
            if shelter[i]:
                of_area_wipe.leave_out(promise_safe_house[i].tv_safe_house)
        ho_wipe.set_filter_once(of_area_wipe)
        sleep(1)
        ho_wipe.clear_filter()
    room_wipe_light_object.delete_object()
    for house in promise_safe_house:
        if house.spent:
            house.open_up()
        else:
            house.seal()

def cleared():
    return boss_dead

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_machine.area_entered()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(seq_at_e74d32b8)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x2f")

@startup()
script seq_cue_2():
    sleep_until(seq_at_e6e82835)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x1af")
# end of recorded sequences
