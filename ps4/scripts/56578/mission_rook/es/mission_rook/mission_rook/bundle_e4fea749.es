# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_rook\mission_rook\bundle_e4fea749.es
#
# The Ghost's lines of the block, with their cues, as helpers the phase calls. The bundle name is
# ours. The other four lines of the bundle (seq_hsm_rok_010_20, _30, _60 and _90) start from the
# recorded cues (tools/strike-gen/sequences.tsv).

@activity_bundle(0xe4fea749)
sequence seq_hsm_rok_010_40
sequence seq_hsm_rok_010_50
sequence seq_hsm_rok_010_70
sequence seq_hsm_rok_010_80
sequence seq_hsm_rok_010_20  # recorded sequences
sequence seq_hsm_rok_010_30  # recorded sequences
sequence seq_hsm_rok_010_60  # recorded sequences
sequence seq_hsm_rok_010_90  # recorded sequences

def place_group(squads):
    for sq in squads:
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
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

# The first nudge of the block's fight comes 24.9 s after the block is taken (recorded), the second
# after the first has ended (ours: nothing recorded shows it). Malok's fight: one line right on his
# music and the second 2.6 s in (recorded; the music's order is ours, as the fight begins). Each
# pair runs on its own thread: nothing in the phase waits on a line.
def begin_block_lines():
    sc_block_lines.wake()

script sc_block_lines():
    sleep(24.9)
    seq_hsm_rok_010_40.start()
    sleep_until(seq_hsm_rok_010_40.is_done())
    seq_hsm_rok_010_50.start()

def begin_malok_lines():
    sc_malok_lines.wake()

script sc_malok_lines():
    seq_hsm_rok_010_80.start()
    sleep(2.6)
    seq_hsm_rok_010_70.start()
