# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\arena_angelfish\arena_angelfish\arena_angelfish_sequences.es
#
# The lines of the Challenge of the Elders, in the bundle 0xc21d6035 (no name found for it), and
# its weeks: which faction and which boss each round has. The 26 weeks are the client's own lists
# (tools/arena-gen/elder-weeks.tsv), in their order. In the original an unlock flag names the
# week, by the calendar in the client's content; the activity host reads that and says which it
# is. Without one (a lab run) it is one at random (ours).

@activity_bundle(0xc21d6035)
int week = -1
int round_at = 0
sequence seq_welcome
sequence seq_round_1
sequence seq_round_2
sequence seq_round_final
sequence seq_salutation
sequence seq_airlock
sequence seq_round_end
sequence seq_victory
sequence seq_fallen_boss
sequence seq_fallen_taken_boss
sequence seq_vex_boss
sequence seq_vex_taken_boss
sequence seq_hive_boss
sequence seq_hive_taken_boss
sequence seq_cabal_boss
sequence seq_cabal_taken_boss

def begin():
    if week < 0:
        week = seq_welcome.calendar_week()
        if week < 0 or week > 25:
            week = mathlib.random_int_inclusive(0, 25)
        print("arena_angelfish: week", week)

# The round the party was last in: one entered again after a wipe has no airlock.
def entered():
    return round_at

def enter(round):
    round_at = round

def of_round(round, a, b, c):
    if round == 1:
        return a
    if round == 2:
        return b
    return c

# 1 fallen, 2 vex, 3 hive, 4 cabal
def faction(round):
    if week == 0:
        return of_round(round, 2, 3, 1)
    if week == 1:
        return of_round(round, 3, 4, 2)
    if week == 2:
        return of_round(round, 1, 2, 3)
    if week == 3:
        return of_round(round, 2, 3, 4)
    if week == 4:
        return of_round(round, 4, 2, 1)
    if week == 5:
        return of_round(round, 3, 1, 2)
    if week == 6:
        return of_round(round, 4, 1, 3)
    if week == 7:
        return of_round(round, 2, 1, 4)
    if week == 8:
        return of_round(round, 3, 4, 1)
    if week == 9:
        return of_round(round, 1, 4, 2)
    if week == 10:
        return of_round(round, 4, 2, 3)
    if week == 11:
        return of_round(round, 3, 1, 4)
    if week == 12:
        return of_round(round, 3, 2, 1)
    if week == 13:
        return of_round(round, 1, 3, 2)
    if week == 14:
        return of_round(round, 4, 1, 3)
    if week == 15:
        return of_round(round, 1, 2, 4)
    if week == 16:
        return of_round(round, 2, 4, 3)
    if week == 17:
        return of_round(round, 1, 2, 4)
    if week == 18:
        return of_round(round, 3, 1, 2)
    if week == 19:
        return of_round(round, 4, 2, 2)
    if week == 20:
        return of_round(round, 1, 3, 4)
    if week == 21:
        return of_round(round, 2, 4, 3)
    if week == 22:
        return of_round(round, 4, 1, 2)
    if week == 23:
        return of_round(round, 3, 2, 4)
    if week == 24:
        return of_round(round, 1, 4, 2)
    if week == 25:
        return of_round(round, 3, 1, 3)
    return 0

def boss(round):
    if week == 0:
        return of_round(round, 1, 4, 5)
    if week == 1:
        return of_round(round, 2, 3, 6)
    if week == 2:
        return of_round(round, 2, 4, 5)
    if week == 3:
        return of_round(round, 1, 4, 6)
    if week == 4:
        return of_round(round, 1, 4, 6)
    if week == 5:
        return of_round(round, 1, 4, 5)
    if week == 6:
        return of_round(round, 2, 3, 6)
    if week == 7:
        return of_round(round, 2, 4, 5)
    if week == 8:
        return of_round(round, 2, 4, 5)
    if week == 9:
        return of_round(round, 2, 3, 6)
    if week == 10:
        return of_round(round, 2, 3, 5)
    if week == 11:
        return of_round(round, 2, 3, 6)
    if week == 12:
        return of_round(round, 1, 4, 6)
    if week == 13:
        return of_round(round, 2, 4, 5)
    if week == 14:
        return of_round(round, 2, 4, 6)
    if week == 15:
        return of_round(round, 1, 3, 5)
    if week == 16:
        return of_round(round, 1, 3, 5)
    if week == 17:
        return of_round(round, 2, 4, 6)
    if week == 18:
        return of_round(round, 2, 3, 6)
    if week == 19:
        return of_round(round, 2, 3, 6)
    if week == 20:
        return of_round(round, 1, 4, 5)
    if week == 21:
        return of_round(round, 2, 4, 6)
    if week == 22:
        return of_round(round, 1, 4, 5)
    if week == 23:
        return of_round(round, 1, 4, 6)
    if week == 24:
        return of_round(round, 1, 3, 5)
    if week == 25:
        return of_round(round, 1, 3, 6)
    return 0

def boss_line(faction, boss):
    taken = boss == 2 or boss == 4 or boss == 6  # inferred: every faction has two bosses and two lines, and the even one is the Taken
    if faction == 1 and taken:
        seq_fallen_taken_boss.start()
    if faction == 1 and not taken:
        seq_fallen_boss.start()
    if faction == 2 and taken:
        seq_vex_taken_boss.start()
    if faction == 2 and not taken:
        seq_vex_boss.start()
    if faction == 3 and taken:
        seq_hive_taken_boss.start()
    if faction == 3 and not taken:
        seq_hive_boss.start()
    if faction == 4 and taken:
        seq_cabal_taken_boss.start()
    if faction == 4 and not taken:
        seq_cabal_boss.start()

def play_welcome():
    seq_welcome.start()
    sleep_until_timeout(seq_welcome.is_done(), 30)  # open value: ours

def play_round_1():
    seq_round_1.start()
    sleep_until_timeout(seq_round_1.is_done(), 30)  # open value: ours

def play_round_2():
    seq_round_2.start()
    sleep_until_timeout(seq_round_2.is_done(), 30)  # open value: ours

def play_round_final():
    seq_round_final.start()
    sleep_until_timeout(seq_round_final.is_done(), 30)  # open value: ours

def play_salutation():
    seq_salutation.start()
    sleep_until_timeout(seq_salutation.is_done(), 30)  # open value: ours

def play_airlock():
    seq_airlock.start()
    sleep_until_timeout(seq_airlock.is_done(), 30)  # open value: ours

def play_round_end():
    seq_round_end.start()
    sleep_until_timeout(seq_round_end.is_done(), 30)  # open value: ours

def play_victory():
    seq_victory.start()
    sleep_until_timeout(seq_victory.is_done(), 30)  # open value: ours
