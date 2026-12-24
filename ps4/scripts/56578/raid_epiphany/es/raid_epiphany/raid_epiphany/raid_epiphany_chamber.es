# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_epiphany\raid_epiphany\raid_epiphany_chamber.es
#
# Golgoroth's maze: the encounter of chamber_phase, in bundle 784843709
# (fnv1("raid_epiphany_chamber")). Hive thrall and anchors on each side, the
# artifact guards, and two relic knights (the phase's mini-bosses); the sigil
# door opens when the thrall, the anchors and the relic knights are all dead
# (the bundle has one object monitor for each of those three groups). The
# light buckets, the bombs and the Taken are not written (README, open
# items). Authored from the row names; the order of the groups is ours.

@activity_bundle(0x2EC7C3BD)
objective obj_main
static_array<squad, 2> sq_thrall_left
static_array<squad, 2> sq_thrall_right
static_array<squad, 2> sq_artifact_guards
static_array<squad, 2> sq_anchor_left
static_array<squad, 2> sq_anchor_right
static_array<squad, 2> sq_relic_knight
object o_relic
object o_chamber_spell_controller
player_monitor pm_sigil
bool sigil_open = false
raid_epiphany_squadwait cw_0
raid_epiphany_squadwait cw_1
raid_epiphany_squadwait cw_2
raid_epiphany_squadwait cw_3
raid_epiphany_squadwait cw_4
raid_epiphany_squadwait cw_5
raid_epiphany_squadwait cw_6
raid_epiphany_squadwait cw_7
raid_epiphany_squadwait cw_8
raid_epiphany_squadwait cw_9
raid_epiphany_squadwait cw_10
raid_epiphany_squadwait cw_11

# The wait on a squad (ours, see raid_epiphany_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_thrall_left[0]:
        cw_0.mark()
    if sq == sq_thrall_left[1]:
        cw_1.mark()
    if sq == sq_thrall_right[0]:
        cw_2.mark()
    if sq == sq_thrall_right[1]:
        cw_3.mark()
    if sq == sq_anchor_left[0]:
        cw_4.mark()
    if sq == sq_anchor_left[1]:
        cw_5.mark()
    if sq == sq_anchor_right[0]:
        cw_6.mark()
    if sq == sq_anchor_right[1]:
        cw_7.mark()
    if sq == sq_relic_knight[0]:
        cw_8.mark()
    if sq == sq_relic_knight[1]:
        cw_9.mark()
    if sq == sq_artifact_guards[0]:
        cw_10.mark()
    if sq == sq_artifact_guards[1]:
        cw_11.mark()
    pass

def squad_gone(sq):
    if sq == sq_thrall_left[0]:
        return cw_0.gone(sq_thrall_left[0], "sq_thrall_left[0]", false, "")
    if sq == sq_thrall_left[1]:
        return cw_1.gone(sq_thrall_left[1], "sq_thrall_left[1]", false, "")
    if sq == sq_thrall_right[0]:
        return cw_2.gone(sq_thrall_right[0], "sq_thrall_right[0]", false, "")
    if sq == sq_thrall_right[1]:
        return cw_3.gone(sq_thrall_right[1], "sq_thrall_right[1]", false, "")
    if sq == sq_anchor_left[0]:
        return cw_4.gone(sq_anchor_left[0], "sq_anchor_left[0]", false, "")
    if sq == sq_anchor_left[1]:
        return cw_5.gone(sq_anchor_left[1], "sq_anchor_left[1]", false, "")
    if sq == sq_anchor_right[0]:
        return cw_6.gone(sq_anchor_right[0], "sq_anchor_right[0]", false, "")
    if sq == sq_anchor_right[1]:
        return cw_7.gone(sq_anchor_right[1], "sq_anchor_right[1]", false, "")
    if sq == sq_relic_knight[0]:
        return cw_8.gone(sq_relic_knight[0], "sq_relic_knight[0]", true, "a named boss with a kill step of its own")
    if sq == sq_relic_knight[1]:
        return cw_9.gone(sq_relic_knight[1], "sq_relic_knight[1]", true, "a named boss with a kill step of its own")
    if sq == sq_artifact_guards[0]:
        return cw_10.gone(sq_artifact_guards[0], "sq_artifact_guards[0]", false, "")
    if sq == sq_artifact_guards[1]:
        return cw_11.gone(sq_artifact_guards[1], "sq_artifact_guards[1]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_thrall_left[0], "sq_thrall_left[0]", false, "") or held
        held = cw_1.observe(sq_thrall_left[1], "sq_thrall_left[1]", false, "") or held
        held = cw_2.observe(sq_thrall_right[0], "sq_thrall_right[0]", false, "") or held
        held = cw_3.observe(sq_thrall_right[1], "sq_thrall_right[1]", false, "") or held
        held = cw_4.observe(sq_anchor_left[0], "sq_anchor_left[0]", false, "") or held
        held = cw_5.observe(sq_anchor_left[1], "sq_anchor_left[1]", false, "") or held
        held = cw_6.observe(sq_anchor_right[0], "sq_anchor_right[0]", false, "") or held
        held = cw_7.observe(sq_anchor_right[1], "sq_anchor_right[1]", false, "") or held
        held = cw_8.observe(sq_relic_knight[0], "sq_relic_knight[0]", true, "a named boss with a kill step of its own") or held
        held = cw_9.observe(sq_relic_knight[1], "sq_relic_knight[1]", true, "a named boss with a kill step of its own") or held
        held = cw_10.observe(sq_artifact_guards[0], "sq_artifact_guards[0]", false, "") or held
        held = cw_11.observe(sq_artifact_guards[1], "sq_artifact_guards[1]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("raid_epiphany: no squad report from the game yet in this world: waits hold")

@startup()
script ss_chamber():
    for group in [sq_thrall_left, sq_thrall_right, sq_artifact_guards, sq_anchor_left, sq_anchor_right, sq_relic_knight]:
        for sq in group:
            sq.set_objective(obj_main)

def begin():
    sc_chamber.wake()

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def thrall_dead():
    return group_dead(sq_thrall_left) and group_dead(sq_thrall_right)

def anchors_dead():
    return group_dead(sq_anchor_left) and group_dead(sq_anchor_right)

script sc_chamber():
    o_chamber_spell_controller.create()
    o_relic.create()
    for sq in sq_thrall_left:
        carry_mark(sq)
        sq.place()
    for sq in sq_thrall_right:
        carry_mark(sq)
        sq.place()
    for sq in sq_artifact_guards:
        carry_mark(sq)
        sq.place()
    sleep_until(thrall_dead())
    for sq in sq_anchor_left:
        carry_mark(sq)
        sq.place()
    for sq in sq_anchor_right:
        carry_mark(sq)
        sq.place()
    sleep_until(anchors_dead())
    # The mini-bosses stand when the party reaches the sigil.
    sleep_until(pm_sigil.test_any_inside())
    for sq in sq_relic_knight:
        carry_mark(sq)
        sq.place()
    sleep_until(group_dead(sq_relic_knight) and group_dead(sq_artifact_guards))
    sigil_open = true

def cleared():
    return sigil_open
