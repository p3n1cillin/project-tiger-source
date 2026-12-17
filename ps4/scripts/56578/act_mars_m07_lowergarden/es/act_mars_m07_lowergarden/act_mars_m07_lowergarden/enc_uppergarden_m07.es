# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m07_lowergarden\act_mars_m07_lowergarden\enc_uppergarden_m07.es
#
# The upper garden: the bundle enc_uppergarden_m07 (slice set 200). Written: the squads one run of
# the live capture shows activate on the entry to 200, in that order (the overlook's hobgoblin;
# the gulch's cyclops, the landing's harpies and the gulch goblins; the overlook goblin and the
# pit's goblins; the boss with its cloud; the pit's last goblins; the stairs; the bottom), and the
# four triggers (pt_gulch, pt_pit, pt_stair, pt_bottom, each behind a volume; read from the names,
# ours). Written besides: the door to the lower garden (o_door_lowergarden), created shut as the
# upper garden begins and set to device position 1 1 s after the boss is dead (the 56578 reference
# script's value and timing). Not written: the squads that never changed in that run (the gulch
# minotaur, the pit hobgoblins), the members, the kill volumes and nav points.

@activity_bundle("enc_uppergarden_m07")
bool upper_done = false
bool boss_placed = false
bool pit_door_done = false
object o_door_lowergarden
trigger_volume tv_gulch
player_trigger pt_gulch bind(tv_gulch)
trigger_volume tv_pit
player_trigger pt_pit bind(tv_pit)
trigger_volume tv_stair
player_trigger pt_stair bind(tv_stair)
trigger_volume tv_bottom
player_trigger pt_bottom bind(tv_bottom)
squad sq_boss
squad sq_overlook_hobgoblin
squad sq_gulch_cyclops
squad sq_cloud_gulch_cyclops
squad sq_landing_harpy_a
squad sq_landing_harpy_b
squad sq_landing_harpy_c
squad sq_gulch_goblin_a_a
squad sq_gulch_goblin_a_b
squad sq_cloud_gulch
squad sq_gulch_goblin_b_a
squad sq_overlook_goblin
squad sq_pit_goblin_a
squad sq_pit_goblin_b
squad sq_cloud_boss
squad sq_pit_goblin_c
squad sq_stair_goblin
squad sq_stair_hobgoblin_a
squad sq_stair_hobgoblin_b
squad sq_bottom_minotaur
squad sq_bottom_harpy_a
squad sq_bottom_harpy_b
act_mars_m07_lowergarden_squadwait cw_0
act_mars_m07_lowergarden_squadwait cw_1
act_mars_m07_lowergarden_squadwait cw_2
act_mars_m07_lowergarden_squadwait cw_3
act_mars_m07_lowergarden_squadwait cw_4
act_mars_m07_lowergarden_squadwait cw_5
act_mars_m07_lowergarden_squadwait cw_6
act_mars_m07_lowergarden_squadwait cw_7
act_mars_m07_lowergarden_squadwait cw_8
act_mars_m07_lowergarden_squadwait cw_9
act_mars_m07_lowergarden_squadwait cw_10
act_mars_m07_lowergarden_squadwait cw_11
act_mars_m07_lowergarden_squadwait cw_12
act_mars_m07_lowergarden_squadwait cw_13
act_mars_m07_lowergarden_squadwait cw_14
act_mars_m07_lowergarden_squadwait cw_15
act_mars_m07_lowergarden_squadwait cw_16
act_mars_m07_lowergarden_squadwait cw_17
act_mars_m07_lowergarden_squadwait cw_18
act_mars_m07_lowergarden_squadwait cw_19
act_mars_m07_lowergarden_squadwait cw_20
act_mars_m07_lowergarden_squadwait cw_21

# The wait on a squad (ours, see act_mars_m07_lowergarden_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_boss:
        cw_0.mark()
    if sq == sq_overlook_hobgoblin:
        cw_1.mark()
    if sq == sq_gulch_cyclops:
        cw_2.mark()
    if sq == sq_cloud_gulch_cyclops:
        cw_3.mark()
    if sq == sq_landing_harpy_a:
        cw_4.mark()
    if sq == sq_landing_harpy_b:
        cw_5.mark()
    if sq == sq_landing_harpy_c:
        cw_6.mark()
    if sq == sq_gulch_goblin_a_a:
        cw_7.mark()
    if sq == sq_gulch_goblin_a_b:
        cw_8.mark()
    if sq == sq_cloud_gulch:
        cw_9.mark()
    if sq == sq_gulch_goblin_b_a:
        cw_10.mark()
    if sq == sq_overlook_goblin:
        cw_11.mark()
    if sq == sq_pit_goblin_a:
        cw_12.mark()
    if sq == sq_pit_goblin_b:
        cw_13.mark()
    if sq == sq_cloud_boss:
        cw_14.mark()
    if sq == sq_pit_goblin_c:
        cw_15.mark()
    if sq == sq_stair_goblin:
        cw_16.mark()
    if sq == sq_stair_hobgoblin_a:
        cw_17.mark()
    if sq == sq_stair_hobgoblin_b:
        cw_18.mark()
    if sq == sq_bottom_minotaur:
        cw_19.mark()
    if sq == sq_bottom_harpy_a:
        cw_20.mark()
    if sq == sq_bottom_harpy_b:
        cw_21.mark()
    pass

def squad_gone(sq):
    if sq == sq_boss:
        return cw_0.gone(sq_boss, "sq_boss", true, "a boss")
    if sq == sq_overlook_hobgoblin:
        return cw_1.gone(sq_overlook_hobgoblin, "sq_overlook_hobgoblin", false, "")
    if sq == sq_gulch_cyclops:
        return cw_2.gone(sq_gulch_cyclops, "sq_gulch_cyclops", false, "")
    if sq == sq_cloud_gulch_cyclops:
        return cw_3.gone(sq_cloud_gulch_cyclops, "sq_cloud_gulch_cyclops", false, "")
    if sq == sq_landing_harpy_a:
        return cw_4.gone(sq_landing_harpy_a, "sq_landing_harpy_a", false, "")
    if sq == sq_landing_harpy_b:
        return cw_5.gone(sq_landing_harpy_b, "sq_landing_harpy_b", false, "")
    if sq == sq_landing_harpy_c:
        return cw_6.gone(sq_landing_harpy_c, "sq_landing_harpy_c", false, "")
    if sq == sq_gulch_goblin_a_a:
        return cw_7.gone(sq_gulch_goblin_a_a, "sq_gulch_goblin_a_a", false, "")
    if sq == sq_gulch_goblin_a_b:
        return cw_8.gone(sq_gulch_goblin_a_b, "sq_gulch_goblin_a_b", false, "")
    if sq == sq_cloud_gulch:
        return cw_9.skip("sq_cloud_gulch")
    if sq == sq_gulch_goblin_b_a:
        return cw_10.gone(sq_gulch_goblin_b_a, "sq_gulch_goblin_b_a", false, "")
    if sq == sq_overlook_goblin:
        return cw_11.gone(sq_overlook_goblin, "sq_overlook_goblin", false, "")
    if sq == sq_pit_goblin_a:
        return cw_12.gone(sq_pit_goblin_a, "sq_pit_goblin_a", false, "")
    if sq == sq_pit_goblin_b:
        return cw_13.gone(sq_pit_goblin_b, "sq_pit_goblin_b", false, "")
    if sq == sq_cloud_boss:
        return cw_14.gone(sq_cloud_boss, "sq_cloud_boss", false, "")
    if sq == sq_pit_goblin_c:
        return cw_15.gone(sq_pit_goblin_c, "sq_pit_goblin_c", false, "")
    if sq == sq_stair_goblin:
        return cw_16.gone(sq_stair_goblin, "sq_stair_goblin", false, "")
    if sq == sq_stair_hobgoblin_a:
        return cw_17.gone(sq_stair_hobgoblin_a, "sq_stair_hobgoblin_a", false, "")
    if sq == sq_stair_hobgoblin_b:
        return cw_18.gone(sq_stair_hobgoblin_b, "sq_stair_hobgoblin_b", false, "")
    if sq == sq_bottom_minotaur:
        return cw_19.gone(sq_bottom_minotaur, "sq_bottom_minotaur", false, "")
    if sq == sq_bottom_harpy_a:
        return cw_20.gone(sq_bottom_harpy_a, "sq_bottom_harpy_a", false, "")
    if sq == sq_bottom_harpy_b:
        return cw_21.gone(sq_bottom_harpy_b, "sq_bottom_harpy_b", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_boss, "sq_boss", true, "a boss") or held
        held = cw_1.observe(sq_overlook_hobgoblin, "sq_overlook_hobgoblin", false, "") or held
        held = cw_2.observe(sq_gulch_cyclops, "sq_gulch_cyclops", false, "") or held
        held = cw_3.observe(sq_cloud_gulch_cyclops, "sq_cloud_gulch_cyclops", false, "") or held
        held = cw_4.observe(sq_landing_harpy_a, "sq_landing_harpy_a", false, "") or held
        held = cw_5.observe(sq_landing_harpy_b, "sq_landing_harpy_b", false, "") or held
        held = cw_6.observe(sq_landing_harpy_c, "sq_landing_harpy_c", false, "") or held
        held = cw_7.observe(sq_gulch_goblin_a_a, "sq_gulch_goblin_a_a", false, "") or held
        held = cw_8.observe(sq_gulch_goblin_a_b, "sq_gulch_goblin_a_b", false, "") or held
        held = cw_10.observe(sq_gulch_goblin_b_a, "sq_gulch_goblin_b_a", false, "") or held
        held = cw_11.observe(sq_overlook_goblin, "sq_overlook_goblin", false, "") or held
        held = cw_12.observe(sq_pit_goblin_a, "sq_pit_goblin_a", false, "") or held
        held = cw_13.observe(sq_pit_goblin_b, "sq_pit_goblin_b", false, "") or held
        held = cw_14.observe(sq_cloud_boss, "sq_cloud_boss", false, "") or held
        held = cw_15.observe(sq_pit_goblin_c, "sq_pit_goblin_c", false, "") or held
        held = cw_16.observe(sq_stair_goblin, "sq_stair_goblin", false, "") or held
        held = cw_17.observe(sq_stair_hobgoblin_a, "sq_stair_hobgoblin_a", false, "") or held
        held = cw_18.observe(sq_stair_hobgoblin_b, "sq_stair_hobgoblin_b", false, "") or held
        held = cw_19.observe(sq_bottom_minotaur, "sq_bottom_minotaur", false, "") or held
        held = cw_20.observe(sq_bottom_harpy_a, "sq_bottom_harpy_a", false, "") or held
        held = cw_21.observe(sq_bottom_harpy_b, "sq_bottom_harpy_b", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_mars_m07_lowergarden: no squad report from the game yet in this world: waits hold")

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

def begin_upper():
    o_door_lowergarden.create()
    sc_pit_door.wake()
    sc_upper.wake()

# the door to the lower garden opens 1 s after the boss is dead (the 56578 reference script's timing; it stands shut from the start)
script sc_pit_door():
    sleep_until(boss_placed)
    sleep_until(squads_dead([sq_boss], []))
    sleep(1)
    o_door_lowergarden.set_device_position(1)
    # The kill ends 3 s after the door opens (one run of the live capture: 2.9 s; 17 s after the boss falls). The stair and bottom
    # squads only appear after it, behind their triggers, so they do not count towards it.
    sleep(3)
    pit_door_done = true

# The squads in the order one run of the live capture shows them activate; the triggers are read from the names (ours).
script sc_upper():
    place_squads([sq_overlook_hobgoblin], [])
    pt_gulch.reset()
    sleep_until(pt_gulch.is_triggered())
    place_squads([sq_gulch_cyclops, sq_cloud_gulch_cyclops], [])
    place_squads([sq_landing_harpy_a, sq_landing_harpy_b, sq_landing_harpy_c], [])
    place_squads([sq_gulch_goblin_a_a, sq_gulch_goblin_a_b, sq_cloud_gulch], [])
    place_squads([sq_gulch_goblin_b_a], [])
    pt_pit.reset()
    sleep_until(pt_pit.is_triggered())
    place_squads([sq_overlook_goblin, sq_pit_goblin_a, sq_pit_goblin_b], [])
    place_squads([sq_boss, sq_cloud_boss], [])
    boss_placed = true
    place_squads([sq_pit_goblin_c], [])
    pt_stair.reset()
    sleep_until(pt_stair.is_triggered())
    place_squads([sq_stair_goblin, sq_stair_hobgoblin_a, sq_stair_hobgoblin_b], [])
    pt_bottom.reset()
    sleep_until(pt_bottom.is_triggered())
    place_squads([sq_bottom_minotaur, sq_bottom_harpy_a, sq_bottom_harpy_b], [])
    sleep_until(squads_dead([sq_overlook_hobgoblin, sq_gulch_cyclops, sq_cloud_gulch_cyclops, sq_landing_harpy_a, sq_landing_harpy_b, sq_landing_harpy_c, sq_gulch_goblin_a_a, sq_gulch_goblin_a_b, sq_cloud_gulch, sq_gulch_goblin_b_a, sq_overlook_goblin, sq_pit_goblin_a, sq_pit_goblin_b, sq_boss, sq_cloud_boss, sq_pit_goblin_c, sq_stair_goblin, sq_stair_hobgoblin_a, sq_stair_hobgoblin_b, sq_bottom_minotaur, sq_bottom_harpy_a, sq_bottom_harpy_b], []))
    upper_done = true

def upper_cleared():
    return pit_door_done
