# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_pursuit\mission_pursuit\bundle_6d57825c.es
#
# The baby dock: the bundle 0x6d57825c (slice set 8; no name found for it). Written: the squads
# one run of the live capture shows change, in that order: the pool skiff, the first-wave Dreg
# squads 0 and 1 then 2 and 3, the second-wave Shank squads 0 and 1 then 2 and 3, the deck
# servitor, the two deck Shank shock-turret squads. Not written: the tunnel Dregs, the spider
# tank, the third pool wave (never change in that run), the skiff's entry and exit points, the
# firing areas and the squad groups: what places them is not in the rows.

@activity_bundle(0x6d57825c)
bool pool_done = false
static_array<squad, 4> pool_wave1_dreg_squads
static_array<squad, 4> pool_wave2_shank_squads
static_array<squad, 1> deck_servitor_major_squads
static_array<squad, 2> deck_shank_shock_turret_squads
squad pool_skiff_squad
objective main_objective
mission_pursuit_squadwait cw_0
mission_pursuit_squadwait cw_1
mission_pursuit_squadwait cw_2
mission_pursuit_squadwait cw_3
mission_pursuit_squadwait cw_4
mission_pursuit_squadwait cw_5
mission_pursuit_squadwait cw_6
mission_pursuit_squadwait cw_7
mission_pursuit_squadwait cw_8
mission_pursuit_squadwait cw_9
mission_pursuit_squadwait cw_10
mission_pursuit_squadwait cw_11

def arm_squad(sq):
    sq.set_objective(main_objective)

# The wait on a squad (ours, see mission_pursuit_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == pool_skiff_squad:
        cw_0.mark()
    if sq == pool_wave1_dreg_squads[0]:
        cw_1.mark()
    if sq == pool_wave1_dreg_squads[1]:
        cw_2.mark()
    if sq == pool_wave1_dreg_squads[2]:
        cw_3.mark()
    if sq == pool_wave1_dreg_squads[3]:
        cw_4.mark()
    if sq == pool_wave2_shank_squads[0]:
        cw_5.mark()
    if sq == pool_wave2_shank_squads[1]:
        cw_6.mark()
    if sq == pool_wave2_shank_squads[2]:
        cw_7.mark()
    if sq == pool_wave2_shank_squads[3]:
        cw_8.mark()
    if sq == deck_servitor_major_squads[0]:
        cw_9.mark()
    if sq == deck_shank_shock_turret_squads[0]:
        cw_10.mark()
    if sq == deck_shank_shock_turret_squads[1]:
        cw_11.mark()
    pass

def squad_gone(sq):
    if sq == pool_skiff_squad:
        return cw_0.skip("pool_skiff_squad")
    if sq == pool_wave1_dreg_squads[0]:
        return cw_1.gone(pool_wave1_dreg_squads[0], "pool_wave1_dreg_squads[0]", false, "")
    if sq == pool_wave1_dreg_squads[1]:
        return cw_2.gone(pool_wave1_dreg_squads[1], "pool_wave1_dreg_squads[1]", false, "")
    if sq == pool_wave1_dreg_squads[2]:
        return cw_3.gone(pool_wave1_dreg_squads[2], "pool_wave1_dreg_squads[2]", false, "")
    if sq == pool_wave1_dreg_squads[3]:
        return cw_4.gone(pool_wave1_dreg_squads[3], "pool_wave1_dreg_squads[3]", false, "")
    if sq == pool_wave2_shank_squads[0]:
        return cw_5.gone(pool_wave2_shank_squads[0], "pool_wave2_shank_squads[0]", false, "")
    if sq == pool_wave2_shank_squads[1]:
        return cw_6.gone(pool_wave2_shank_squads[1], "pool_wave2_shank_squads[1]", false, "")
    if sq == pool_wave2_shank_squads[2]:
        return cw_7.gone(pool_wave2_shank_squads[2], "pool_wave2_shank_squads[2]", false, "")
    if sq == pool_wave2_shank_squads[3]:
        return cw_8.gone(pool_wave2_shank_squads[3], "pool_wave2_shank_squads[3]", false, "")
    if sq == deck_servitor_major_squads[0]:
        return cw_9.gone(deck_servitor_major_squads[0], "deck_servitor_major_squads[0]", false, "")
    if sq == deck_shank_shock_turret_squads[0]:
        return cw_10.gone(deck_shank_shock_turret_squads[0], "deck_shank_shock_turret_squads[0]", false, "")
    if sq == deck_shank_shock_turret_squads[1]:
        return cw_11.gone(deck_shank_shock_turret_squads[1], "deck_shank_shock_turret_squads[1]", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_1.observe(pool_wave1_dreg_squads[0], "pool_wave1_dreg_squads[0]", false, "") or held
        held = cw_2.observe(pool_wave1_dreg_squads[1], "pool_wave1_dreg_squads[1]", false, "") or held
        held = cw_3.observe(pool_wave1_dreg_squads[2], "pool_wave1_dreg_squads[2]", false, "") or held
        held = cw_4.observe(pool_wave1_dreg_squads[3], "pool_wave1_dreg_squads[3]", false, "") or held
        held = cw_5.observe(pool_wave2_shank_squads[0], "pool_wave2_shank_squads[0]", false, "") or held
        held = cw_6.observe(pool_wave2_shank_squads[1], "pool_wave2_shank_squads[1]", false, "") or held
        held = cw_7.observe(pool_wave2_shank_squads[2], "pool_wave2_shank_squads[2]", false, "") or held
        held = cw_8.observe(pool_wave2_shank_squads[3], "pool_wave2_shank_squads[3]", false, "") or held
        held = cw_9.observe(deck_servitor_major_squads[0], "deck_servitor_major_squads[0]", false, "") or held
        held = cw_10.observe(deck_shank_shock_turret_squads[0], "deck_shank_shock_turret_squads[0]", false, "") or held
        held = cw_11.observe(deck_shank_shock_turret_squads[1], "deck_shank_shock_turret_squads[1]", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_pursuit: no squad report from the game yet in this world: waits hold")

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

def begin_pool():
    sc_pool.wake()

script sc_pool():
    place_squads([pool_skiff_squad], [])
    sleep_until(squads_dead([pool_skiff_squad], []))
    place_squads([pool_wave1_dreg_squads[0], pool_wave1_dreg_squads[1]], [])
    sleep_until(squads_dead([pool_wave1_dreg_squads[0], pool_wave1_dreg_squads[1]], []))
    place_squads([pool_wave1_dreg_squads[2], pool_wave1_dreg_squads[3]], [])
    sleep_until(squads_dead([pool_wave1_dreg_squads[2], pool_wave1_dreg_squads[3]], []))
    place_squads([pool_wave2_shank_squads[0], pool_wave2_shank_squads[1]], [])
    sleep_until(squads_dead([pool_wave2_shank_squads[0], pool_wave2_shank_squads[1]], []))
    place_squads([pool_wave2_shank_squads[2], pool_wave2_shank_squads[3]], [])
    sleep_until(squads_dead([pool_wave2_shank_squads[2], pool_wave2_shank_squads[3]], []))
    place_squads([deck_servitor_major_squads[0]], [])
    sleep_until(squads_dead([deck_servitor_major_squads[0]], []))
    place_squads([deck_shank_shock_turret_squads[0], deck_shank_shock_turret_squads[1]], [])
    sleep_until(squads_dead([deck_shank_shock_turret_squads[0], deck_shank_shock_turret_squads[1]], []))
    pool_done = true

def pool_cleared():
    return pool_done
