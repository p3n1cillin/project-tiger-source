# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m06_subway\act_mars_m06_subway\enc_subway_m06.es
#
# The subway: the bundle enc_subway_m06 (slice set 176). Written: the squads one run of the live
# capture shows activate on the entry to 176, in that order (the wide platform's supports and
# cloud, the thin platform's supports, the first gate's supports, the second gate's supports, the
# squads of gates 3 to 5, the second wave of 3 and 5, the second support of 4, and the infinite
# support of 5), and the triggers (pt_entry, pt_tracks_slope_enter, pt_plat_thin_despawn,
# pt_warpgate1, pt_warpgate2, pt_warpgate3and4and5resident, pt_warpgate3and4and5, each behind a
# volume; the entry, slope, gate 1, gate 2 and gates 3 to 5 triggers start groups, read from the
# names, ours; the others are declared and not waited on). Not written: the warp gate prefabs
# (pf_warp_gate1 to 5 with their squads), the warp gate hop-on (ho_warpgate_invincible) and
# filter, the objectives' rows and the squad groups.

@activity_bundle("enc_subway_m06")
bool gates_done = false
bool clear_done = false
trigger_volume tv_entry
player_trigger pt_entry bind(tv_entry)
trigger_volume tv_tracks_slope_enter
player_trigger pt_tracks_slope_enter bind(tv_tracks_slope_enter)
trigger_volume tv_plat_thin_despawn
player_trigger pt_plat_thin_despawn bind(tv_plat_thin_despawn)
trigger_volume tv_warpgate1
player_trigger pt_warpgate1 bind(tv_warpgate1)
trigger_volume tv_warpgate2
player_trigger pt_warpgate2 bind(tv_warpgate2)
trigger_volume tv_warpgate3and4and5resident
player_trigger pt_warpgate3and4and5resident bind(tv_warpgate3and4and5resident)
trigger_volume tv_warpgate3and4and5
player_trigger pt_warpgate3and4and5 bind(tv_warpgate3and4and5)
objective obj_subway_m06_plat_wide
objective obj_subway_m06_plat_thin
objective obj_subway_m06_tracks_bend
objective obj_subway_m06_maint
squad sq_plat_wide_support1
squad sq_plat_wide_support2
squad sq_plat_wide_support3
squad sq_plat_wide_support4
squad sq_plat_wide_cloud
squad sq_plat_thin_support1
squad sq_plat_thin_support2
squad sq_warpgate1_support1
squad sq_warpgate1_support3
squad sq_warpgate1_support4
squad sq_warpgate2_support1
squad sq_warpgate2_support4
squad sq_warpgate2_support2
squad sq_warpgate2_support3
squad sq_warpgate3_support1
squad sq_warpgate4_major_anchor1
squad sq_warpgate4_support1
squad sq_warpgate5_support1
squad sq_warpgate3_support2
squad sq_warpgate5_support2
squad sq_warpgate4_support2
squad_member sq_plat_wide_cloud__vex_cloud
squad sq_warpgate5_support_infinite
act_mars_m06_subway_squadwait cw_0
act_mars_m06_subway_squadwait cw_1
act_mars_m06_subway_squadwait cw_2
act_mars_m06_subway_squadwait cw_3
act_mars_m06_subway_squadwait cw_4
act_mars_m06_subway_squadwait cw_5
act_mars_m06_subway_squadwait cw_6
act_mars_m06_subway_squadwait cw_7
act_mars_m06_subway_squadwait cw_8
act_mars_m06_subway_squadwait cw_9
act_mars_m06_subway_squadwait cw_10
act_mars_m06_subway_squadwait cw_11
act_mars_m06_subway_squadwait cw_12
act_mars_m06_subway_squadwait cw_13
act_mars_m06_subway_squadwait cw_14
act_mars_m06_subway_squadwait cw_15
act_mars_m06_subway_squadwait cw_16
act_mars_m06_subway_squadwait cw_17
act_mars_m06_subway_squadwait cw_18
act_mars_m06_subway_squadwait cw_19
act_mars_m06_subway_squadwait cw_20
act_mars_m06_subway_squadwait cw_21

# The wait on a squad (ours, see act_mars_m06_subway_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_plat_wide_support1:
        cw_0.mark()
    if sq == sq_plat_wide_support2:
        cw_1.mark()
    if sq == sq_plat_wide_support3:
        cw_2.mark()
    if sq == sq_plat_wide_support4:
        cw_3.mark()
    if sq == sq_plat_wide_cloud:
        cw_4.mark()
    if sq == sq_plat_thin_support1:
        cw_5.mark()
    if sq == sq_plat_thin_support2:
        cw_6.mark()
    if sq == sq_warpgate1_support1:
        cw_7.mark()
    if sq == sq_warpgate1_support3:
        cw_8.mark()
    if sq == sq_warpgate1_support4:
        cw_9.mark()
    if sq == sq_warpgate2_support1:
        cw_10.mark()
    if sq == sq_warpgate2_support4:
        cw_11.mark()
    if sq == sq_warpgate2_support2:
        cw_12.mark()
    if sq == sq_warpgate2_support3:
        cw_13.mark()
    if sq == sq_warpgate3_support1:
        cw_14.mark()
    if sq == sq_warpgate4_major_anchor1:
        cw_15.mark()
    if sq == sq_warpgate4_support1:
        cw_16.mark()
    if sq == sq_warpgate5_support1:
        cw_17.mark()
    if sq == sq_warpgate3_support2:
        cw_18.mark()
    if sq == sq_warpgate5_support2:
        cw_19.mark()
    if sq == sq_warpgate4_support2:
        cw_20.mark()
    if sq == sq_warpgate5_support_infinite:
        cw_21.mark()
    pass

def squad_gone(sq):
    if sq == sq_plat_wide_support1:
        return cw_0.gone(sq_plat_wide_support1, "sq_plat_wide_support1", false, "")
    if sq == sq_plat_wide_support2:
        return cw_1.gone(sq_plat_wide_support2, "sq_plat_wide_support2", false, "")
    if sq == sq_plat_wide_support3:
        return cw_2.gone(sq_plat_wide_support3, "sq_plat_wide_support3", false, "")
    if sq == sq_plat_wide_support4:
        return cw_3.gone(sq_plat_wide_support4, "sq_plat_wide_support4", false, "")
    if sq == sq_plat_wide_cloud:
        return cw_4.gone(sq_plat_wide_cloud, "sq_plat_wide_cloud", false, "")
    if sq == sq_plat_thin_support1:
        return cw_5.gone(sq_plat_thin_support1, "sq_plat_thin_support1", false, "")
    if sq == sq_plat_thin_support2:
        return cw_6.gone(sq_plat_thin_support2, "sq_plat_thin_support2", false, "")
    if sq == sq_warpgate1_support1:
        return cw_7.gone(sq_warpgate1_support1, "sq_warpgate1_support1", false, "")
    if sq == sq_warpgate1_support3:
        return cw_8.gone(sq_warpgate1_support3, "sq_warpgate1_support3", false, "")
    if sq == sq_warpgate1_support4:
        return cw_9.gone(sq_warpgate1_support4, "sq_warpgate1_support4", false, "")
    if sq == sq_warpgate2_support1:
        return cw_10.gone(sq_warpgate2_support1, "sq_warpgate2_support1", false, "")
    if sq == sq_warpgate2_support4:
        return cw_11.gone(sq_warpgate2_support4, "sq_warpgate2_support4", false, "")
    if sq == sq_warpgate2_support2:
        return cw_12.gone(sq_warpgate2_support2, "sq_warpgate2_support2", false, "")
    if sq == sq_warpgate2_support3:
        return cw_13.gone(sq_warpgate2_support3, "sq_warpgate2_support3", false, "")
    if sq == sq_warpgate3_support1:
        return cw_14.gone(sq_warpgate3_support1, "sq_warpgate3_support1", false, "")
    if sq == sq_warpgate4_major_anchor1:
        return cw_15.gone(sq_warpgate4_major_anchor1, "sq_warpgate4_major_anchor1", false, "")
    if sq == sq_warpgate4_support1:
        return cw_16.gone(sq_warpgate4_support1, "sq_warpgate4_support1", false, "")
    if sq == sq_warpgate5_support1:
        return cw_17.gone(sq_warpgate5_support1, "sq_warpgate5_support1", false, "")
    if sq == sq_warpgate3_support2:
        return cw_18.gone(sq_warpgate3_support2, "sq_warpgate3_support2", false, "")
    if sq == sq_warpgate5_support2:
        return cw_19.gone(sq_warpgate5_support2, "sq_warpgate5_support2", false, "")
    if sq == sq_warpgate4_support2:
        return cw_20.gone(sq_warpgate4_support2, "sq_warpgate4_support2", false, "")
    if sq == sq_warpgate5_support_infinite:
        return cw_21.gone(sq_warpgate5_support_infinite, "sq_warpgate5_support_infinite", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_plat_wide_support1, "sq_plat_wide_support1", false, "") or held
        held = cw_1.observe(sq_plat_wide_support2, "sq_plat_wide_support2", false, "") or held
        held = cw_2.observe(sq_plat_wide_support3, "sq_plat_wide_support3", false, "") or held
        held = cw_3.observe(sq_plat_wide_support4, "sq_plat_wide_support4", false, "") or held
        held = cw_4.observe(sq_plat_wide_cloud, "sq_plat_wide_cloud", false, "") or held
        held = cw_5.observe(sq_plat_thin_support1, "sq_plat_thin_support1", false, "") or held
        held = cw_6.observe(sq_plat_thin_support2, "sq_plat_thin_support2", false, "") or held
        held = cw_7.observe(sq_warpgate1_support1, "sq_warpgate1_support1", false, "") or held
        held = cw_8.observe(sq_warpgate1_support3, "sq_warpgate1_support3", false, "") or held
        held = cw_9.observe(sq_warpgate1_support4, "sq_warpgate1_support4", false, "") or held
        held = cw_10.observe(sq_warpgate2_support1, "sq_warpgate2_support1", false, "") or held
        held = cw_11.observe(sq_warpgate2_support4, "sq_warpgate2_support4", false, "") or held
        held = cw_12.observe(sq_warpgate2_support2, "sq_warpgate2_support2", false, "") or held
        held = cw_13.observe(sq_warpgate2_support3, "sq_warpgate2_support3", false, "") or held
        held = cw_14.observe(sq_warpgate3_support1, "sq_warpgate3_support1", false, "") or held
        held = cw_15.observe(sq_warpgate4_major_anchor1, "sq_warpgate4_major_anchor1", false, "") or held
        held = cw_16.observe(sq_warpgate4_support1, "sq_warpgate4_support1", false, "") or held
        held = cw_17.observe(sq_warpgate5_support1, "sq_warpgate5_support1", false, "") or held
        held = cw_18.observe(sq_warpgate3_support2, "sq_warpgate3_support2", false, "") or held
        held = cw_19.observe(sq_warpgate5_support2, "sq_warpgate5_support2", false, "") or held
        held = cw_20.observe(sq_warpgate4_support2, "sq_warpgate4_support2", false, "") or held
        held = cw_21.observe(sq_warpgate5_support_infinite, "sq_warpgate5_support_infinite", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("act_mars_m06_subway: no squad report from the game yet in this world: waits hold")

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

def begin_gates():
    for sq in [sq_plat_wide_support1, sq_plat_wide_support2, sq_plat_wide_support3, sq_plat_wide_support4]:
        sq.set_objective(obj_subway_m06_plat_wide)
    for sq in [sq_plat_thin_support1, sq_plat_thin_support2, sq_warpgate1_support1, sq_warpgate1_support3, sq_warpgate1_support4]:
        sq.set_objective(obj_subway_m06_plat_thin)
    for sq in [sq_warpgate2_support1, sq_warpgate2_support2, sq_warpgate2_support3, sq_warpgate2_support4]:
        sq.set_objective(obj_subway_m06_tracks_bend)
    for sq in [sq_warpgate3_support1, sq_warpgate3_support2, sq_warpgate4_major_anchor1, sq_warpgate4_support1, sq_warpgate4_support2, sq_warpgate5_support1, sq_warpgate5_support2, sq_warpgate5_support_infinite]:
        sq.set_objective(obj_subway_m06_maint)
    sc_platforms.wake()
    sc_gate_one.wake()
    sc_gate_two.wake()
    sc_gates_resident.wake()
    sc_gates_late.wake()
    sc_gates_done.wake()

# the platforms: the wide platform's first three squads and the thin platform's two go out at once with their tasks; the fourth wide squad is lowered by the
# cloud; the wide squads and the thin one then change task as the fourth, the third and the second thin squad thin out (the 56578 reference script's tasks and
# waits; the cloud's own flight is not written)
script sc_platforms():
    sq_plat_wide_support1.set_task("0x36C31FD1")
    sq_plat_wide_support2.set_task("0x20A42AC5")
    sq_plat_wide_support3.set_task("0xC32A1969")
    sq_plat_thin_support1.set_task("0xDE52224B")
    sq_plat_thin_support2.set_task("0x5B2A550F")
    place_squads([sq_plat_wide_support1, sq_plat_wide_support2, sq_plat_wide_support3, sq_plat_thin_support1, sq_plat_thin_support2], [])
    sq_plat_wide_support4.set_task("0x6AC57B9F")
    carry_mark(sq_plat_wide_cloud)
    sq_plat_wide_cloud.place()
    sleep(1)
    sq_plat_wide_cloud__vex_cloud.drop_squad(sq_plat_wide_support4)
    sleep_until_timeout(not sq_plat_wide_cloud__vex_cloud.is_dropping(), 60)  # open value: ours
    sq_plat_wide_cloud.remove()
    sleep(2)
    sq_plat_wide_support1.set_task("0x3A8CE58F")
    sleep_until(sq_plat_wide_support4.alive_count() == 0)
    sq_plat_wide_support1.set_task("0xAC2C587F")
    sleep_until(sq_plat_wide_support3.alive_count() <= 1)
    sq_plat_wide_support3.set_task("0x3A8CE58F")
    sleep_until(sq_plat_thin_support2.alive_count() <= 1)
    sq_plat_wide_support2.set_task("0x185D9E52")
    sq_plat_wide_support3.set_task("0x185D9E52")

# the first gate's squads (placed on the ground: the gate's own drop is not written)
script sc_gate_one():
    pt_warpgate1.reset()
    sleep_until(pt_warpgate1.is_triggered())
    sleep(1)
    sq_warpgate1_support1.set_task("0xAC171CF7")
    carry_mark(sq_warpgate1_support1)
    sq_warpgate1_support1.place()
    sq_warpgate1_support3.set_task("0xAC171CF7")
    carry_mark(sq_warpgate1_support3)
    sq_warpgate1_support3.place()
    sleep_until(sq_warpgate1_support1.alive_count() <= 2)
    sq_warpgate1_support1.set_task("0x80C9B1F0")
    sq_warpgate1_support3.set_task("0x80C9B1F0")

script sc_gate_two():
    pt_warpgate2.reset()
    sleep_until(pt_warpgate2.is_triggered())
    sleep(1)
    sq_warpgate2_support1.set_task("0x64B8747A")
    carry_mark(sq_warpgate2_support1)
    sq_warpgate2_support1.place()
    sq_warpgate2_support4.set_task("0xF23A76E1")
    carry_mark(sq_warpgate2_support4)
    sq_warpgate2_support4.place()
    sq_warpgate2_support2.set_task("0x64B8747A")
    carry_mark(sq_warpgate2_support2)
    sq_warpgate2_support2.place()
    sleep_until(sq_warpgate2_support4.alive_count() <= 2)
    sq_warpgate2_support1.set_task("0x7FC280D9")
    sq_warpgate2_support2.set_task("0x7FC280D9")
    sq_warpgate2_support4.set_task("0x4E9047FD")

# the squads that stand by gates 3, 4 and 5 are placed when their trigger is reached
script sc_gates_resident():
    pt_warpgate3and4and5resident.reset()
    sleep_until(pt_warpgate3and4and5resident.is_triggered())
    sleep(1)
    sq_warpgate3_support1.set_task("0x3D02BDC8")
    carry_mark(sq_warpgate3_support1)
    sq_warpgate3_support1.place()
    sq_warpgate4_major_anchor1.set_task("0x54F2200A")
    carry_mark(sq_warpgate4_major_anchor1)
    sq_warpgate4_major_anchor1.place()
    sq_warpgate4_support1.set_task("0x0AA58791")
    carry_mark(sq_warpgate4_support1)
    sq_warpgate4_support1.place()
    sq_warpgate5_support1.set_task("0x5CC353D6")
    carry_mark(sq_warpgate5_support1)
    sq_warpgate5_support1.place()

# gate 3's second squad 2 s after the shared trigger, gate 5's 3 s after it
script sc_gates_late():
    pt_warpgate3and4and5.reset()
    sleep_until(pt_warpgate3and4and5.is_triggered())
    sleep(2)
    sq_warpgate3_support2.set_task("0x9D6DEEFC")
    carry_mark(sq_warpgate3_support2)
    sq_warpgate3_support2.place()
    sleep(1)
    sq_warpgate5_support2.set_task("0x9D6DEEFC")
    carry_mark(sq_warpgate5_support2)
    sq_warpgate5_support2.place()
    sq_warpgate4_support2.set_task("0x9D6DEEFC")
    carry_mark(sq_warpgate4_support2)
    sq_warpgate4_support2.place()

# the gates are done once every squad placed for them is dead (ours: the gates' own squads are not written)
script sc_gates_done():
    sleep_until(pt_warpgate3and4and5.is_triggered())
    sleep_until(squads_dead([sq_plat_wide_support1, sq_plat_wide_support2, sq_plat_wide_support3, sq_plat_wide_support4, sq_plat_wide_cloud, sq_plat_thin_support1, sq_plat_thin_support2, sq_warpgate1_support1, sq_warpgate1_support3, sq_warpgate1_support4, sq_warpgate2_support1, sq_warpgate2_support4, sq_warpgate2_support2, sq_warpgate2_support3, sq_warpgate3_support1, sq_warpgate4_major_anchor1, sq_warpgate4_support1, sq_warpgate5_support1, sq_warpgate3_support2, sq_warpgate5_support2, sq_warpgate4_support2], []))
    gates_done = true

def gates_cleared():
    return gates_done

def begin_clear():
    sc_clear.wake()

script sc_clear():
    place_squads([sq_warpgate5_support_infinite], [])
    sleep_until(squads_dead([sq_warpgate5_support_infinite], []))
    sleep(3)
    clear_done = true

def clear_cleared():
    return clear_done
