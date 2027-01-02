// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { loadWorld, Bundle, L, HDR, OUT, write } from "./lib.mjs";
import { CARRY_CLASS } from "../lib.mjs";
import { esus, root, mission, encounter, deviceOrders } from "./common.mjs";
const W = "strike_reliquary";
// The arcs come and go: in the recording the crypt's two change every 4 s, the second one 2 s after the first, for as long
// as they are there. The hallway's reports are too few for a cycle of their own; it gets the same, down the tunnel.
const pulse = (name, over, groups) => `script ${name}():
    while not ${over}:
${groups.map(([down, up]) => `${down.map((o) => `        ${o}.delete_object()\n`).join("")}${up.map((o) => `        ${o}.create()\n`).join("")}        sleep(2)`).join("\n")}
${[...new Set(groups.flat(2))].map((o) => `    ${o}.delete_object()`).join("\n")}
`;
const world = loadWorld(W);
esus(W);
write(`${OUT}/${W}/es/${W}/${W}_carry.esu`, CARRY_CLASS(W, "Here it is the cryo-electric core of the bunker's arc tunnel (specops_carry_seraph)."));
write(`${OUT}/${W}/es/${W}/${W}_servers.esu`, `${HDR}#
# es\\${W}\\${W}_servers.esu
#
# The servers in the shaft under the strike room's floor (destructible_placement_mind_a): players destroy them. The object is made as
# the grille over it opens (when is ours; without it there was nothing in the shaft to hit); the activity flag bound by its import identifier is what lets it be hurt (the 56578 reference notes). The client
# reports a destroyed object with the incident destructible_kill, which names no row: it is counted from arm() on, and the export has
# no other destructible object in this world. As act_cosmo_m2_dome_c_interact_plain.esu; our name for the class.

object _object
activity_flag _activity_flag
kill_incident_listener _incident_listener
string_hash _destructible_kill_hash = "destructible_kill"

def user_import():
    _activity_flag.import_only_bind(_object.import_identifier())

def arm():
    _object.create()
    _incident_listener.reset()
    _incident_listener.bind_incident_name_hash(_destructible_kill_hash)
    _activity_flag.activate()

def disarm():
    _activity_flag.clear()

def destroyed():
    return _incident_listener.get_count() > 0 or not _object.is_alive()
`);
write(`${OUT}/${W}/es/${W}/${W}_warsat.esu`, `${HDR}#
# es\\${W}\\${W}_warsat.esu
#
# The strike's own Warsat (pf_private_countdown_hive_shore): it falls, the fight starts when a player reaches it, and its bar
# (the game's own, "Transmatting WARSAT") fills while somebody stands in the ring. The rows are the package's; the orders are
# the patrol Warsat's (ambient_cosmo_event_warsat_only_3.esu); the times and what starts it are ours. In the original a Ghost
# starts it: that is the row gl_countdown_ghost, a ghost link, which no script type reads.

static_array<object, 5> o_warsat_cover
object o_event_countdown_object_spawner
object o_event_countdown_beacon
capturable _zone
player_trigger pt_event_engaged
player_monitor pm_event_countdown_sudden_death
int filled = 0

def user_import():
    _zone.import_only_bind(o_event_countdown_object_spawner)

def move(position):
    o_event_countdown_object_spawner.set_device_position(position)
    for cover in o_warsat_cover:
        cover.set_device_position(position)

def falls():
    o_event_countdown_object_spawner.create()
    _zone.reset()
    _zone.lock()  # until a player is there
    for cover in o_warsat_cover:
        cover.create()
    sleep(13)
    move(0.1)
    o_event_countdown_beacon.create()
    pt_event_engaged.reset()
    sleep_until_timeout(pt_event_engaged.is_triggered(), 90)
    _zone.unlock()
    o_event_countdown_object_spawner.set_device_position(0.2)

# One player fills the bar in about three minutes. The game's own word of a full bar has never been seen from this build in a
# strike, so it is counted here, as at the patrol Warsat, and shown as a per cent.
def fills():
    while filled < 100:
        sleep_until(pm_event_countdown_sudden_death.get_count() > 0)
        players = pm_event_countdown_sudden_death.get_count()
        if players > 2:
            sleep(0.9)
        elif players == 2:
            sleep(1.2)
        else:
            sleep(1.8)
        filled = filled + 1

def per_cent():
    return filled

# after four minutes the strike goes on
def spent():
    sleep_until_timeout(_zone.is_captured() or filled >= 100, 240)
    move(0.3)
    o_event_countdown_beacon.set_device_position(1)
`);
const LIVE = `    sleep_until(c_player_script_utilities.all_players_are_ready())
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.active)
`;

{ // hive shore
  const B = new Bundle(world, 0x3e36929d);
  const waves = [["", 2, "sq_warsat_cutter(_1)?"], ["fallen_", 3, "sq_warsat_skiff"], ["taken_"]].map(([kind, at, ship]) =>
    [1, 2, 3].map((n) => B.sq(`sq_${kind}warsat_wave${n}(_.*|a)?`, ...(n === at ? [ship] : []))));
  for (const d of ["device_hive_shore_door", "device_door_rumble", "pt_door_entry"]) B.one(d);
  encounter(W, "enc_hive_shore_reliquary", "0x3E36929D", `The Hive shore: the encounter of warsat_hiveshore and goto_hiveshore, in the bundle whose group id is 0x3e36929d (slice set 120, region hive_shore; its name was not found, so the file name is ours and the bundle is written as its hash). The Warsat (pf_private_countdown_hive_shore) falls, its three waves come once a player reaches it, and it is done when they are dead and its bar is full; the war satellite's three waves (the squads named sq_warsat_wave1 to 3 with their anchors, with two cutters). The door's device stands at 1 while it is shut. Not written: the pod door object (o_pod_door). The unprefixed squads are Hive; the bundle holds a Fallen and a Taken variant of each wave (sq_fallen_warsat_*, sq_taken_warsat_*), and a run plays one of the three, as players of the original describe it. That each is as likely as the others, and which wave the ships come with (the cutters the Hive's, the skiff the Fallen's), is ours. Authored from the row names; the order inside a wave is ours. Not written: the countdown prefab's sequences, monitor and trigger, the blight prefabs, the Taken mines, the ammo crates and the fx object. The Hive shore door and its rumble are device rows, ordered at the moments one run of the live capture has them: the door at 1 (shut: seen in the lab game) from the way to the Hive shore on, at 0.45 and rumbling once it is opened, still 2.6 s later.`,
    B.decls().replace(/^/, "bool warsat_done = false\n") + `${W}_warsat pf_private_countdown_hive_shore\n`, `
def begin_warsat():
    sc_warsat.wake()

script sc_warsat():
    pf_private_countdown_hive_shore.falls()
    sc_bar.wake()
    kind = mathlib.random_int_never_highest_value(0, 3)  # Hive, Fallen or Taken; even odds are ours
${waves.map((w, k) => `    if kind == ${k}:\n${w.map((s) => `        fight(${L(s)})\n`).join("")}`).join("")}    pf_private_countdown_hive_shore.spent()
    warsat_done = true

script sc_bar():
    pf_private_countdown_hive_shore.fills()

def warsat_per_cent():
    return pf_private_countdown_hive_shore.per_cent()

def warsat_cleared():
    return warsat_done

def watch_shore_door():
    pt_door_entry.reset()

def at_shore_door():
    return pt_door_entry.is_triggered()

${deviceOrders({
  shut_shore_door: [["device_hive_shore_door", 1]],
  lower_shore_door: [["device_hive_shore_door", 0.45]],
  start_rumble: [["device_door_rumble", 1]],
  stop_rumble: [["device_door_rumble", 0]],
})}`);
}
{ // mind a
  const B = new Bundle(world, 0x31978f1d);
  const fodder = B.sq("sq_mind_a_fodder((?!taken).)*");
  const shanks = B.sq("sq_mind_a_hallway_shanks");
  const vents = B.sq("sq_mind_a_vents(_1)?");
  const [ra, rb, rc, la, lb, lc] = ["r_a", "r_b", "r_c", "l_a", "l_b", "l_c"].map((n) => B.obj(`o_arc_hallway_${n}`)[0]);
  const arcs = B.sq("sq_mind_a_arc_hall(_[12345])?");
  const fallen = B.sq("sq_mind_a_fallen.*");
  B.one("pt_sq_mind_a_fodder");
  const full = (names) => names.map((n) => `device_mind_a_${n}`);
  const [story, lightning, grille] = full(["story_door", "arc_lightning_1", "strikeroom_grenade_blocker"]);
  const ways = full(["jeffriestubes_door", "exit_1", "exit_2"]);
  const carry = [
    ...full(["strikeroom_uppertubes_rear", "strikeroom_uppertubes", "strikeroom_specialtube_upper"]).map((d) => [d, 0.87]),
    ...full(["strikeroom_lowertubes_rear", "strikeroom_lowertubes"]).map((d) => [d, 0.65]),
    ...full(["strikeroom_specialtube"]).map((d) => [d, 0.4]),
    ...full(["strikeroom_cores_rear", "strikeroom_cores"]).map((d) => [d, 1]),
  ];
  const main = [1, 2, 3].flatMap((i) => [[`device_mind_a_mainroom_lowertubes_${i}`, 0.65], [`device_mind_a_mainroom_uppertubes_${i}`, 1], [`device_mind_a_mainroom_cores_${i}`, 1]]);
  const closed = [grille, ...ways, lightning, ...carry.map(([d]) => d), ...main.map(([d]) => d)];
  for (const d of [story, ...closed]) B.one(d);
  encounter(W, "enc_mind_a_reliquary", "0x31978F1D", `Mind A: the encounter of access_minda, in the bundle whose group id is 0x31978f1d (slice set 128, region mind_a; its name was not found, so the file name is ours). One run of the live capture and footage of the original agree on the order: the Fallen of the strike room; the grille over the cooling shaft opens (the grenade blocker's row at 1); the players destroy the servers in the shaft, the room's tubes and cores move and the two exits and the service tube door open; the core is carried through the arc tunnel, and the arcs go out as it is placed; then the main room, whose tubes and cores the capture moves a few seconds apart during that fight (here with it, ours). Which squad belongs to which room is read from the places the package gives them. The Taken squads of the strike room and the main room (names with blight or taken) are another version's and are not placed. Not written: the shank spawn machines, the arc fences and arc hallway objects, the blight and polyp prefabs, the Taken mines and the ammo crates. The strike door, the elevator, the entry door and the special core are not ordered (the capture does not show them).`,
    B.decls().replace(/^/, "bool fodder_done = false\nbool fallen_done = false\nstrike_reliquary_servers destructible_placement_mind_a\nstrike_reliquary_carry specops_carry_seraph\n"), `
def begin_fodder():
    sc_fodder.wake()

script sc_fodder():
    sleep_until(pt_sq_mind_a_fodder.is_triggered())
    fight(${L(fodder)})
    place_group(${L(vents)})  # nobody has to kill them: their way out of the vents is not known, and a party stood before the shut grate for good
    fight(${L(shanks)})
    fodder_done = true

def fodder_cleared():
    return fodder_done

def arm_servers():
    destructible_placement_mind_a.arm()

def disarm_servers():
    destructible_placement_mind_a.disarm()

def servers_destroyed():
    return destructible_placement_mind_a.destroyed()

def arm_core():
    specops_carry_seraph.arm()
    sc_arcs.wake()
    place_group(${L(arcs)})  # nobody has to kill the tunnel's squads: the core opens the way

${pulse("sc_arcs", "core_placed()", [[[ra, rc], [rb]], [[la, lc], [lb]], [[rb], [ra, rc]], [[lb], [la, lc]]])}
def core_taken():
    return specops_carry_seraph.taken()

def core_placed():
    return specops_carry_seraph.used()

def begin_fallen():
    sc_fallen.wake()

script sc_fallen():
    fight(${L(fallen)})
    fallen_done = true

def fallen_cleared():
    return fallen_done

${deviceOrders({
  open_story: [[story, 1]],
  close_ways: closed.map((d) => [d, 0]),
  open_grille: [[grille, 1]],
  open_carry: [...carry, ...ways.map((d) => [d, 1])],
  arcs_out: [[lightning, 1]],
  open_main: main,
})}`);
}
{ // crypt
  const B = new Bundle(world, 0xd420fc29);
  const s1 = B.sq("sq_stage1_minigunners(_[1-7])?");
  const s2 = B.sq("sq_stage2_exploders(_[1-7])?");
  const s3 = B.sq("sq_stage3_snipers(_[1-5])?");
  const intro = B.sq("sq_intro_servitor_[12]");
  const anchor = B.sq("test_squad_anchor");
  const [arcA, arcB] = B.obj("o_arc_hall_[ab]");
  const covers = B.obj("o_cover_stage[123]");
  const cores = B.obj("o_capacitor_[123]");
  const bolts = B.obj("o_arc_[abc]");
  const across = B.obj("o_arc_horiz_[ab]");
  const middle = ["device_crypt_pillar_left", "device_crypt_pillar_right", "device_crypt_lights_arenacenter"];
  const ultra = B.pick(2, "test_squad_anchor__ultra")[0];
  const variable = B.sq("sq_fallen_variable(_1|_2|_2a)?");
  // one stage of the boss: its squads (the original never placed the last two of the first stages) two by two, 30 s apart, until his health is at the next stage or he is dead
  const calls = (squads, low) => {
    const over = low ? `boss_done or ${ultra}.get_health_fraction() <= ${low}` : "boss_done";
    const pairs = squads.flatMap((_, i) => (i % 2 ? [] : [squads.slice(i, i + 2)]));
    return [...pairs.map((p) => `    if not ${low ? `(${over})` : over}:\n        place_group(${L(p)})\n    sleep_until_timeout(${over}, 30)`), ...(low ? [`    sleep_until(${over})`] : [])].join("\n");
  };
  const lights = (side, parts) => parts.map((p) => `device_crypt_lights_arena${side}_${p}`);
  const right = lights("right", ["floor", "stairs", "ceiling", "hall"]);
  const left = lights("left", ["floor", "stairs", "ceiling", "pillar", "pillar_1"]);
  for (const d of ["device_crypt_transition_door", ...right, ...left, ...middle]) B.one(d);
  encounter(W, "enc_crypt_reliquary", "0xD420FC29", `The crypt: the encounter of fodder_crypt and kill_crypt, in the bundle whose group id is 0xd420fc29 (slice set 40, region crypt; its name was not found, so the file name is ours). The hallway's Fallen (the variable squads: the bundle's own names have a hallway with fodder, a backstop and a captain, and footage of the original shows a Captain there), the two servitors of the intro, and the boss fight: the anchor squad with its ultra, and the Shanks he calls in (the squads named stage1 minigunners, stage2 exploders and stage3 snipers: footage shows three stages with those covers, and turret and exploder Shanks). The row is named test_squad_anchor in the content; that it is the boss is our reading and stays open: it has the only ultra of the bundle. The Taken variable squads (names with taken) are not placed. Authored from the row names; the order of the squads is ours. Not written: the shank spawn machines, the sliding and the blind cover, the shank doors, the slide and freeze hop-ons, the boss arena monitor, the blight prefab and the Taken mines. The transition door and the arena\'s lights are device rows: one run of the live capture creates the door and the right side\'s lights at 1 while the party is still in Mind A, turns the right side off and the left on during the boss fight (that this is as the anchor squad comes is inferred) and all off at its end. The two pillars and the middle light follow the boss\'s health (sc_arena); the other later light changes of that run and the shank doors (object rows) are not ordered.`,
    B.decls().replace(/^/, "bool fodder_done = false\nbool intro_done = false\nbool boss_done = false\nobjective objective_reliquary_crypt\nobject o_crypt_entrance_door\n"), `
def begin_fodder():
    # the way into the crypt: stand-in, opened as the phase that walks in starts and never shut
    o_crypt_entrance_door.create()
    o_crypt_entrance_door.set_device_position(1)
    sc_fodder.wake()

script sc_fodder():
    fight(${L(variable)})
    fodder_done = true

def fodder_cleared():
    return fodder_done

def begin_intro():
    sc_intro.wake()

script sc_intro():
    fight(${L(intro)})
    intro_done = true

def intro_cleared():
    return intro_done

def begin_boss():
    sc_boss.wake()

script sc_boss():
    switch_lights()
    sc_arcs.wake()
    sc_arena.wake()
    # the content has an order for each of his stages (boss_stage1 to 3, names found by their hashes); with none of the later two he stayed
    # in his first way to fight. Recorded: the first. At which health the others come is ours, with the arena
    test_squad_anchor.set_objective(objective_reliquary_crypt)
    test_squad_anchor.set_task("boss_stage1")
    place_group(${L(anchor)})
    sc_calls.wake()
    sleep_until(group_dead(${L(anchor)}))
    boss_done = true

${pulse("sc_arcs", "boss_done", [[[], [arcA]], [[], [arcB]], [[arcA], []], [[arcB], []]])}
# The arena changes with each third of his health, as footage of two runs of the original shows and says: the coolers stand from the
# start, go at two thirds and protective plates come about 6 s later; at one third the plates go, lower covers come, and about 10 s later
# the energy cores are open, with lightning between them. Inferred from the names: which object rows those are. The pillars and the
# middle light: a recording raises them in the fight and lowers them about two minutes later, as long as the plates stood in the footage.
script sc_arena():
${[...covers].map((o) => `    ${o}.create()\n    ${o}.set_device_position(0)`).join("\n")}
    lower_middle()
    ${covers[0]}.set_device_position(1)
    sleep_until_timeout(${ultra}.is_alive(), 30)  # open value: ours
    sleep_until(boss_done or ${ultra}.get_health_fraction() <= 0.66)
    test_squad_anchor.set_task("boss_stage2")
    ${covers[0]}.set_device_position(0)
    sleep_until_timeout(boss_done, 6)
    if not boss_done:
        ${covers[1]}.set_device_position(1)
        raise_middle()
    sleep_until(boss_done or ${ultra}.get_health_fraction() <= 0.33)
    test_squad_anchor.set_task("boss_stage3")
    ${covers[1]}.set_device_position(0)
    lower_middle()
    if not boss_done:
        ${covers[2]}.set_device_position(1)
    sleep_until_timeout(boss_done, 10)
    if not boss_done:
${cores.map((o) => `        ${o}.create()`).join("\n")}
        sc_lightning.wake()
    sleep_until(boss_done)
    ${covers[2]}.set_device_position(0)
${cores.map((o) => `    ${o}.set_device_position(0)`).join("\n")}

# which arcs strike together, and that they keep the hall's recorded rhythm: ours
${pulse("sc_lightning", "boss_done", [[[], bolts], [[], across], [bolts, []], [across, []]])}
# He calls his Shanks in again and again, one kind for each third of his health (two runs of the original, footage: the first
# call about 15 s after he comes, then one as each stage starts and one about every 30 s). Two a call, three calls
# a stage, are ours: the original calls more in the second. Nothing waits on them.
script sc_calls():
    sleep_until_timeout(${ultra}.is_alive(), 30)  # open value: ours
    sleep(15)
${calls(s1.slice(0, 6), 0.66)}
${calls(s2.slice(0, 6), 0.33)}
${calls(s3, 0)}

def boss_dead():
    return boss_done

${deviceOrders({
  open_way: [["device_crypt_transition_door", 1], ...right.map((d) => [d, 1]), ...left.map((d) => [d, 0])],
  switch_lights: [...right.map((d) => [d, 0]), ...left.map((d) => [d, 1])],
  lights_out: [...right, ...left].map((d) => [d, 0]),
  raise_middle: middle.map((d) => [d, 1]),
  lower_middle: middle.map((d) => [d, 0]),
})}`, { waitFall: true });
}

const phases = [
  ["goto_drysea_phase", "dry_sea"],
  ["warsat_hiveshore_phase", "hive_shore"],
  ["goto_hiveshore_phase_reliquary", "hive_shore"],
  ["access_minda_phase", "mind_a"],
  ["fodder_crypt_phase", "mind_a"],
  ["kill_crypt_phase", "crypt"],
  ["cleanup_crypt_phase", "crypt"],
];
root(W, {
  bundle: "strike_reliquary", title: "Fallen S.A.B.E.R.", activityNote: "activity 72 and the strike activities that name the same world",
  orderNote: "# The order, the start and the slices are capture (Xbox 360, build 51539, this same world; one run): the party starts in the dry sea (slice set 88; the activity table's own start, ball 8, is not where it starts) and moves 88, 120 (hive_shore), 128 (mind_a), 40 (crypt). A goto objective is active in the slice before its destination and is done by a trigger volume in the destination, so the crypt's fodder goto plays in mind_a (128), read from that rule and not seen as such; the other phases play in the slice their names carry.",
  start: ["dry_sea", phases[0][0]], phases,
  descs: ["through the Dry Sea to the Hive shore", "the war satellite's waves at the Hive shore", "the bunker door, then to Mind A", "into Mind A: fodder, blight, the carry", "the crypt's fodder, to the catwalk", "the crypt's boss", "the end of the strike"],
});
mission(W, 1, 7, phases[0][0], "through the Dry Sea. Once the party is ready the activity goes live. The phase plays in the dry sea, slice set 88, where the party starts (capture, Xbox 360, build 51539). The first objective ends in its volume; the second (the bubble to the Hive shore) has no volume row and is bound to the phase's location row (hive_shore).",
  `strike_reliquary_goto goto_drysea
strike_reliquary_goto_area trigger_bubble_objective_hive_shore
location hive_shore
encounter_handle enc_hive_shore_reliquary`, `
script main():
${LIVE}    goto_drysea.announce()
    sleep_until(goto_drysea.reached())
    goto_drysea.finish()
    trigger_bubble_objective_hive_shore.announce()
    enc_hive_shore_reliquary.shut_shore_door()
    sleep_until(trigger_bubble_objective_hive_shore.reached())
    trigger_bubble_objective_hive_shore.finish()
`, `
def user_import():
    trigger_bubble_objective_hive_shore.bind_area(hive_shore)
`);
mission(W, 2, 7, phases[1][0], "the war satellite at the Hive shore: three waves (enc_hive_shore_reliquary). That this phase comes before the bunker door (the next one) is capture (Xbox 360, build 51539; ap_hiveshore_warsat is the phase's one nav point).",
  `strike_reliquary_objective generic_objective_hive_shore
encounter_handle enc_hive_shore_reliquary`, `
script main():
    generic_objective_hive_shore.announce()
    enc_hive_shore_reliquary.begin_warsat()
    sc_per_cent.wake()
    sleep_until(enc_hive_shore_reliquary.warsat_cleared())
    generic_objective_hive_shore.finish()

script sc_per_cent():
    generic_objective_hive_shore._player_objective.progress_activate(0, 100)
    while not enc_hive_shore_reliquary.warsat_cleared():
        generic_objective_hive_shore._player_objective.progress_update(enc_hive_shore_reliquary.warsat_per_cent())
        sleep(1)
`);
mission(W, 3, 7, phases[2][0], "leave the Hive shore. The first objective is the bunker's door: a player's Ghost opens it, at the one or the other side (gl_hive_door_r, gl_hive_door_l; that these two rows are what opens it is ours), and it goes down as the recording has it, from 1 to 0.45 with a rumble of 2.6 s; the second is the bubble to Mind A, bound to the phase's location row (mind_a).",
  `strike_reliquary_objective interactable_objective_hive_shore
strike_reliquary_goto_area trigger_bubble_objective_mind_a
location mind_a
interactable_incident_listener il_door_r
interactable_incident_listener il_door_l
encounter_handle enc_hive_shore_reliquary
encounter_handle enc_mind_a_reliquary`, `
def scanned():
    return il_door_r.is_scanned() or il_door_l.is_scanned()

script main():
    interactable_objective_hive_shore.announce()
    enc_hive_shore_reliquary.shut_shore_door()
    il_door_r.start_scan()
    il_door_l.start_scan()
    enc_hive_shore_reliquary.watch_shore_door()
    sleep_until(scanned() or enc_hive_shore_reliquary.at_shore_door() or enc_mind_a_reliquary.entered())
    # ours: after a wipe at the Warsat no Ghost has scanned it in five of five recorded games, so for somebody who stands there it opens by itself
    sleep_until_timeout(scanned() or enc_mind_a_reliquary.entered(), 45)
    il_door_r.stop_scan()
    il_door_l.stop_scan()
    enc_hive_shore_reliquary.lower_shore_door()
    enc_hive_shore_reliquary.start_rumble()
    interactable_objective_hive_shore.finish()
    trigger_bubble_objective_mind_a.announce()
    enc_mind_a_reliquary.open_story()
    sleep(2.6)
    enc_hive_shore_reliquary.stop_rumble()
    sleep_until(trigger_bubble_objective_mind_a.reached())
    trigger_bubble_objective_mind_a.finish()
`, `
def user_import():
    trigger_bubble_objective_mind_a.bind_area(mind_a)
    il_door_r.bind_scan("0xCB4A0B0C", "goto_hiveshore_phase_reliquary.gl_hive_door_r")
    il_door_l.bind_scan("0xCB4A0B0C", "goto_hiveshore_phase_reliquary.gl_hive_door_l")
`);
mission(W, 4, 7, phases[3][0], "Mind A. Four objectives in the order the live capture (Xbox 360, build 51539) and footage of the original show: the servers in the shaft (destructible_objective_mind_a), the way to the tunnel (goto_carry_mind_a), the core that is carried through the arcs (generic_objective_contain1) and the way on through the main room (goto_mind_a). The room-entry volume (pt_dialog_roomentry) and pt_bubble are not used.",
  `strike_reliquary_goto goto_mind_a
strike_reliquary_objective generic_objective_contain1
nav_point ap_contain_second
strike_reliquary_objective destructible_objective_mind_a
strike_reliquary_goto goto_carry_mind_a
encounter_handle enc_mind_a_reliquary
encounter_handle enc_crypt_reliquary`, `
script main():
    enc_mind_a_reliquary.close_ways()
    enc_mind_a_reliquary.open_story()
    destructible_objective_mind_a.announce()
    enc_crypt_reliquary.open_way()
    enc_mind_a_reliquary.begin_fallen()
    sleep_until(enc_mind_a_reliquary.fallen_cleared())
    enc_mind_a_reliquary.open_grille()
    enc_mind_a_reliquary.arm_servers()
    sleep_until_timeout(enc_mind_a_reliquary.servers_destroyed(), 90)
    enc_mind_a_reliquary.disarm_servers()
    destructible_objective_mind_a.finish()
    enc_mind_a_reliquary.open_carry()
    goto_carry_mind_a.announce()
    enc_mind_a_reliquary.arm_core()
    sleep_until(goto_carry_mind_a.reached() or enc_mind_a_reliquary.core_taken())
    goto_carry_mind_a.finish()
    generic_objective_contain1.announce()
    sleep_until(enc_mind_a_reliquary.core_taken())
    generic_objective_contain1._player_objective.nav_point_clear()
    generic_objective_contain1._player_objective.nav_point_activate(ap_contain_second)  # where the core goes
    sleep_until(enc_mind_a_reliquary.core_placed())
    enc_mind_a_reliquary.arcs_out()
    generic_objective_contain1.finish()
    goto_mind_a.announce()
    enc_mind_a_reliquary.open_main()
    enc_mind_a_reliquary.begin_fodder()
    sleep_until(goto_mind_a.reached() and enc_mind_a_reliquary.fodder_cleared())
    goto_mind_a.finish()
`);
mission(W, 5, 7, phases[4][0], "the crypt's fodder. The phase plays in Mind A (slice set 128) and the objective ends in its volume on entering the crypt (slice set 40; capture, Xbox 360, build 51539, for the slices; the placement of the phase in 128 is read from the goto rule); the party fights the hallway's Fallen (enc_crypt_reliquary) and crosses the catwalk (pt_catwalkentry) first. The ghost scan prefab (ghost_scan_crypt) is not written.",
  `strike_reliquary_goto trigger_volume_objective_crypt
encounter_handle enc_crypt_reliquary
trigger_volume tv_catwalkentry
player_trigger pt_catwalkentry bind(tv_catwalkentry)`, `
script main():
    enc_crypt_reliquary.open_way()
    trigger_volume_objective_crypt.announce()
    enc_crypt_reliquary.begin_fodder()
    sleep_until(enc_crypt_reliquary.fodder_cleared())
    sleep_until(pt_catwalkentry.is_triggered())
    sleep_until(trigger_volume_objective_crypt.reached())
    trigger_volume_objective_crypt.finish()
`);
mission(W, 6, 7, phases[5][0], "the crypt's boss. The intro objective (generic_objective_crypt_intro) holds the two servitors and goes active before the second (generic_objective_crypt; capture, Xbox 360, build 51539), which is the boss fight (the anchor squad with its ultra, and the Shanks he calls in).",
  `strike_reliquary_objective generic_objective_crypt_intro
strike_reliquary_objective generic_objective_crypt
encounter_handle enc_crypt_reliquary`, `
script main():
    generic_objective_crypt_intro.announce()
    enc_crypt_reliquary.begin_intro()
    sleep_until(enc_crypt_reliquary.intro_cleared())
    generic_objective_crypt_intro.finish()
    generic_objective_crypt.announce()
    enc_crypt_reliquary.begin_boss()
    sleep_until(enc_crypt_reliquary.boss_dead())
    enc_crypt_reliquary.lights_out()
    generic_objective_crypt.finish()
`);
mission(W, 7, 7, phases[6][0], "the end of the strike. The phase row carries nothing but its utilities: when the boss is down the strike is complete and the lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified).",
  ``, `
script main():
    sleep(3)
    set_activity_complete()
`, "", true);
