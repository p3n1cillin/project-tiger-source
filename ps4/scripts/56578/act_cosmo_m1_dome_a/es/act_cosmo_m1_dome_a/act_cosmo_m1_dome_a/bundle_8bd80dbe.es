# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_cosmo_m1_dome_a\act_cosmo_m1_dome_a\bundle_8bd80dbe.es
#
# The sequence bundle 0x8bd80dbe (no name found for it): the Ghost's lines and the music. Written:
# the lines and the music the 56578 reference script starts as soon as the party is ready
# (seq_d_o1_s018, seq_d_o1_s02, seq_d_o2_s015, seq_d_o2_s04, the music intro seq_m_intro and the
# music cue seq_m_cue1 with switch mask 3), in its order. The first phase calls the methods that
# start and stop the others the reference's mission starts and stops (the first line, the door
# line and the scan line, the basement line); the Hive encounter calls the music mask steps (7,
# then 15), the basement arrival line (seq_d_o3_s01), the wizard line (seq_d_o3_s016) and the
# upper-floor line (seq_d_o3_s05) on the point triggers the reference uses; the last phase starts
# the outro (seq_m_outro) on the far-side trigger; the second phase stops the basement line, the
# wizard line and the music cue when the wizard is dead. The stop and switch-mask calls are made
# as the reference makes them; the activity host does not send them to the client yet. The trigger
# pt_d_o3_s016_start is this bundle's own: the reference does not use it, the wizard line also
# starts on it (open: which trigger the retail game fires). Not written: seq_d_o3_s05_alt and the
# cue's three alternates.

@activity_bundle(0x8bd80dbe)
sequence seq_d_o1_s015
sequence seq_d_o1_s018
sequence seq_d_o1_s02
sequence seq_d_o2_s015
sequence seq_d_o2_s02
sequence seq_d_o2_s03
sequence seq_d_o2_s04
sequence seq_d_o3_s01
sequence seq_d_o3_s012
sequence seq_d_o3_s016
sequence seq_d_o3_s05
sequence seq_m_intro
sequence seq_m_cue1
sequence seq_m_outro
trigger_volume tv_d_o3_s016_start
player_trigger pt_d_o3_s016_start bind(tv_d_o3_s016_start)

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

def begin_lines():
    seq_d_o1_s018.start()
    seq_d_o1_s02.start()
    seq_d_o2_s015.start()
    seq_d_o2_s04.start()
    seq_m_intro.start()
    seq_m_cue1.start()
    seq_m_cue1.set_switch_mask(3)

def first_line():
    sc_ghost_opening.wake()

script sc_ghost_opening():
    sleep(1.3)  # the 56578 reference script's timing
    seq_d_o1_s015.start()

# the line that sends the player to the door, then the scan line once it is done, waiting at most 30 s
# (the 56578 reference script's timeout)
def door_line():
    seq_d_o2_s02.start()
    sc_door_followup.wake()

script sc_door_followup():
    sleep_until_timeout(seq_d_o2_s02.is_done(), 30)
    seq_d_o2_s03.start()

def stop_early_lines():
    seq_d_o1_s018.stop()
    seq_d_o1_s02.stop()
    seq_d_o2_s015.stop()

def basement_line():
    seq_d_o3_s01.stop()
    seq_d_o3_s012.start()

def music_mask(mask):
    seq_m_cue1.set_switch_mask(mask)

def basement_arrival_line():
    seq_d_o3_s01.start()

def wizard_line():
    seq_d_o3_s016.start()

def wizard_line_trigger_reached():
    return pt_d_o3_s016_start.is_triggered()

def upper_line():
    seq_d_o3_s05.start()

def outro():
    seq_m_outro.start()

def stop_upper_lines():
    seq_d_o3_s012.stop()
    seq_d_o3_s016.stop()
    seq_m_cue1.stop()
