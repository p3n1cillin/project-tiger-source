# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_promise\raid_promise\raid_promise_foundry.es
#
# The Foundry: the encounter of foundry_phase, in bundle 2454209309
# (fnv1("raid_promise_foundry")). Vosik cannot be killed here. The party picks
# up Voltage at the beacons and brings it to the three foundries: four deliveries
# fill one. The yard is empty until the first, which brings Vosik and the Fallen
# (a recording of the original, and a tester who played it). Three full ones make
# SIVA charges: a foundry at 1.0 throws them out on its own, so a full one waits
# just below it for the others. Damage to Vosik drives his retreat. The approximate 15 percent
# threshold is from the Gameranx boss guide and needs native confirmation.
# The incident mappings follow Project Tiger's Foundry script in #2524.
# The pickups, charges and events are the game's own. Station objects are mapped
# by containment. Without a source, use the last full-Voltage carrier zone
# as in #2524. These zones cannot also identify Shanks for a drain.

@activity_bundle("raid_promise_foundry")
objective obj_machine
static_array<objective, 3> obj_grunts_side
objective obj_shank
squad sq_machine
squad_member sq_machine__boss
static_array<squad, 4> sq_grunts_center
static_array<squad, 4> sq_grunts_right
static_array<squad, 4> sq_grunts_left
squad sq_shank_center
squad sq_shank_right
squad sq_shank_left
static_array<object, 3> station
static_array<object, 10> station_zero_beacon
static_array<object, 10> station_one_beacon
static_array<object, 10> station_two_beacon
static_array<object, 10> station_three_beacon
device d_door
device d_station0
device d_station1
device d_station2
hop_on ho_fallen_shield
hop_on ho_invincibility
hop_on ho_death_prevention_pre_req
object_filter of_boss
object_filter of_clear
action_point ps_boss_teleport
action_point ps_boss_leave
incident_listener il_delivery
incident_listener il_thrown
incident_listener il_shield_down
trigger_volume tv_station_zero
trigger_volume tv_station_one
trigger_volume tv_station_two
safe_zone om_station_zero bind(tv_station_zero)
safe_zone om_station_one bind(tv_station_one)
safe_zone om_station_two bind(tv_station_two)
object_filter of_station_zero
object_filter of_station_one
object_filter of_station_two
int filled_zero = 0
int filled_one = 0
int filled_two = 0
int carrier_at = -1
int spot = 0
bool charging = false
bool boss_gone = false
bool arrived = false

command_script cs_jump(points, place):
    point_targeted_ability("teleport", "command_script", points, place)

# Tasks of obj_shank by their names' hashes: 0 fallback (where they come in), 1/2 center and center_1, 3/4 right, 5/6 left
bool seq_at_2484f2b4 = false  # recorded sequences
bool seq_at_faaef825 = false  # recorded sequences
def send_eater(i):
    eater = eaters()[i]
    eater.set_objective(obj_shank)
    eater.set_task(1 + 2 * i)
    eater.respawn()

# A Voltage Eater comes to a foundry that holds Voltage, and again some time after it fell. While it lives there it drinks: a quarter
# at a time. The times are ours.
script sc_eater_center():
    haunt(0)

script sc_eater_right():
    haunt(1)

script sc_eater_left():
    haunt(2)

def haunt(i):
    while not boss_gone:
        sleep_until(charging and held(i) > 0)
        sleep(6)
        if charging and held(i) > 0:
            eater = eaters()[i]
            if eater.alive_count() == 0:  # one that outlived the last charges is still here
                send_eater(i)
                sleep_until_timeout(eater.was_reported_alive(), 10)
            while eater.was_reported_alive() and eater.alive_count() > 0 and charging:
                sleep_until_timeout(eater.alive_count() == 0 or not charging, 30)
                if eater.alive_count() > 0 and charging and held(i) > 0:
                    drain(i)
        sleep(14)

def held(i):
    filled = [filled_zero, filled_one, filled_two]
    return filled[i]

def drain(i):
    if i == 0:
        filled_zero = filled_zero - 1
    elif i == 1:
        filled_one = filled_one - 1
    else:
        filled_two = filled_two - 1
    lines = ["0x15E35BE3", "0x63B3EA51", "0x70BD6C75"]
    feed.announce(lines[i])  # "<its name> spinner is losing voltage"
    fill_foundries()

def beacons():
    return [station_zero_beacon, station_one_beacon, station_two_beacon, station_three_beacon]

def eaters():
    return [sq_shank_center, sq_shank_right, sq_shank_left]

incident_listener feed

def begin():
    feed.announce("0x62BD5A04")  # The Devil Splicers control the Foundry
    sc_foundry.wake()

def level(filled):
    if filled == 4 and not full():
        return 0.99
    return filled * 0.25

def fill_foundries():
    d_station0.set_device_position(level(filled_zero))
    d_station1.set_device_position(level(filled_one))
    d_station2.set_device_position(level(filled_two))
    digits = ["0", "1", "2", "3", "4"]
    print("raid_promise: voltage meters " + digits[filled_zero] + " " + digits[filled_one] + " " + digits[filled_two])

# Four deliveries per foundry.
def reset_meters():
    filled_zero = 0
    filled_one = 0
    filled_two = 0
    carrier_at = -1

# Who holds full Voltage inside a foundry's volume
def watch_carriers(zone, holders):
    holders.add_status("0x22EA417B")
    zone.set_filter(holders)

script sc_carriers():
    watch_carriers(om_station_zero, of_station_zero)
    watch_carriers(om_station_one, of_station_one)
    watch_carriers(om_station_two, of_station_two)
    while true:
        if om_station_zero.count_inside() > 0:
            carrier_at = 0
        if om_station_one.count_inside() > 0:
            carrier_at = 1
        if om_station_two.count_inside() > 0:
            carrier_at = 2
        sleep(0.1)

def credit(i):
    if i == 0 and filled_zero < 4:
        filled_zero = filled_zero + 1
    elif i == 1 and filled_one < 4:
        filled_one = filled_one + 1
    elif i == 2 and filled_two < 4:
        filled_two = filled_two + 1

def deposit_at_station():
    source = il_delivery.next_source()
    if source == "station[0]":
        credit(1)
        return true
    if source == "station[1]":
        credit(0)
        return true
    if source == "station[2]":
        credit(2)
        return true
    return false

def deposit_unlocated():
    if carrier_at == 0 and filled_zero < 4:
        filled_zero = filled_zero + 1
    elif carrier_at == 1 and filled_one < 4:
        filled_one = filled_one + 1
    elif carrier_at == 2 and filled_two < 4:
        filled_two = filled_two + 1
    elif filled_zero < 4:
        filled_zero = filled_zero + 1
    elif filled_one < 4:
        filled_one = filled_one + 1
    elif filled_two < 4:
        filled_two = filled_two + 1
    carrier_at = -1

def full():
    return filled_zero + filled_one + filled_two == 12

def shield_on():
    ho_fallen_shield.set_filter(of_clear)
    ho_fallen_shield.set_filter(of_boss)

# His four places in the yard, in turn: a task of his objective and the point he jumps to
def next_spot():
    tasks = [7, 0, 8, 9]
    points = [3, 1, 0, 2]
    sq_machine.set_task(tasks[spot])
    sq_machine__boss.execute(cs_jump(ps_boss_teleport, points[spot]))
    spot = spot + 1
    if spot > 3:
        spot = 0

# Voltage lies in the yard while the foundries are being filled: one of the four sets at a time, and the next after a while (the time is
# ours), so that the party has to look for it.
script sc_beacons():
    turn = 0
    while not boss_gone:
        sleep_until(charging)
        light(turn)
        sleep_until_timeout(not charging, 30)
        turn = turn + 1
        if turn > 3:
            turn = 0

def light(turn):
    for i in range(0, 4):
        for b in beacons()[i]:
            if i == turn:
                b.delete_object()
                b.create()
            else:
                b.delete_object()

script sc_foundry():
    il_delivery.bind_incident_name_hash("0x06FBB745")  # Voltage brought to a foundry
    il_thrown.bind_incident_name_hash("0x7F697195")  # a SIVA charge thrown
    il_shield_down.bind_incident_name_hash("0x5A92ABAE")  # his shield is broken
    reset_meters()
    sc_carriers.wake()
    for s in station:
        s.create()
    fill_foundries()
    charging = true
    sc_beacons.wake()
    sc_eater_center.wake()
    sc_eater_right.wake()
    sc_eater_left.wake()
    window = 0
    while true:
        charge(window)
        feed.announce("0x7D2CBE0E")  # Foundry spinners producing SIVA Charges
        damage_window()
        if retreat_ready():
            break
        reset_meters()
        window = window + 1
        if window >= 3:
            window = 0
    leave()
    d_door.set_device_position(1)
    seq_at_faaef825 = true  # recorded sequences
    boss_gone = true

# Nobody is here before the first Voltage is brought.
def arrive():
    feed.announce("0x51D0A849")  # Vosik enters the field
    seq_at_2484f2b4 = true  # recorded sequences
    wave(0)
    side(sq_machine, obj_machine, 5)
    of_boss.add(sq_machine)
    ho_death_prevention_pre_req.set_filter(of_boss)
    arrived = true

def wave(i):
    side(sq_grunts_center[i], obj_grunts_side[0], i)
    side(sq_grunts_right[i], obj_grunts_side[1], i)
    side(sq_grunts_left[i], obj_grunts_side[2], i)

def side(sq, objective_row, task):
    # Reopen a cleared wave only after a sustained zero. Leave surviving lanes alone.
    cleared_wave = objective_row != obj_machine and sq.held_down(3)
    if cleared_wave:
        sq.remove()
    if objective_row == obj_machine or cleared_wave or not sq.was_reported_alive():
        sq.set_objective(objective_row)
        sq.set_task(task)
        sq.place()

# The foundries are filled: every delivery is a quarter of one
def charge(window):
    charging = true
    fill_foundries()
    if arrived:
        shield_on()
    il_delivery.reset()
    il_delivery.listen_for("0x06FBB745")
    carrier_at = -1
    received = 0
    while not full():
        sleep(0.25)
        total = il_delivery.get_count()
        if total > received:
            if received == 0:
                if not arrived:
                    arrive()
                    shield_on()
                next_spot()
            if received < 4 and total >= 4:
                wave(window + 1)
            # Reserve capacity for known stations before assigning the
            # unlocated deliveries from this update. Never spill over a
            # confirmed delivery at an already full station.
            unlocated = 0
            while received < total and not full():
                if not deposit_at_station():
                    unlocated = unlocated + 1
                received = received + 1
            while unlocated > 0 and not full():
                deposit_unlocated()
                unlocated = unlocated - 1
            carrier_at = -1
            fill_foundries()
    charging = false

# Damage, not the number of rounds, determines whether he retreats.
def retreat_ready():
    return sq_machine__boss.get_health_fraction() <= 0.15

def damage_window():
    starting_health = sq_machine__boss.get_health_fraction()
    previous_breaks = sq_machine__boss.get_shield_break_count()
    il_thrown.reset()
    il_shield_down.reset()
    for sq in eaters():
        sq.kill()
    for group in beacons():
        for b in group:
            b.delete_object()
    # A throw can miss. A fall in his own health after a throw is also
    # evidence of a broken shield if the incident itself was missed.
    sleep_until_timeout(il_shield_down.get_count() > 0 or sq_machine__boss.get_shield_break_count() > previous_breaks or (il_thrown.get_count() > 0 and sq_machine__boss.get_health_fraction() < starting_health), 50)
    ho_fallen_shield.set_filter(of_clear)
    for i in range(0, 4):
        sleep_until_timeout(retreat_ready(), 10)
        if retreat_ready():
            return
        next_spot()

# He climbs out of the yard and is gone
def leave():
    feed.announce("0xC1A7E71C")  # Vosik retreats
    ho_invincibility.set_filter(of_boss)
    tasks = [1, 4, 5, 6]
    for i in range(0, 4):
        sq_machine.set_task(tasks[i])
        sq_machine__boss.execute(cs_jump(ps_boss_leave, i + 1))
        sleep(4)
    sq_machine.remove()
    for sq in eaters():
        sq.kill()
    for hop in [ho_fallen_shield, ho_invincibility, ho_death_prevention_pre_req]:
        hop.set_filter(of_clear)

def cleared():
    return boss_gone

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(seq_at_2484f2b4)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x3")

@startup()
script seq_cue_2():
    sleep_until(seq_at_faaef825)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0xf")
# end of recorded sequences
