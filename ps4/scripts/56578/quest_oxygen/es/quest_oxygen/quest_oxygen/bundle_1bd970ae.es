# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_oxygen\quest_oxygen\bundle_1bd970ae.es
#
# A New Den (256). Phase and wave order are ours, inferred from 56578 names and slice membership.
# Fight the outer boss and then the gatehouse's two groups. The dropships are not scripted. The
# gatehouse (slice set 72): the prefabs quest_encounter_skirmish00 and wave01, one after the other
# (ours, by their numbers). Not written: the enemies' objective.

@activity_bundle(0x1bd970ae)
bool attack_done = false
quest_oxygen_gate_skirmish00 quest_encounter_skirmish00
quest_oxygen_gate_wave01 quest_encounter_wave01
encounter_handle bundle_38520963  # recorded sequences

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

def begin_attack():
    sc_attack.wake()

script sc_attack():
    quest_encounter_skirmish00.place_all()
    sleep_until(quest_encounter_skirmish00.dead())
    quest_encounter_wave01.place_all()
    sleep_until(quest_encounter_wave01.dead())
    attack_done = true

def attack_cleared():
    return attack_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return quest_encounter_skirmish00.secondary_squads[0].area_entered()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(quest_encounter_wave01.primary_squads[1].was_reported_alive())
    sleep_until(quest_encounter_wave01.primary_squads[1].alive_count() == 0)
    sleep(1.2)
    bundle_38520963.msm_oxy_070_010_seq.cue_start()
# end of recorded sequences
