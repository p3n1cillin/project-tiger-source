# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\quest_nitrogen\quest_nitrogen\bundle_1e92ac86.es
#
# The lower garden: the bundle 0x1e92ac86 (slice set 104; no name found for it). How it goes is
# from a player guide (destinygamewiki.com, "Classified (Quest)", step 11): killing Vex angers the
# Groundskeeper, about 2% for a goblin and 7 to 10% for a Minotaur, of which many come later; who
# is too slow loses some of it; at 100% he appears, Minotaurs go on coming, and his death is the
# end. Dying costs nothing. Ours: that the praetorians are those Minotaurs, 8% for one, how many
# stand at once, from when there are more, how fast it drains, and that he stays once he is there
# (in the guide he leaves below 100%: then the mission could go back and forth without an end).
# Nobody has to kill any one squad: a fallen one makes room for the next of the 25. After 180 s in
# which nothing fell he comes anyway (ours), so that Vex nobody can reach hold nothing. Not
# written: the 25 sq_vip squads (one Minotaur each; no recording shows them arriving with the
# goblins and praetorians, and nothing says what they are for), the five reinforce spawners (no
# members: only the places the praetorians come in at), the squads' member rows, the monitor
# pm_lowergarden, the teleport point, the lowergarden location and the squad groups (the rows list
# no children), the firing areas and influencer sets.

@activity_bundle(0x1e92ac86)
bool boss_here = false
bool garden_done = false
static_array<squad, 25> sq_praetorians
squad sq_goblin0
squad sq_goblin5
squad sq_goblin10
squad sq_goblin15
squad sq_goblin20
squad sq_goblin1
squad sq_goblin6
squad sq_goblin11
squad sq_goblin16
squad sq_goblin21
squad sq_goblin2
squad sq_goblin7
squad sq_goblin12
squad sq_goblin17
squad sq_goblin22
squad sq_goblin3
squad sq_goblin8
squad sq_goblin13
squad sq_goblin18
squad sq_goblin23
squad sq_goblin4
squad sq_goblin9
squad sq_goblin14
squad sq_goblin19
squad sq_goblin24
squad sq_final_boss
objective ai_objective_nitrogen
object o_door_uppergarden_taken
int anger = 0  # percent
int quiet = 0  # seconds since the last Vex fell
quest_nitrogen_squadwait cw_0

def arm_squad(sq):
    sq.set_objective(ai_objective_nitrogen)

# The wait on a squad (ours, see quest_nitrogen_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_final_boss:
        cw_0.mark()
    pass

def squad_gone(sq):
    if sq == sq_final_boss:
        return cw_0.gone(sq_final_boss, "sq_final_boss", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_final_boss, "sq_final_boss", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("quest_nitrogen: no squad report from the game yet in this world: waits hold")

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        carry_mark(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            carry_mark(sq)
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

# stand-in (ours): opened when the area's objective starts; the trigger is not in the rows
def open_doors():
    o_door_uppergarden_taken.create()

def begin_garden():
    sc_garden.wake()

def anger_now():
    return anger

def garden_cleared():
    return garden_done

# One look a second at the squads that are out: what fell counts, and what still stands is returned. One the game has not shown after 60 s is
# taken back (ours). out: seconds since each was placed, 0: its place is free.
def look(squads, out, worth):
    standing = 0
    i = 0
    for sq in squads:
        if out[i] > 0:
            if sq.held_down(1):
                out[i] = 0
                quiet = 0
                anger = anger + worth
                if anger > 100:
                    anger = 100
            elif out[i] > 60 and not sq.was_reported_alive():
                out[i] = 0
                sq.remove()
            else:
                out[i] = out[i] + 1
                standing = standing + 1
        i = i + 1
    return standing

# The goblins' tasks are not set here: the host gives each the nearest. The sixth task of the objective, the one over the whole garden, is
# taken to be the praetorians' and the boss's (ours): without one they stand where they came in.
def send(squads, out, turn, roams):
    i = 0
    for sq in squads:
        if i == turn and out[i] == 0:
            if sq.was_reported_alive():
                sq.remove()  # it comes again: place() alone brings nobody a second time
            arm_squad(sq)
            if roams:
                sq.set_task("0x8AE2D549")
            carry_mark(sq)
            sq.place()
            out[i] = 1
        i = i + 1

# Every number here is ours but the 2, which is the guide's (see above).
script sc_vex():
    goblin_squads = [sq_goblin0, sq_goblin5, sq_goblin10, sq_goblin15, sq_goblin20, sq_goblin1, sq_goblin6, sq_goblin11, sq_goblin16, sq_goblin21, sq_goblin2, sq_goblin7, sq_goblin12, sq_goblin17, sq_goblin22, sq_goblin3, sq_goblin8, sq_goblin13, sq_goblin18, sq_goblin23, sq_goblin4, sq_goblin9, sq_goblin14, sq_goblin19, sq_goblin24]
    goblin_out = []
    praetorian_out = []
    for i in range(0, 25):
        goblin_out[i] = 0
        praetorian_out[i] = 0
    turn = 0
    while true:
        sleep(1)
        quiet = quiet + 1
        goblins = look(goblin_squads, goblin_out, 2)
        praetorians = look(sq_praetorians, praetorian_out, 8)
        if not boss_here and quiet >= 180:
            print("quest_nitrogen: no Vex fell for 180 s, the Groundskeeper comes")
            anger = 100
        elif not boss_here and quiet >= 10 and quiet % 5 == 0 and anger > 0 and anger < 100:
            anger = anger - 1
        most_goblins = 10
        most_praetorians = 2
        if anger >= 40:
            most_praetorians = 5
        if boss_here:
            most_goblins = 5
        if goblins < most_goblins:
            send(goblin_squads, goblin_out, turn, false)
        if praetorians < most_praetorians:
            send(sq_praetorians, praetorian_out, turn, true)
        turn = (turn + 1) % 25

script sc_garden():
    sc_vex.wake()
    sleep_until(anger >= 100)
    boss_here = true
    arm_squad(sq_final_boss)
    sq_final_boss.set_task("0x8AE2D549")
    carry_mark(sq_final_boss)
    sq_final_boss.place()
    sleep_until(squads_dead([sq_final_boss], []))
    sc_vex.kill()
    garden_done = true

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_praetorians[0].area_entered()
