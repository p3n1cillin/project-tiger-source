# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_souvenir\mission_souvenir\bundle_2879c98c.es
#
# Eris's lines (slice sets 0, 16 and 32; no name found for it), in the order and on the clock of
# Project Golden Age's recording of the original. Not written: the lines 040, 070 and 080, which
# that run never plays, and the music.

@activity_bundle(0x2879c98c)
sequence mnm_svr_010_020_sequence
sequence mnm_svr_010_030_sequence
sequence mnm_svr_010_050_sequence
sequence mnm_svr_010_055_sequence
sequence mnm_svr_010_060_sequence
sequence mnm_svr_010_090_sequence
sequence mnm_svr_010_100_sequence
sequence mnm_svr_010_110_sequence
sequence mnm_svr_010_120_sequence
sequence mnm_svr_010_130_sequence
sequence mnm_svr_010_135_sequence
sequence mnm_svr_010_137_sequence
sequence mnm_svr_010_140_sequence
sequence mnm_svr_010_150_sequence
sequence mnm_svr_010_160_sequence
sequence mnm_svr_010_170_sequence
sequence mnm_svr_010_180_sequence
sequence mnm_svr_010_181_sequence
sequence mnm_svr_010_182_sequence
sequence mnm_svr_010_183_sequence
sequence mnm_svr_010_190_sequence
sequence mnm_svr_010_200_sequence
sequence mnm_svr_010_220_sequence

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

def crossing():
    mnm_svr_010_030_sequence.cue_start()
    sc_crossing.wake()

script sc_crossing():
    sleep(2.6)
    mnm_svr_010_020_sequence.cue_start()

def crossing_over():
    mnm_svr_010_030_sequence.cue_stop()

def arrival():
    mnm_svr_010_050_sequence.cue_start()
    sc_arrival.wake()

script sc_arrival():
    sleep(3.2)
    mnm_svr_010_055_sequence.cue_start()

def get_key():
    mnm_svr_010_060_sequence.cue_start()
    mnm_svr_010_090_sequence.cue_start()

def key_taken():
    mnm_svr_010_060_sequence.cue_stop()
    mnm_svr_010_090_sequence.cue_stop()
    mnm_svr_010_100_sequence.cue_start()

def bridge_up():
    sc_bridge_up.wake()

script sc_bridge_up():
    sleep(4)
    mnm_svr_010_110_sequence.cue_start()
    mnm_svr_010_130_sequence.cue_start()
    mnm_svr_010_135_sequence.cue_start()

def gate_open():
    sc_gate_open.wake()

script sc_gate_open():
    sleep(2.3)
    mnm_svr_010_120_sequence.cue_start()

def funeral_ahead():
    mnm_svr_010_130_sequence.cue_stop()
    mnm_svr_010_135_sequence.cue_stop()
    mnm_svr_010_137_sequence.cue_start()

def funeral():
    mnm_svr_010_140_sequence.cue_start()
    sc_funeral_lines.wake()

script sc_funeral_lines():
    sleep_until_timeout(mnm_svr_010_140_sequence.is_done(), 10)
    mnm_svr_010_150_sequence.cue_start()

def essence_taken():
    sc_funeral_lines.kill()
    mnm_svr_010_150_sequence.cue_stop()
    mnm_svr_010_160_sequence.cue_start()

def last_fight():
    sc_fight_lines.wake()

script sc_fight_lines():
    mnm_svr_010_170_sequence.cue_start()
    sleep_until_timeout(mnm_svr_010_170_sequence.is_done(), 16)
    mnm_svr_010_180_sequence.cue_start()
    sleep_until_timeout(mnm_svr_010_180_sequence.is_done(), 4)
    mnm_svr_010_181_sequence.cue_start()
    sleep_until_timeout(mnm_svr_010_181_sequence.is_done(), 5)
    mnm_svr_010_182_sequence.cue_start()
    sleep(51)
    mnm_svr_010_183_sequence.cue_start()

def survived():
    sc_fight_lines.kill()
    mnm_svr_010_190_sequence.cue_start()

def home():
    mnm_svr_010_200_sequence.cue_start()
    sc_home.wake()

script sc_home():
    sleep_until_timeout(mnm_svr_010_200_sequence.is_done(), 20)
    mnm_svr_010_220_sequence.cue_start()
