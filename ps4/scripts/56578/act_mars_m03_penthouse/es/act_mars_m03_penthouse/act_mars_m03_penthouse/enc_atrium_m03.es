# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\act_mars_m03_penthouse\act_mars_m03_penthouse\enc_atrium_m03.es
#
# The office and atrium: the encounter of phase_m03_atrium_goto and phase_m03_atrium, in the
# bundle enc_atrium_m03 (slice set 0). Six office Cabal squads, the atrium's lower Cabal and Vex
# squads (with the Vex clouds and a minotaur) and its upper Cabal squads (with a centurion).
# Authored from the row names; the order, and which squads come at which volume, are ours (the
# rows say neither). Not written: the dummy doors (objects), the squad groups (the rows list no
# children), the third office volume (pt_office_third), the atrium's landing, balcony and up
# volumes and the encounter's AI objectives.

@activity_bundle("enc_atrium_m03")
bool office_done = false
bool atrium_done = false
trigger_volume tv_office_entry
player_trigger pt_office_entry bind(tv_office_entry)
trigger_volume tv_office_third
player_trigger pt_office_third bind(tv_office_third)
trigger_volume tv_office_exit
player_trigger pt_office_exit bind(tv_office_exit)
trigger_volume tv_atrium_entry
player_trigger pt_atrium_entry bind(tv_atrium_entry)
trigger_volume tv_atrium_mid
player_trigger pt_atrium_mid bind(tv_atrium_mid)
trigger_volume tv_atrium_up
player_trigger pt_atrium_up bind(tv_atrium_up)
objective obj_atrium_m03_office
objective obj_atrium_m03_atrium
squad sq_office_cabal_support1
squad sq_office_cabal_support2
squad sq_office_cabal_support3
squad sq_office_cabal_support4
squad sq_office_cabal_support5
squad sq_office_cabal_support6
squad sq_atrium_dn_cabal_support1
squad sq_atrium_dn_cabal_support2
squad sq_atrium_dn_cabal_support3
squad sq_atrium_dn_cabal_support4
squad sq_atrium_dn_vex_cloud1
squad sq_atrium_dn_vex_cloud2
squad sq_atrium_dn_vex_anchor1
squad sq_atrium_dn_vex_support1
squad sq_atrium_dn_vex_support2
squad sq_atrium_up_cabal_anchor1
squad sq_atrium_up_cabal_support1
squad sq_atrium_up_cabal_support2
squad sq_atrium_up_cabal_support3
squad_member sq_atrium_dn_vex_cloud1__vex_cloud
squad_member sq_atrium_dn_vex_cloud2__vex_cloud
squad_member sq_atrium_up_cabal_anchor1__centurion
object o_dummy_door_low
object o_dummy_up_ele_door_ne
object o_dummy_up_ele_door_nw
object o_dummy_up_ele_door_se
object o_dummy_up_ele_door_sw
object o_dummy_dn_ele_door_sw
object o_dummy_dn_ele_door_ne
object o_dummy_dn_ele_door_nw
object o_dummy_dn_ele_door_se
object o_dummy_door_atrium_to_dt_portal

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

# One tick of a squad's thinning: true once a squad of this size has lost the given number of members.
def lost(sq, size, n):
    return sq.alive_count() <= size - n

# The office and the atrium. The squads, their tasks, their triggers and their waits are the values of the 56578-era reference script (build 41375: the 56578
# folder holds only its header); the task hashes are rows of this build's objectives. The elevator and portal doors stand open or shut as the party reaches
# the office, the first two office squads are out at once, and the rest come at their triggers.
def begin_office():
    for sq in [sq_office_cabal_support1, sq_office_cabal_support2, sq_office_cabal_support3, sq_office_cabal_support4, sq_office_cabal_support5, sq_office_cabal_support6]:
        sq.set_objective(obj_atrium_m03_office)
    for door in [o_dummy_door_low, o_dummy_up_ele_door_se, o_dummy_dn_ele_door_sw, o_dummy_dn_ele_door_ne, o_dummy_dn_ele_door_nw, o_dummy_dn_ele_door_se]:
        door.create()
        door.set_device_position(1)
    for door in [o_dummy_up_ele_door_ne, o_dummy_up_ele_door_nw, o_dummy_up_ele_door_sw, o_dummy_door_atrium_to_dt_portal]:
        door.create()
        door.set_device_position(0)
    sq_office_cabal_support1.set_task("0x2A038087")
    sq_office_cabal_support1.place()
    sq_office_cabal_support2.set_task("0xA176E21B")
    sq_office_cabal_support2.place()
    sc_office_second.wake()
    sc_office_third.wake()
    sc_office_front.wake()
    sc_office_back.wake()

script sc_office_second():
    pt_office_entry.reset()
    sleep_until(pt_office_entry.is_triggered())
    sleep(1)
    sq_office_cabal_support3.set_task("0x2A038084")
    sq_office_cabal_support3.place()
    sleep_until(lost(sq_office_cabal_support3, 2, 1))
    sq_office_cabal_support3.set_task("0xF26797C2")
    sleep_until(sq_office_cabal_support3.alive_count() == 0)
    sq_office_cabal_support3.set_task("0x7A8A82D7")

script sc_office_third():
    pt_office_third.reset()
    sleep_until(pt_office_third.is_triggered())
    sleep(1)
    sq_office_cabal_support5.set_task("0x2A038085")
    sq_office_cabal_support5.place()
    sleep_until(lost(sq_office_cabal_support5, 2, 1))
    sq_office_cabal_support5.set_task("0xD4835EF0")

script sc_office_front():
    sleep_until(lost(sq_office_cabal_support1, 2, 1))
    sq_office_cabal_support1.set_task("0x428AA904")

script sc_office_back():
    sleep_until(lost(sq_office_cabal_support2, 2, 1))
    sq_office_cabal_support1.set_task("0xE11B49CF")
    sq_office_cabal_support2.set_task("0xE11B49CF")

# a Vex cloud: placed, and 0.8 s later its squads are lowered (its flight is not written)
def cloud_up(cloud):
    cloud.place()
    sleep(0.8)

def begin_atrium():
    for sq in [sq_atrium_dn_cabal_support1, sq_atrium_dn_cabal_support2, sq_atrium_dn_cabal_support3, sq_atrium_dn_cabal_support4, sq_atrium_dn_vex_cloud1, sq_atrium_dn_vex_cloud2, sq_atrium_dn_vex_anchor1, sq_atrium_dn_vex_support1, sq_atrium_dn_vex_support2, sq_atrium_up_cabal_anchor1, sq_atrium_up_cabal_support1, sq_atrium_up_cabal_support2, sq_atrium_up_cabal_support3]:
        sq.set_objective(obj_atrium_m03_atrium)
    sc_atrium_down.wake()
    sc_atrium_up.wake()

script sc_atrium_down():
    pt_office_exit.reset()
    sleep_until(pt_office_exit.is_triggered())
    sleep(1.5)
    sq_atrium_dn_cabal_support1.set_task("0x791843AC")
    sq_atrium_dn_cabal_support1.place()
    pt_atrium_entry.reset()
    sleep_until(pt_atrium_entry.is_triggered())
    sleep(1)
    sq_atrium_dn_cabal_support1.set_task("0x12989F93")
    sq_atrium_dn_cabal_support3.set_task("0xAC9556B9")
    sq_atrium_dn_cabal_support3.place()
    sq_atrium_dn_cabal_support4.set_task("0xDA3FE181")
    sq_atrium_dn_cabal_support4.place()
    sc_atrium_cabal.wake()
    sc_cloud_one.wake()
    sleep(2)
    sc_cloud_two.wake()

script sc_cloud_one():
    cloud_up(sq_atrium_dn_vex_cloud1)
    sq_atrium_dn_vex_anchor1.set_task("0x754B10E3")
    sq_atrium_dn_vex_support2.set_task("0xC633272D")
    sq_atrium_dn_vex_cloud1__vex_cloud.drop_squad(sq_atrium_dn_vex_anchor1)
    sq_atrium_dn_vex_cloud1__vex_cloud.drop_squad(sq_atrium_dn_vex_support2)
    sc_atrium_vex.wake()
    sleep(7)
    sq_atrium_dn_vex_cloud1.remove()

script sc_cloud_two():
    cloud_up(sq_atrium_dn_vex_cloud2)
    sq_atrium_dn_vex_support1.set_task("0xDCB4F965")
    sq_atrium_dn_vex_cloud2__vex_cloud.drop_squad(sq_atrium_dn_vex_support1)
    sleep(6.3)
    sq_atrium_dn_vex_cloud2.remove()

script sc_atrium_cabal():
    sleep_until(lost(sq_atrium_dn_cabal_support3, 2, 1))
    sq_atrium_dn_cabal_support3.set_task("0xFF6FAE77")
    sleep_until(sq_atrium_dn_cabal_support3.alive_count() == 0)
    sq_atrium_dn_cabal_support3.set_task("0x077DFD1A")
    sq_atrium_dn_cabal_support4.set_task("0x077DFD1A")

script sc_atrium_vex():
    sleep_until(sq_atrium_dn_vex_support1.alive_count() == 3)
    sleep_until(lost(sq_atrium_dn_vex_support1, 3, 2))
    sq_atrium_dn_vex_support1.set_task("0xE8D502DB")
    sleep_until(sq_atrium_dn_vex_support1.alive_count() == 0)
    sq_atrium_dn_vex_anchor1.set_task("0xDC032616")
    sq_atrium_dn_vex_support1.set_task("0x1D2E4C56")
    sq_atrium_dn_vex_support2.set_task("0x1D2E4C56")

script sc_atrium_up():
    pt_atrium_mid.reset()
    sleep_until(pt_atrium_mid.is_triggered())
    sleep(0.7)
    sq_atrium_up_cabal_support1.set_task("0x29AEF815")
    sq_atrium_up_cabal_support1.place()
    sq_atrium_up_cabal_support2.set_task("0x29AEF816")
    sq_atrium_up_cabal_support2.place()
    sq_atrium_up_cabal_support3.set_task("0x29AEF816")
    sq_atrium_up_cabal_support3.place()
    pt_atrium_up.reset()
    sleep_until(pt_atrium_up.is_triggered())
    sleep(1)
    sq_atrium_up_cabal_anchor1.set_task("0x96EC5FC0")
    sq_atrium_up_cabal_anchor1__centurion.place()
    sleep_until(not sq_atrium_up_cabal_anchor1__centurion.is_alive())
    sq_atrium_up_cabal_anchor1.set_task("0x1AB5EF41")
