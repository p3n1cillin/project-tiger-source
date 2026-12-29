# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_souvenir\mission_souvenir\bundle_04c4619a.es
#
# The funeral and the bomb: the bundle 0x04c4619a (slice set 32; no name found for it). Written:
# the squads one run of the live capture shows change, in that order (the wizard, the catwalk,
# tower and pit patrols; then the Taken's snipers, bottom and thralls, the adds, the right and
# left squads, the tower squads, the back squads, the ogre and the centurion), the deathsinger
# chants objects, the Taken effect object, the five blights and the four teleport points. Not
# written: the Oryx and knight squads, the worshipper squads, the bouncer, the failure squads, the
# anchors, the hop-ons (tomb activated and teleport; no verb writes them), the performances, the
# battleship device and the tomb sequence: one run of the live capture does not show them change,
# or the language has no verb for them.

@activity_bundle(0x04c4619a)
bool bomb_done = false
object deathsinger_chants_a
object deathsinger_chants_b
object deathsinger_chants_c
object deathsinger_chants_d
object teleport_point
object teleport_point_1
object teleport_point_2
object teleport_point_3
squad wizard_squad
squad left_catwalk_patrol_squad
squad right_catwalk_patrol_squad
squad left_tower_patrol_squad
squad right_tower_patrol_squad
squad left_pit_patrol_squad
squad center_pit_patrol_squad
squad right_pit_patrol_squad
squad taken_right_sniper_squad
squad taken_left_sniper_squad
squad taken_bottom_squad
squad taken_right_thrall_squad
squad taken_left_thrall_squad
squad taken_left_adds_squad
squad taken_right_adds_squad
squad taken_right_squad
squad taken_left_squad
squad taken_left_tower_squad
squad taken_right_tower_squad
squad taken_right_back_squad
squad taken_left_back_squad
squad ultra_ogre_squad
squad ultra_centurion_squad
mission_souvenir_blight left_front_blight
mission_souvenir_blight right_front_blight
mission_souvenir_blight left_back_blight
mission_souvenir_blight right_back_blight
mission_souvenir_blight center_back_blight
mission_souvenir_taken_fx taken_fx_controller_lens
device battleship_device
encounter_handle bundle_2879c98c  # recorded sequences

def arm_squad(sq):
    pass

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

def arm_chants():
    deathsinger_chants_a.create()
    deathsinger_chants_b.create()
    deathsinger_chants_c.create()
    deathsinger_chants_d.create()

def begin_funeral():
    sc_funeral.wake()

# Ours: whoever is left of the funeral is gone once the essence is taken and the Taken come.
def end_funeral():
    for sq in [wizard_squad, left_catwalk_patrol_squad, right_catwalk_patrol_squad, left_tower_patrol_squad, right_tower_patrol_squad, left_pit_patrol_squad, center_pit_patrol_squad, right_pit_patrol_squad]:
        sq.remove()

# The squads in the order one run of the live capture shows them change; the placement is ours, the order is capture.
script sc_funeral():
    place_squads([wizard_squad, left_catwalk_patrol_squad, right_catwalk_patrol_squad, left_tower_patrol_squad, right_tower_patrol_squad, left_pit_patrol_squad, center_pit_patrol_squad, right_pit_patrol_squad], [])

def arm_bomb():
    taken_fx_controller_lens.arm()
    left_front_blight.arm()
    right_front_blight.arm()
    left_back_blight.arm()
    right_back_blight.arm()
    center_back_blight.arm()

def begin_bomb():
    sc_bomb.wake()

# The Taken come on a clock, not on deaths; the two ultras come last and the party leaves them behind: Project Golden Age's recording of the original.
script sc_bomb():
    sleep(4)
    place_squads([taken_right_sniper_squad, taken_left_sniper_squad, taken_bottom_squad, taken_right_thrall_squad, taken_left_thrall_squad], [])
    sleep_until(bomb_fought())  # ours: a game that reports nobody starts no clock
    sleep(5.5)
    place_squads([taken_left_adds_squad, taken_right_adds_squad], [])
    sleep(3)
    place_squads([taken_right_squad, taken_left_squad], [])
    sc_sides.wake()
    sleep(52)
    place_squads([taken_left_tower_squad, taken_right_tower_squad, taken_right_back_squad, taken_left_back_squad], [])
    taken_left_sniper_squad.respawn()
    sleep(46.6)
    place_squads([ultra_ogre_squad, ultra_centurion_squad], [])
    sleep(26)
    bomb_done = true

script sc_sides():
    while not bomb_done:
        sleep(1)
        for sq in [taken_right_squad, taken_left_squad]:
            if sq.was_reported_alive():
                sq.respawn()

def bomb_cleared():
    return bomb_done

# One of the Taken was seen alive: a game that reports nobody starts no clock.
def bomb_fought():
    for sq in [taken_right_sniper_squad, taken_left_sniper_squad, taken_bottom_squad, taken_right_thrall_squad, taken_left_thrall_squad, taken_left_adds_squad, taken_right_adds_squad, taken_right_squad, taken_left_squad, taken_left_tower_squad, taken_right_tower_squad, taken_right_back_squad, taken_left_back_squad, ultra_ogre_squad, ultra_centurion_squad]:
        if sq.was_reported_alive():
            return true
    return bomb_done

# Ours: the Taken still there are gone once the party has survived long enough, and no more of them come.
def end_bomb():
    sc_bomb.kill()
    for sq in [taken_right_sniper_squad, taken_left_sniper_squad, taken_bottom_squad, taken_right_thrall_squad, taken_left_thrall_squad, taken_left_adds_squad, taken_right_adds_squad, taken_right_squad, taken_left_squad, taken_left_tower_squad, taken_right_tower_squad, taken_right_back_squad, taken_left_back_squad, ultra_ogre_squad, ultra_centurion_squad]:
        sq.remove()

def arm_teleports():
    teleport_point.create()
    teleport_point_1.create()
    teleport_point_2.create()
    teleport_point_3.create()

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return taken_right_sniper_squad.area_entered()

# recorded opening orders: the rows and that the original opens them are recorded; the moment (this start) is ours
def open_recorded_4():
    battleship_device.create()
    battleship_device.set_device_position(1)

# recorded sequences (tools/strike-gen/sequences.tsv)
@startup()
script seq_cue_1():
    sleep_until(taken_right_thrall_squad.was_reported_alive())
    sleep_until(taken_right_thrall_squad.alive_count() == 0)
    sleep(1)
    bundle_2879c98c.mnm_svr_010_180_sequence.cue_start()
# end of recorded sequences
