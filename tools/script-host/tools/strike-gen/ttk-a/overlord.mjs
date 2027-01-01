// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { loadWorld, Bundle, L, HDR, OUT, write, wrapComment } from "./lib.mjs";
import { esus, root, mission, encounter, deviceOrders, doorEncounter } from "./common.mjs";
const BS = String.fromCharCode(92);
const W = "strike_overlord";
const world = loadWorld(W);
esus(W);
const LIVE = `    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.active)
`;
write(`${OUT}/${W}/es/${W}/${W}_placement.esu`, HDR + `#
# es${BS}${W}${BS}${W}_placement.esu
#
` + wrapComment(`The interaction that opens the boss fight (rows overlord_crux_boss_phase.pf_interact_boss_placement._object and ._object_filter in the phase bundle). The object is an interactable bound to the object row, usable by the players holding an activity flag the class raises when it arms (the filter lets those players use it), and used once a player has used it. Our name for the class.`) + `
object _object
object_filter _object_filter
activity_flag _activity_flag
interactable _use

def user_import():
    _use.import_only_bind(_object)
    _activity_flag.import_only_bind("${W}_interact")
    _activity_flag.import_only_bind(_object.import_identifier())

def arm():
    _object.create()
    _object_filter.add_players_with_activity_flag(_activity_flag)
    _use.set_enabled_player_filter(_object_filter)
    _activity_flag.activate()

def disarm():
    _activity_flag.clear()

def used():
    return _use.is_active()
`);

{ // hold
  const B = new Bundle(world, 0xeff1b0c8);
  const bay = B.sq("engine_bay_squad[123]");
  const hall = B.sq("hall_high_squad1", "hall_low_squad[12]");
  const line = B.sq("sq_firing_line[1234]");
  const guard = B.sq("sq_tank_(frontguard|sentries)");
  const back = B.sq("sq_tank_backguard", "sq_named_(gladiator|centurion)");
  const adds1 = B.sq("sq_tank_adds1[abc]");
  const adds2 = B.sq("sq_tank_adds2[abc]");
  const adds3 = B.sq("sq_tank_adds3[abc]");
  const tank = B.sq("sq_tank");
  const tankMember = B.pick(2, "sq_tank__tank")[0];
  B.one("pt_anchor_back");
  const door = "objective_overlord_door_to_tank";
  const bayOrders = B.orders(door, bay), hallOrders = B.orders(door, hall);
  const way = B.sq("sq_goto_deck0[1-4]_taken");
  B.one("objective_overlord_goto_deck");
  const vents = B.pick(22, "d_vent0[1-6]");
  const ventsAt = (position) => vents.map((v) => [v, position]);
  encounter(W, "enc_hold_overlord", "0xEFF1B0C8", `The hold: the encounter of hold_goto, hold_door and hold_tank, in the bundle whose group id is 0xeff1b0c8 (slice set 96, region hold; its name was not found, so the file name is ours and the bundle is written as its hash). The engine bay squads, the hall squads and the firing line, then the tank with its guards, its three rounds of adds and the two named squads. The six vent devices are closed as the party sets out, opened as the hall objective is shown and closed again when the tank is down (one run of the live capture). The goto-deck squads, which the rows have as Taken only, stand on the way to the deck once the tank is down (footage of the original shows Taken there; that these are the ones is ours). The Taken variants of the other squads (names ending in _taken) and the Taken turrets are not placed. Authored from the row names (the bundle's objectives are objective_overlord_hold, _door_to_tank and _goto_deck, in this order); the order of the squads is ours. Not written: the mines, the ammo crates, the fx objects and the volumes pt_deck and tv_deck (the walk to the deck is the deck phase's own).`,
    B.decls().replace(/^/, "bool bay_done = false\nbool hall_done = false\nbool tank_done = false\n"), `
def begin_bay():
    sc_bay.wake()

script sc_bay():
${bayOrders}    fight(${L(bay)})
    bay_done = true

def bay_cleared():
    return bay_done

def begin_hall():
    sc_hall.wake()

script sc_hall():
${hallOrders}    fight(${L(hall)})
    fight(${L(line)})
    hall_done = true

def hall_cleared():
    return hall_done

def begin_tank():
    sc_tank.wake()

# The tank with its first guards, as in the recording; the rear guard and the named squads when the party is at the back
# (pt_anchor_back). The adds come round by round for as long as it stands, 36 s apart, and its death alone ends the fight
# (Project Golden Age's version, from recordings of the original).
script sc_tank():
    place_group(${L(tank)})
    place_group(${L(guard)})
    sc_back.wake()
    sc_support.wake()
    wait_fall(${tankMember})
    sc_back.kill()
    sc_support.kill()
    tank_done = true

script sc_back():
    sleep_until(pt_anchor_back.is_triggered())
    place_group(${L(back)})

script sc_support():
    sleep(12)
    while true:
        for sq in ${L(adds1)}:
            sq.respawn()
        sleep(36)
        for sq in ${L(adds2)}:
            sq.respawn()
        sleep(36)
        for sq in ${L(adds3)}:
            sq.respawn()
        sleep(36)

def tank_dead():
    return tank_done

# The Taken on the way to the deck. Nothing waits on them: the party may run past.
def begin_goto_deck():
${way.map((n) => `    ${n}.set_objective(objective_overlord_goto_deck)`).join("\n")}
    place_group(${L(way)})

${deviceOrders({ close_vents: ventsAt(0), open_vents: ventsAt(1) })}`, { waitFall: true });
}
doorEncounter(W, "enc_bow_overlord", "0x3FB99687", `The ship's bow door (bundle 0x3fb99687; its name was not found, so the file name is ours). The capture creates it open, before anything the party does, so it is ordered open as the strike starts (that it is the start is inferred).`,
  { open_bow: [["bow_door_device", 1]] });
doorEncounter(W, "enc_doors_overlord", "0x02A9932B", `The doors of the hold and the deck (bundle 0x02a9932b; its name was not found, so the file name is ours). The wall door is created open right after the hold objective is shown; the engine bay and hangar doors open right after the hall objective is shown; the deck door opens right after the deck objective is shown (capture). The three that open later are first ordered closed as the strike starts (ours).`,
  {
    close_ways: [["bay1_door_device", 0], ["hanger1_door_device", 0], ["deck_door_device", 0]],
    open_wall: [["wall_door_device", 1]],
    open_bay: [["bay1_door_device", 1], ["hanger1_door_device", 1]],
    open_deck: [["deck_door_device", 1]],
  });
doorEncounter(W, "enc_hull_overlord", "0xF5E6B957", `The hull and crux doors (bundle 0xf5e6b957; its name was not found, so the file name is ours). The capture opens the hull door right after the first fodder squad of the deck reports, and the crux door later, right after a performance squad of the deck reports. Our deck fight can be walked past, so the hull door is opened as the deck objective is shown and the crux door as the way to the crux is the objective (inferred: the earliest moments that shut nobody out). The command door of the bundle is not ordered (the capture does not show it).`,
  { close_ways: [["crux_door_device", 0]], open_hull: [["hull_door_device", 1]], open_crux: [["crux_door_device", 1]] });
doorEncounter(W, "enc_arena_overlord", "0x74C2D39E", `The doors of the crux arena (bundle 0x74c2d39e; its name was not found, so the file name is ours). The capture opens the arena door a few seconds after the turret objective is shown, and the boss door a second after that objective is done; the arena door is opened as the boss phase starts (inferred: the earliest moment that shuts nobody out). One run of the live capture shuts the arena door again half a second after the boss door opens; not written, so that nobody who comes back to life outside is shut out.`,
  { open_arena: [["arena1_door_device", 1]], open_boss: [["boss1_door_device", 1]] });
{ // deck
  const B = new Bundle(world, 0xce021118);
  const perf = B.sq("sq_performance0[123]");
  const guards = B.sq("sq_anchor", "sq_named_centurion", "sq_guard0[12]");
  const fodder = B.sq("sq_fodder0[12]", "sq_rabbit", "sq_named_wizard");
  const rush = B.sq("sq_rush");
  B.one("pt_lockdown");
  encounter(W, "enc_deck_overlord", "0xCE021118", `The deck: the encounter of deck_goto, in the bundle whose group id is 0xce021118 (slice set 88, region deck; its name was not found, so the file name is ours). The performance squads, the guards, the fodder and the rush at the lockdown volume (pt_lockdown). The Taken variants (names ending in _taken) and the Taken turrets are not placed. Authored from the row names (the bundle's objectives are obj_deck_performance and obj_deck_battle, in this order); the order of the squads is ours. Not written: the retreat and hull volumes (pt_retreat01, pt_retreat02, pt_enter_hull, pt_enter_crux), the mines, the dynamic objects, the racial loot and the ammo crates.`,
    B.decls().replace(/^/, "bool deck_done = false\n"), `
def begin_deck():
    sc_deck.wake()

script sc_deck():
    fight(${L(perf)})
    fight(${L(guards)})
    fight(${L(fodder)})
    sleep_until(pt_lockdown.is_triggered())
    fight(${L(rush)})
    deck_done = true

def deck_cleared():
    return deck_done
`);
}
{ // crux
  const B = new Bundle(world, 0xfe74a4d7);
  const w1 = B.sq("sq_psions0[12]", "sq_phalanx01", "sq_enforcers_lite01");
  const flee1 = B.sq("sq_enforcers_lite02");
  const w2 = B.sq("sq_legionary0[12]", "sq_centurion01", "sq_enforcers_heavy01");
  const flee2 = B.sq("sq_enforcers_heavy02");
  const w3 = B.sq("sq_mixed0[123]", "sq_enforcers_anchor0[12]");
  B.sq("sq_boss_mortar", "sq_boss_melee");
  const [mortar, melee] = B.pick(2, "sq_boss_mortar__boss_mortar", "sq_boss_melee__boss_melee");
  const ctl = B.obj("o_device_control_[1-6]");
  encounter(W, "enc_crux_overlord", "0xFE74A4D7", `The crux: the encounter of crux_boss, in the bundle whose group id is 0xfe74a4d7 (slice set 80, region crux; its name was not found, so the file name is ours). Valus Mau'ual (sq_boss_melee) fights until half his health, then Valus Tlu'urn (sq_boss_mortar) in the same way, then both again; the groups and their times are those of Project Golden Age's version, from recordings of the original. The recording of ours has the same order in the squads' reports, and moves the six device controls (o_device_control_1 to 6) together at each of these steps: no player uses them. That a boss leaves at once is ours. Not written: the central pillar, the ammo squads and crates, the boss machines and safeguards, the slippery and ultra-health hop-ons, the scan ghost.`,
    B.decls().replace(/^/, "bool bosses_done = false\nhop_on ho_ultra_health\nobject_filter of_ultra_health\n"), `
def begin_bosses():
    sc_bosses.wake()

def make_controls():
${ctl.map((n) => `    ${n}.snap_device_position(1)\n    ${n}.create()`).join("\n")}

def move_controls():
${ctl.map((n) => `    ${n}.set_device_position(1)`).join("\n")}

def worn_out(sq, member):
    return member.get_health_fraction() <= 0.5 or group_dead([sq])

script sc_bosses():
    move_controls()
    place_group([sq_boss_melee])
    sc_wave1.wake()
    sleep_until(worn_out(sq_boss_melee, ${melee}))
    sq_boss_melee.remove()
    sleep(1)
    place_group([sq_enforcers_lite01, sq_enforcers_lite02])
    sleep(30)
    sleep_until_timeout(group_dead([sq_enforcers_lite01, sq_enforcers_lite02]), 8)
    move_controls()
    place_group([sq_boss_mortar])
    sc_wave3.wake()
    sleep_until(worn_out(sq_boss_mortar, ${mortar}))
    sq_boss_mortar.remove()
    sleep(1)
    place_group([sq_enforcers_heavy01, sq_enforcers_anchor02])
    sleep(53)
    move_controls()
    # Both come back worn: the bundle's effect takes the part of their health that is gone (Project Golden Age's notes on the original).
    of_ultra_health.add(sq_boss_melee)
    of_ultra_health.add(sq_boss_mortar)
    ho_ultra_health.set_filter(of_ultra_health)
    place_group([sq_boss_melee, sq_boss_mortar])
    sc_wave5.wake()
    sleep_until(group_dead([sq_boss_melee]) or group_dead([sq_boss_mortar]))
    sc_wave6.wake()
    sleep_until(group_dead([sq_boss_melee, sq_boss_mortar]))
    bosses_done = true

script sc_wave1():
    sleep(25)
    place_group([sq_psions01, sq_psions02, sq_phalanx01])

script sc_wave3():
    sleep(24)
    place_group([sq_legionary01, sq_legionary02, sq_centurion01])

script sc_wave5():
    sleep(12)
    place_group([sq_mixed01, sq_mixed02, sq_enforcers_anchor01])

script sc_wave6():
    sleep(2)
    place_group([sq_enforcers_heavy02, sq_mixed03])

def bosses_dead():
    return bosses_done
`);
}

const PUBLIC = "0x7DB16DB9"; // the region hash of the public slice set 152 (its name was not found)
const phases = [
  ["overlord_hold_goto_phase", PUBLIC],
  ["overlord_hold_door_phase", "hold"],
  ["overlord_hold_tank_phase", "hold"],
  ["overlord_deck_goto_phase", "hold"],
  ["overlord_crux_goto_phase", "deck"],
  ["overlord_crux_boss_phase", "crux"],
  ["overlord_crux_post_boss_phase", "crux"],
];
root(W, {
  bundle: "strike_overlord", title: "Shield Brothers", activityNote: "activity 74 and the weekly and nightfall strike activities that name the same world",
  orderNote: "# The order, the start and the slices are capture (Xbox 360, build 51539, this same world; one run): the party starts in the public slice set 152 (name not found, so its region hash is written; slice set 0, block, is never visited) and moves 152, 96 (hold), 88 (deck), 80 (crux). A goto objective is active in the slice before its destination and is done by a trigger volume in the destination, so the hold goto plays in 152 (done on entering 96), the deck goto in 96 and the crux goto in 88 (done in 80); the other phases play in the slice their names carry.",
  start: [PUBLIC, phases[0][0]], phases,
  descs: ["to the hold, the engine bay", "the door of the hold, the hall", "the tank", "to the deck, the performance and the battle", "to the crux", "the boss interaction and the two bosses, the turrets", "the end of the strike"],
});
mission(W, 1, 7, phases[0][0], "to the hold. Once the party is ready the activity goes live. The objective's trigger has no volume row and is bound to the phase's location row (hold); the engine bay squads (enc_hold_overlord) are fought while it is shown. The phase plays in the public slice set 152 and ends on entering the hold, slice set 96 (capture, Xbox 360, build 51539); slice set 0, the block, is never visited.",
  `strike_overlord_goto_area pf_enter_hold
location hold
encounter_handle enc_hold_overlord
encounter_handle enc_bow_overlord
encounter_handle enc_doors_overlord`, `
script main():
${LIVE}    enc_bow_overlord.open_bow()
    enc_doors_overlord.close_ways()
    enc_hold_overlord.close_vents()
    pf_enter_hold.announce()
    enc_doors_overlord.open_wall()
    enc_hold_overlord.begin_bay()
    sleep_until(enc_hold_overlord.bay_cleared())
    sleep_until(pf_enter_hold.reached())
    pf_enter_hold.finish()
`, `
def user_import():
    pf_enter_hold.bind_area(hold)
`);
mission(W, 2, 7, phases[1][0], "the door of the hold. The objective ends in its volume; the hall squads and the firing line (enc_hold_overlord) are fought first.",
  `strike_overlord_goto pf_hold_door
encounter_handle enc_hold_overlord
encounter_handle enc_doors_overlord`, `
script main():
    pf_hold_door.announce()
    enc_hold_overlord.open_vents()
    enc_doors_overlord.open_bay()
    enc_hold_overlord.begin_hall()
    sleep_until(enc_hold_overlord.hall_cleared())
    sleep_until(pf_hold_door.reached())
    pf_hold_door.finish()
`);
mission(W, 3, 7, phases[2][0], "the tank. The objective is announced and the tank's guards come when the party reaches the tank's volume (pt_tank); the phase ends when the tank is down. sv_spawn_override_hold_tank is a volume with no use here.",
  `strike_overlord_objective pf_destroy_tank
encounter_handle enc_hold_overlord
encounter_handle enc_doors_overlord
trigger_volume tv_tank
player_trigger pt_tank bind(tv_tank)`, `
script main():
    enc_doors_overlord.open_bay()
    pf_destroy_tank.announce()
    sleep_until(pt_tank.is_triggered())
    enc_hold_overlord.begin_tank()
    sleep_until(enc_hold_overlord.tank_dead())
    enc_hold_overlord.close_vents()
    pf_destroy_tank.finish()
`);
mission(W, 4, 7, phases[3][0], "to the deck. The objective's trigger has no volume row and is bound to the phase's location row (deck); the deck's squads (enc_deck_overlord) are fought while it is shown.",
  `strike_overlord_goto_area pf_enter_deck
location deck
encounter_handle enc_deck_overlord
encounter_handle enc_doors_overlord
encounter_handle enc_hold_overlord
encounter_handle enc_hull_overlord`, `
script main():
    pf_enter_deck.announce()
    enc_hold_overlord.begin_goto_deck()
    enc_doors_overlord.open_deck()
    enc_hull_overlord.close_ways()
    enc_hull_overlord.open_hull()
    enc_deck_overlord.begin_deck()
    sleep_until(enc_deck_overlord.deck_cleared())
    sleep_until(pf_enter_deck.reached())
    pf_enter_deck.finish()
`, `
def user_import():
    pf_enter_deck.bind_area(deck)
`);
mission(W, 5, 7, phases[4][0], "to the crux. The objective's trigger has no volume row and is bound to the phase's location row (crux).",
  `strike_overlord_goto_area pf_enter_crux
location crux
encounter_handle enc_hull_overlord`, `
script main():
    pf_enter_crux.announce()
    enc_hull_overlord.open_hull()
    enc_hull_overlord.open_crux()
    sleep_until(pf_enter_crux.reached())
    pf_enter_crux.finish()
`, `
def user_import():
    pf_enter_crux.bind_area(crux)
`);
mission(W, 6, 7, phases[5][0], "the boss fight. The party's Ghost is used on the generator (pf_interact_boss_placement, the object the bosses' interaction is bound to), which ends pf_disable_turrets and starts pf_kill_bosses. That pf_disable_turrets is the objective shown until then, and that the generator, the six controls and the boss door move as it ends, is capture (Xbox 360, build 51539). pf_interact_boss_objective is not in that recording and is not shown; sv_spawn_override_crux_boss is a volume with no use here.",
  `strike_overlord_placement pf_interact_boss_placement
strike_overlord_objective pf_kill_bosses
strike_overlord_objective pf_disable_turrets
encounter_handle enc_crux_overlord
encounter_handle enc_arena_overlord
encounter_handle enc_hull_overlord`, `
script main():
    enc_hull_overlord.open_crux()
    enc_arena_overlord.open_arena()
    enc_crux_overlord.make_controls()
    pf_disable_turrets.announce()
    pf_interact_boss_placement.arm()
    sleep_until(pf_interact_boss_placement.used())
    pf_disable_turrets.finish()
    pf_kill_bosses.announce()
    enc_crux_overlord.begin_bosses()
    sleep(1)
    enc_arena_overlord.open_boss()
    sleep_until(enc_crux_overlord.bosses_dead())
    pf_kill_bosses.finish()
`);
mission(W, 7, 7, phases[6][0], "the end of the strike. The phase row carries nothing but its utilities: when the bosses are down the strike is complete and the lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified).",
  ``, `
script main():
    sleep(3)
    set_activity_complete()
`, "", true);
