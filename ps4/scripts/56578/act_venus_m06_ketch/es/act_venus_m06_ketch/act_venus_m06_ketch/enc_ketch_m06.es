# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_venus_m06_ketch\act_venus_m06_ketch\enc_ketch_m06.es
#
# The ketch: the encounter of phase_ketch_goto_throne and phase_ketch_kill_captain, in the bundle
# enc_ketch_m06 (slice set 88). The equipment, hall and control squads (the control room's anchor,
# servitor and right side squad), the throne's squads and the captain (squad sq_throne_captain,
# member __captain) with his shanks. Not written: the left side squad, his dregs and vandals (not
# in the recording), the candy objects (explosive), the squad groups (the rows list no children)
# and the encounter's AI objective.

@activity_bundle("enc_ketch_m06")
bool throne_done = false
bool throne_placed = false
trigger_volume tv_hall
player_trigger pt_hall bind(tv_hall)
trigger_volume tv_right_mc
player_trigger pt_right_mc bind(tv_right_mc)
trigger_volume tv_front_throne
player_trigger pt_front_throne bind(tv_front_throne)
trigger_volume tv_throne
player_trigger pt_throne bind(tv_throne)
trigger_volume tv_spawn01
player_trigger pt_spawn01 bind(tv_spawn01)
trigger_volume tv_spawn02
player_trigger pt_spawn02 bind(tv_spawn02)
squad_member sq_throne_captain__captain
squad sq_equipment01
objective obj_ketch_m06
squad sq_equipment03
squad sq_hall_dregs
squad sq_hall_vandals
squad sq_control_anchor
squad sq_control01
squad sq_control02
squad sq_control03
squad sq_control_servitor
squad sq_equipment02
squad sq_control_right_mc
squad sq_throne_front
squad sq_throne_back
squad sq_throne_captain
squad sq_captain_shanks01
squad sq_captain_shanks02

# his entrance, as a recording of the original orders it
command_script cs_entrance_captain():
    scripted_sequence("0xAC48BEB4")

def arm_squad(sq):
    sq.set_objective(obj_ketch_m06)

def place_group(squads):
    for sq in squads:
        arm_squad(sq)
        sq.place()

def place_arrays(groups):
    for group in groups:
        for sq in group:
            arm_squad(sq)
            sq.place()

def place_squads(squads, groups):
    place_group(squads)
    place_arrays(groups)

def group_dead(squads):
    for sq in squads:
        if sq.alive_count() > 0:
            return false
    return true

def arrays_dead(groups):
    for group in groups:
        for sq in group:
            if sq.alive_count() > 0:
                return false
    return true

def squads_dead(squads, groups):
    return group_dead(squads) and arrays_dead(groups)

# Place a group (single squads and arrays of squads) and wait for it to be dead.
def fight(squads, groups):
    place_squads(squads, groups)
    sleep_until(squads_dead(squads, groups))

# A boss killed before it is seen standing must not hang the phase: wait
# briefly for it to stand, then for it to fall.
def wait_fall(boss):
    sleep_until_timeout(boss.is_alive(), 30)  # open value: ours
    sleep_until(not boss.is_alive())

def begin_approach():
    sc_approach.wake()

# Who comes when is Project Golden Age's recording of the original. The Captain stands on his throne from the start there; here he
# comes, with his entrance, as the party reaches the throne room.
script sc_approach():
    place_squads([sq_equipment01], [])
    sc_hall.wake()
    sc_equipment.wake()
    sc_right_mc.wake()
    sc_throne_guard.wake()

script sc_hall():
    pt_spawn01.reset()
    pt_hall.reset()
    sleep_until(pt_spawn01.is_triggered() or pt_hall.is_triggered())
    place_squads([sq_equipment03, sq_hall_dregs, sq_hall_vandals, sq_control_anchor, sq_control01, sq_control02, sq_control03], [])
    arm_squad(sq_control_servitor)
    sq_control_servitor.set_task("0x2CC3F813")  # ours (name match)
    sq_control_servitor.place()

script sc_equipment():
    pt_spawn02.reset()
    sleep_until(pt_spawn02.is_triggered())
    place_squads([sq_equipment02], [])

script sc_right_mc():
    pt_right_mc.reset()
    sleep_until(pt_right_mc.is_triggered())
    place_squads([sq_control_right_mc], [])

script sc_throne_guard():
    pt_front_throne.reset()
    pt_throne.reset()
    sleep_until(pt_spawn02.is_triggered() or pt_front_throne.is_triggered() or pt_throne.is_triggered())
    place_squads([sq_throne_front], [])
    arm_squad(sq_throne_back)
    sq_throne_back.set_task("0xA054CB6B")  # ours (name match)
    sq_throne_back.place()

def begin_throne():
    sc_throne.wake()

script sc_throne():
    place_squads([sq_throne_captain], [])
    sleep(0.5)
    sq_throne_captain__captain.execute(cs_entrance_captain())
    throne_placed = true
    sc_shanks.wake()
    wait_fall(sq_throne_captain__captain)
    throne_done = true

script sc_shanks():
    sleep_until_timeout(pt_throne.is_triggered() or sq_throne_captain__captain.get_health_fraction() <= 0.5, 40)
    place_squads([sq_captain_shanks01, sq_captain_shanks02], [])

def captain_placed():
    return throne_placed

def captain_dead():
    return throne_done

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return sq_equipment01.area_entered()
