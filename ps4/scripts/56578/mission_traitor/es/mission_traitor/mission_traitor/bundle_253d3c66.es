# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_traitor\mission_traitor\bundle_253d3c66.es
#
# The lower tower: the bundle 0x253d3c66 (slice set 96; no name found for it). The 56578 reference
# script's: the bottom and entrance Fallen, the major captain and blade vandals and two Vex packs
# stand on their tasks as the vanguard objective begins; the goblins advance at their volume; at
# the cloud's volume the sniper and the two shank reinforcements come in and the cloud drops the
# last Vex pack; the blade vandals go to the front at theirs; the vanguard is dead once the majors
# and the reinforcements are. The lift: when the console is used the console object comes on, the
# bridge's lock cage appears, the lift rises and the cage goes. The elevator's controls
# (pf_tower_elevator, an object with its filter and an import identifier, the same as the elevator
# objective's listener) are armed while the elevator objective runs and cleared when it ends
# (ours: the reference reads the objective's completion). Not written: the cloud's seven-second
# fade, the candy objects, the shield controller's use beyond its device position.

@activity_bundle(0x253d3c66)
bool vanguard_done = false
bool lift_up = false
objective obj_lower_tower_m09
squad sq_fallen_btm01
squad sq_fallen_sniper
squad sq_fallen_reinf_left
squad sq_fallen_reinf_right
squad sq_major_captain
squad sq_major_vandal_blade
squad sq_fallen_entrance
squad sq_vex_btm01
squad sq_vex_btm02
squad sq_vex_btm03
squad sq_cloud
trigger_volume tv_goblins_advance
player_trigger pt_goblins_advance bind(tv_goblins_advance)
trigger_volume tv_cloud
player_trigger pt_cloud bind(tv_cloud)
trigger_volume tv_blade_vandals
player_trigger pt_blade_vandals bind(tv_blade_vandals)
object o_bridge_lock_cage
object o_gravlift_shield_controller
mission_traitor_interact pf_tower_elevator
mission_traitor_squadwait cw_0
mission_traitor_squadwait cw_1
mission_traitor_squadwait cw_2
mission_traitor_squadwait cw_3
mission_traitor_squadwait cw_4

# The wait on a squad (ours, see mission_traitor_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == sq_major_captain:
        cw_0.mark()
    if sq == sq_major_vandal_blade:
        cw_1.mark()
    if sq == sq_fallen_sniper:
        cw_2.mark()
    if sq == sq_fallen_reinf_left:
        cw_3.mark()
    if sq == sq_fallen_reinf_right:
        cw_4.mark()
    pass

def squad_gone(sq):
    if sq == sq_major_captain:
        return cw_0.gone(sq_major_captain, "sq_major_captain", true, "in the last fight of this world, before its end")
    if sq == sq_major_vandal_blade:
        return cw_1.gone(sq_major_vandal_blade, "sq_major_vandal_blade", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_sniper:
        return cw_2.gone(sq_fallen_sniper, "sq_fallen_sniper", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_reinf_left:
        return cw_3.gone(sq_fallen_reinf_left, "sq_fallen_reinf_left", true, "in the last fight of this world, before its end")
    if sq == sq_fallen_reinf_right:
        return cw_4.gone(sq_fallen_reinf_right, "sq_fallen_reinf_right", true, "in the last fight of this world, before its end")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(sq_major_captain, "sq_major_captain", true, "in the last fight of this world, before its end") or held
        held = cw_1.observe(sq_major_vandal_blade, "sq_major_vandal_blade", true, "in the last fight of this world, before its end") or held
        held = cw_2.observe(sq_fallen_sniper, "sq_fallen_sniper", true, "in the last fight of this world, before its end") or held
        held = cw_3.observe(sq_fallen_reinf_left, "sq_fallen_reinf_left", true, "in the last fight of this world, before its end") or held
        held = cw_4.observe(sq_fallen_reinf_right, "sq_fallen_reinf_right", true, "in the last fight of this world, before its end") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_traitor: no squad report from the game yet in this world: waits hold")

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

# The elevator's controls (ours: what using them does is not written): armed while the elevator objective runs, cleared when it ends.
def arm_elevator():
    pf_tower_elevator.arm()

def disarm_elevator():
    pf_tower_elevator.disarm()

def begin_vanguard():
    sc_lower_tower.wake()
    sc_goblins_advance.wake()
    sc_cloud.wake()
    sc_blade_vandals.wake()
    sc_vanguard.wake()

# the bottom, the entrance and the vanguard stand from the load (here: as the vanguard objective begins)
script sc_lower_tower():
    o_gravlift_shield_controller.create()
    sq_fallen_btm01.set_objective(obj_lower_tower_m09)
    sq_fallen_btm01.set_task("0xF9F77430")
    sq_fallen_btm01.place()
    sq_fallen_entrance.set_objective(obj_lower_tower_m09)
    sq_fallen_entrance.set_task("0xB876BBD4")
    sq_fallen_entrance.place()
    sq_major_vandal_blade.set_objective(obj_lower_tower_m09)
    sq_major_vandal_blade.set_task("0x55E1B71C")
    carry_mark(sq_major_vandal_blade)
    sq_major_vandal_blade.place()
    sq_major_captain.set_objective(obj_lower_tower_m09)
    sq_major_captain.set_task("0x2D3D27FD")
    carry_mark(sq_major_captain)
    sq_major_captain.place()
    sq_vex_btm01.set_objective(obj_lower_tower_m09)
    sq_vex_btm01.set_task("0x6CA06FA2")
    sq_vex_btm01.place()
    sq_vex_btm02.set_objective(obj_lower_tower_m09)
    sq_vex_btm02.set_task("0x3B4AFA85")
    sq_vex_btm02.place()

script sc_goblins_advance():
    pt_goblins_advance.reset()
    sleep_until(pt_goblins_advance.is_triggered())
    sq_vex_btm02.set_task("0x4F08DC2B")

# the reinforcements: the sniper and the shanks walk in, the cloud drops the last Vex pack
script sc_cloud():
    pt_cloud.reset()
    sleep_until(pt_cloud.is_triggered())
    sq_fallen_sniper.set_objective(obj_lower_tower_m09)
    sq_fallen_sniper.set_task("0x3E6545DC")
    carry_mark(sq_fallen_sniper)
    sq_fallen_sniper.place()
    sq_fallen_reinf_left.set_objective(obj_lower_tower_m09)
    sq_fallen_reinf_left.set_task("0x516459E5")
    carry_mark(sq_fallen_reinf_left)
    sq_fallen_reinf_left.place()
    sq_fallen_reinf_right.set_objective(obj_lower_tower_m09)
    sq_fallen_reinf_right.set_task("0x516459E5")
    carry_mark(sq_fallen_reinf_right)
    sq_fallen_reinf_right.place()
    sq_cloud.set_objective(obj_lower_tower_m09)
    sq_cloud.set_task("0x516459E5")
    sq_cloud.place()
    sq_vex_btm03.set_objective(obj_lower_tower_m09)
    sq_vex_btm03.set_task("0x29F4E622")
    sq_vex_btm03.place()

script sc_blade_vandals():
    pt_blade_vandals.reset()
    sleep_until(pt_blade_vandals.is_triggered())
    sq_major_vandal_blade.set_task("0xAD141C5E")

# the vanguard is the majors and the reinforcements, so it can only be dead once the reinforcements are in
script sc_vanguard():
    sleep_until(pt_cloud.is_triggered())
    sleep(1)
    sleep_until(squads_dead([sq_major_captain, sq_major_vandal_blade, sq_fallen_sniper, sq_fallen_reinf_left, sq_fallen_reinf_right], []))
    vanguard_done = true

def vanguard_cleared():
    return vanguard_done

def elevator_used():
    return pf_tower_elevator.used()

# the console is used: it comes on, the cage over the bridge appears, the lift and the shield controller come up and the cage goes
def begin_lift():
    sc_grav_lift.wake()

script sc_grav_lift():
    sleep(2)
    pf_tower_elevator._object.set_device_position(0.1)
    o_bridge_lock_cage.create()
    sleep(3)
    pf_tower_elevator._object.set_device_position(1)
    sleep(2)
    o_bridge_lock_cage.set_device_position(1)
    o_gravlift_shield_controller.set_device_position(1)
    sleep(1)
    o_bridge_lock_cage.delete_object()
    lift_up = true

def lift_is_up():
    return lift_up
