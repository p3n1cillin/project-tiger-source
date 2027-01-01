# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_goldfish\arena_goldfish\arena_goldfish_sequences.es
#
# The lines of Prison of Elders: Taken, in the bundle 0x272e6466 (no name found for it), and what
# a run has drawn: the faction of each round (1 fallen, 2 vex, 3 hive, 4 cabal), the twists of the
# second to the fourth (1 destroy, 2 defend, 3 vip) and the boss's. The client's option list for
# this activity names none of it, so the draw is ours: each faction once, each twist once, any
# boss.

@activity_bundle(0x272e6466)
int first = -1
int step = 1
int first_twist = 0
int twist_step = 1
int boss_of = 1
int round_at = 0
sequence seq_welcome
sequence seq_round_1
sequence seq_round_2
sequence seq_round_3
sequence seq_round_4
sequence seq_round_final
sequence seq_round_end
sequence seq_salutation
sequence seq_airlock
sequence seq_victory
sequence seq_treasure_room
sequence seq_success
sequence seq_destroy_twist
sequence seq_defend_twist
sequence seq_vip_twist
sequence seq_fallen
sequence seq_wave_start_fallen
sequence seq_fallen_boss
sequence seq_vex
sequence seq_wave_start_vex
sequence seq_vex_boss
sequence seq_hive
sequence seq_wave_start_hive
sequence seq_hive_boss
sequence seq_cabal
sequence seq_wave_start_cabal
sequence seq_cabal_boss

def begin():
    if first >= 0:
        return
    first = mathlib.random_int_inclusive(0, 3)
    step = 1 + 2 * mathlib.random_int_inclusive(0, 1)
    first_twist = mathlib.random_int_inclusive(0, 2)
    twist_step = mathlib.random_int_inclusive(1, 2)
    boss_of = mathlib.random_int_inclusive(1, 4)

# The round the party was last in: a hard wipe starts it again.
def entered():
    return round_at

def enter(round):
    round_at = round

# every player's experience and reputation for the round that ends, as in the Prison of Elders
def pay_round():
    seq_round_end.round_won(round_at)

def faction(round):
    if round == 5:
        return boss_of
    return (first + step * round) % 4 + 1

# 0: none, in the first round and the boss's
def twist(round):
    if round == 1 or round == 5:
        return 0
    return (first_twist + twist_step * round) % 3 + 1

def say_faction(which):
    if which == 1:
        seq_fallen.start()
    if which == 2:
        seq_vex.start()
    if which == 3:
        seq_hive.start()
    if which == 4:
        seq_cabal.start()
    sleep(5)  # their length, as the rows have it

def say_wave_start(which):
    if which == 1:
        seq_wave_start_fallen.start()
    if which == 2:
        seq_wave_start_vex.start()
    if which == 3:
        seq_wave_start_hive.start()
    if which == 4:
        seq_wave_start_cabal.start()

def say_boss(which):
    if which == 1:
        seq_fallen_boss.start()
    if which == 2:
        seq_vex_boss.start()
    if which == 3:
        seq_hive_boss.start()
    if which == 4:
        seq_cabal_boss.start()

def say_twist(which):
    if which == 1:
        seq_destroy_twist.start()
    if which == 2:
        seq_defend_twist.start()
    if which == 3:
        seq_vip_twist.start()

def say_success():
    seq_success.start()

def say_treasure_room():
    seq_treasure_room.start()

def play_round(round):
    if round == 1:
        seq_round_1.start()
    if round == 2:
        seq_round_2.start()
    if round == 3:
        seq_round_3.start()
    if round == 4:
        seq_round_4.start()
    if round == 5:
        seq_round_final.start()
    sleep(4.5)  # the longest of them, as the rows have it

def say_airlock():
    seq_airlock.start()

def say_round_end():
    seq_round_end.start()

def round_end_said():
    return seq_round_end.is_done()

def play_welcome():
    seq_welcome.start()
    sleep_until_timeout(seq_welcome.is_done(), 30)  # open value: ours

def play_salutation():
    seq_salutation.start()
    sleep_until_timeout(seq_salutation.is_done(), 30)  # open value: ours

def play_victory():
    seq_victory.start()
    sleep_until_timeout(seq_victory.is_done(), 30)  # open value: ours
