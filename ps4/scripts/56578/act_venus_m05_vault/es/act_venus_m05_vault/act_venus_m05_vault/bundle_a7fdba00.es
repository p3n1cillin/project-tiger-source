# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_venus_m05_vault\act_venus_m05_vault\bundle_a7fdba00.es
#
# The dialogue and music (the audio bundle 0xa7fdba00). The rows are started by the recorded cues,
# but for the computer's greeting in the vault, seq_vn05_020_s020. The recordings have it 2 s
# after the line before it has ended, which the client holds back until a player is in its place:
# our host does not know when that is. So it starts from the trigger of its own name,
# pt_vn05_020_s020, on the way in after that place. The trigger and its volume are content; that
# it is the line's cue is inferred; the moment it is armed is ours.

@activity_bundle(0xa7fdba00)
sequence seq_vn05_020_s020
trigger_volume tv_vn05_020_s020
player_trigger pt_vn05_020_s020 bind(tv_vn05_020_s020)
sequence seq_act_venus_m5_cue1_music  # recorded sequences
sequence seq_act_venus_m5_cue2_music  # recorded sequences
sequence seq_act_venus_m5_intro_music  # recorded sequences
sequence seq_act_venus_m5_outro_music  # recorded sequences
sequence seq_vn05_010_s010  # recorded sequences
sequence seq_vn05_010_s030  # recorded sequences
sequence seq_vn05_010_s050  # recorded sequences
sequence seq_vn05_010_s070  # recorded sequences
sequence seq_vn05_010_s080  # recorded sequences
sequence seq_vn05_020_s010  # recorded sequences
sequence seq_vn05_020_s030  # recorded sequences
sequence seq_vn05_020_s040  # recorded sequences
sequence seq_vn05_020_s050  # recorded sequences
sequence seq_vn05_020_s060  # recorded sequences
sequence seq_vn05_020_s070  # recorded sequences
sequence seq_vn05_020_s090  # recorded sequences
sequence seq_vn05_020_s100  # recorded sequences
sequence seq_vn05_020_s110  # recorded sequences
sequence seq_vn05_020_s125  # recorded sequences
sequence seq_vn05_020_s127  # recorded sequences
sequence seq_vn05_020_s130  # recorded sequences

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

def vault_line():
    pt_vn05_020_s020.reset()
    sc_vault_line.wake()

script sc_vault_line():
    sleep_until(pt_vn05_020_s020.is_triggered())
    seq_vn05_020_s020.start()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(seq_vn05_020_s020.is_done())
    sleep(1.1)
    seq_vn05_020_s030.cue_start()
# end of recorded sequences
