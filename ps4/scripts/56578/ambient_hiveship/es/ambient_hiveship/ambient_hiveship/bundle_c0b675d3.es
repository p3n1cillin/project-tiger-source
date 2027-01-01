# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\ambient_hiveship\ambient_hiveship\bundle_c0b675d3.es
#
# The Court of Oryx (bundle 0xc0b675d3, slice set 72 of the Dreadnaught). Whoever presents a rune at one
# of three statues summons somebody of Oryx's Court, and everybody who is there can fight:
#
#   statue_a  Reciprocal Rune   one of six champions, by lot, 3 minutes
#   statue_b  Stolen Rune       two of them at once, one of the eight pairs there are rows for, 4 minutes
#   statue_c  Antiquated Rune   one of three great ones, another every week, 5 minutes
#
# The statues rest while a fight is on, and the summoner has to stay in the Court: after 15 s away it is
# over. Won, the rune is spent, a chest comes and everybody who fought is paid, the summoner best; their
# Stolen or Antiquated Rune gains by it (what is paid is the store's, rewards/arena.rs). Lost, the rune
# is still theirs.
#
# Rows: the statues, the champions with their enemies, the pairs, the texts. Content: which rune opens
# which statue, the lines in the feed, the 45 s of exhaustion. Players' knowledge of the original
# (Destinypedia and guides of 2015): 3 and 4 minutes, the 15 s, that the first two are drawn and the third
# changes by the week, that a lost fight costs no rune. Ours: 5 minutes for the third, its order, every other number. Not Bungie's script.
# Not written: the music (rows court_*_music, type 11: a score that has ended does not start again), dangerous_marked_trigger.

@activity_bundle(0xc0b675d3)
ambient_hiveship_rec_gateway gateway

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this start) is ours
ambient_hiveship_court_floor ring_of_blood_aod_floor
trigger_volume arena_spawn_override_volume
trigger_group arena_spawn_override_toggle bind(arena_spawn_override_volume)
trigger_volume pit_high_spawn_override_volume
trigger_group pit_high_spawn_override_toggle bind(pit_high_spawn_override_volume)
trigger_volume pit_low_spawn_override_volume
trigger_group pit_low_spawn_override_toggle bind(pit_low_spawn_override_volume)

ambient_hiveship_court_statue statue_a
ambient_hiveship_court_statue statue_b
ambient_hiveship_court_statue statue_c
ambient_hiveship_court_core ring_of_blood_core
object taken_area_fx_object
ambient_hiveship_court_three_wizards ring_of_blood_3wizards
ambient_hiveship_court_taken_shields ring_of_blood_taken_shields
ambient_hiveship_court_ogre ring_of_blood_tough_ogre
ambient_hiveship_court_teleporter ring_of_blood_teleporter
ambient_hiveship_court_general ring_of_blood_general
ambient_hiveship_court_taken_friends ring_of_blood_taken_friends
ambient_hiveship_court_pair ring_of_blood_shields_3wizards
ambient_hiveship_court_pair ring_of_blood_teleporter_taken_friends
ambient_hiveship_court_pair ring_of_blood_teleporter_general
ambient_hiveship_court_pair ring_of_blood_shields_taken_friends
ambient_hiveship_court_pair ring_of_blood_shields_general
ambient_hiveship_court_pair ring_of_blood_ogre_taken_friends
ambient_hiveship_court_pair ring_of_blood_ogre_general
ambient_hiveship_court_pair ring_of_blood_ogre_3wizards
ambient_hiveship_court_vestige ring_of_blood_vestige
ambient_hiveship_court_mini_crota ring_of_blood_mini_crota
ambient_hiveship_court_turret_ogre ring_of_blood_turret_ogre
incident_listener feed

int tier = 0               # of the fight that is on; 0: none is
int last = -1              # the champion or pair of the fight before, which does not come twice running
string summoner = ""
bool left_alone = false
bool floor_burns = false
int away_at_most = 15
int safe_for = 20          # how long the floor is safe where an Acolyte of Balwur fell
int next_acolyte_after = 12

def open_recorded():
    gateway.gateway_device.create()
    gateway.gateway_device.set_device_position(1)

@startup()
script sc_recorded():
    ring_of_blood_aod_floor.remove_fire_debuff_toggle.deactivate()
    ring_of_blood_aod_floor.safe_area_back_toggle.deactivate()
    ring_of_blood_aod_floor.safe_area_left_toggle.deactivate()
    ring_of_blood_aod_floor.safe_area_right_toggle.deactivate()
    ring_of_blood_aod_floor.safe_area_middle_toggle.deactivate()
    ring_of_blood_aod_floor.safe_area_bottom_toggle.deactivate()
    arena_spawn_override_toggle.deactivate()
    pit_high_spawn_override_toggle.deactivate()
    pit_low_spawn_override_toggle.deactivate()
    ring_of_blood_aod_floor.is_cold()
    open_recorded()

# The champions of the first tier by their number, the line that says who was summoned, and the pairs.
def champions():
    return [ring_of_blood_3wizards, ring_of_blood_taken_shields, ring_of_blood_tough_ogre, ring_of_blood_teleporter, ring_of_blood_general, ring_of_blood_taken_friends]

def champion_lines():
    return ["0x21D8957E", "0x53CF468D", "0x8D6392CE", "0xB7406F61", "0x263E820F", "0x7613B372"]

def pairs():
    return [ring_of_blood_shields_3wizards, ring_of_blood_teleporter_taken_friends, ring_of_blood_teleporter_general, ring_of_blood_shields_taken_friends, ring_of_blood_shields_general, ring_of_blood_ogre_taken_friends, ring_of_blood_ogre_general, ring_of_blood_ogre_3wizards]

# The two of each pair, in the same order.
def pair_of(n):
    two = [[1, 0], [3, 5], [3, 4], [1, 5], [1, 4], [2, 5], [2, 4], [2, 0]]
    return two[n]

def great_ones():
    return [ring_of_blood_vestige, ring_of_blood_mini_crota, ring_of_blood_turret_ogre]

def great_lines():
    return ["0x5C07240A", "0x6804C5EC", "0x809C1D8B"]

def statues():
    return [statue_a, statue_b, statue_c]

def runes():
    return ["0x146D4DF5", "0x146D4DF4", "0x146D4DF7"]

def prizes():
    return ["court:1", "court:2", "court:3"]

@startup()
script sc_court():
    taken_area_fx_object.create()
    for boss in champions():
        boss.arm(ring_of_blood_core._objective)
    for boss in great_ones():
        boss.arm(ring_of_blood_core._objective)
    while true:
        for statue in statues():
            statue.waits()
        sleep_until(somebody_presents(), 0.25)
        court()
        tier = 0
        summoner = ""
        sleep(20)

def somebody_presents():
    kind = 0
    for statue in statues():
        kind = kind + 1
        player = statue.next_user()
        if player != "" and tier == 0:
            tier = kind
            summoner = player
    return tier > 0

def another_of(n):
    this = mathlib.random_int_inclusive(0, n - 1)
    if this == last:
        this = (this + 1) % n
    last = this
    return this

def court():
    feed.takes_part(summoner)
    statues()[tier - 1].wakes()
    for statue in statues():
        statue.rests()
    ring_of_blood_core.is_summoned_by(summoner)
    if tier == 1:
        this = another_of(6)
        feed.announce(champion_lines()[this], summoner)
        faces([champions()[this]], champions()[this]._player_objective, 180)
    elif tier == 2:
        this = another_of(8)
        two = pair_of(this)
        feed.announce(champion_lines()[two[0]], summoner)
        feed.announce(champion_lines()[two[1]], summoner)
        faces([champions()[two[0]], champions()[two[1]]], pairs()[this]._player_objective, 240)
    else:
        this = feed.week() % 3
        feed.announce(great_lines()[this], summoner)
        floor_burns = this == 0
        faces([great_ones()[this]], great_ones()[this]._player_objective, 300)

def are_beaten(bosses):
    for boss in bosses:
        if not boss.is_beaten():
            return false
    return true

def faces(bosses, po, seconds):
    for toggle in [arena_spawn_override_toggle, pit_high_spawn_override_toggle, pit_low_spawn_override_toggle]:
        toggle.activate()
    left_alone = false
    sleep(5)
    ring_of_blood_core.closes()
    if floor_burns:
        ring_of_blood_aod_floor.burns()
        sc_part_back.restart()
        sc_part_left.restart()
        sc_part_right.restart()
        sc_part_middle.restart()
    for boss in bosses:
        boss.begin()
    po.set_active()
    po.timer_activate(seconds)
    po.timer_start()
    po.progress_activate(1, 9)
    sc_away.restart()
    sleep(3)
    beaten = false
    engaged = 1
    marked = bosses[0].mark()
    po.nav_point_activate(marked)
    while not beaten and not left_alone and not po.timer_is_complete():
        sleep(0.5)
        for boss in bosses:
            if not boss.is_beaten():
                target = boss.mark()
        if target != marked:
            marked = target
            po.nav_point_activate(marked)
        if po.count_incident("public_event_engaged") > engaged:
            engaged = po.count_incident("public_event_engaged")
            po.progress_update(engaged)
        beaten = are_beaten(bosses)
    sc_away.kill()
    po.nav_point_clear()
    ends(bosses, po, beaten)

def ends(bosses, po, beaten):
    if floor_burns:
        floor_burns = false
        for thread in [sc_part_back, sc_part_left, sc_part_right, sc_part_middle]:
            thread.kill()
        ring_of_blood_aod_floor.goes_out()
    ring_of_blood_core.opens()
    for boss in bosses:
        boss.goes()
    if beaten:
        feed.spend(runes()[tier - 1], summoner)
        feed.reward(prizes()[tier - 1], summoner)
        sleep(1)                               # the host pays whoever takes part while the fight is still on
        po.set_complete()
        ring_of_blood_core.chest_comes()
    else:
        feed.announce("0x52E43A58")            # "Oryx's minions escape back to their realm."
        po.set_failed()
    sleep(6)
    for boss in bosses:
        boss.is_gone()
    po.clear()
    sleep(10)
    ring_of_blood_core.is_cleared()
    ring_of_blood_aod_floor.is_gone()
    for toggle in [arena_spawn_override_toggle, pit_high_spawn_override_toggle, pit_low_spawn_override_toggle]:
        toggle.deactivate()

# The summoner has to stay. They are told so once each time they leave.
script sc_away():
    sleep_until_timeout(ring_of_blood_core.summoner_is_in(), 20)      # the way down from the statues
    while true:
        away = 0
        while not ring_of_blood_core.summoner_is_in():
            if away == 2:
                feed.announce("0x79D60665", summoner)      # "... must return to the battle."
            sleep(1)
            away = away + 1
            if away > away_at_most:
                feed.announce("0xD8F8E4C3", summoner)      # "... has abandoned the ritual."
                left_alone = true
                return
        sleep(1)

# Balwur's floor: where one of his Acolytes falls it is safe for a while, and then the next one comes there.
def burns_but_for(i, first):
    sleep(first)
    while true:
        ring_of_blood_vestige.comes(i)
        sleep(4)
        sleep_until(ring_of_blood_vestige.is_down(i), 0.5)
        ring_of_blood_aod_floor.is_safe(i)
        sleep(safe_for)
        ring_of_blood_aod_floor.burns_again(i)
        ring_of_blood_vestige.comes_again(i)
        sleep(next_acolyte_after)

script sc_part_back():
    burns_but_for(0, 4)

script sc_part_left():
    burns_but_for(1, 4)

script sc_part_right():
    burns_but_for(2, 4)

script sc_part_middle():
    burns_but_for(3, 20)
