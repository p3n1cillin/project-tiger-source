# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_champion\arena_champion\arena_champion_sequences.es
#
# The sequences of Prison of Elders, in the bundle 0xabbe0f45 (no name found for it): the round,
# airlock, wave, faction, boss, twist, victory and treasure-room lines the phases start. Each has
# a start and a done call. The sequences carry their own durations (the rows hold them); the
# phases decide when each plays.

@activity_bundle(0xabbe0f45)
sequence music_cue
sequence seq_airlock
sequence seq_cabal
sequence seq_cabal_boss
sequence seq_defend_twist
sequence seq_destroy_twist
sequence seq_fallen
sequence seq_fallen_boss
sequence seq_hive
sequence seq_hive_boss
sequence seq_round_1
sequence seq_round_2
sequence seq_round_3
sequence seq_round_4
sequence seq_round_end
sequence seq_round_final
sequence seq_salutation
sequence seq_success
sequence seq_treasure_room
sequence seq_vex
sequence seq_vex_boss
sequence seq_victory
sequence seq_vip_twist
sequence seq_wave_start_cabal
sequence seq_wave_start_fallen
sequence seq_wave_start_hive
sequence seq_wave_start_vex

# Where the rounds have got to (ours). A hard wipe resets the phase and rebuilds the scripts that wrote since it started; this script has no thread of
# its own and writes no row of its own (the phase's thread starts the sequences), so what it remembers survives the reset, and the phase
# starts again at the round it was in.
int at = 0

def round_at():
    return at

def enter(n):
    at = n

int boss = 0
int room_order = 0
int room1 = 0
int room2 = 0
int room3 = 0
int room4 = 0
int task_order = 0
int task1 = 0
int task2 = 0
int task3 = 0

def choose():
    if boss == 0:
        room_order = mathlib.random_int_inclusive(1, 24)
        if room_order == 1:
            room1 = 1
            room2 = 2
            room3 = 3
            room4 = 4
        if room_order == 2:
            room1 = 1
            room2 = 2
            room3 = 4
            room4 = 3
        if room_order == 3:
            room1 = 1
            room2 = 3
            room3 = 2
            room4 = 4
        if room_order == 4:
            room1 = 1
            room2 = 3
            room3 = 4
            room4 = 2
        if room_order == 5:
            room1 = 1
            room2 = 4
            room3 = 2
            room4 = 3
        if room_order == 6:
            room1 = 1
            room2 = 4
            room3 = 3
            room4 = 2
        if room_order == 7:
            room1 = 2
            room2 = 1
            room3 = 3
            room4 = 4
        if room_order == 8:
            room1 = 2
            room2 = 1
            room3 = 4
            room4 = 3
        if room_order == 9:
            room1 = 2
            room2 = 3
            room3 = 1
            room4 = 4
        if room_order == 10:
            room1 = 2
            room2 = 3
            room3 = 4
            room4 = 1
        if room_order == 11:
            room1 = 2
            room2 = 4
            room3 = 1
            room4 = 3
        if room_order == 12:
            room1 = 2
            room2 = 4
            room3 = 3
            room4 = 1
        if room_order == 13:
            room1 = 3
            room2 = 1
            room3 = 2
            room4 = 4
        if room_order == 14:
            room1 = 3
            room2 = 1
            room3 = 4
            room4 = 2
        if room_order == 15:
            room1 = 3
            room2 = 2
            room3 = 1
            room4 = 4
        if room_order == 16:
            room1 = 3
            room2 = 2
            room3 = 4
            room4 = 1
        if room_order == 17:
            room1 = 3
            room2 = 4
            room3 = 1
            room4 = 2
        if room_order == 18:
            room1 = 3
            room2 = 4
            room3 = 2
            room4 = 1
        if room_order == 19:
            room1 = 4
            room2 = 1
            room3 = 2
            room4 = 3
        if room_order == 20:
            room1 = 4
            room2 = 1
            room3 = 3
            room4 = 2
        if room_order == 21:
            room1 = 4
            room2 = 2
            room3 = 1
            room4 = 3
        if room_order == 22:
            room1 = 4
            room2 = 2
            room3 = 3
            room4 = 1
        if room_order == 23:
            room1 = 4
            room2 = 3
            room3 = 1
            room4 = 2
        if room_order == 24:
            room1 = 4
            room2 = 3
            room3 = 2
            room4 = 1
        task_order = mathlib.random_int_inclusive(1, 6)
        if task_order == 1:
            task1 = 1
            task2 = 2
            task3 = 3
        if task_order == 2:
            task1 = 1
            task2 = 3
            task3 = 2
        if task_order == 3:
            task1 = 2
            task2 = 1
            task3 = 3
        if task_order == 4:
            task1 = 2
            task2 = 3
            task3 = 1
        if task_order == 5:
            task1 = 3
            task2 = 1
            task3 = 2
        if task_order == 6:
            task1 = 3
            task2 = 2
            task3 = 1
        boss = mathlib.random_int_inclusive(1, 4)

def start_music_cue():
    music_cue.start()

def done_music_cue():
    return music_cue.is_done()

def start_seq_airlock():
    seq_airlock.start()

def done_seq_airlock():
    return seq_airlock.is_done()

def start_seq_cabal():
    seq_cabal.start()

def done_seq_cabal():
    return seq_cabal.is_done()

def start_seq_cabal_boss():
    seq_cabal_boss.start()

def done_seq_cabal_boss():
    return seq_cabal_boss.is_done()

def start_seq_defend_twist():
    seq_defend_twist.start()

def done_seq_defend_twist():
    return seq_defend_twist.is_done()

def start_seq_destroy_twist():
    seq_destroy_twist.start()

def done_seq_destroy_twist():
    return seq_destroy_twist.is_done()

def start_seq_fallen():
    seq_fallen.start()

def done_seq_fallen():
    return seq_fallen.is_done()

def start_seq_fallen_boss():
    seq_fallen_boss.start()

def done_seq_fallen_boss():
    return seq_fallen_boss.is_done()

def start_seq_hive():
    seq_hive.start()

def done_seq_hive():
    return seq_hive.is_done()

def start_seq_hive_boss():
    seq_hive_boss.start()

def done_seq_hive_boss():
    return seq_hive_boss.is_done()

def start_seq_round_1():
    seq_round_1.start()

def done_seq_round_1():
    return seq_round_1.is_done()

def start_seq_round_2():
    seq_round_2.start()

def done_seq_round_2():
    return seq_round_2.is_done()

def start_seq_round_3():
    seq_round_3.start()

def done_seq_round_3():
    return seq_round_3.is_done()

def start_seq_round_4():
    seq_round_4.start()

def done_seq_round_4():
    return seq_round_4.is_done()

# every player's experience and reputation for the round that ends
def pay_round():
    seq_round_end.round_won(at)

def start_seq_round_end():
    seq_round_end.start()

def done_seq_round_end():
    return seq_round_end.is_done()

def start_seq_round_final():
    seq_round_final.start()

def done_seq_round_final():
    return seq_round_final.is_done()

def start_seq_salutation():
    seq_salutation.start()

def done_seq_salutation():
    return seq_salutation.is_done()

def start_seq_success():
    seq_success.start()

def done_seq_success():
    return seq_success.is_done()

def start_seq_treasure_room():
    seq_treasure_room.start()

def done_seq_treasure_room():
    return seq_treasure_room.is_done()

def start_seq_vex():
    seq_vex.start()

def done_seq_vex():
    return seq_vex.is_done()

def start_seq_vex_boss():
    seq_vex_boss.start()

def done_seq_vex_boss():
    return seq_vex_boss.is_done()

def start_seq_victory():
    seq_victory.start()

def done_seq_victory():
    return seq_victory.is_done()

def start_seq_vip_twist():
    seq_vip_twist.start()

def done_seq_vip_twist():
    return seq_vip_twist.is_done()

def start_seq_wave_start_cabal():
    seq_wave_start_cabal.start()

def done_seq_wave_start_cabal():
    return seq_wave_start_cabal.is_done()

def start_seq_wave_start_fallen():
    seq_wave_start_fallen.start()

def done_seq_wave_start_fallen():
    return seq_wave_start_fallen.is_done()

def start_seq_wave_start_hive():
    seq_wave_start_hive.start()

def done_seq_wave_start_hive():
    return seq_wave_start_hive.is_done()

def start_seq_wave_start_vex():
    seq_wave_start_vex.start()

def done_seq_wave_start_vex():
    return seq_wave_start_vex.is_done()
