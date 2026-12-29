# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\mission_mutt\mission_mutt\bundle_5ea85051.es
#
# The ship: the bundle 0x5ea85051 (slice set 136; no name found for it). Written: its 16 squads
# (the exterior ground, sniper, ship infantry and anchor squads; the halls' two squads; the
# engines' front, mid, anchor, shank, crawler and swinger squads), in three steps by the names,
# the next one when the last is dead or a player is in its volume (halls_fallen_spawn_trigger,
# engines_fallen_spawn_trigger); its two tanker objects; and the two cells of the reactor. A cell
# (carryN_object) stands in its holder (terminalN_holder_object); whoever carries it can put it
# into its receptacle (terminalN_receptacle_object, used through terminalN_interact_object, open
# to its bearer alone by carryN_holder_filter), and one that is dropped or lost is back in its
# holder. The two change places: each receptacle is at the other's holder (seen in the game: Pull
# Core, Place Core, "Cores reversed 1 of 2"). A player's recording of the original has the
# objective done with the second. Not written: the ship doors, the cable object, the anchor's
# trigger and the three objectives.

@activity_bundle(0x5ea85051)
bool ship_done = false
bool cell1_in = false
bool cell2_in = false
static_array<object, 2> mutt_tanker_destroy_object
object terminal1_holder_object
object carry1_object
object terminal1_receptacle_object
object terminal1_interact_object
object_filter carry1_holder_filter
object terminal2_holder_object
object carry2_object
object terminal2_receptacle_object
object terminal2_interact_object
object_filter carry2_holder_filter
trigger_volume halls_fallen_spawn_volume
player_trigger halls_fallen_spawn_trigger bind(halls_fallen_spawn_volume)
trigger_volume engines_fallen_spawn_volume
player_trigger engines_fallen_spawn_trigger bind(engines_fallen_spawn_volume)
squad exterior_ground_inf01_squad
squad exterior_ground_inf02_squad
squad exterior_ship_sniper01_squad
squad exterior_ship_inf01_squad
squad exterior_ship_anchor01_squad
squad halls_fallen_inf01_squad
squad halls_fallen_inf02_squad
squad engines_fallen_front01_squad
squad engines_fallen_mid01_squad
squad engines_fallen_mid02_squad
squad engines_fallen_anchor01_squad
squad engines_fallen_anchor02_squad
squad engines_fallen_shanks_left_squad
squad engines_fallen_crawler1_squad
squad engines_fallen_crawler2_squad
squad engines_fallen_swinger1_squad
interactable terminal1_use
interactable terminal2_use
mission_mutt_squadwait cw_0
mission_mutt_squadwait cw_1
mission_mutt_squadwait cw_2
mission_mutt_squadwait cw_3
mission_mutt_squadwait cw_4
mission_mutt_squadwait cw_5
mission_mutt_squadwait cw_6
mission_mutt_squadwait cw_7
mission_mutt_squadwait cw_8
mission_mutt_squadwait cw_9
mission_mutt_squadwait cw_10
mission_mutt_squadwait cw_11
mission_mutt_squadwait cw_12
mission_mutt_squadwait cw_13
mission_mutt_squadwait cw_14
mission_mutt_squadwait cw_15

def arm_squad(sq):
    pass

# The wait on a squad (ours, see mission_mutt_squadwait.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
    if sq == exterior_ground_inf01_squad:
        cw_0.mark()
    if sq == exterior_ground_inf02_squad:
        cw_1.mark()
    if sq == exterior_ship_sniper01_squad:
        cw_2.mark()
    if sq == exterior_ship_inf01_squad:
        cw_3.mark()
    if sq == exterior_ship_anchor01_squad:
        cw_4.mark()
    if sq == halls_fallen_inf01_squad:
        cw_5.mark()
    if sq == halls_fallen_inf02_squad:
        cw_6.mark()
    if sq == engines_fallen_front01_squad:
        cw_7.mark()
    if sq == engines_fallen_mid01_squad:
        cw_8.mark()
    if sq == engines_fallen_mid02_squad:
        cw_9.mark()
    if sq == engines_fallen_anchor01_squad:
        cw_10.mark()
    if sq == engines_fallen_anchor02_squad:
        cw_11.mark()
    if sq == engines_fallen_shanks_left_squad:
        cw_12.mark()
    if sq == engines_fallen_crawler1_squad:
        cw_13.mark()
    if sq == engines_fallen_crawler2_squad:
        cw_14.mark()
    if sq == engines_fallen_swinger1_squad:
        cw_15.mark()
    pass

def squad_gone(sq):
    if sq == exterior_ground_inf01_squad:
        return cw_0.gone(exterior_ground_inf01_squad, "exterior_ground_inf01_squad", false, "")
    if sq == exterior_ground_inf02_squad:
        return cw_1.gone(exterior_ground_inf02_squad, "exterior_ground_inf02_squad", false, "")
    if sq == exterior_ship_sniper01_squad:
        return cw_2.gone(exterior_ship_sniper01_squad, "exterior_ship_sniper01_squad", false, "")
    if sq == exterior_ship_inf01_squad:
        return cw_3.gone(exterior_ship_inf01_squad, "exterior_ship_inf01_squad", false, "")
    if sq == exterior_ship_anchor01_squad:
        return cw_4.gone(exterior_ship_anchor01_squad, "exterior_ship_anchor01_squad", false, "")
    if sq == halls_fallen_inf01_squad:
        return cw_5.gone(halls_fallen_inf01_squad, "halls_fallen_inf01_squad", false, "")
    if sq == halls_fallen_inf02_squad:
        return cw_6.gone(halls_fallen_inf02_squad, "halls_fallen_inf02_squad", false, "")
    if sq == engines_fallen_front01_squad:
        return cw_7.gone(engines_fallen_front01_squad, "engines_fallen_front01_squad", false, "")
    if sq == engines_fallen_mid01_squad:
        return cw_8.gone(engines_fallen_mid01_squad, "engines_fallen_mid01_squad", false, "")
    if sq == engines_fallen_mid02_squad:
        return cw_9.gone(engines_fallen_mid02_squad, "engines_fallen_mid02_squad", false, "")
    if sq == engines_fallen_anchor01_squad:
        return cw_10.gone(engines_fallen_anchor01_squad, "engines_fallen_anchor01_squad", false, "")
    if sq == engines_fallen_anchor02_squad:
        return cw_11.gone(engines_fallen_anchor02_squad, "engines_fallen_anchor02_squad", false, "")
    if sq == engines_fallen_shanks_left_squad:
        return cw_12.gone(engines_fallen_shanks_left_squad, "engines_fallen_shanks_left_squad", false, "")
    if sq == engines_fallen_crawler1_squad:
        return cw_13.gone(engines_fallen_crawler1_squad, "engines_fallen_crawler1_squad", false, "")
    if sq == engines_fallen_crawler2_squad:
        return cw_14.gone(engines_fallen_crawler2_squad, "engines_fallen_crawler2_squad", false, "")
    if sq == engines_fallen_swinger1_squad:
        return cw_15.gone(engines_fallen_swinger1_squad, "engines_fallen_swinger1_squad", false, "")
    return sq.alive_count() == 0

@startup()
script carry_clock():
    n = 0
    while true:
        sleep(1)
        held = false
        held = cw_0.observe(exterior_ground_inf01_squad, "exterior_ground_inf01_squad", false, "") or held
        held = cw_1.observe(exterior_ground_inf02_squad, "exterior_ground_inf02_squad", false, "") or held
        held = cw_2.observe(exterior_ship_sniper01_squad, "exterior_ship_sniper01_squad", false, "") or held
        held = cw_3.observe(exterior_ship_inf01_squad, "exterior_ship_inf01_squad", false, "") or held
        held = cw_4.observe(exterior_ship_anchor01_squad, "exterior_ship_anchor01_squad", false, "") or held
        held = cw_5.observe(halls_fallen_inf01_squad, "halls_fallen_inf01_squad", false, "") or held
        held = cw_6.observe(halls_fallen_inf02_squad, "halls_fallen_inf02_squad", false, "") or held
        held = cw_7.observe(engines_fallen_front01_squad, "engines_fallen_front01_squad", false, "") or held
        held = cw_8.observe(engines_fallen_mid01_squad, "engines_fallen_mid01_squad", false, "") or held
        held = cw_9.observe(engines_fallen_mid02_squad, "engines_fallen_mid02_squad", false, "") or held
        held = cw_10.observe(engines_fallen_anchor01_squad, "engines_fallen_anchor01_squad", false, "") or held
        held = cw_11.observe(engines_fallen_anchor02_squad, "engines_fallen_anchor02_squad", false, "") or held
        held = cw_12.observe(engines_fallen_shanks_left_squad, "engines_fallen_shanks_left_squad", false, "") or held
        held = cw_13.observe(engines_fallen_crawler1_squad, "engines_fallen_crawler1_squad", false, "") or held
        held = cw_14.observe(engines_fallen_crawler2_squad, "engines_fallen_crawler2_squad", false, "") or held
        held = cw_15.observe(engines_fallen_swinger1_squad, "engines_fallen_swinger1_squad", false, "") or held
        if held:
            n = n + 1
            if n >= 60:
                n = 0
                print("mission_mutt: no squad report from the game yet in this world: waits hold")
        if cw_0.pending() or cw_1.pending() or cw_2.pending() or cw_3.pending() or cw_4.pending() or cw_5.pending() or cw_6.pending() or cw_7.pending() or cw_8.pending() or cw_9.pending() or cw_10.pending() or cw_11.pending() or cw_12.pending() or cw_13.pending() or cw_14.pending() or cw_15.pending():
            if idle_after([exterior_ground_inf01_squad, exterior_ground_inf02_squad, exterior_ship_sniper01_squad, exterior_ship_inf01_squad, exterior_ship_anchor01_squad, halls_fallen_inf01_squad, halls_fallen_inf02_squad, engines_fallen_front01_squad, engines_fallen_mid01_squad, engines_fallen_mid02_squad, engines_fallen_anchor01_squad, engines_fallen_anchor02_squad, engines_fallen_shanks_left_squad, engines_fallen_crawler1_squad, engines_fallen_crawler2_squad, engines_fallen_swinger1_squad], []) > 0:
                cw_0.give_up("exterior_ground_inf01_squad", exterior_ground_inf01_squad, false)
                cw_1.give_up("exterior_ground_inf02_squad", exterior_ground_inf02_squad, false)
                cw_2.give_up("exterior_ship_sniper01_squad", exterior_ship_sniper01_squad, false)
                cw_3.give_up("exterior_ship_inf01_squad", exterior_ship_inf01_squad, true)
                cw_4.give_up("exterior_ship_anchor01_squad", exterior_ship_anchor01_squad, true)
                cw_5.give_up("halls_fallen_inf01_squad", halls_fallen_inf01_squad, false)
                cw_6.give_up("halls_fallen_inf02_squad", halls_fallen_inf02_squad, true)
                cw_7.give_up("engines_fallen_front01_squad", engines_fallen_front01_squad, true)
                cw_8.give_up("engines_fallen_mid01_squad", engines_fallen_mid01_squad, false)
                cw_9.give_up("engines_fallen_mid02_squad", engines_fallen_mid02_squad, false)
                cw_10.give_up("engines_fallen_anchor01_squad", engines_fallen_anchor01_squad, true)
                cw_11.give_up("engines_fallen_anchor02_squad", engines_fallen_anchor02_squad, true)
                cw_12.give_up("engines_fallen_shanks_left_squad", engines_fallen_shanks_left_squad, true)
                cw_13.give_up("engines_fallen_crawler1_squad", engines_fallen_crawler1_squad, true)
                cw_14.give_up("engines_fallen_crawler2_squad", engines_fallen_crawler2_squad, true)
                cw_15.give_up("engines_fallen_swinger1_squad", engines_fallen_swinger1_squad, true)
            elif (cw_0.met(exterior_ground_inf01_squad) or cw_1.met(exterior_ground_inf02_squad) or cw_2.met(exterior_ship_sniper01_squad) or cw_3.met(exterior_ship_inf01_squad) or cw_4.met(exterior_ship_anchor01_squad) or cw_5.met(halls_fallen_inf01_squad) or cw_6.met(halls_fallen_inf02_squad) or cw_7.met(engines_fallen_front01_squad) or cw_8.met(engines_fallen_mid01_squad) or cw_9.met(engines_fallen_mid02_squad) or cw_10.met(engines_fallen_anchor01_squad) or cw_11.met(engines_fallen_anchor02_squad) or cw_12.met(engines_fallen_shanks_left_squad) or cw_13.met(engines_fallen_crawler1_squad) or cw_14.met(engines_fallen_crawler2_squad) or cw_15.met(engines_fallen_swinger1_squad)) and fight_quiet([exterior_ground_inf01_squad, exterior_ground_inf02_squad, exterior_ship_sniper01_squad, exterior_ship_inf01_squad, exterior_ship_anchor01_squad, halls_fallen_inf01_squad, halls_fallen_inf02_squad, engines_fallen_front01_squad, engines_fallen_mid01_squad, engines_fallen_mid02_squad, engines_fallen_anchor01_squad, engines_fallen_anchor02_squad, engines_fallen_shanks_left_squad, engines_fallen_crawler1_squad, engines_fallen_crawler2_squad, engines_fallen_swinger1_squad]):
                cw_0.leave_out("exterior_ground_inf01_squad", exterior_ground_inf01_squad)
                cw_1.leave_out("exterior_ground_inf02_squad", exterior_ground_inf02_squad)
                cw_2.leave_out("exterior_ship_sniper01_squad", exterior_ship_sniper01_squad)
                cw_3.leave_out("exterior_ship_inf01_squad", exterior_ship_inf01_squad)
                cw_4.leave_out("exterior_ship_anchor01_squad", exterior_ship_anchor01_squad)
                cw_5.leave_out("halls_fallen_inf01_squad", halls_fallen_inf01_squad)
                cw_6.leave_out("halls_fallen_inf02_squad", halls_fallen_inf02_squad)
                cw_7.leave_out("engines_fallen_front01_squad", engines_fallen_front01_squad)
                cw_8.leave_out("engines_fallen_mid01_squad", engines_fallen_mid01_squad)
                cw_9.leave_out("engines_fallen_mid02_squad", engines_fallen_mid02_squad)
                cw_10.leave_out("engines_fallen_anchor01_squad", engines_fallen_anchor01_squad)
                cw_11.leave_out("engines_fallen_anchor02_squad", engines_fallen_anchor02_squad)
                cw_12.leave_out("engines_fallen_shanks_left_squad", engines_fallen_shanks_left_squad)
                cw_13.leave_out("engines_fallen_crawler1_squad", engines_fallen_crawler1_squad)
                cw_14.leave_out("engines_fallen_crawler2_squad", engines_fallen_crawler2_squad)
                cw_15.leave_out("engines_fallen_swinger1_squad", engines_fallen_swinger1_squad)

# Ours: a squad of one member, reported alive and still up, is never released by idle time
def lone(sq):
    if sq == exterior_ship_inf01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == exterior_ship_anchor01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == halls_fallen_inf02_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engines_fallen_front01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engines_fallen_anchor01_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engines_fallen_anchor02_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engines_fallen_shanks_left_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engines_fallen_crawler1_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engines_fallen_crawler2_squad:
        return sq.was_reported_alive() and sq.alive_count() > 0
    if sq == engines_fallen_swinger1_squad:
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
    if sq == exterior_ground_inf01_squad:
        return cw_0.still_for()
    if sq == exterior_ground_inf02_squad:
        return cw_1.still_for()
    if sq == exterior_ship_sniper01_squad:
        return cw_2.still_for()
    if sq == exterior_ship_inf01_squad:
        return cw_3.still_for()
    if sq == exterior_ship_anchor01_squad:
        return cw_4.still_for()
    if sq == halls_fallen_inf01_squad:
        return cw_5.still_for()
    if sq == halls_fallen_inf02_squad:
        return cw_6.still_for()
    if sq == engines_fallen_front01_squad:
        return cw_7.still_for()
    if sq == engines_fallen_mid01_squad:
        return cw_8.still_for()
    if sq == engines_fallen_mid02_squad:
        return cw_9.still_for()
    if sq == engines_fallen_anchor01_squad:
        return cw_10.still_for()
    if sq == engines_fallen_anchor02_squad:
        return cw_11.still_for()
    if sq == engines_fallen_shanks_left_squad:
        return cw_12.still_for()
    if sq == engines_fallen_crawler1_squad:
        return cw_13.still_for()
    if sq == engines_fallen_crawler2_squad:
        return cw_14.still_for()
    if sq == engines_fallen_swinger1_squad:
        return cw_15.still_for()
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

def user_import():
    terminal1_use.import_only_bind(terminal1_interact_object)
    terminal2_use.import_only_bind(terminal2_interact_object)

def begin_ship():
    sc_cell1.wake()
    sc_cell2.wake()
    sc_ship.wake()

script sc_ship():
    for o in mutt_tanker_destroy_object:
        o.create()
    place_squads([exterior_ground_inf01_squad, exterior_ground_inf02_squad, exterior_ship_sniper01_squad, exterior_ship_inf01_squad, exterior_ship_anchor01_squad], [])
    halls_fallen_spawn_trigger.reset()
    sleep_until(squads_dead([exterior_ground_inf01_squad, exterior_ground_inf02_squad, exterior_ship_sniper01_squad, exterior_ship_inf01_squad, exterior_ship_anchor01_squad], []) or halls_fallen_spawn_trigger.is_triggered())
    place_squads([halls_fallen_inf01_squad, halls_fallen_inf02_squad], [])
    engines_fallen_spawn_trigger.reset()
    sleep_until(squads_dead([halls_fallen_inf01_squad, halls_fallen_inf02_squad], []) or engines_fallen_spawn_trigger.is_triggered())
    place_squads([engines_fallen_front01_squad, engines_fallen_mid01_squad, engines_fallen_mid02_squad, engines_fallen_anchor01_squad, engines_fallen_anchor02_squad, engines_fallen_shanks_left_squad, engines_fallen_crawler1_squad, engines_fallen_crawler2_squad, engines_fallen_swinger1_squad], [])
    sleep_until(squads_dead([engines_fallen_front01_squad, engines_fallen_mid01_squad, engines_fallen_mid02_squad, engines_fallen_anchor01_squad, engines_fallen_anchor02_squad, engines_fallen_shanks_left_squad, engines_fallen_crawler1_squad, engines_fallen_crawler2_squad, engines_fallen_swinger1_squad], []))
    sleep(180)  # stand-in, ours: a cell that cannot be put in never stops the mission
    ship_done = true

# A cell in its holder, for anybody to take; its receptacle is open to nobody.
def lay(cell, slot, use, bearers):
    bearers.clear()
    cell.make_carryable()
    cell.create()
    use.set_enabled_player_filter(bearers)
    slot.create()

# True once its bearer has put it in, false when he has it no more.
def brought(cell, slot, bearers):
    sleep_until(cell.holder() != "" or not cell.is_alive(), 0.1)
    bearer = cell.holder()
    if bearer == "":
        return false
    slot.next_user()     # what was used before is not his
    bearers.add_player(bearer)
    done = false
    while cell.holder() == bearer and cell.is_alive() and not done:
        done = slot.next_user() != ""
        sleep(0.1)
    done = done or slot.next_user() != ""
    bearers.clear()  # a use comes without a name and goes to the object open to him: this one no more
    return done

script sc_cell1():
    terminal1_holder_object.create()
    terminal1_receptacle_object.create()
    while not cell1_in:
        lay(carry1_object, terminal1_interact_object, terminal1_use, carry1_holder_filter)
        cell1_in = brought(carry1_object, terminal1_interact_object, carry1_holder_filter)
        carry1_object.delete_object()
        sleep(0.5)
    terminal1_interact_object.delete_object()
    terminal1_receptacle_object.set_device_position(1)

script sc_cell2():
    terminal2_holder_object.create()
    terminal2_receptacle_object.create()
    while not cell2_in:
        lay(carry2_object, terminal2_interact_object, terminal2_use, carry2_holder_filter)
        cell2_in = brought(carry2_object, terminal2_interact_object, carry2_holder_filter)
        carry2_object.delete_object()
        sleep(0.5)
    terminal2_interact_object.delete_object()
    terminal2_receptacle_object.set_device_position(1)

def cells_in():
    if cell1_in and cell2_in:
        return 2
    if cell1_in or cell2_in:
        return 1
    return 0

def ship_cleared():
    return ship_done or cells_in() == 2

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return exterior_ground_inf01_squad.area_entered()
