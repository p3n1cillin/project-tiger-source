# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\strike_starfish\strike_starfish\enc_ship_starfish.es
#
# The ship: the encounter of phase05 and phase06, in the bundle enc_ship_starfish (slice set 120).
# The ship's Fallen, the sweeper and two anti-cheese squads (the guards), and the boss fight: the
# servitor (squad sq_bossbattle_boss01, member __servitor), two reinforcement squads, a dropship
# with two drop squads, four shank squads and the three cannons (arc, solar, void) with their
# supports. Authored from the row names; which squads are the guards and which the boss's is ours
# (the rows say neither), and so is which squad takes which task of the bundle's AI objectives
# (lair_orders.mjs). Not written: the servitor's shield and invulnerability hop-ons, the soul
# effects, the teleport points, the arena entry volume, the pit and air kill volumes, the
# quarantine volume, the cheese-test monitors, the stim and ammo drops and the squad groups (the
# rows list no children). The tendril clouds are made by objects.mjs.

@activity_bundle("enc_ship_starfish")
bool guards_done = false
bool boss_done = false
squad_member sq_bossbattle_boss01__servitor
squad sq_bossbattle_fallen01
squad sq_bossbattle_fallen02
squad sq_bossbattle_fallen03
squad sq_bossbattle_fallen04
squad sq_bossbattle_sweeper01
squad sq_bossbattle_anticheese01
squad sq_bossbattle_anticheese02
objective obj_ship_trash
objective obj_bossbattle_fallen
squad sq_bossbattle_boss01
squad sq_bossbattle_shanks01
squad sq_bossbattle_shanks02
squad sq_bossbattle_shanks03
squad sq_bossbattle_shanks04
squad sq_bossbattle_reinf01
squad sq_bossbattle_reinf02
squad sq_dropship_fallen01
squad sq_bossbattle_dropsquad01
squad sq_bossbattle_dropsquad02
squad sq_arc_cannon
squad sq_solar_cannon
squad sq_void_cannon
squad sq_arc_cannon_1
squad sq_solar_cannon_1
squad sq_void_cannon_1
squad sq_bossbattle_cannon_support_a1
squad sq_bossbattle_cannon_support_a2
squad sq_bossbattle_cannon_support_s1
squad sq_bossbattle_cannon_support_s2
squad sq_bossbattle_cannon_support_v1
squad sq_bossbattle_cannon_support_v2
squad_member sq_dropship_fallen01__pilot
control_point_set cp_dropship_fallen01_enter
control_point_set cp_dropship_fallen01_exit
c_command_script __cs
strike_starfish_squadwait cw_0
strike_starfish_squadwait cw_1
strike_starfish_squadwait cw_2
strike_starfish_squadwait cw_3
strike_starfish_squadwait cw_4
strike_starfish_squadwait cw_5
strike_starfish_squadwait cw_6
strike_starfish_squadwait cw_7
strike_starfish_squadwait cw_8
strike_starfish_squadwait cw_9
strike_starfish_squadwait cw_10
static_array<strike_starfish_area_o_siva_tendril_cloud, 9> o_siva_cloud_ship

def arm_squad(sq):
    pass

# The wait on a squad (ours, see strike_starfish_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_bossbattle_fallen01:
        cw_0.mark()
    if sq == sq_bossbattle_fallen02:
        cw_1.mark()
    if sq == sq_bossbattle_fallen03:
        cw_2.mark()
    if sq == sq_bossbattle_fallen04:
        cw_3.mark()
    if sq == sq_bossbattle_sweeper01:
        cw_4.mark()
    if sq == sq_bossbattle_anticheese01:
        cw_5.mark()
    if sq == sq_bossbattle_anticheese02:
        cw_6.mark()
    if sq == sq_bossbattle_boss01:
        cw_7.mark()
    if sq == sq_dropship_fallen01:
        cw_8.mark()
    if sq == sq_bossbattle_dropsquad01:
        cw_9.mark()
    if sq == sq_bossbattle_dropsquad02:
        cw_10.mark()
    pass

def squad_gone(sq):
    if sq == sq_bossbattle_fallen01:
        return cw_0.gone(sq_bossbattle_fallen01, "sq_bossbattle_fallen01", false, "")
    if sq == sq_bossbattle_fallen02:
        return cw_1.gone(sq_bossbattle_fallen02, "sq_bossbattle_fallen02", false, "")
    if sq == sq_bossbattle_fallen03:
        return cw_2.gone(sq_bossbattle_fallen03, "sq_bossbattle_fallen03", false, "")
    if sq == sq_bossbattle_fallen04:
        return cw_3.gone(sq_bossbattle_fallen04, "sq_bossbattle_fallen04", false, "")
    if sq == sq_bossbattle_sweeper01:
        return cw_4.gone(sq_bossbattle_sweeper01, "sq_bossbattle_sweeper01", false, "")
    if sq == sq_bossbattle_anticheese01:
        return cw_5.gone(sq_bossbattle_anticheese01, "sq_bossbattle_anticheese01", false, "")
    if sq == sq_bossbattle_anticheese02:
        return cw_6.gone(sq_bossbattle_anticheese02, "sq_bossbattle_anticheese02", false, "")
    if sq == sq_bossbattle_boss01:
        return cw_7.gone(sq_bossbattle_boss01, "sq_bossbattle_boss01", true, "in the last fight of this world, before its end")
    if sq == sq_dropship_fallen01:
        return cw_8.skip("sq_dropship_fallen01")
    if sq == sq_bossbattle_dropsquad01:
        return cw_9.gone(sq_bossbattle_dropsquad01, "sq_bossbattle_dropsquad01", false, "")
    if sq == sq_bossbattle_dropsquad02:
        return cw_10.gone(sq_bossbattle_dropsquad02, "sq_bossbattle_dropsquad02", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_bossbattle_fallen01, "sq_bossbattle_fallen01", false, "") or held
        held = cw_1.observe(sq_bossbattle_fallen02, "sq_bossbattle_fallen02", false, "") or held
        held = cw_2.observe(sq_bossbattle_fallen03, "sq_bossbattle_fallen03", false, "") or held
        held = cw_3.observe(sq_bossbattle_fallen04, "sq_bossbattle_fallen04", false, "") or held
        held = cw_4.observe(sq_bossbattle_sweeper01, "sq_bossbattle_sweeper01", false, "") or held
        held = cw_5.observe(sq_bossbattle_anticheese01, "sq_bossbattle_anticheese01", false, "") or held
        held = cw_6.observe(sq_bossbattle_anticheese02, "sq_bossbattle_anticheese02", false, "") or held
        held = cw_7.observe(sq_bossbattle_boss01, "sq_bossbattle_boss01", true, "in the last fight of this world, before its end") or held
        held = cw_9.observe(sq_bossbattle_dropsquad01, "sq_bossbattle_dropsquad01", false, "") or held
        held = cw_10.observe(sq_bossbattle_dropsquad02, "sq_bossbattle_dropsquad02", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("strike_starfish: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_9.pending() or cw_10.pending():
            if idle_after([sq_bossbattle_fallen01, sq_bossbattle_fallen02, sq_bossbattle_fallen03, sq_bossbattle_fallen04, sq_bossbattle_sweeper01, sq_bossbattle_anticheese01, sq_bossbattle_anticheese02, sq_bossbattle_boss01, sq_bossbattle_dropsquad01, sq_bossbattle_dropsquad02], []) > 0:
                cw_0.give_up("sq_bossbattle_fallen01", sq_bossbattle_fallen01, false)
                cw_1.give_up("sq_bossbattle_fallen02", sq_bossbattle_fallen02, false)
                cw_2.give_up("sq_bossbattle_fallen03", sq_bossbattle_fallen03, false)
                cw_3.give_up("sq_bossbattle_fallen04", sq_bossbattle_fallen04, false)
                cw_4.give_up("sq_bossbattle_sweeper01", sq_bossbattle_sweeper01, false)
                cw_5.give_up("sq_bossbattle_anticheese01", sq_bossbattle_anticheese01, false)
                cw_6.give_up("sq_bossbattle_anticheese02", sq_bossbattle_anticheese02, false)
                cw_9.give_up("sq_bossbattle_dropsquad01", sq_bossbattle_dropsquad01, false)
                cw_10.give_up("sq_bossbattle_dropsquad02", sq_bossbattle_dropsquad02, false)
            elif (cw_0.met(sq_bossbattle_fallen01) or cw_1.met(sq_bossbattle_fallen02) or cw_2.met(sq_bossbattle_fallen03) or cw_3.met(sq_bossbattle_fallen04) or cw_4.met(sq_bossbattle_sweeper01) or cw_5.met(sq_bossbattle_anticheese01) or cw_6.met(sq_bossbattle_anticheese02) or cw_9.met(sq_bossbattle_dropsquad01) or cw_10.met(sq_bossbattle_dropsquad02)) and fight_quiet([sq_bossbattle_fallen01, sq_bossbattle_fallen02, sq_bossbattle_fallen03, sq_bossbattle_fallen04, sq_bossbattle_sweeper01, sq_bossbattle_anticheese01, sq_bossbattle_anticheese02, sq_bossbattle_boss01, sq_bossbattle_dropsquad01, sq_bossbattle_dropsquad02]):
                cw_0.leave_out("sq_bossbattle_fallen01", sq_bossbattle_fallen01)
                cw_1.leave_out("sq_bossbattle_fallen02", sq_bossbattle_fallen02)
                cw_2.leave_out("sq_bossbattle_fallen03", sq_bossbattle_fallen03)
                cw_3.leave_out("sq_bossbattle_fallen04", sq_bossbattle_fallen04)
                cw_4.leave_out("sq_bossbattle_sweeper01", sq_bossbattle_sweeper01)
                cw_5.leave_out("sq_bossbattle_anticheese01", sq_bossbattle_anticheese01)
                cw_6.leave_out("sq_bossbattle_anticheese02", sq_bossbattle_anticheese02)
                cw_9.leave_out("sq_bossbattle_dropsquad01", sq_bossbattle_dropsquad01)
                cw_10.leave_out("sq_bossbattle_dropsquad02", sq_bossbattle_dropsquad02)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_bossbattle_boss01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    return false

def lone_up(squads, groups):
    for sq in squads:
        if lone(sq):
            return true
    for group in groups:
        for sq in group:
            if lone(sq):
                return true
    return false

# Ours: a fight that had a clock before, or the last fight of the world (never its boss), also goes on once nothing in it has changed for
# 180 s (no loss, no new body, no new squad; 240 s with one body left) while the party was in the area with nobody down
def squad_still(sq):
    if sq == sq_bossbattle_fallen01:
        return cw_0.still_for()
    if sq == sq_bossbattle_fallen02:
        return cw_1.still_for()
    if sq == sq_bossbattle_fallen03:
        return cw_2.still_for()
    if sq == sq_bossbattle_fallen04:
        return cw_3.still_for()
    if sq == sq_bossbattle_sweeper01:
        return cw_4.still_for()
    if sq == sq_bossbattle_anticheese01:
        return cw_5.still_for()
    if sq == sq_bossbattle_anticheese02:
        return cw_6.still_for()
    if sq == sq_bossbattle_boss01:
        return cw_7.still_for()
    if sq == sq_bossbattle_dropsquad01:
        return cw_9.still_for()
    if sq == sq_bossbattle_dropsquad02:
        return cw_10.still_for()
    return -1

# the seconds without a change after which this fight counts as idle, once it has had them; 0 before
def idle_after(squads, groups):
    least = -1
    left = 0
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and (least < 0 or v < least):
            least = v
        if v >= 0 and v < 180:
            return 0
        if v >= 0 and sq.was_reported_alive():
            left = left + sq.alive_count()
    for group in groups:
        for sq in group:
            v = squad_still(sq)
            if v >= 0 and (least < 0 or v < least):
                least = v
            if v >= 0 and v < 180:
                return 0
            if v >= 0 and sq.was_reported_alive():
                left = left + sq.alive_count()
    if left != 1 and least >= 180:
        return 180
    if least >= 240:
        return 240
    return 0

# the same with the shorter time a squad the client never reported gets
def fight_quiet(squads):
    for sq in squads:
        v = squad_still(sq)
        if v >= 0 and v < 60:
            return false
    return true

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

def begin_guards():
    sc_guards.wake()

script sc_guards():
    sq_bossbattle_fallen01.set_objective(obj_ship_trash)
    sq_bossbattle_fallen01.set_task("0x160337B3")
    carry_mark(sq_bossbattle_fallen01)
    sq_bossbattle_fallen01.place()
    sq_bossbattle_fallen02.set_objective(obj_ship_trash)
    sq_bossbattle_fallen02.set_task("0x08B00B68")
    carry_mark(sq_bossbattle_fallen02)
    sq_bossbattle_fallen02.place()
    sq_bossbattle_fallen03.set_objective(obj_ship_trash)
    sq_bossbattle_fallen03.set_task("0x08B00B6B")
    carry_mark(sq_bossbattle_fallen03)
    sq_bossbattle_fallen03.place()
    sq_bossbattle_fallen04.set_objective(obj_ship_trash)
    sq_bossbattle_fallen04.set_task("0xEB1A8062")
    carry_mark(sq_bossbattle_fallen04)
    sq_bossbattle_fallen04.place()
    sq_bossbattle_sweeper01.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_sweeper01.set_task("shanks02")
    carry_mark(sq_bossbattle_sweeper01)
    sq_bossbattle_sweeper01.place()
    sq_bossbattle_anticheese01.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_anticheese01.set_task("reinf01")
    carry_mark(sq_bossbattle_anticheese01)
    sq_bossbattle_anticheese01.place()
    sq_bossbattle_anticheese02.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_anticheese02.set_task("shanks03")
    carry_mark(sq_bossbattle_anticheese02)
    sq_bossbattle_anticheese02.place()
    sleep_until(squads_dead([sq_bossbattle_fallen01, sq_bossbattle_fallen02, sq_bossbattle_fallen03, sq_bossbattle_fallen04, sq_bossbattle_sweeper01, sq_bossbattle_anticheese01, sq_bossbattle_anticheese02], []))
    guards_done = true

def guards_cleared():
    return guards_done

def begin_boss():
    sc_boss.wake()

# The servitor with its shanks and reinforcements; the dropship and the cannons come beside it.
# Its death ends the fight and those who joined it fall with it: by analogy with The Devils' Lair (testers' accounts of the original).
script sc_boss():
    sq_bossbattle_boss01.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_boss01.set_task("0x0898CE74")
    carry_mark(sq_bossbattle_boss01)
    sq_bossbattle_boss01.place()
    sq_bossbattle_shanks01.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_shanks01.set_task("0x05CFCE11")
    sq_bossbattle_shanks01.place()
    sq_bossbattle_shanks02.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_shanks02.set_task("0x05CFCE12")
    sq_bossbattle_shanks02.place()
    sq_bossbattle_shanks03.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_shanks03.set_task("0xC2BCD7F6")
    sq_bossbattle_shanks03.place()
    sq_bossbattle_shanks04.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_shanks04.set_task("0x6D774F02")
    sq_bossbattle_shanks04.place()
    sq_bossbattle_reinf01.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_reinf01.set_task("0x0898CE72")
    sq_bossbattle_reinf01.place()
    sq_bossbattle_reinf02.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_reinf02.set_task("0x0898CE73")
    sq_bossbattle_reinf02.place()
    sc_boss_waves.wake()
    wait_fall(sq_bossbattle_boss01__servitor)
    sleep_until(squads_dead([sq_bossbattle_boss01], []))
    boss_done = true
    for sq in [sq_bossbattle_shanks01, sq_bossbattle_shanks02, sq_bossbattle_shanks03, sq_bossbattle_shanks04, sq_bossbattle_reinf01, sq_bossbattle_reinf02, sq_bossbattle_dropsquad01, sq_bossbattle_dropsquad02, sq_arc_cannon, sq_arc_cannon_1, sq_solar_cannon, sq_solar_cannon_1, sq_void_cannon, sq_void_cannon_1, sq_bossbattle_cannon_support_a1, sq_bossbattle_cannon_support_a2, sq_bossbattle_cannon_support_s1, sq_bossbattle_cannon_support_s2, sq_bossbattle_cannon_support_v1, sq_bossbattle_cannon_support_v2]:
        sq.kill()

# no wave is placed once the servitor is dead
script sc_boss_waves():
    sc_fly_sq_dropship_fallen01.wake()
    sq_bossbattle_dropsquad01.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_dropsquad01.set_task("dropsquad01")
    sq_bossbattle_dropsquad02.set_objective(obj_bossbattle_fallen)
    sq_bossbattle_dropsquad02.set_task("dropsquad02")
    sleep_until(squads_dead([sq_dropship_fallen01, sq_bossbattle_dropsquad01, sq_bossbattle_dropsquad02], []) or boss_done)
    if not boss_done:
        place_squads([sq_arc_cannon, sq_solar_cannon, sq_void_cannon, sq_arc_cannon_1, sq_solar_cannon_1, sq_void_cannon_1, sq_bossbattle_cannon_support_a1, sq_bossbattle_cannon_support_a2, sq_bossbattle_cannon_support_s1, sq_bossbattle_cannon_support_s2, sq_bossbattle_cannon_support_v1, sq_bossbattle_cannon_support_v2], [])

def boss_cleared():
    return boss_done

# The ships (ours: ships.mjs): in, their squads out, off again.
script sc_fly_sq_dropship_fallen01():
    carry_mark(sq_dropship_fallen01)
    sq_dropship_fallen01__pilot.place()
    __cs.clear()
    __cs.snap_to(cp_dropship_fallen01_enter, 0)
    __cs.ability("dropship", "enter_45_stop")
    __cs.set_channel_scalar("doors", 1)
    sq_dropship_fallen01__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_fallen01__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    arm_squad(sq_bossbattle_dropsquad01)
    carry_mark(sq_bossbattle_dropsquad01)
    sq_dropship_fallen01__pilot.drop_squad(sq_bossbattle_dropsquad01)
    arm_squad(sq_bossbattle_dropsquad02)
    carry_mark(sq_bossbattle_dropsquad02)
    sq_dropship_fallen01__pilot.drop_squad(sq_bossbattle_dropsquad02)
    sleep(2)
    sleep_until_timeout(not sq_dropship_fallen01__pilot.is_dropping(), 12)
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.move_to(cp_dropship_fallen01_exit, 0, false)
    __cs.ability("dropship", "0x63C56F3B")
    sq_dropship_fallen01__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_dropship_fallen01__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_dropship_fallen01__pilot.remove()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_bossbattle_fallen01.area_entered()

# objects of the area: the rows are the content's, the step they are placed in is ours
def place_area_6():
    o_siva_cloud_ship[0].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[1].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[2].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[3].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[4].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[5].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[6].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[7].o_siva_tendril_cloud.create()
    o_siva_cloud_ship[8].o_siva_tendril_cloud.create()
