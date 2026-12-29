# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_venus_m06_ketch\act_venus_m06_ketch\enc_thieves_den_m06.es
#
# The thieves' den: the encounter of phase_thieves_den_hunt_kell, in the bundle
# enc_thieves_den_m06 (slice set 184). The caldera entry squad, the den's bottom, ledge and top
# squads, the major vandals (rifle and blade) and the ledge snipers. Not written: the top squad
# and the shank support (not in the recording), the candy objects (explosive), the squad groups
# (the rows list no children) and the encounter's AI objective.

@activity_bundle("enc_thieves_den_m06")
bool fight_done = false
trigger_volume tv_bottom
player_trigger pt_bottom bind(tv_bottom)
trigger_volume tv_top
player_trigger pt_top bind(tv_top)
trigger_volume tv_vandals_advance
player_trigger pt_vandals_advance bind(tv_vandals_advance)
squad sq_caldera_ent01
squad sq_den_bottom01
squad sq_den_bottom02
squad sq_den_ledge01
squad sq_den_ledge02
squad sq_ledge_sniper01
squad sq_ledge_sniper02
squad sq_major_vandals_rifle
squad sq_major_vandals_blade
objective obj_thieves_den_m06
squad sq_den_bottom03
squad sq_den_ledge03
act_venus_m06_ketch_squadwait cw_0
act_venus_m06_ketch_squadwait cw_1
act_venus_m06_ketch_squadwait cw_2
act_venus_m06_ketch_squadwait cw_3
act_venus_m06_ketch_squadwait cw_4
act_venus_m06_ketch_squadwait cw_5

def arm_squad(sq):
    sq.set_objective(obj_thieves_den_m06)

# The wait on a squad (ours, see act_venus_m06_ketch_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_major_vandals_rifle:
        cw_0.mark()
    if sq == sq_major_vandals_blade:
        cw_1.mark()
    if sq == sq_den_bottom01:
        cw_2.mark()
    if sq == sq_den_bottom02:
        cw_3.mark()
    if sq == sq_den_ledge01:
        cw_4.mark()
    if sq == sq_den_ledge02:
        cw_5.mark()
    pass

def squad_gone(sq):
    if sq == sq_major_vandals_rifle:
        return cw_0.gone(sq_major_vandals_rifle, "sq_major_vandals_rifle", false, "")
    if sq == sq_major_vandals_blade:
        return cw_1.gone(sq_major_vandals_blade, "sq_major_vandals_blade", false, "")
    if sq == sq_den_bottom01:
        return cw_2.gone(sq_den_bottom01, "sq_den_bottom01", false, "")
    if sq == sq_den_bottom02:
        return cw_3.gone(sq_den_bottom02, "sq_den_bottom02", false, "")
    if sq == sq_den_ledge01:
        return cw_4.gone(sq_den_ledge01, "sq_den_ledge01", false, "")
    if sq == sq_den_ledge02:
        return cw_5.gone(sq_den_ledge02, "sq_den_ledge02", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_major_vandals_rifle, "sq_major_vandals_rifle", false, "") or held
        held = cw_1.observe(sq_major_vandals_blade, "sq_major_vandals_blade", false, "") or held
        held = cw_2.observe(sq_den_bottom01, "sq_den_bottom01", false, "") or held
        held = cw_3.observe(sq_den_bottom02, "sq_den_bottom02", false, "") or held
        held = cw_4.observe(sq_den_ledge01, "sq_den_ledge01", false, "") or held
        held = cw_5.observe(sq_den_ledge02, "sq_den_ledge02", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_venus_m06_ketch: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending():
            if idle_after([sq_major_vandals_rifle, sq_major_vandals_blade, sq_den_bottom01, sq_den_bottom02, sq_den_ledge01, sq_den_ledge02], []) > 0:
                cw_0.give_up("sq_major_vandals_rifle", sq_major_vandals_rifle, true)
                cw_1.give_up("sq_major_vandals_blade", sq_major_vandals_blade, false)
                cw_2.give_up("sq_den_bottom01", sq_den_bottom01, false)
                cw_3.give_up("sq_den_bottom02", sq_den_bottom02, true)
                cw_4.give_up("sq_den_ledge01", sq_den_ledge01, true)
                cw_5.give_up("sq_den_ledge02", sq_den_ledge02, true)
            elif (cw_0.met(sq_major_vandals_rifle) or cw_1.met(sq_major_vandals_blade) or cw_2.met(sq_den_bottom01) or cw_3.met(sq_den_bottom02) or cw_4.met(sq_den_ledge01) or cw_5.met(sq_den_ledge02)) and fight_quiet([sq_major_vandals_rifle, sq_major_vandals_blade, sq_den_bottom01, sq_den_bottom02, sq_den_ledge01, sq_den_ledge02]):
                cw_0.leave_out("sq_major_vandals_rifle", sq_major_vandals_rifle)
                cw_1.leave_out("sq_major_vandals_blade", sq_major_vandals_blade)
                cw_2.leave_out("sq_den_bottom01", sq_den_bottom01)
                cw_3.leave_out("sq_den_bottom02", sq_den_bottom02)
                cw_4.leave_out("sq_den_ledge01", sq_den_ledge01)
                cw_5.leave_out("sq_den_ledge02", sq_den_ledge02)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == sq_major_vandals_rifle:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_den_bottom02:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_den_ledge01:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == sq_den_ledge02:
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
    if sq == sq_major_vandals_rifle:
        return cw_0.still_for()
    if sq == sq_major_vandals_blade:
        return cw_1.still_for()
    if sq == sq_den_bottom01:
        return cw_2.still_for()
    if sq == sq_den_bottom02:
        return cw_3.still_for()
    if sq == sq_den_ledge01:
        return cw_4.still_for()
    if sq == sq_den_ledge02:
        return cw_5.still_for()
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

# The party's presence at the den's bottom volume (ours: the phase has no trigger of its own).
def arrived():
    return pt_bottom.is_triggered()

def begin_fight():
    sc_fight.wake()

# Who comes when is Project Golden Age's recording of the original: most of the den and the two majors from the start, two groups
# as the party goes on, and the majors' death ends it.
script sc_fight():
    place_squads([sq_caldera_ent01, sq_den_bottom01, sq_den_bottom02, sq_den_ledge01, sq_den_ledge02, sq_ledge_sniper01, sq_major_vandals_rifle, sq_major_vandals_blade], [])
    sc_bottom.wake()
    sc_ledge.wake()
    sleep_until(squads_dead([sq_major_vandals_rifle, sq_major_vandals_blade], []))
    fight_done = true

script sc_bottom():
    pt_bottom.reset()
    sleep_until(pt_bottom.is_triggered() or squads_dead([sq_den_bottom01, sq_den_bottom02], []))
    place_squads([sq_den_bottom03], [])

script sc_ledge():
    pt_vandals_advance.reset()
    pt_top.reset()
    sleep_until(pt_vandals_advance.is_triggered() or pt_top.is_triggered() or squads_dead([sq_den_ledge01, sq_den_ledge02], []))
    place_squads([sq_den_ledge03], [])

def cleared():
    return fight_done
