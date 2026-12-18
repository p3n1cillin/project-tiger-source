# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_touchdown\mission_touchdown\bundle_0c6ea3a4.es
#
# The assault: the encounter of phase_touchdown_goto_breech and phase_touchdown_secure_breech, in
# the bundle 0x0c6ea3a4 (no name found for it). Written (the 56578 reference script's values,
# order and waits): the Cabal and Hive squads of the breech, the assault, the link's flag, the
# counterattack with the goliath and the stern door. Not written: the cutters and the goliath's
# pilots, the kickoff and approach triggers, the dustoff cinematic and the heavy caches. Authored
# from the row names.

@activity_bundle(0x0c6ea3a4)
bool assault_done = false
objective assault_objective
squad cabal_w1s1_squad
squad cabal_w1s2_squad
squad cabal_w1s3_squad
squad cabal_w1s4_squad
squad cabal_w2s1_squad
squad cabal_w2s2_squad
squad cabal_w2s3_squad
squad cabal_w2s4_squad
squad hive_intro_squad
squad hive_w1s1_squad
squad hive_w1s2_squad
squad hive_w2s1_squad
squad hive_w3s2_squad
squad hive_w3s3_squad
squad hive_w3s4_squad
squad goliath_squad
object door_stern
object flag
object playership_target
mission_touchdown_squadwait cw_0

# The wait on a squad (ours, see mission_touchdown_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == goliath_squad:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == goliath_squad:
        return cw_0.gone(goliath_squad, "goliath_squad", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(goliath_squad, "goliath_squad", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_touchdown: no squad report from the game yet in this world: waits hold")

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
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def arrays_dead(groups):
    ok = true
    for group in groups:
        for sq in group:
            if not squad_gone(sq):
                ok = false
    return ok

def squads_dead(squads, groups):
    a = group_dead(squads)
    b = arrays_dead(groups)
    return a and b

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

# The first Cabal and Hive squads stand at the breech as the phase begins, each with its task (the 56578 reference script's values and order); the stern door is
# ajar. ours: every squad is pointed at the assault's objective here, and the cutters' flight, the goliath's own entry and the heavy caches are not written.
def begin_breech():
    for sq in [cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad, cabal_w1s4_squad, cabal_w2s1_squad, cabal_w2s2_squad, cabal_w2s3_squad, cabal_w2s4_squad, hive_intro_squad, hive_w1s1_squad, hive_w1s2_squad, hive_w2s1_squad, hive_w3s2_squad, hive_w3s3_squad, hive_w3s4_squad, goliath_squad]:
        sq.set_objective(assault_objective)
    door_stern.create()
    door_stern.set_device_position(0.4)
    for sq in [hive_intro_squad, hive_w1s1_squad, hive_w1s2_squad]:
        sq.set_task("0x44E90289")
        carry_mark(sq)
        sq.place()
    for sq in [cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad]:
        sq.set_task("0xE5135CA6")
        carry_mark(sq)
        sq.place()
    cabal_w1s4_squad.set_task("0xF420502A")
    cabal_w1s4_squad.place()

# the assault begins: the first squads go for the party
def begin_assault():
    for sq in [hive_intro_squad, hive_w1s1_squad, hive_w1s2_squad]:
        sq.set_task("0x091F7F8C")
    for sq in [cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad]:
        sq.set_task("0x5AAD454A")

def link_deployed():
    sc_flag_up.wake()

script sc_flag_up():
    sleep(1)
    flag.create()
    sleep(4)
    hive_w2s1_squad.set_task("0xF42F359B")
    hive_w2s1_squad.place()

# the counterattack: the first squads change task, the goliath comes in and the stern door opens, the second Cabal wave follows, then the playership's marker
# comes and goes, and the Hive's third wave arrives; the objective is done when the goliath is dead
def begin_counterattack():
    sc_counterattack.wake()

script sc_counterattack():
    for sq in [hive_w1s1_squad, hive_w1s2_squad]:
        sq.set_task("0xFAAE66F7")
    for sq in [cabal_w1s1_squad, cabal_w1s2_squad, cabal_w1s3_squad]:
        sq.set_task("0xD09F3EB8")
    goliath_squad.set_task("0x56BE3A40")
    carry_mark(goliath_squad)
    goliath_squad.place()
    door_stern.set_device_position(1)
    sleep(1)
    for sq in [cabal_w2s1_squad, cabal_w2s2_squad, cabal_w2s3_squad]:
        sq.set_task("0xD09F3EB8")
        carry_mark(sq)
        sq.place()
    sleep(8)
    playership_target.create()
    sleep(5)
    playership_target.delete_object()
    sleep(14)
    hive_w3s3_squad.set_task("0x574867BF")
    hive_w3s3_squad.place()
    hive_w3s4_squad.set_task("0x574867BF")
    hive_w3s4_squad.place()
    cabal_w2s4_squad.set_task("0xF420502A")
    cabal_w2s4_squad.place()
    sleep(19)
    hive_w3s2_squad.set_task("0xFAAE66F7")
    hive_w3s2_squad.place()
    sleep(1)
    hive_w3s4_squad.set_task("0xC6E18C7D")
    sleep_until(squads_dead([goliath_squad], []))
    assault_done = true

def assault_cleared():
    return assault_done
