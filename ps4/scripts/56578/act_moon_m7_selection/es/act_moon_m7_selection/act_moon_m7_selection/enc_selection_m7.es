# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_moon_m7_selection\act_moon_m7_selection\enc_selection_m7.es
#
# The selection chamber: the bundle enc_selection_m7 (slice set 80). Written: the left and right
# twist troopers (sq_twist_left_trooper, sq_twist_right_trooper), the squads one run of the live
# capture serves. Written, ours (the capture serves none of them; the grouping is read from the
# row names): the arena squads (the four wizards with their major wizard actors, the four knights,
# thralls and troopers and the two minion troopers), placed together when the party enters the
# Crota volume, then the oversoul prefab's squad (sp_specops_oversoul.sq_oversoul) once they are
# dead. Stand-in: which actor is Crota and what kills him is not in our data. Not written: the
# rest of the bundle (the twist knights and troopers, the hall's knights and troopers, the cave,
# the deck and its ogre, the boss objective obj_selection_m7_boss, the Crota thrall spawns, the
# flame sequences, the enforcers, the oversoul's crystal, darkness and cast objects, the triggers
# and monitors): one run of the live capture does not serve them and what places them is not in
# the rows. Stand-ins (ours): the route's five groups (twist, cave, hall, deck, ogre) are placed
# when their volume reports; as a way round a volume that never reports the twist has a 45 s cap
# counted from the start of the hall phase and each later group a gate that opens 45 s after the
# previous group is placed and dead (open values); which squads go with which volume, and the two
# objectives (obj_selection_m7 for the route, obj_selection_m7_boss for the arena squads), are
# read from the names; the soul is waited on only after it has been reported alive, with no
# timeout; the three Crota thrall spawns are placed 20 s apart after the soul is placed.

@activity_bundle("enc_selection_m7")
bool arena_done = false
bool cave_open = false
bool hall_open = false
bool deck_open = false
bool ogre_open = false
trigger_volume tv_twist
player_trigger pt_twist bind(tv_twist)
trigger_volume tv_cave
player_trigger pt_cave bind(tv_cave)
trigger_volume tv_hall
player_trigger pt_hall bind(tv_hall)
trigger_volume tv_deck
player_trigger pt_deck bind(tv_deck)
trigger_volume tv_deck_ogre
player_trigger pt_deck_ogre bind(tv_deck_ogre)
squad sq_twist_left_trooper
squad sq_twist_right_trooper
objective obj_selection_m7
squad sq_twist_trooper_a
squad sq_twist_trooper_b
squad sq_twist_trooper_c
squad sq_twist_trooper_d
squad sq_twist_trooper_e
squad sq_twist_knight_a
squad sq_twist_knight_b
squad sq_cave_trooper_a
squad sq_cave_trooper_b
squad sq_cave_trooper_c
squad sq_cave_thrall_a
squad sq_cave_thrall_b
squad sq_cave_thrall_c
squad sq_cave_wizard
squad sq_hall_trooper_a
squad sq_hall_trooper_b
squad sq_hall_knight
squad sq_hall_knight_cleaver
squad sq_deck_thrall_a
squad sq_deck_thrall_b
squad sq_deck_ogre
squad sq_arena_a_wizard_a
squad sq_arena_a_wizard_b
squad sq_arena_a_wizard_c
squad sq_arena_a_wizard_d
squad sq_arena_a_knight_a
squad sq_arena_a_knight_b
squad sq_arena_a_knight_c
squad sq_arena_a_knight_d
squad sq_arena_a_thrall_a
squad sq_arena_a_thrall_b
squad sq_arena_a_thrall_c
squad sq_arena_a_thrall_d
squad sq_arena_a_trooper_a
squad sq_arena_a_trooper_b
squad sq_arena_a_trooper_c
squad sq_arena_a_trooper_d
squad sq_arena_minion_trooper_a
squad sq_arena_minion_trooper_b
objective obj_selection_m7_boss
act_moon_m7_selection_oversoul sp_specops_oversoul
act_moon_m7_selection_crota_thralls hive_crota_thrall_spawn_1
act_moon_m7_selection_crota_thralls hive_crota_thrall_spawn_2
act_moon_m7_selection_crota_thralls hive_crota_thrall_spawn_3

def arm_squad(sq):
    pass

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    for sq in squads:
        if sq.alive_count() > 0:
            return false
    return true

def arrays_dead(groups):
    for group in groups:
        for sq in group:
            if sq.alive_count() > 0:
                return false
    return true

def squads_dead(squads, groups):
    return group_dead(squads) and arrays_dead(groups)

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def place_twist():
    sq_twist_left_trooper.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_left_trooper.set_task("0x101E24DA")  # ours (name match)
    sq_twist_left_trooper.place()
    sq_twist_right_trooper.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_right_trooper.set_task("0x854C2F9D")  # ours (name match)
    sq_twist_right_trooper.place()

# The route to the arena: five groups, each in a thread of its own, placed when its player volume reports. Stand-ins (ours), as a way round a
# volume that never reports: the first group has a 45 s cap counted from the start of the hall phase (the party has reached the
# selection); every later group has a gate that opens 45 s after the previous group is placed AND dead. Nothing runs from the start of
# the mission. The twist's left and right troopers are place_twist(), above. Which volume goes with which squads is read from the names.
def begin_route():
    sc_route_twist.wake()
    sc_route_cave.wake()
    sc_route_hall.wake()
    sc_route_deck.wake()
    sc_route_ogre.wake()

script sc_route_twist():
    sleep_until_timeout(pt_twist.is_triggered(), 45)  # open value: ours, counted from the start of the hall phase
    sq_twist_trooper_a.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_trooper_a.place()
    sq_twist_trooper_b.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_trooper_b.place()
    sq_twist_trooper_c.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_trooper_c.place()
    sq_twist_trooper_d.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_trooper_d.place()
    sq_twist_trooper_e.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_trooper_e.place()
    sq_twist_knight_a.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_knight_a.place()
    sq_twist_knight_b.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_twist_knight_b.place()
    sleep_until(squads_dead([sq_twist_trooper_a, sq_twist_trooper_b, sq_twist_trooper_c, sq_twist_trooper_d, sq_twist_trooper_e, sq_twist_knight_a, sq_twist_knight_b], []))
    sleep(45)  # open value: ours, after the group is dead
    cave_open = true

script sc_route_cave():
    sleep_until(pt_cave.is_triggered() or cave_open)
    sq_cave_trooper_a.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_cave_trooper_a.place()
    sq_cave_trooper_b.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_cave_trooper_b.place()
    sq_cave_trooper_c.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_cave_trooper_c.place()
    sq_cave_thrall_a.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_cave_thrall_a.place()
    sq_cave_thrall_b.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_cave_thrall_b.place()
    sq_cave_thrall_c.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_cave_thrall_c.place()
    sq_cave_wizard.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_cave_wizard.set_task("0x8340F8D0")  # ours (name match)
    sq_cave_wizard.place()
    sleep_until(squads_dead([sq_cave_trooper_a, sq_cave_trooper_b, sq_cave_trooper_c, sq_cave_thrall_a, sq_cave_thrall_b, sq_cave_thrall_c, sq_cave_wizard], []))
    sleep(45)  # open value: ours, after the group is dead
    hall_open = true

script sc_route_hall():
    sleep_until(pt_hall.is_triggered() or hall_open)
    sq_hall_trooper_a.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_hall_trooper_a.place()
    sq_hall_trooper_b.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_hall_trooper_b.place()
    sq_hall_knight.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_hall_knight.set_task("0xAA91B2B0")  # ours (name match)
    sq_hall_knight.place()
    sq_hall_knight_cleaver.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_hall_knight_cleaver.set_task("0x503C94C3")  # ours (name match)
    sq_hall_knight_cleaver.place()
    sleep_until(squads_dead([sq_hall_trooper_a, sq_hall_trooper_b, sq_hall_knight, sq_hall_knight_cleaver], []))
    sleep(45)  # open value: ours, after the group is dead
    deck_open = true

script sc_route_deck():
    sleep_until(pt_deck.is_triggered() or deck_open)
    sq_deck_thrall_a.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_deck_thrall_a.place()
    sq_deck_thrall_b.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_deck_thrall_b.place()
    sleep_until(squads_dead([sq_deck_thrall_a, sq_deck_thrall_b], []))
    sleep(45)  # open value: ours, after the group is dead
    ogre_open = true

script sc_route_ogre():
    sleep_until(pt_deck_ogre.is_triggered() or ogre_open)
    sq_deck_ogre.set_objective(obj_selection_m7)  # ours (its tasks are named for these squads)
    sq_deck_ogre.set_task("0x768A7A88")  # ours (name match)
    sq_deck_ogre.place()
    sleep_until(squads_dead([sq_deck_ogre], []))

def begin_arena():
    sc_arena.wake()

# Stand-in (ours): the arena squads, then the oversoul, are the fight; the capture shows neither, and which actor is Crota is not in our data.
script sc_arena():
    sq_arena_a_wizard_a.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_wizard_a.place()
    sq_arena_a_wizard_b.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_wizard_b.place()
    sq_arena_a_wizard_c.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_wizard_c.place()
    sq_arena_a_wizard_d.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_wizard_d.place()
    sq_arena_a_knight_a.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_knight_a.place()
    sq_arena_a_knight_b.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_knight_b.place()
    sq_arena_a_knight_c.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_knight_c.place()
    sq_arena_a_knight_d.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_knight_d.place()
    sq_arena_a_thrall_a.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_thrall_a.place()
    sq_arena_a_thrall_b.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_thrall_b.place()
    sq_arena_a_thrall_c.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_thrall_c.place()
    sq_arena_a_thrall_d.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_thrall_d.place()
    sq_arena_a_trooper_a.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_trooper_a.place()
    sq_arena_a_trooper_b.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_trooper_b.place()
    sq_arena_a_trooper_c.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_trooper_c.place()
    sq_arena_a_trooper_d.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_a_trooper_d.place()
    sq_arena_minion_trooper_a.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_minion_trooper_a.place()
    sq_arena_minion_trooper_b.set_objective(obj_selection_m7_boss)  # ours (the boss room)
    sq_arena_minion_trooper_b.place()
    sleep_until(squads_dead([sq_arena_a_wizard_a, sq_arena_a_wizard_b, sq_arena_a_wizard_c, sq_arena_a_wizard_d, sq_arena_a_knight_a, sq_arena_a_knight_b, sq_arena_a_knight_c, sq_arena_a_knight_d, sq_arena_a_thrall_a, sq_arena_a_thrall_b, sq_arena_a_thrall_c, sq_arena_a_thrall_d, sq_arena_a_trooper_a, sq_arena_a_trooper_b, sq_arena_a_trooper_c, sq_arena_a_trooper_d, sq_arena_minion_trooper_a, sq_arena_minion_trooper_b], []))
    sp_specops_oversoul.place_oversoul()
    sc_thralls.wake()
    sp_specops_oversoul.wait_oversoul()
    arena_done = true

# Stand-in (ours): the Crota fight's three thrall spawns come one after the other while the soul stands; they are not waited on.
script sc_thralls():
    hive_crota_thrall_spawn_1.place_all()
    sleep(20)  # open value: ours
    hive_crota_thrall_spawn_2.place_all()
    sleep(20)  # open value: ours
    hive_crota_thrall_spawn_3.place_all()

def arena_cleared():
    return arena_done
