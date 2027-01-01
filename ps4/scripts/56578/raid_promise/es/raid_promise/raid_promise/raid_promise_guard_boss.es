# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_promise\raid_promise\raid_promise_guard_boss.es
#
# The Perfection Complex: the encounter of guard_boss_phase, in bundle 992285239
# (fnv1("raid_promise_guard_boss")). The community's Aksis, Archon Prime
# (Destinypedia, unverified; its timers are uncited): lane adds, cannon captains
# whose cannons kill the Servitor of their own colour, and the back pillars the
# party stands on when the SIVA density turns critical. The row names only a
# "boss". The shield variants, damage and warning durations, and cycling
# the three lane sets are provisional. Final stand needs a confirmed kill.
# Teleport stuns, challenge plates and the meta chest remain unverified.

@activity_bundle("raid_promise_guard_boss")
objective obj_infantry
objective obj_boss
static_array<object, 3> o_servitor_plate
static_array<squad, 3> sq_left_infantry
static_array<squad, 3> sq_right_infantry
static_array<squad, 3> sq_mid_infantry
squad sq_left_dregs
squad sq_right_dregs
squad sq_mid_dregs
sequence s_roar
static_array<raid_promise_cannon_captain, 3> cannon_captain
static_array<raid_promise_servitor, 3> promise_servitor
raid_promise_aksis boss
bool boss_dead = false
trigger_volume tv_charge
player_monitor pm_charge bind(tv_charge)
object_filter of_boost_filter
hop_on ho_boost_applier
string first = ""
string second = ""
string third = ""
int cursor = 0
bool challenge_live = true
int pairs = 0
# The Captains and the Servitors standing in the arena now: -1 is none.
int cannon_set = -1
int servitor_set = -1

# Order from the entrance toward the cache, from the placed laser rows.
# The association between individual monitors and beams is provisional.
static_array<object, 5> o_laser_web
object o_guard_monitor
device d_guard_monitor
object o_meta_chest
interactable _guard_screen
interactable _cache

bool seq_at_b9763d56 = false  # recorded sequences
bool seq_at_c9f6582c = false  # recorded sequences
def user_import():
    _guard_screen.import_only_bind(o_guard_monitor)
    _cache.import_only_bind(o_meta_chest)

def has_codes():
    return o_guard_monitor.monitor_lit("o_boss_room_monitor") and o_guard_monitor.monitor_lit("o_nest_exit_monitor") and o_guard_monitor.monitor_lit("o_horizon_monitor") and o_guard_monitor.monitor_lit("o_binary_monitor")

def show_grid():
    if not o_guard_monitor.monitor_lit("o_boss_room_monitor"):
        o_laser_web[4].create()
    if not o_guard_monitor.monitor_lit("o_nest_exit_monitor"):
        o_laser_web[1].create()
    if not o_guard_monitor.monitor_lit("o_horizon_monitor"):
        o_laser_web[2].create()
    if not o_guard_monitor.monitor_lit("o_binary_monitor"):
        o_laser_web[3].create()
    o_laser_web[0].create()
    _guard_screen.enable_all_players()
    o_guard_monitor.create()

def cache_used():
    return o_meta_chest.raid_cache_finished()

script sc_cache():
    sleep_until(o_guard_monitor.monitor_lit("o_guard_monitor"))
    d_guard_monitor.set_device_position(1)
    o_laser_web[0].delete_object()
    if has_codes():
        _cache.enable_all_players()
        o_meta_chest.create()

# Rotate through living players. Small parties can wrap onto the same
# name, but each player appears in the effect filter only once.
def empower():
    first = pm_charge.standing_player(cursor)
    second = pm_charge.standing_player(cursor + 1)
    third = pm_charge.standing_player(cursor + 2)
    cursor = cursor + 3
    apply_empowerment()

def apply_empowerment():
    of_boost_filter.clear()
    if first != "":
        of_boost_filter.add_player(first)
        if second != first:
            of_boost_filter.add_player(second)
        if third != first and third != second:
            of_boost_filter.add_player(third)
        ho_boost_applier.set_filter_once(of_boost_filter)

# Keep living players on their assignments if a teammate falls or leaves.
# A replacement takes the existing window and cannot extend its deadline.
def refresh_runners():
    a = pm_charge.standing_slot(0, first, second, third)
    b = pm_charge.standing_slot(1, first, second, third)
    c = pm_charge.standing_slot(2, first, second, third)
    if a == first and b == second and c == third:
        return false
    first = a
    second = b
    third = c
    ho_boost_applier.clear_filter()
    apply_empowerment()
    return true

def end_stun(plate):
    if finished() or boss.stunned():
        return true
    if refresh_runners():
        boss.replace_runners(first, second, third, plate, of_boost_filter)
    return false

# These are marker indices, not indices into the longer spline sample list.
# A different set of four points serves the interrupts. The three combat
# markers run from one side of the arena to the other through the centre.
command_script cs_jump(points, place):
    point_targeted_ability("teleport", "command_script", points, place)

def combat_centre():
    boss.sq_boss__boss.execute(cs_jump(boss.ps_combat, 1))

def damage_windows():
    last = -1
    for step in range(0, 3):
        limit = 3
        if last >= 0:
            limit = 2
        target = mathlib.random_int_inclusive(0, limit)
        if last >= 0 and target >= last:
            target = target + 1
        last = target
        boss.sq_boss__boss.execute(cs_jump(boss.ps_interrupt_points, target))
        # 56578 ps_interrupt_points markers run side, rear centre,
        # opposite side, front centre. Both middle landings share lane 2
        # in boost-object order (different from Servitor plate order).
        landing_lane = 2
        if target == 0:
            landing_lane = 0
        if target == 2:
            landing_lane = 1
        plate = mathlib.random_int_inclusive(0, 1)
        if plate >= landing_lane:
            plate = plate + 1
        refresh_runners()
        boss.open_stun(first, second, third, plate, of_boost_filter)
        sleep_until_timeout(end_stun(plate), 5)
        hit = boss.stunned()
        if boss.paired():
            pairs = pairs + 1
            print("raid_promise: paired plate and stun")
        else:
            challenge_live = false
        boss.close_stun(plate)
        ho_boost_applier.clear_filter()
        if not hit or finished():
            break
        if step == 2:
            sleep_until_timeout(finished(), 15)
        else:
            # Let the next trio spread out during the damage window.
            # The actor and plate interactions stay closed until the jump.
            empower()
            sleep_until_timeout(finished(), 5)
            if finished():
                break

# Both encounters share the same arena. Only this bundle has individual
# captain and Servitor rows. These methods never start the mobile boss.
def captains(round):
    cannon_set = round
    cannon_captain[round].place_set(obj_infantry)

def captains_down(round):
    return cannon_captain[round].all_down()

def servitors(index):
    servitor_set = index
    promise_servitor[index].place_set(obj_boss)

def servitors_down(index, required):
    return promise_servitor[index].down_count() >= required

def retire(index):
    servitor_set = -1
    promise_servitor[index].retire()

def retire_captains(index):
    cannon_set = -1
    cannon_captain[index].retire()

# A standing Servitor always has the Captain of its colour to take a cannon from.
@startup()
script cannon_clock():
    while true:
        sleep(1)
        for set in cannon_captain:
            set.tick()
        for set in promise_servitor:
            set.tick()
        if cannon_set >= 0 and servitor_set >= 0:
            targets = promise_servitor[servitor_set]
            cannon_captain[cannon_set].renew(not targets.down(targets.sq_servitor_arc), not targets.down(targets.sq_servitor_solar), not targets.down(targets.sq_servitor_void), obj_infantry)

incident_listener feed

def begin():
    sc_aksis.wake()

def place_group(squads, objective_row):
    for sq in squads:
        # Reopen a cleared wave only after a sustained zero. Leave surviving lanes alone.
        cleared_wave = objective_row != obj_boss and sq.held_down(3)
        if cleared_wave:
            sq.remove()
        if objective_row == obj_boss or cleared_wave or not sq.was_reported_alive():
            sq.set_objective(objective_row)
            sq.place()

def lane_round(round):
    if round == 1:
        return [sq_left_infantry[1], sq_mid_infantry[1], sq_right_infantry[1], sq_left_dregs, sq_mid_dregs, sq_right_dregs]
    return [sq_left_infantry[round], sq_mid_infantry[round], sq_right_infantry[round]]

script sc_aksis():
    s_roar.start()
    seq_at_b9763d56 = true  # recorded sequences
    for plate in o_servitor_plate:
        plate.create()
    boss.arm_pillars()
    place_group([boss.sq_boss], obj_boss)
    round = 0
    while not finished():
        boss.raise_shield(heroic())
        empower()
        place_group(lane_round(round), obj_infantry)
        captains(round)
        servitors(round)
        sleep_until(promise_servitor[round].all_down() or finished())
        sleep_until_timeout(boss.broken() or finished(), 60)
        retire(round)
        boss.lower_shield()
        if finished():
            break
        feed.announce("0xD2B36F20")  # Aksis's barrier is shattered
        damage_windows()
        if finished():
            break
        combat_centre()
        boss.prepare_pillars()
        feed.announce("0x26EBE781")  # SIVA density critical
        boss.ho_wipe_warning.set_all_players()
        sleep_until_timeout(finished(), 10)
        boss.ho_wipe_warning.clear_filter()
        if finished():
            boss.dim_pillars()
            break
        boss.strike()
        boss.dim_pillars()
        if cannon_captain[round].all_down():
            retire_captains(round)
        round = round + 1
        if round == 3:
            round = 0
    ho_boost_applier.clear_filter()
    if not defeated():
        combat_centre()
    feed.announce("0x953CAE99")  # Aksis initiates self-destruct sequence
    # A kill can precede the first live squad sample. After the grace
    # period use the named actor as on main, never clear a living boss.
    sleep_until_timeout(defeated(), 30)
    if not defeated() and boss.sq_boss.was_reported_alive():
        sleep_until(defeated() or not boss.sq_boss__boss.is_alive())
    if challenge_live and pairs >= 3:
        print("raid_promise: all observed plate pairs complete")
    show_grid()
    sc_cache.wake()
    boss_dead = true
    seq_at_c9f6582c = true  # recorded sequences

def heroic():
    return obj_boss.is_activity_hash("0x52bb19d0") or obj_boss.is_activity_hash("0x19a3bc56") or obj_boss.is_activity_hash("0xc80c4bbf")

def finished():
    health = boss.sq_boss__boss.get_health_fraction()
    return defeated() or (health > 0 and health <= 0.05)

def defeated():
    return boss.sq_boss.was_reported_alive() and boss.sq_boss.held_down(3) and boss.sq_boss.alive_count() == 0

def cleared():
    return boss_dead

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(seq_at_b9763d56)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x37efaf")

@startup()
script seq_cue_2():
    sleep_until(seq_at_c9f6582c)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x137efaf")
# end of recorded sequences
