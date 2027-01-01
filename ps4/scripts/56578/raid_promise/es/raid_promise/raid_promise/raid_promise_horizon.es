# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\raid_promise\raid_promise\raid_promise_horizon.es
#
# The war rig: the encounter of horizon_phase (and the cutscene of
# horizon_cinematic_phase, whose row is in this bundle), in bundle 2314113959
# (fnv1("raid_promise_horizon")). The community's Siege Engine fight
# (Destinypedia, unverified): a wall walk, the Engine's advance, skiffs that
# drop its parts, and the drop-off. Authored from the row names and the
# community description. Ours, not data: the seven progress triggers of the
# first stage wake the first stage's squads one step at a time (six melee
# squads, the snipers at the second and fourth step, the final wave at the
# seventh); the web mines stand from the start; the skiffs come at the fourth
# step. The second stage brings the small squads and the carry skiff, then the
# drop squad with the rig's captain, the large squads, the exploder shanks, the
# reinforcements, the rig skiff, the return skiff and the final rig squads; the
# stage ends when the party reaches the encounter-complete trigger. The seven
# progress triggers are declared without their volumes (the rows pair them by
# index, but an array member cannot be bound here). Not written:
# the remaining hard-mode squads, the war rig's repair and record
# timers (no length in the rows, no source), the carry-object
# boundaries (no player-readable state), the cinematic teleports, the
# resurrection prototype, the flight paths of the second stage's skiffs (README,
# open items). The first stage's two skiffs fly in on the way named after each,
# wait and leave (README).

@activity_bundle("raid_promise_horizon")
objective obj_p1
objective obj_p2
objective obj_hardmode
squad sq_tank_hard
object o_war_rig
# The only three named part objects on this build carry the hard suffix.
# Shared until the normal spawn source is established. The checks share
# one volume but filter separately, so each delivery can count only once.
# The carry check spans the entire playable area, including the drop.
# Restrict each part to the rig checkpoint using its own filter. A fresh
# held-to-free report and two consecutive samples inside are a provisional
# installation signal. The export exposes no separate repair sockets.
object_filter of_carry_object_any
trigger_volume tv_p2_carry_object_progress_1
trigger_volume tv_p2_carry_object_progress_2
safe_zone om_p2_carry_object_progress_1 bind(tv_p2_carry_object_progress_1)
safe_zone om_p2_carry_object_progress_2 bind(tv_p2_carry_object_progress_2)
trigger_volume tv_war_rig_cp
trigger_volume tv_p2_carry_object_check
device d_war_rig
object o_carry_object_a_hard
object_filter of_carry_object_a
safe_zone om_p2_carry_object_check_a bind(tv_p2_carry_object_check)
bool installed_a = false
object o_carry_object_b_hard
object_filter of_carry_object_b
safe_zone om_p2_carry_object_check_b bind(tv_p2_carry_object_check)
bool installed_b = false
object o_carry_object_c_hard
object_filter of_carry_object_c
safe_zone om_p2_carry_object_check_c bind(tv_p2_carry_object_check)
bool installed_c = false
static_array<object, 10> o_p1_web_mine
static_array<squad, 6> sq_p1_melee
static_array<squad, 2> sq_p1_vandal_snipers
squad sq_p1_final_wave
squad sq_p1_skiff_left
squad_member sq_p1_skiff_left__pilot
control_point_set cps_p1_skiff_left
squad sq_p1_skiff_right
squad_member sq_p1_skiff_right__pilot
control_point_set cps_p1_skiff_right
c_command_script __cs
squad sq_p2_vandal_snipers
squad sq_p2_captain_sm
squad sq_p2_captain_lg
squad sq_p2_dreg_shrapnel_sm
squad sq_p2_dreg_shrapnel_lg
squad sq_p2_vandal_shock_sm
squad sq_p2_vandal_shock_lg
squad sq_p2_skiff_carry_object
squad sq_p2_skiff_war_rig
squad sq_p2_drop_squad_war_rig_cpt
squad_member sq_p2_drop_squad_war_rig_cpt__captain
squad sq_p2_drop_squad_war_rig_vandals
static_array<squad, 3> sq_p2_exploder_shanks
static_array<squad, 2> sq_p2_final_rig_seq
squad sq_p2_skiff_carry_object_return
static_array<squad, 4> sq_p2_reinforcements
raid_promise_cutscene war_rig_intro_cinematic
static_array<player_trigger, 7> pt_p1_player_progress
trigger_volume tv_encounter_complete
player_trigger pt_encounter_complete bind(tv_encounter_complete)
bool first_stage_done = false
bool repairs_closed = false
bool encounter_done = false
raid_promise_squadwait cw_0
raid_promise_squadwait cw_1
raid_promise_squadwait cw_2
raid_promise_squadwait cw_3
raid_promise_squadwait cw_4
raid_promise_squadwait cw_5
raid_promise_squadwait cw_6
raid_promise_squadwait cw_7
raid_promise_squadwait cw_8
raid_promise_squadwait cw_9
raid_promise_squadwait cw_10
raid_promise_squadwait cw_11
raid_promise_squadwait cw_12
raid_promise_squadwait cw_13
raid_promise_squadwait cw_14
raid_promise_squadwait cw_15
raid_promise_squadwait cw_16
raid_promise_squadwait cw_17
raid_promise_squadwait cw_18
raid_promise_squadwait cw_19
raid_promise_squadwait cw_20
trigger_volume tv_cinematic_start
player_monitor pm_cinematic_start bind(tv_cinematic_start)

# The wait on a squad (ours, see raid_promise_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
bool seq_at_db722568 = false  # recorded sequences
bool seq_at_c4bc7a02 = false  # recorded sequences
def carry_mark(sq):
    if sq == sq_p1_final_wave:
        cw_0.mark()
    if sq == sq_p2_vandal_snipers:
        cw_1.mark()
    if sq == sq_p2_captain_sm:
        cw_2.mark()
    if sq == sq_p2_dreg_shrapnel_sm:
        cw_3.mark()
    if sq == sq_p2_vandal_shock_sm:
        cw_4.mark()
    if sq == sq_p2_skiff_carry_object:
        cw_5.mark()
    if sq == sq_p2_captain_lg:
        cw_6.mark()
    if sq == sq_p2_dreg_shrapnel_lg:
        cw_7.mark()
    if sq == sq_p2_vandal_shock_lg:
        cw_8.mark()
    if sq == sq_p2_exploder_shanks[0]:
        cw_9.mark()
    if sq == sq_p2_exploder_shanks[1]:
        cw_10.mark()
    if sq == sq_p2_exploder_shanks[2]:
        cw_11.mark()
    if sq == sq_p2_skiff_war_rig:
        cw_12.mark()
    if sq == sq_p2_skiff_carry_object_return:
        cw_13.mark()
    if sq == sq_p2_final_rig_seq[0]:
        cw_14.mark()
    if sq == sq_p2_final_rig_seq[1]:
        cw_15.mark()
    if sq == sq_p2_reinforcements[0]:
        cw_16.mark()
    if sq == sq_p2_reinforcements[1]:
        cw_17.mark()
    if sq == sq_p2_reinforcements[2]:
        cw_18.mark()
    if sq == sq_p2_reinforcements[3]:
        cw_19.mark()
    if sq == sq_p2_drop_squad_war_rig_cpt:
        cw_20.mark()
    pass

def squad_gone(sq):
    if sq == sq_p1_final_wave:
        return cw_0.gone(sq_p1_final_wave, "sq_p1_final_wave", false, "")
    if sq == sq_p2_vandal_snipers:
        return cw_1.gone(sq_p2_vandal_snipers, "sq_p2_vandal_snipers", false, "")
    if sq == sq_p2_captain_sm:
        return cw_2.gone(sq_p2_captain_sm, "sq_p2_captain_sm", false, "")
    if sq == sq_p2_dreg_shrapnel_sm:
        return cw_3.gone(sq_p2_dreg_shrapnel_sm, "sq_p2_dreg_shrapnel_sm", false, "")
    if sq == sq_p2_vandal_shock_sm:
        return cw_4.gone(sq_p2_vandal_shock_sm, "sq_p2_vandal_shock_sm", false, "")
    if sq == sq_p2_skiff_carry_object:
        return cw_5.skip("sq_p2_skiff_carry_object")
    if sq == sq_p2_captain_lg:
        return cw_6.gone(sq_p2_captain_lg, "sq_p2_captain_lg", false, "")
    if sq == sq_p2_dreg_shrapnel_lg:
        return cw_7.gone(sq_p2_dreg_shrapnel_lg, "sq_p2_dreg_shrapnel_lg", false, "")
    if sq == sq_p2_vandal_shock_lg:
        return cw_8.gone(sq_p2_vandal_shock_lg, "sq_p2_vandal_shock_lg", false, "")
    if sq == sq_p2_exploder_shanks[0]:
        return cw_9.gone(sq_p2_exploder_shanks[0], "sq_p2_exploder_shanks[0]", false, "")
    if sq == sq_p2_exploder_shanks[1]:
        return cw_10.gone(sq_p2_exploder_shanks[1], "sq_p2_exploder_shanks[1]", false, "")
    if sq == sq_p2_exploder_shanks[2]:
        return cw_11.gone(sq_p2_exploder_shanks[2], "sq_p2_exploder_shanks[2]", false, "")
    if sq == sq_p2_skiff_war_rig:
        return cw_12.skip("sq_p2_skiff_war_rig")
    if sq == sq_p2_skiff_carry_object_return:
        return cw_13.skip("sq_p2_skiff_carry_object_return")
    if sq == sq_p2_final_rig_seq[0]:
        return cw_14.gone(sq_p2_final_rig_seq[0], "sq_p2_final_rig_seq[0]", false, "")
    if sq == sq_p2_final_rig_seq[1]:
        return cw_15.gone(sq_p2_final_rig_seq[1], "sq_p2_final_rig_seq[1]", false, "")
    if sq == sq_p2_reinforcements[0]:
        return cw_16.gone(sq_p2_reinforcements[0], "sq_p2_reinforcements[0]", false, "")
    if sq == sq_p2_reinforcements[1]:
        return cw_17.gone(sq_p2_reinforcements[1], "sq_p2_reinforcements[1]", false, "")
    if sq == sq_p2_reinforcements[2]:
        return cw_18.gone(sq_p2_reinforcements[2], "sq_p2_reinforcements[2]", false, "")
    if sq == sq_p2_reinforcements[3]:
        return cw_19.gone(sq_p2_reinforcements[3], "sq_p2_reinforcements[3]", false, "")
    if sq == sq_p2_drop_squad_war_rig_cpt:
        return cw_20.gone(sq_p2_drop_squad_war_rig_cpt, "sq_p2_drop_squad_war_rig_cpt", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_p1_final_wave, "sq_p1_final_wave", false, "") or held
        held = cw_1.observe(sq_p2_vandal_snipers, "sq_p2_vandal_snipers", false, "") or held
        held = cw_2.observe(sq_p2_captain_sm, "sq_p2_captain_sm", false, "") or held
        held = cw_3.observe(sq_p2_dreg_shrapnel_sm, "sq_p2_dreg_shrapnel_sm", false, "") or held
        held = cw_4.observe(sq_p2_vandal_shock_sm, "sq_p2_vandal_shock_sm", false, "") or held
        held = cw_6.observe(sq_p2_captain_lg, "sq_p2_captain_lg", false, "") or held
        held = cw_7.observe(sq_p2_dreg_shrapnel_lg, "sq_p2_dreg_shrapnel_lg", false, "") or held
        held = cw_8.observe(sq_p2_vandal_shock_lg, "sq_p2_vandal_shock_lg", false, "") or held
        held = cw_9.observe(sq_p2_exploder_shanks[0], "sq_p2_exploder_shanks[0]", false, "") or held
        held = cw_10.observe(sq_p2_exploder_shanks[1], "sq_p2_exploder_shanks[1]", false, "") or held
        held = cw_11.observe(sq_p2_exploder_shanks[2], "sq_p2_exploder_shanks[2]", false, "") or held
        held = cw_14.observe(sq_p2_final_rig_seq[0], "sq_p2_final_rig_seq[0]", false, "") or held
        held = cw_15.observe(sq_p2_final_rig_seq[1], "sq_p2_final_rig_seq[1]", false, "") or held
        held = cw_16.observe(sq_p2_reinforcements[0], "sq_p2_reinforcements[0]", false, "") or held
        held = cw_17.observe(sq_p2_reinforcements[1], "sq_p2_reinforcements[1]", false, "") or held
        held = cw_18.observe(sq_p2_reinforcements[2], "sq_p2_reinforcements[2]", false, "") or held
        held = cw_19.observe(sq_p2_reinforcements[3], "sq_p2_reinforcements[3]", false, "") or held
        held = cw_20.observe(sq_p2_drop_squad_war_rig_cpt, "sq_p2_drop_squad_war_rig_cpt", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("raid_promise: no squad report from the game yet in this world: waits hold")

# The film is of the Engine starting up before the party at the first barricade (the row's own monitor; that it starts there is from
# what players wrote down).
def at_barricade():
    return pm_cinematic_start.test_any_inside()

def show_engine():
    o_war_rig.create()

def play_intro():
    war_rig_intro_cinematic.play()

def intro_done():
    return war_rig_intro_cinematic.done()

incident_listener feed

def begin():
    sc_war_rig.wake()

def place_group(squads, objective_row):
    for sq in squads:
        sq.set_objective(objective_row)
        carry_mark(sq)
        sq.place()

def group_dead(squads):
    ok = true
    for sq in squads:
        if not squad_gone(sq):
            ok = false
    return ok

def second_stage_small():
    return [sq_p2_vandal_snipers, sq_p2_captain_sm, sq_p2_dreg_shrapnel_sm, sq_p2_vandal_shock_sm, sq_p2_skiff_carry_object]

def heroic():
    return obj_p2.is_activity_hash("0x52bb19d0") or obj_p2.is_activity_hash("0x19a3bc56") or obj_p2.is_activity_hash("0xc80c4bbf")

def second_stage_large():
    if heroic():
        return [sq_p2_dreg_shrapnel_lg, sq_p2_vandal_shock_lg, sq_p2_exploder_shanks[0], sq_p2_exploder_shanks[1], sq_p2_exploder_shanks[2]]
    return [sq_p2_captain_lg, sq_p2_dreg_shrapnel_lg, sq_p2_vandal_shock_lg, sq_p2_exploder_shanks[0], sq_p2_exploder_shanks[1], sq_p2_exploder_shanks[2]]

def second_stage_last():
    return [sq_p2_skiff_war_rig, sq_p2_skiff_carry_object_return, sq_p2_final_rig_seq[0], sq_p2_final_rig_seq[1], sq_p2_reinforcements[0], sq_p2_reinforcements[1], sq_p2_reinforcements[2], sq_p2_reinforcements[3]]

# A spot the party ran past counts once it trips a later one.
def reached(step):
    for i in range(step, 7):
        if pt_p1_player_progress[i].is_triggered():
            return true
    return false

# The first stage: one progress trigger at a time. The Engine doesn't wait for the party: two minutes after one step the next one comes by
# itself (the time is ours), so a spot that never reports can't hold the raid.
script sc_first_stage():
    o_war_rig.create()
    for mine in o_p1_web_mine:
        mine.create()
    for checkpoint in pt_p1_player_progress:
        checkpoint.reset()
    for step in range(0, 7):
        if step == 0:
            sleep_until(reached(0))
        else:
            sleep_until_timeout(reached(step), 120)
        if step < 6:
            place_group([sq_p1_melee[step]], obj_p1)
        if step == 1:
            place_group([sq_p1_vandal_snipers[0]], obj_p1)
        if step == 3:
            place_group([sq_p1_vandal_snipers[1]], obj_p1)
            sc_fly_sq_p1_skiff_left.wake()
            sc_fly_sq_p1_skiff_right.wake()
        if step == 6:
            place_group([sq_p1_final_wave], obj_p1)
    sleep_until(group_dead([sq_p1_final_wave]))
    first_stage_done = true
    seq_at_db722568 = true  # recorded sequences
    feed.announce("0xBB5E484A")  # The Siege Engine has suffered a hull breach

# The first stage's ships (ours: strike-gen/ships.mjs): in, a wait, off again.
script sc_fly_sq_p1_skiff_left():
    sq_p1_skiff_left.set_objective(obj_p1)
    sq_p1_skiff_left__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_p1_skiff_left, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_p1_skiff_left, 1, false)
    __cs.move_to(cps_p1_skiff_left, 2, false)
    __cs.move_to(cps_p1_skiff_left, 3, true)
    __cs.set_channel_scalar("doors", 1)
    sq_p1_skiff_left__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_p1_skiff_left__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "exit_25")
    sq_p1_skiff_left__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_p1_skiff_left__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_p1_skiff_left__pilot.remove()

script sc_fly_sq_p1_skiff_right():
    sq_p1_skiff_right.set_objective(obj_p1)
    sq_p1_skiff_right__pilot.place()
    __cs.clear()
    __cs.snap_to(cps_p1_skiff_right, 0)
    __cs.ability("dropship", "enter_45")
    __cs.move_to(cps_p1_skiff_right, 1, false)
    __cs.move_to(cps_p1_skiff_right, 2, false)
    __cs.move_to(cps_p1_skiff_right, 3, false)
    __cs.move_to(cps_p1_skiff_right, 4, true)
    __cs.set_channel_scalar("doors", 1)
    sq_p1_skiff_right__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_p1_skiff_right__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sleep(12)  # ours: which squads it brings is not known, they are placed as before
    __cs.clear()
    __cs.set_channel_scalar("doors", 0)
    __cs.ability("dropship", "exit_25")
    sq_p1_skiff_right__pilot.execute(__cs)
    sleep(2)
    sleep_until_timeout(sq_p1_skiff_right__pilot.get_command_script_state() != e_command_script_state.executing, 40)
    sq_p1_skiff_right__pilot.remove()

def drop_parts():
    of_carry_object_any.clear()
    of_carry_object_any.add(o_carry_object_a_hard)
    of_carry_object_any.add(o_carry_object_b_hard)
    of_carry_object_any.add(o_carry_object_c_hard)
    om_p2_carry_object_progress_1.set_filter(of_carry_object_any)
    om_p2_carry_object_progress_2.set_filter(of_carry_object_any)
    installed_a = false
    of_carry_object_a.clear()
    of_carry_object_a.add(o_carry_object_a_hard)
    of_carry_object_a.keep_in(tv_war_rig_cp)
    om_p2_carry_object_check_a.set_filter(of_carry_object_a)
    o_carry_object_a_hard.make_carryable()
    o_carry_object_a_hard.create()
    installed_b = false
    of_carry_object_b.clear()
    of_carry_object_b.add(o_carry_object_b_hard)
    of_carry_object_b.keep_in(tv_war_rig_cp)
    om_p2_carry_object_check_b.set_filter(of_carry_object_b)
    o_carry_object_b_hard.make_carryable()
    o_carry_object_b_hard.create()
    installed_c = false
    of_carry_object_c.clear()
    of_carry_object_c.add(o_carry_object_c_hard)
    of_carry_object_c.keep_in(tv_war_rig_cp)
    om_p2_carry_object_check_c.set_filter(of_carry_object_c)
    o_carry_object_c_hard.make_carryable()
    o_carry_object_c_hard.create()
    repairs_closed = false
    sc_install_parts.wake()

def released_here(part, zone):
    # Script polls can be 0.6 s apart on the 10 Hz activity host.
    return zone.any_objects_are_inside() and part.released_within(1.5)

def recover_part(part, zone, stale):
    if part.lost_carry_for(3):
        part.delete_object()
        part.make_carryable()
        part.create()
        # The replacement starts at the skiff. A lingering positive
        # checkpoint report belongs to the missing part.
        return zone.any_objects_are_inside()
    return stale and zone.any_objects_are_inside()

script sc_install_parts():
    stale_a = false
    stale_b = false
    stale_c = false
    a = false
    b = false
    c = false
    while not repairs_closed and not (installed_a and installed_b and installed_c):
        sleep(0.1)
        if repairs_closed:
            break
        now_a = not installed_a and not stale_a and released_here(o_carry_object_a_hard, om_p2_carry_object_check_a)
        if a and now_a:
            installed_a = true
            o_carry_object_a_hard.delete_object()
        a = now_a
        if not installed_a:
            stale_a = recover_part(o_carry_object_a_hard, om_p2_carry_object_check_a, stale_a)
        now_b = not installed_b and not stale_b and released_here(o_carry_object_b_hard, om_p2_carry_object_check_b)
        if b and now_b:
            installed_b = true
            o_carry_object_b_hard.delete_object()
        b = now_b
        if not installed_b:
            stale_b = recover_part(o_carry_object_b_hard, om_p2_carry_object_check_b, stale_b)
        now_c = not installed_c and not stale_c and released_here(o_carry_object_c_hard, om_p2_carry_object_check_c)
        if c and now_c:
            installed_c = true
            o_carry_object_c_hard.delete_object()
        c = now_c
        if not installed_c:
            stale_c = recover_part(o_carry_object_c_hard, om_p2_carry_object_check_c, stale_c)

script sc_war_rig():
    sc_first_stage.wake()
    sleep_until(first_stage_done)
    place_group(second_stage_small(), obj_p2)
    sleep_until(group_dead(second_stage_small()))
    feed.announce("0xACEFB569")  # Meksis locked down the Siege Engine
    drop_parts()
    place_group([sq_p2_drop_squad_war_rig_cpt, sq_p2_drop_squad_war_rig_vandals], obj_p2)
    # The escort fights along the return route. The captain guards the rig,
    # but the party can carry past the Walker and surviving reinforcements.
    if heroic():
        place_group([sq_tank_hard], obj_hardmode)
    place_group(second_stage_large(), obj_p2)
    sleep_until(om_p2_carry_object_progress_1.any_objects_are_inside() or om_p2_carry_object_progress_2.any_objects_are_inside() or installed_a or installed_b or installed_c or group_dead(second_stage_large()))
    place_group(second_stage_last(), obj_p2)
    sleep_until(group_dead([sq_p2_drop_squad_war_rig_cpt]))
    # Leave time for relays after the captain falls. A missing socket
    # report must not keep the recovery thread replacing parts forever.
    sleep_until_timeout(installed_a and installed_b and installed_c, 120)
    repairs_closed = true
    if not (installed_a and installed_b and installed_c):
        o_carry_object_a_hard.delete_object()
        o_carry_object_b_hard.delete_object()
        o_carry_object_c_hard.delete_object()
    feed.announce("0xB517178B")  # Siege Engine is now fully operational
    d_war_rig.set_device_position(1)
    seq_at_c4bc7a02 = true  # recorded sequences
    pt_encounter_complete.reset_for_new_entry()
    pt_encounter_complete.reset()
    sleep_until(pt_encounter_complete.is_triggered())
    encounter_done = true

def cleared():
    return encounter_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_p1_final_wave.area_entered()

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(seq_at_db722568)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x7af")

@startup()
script seq_cue_2():
    sleep_until(seq_at_c4bc7a02)
    c_lifetime_script_utilities.get_lifetime_sensor().cue_music("0xee9c5f34", "music", "0x6faf")
# end of recorded sequences
