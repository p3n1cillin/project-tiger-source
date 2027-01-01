// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { HDR, comment } from "../strike-gen/lib.mjs";
import { READY } from "../strike-gen/build.mjs";
import { buildBatch6, plainObjective } from "./batch6_common.mjs";
import { SCANNER } from "./common.mjs";

export const W = "mission_souvenir";
// No name was found for the mission's two encounter bundles nor for the ring controller's bundle: each is a file named for its group id.
const SENTRY = "bundle_b6cb0732";
const FUNERAL = "bundle_04c4619a";
const RING = "bundle_7cfedd66";
const ABYSS = "bundle_23064a8e";
const LINES = "bundle_2879c98c";

// The objective class of the rows with an incoming and a completion line and no trigger. Last Rites' objectives are rows of the phase
// bundle that carry no phase prefix (goto_lens_objective._player_objective), except the one of the bomb phase.
const OBJECTIVE = plainObjective(W);
const obj = (name) => [OBJECTIVE.cls, name];

const BLIGHT_CLASS = `${HDR.trim()}
#
# es\\${W}\\${W}_blight.esu
#
${comment(`A blight as the bundle keeps it (rows <name>.blight, and a Taken squad <name>.sq_taken that the script does not place). The script places the object. What it does in the world is not written. Our name for the class.`)}

object blight

def arm():
    blight.create()
`;

const FX_CLASS = `${HDR.trim()}
#
# es\\${W}\\${W}_taken_fx.esu
#
${comment(`The area effect of the Taken as the bundle keeps it (row <name>.taken_area_fx_object). The script places the object. What it does in the world is not written. Our name for the class.`)}

object taken_area_fx_object

def arm():
    taken_area_fx_object.create()
`;

const CHECKPOINT_CLASS = `${HDR.trim()}
#
# es\\${W}\\${W}_checkpoint.esu
#
${comment(`A checkpoint as the bundle keeps it (rows checkpoints[i].checkpoint_trigger, .checkpoint_volume and .checkpoint_nav_point). The script arms the trigger (ours); what the original does when it fires, and where a Guardian then comes back, is not written. Our name for the class.`)}

trigger_volume checkpoint_volume
player_trigger checkpoint_trigger bind(checkpoint_volume)

def arm():
    checkpoint_trigger.reset()
`;

const BLIGHTS = ["left_front_blight", "right_front_blight", "left_back_blight", "right_back_blight", "center_back_blight"];
// The squads of the sentry group in the order one run of the live capture shows them change on the entry to slice 32 (the wizard last, together with the patrols).
const PATROLS = [
  "right_balcony_patrol_squad", "left_balcony_patrol_squad", "key_room_patrol_squad", "left_patrol_squad", "right_patrol_squad",
  "far_left_patrol_squad", "door_patrol_squad", "right_door_patrol_squad", "left_door_patrol_squad", "wizard_squad",
];
// The funeral squads (the wizard first, then the catwalks, towers and pits), then the bomb's, in the order that run shows them change.
const FUNERAL_SQUADS = [
  "wizard_squad", "left_catwalk_patrol_squad", "right_catwalk_patrol_squad", "left_tower_patrol_squad", "right_tower_patrol_squad",
  "left_pit_patrol_squad", "center_pit_patrol_squad", "right_pit_patrol_squad",
];
const BOMB_STEPS = [
  ["taken_right_sniper_squad", "taken_left_sniper_squad", "taken_bottom_squad", "taken_right_thrall_squad", "taken_left_thrall_squad"],
  ["taken_left_adds_squad", "taken_right_adds_squad"],
  ["taken_right_squad", "taken_left_squad"],
  ["taken_left_tower_squad", "taken_right_tower_squad"],
  ["taken_right_back_squad", "taken_left_back_squad"],
  ["ultra_ogre_squad", "ultra_centurion_squad"],
];

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["abyss", "abyss_phase"],
  pad: 24,
  generic: true, // the abyss devices are not a hand tuning of the squads: the other bundles keep their helpers
  binds: {
    0: [["exit_trigger", "exit_volume"]],
    1: [["interior_trigger", "interior_volume"], ["door_trigger", "door_volume"], ["end_trigger", "end_volume"]],
    2: [["end_trigger", "end_volume"]],
  },
  carry: "Used by the bridge phase's one carry prefab (carry_hive).",
  extraClasses: [[OBJECTIVE.cls, OBJECTIVE.text], [`${W}_blight`, BLIGHT_CLASS], [`${W}_taken_fx`, FX_CLASS], [`${W}_checkpoint`, CHECKPOINT_CLASS]],
  encountersComment: `The encounters are the mission's own bundles; none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours; that one run of the live capture serves it, and in which order, is capture (see the README). The abyss bundle (0x23064a8e, slice set 0) is in part; the slice set 16 bundle (0x8962f2a4) is not written.`,
  rootComment: `Last Rites (world ${W}; activity 268 and the activities that name the same world). The root starts nothing of its own: it declares the six phase rows it plays from its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export; the start slice, the objective order and the slice sequence come from one run of the live capture (Xbox 360, build 51539) of this same world (provenance label capture); the abyss phase (abyss_phase) is not seen change in that run: it is placed first because goto_lens_objective goes active while the client is in slice set 0 (inferred); the flow inside a phase is read from row names and is ours or inferred wherever it says so. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's dialogue and music sequences and its cinematics are not written, and nothing answers its checkpoints' triggers.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: lens is slice set 32 and abyss slice set 0; the region name of slice set 16 was not found). One run of the live capture (Xbox 360, build 51539) shows the client report slice 0 first (the first objective goes active there) and then slice 32. The script starts at 0, in abyss_phase, as the activity table does (the fixture's); the other five phases play in lens (32). The capture is of one run: it gives the order and the slices, not timings, and no timing is taken from it.`,
  sliceNote: "# slices: one run of the live capture (Xbox 360, build 51539); test targets, not constants",
  phases: [
    {
      name: "abyss_phase",
      region: "abyss",
      short: "cross the abyss to the lens",
      comment: `the start, so once the party is ready the activity goes live here. One objective, goto_lens_objective, which one run of the live capture shows active while the client is in slice set 0 (capture); it stays active into the lens and is finished there. The bridge and door devices of the slice set 0 bundle (${ABYSS}) are created at position 0; one run of the live capture opens the door about 30 seconds later and raises the bridge about 16 seconds after that, with nothing the player did just before (capture; that it is a plain wait is inferred). Both are device rows (type 22), sent only with D1_AH_SCRIPTS_DEVICE_ROWS=1; without it the bridge is drawn but carries nobody (seen in our lab). Its sixteen checkpoint triggers are armed (ours). The phase ends when its exit trigger has fired (inferred from the row name; trigger firing is never on the wire), and the next phase runs in the lens. Not written: eris_squad (no script here places a standing squad that is not fought), the invisibility hop-on, the state machine, the player filter, the kill and Eris volumes, the abyss maze, abyss Eris and go-to-the-abyss objectives (never active in that run).`,
      objectives: [],
      instances: [obj("goto_lens_objective")],
      decls: [["trigger_volume", "exit_volume"], ["player_trigger", "exit_trigger"]],
      encs: [ABYSS, LINES],
      body: `${READY}
goto_lens_objective.announce()
${ABYSS}.close_ways()
${ABYSS}.arm_checkpoints()
sleep(30)
${ABYSS}.open_door()
${LINES}.crossing()
sleep(16)
${ABYSS}.raise_bridge()
sleep_until(exit_trigger.is_triggered())
${LINES}.crossing_over()`,
    },
    {
      name: "lens_bridge_phase",
      region: "lens",
      short: "go to the lens, get the key, summon the bridge",
      comment: `the lens, where the party arrives from the abyss. Four objectives in the order one recording of the original shows them: goto_lens_objective (announced in the abyss phase, finished soon after the arrival), lens_get_key_objective (done when somebody takes the shard), lens_summon_bridge_objective (done when it is in its urn, which raises the bridge) and lens_goto_funeral_objective (done at the gate, which opens). Their rows carry no phase prefix; placing them here is ours. The interior trigger is not at the lens but behind the gate: no tester's session ever reported it before the bridge, and this step waited for it. The sentry group (the bundle ${SENTRY}, served on the entry to slice 32) places its ten squads in the order that recording shows them change, as the phase starts. The phase ends when its end trigger has fired (inferred). The bundle's AI objective is not written.`,
      objectives: [],
      instances: [obj("goto_lens_objective"), obj("lens_get_key_objective"), obj("lens_summon_bridge_objective"), obj("lens_goto_funeral_objective"), [`${W}_carry`, "carry_hive"]],
      decls: [
        ["nav_point", "interior_nav_point"], ["trigger_volume", "interior_volume"], ["player_trigger", "interior_trigger"],
                ["trigger_volume", "door_volume"], ["player_trigger", "door_trigger"],
        ["trigger_volume", "end_volume"], ["player_trigger", "end_trigger"],
      ],
      encs: [SENTRY, RING, LINES],
      body: `${SENTRY}.shut_ways()
goto_lens_objective.finish()
sleep_until_timeout(${SENTRY}.party_here(), 60)  # the recording's clock starts as the party stands in the hall; 60 is ours
sleep(3.2)
${SENTRY}.place_sentries()
${LINES}.arrival()
sleep(3.2)
${RING}.cloak()
sleep(7.9)
lens_get_key_objective.announce()
${LINES}.get_key()
carry_hive.arm()
sleep_until(carry_hive.taken())
${LINES}.key_taken()
lens_get_key_objective.finish()
lens_summon_bridge_objective.announce()
sleep_until(carry_hive.used())
${SENTRY}.open_bridge()
lens_summon_bridge_objective.finish()
lens_goto_funeral_objective.announce()
${LINES}.bridge_up()
sleep_until(door_trigger.is_triggered() or interior_trigger.is_triggered())
${SENTRY}.open_gate()
${LINES}.gate_open()
sleep_until(end_trigger.is_triggered())`,
    },
    {
      name: "lens_hallway_phase",
      region: "lens",
      short: "go to the funeral",
      comment: `the hallway behind the gate. The way to the funeral is still the objective here, with this phase's own waypoint (Project Golden Age's recording); it ends when its end trigger has fired.`,
      objectives: [],
      instances: [obj("lens_goto_funeral_objective")],
      decls: [["nav_point", "end_nav_point"], ["trigger_volume", "end_volume"], ["player_trigger", "end_trigger"]],
      encs: [LINES],
      body: `lens_goto_funeral_objective._player_objective.nav_point_activate(end_nav_point)
sleep_until(end_trigger.is_triggered())
lens_goto_funeral_objective._player_objective.nav_point_clear()
lens_goto_funeral_objective.finish()
${LINES}.funeral_ahead()
sleep(4.3)  # Project Golden Age's recording: this line ends before the funeral begins`,
    },
    {
      name: "lens_funeral_phase",
      region: "lens",
      short: "the funeral, the coffin",
      comment: `the funeral. One objective, coffin_ghost_link_objective (its row carries no phase prefix; placing it here is ours), in the order one run of the live capture shows it. The sarcophagus object is placed as it starts, and so are the four deathsinger chants objects (ours). The funeral's squads (the bundle ${FUNERAL}, served with the sentry group on the entry to slice 32; the wizard, then the catwalk, tower and pit patrols, in the order that run shows them change) are placed as it starts (ours). The objective is done once a Ghost has taken the essence from the coffin (crota_ghost_link; footage: a held prompt, about eight seconds, with none of the funeral killed).`,
      objectives: [],
      instances: [obj("coffin_ghost_link_objective"), SCANNER("il_essence"), ["interactable", "_use_tomb"]],
      decls: [["object", "sarcophagus_object"]],
      encs: [FUNERAL, LINES],
      userImport: ["_use_tomb.import_only_bind(sarcophagus_object)"],
      body: `coffin_ghost_link_objective.announce()
${LINES}.funeral()
sarcophagus_object.create()
_use_tomb.enable_all_players()  # the original switches the tomb to usable as this step starts
${FUNERAL}.arm_chants()
${FUNERAL}.begin_funeral()
il_essence.bind_scan("0x6828D1A7", "lens_funeral_phase.crota_ghost_link")
il_essence.start_scan()
sleep_until_timeout(il_essence.is_scanned() or _use_tomb.is_active(), 600)
il_essence.stop_scan()
coffin_ghost_link_objective.finish()
${LINES}.essence_taken()
sleep(8.8)  # the recording: the cloak goes as Eris has spoken`,
    },
    {
      name: "lens_bomb_phase",
      region: "lens",
      short: "survive the Taken",
      comment: `the bomb phase. One objective, survive_taken_objective (announced in the order one run of the live capture shows it, never shown active; scripted as reached, labelled so). The plant-bomb objective (lens_plant_bomb_objective) never activates in that run and is not scripted (open). The Taken effect object, the five blights and the ring controller object (the bundle ${RING}) are placed as the phase starts (ours). The Taken squads (the bundle ${FUNERAL}) come on the clock of Project Golden Age's recording of the original, which starts with the first of them seen alive: nobody has to be killed. The objective is done 105 s after the first reinforcements' cue, the Ogre and the Centurion come then, and 26 s later the party is brought back to the first graveyard. Whoever is left is gone then (ours). The phase's teleport success volume and monitor are not written.`,
      objectives: ["survive_taken_objective"],
      encs: [FUNERAL, RING, LINES],
      body: `${RING}.uncloak()
${FUNERAL}.end_funeral()
${FUNERAL}.arm_bomb()
${LINES}.last_fight()
survive_taken_objective.announce()
${FUNERAL}.begin_bomb()
sleep_until(${FUNERAL}.bomb_cleared())
survive_taken_objective.finish()
${LINES}.survived()
sleep(26.2)  # Project Golden Age's recording: from the objective's end to the way out
${FUNERAL}.teleport_out()
sleep(1.1)
${FUNERAL}.end_bomb()`,
    },
    {
      name: "lens_outro_phase",
      region: "lens",
      short: "the end (the teleport, then complete)",
      outro: true,
      comment: `the end. The phase row holds no objective; one run of the live capture shows the mission complete after the survive objective, and which rows change at the end is the teleport objects, so the four teleport points are placed and the phase waits a short time and completes the activity. The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: [],
      encs: [FUNERAL, LINES],
      body: `${LINES}.home()
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: ABYSS,
      id: 0x23064a8e,
      header: `The abyss: the bundle 0x23064a8e (slice set 0; no name found for it). Written: the bridge and door devices and the sixteen checkpoints' triggers. Not written: eris_squad and its member, the invisibility hop-on, the Eris state machine, the player filter, and the kill and Eris volumes.`,
      body(e) {
        e.decl("device", "bridge_device");
        e.decl("device", "door_device");
        e.decl(`${W}_checkpoint`, "checkpoints");
        return `# Position 0 first, position 1 in a later update, as one run of the live capture has them.
def close_ways():
    bridge_device.set_device_position(0)
    door_device.set_device_position(0)

def open_door():
    door_device.set_device_position(1)

def raise_bridge():
    bridge_device.set_device_position(1)

def arm_checkpoints():
    for point in checkpoints:
        point.arm()`;
      },
    },
    {
      bundle: SENTRY,
      id: 0xb6cb0732,
      header: `The sentry group: the bundle 0xb6cb0732 (slice set 32; no name found for it). Written: the ten squads one run of the live capture shows change on the entry to slice 32, in that order (the balcony, key room, left, right, far left and door patrols, then the wizard squad, together). Not written: the four sentry squads, the bridge objective, the bridge and door devices, the wizard performance and the patrol sequences: one run of the live capture does not show them change and what places them is not in the rows.`,
      body(e) {
        e.decl("device", "bridge_device", "door_device");
        return `# The bridge stood in the lab game until it was given its position 0.
def shut_ways():
    bridge_device.create()
    door_device.create()
    bridge_device.set_device_position(0)
    door_device.set_device_position(0)

def open_bridge():
    bridge_device.set_device_position(1)

# the original shuts it again ten seconds later: not written, so that nobody is shut out
def open_gate():
    door_device.set_device_position(1)

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def party_here():
    return right_balcony_patrol_squad.area_entered()

def place_sentries():
    ${e.P(...PATROLS)}`;
      },
    },
    {
      bundle: FUNERAL,
      id: 0x04c4619a,
      header: `The funeral and the bomb: the bundle 0x04c4619a (slice set 32; no name found for it). Written: the squads one run of the live capture shows change, in that order (the wizard, the catwalk, tower and pit patrols; then the Taken's snipers, bottom and thralls, the adds, the right and left squads, the tower squads, the back squads, the ogre and the centurion), the deathsinger chants objects, the Taken effect object, the five blights and the four teleport points. Not written: the Oryx and knight squads, the worshipper squads, the bouncer, the failure squads, the anchors, the hop-ons (tomb activated and teleport; no verb writes them), the performances, the battleship device and the tomb sequence: one run of the live capture does not show them change, or the language has no verb for them.`,
      extraDecls: [
        ...BLIGHTS.map((n) => `${W}_blight ${n}`),
        `${W}_taken_fx taken_fx_controller_lens`,
      ],
      body(e) {
        e.bools.push("bomb_done = false");
        e.decl("hop_on", "teleport_hop_on");
        e.obj("deathsinger_chants_a", "deathsinger_chants_b", "deathsinger_chants_c", "deathsinger_chants_d");
        e.obj("teleport_point", "teleport_point_1", "teleport_point_2", "teleport_point_3");
        return `def arm_chants():
    deathsinger_chants_a.create()
    deathsinger_chants_b.create()
    deathsinger_chants_c.create()
    deathsinger_chants_d.create()

def begin_funeral():
    sc_funeral.wake()

# Ours: whoever is left of the funeral is gone once the essence is taken and the Taken come.
def end_funeral():
    for sq in ${e.L ? e.L(...FUNERAL_SQUADS) : `[${FUNERAL_SQUADS.join(", ")}]`}:
        sq.remove()

# The squads in the order one run of the live capture shows them change; the placement is ours, the order is capture.
script sc_funeral():
    ${e.P(...FUNERAL_SQUADS)}

def arm_bomb():
    taken_fx_controller_lens.arm()
${BLIGHTS.map((n) => `    ${n}.arm()`).join("\n")}

def begin_bomb():
    sc_bomb.wake()

# The Taken on the clock of Project Golden Age's recording of the original, from the first of them seen alive: nobody has to be
# killed. The two side groups come back as they fall; the Ogre and the Centurion come as the party has survived.
script sc_bomb():
    sleep(4)
    ${e.P(...BOMB_STEPS[0])}
    sleep_until(bomb_fought() or taken_bottom_squad.reports_flowing(), 0.5)
    sleep_until_timeout(bomb_fought(), 60)  # ours: the Taken come on the clock also when the game, which reports others, shows none of the first
    sleep(20.4)
    ${e.P(...BOMB_STEPS[1])}
    sleep(3)
    ${e.P(...BOMB_STEPS[2])}
    sc_sides.wake()
    sleep(52)
    ${e.P(...BOMB_STEPS[3])}
    taken_left_sniper_squad.respawn()
    sleep(3.4)
    ${e.P(...BOMB_STEPS[4])}
    sleep(41.7)
    bomb_done = true
    sleep(1.5)
    ${e.P(...BOMB_STEPS[5])}
    taken_right_back_squad.respawn()
    taken_left_back_squad.respawn()

script sc_sides():
    while not bomb_done:
        sleep(8)
        for sq in [taken_left_squad, taken_right_squad]:
            if sq.was_reported_alive() and sq.alive_count() == 0 and not bomb_done:
                sq.respawn()

def bomb_cleared():
    return bomb_done

# One of the Taken was seen alive: a game that reports nobody starts no clock.
def bomb_fought():
    for sq in [${BOMB_STEPS.flat().join(", ")}]:
        if sq.was_reported_alive():
            return true
    return bomb_done

# Eris brings the party back to the first graveyard (the original's hop-on on every player, taken off again after 1.1 s).
def teleport_out():
    arm_teleports()
    teleport_hop_on.keep_all_players()

# Ours: the Taken still there are gone once the party is out.
def end_bomb():
    teleport_hop_on.clear_filter()
    sc_bomb.kill()
    sc_sides.kill()
    for sq in [${BOMB_STEPS.flat().join(", ")}]:
        sq.remove()

def arm_teleports():
    teleport_point.create()
    teleport_point_1.create()
    teleport_point_2.create()
    teleport_point_3.create()`;
      },
    },
    {
      bundle: LINES,
      id: 0x2879c98c,
      header: "Eris's lines (slice sets 0, 16 and 32; no name found for it), in the order and on the clock of Project Golden Age's recording of the original. Not written: the lines 040, 070 and 080, which that run never plays, and the music.",
      body(e) {
        const n = (x) => `mnm_svr_010_${x}_sequence`;
        for (const x of ["020", "030", "050", "055", "060", "090", "100", "110", "120", "130", "135", "137", "140", "150", "160", "170", "180", "181", "182", "183", "190", "200", "220"]) e.decl("sequence", n(x));
        const play = (...x) => x.map((y) => `    ${n(y)}.cue_start()`).join("\n");
        const hush = (...x) => x.map((y) => `    ${n(y)}.cue_stop()`).join("\n");
        const after = (x, most) => `    sleep_until_timeout(${n(x)}.is_done(), ${most})`;
        return `def crossing():
${play("030")}
    sc_crossing.wake()

script sc_crossing():
    sleep(2.6)
${play("020")}

def crossing_over():
${hush("030")}

def arrival():
${play("050")}
    sc_arrival.wake()

script sc_arrival():
    sleep(3.2)
${play("055")}

def get_key():
${play("060", "090")}

def key_taken():
${hush("060", "090")}
${play("100")}

def bridge_up():
    sc_bridge_up.wake()

script sc_bridge_up():
    sleep(4)
${play("110", "130", "135")}

def gate_open():
    sc_gate_open.wake()

script sc_gate_open():
    sleep(2.3)
${play("120")}

def funeral_ahead():
${hush("130", "135")}
${play("137")}

def funeral():
${play("140")}
    sc_funeral_lines.wake()

script sc_funeral_lines():
${after("140", 10)}
${play("150")}

def essence_taken():
    sc_funeral_lines.kill()
${hush("150")}
${play("160")}

def last_fight():
    sc_fight_lines.wake()

script sc_fight_lines():
${play("170")}
${after("170", 16)}
${play("180")}
${after("180", 4)}
${play("181")}
${after("181", 5)}
${play("182")}
    sleep(51)
${play("183")}

def survived():
    sc_fight_lines.kill()
${play("190")}

def home():
${play("200")}
    sc_home.wake()

script sc_home():
${after("200", 20)}
${play("220")}`;
      },
    },
    {
      bundle: RING,
      id: 0x7cfedd66,
      header: `The ring controller: the bundle 0x7cfedd66 (slice set 32; no name found for it). Written: the ring controller object one run of the live capture shows change. Not written: the failure teleport object, the failed sequence, the invisibility and failure hop-ons and the player filter: one run of the live capture does not show them change, or the language has no verb for them.`,
      body(e) {
        e.obj("ring_controller_object");
        e.decl("hop_on", "invisibility_hop_on");
        return `# The cloak of this mission: the Hive here are far too strong to fight and are passed unseen, until the essence is taken at the
# tomb (a description of the original, destinypedia.com/Last_Rites: who is detected loses it for some seconds, and the mission
# goes on). The effect is the row's; that it is kept on everybody from the lens to the tomb is ours.
def cloak():
    invisibility_hop_on.keep_all_players()
    ring_controller_object.create()

def uncloak():
    invisibility_hop_on.clear_filter()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("souvenir.mjs")) console.log(JSON.stringify(buildBatch6(spec)));
