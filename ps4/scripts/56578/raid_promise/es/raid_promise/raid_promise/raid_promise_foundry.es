# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_promise\raid_promise\raid_promise_foundry.es
#
# The Foundry: the encounter of foundry_phase, in bundle 2454209309
# (fnv1("raid_promise_foundry")). Vosik cannot be killed here. The party picks
# up Voltage at the beacons and brings it to the three foundries: four deliveries
# fill one, the first brings Vosik down into the yard. Three full ones make SIVA
# charges; thrown at him they take his shield down for a while. After the third
# such window he leaves, and the way on is free. From Project Golden Age's notes
# on this encounter (their lab runs and the public guides); the pickups, the
# charges and their events are the game's own. A delivery counts for the foundry
# whose volume the carrier of full Voltage stood in. Not written: the Voltage
# Eaters' drain, and the kill of a carrier whose time runs out.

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
device d_station0
device d_station1
device d_station2
safe_zone om_station_zero
safe_zone om_station_one
safe_zone om_station_two
object_filter of_station_zero
object_filter of_station_one
object_filter of_station_two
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
incident_listener feed  # the game's own lines in everybody's feed (Project Golden Age's catalogue)
int filled_zero = 0
int filled_one = 0
int filled_two = 0
int carrier_at = -1
int spot = 0
bool charging = false
bool boss_gone = false

command_script cs_jump(points, place):
    point_targeted_ability("teleport", "command_script", points, place)

def beacons():
    return [station_zero_beacon, station_one_beacon, station_two_beacon, station_three_beacon]

def eaters():
    return [sq_shank_center, sq_shank_right, sq_shank_left]

# Tasks of obj_shank by their names' hashes: 0 fallback (where they come in), 1/2 center and center_1, 3/4 right, 5/6 left
def send_eaters():
    out = eaters()
    for i in range(0, 3):
        out[i].set_objective(obj_shank)
        out[i].set_task(1 + 2 * i)
        out[i].respawn()

def begin():
    sc_foundry.wake()

def fill_foundries():
    d_station0.set_device_position(filled_zero * 0.25)
    d_station1.set_device_position(filled_one * 0.25)
    d_station2.set_device_position(filled_two * 0.25)

def all_full():
    return filled_zero > 3 and filled_one > 3 and filled_two > 3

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

# One delivery: for the foundry the last carrier stood at, else (no report, or that one is full) for the first that isn't full
def credit():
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

# Voltage lies in the yard while the foundries are being filled: a beacon somebody took comes back after 8 s (ours). One that is picked up
# again at once was never reported as standing and would stay dark, so every time one of the four sets is lit afresh as well.
script sc_beacons():
    for group in beacons():
        for b in group:
            b.create()
    turn = 0
    while true:
        sleep(8)
        for i in range(0, 4):
            for b in beacons()[i]:
                if charging and (i == turn or not b.is_alive()):
                    b.delete_object()
                    b.create()
        turn = turn + 1
        if turn > 3:
            turn = 0

script sc_foundry():
    il_delivery.bind_incident_name_hash("0x06FBB745")  # Voltage brought to a foundry
    il_thrown.bind_incident_name_hash("0x7F697195")  # a SIVA charge thrown
    il_shield_down.bind_incident_name_hash("0x5A92ABAE")  # his shield is broken
    for s in station:
        s.create()
    fill_foundries()
    sc_carriers.wake()
    charging = true
    sc_beacons.wake()
    for i in range(0, 4):
        side(sq_grunts_center[i], obj_grunts_side[0], i)
        side(sq_grunts_right[i], obj_grunts_side[1], i)
        side(sq_grunts_left[i], obj_grunts_side[2], i)
    # he waits on his ledge above the yard
    side(sq_machine, obj_machine, 5)
    of_boss.add(sq_machine)
    ho_death_prevention_pre_req.set_filter(of_boss)
    shield_on()
    feed.announce("0x62BD5A04")  # The Devil Splicers control the Foundry
    windows = 0
    rounds = 0
    # three windows the party opened, or six fillings (Golden Age's safety net)
    while windows < 3 and rounds < 6:
        rounds = rounds + 1
        charge()
        if damage_window():
            windows = windows + 1
    leave()
    boss_gone = true

def side(sq, objective_row, task):
    sq.set_objective(objective_row)
    sq.set_task(task)
    sq.place()

# The foundries are filled: every delivery is a quarter of the one it was made at
def charge():
    charging = true
    fill_foundries()
    il_delivery.reset()
    counted = 0
    while not all_full():
        sleep_until(il_delivery.get_count() > counted)
        if counted == 0:
            next_spot()
            send_eaters()
        while counted < il_delivery.get_count():
            credit()
            counted = counted + 1
        fill_foundries()
    charging = false

# Full foundries make SIVA charges by themselves. His shield falls when the game says so, with the third charge thrown, or
# 8 s after the first (a small team). After 50 s without any it falls all the same, so that nobody waits for ever, but that window does not count.
def damage_window():
    feed.announce("0x7D2CBE0E")  # Foundry spinners producing SIVA Charges
    il_thrown.reset()
    il_shield_down.reset()
    for sq in eaters():
        sq.kill()
    for group in beacons():
        for b in group:
            b.delete_object()
    sleep_until_timeout(il_shield_down.get_count() > 0 or il_thrown.get_count() > 0, 50)
    sleep_until_timeout(il_shield_down.get_count() > 0 or il_thrown.get_count() > 2, 8)
    ho_fallen_shield.set_filter(of_clear)
    for i in range(0, 4):
        sleep(10)
        next_spot()
    shield_on()
    # empty again
    filled_zero = 0
    filled_one = 0
    filled_two = 0
    fill_foundries()
    return il_shield_down.get_count() > 0 or il_thrown.get_count() > 0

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
