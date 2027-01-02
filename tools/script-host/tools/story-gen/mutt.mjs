// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { INTERACT_CLASS, SCAN, SCANNER, consoleDefs, consoleWait } from "./common.mjs";
import { NO_CAPTURE, buildBatch10, sections } from "./batch10_common.mjs";
import { voice } from "./voice.mjs";

export const W = "mission_mutt";
// The mission's own bundles (each served in one slice set; the other slice bundles are shared with the other Plaguelands worlds or public
// and are not written). None has a name found: each is a file named for its group id (ours).
const COAST = "bundle_71eb65ee"; // slice 40
const SHIP = "bundle_5ea85051"; // slice 136
const FORTRESS = "bundle_87934d52"; // slice 48 (fortress)
const PIT = "bundle_e1dfab35"; // slice 64
const DOME = "bundle_d13d9c8f"; // slice 144
const TOMB = "bundle_eff29b22"; // slice 152 (tomb)
const VOICE = "bundle_ebf366f3"; // every slice set: the voice lines and the music
// The escape's explosions by the monitor that sets them off (ours: in the order of the names), those that go on all around, and its doors.
const fx = (...names) => names.map((n) => `escape_tomb_explosion${n}_fx_sequence`);
const SETS = [fx("_int1", "_int2"), fx(1, 2), fx(3, 4), fx(5, 6, 7)];
const AMBIENT = [1, 2, 3, 4, 5].map((n) => `fx_escape_ambient_explosion_0${n}_seq`);
const DOORS = ["seraph_giant_door1_object", "seraph_giant_door2_object", "seraph_main_door_left_object", "seraph_main_door_right_object"];
// The slice sets of the coast, the ship, the pit and the thunderdome have no region name found: a phase there is in the region's hash.
const COAST_REGION = "0x93f6c89d"; // 2482423965, slice 40
const SHIP_REGION = "0xb1ccc4a0"; // 2982986912, slice 136

export const spec = {
  world: W,
  generic: true, // the only device its own scripts move is a receptacle of the reactor
  phaseBundle: W,
  extraClasses: [[`${W}_interact`, INTERACT_CLASS(W, "Used by the console that starts the tomb's destruct.", { disarm: true })]],
  start: [COAST_REGION, "mission_mutt_tanker_goto_phase"],
  pad: 40,
  binds: { 0: [["mutt_tanker_goto_trigger", "mutt_tanker_goto_volume"]] },
  encountersComment: `The encounters are the mission's own bundles (each served in one slice set only); none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours (inferred from the row names and the slice sets the bundles are served in; see the README). The other slice bundles are shared with the other Plaguelands worlds or public and are not written.`,
  rootComment: `The Iron Tomb (world ${W}; activities 395 and 396 and the activities that name the same world). The root starts nothing of its own: it declares the nine phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export. ${NO_CAPTURE("each phase's name says where it is and what it asks (the tanker, the fortress, then the tomb: find the elevator, enter the elevator, enter the chamber, the boss, the escape, the end), and the mission's own bundles are served in one slice set each")}. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's music and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: fortress is slice set 48 and tomb 152; the names of slice sets 40 and 136 were not found, so a phase there is in the region's hash: 0x93f6c89d and 0xb1ccc4a0). A phase's region is the slice set the bundle of its objectives is served in (inferred). The world's table has other slice sets whose bundles are shared with other worlds; they are not part of the script.`,
  sliceNote: "# slices: inferred from the row names (no capture); test targets, not constants",
  phases: [
    {
      name: "mission_mutt_tanker_goto_phase",
      region: COAST_REGION,
      short: "go to the tanker (the start)",
      comment: `the start (inferred from its name), so once the party is ready the activity goes live here. One objective, mutt_tanker_goto_generic_objective (no trigger of its own): done when the phase's tanker trigger (mutt_tanker_goto_trigger, bound to its volume) has fired (inferred from the names; trigger firing is never on the wire, so in game this wait would stall if the trigger never fires). The coast bundle (${COAST}, slice 40) places its two squads as the objective starts (ours).`,
      objectives: ["mutt_tanker_goto_generic_objective"],
      decls: [["trigger_volume", "mutt_tanker_goto_volume"], ["player_trigger", "mutt_tanker_goto_trigger"]],
      encs: [COAST],
      handles: [VOICE],
      defs: `script sc_moments():
    ${VOICE}.cdm_mut_040_010_start_trigger.reset()
    sleep_until(${VOICE}.cdm_mut_040_010_start_trigger.is_triggered())
    ${VOICE}.reach(2)`,
      body: `${READY}
${VOICE}.reach(1)
sc_moments.wake()
mutt_tanker_goto_generic_objective.announce()
${COAST}.begin_coast()
sleep_until(mutt_tanker_goto_trigger.is_triggered())
mutt_tanker_goto_generic_objective.finish()`,
    },
    {
      name: "mission_mutt_tanker_interact_phase",
      region: SHIP_REGION,
      short: "destroy the tanker",
      comment: `the tanker's reactor. One objective, mutt_tanker_destroy_generic_objective (no trigger of its own): done once both cells are in their receptacles, counted on it (0 of 2, as a player's recording of the original shows), or 180 s after the ship's squads are dead (ours, so that a cell that cannot be put in never stops the mission). The ship bundle (${SHIP}, slice 136) has the cells, the two tanker objects and the squads. The phase's objective volume, the ship doors and the cable object are not written.`,
      objectives: ["mutt_tanker_destroy_generic_objective"],
      encs: [SHIP],
      handles: [VOICE],
      defs: `script sc_moments():
    # armed in the phase before, which may end short of it
    sleep_until(${VOICE}.cdm_mut_040_010_start_trigger.is_triggered() or ${SHIP}.engines_fallen_spawn_trigger.is_triggered() or ${SHIP}.cells_in() > 0)
    ${VOICE}.reach(2)
    sleep_until(${SHIP}.engines_fallen_spawn_trigger.is_triggered() or ${SHIP}.cells_in() > 0)
    ${VOICE}.reach(3)
    sleep_until(${SHIP}.cells_in() > 0)
    ${VOICE}.reach(4)`,
      body: `mutt_tanker_destroy_generic_objective.announce()
${SHIP}.begin_ship()
sc_moments.wake()
mutt_tanker_destroy_generic_objective._player_objective.progress_activate(0, 2)
sleep_until(${SHIP}.cells_in() > 0 or ${SHIP}.ship_cleared())
mutt_tanker_destroy_generic_objective._player_objective.progress_update(1)
sleep_until(${SHIP}.ship_cleared())
mutt_tanker_destroy_generic_objective._player_objective.progress_update(2)
${VOICE}.reach(5)
mutt_tanker_destroy_generic_objective.finish()`,
    },
    {
      name: "mission_mutt_fortress_goto_phase",
      region: "fortress",
      short: "go to the fortress, through the thunderdome",
      comment: `the fortress. One objective, mutt_fortress_goto_generic_objective (no trigger of its own): done when the phase's fortress trigger (mutt_fortress_goto_trigger, which has no volume of its own: it is bound to the phase's fortress location) has fired (inferred; in game this wait would stall if the trigger never fires). The fortress bundle (${FORTRESS}, slice 48), the pit bundle (${PIT}, slice 64) and the thunderdome bundle (${DOME}, slice 144) place their squads as it starts, in that order, on their own threads, not waited on (ours: which phase they belong to is inferred from their names, the pit's and the thunderdome's from the walk the phase's name asks).`,
      objectives: ["mutt_fortress_goto_generic_objective"],
      decls: [["location", "fortress"], ["player_trigger", "mutt_fortress_goto_trigger"]],
      userImport: ["mutt_fortress_goto_trigger.import_only_bind(fortress)"],
      encs: [FORTRESS, PIT, DOME],
      handles: [VOICE],
      defs: `script sc_moments():
    ${FORTRESS}.tower_explosion_fx_start_trigger.reset()
    sleep_until(${FORTRESS}.tower_explosion_fx_start_trigger.is_triggered())
    sleep_until_timeout(${VOICE}.quiet(), 60)  # ours: the line that asks about it follows at once
    ${FORTRESS}.blow_tower()
    ${VOICE}.reach(7)
    sleep_until(${PIT}.pit_inf01_squad.area_entered())
    ${VOICE}.reach(8)`,
      body: `${VOICE}.reach(6)
sc_moments.wake()
mutt_fortress_goto_generic_objective.announce()
${FORTRESS}.begin_fortress()
${PIT}.begin_pit()
${DOME}.begin_dome()
sleep_until(mutt_fortress_goto_trigger.is_triggered())
mutt_fortress_goto_generic_objective.finish()`,
    },
    {
      name: "mission_mutt_tomb_find_elevator_phase",
      region: "tomb",
      short: "find the elevator",
      comment: `the way to the elevator. Two objectives in the order of their names (ours): mutt_tomb_goto_generic_objective (done once the tomb's duct squads, the dropdown, mid-level, defence and anchor squads, are dead; inferred) and mutt_tomb_find_elev_interact_objective (a Ghost scans the monitor, monitor_ghost_link). The tomb bundle (${TOMB}, slice 152) places the duct squads as the first starts, and hangs the three Iron Lords in the chamber.`,
      objectives: ["mutt_tomb_goto_generic_objective", "mutt_tomb_find_elev_interact_objective"],
      instances: [SCANNER("il_scan")],
      encs: [TOMB],
      handles: [PIT, VOICE],
      defs: `script sc_moments():
    sleep_until(${PIT}.pit_inf01_squad.area_entered() or ${TOMB}.entered())
    ${VOICE}.reach(8)
    sleep_until(${TOMB}.entered())
    ${VOICE}.reach(9)`,
      body: `sc_moments.wake()
${TOMB}.hang_lords()
mutt_tomb_goto_generic_objective.announce()
${TOMB}.begin_hvac()
sleep_until(${TOMB}.hvac_cleared())
${VOICE}.reach(10)
mutt_tomb_goto_generic_objective.finish()
mutt_tomb_find_elev_interact_objective.announce()
${SCAN("il_scan", "0xDE5CC722", "mission_mutt_tomb_find_elevator_phase.monitor_ghost_link")}
${VOICE}.reach(11)
mutt_tomb_find_elev_interact_objective.finish()`,
    },
    {
      name: "mission_mutt_tomb_enter_elevator_phase",
      region: "tomb",
      short: "enter the elevator",
      comment: `the elevator. One objective, mutt_tomb_enter_elevator_trigger_objective (a volume with its own trigger): done when its trigger has fired (inferred; in game this wait would stall if the trigger never fires). The tomb bundle places the elevator squads (the dummies, the left, right and anchor squads and the two back reinforcements) as it starts (ours: not waited on).`,
      objectives: ["mutt_tomb_enter_elevator_trigger_objective"],
      encs: [TOMB],
      handles: [VOICE],
      body: `mutt_tomb_enter_elevator_trigger_objective.announce()
${TOMB}.begin_elevator()
sleep_until(mutt_tomb_enter_elevator_trigger_objective.reached())
${VOICE}.reach(12)
mutt_tomb_enter_elevator_trigger_objective.finish()`,
    },
    {
      name: "mission_mutt_tomb_enter_chamber_phase",
      region: "tomb",
      short: "enter the chamber, find the button",
      comment: `the chamber. Two objectives in the order of their names (ours): mutt_tomb_enter_chamber_trigger_objective (a volume with its own trigger; done when it has fired, inferred; in game this wait would stall if the trigger never fires) and mutt_tomb_find_button_objective (no trigger of its own; done once somebody is at the phase's own mutt_tomb_find_button_monitor or the chamber's squads are dead, inferred). The tomb bundle places the chamber's front squads as the first starts and the interior, bridge and door squads as the second starts (ours).`,
      objectives: ["mutt_tomb_enter_chamber_trigger_objective", "mutt_tomb_find_button_objective"],
      decls: [["player_monitor", "mutt_tomb_find_button_monitor"]],
      encs: [TOMB],
      handles: [VOICE],
      defs: `script sc_moments():
    ${TOMB}.seraph_giant_door2_trigger.reset()
    sleep_until(${TOMB}.seraph_giant_door2_trigger.is_triggered())
    ${VOICE}.reach(13)`,
      body: `sc_moments.wake()
mutt_tomb_enter_chamber_trigger_objective.announce()
${TOMB}.begin_chamber_front()
sleep_until(mutt_tomb_enter_chamber_trigger_objective.reached())
${VOICE}.reach(14)
mutt_tomb_enter_chamber_trigger_objective.finish()
mutt_tomb_find_button_objective.announce()
${TOMB}.begin_chamber()
sleep_until(${TOMB}.chamber_cleared() or mutt_tomb_find_button_monitor.test_any_inside())
mutt_tomb_find_button_objective.finish()`,
    },
    {
      name: "mission_mutt_tomb_boss_phase",
      region: "tomb",
      short: "the button, the axe, the Iron Lords",
      comment: `the boss. Three objectives in the order of their names (ours): mutt_tomb_press_button_objective (a Ghost scans the replicator, replicator_ghost_link), mutt_tomb_pick_up_axe_objective (the four axe artifact objects are created with it; done once somebody holds one, inferred from its name, or after 180 s, ours) and mutt_tomb_boss_generic_objective (done once the three Iron Lord squads and the three waves of adds, one wave after the other, each once the one before is dead, are dead; inferred from the names). The Iron Lords hang again first: a wipe takes what hung there.`,
      objectives: ["mutt_tomb_press_button_objective", "mutt_tomb_pick_up_axe_objective", "mutt_tomb_boss_generic_objective"],
      instances: [SCANNER("il_scan")],
      encs: [TOMB],
      handles: [VOICE],
      body: `${TOMB}.hang_lords()
mutt_tomb_press_button_objective.announce()
${SCAN("il_scan", "0xDE5CC722", "mission_mutt_tomb_boss_phase.replicator_ghost_link")}
${VOICE}.reach(15)
mutt_tomb_press_button_objective.finish()
mutt_tomb_pick_up_axe_objective.announce()
${TOMB}.arm_axes()
sleep_until_timeout(${TOMB}.axe_taken(), 180)  # ours: read from the name; the limit is for a pickup the game does not report
mutt_tomb_pick_up_axe_objective.finish()
mutt_tomb_boss_generic_objective.announce()
${TOMB}.begin_boss()
${VOICE}.reach(16)
sleep_until(${TOMB}.boss_cleared())
${VOICE}.reach(17)
mutt_tomb_boss_generic_objective.finish()`,
    },
    {
      name: "mission_mutt_tomb_escape_phase",
      region: "tomb",
      short: "start the destruct, escape",
      comment: `the escape. Two objectives in the order of their names (ours): mutt_tomb_start_destruct_objective (done once a player has used its console, mutt_tomb_start_destruct_placement, or after 180 s, ours) and mutt_tomb_escape_objective, which shows a countdown of 60 s (footage of the original: 0:51 is left 9 s in, and the party wins by arriving, with enemies left). It is done once everybody stands in the phase's own tomb_escape_monitor, whose volume holds the waypoint tomb_escape_nav_point: only then do the doors shut, so nobody is ever behind them. When the time is up with somebody out, the mission goes on without the doors. With nobody out the screen goes white and the chamber kills who is still in it: if that is the whole party, its wipe starts this phase again at the console; if not, or if no wipe comes within 30 s, the mission goes on (ours: no row kills a party wherever it is, and nobody is ever held here).`,
      objectives: ["mutt_tomb_start_destruct_objective", "mutt_tomb_escape_objective"],
      decls: [["player_monitor", "tomb_escape_monitor"]],
      encs: [TOMB],
      handles: [VOICE],
      defs: `def everybody_out():
    return tomb_escape_monitor.test_any_inside() and tomb_escape_monitor.test_all_inside() and tomb_escape_monitor.everyone_standing()`,
      body: `mutt_tomb_start_destruct_objective.announce()
${consoleWait(TOMB)}
${VOICE}.reach(18)
mutt_tomb_start_destruct_objective.finish()
mutt_tomb_escape_objective.announce()
mutt_tomb_escape_objective._player_objective.timer_activate(60)  # footage of the original
mutt_tomb_escape_objective._player_objective.timer_start()
${TOMB}.begin_escape()
sleep_until(everybody_out() or mutt_tomb_escape_objective._player_objective.timer_is_complete())
${TOMB}.end_escape()
mutt_tomb_escape_objective._player_objective.timer_clear()
if everybody_out():
    ${TOMB}.seal()
    sleep(4)  # ours: the doors are seen to shut
else:
    if not tomb_escape_monitor.test_any_inside():
        ${TOMB}.run_out()
        sleep(5)  # ours
    if tomb_escape_monitor.standing_player(0) == "":
        sleep(30)  # the wipe has come by then and this phase has started again
${VOICE}.reach(19)
mutt_tomb_escape_objective.finish()`,
    },
    {
      name: "mission_mutt_tomb_end_phase",
      region: "tomb",
      short: "the end (inferred last)",
      outro: true,
      comment: `the end of the mission (inferred last: its name says end). The phase holds only a cinematic, black_screen_cinematic. The activity is completed as the phase starts and the cinematic then plays (the order the earlier outro phases use; ours), and the lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified). What the cinematic shows is not written.`,
      objectives: [],
      decls: [["cinematic", "black_screen_cinematic"]],
      body: `set_activity_complete()
black_screen_cinematic.start()
sleep_until(black_screen_cinematic.is_done())`,
    },
  ],
  encounters: [
    voice({
      bundle: VOICE,
      id: 0xebf366f3,
      title: "The Iron Tomb",
      quiet: true,
      note: "The bundle has a volume for many of its lines (cdm_mut_<number>_filter_volume), which nothing reports: they agree with the places of our steps.",
      left: "cdm_mut_040_016 and _040_019 (in neither transcript: other ways to say what _040_014 says, and a warning), _040_020 and _040_021 (no subtitle, in neither transcript), _070_020, _070_100, _070_110 and _070_120 (no speech in the content), _070_050 and _070_140 (no speech and no length)",
      trigs: ["cdm_mut_040_010_start_trigger:cdm_mut_040_010_start_volume"],
      moments: [
        [0, "the loading screen"],
        [1, "the party has landed"],
        [2, "at the ship (cdm_mut_040_010_start_trigger)"],
        [3, "in the engine room (engines_fallen_spawn_trigger)"],
        [4, "one cell is in"],
        [5, "both are"],
        [6, "off to the fortress"],
        [7, "the tower goes up (tower_explosion_fx_start_trigger)"],
        [8, "the pit"],
        [9, "the tomb's ducts"],
        [10, "they are clear"],
        [11, "a Ghost has scanned the monitor"],
        [12, "down the shaft"],
        [13, "the last hallway (seraph_giant_door2_trigger)"],
        [14, "the chamber"],
        [15, "a Ghost has scanned the replicator"],
        [16, "an axe is taken, the first Iron Lord comes"],
        [17, "the Iron Lords are dead"],
        [18, "the destruct is started"],
        [19, "out"],
      ],
      lines: [
        ["cdm_mut_010_010_sequence", 0, 0, "both transcripts have it on the loading screen"],
        ["cdm_mut_020_010_sequence", 1, 1],
        ["cdm_mut_030_010_sequence", 1, 1, "on the way to the ship"],
        ["cdm_mut_040_010_sequence", 2, 2],
        ["cdm_mut_040_014_sequence", 3, 3],
        ["cdm_mut_040_013_sequence", 4, 4],
        ["cdm_mut_040_030_sequence", 5, 6],
        ["cdm_mut_050_010_sequence", 6, 6],
        ["cdm_mut_050_020_sequence", 7, 7],
        ["cdm_mut_060_010_sequence", 8, 9],
        ["cdm_mut_060_025_sequence", 9, 9],
        ["cdm_mut_060_020_sequence", 10, 10],
        ["cdm_mut_060_030_sequence", 11, 11],
        ["cdm_mut_060_035_sequence", 12, 12],
        ["cdm_mut_060_037_sequence", 12, 12],
        ["cdm_mut_070_010_sequence", 13, 13],
        ["cdm_mut_070_040_sequence", 14, 14],
        ["cdm_mut_070_051_sequence", 15, 15],
        ["cdm_mut_070_070_sequence", 15, 15, "one of the dead is taken from the ceiling"],
        ["cdm_mut_070_090_sequence", 16, 16],
        ["cdm_mut_070_135_sequence", 17, 17],
        ["cdm_mut_070_150_sequence", 18, 18],
        ["cdm_mut_070_160_sequence", 19, 19],
      ],
    }),
    {
      bundle: COAST,
      id: 0x71eb65ee,
      header: `The coast: the bundle 0x71eb65ee (slice set 40; no name found for it). Written: its two squads (a front and a back infantry squad). Not written: the coast objective.`,
      body(e) {
        return sections(e, { coast: [{ p: ["coast_front_inf01_squad", "coast_back_inf01_squad"] }] });
      },
    },
    {
      bundle: SHIP,
      id: 0x5ea85051,
      extraDecls: ["interactable terminal1_use", "interactable terminal2_use"],
      header: `The ship: the bundle 0x5ea85051 (slice set 136; no name found for it). Written: its 16 squads (the exterior ground, sniper, ship infantry and anchor squads; the halls' two squads; the engines' front, mid, anchor, shank, crawler and swinger squads), in three steps by the names, the next one when the last is dead or a player is in its volume (halls_fallen_spawn_trigger, engines_fallen_spawn_trigger); its two tanker objects; and the two cells of the reactor. A cell (carryN_object) stands in its holder (terminalN_holder_object); whoever carries it can put it into its receptacle (terminalN_receptacle_object, used through terminalN_interact_object, open to its bearer alone by carryN_holder_filter), and one that is dropped or lost is back in its holder. The two change places: each receptacle is at the other's holder (seen in the game: Pull Core, Place Core, "Cores reversed 1 of 2"). A player's recording of the original has the objective done with the second. Not written: the ship doors, the cable object, the anchor's trigger and the three objectives.`,
      body(e) {
        e.bools.push("ship_done = false", "cell1_in = false", "cell2_in = false");
        e.obj("mutt_tanker_destroy_object");
        for (const n of [1, 2]) {
          e.obj(`terminal${n}_holder_object`, `carry${n}_object`, `terminal${n}_receptacle_object`, `terminal${n}_interact_object`);
          e.decl("object_filter", `carry${n}_holder_filter`);
        }
        e.trig("halls_fallen_spawn_trigger:halls_fallen_spawn_volume", "engines_fallen_spawn_trigger:engines_fallen_spawn_volume");
        const [exterior, halls, engines] = [[/^exterior_/], [/^halls_/], [/^engines_/]];
        const cell = (n) => `script sc_cell${n}():
    terminal${n}_holder_object.create()
    terminal${n}_receptacle_object.create()
    while not cell${n}_in:
        lay(carry${n}_object, terminal${n}_interact_object, terminal${n}_use, carry${n}_holder_filter)
        cell${n}_in = brought(carry${n}_object, terminal${n}_interact_object, carry${n}_holder_filter)
        carry${n}_object.delete_object()
        sleep(0.5)
    terminal${n}_interact_object.delete_object()
    terminal${n}_receptacle_object.set_device_position(1)`;
        return `def user_import():
    terminal1_use.import_only_bind(terminal1_interact_object)
    terminal2_use.import_only_bind(terminal2_interact_object)

def begin_ship():
    sc_cell1.wake()
    sc_cell2.wake()
    sc_ship.wake()

script sc_ship():
    for o in mutt_tanker_destroy_object:
        o.create()
    ${e.P(...exterior)}
    sleep_until(${e.D(...exterior)} or halls_fallen_spawn_trigger.is_triggered())
    ${e.P(...halls)}
    sleep_until(${e.D(...halls)} or engines_fallen_spawn_trigger.is_triggered())
    ${e.P(...engines)}
    sleep_until(${e.D(...engines)})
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

${cell(1)}

${cell(2)}

def cells_in():
    if cell1_in and cell2_in:
        return 2
    if cell1_in or cell2_in:
        return 1
    return 0

def ship_cleared():
    return ship_done or cells_in() == 2`;
      },
    },
    {
      bundle: FORTRESS,
      id: 0x87934d52,
      header: `The fortress: the bundle 0x87934d52 (slice set 48; no name found for it). Written: its 12 squads (the outside infantry and pike squads, the thunderdome entrance squads, the three fleeing and the waiting dropship squads and the entrance sniper), in the order of the names, one after the other, not waited on. The fleeing ships leave, the waiting one comes, waits and leaves (ships.mjs). The tower goes up as the party comes near (ours: the four explosions and their trigger are paired by their names). Not written: the cable object, the two objectives and the door explosion and music triggers: nothing says what places them.`,
      after: `# the tower's explosions (ours: paired with their trigger by the names)
def blow_tower():
${[1, 2, 3, 4].map((n) => `    tower_explosion${n}_fx_sequence.cue_start()`).join("\n")}`,
      body(e) {
        e.trig("tower_explosion_fx_start_trigger:tower_explosion_fx_start_volume");
        for (const n of [1, 2, 3, 4]) e.decl("sequence", `tower_explosion${n}_fx_sequence`);
        return sections(e, { fortress: [{ p: [/^outside_/] }, { p: [/^thunderdome_entrance_/] }, { p: [/^fleeing_dropship/, "waiting_dropship01_squad"] }, { p: ["entrance_sniper01_squad"] }] });
      },
    },
    {
      bundle: PIT,
      id: 0xe1dfab35,
      header: `The pit: the bundle 0xe1dfab35 (slice set 64; no name found for it). Written: its four squads (the pit captain, infantry and two Vandal drop squads) and its alert trigger is not written (its volume carries another name). Not written: the grotto objective.`,
      body(e) {
        return sections(e, { pit: [{ p: ["pit_inf01_squad", "pit_captain01_squad"] }, { p: ["pit_vandal_drop01_squad", "pit_vandal_drop02_squad"] }] });
      },
    },
    {
      bundle: DOME,
      id: 0xd13d9c8f,
      header: `The thunderdome: the bundle 0xd13d9c8f (slice set 144; no name found for it). Written: its four squads (the top infantry squad, the two bowl infantry squads and the bowl anchor). Not written: the two spawn triggers and the interior objective.`,
      body(e) {
        return sections(e, { dome: [{ p: ["thunderdome_int_top_inf01_squad"] }, { p: ["thunderdome_int_bowl_inf01_squad", "thunderdome_int_bowl_inf02_squad", "thunderdome_int_bowl_anchor01_squad"] }] });
      },
    },
    {
      bundle: TOMB,
      id: 0xeff29b22,
      extraDecls: [`${W}_interact mutt_tomb_start_destruct_placement`, "trigger_volume replicator_explosion_killvolume", "trigger_group replicator_explosion_killvolume_toggle bind(replicator_explosion_killvolume)"],
      header: `The tomb: the bundle 0xeff29b22 (slice set 152; no name found for it). Written: its 46 squads, in the groups the phases place (the duct squads, the elevator squads, the chamber squads, the three Iron Lord squads, the three waves of adds and the escape squads, among them the array of five escape infantry squads), in the order of the names; the four axe artifact objects and the urns; the three sacks the Iron Lords hang in; and the escape: its audio, camera shakes, explosions, debris and doors, and the white fade. Which phase each group belongs to and that the groups are waited on are ours. Not written: the signal flare, siva_angry_object, the lights, the console screen, nutblocker_arena_object (it would shut the arena), the doors' own monitor and trigger, where the escape squads stop, and the six objectives: nothing says what sets them.`,
      body(e) {
        for (const o of ["axe_artifact_object", "axe_artifact2_object", "axe_artifact3_object", "axe_artifact4_object"]) e.obj(o);
        e.obj("urn_object");
        e.trig("seraph_giant_door2_trigger:seraph_giant_door2_volume");
        e.bools.push("hvac_done = false", "chamber_done = false", "boss_done = false", "lords_hang = false", "escape_over = false");
        e.obj("siva_iron_lord_sack_object", "mutt_escape_audio_object", "escape_siva_debris_object", ...DOORS);
        for (const n of SETS.keys()) e.mon(`explosion_set${n + 1}_monitor`);
        e.mon("escape_squads_spawn_monitor");
        for (const h of ["camera_shake_hop_on", "final_camera_shake_hop_on", "white_fade_hop_on"]) e.decl("hop_on", h);
        const lords = [1, 2, 3].map((n) => `iron_lord${n}_intro_aoe_sequence`);
        // combat_rifle_any_ultra_iron_lord_intro, the one entrance in the list the three share (table 0x817A8F9C); "complete" lets go of him after it
        const intro = (n) => `iron_lord${n}_performance.start_performance("0xDB0E83D8", "complete")  # his entrance, the content's own`;
        for (const n of [1, 2, 3]) e.decl("performance", `iron_lord${n}_performance`);
        const waves = [1, 2, 3].map((n) => `fallen_wave${n}_spawn_sequence`);
        for (const s of [...lords, ...waves, "siva_chamber_explode_windup_sequence", "siva_chamber_explode_sequence", ...SETS.flat(), ...AMBIENT]) e.decl("sequence", s);
        const st = (list, scenes = []) => list.map((s, i) => `${(scenes[i] ?? []).map((q) => `    ${q}.cue_start()\n`).join("")}    ${e.P(...s)}\n    sleep_until(${e.D(...s)})`).join("\n");
        return `${consoleDefs("mutt_tomb_start_destruct_placement")}

# The client says who holds an axe only when it is made as one that can be carried. The six urns light a burnt-out axe again: without
# them the Iron Lords cannot be hurt once every axe is used.
def arm_axes():
    for axe in [axe_artifact_object, axe_artifact2_object, axe_artifact3_object, axe_artifact4_object]:
        axe.make_carryable()
        axe.create()
    for urn in urn_object:
        urn.create()

def axe_taken():
    for axe in [axe_artifact_object, axe_artifact2_object, axe_artifact3_object, axe_artifact4_object]:
        if axe.is_held():
            return true
    return false

# The three Iron Lords hang from the chamber's ceiling in their sacks (the sack of a number is the Lord's of that number: ours).
def hang_lords():
    if not lords_hang:
        lords_hang = true
        for sack in siva_iron_lord_sack_object:
            sack.create()

def begin_hvac():
    sc_hvac.wake()

script sc_hvac():
${st([[/^hvac_/]])}
    hvac_done = true

def hvac_cleared():
    return hvac_done

def begin_elevator():
    sc_elevator.wake()

script sc_elevator():
    ${e.P(/^elevator_/)}

def begin_chamber_front():
    sc_chamber_front.wake()

script sc_chamber_front():
    ${e.P(/^chamber_front_/)}

def begin_chamber():
    sc_chamber.wake()

script sc_chamber():
${st([[/^chamber_interior_/, /^chamber_bridge_/, /^chamber_door_/]])}
    chamber_done = true

def chamber_cleared():
    return chamber_done

def begin_boss():
    sc_boss.wake()

# As in footage of the original (one run, two players): the first Iron Lord alone; 20 s after it falls the second, with the first Splicers in
# between; the third 34 s later whether the second stands or not; more Splicers 50 s after that. The last wave's moment is ours.
script sc_boss():
    sc_axes.wake()
    siva_iron_lord_sack_object[0].delete_object()
    ${lords[0]}.cue_start()
    ${e.P("tomb_iron_lord1_squad")}
    ${intro(1)}
    sleep_until(${e.D("tomb_iron_lord1_squad")})
    sleep(8)
    ${waves[0]}.cue_start()
    ${e.P(/^tomb_wave1_/)}
    sleep(12)
    siva_iron_lord_sack_object[1].delete_object()
    ${lords[1]}.cue_start()
    ${e.P("tomb_iron_lord2_squad")}
    ${intro(2)}
    sleep(34)
    siva_iron_lord_sack_object[2].delete_object()
    ${lords[2]}.cue_start()
    ${e.P("tomb_iron_lord3_squad")}
    ${intro(3)}
    sleep(50)
    ${waves[1]}.cue_start()
    ${e.P(/^tomb_wave2_/)}
    sleep_until(${e.D(/^tomb_wave1_/, /^tomb_wave2_/)})
    ${waves[2]}.cue_start()
    ${e.P(/^tomb_wave3_/)}
    sleep_until(${e.D("tomb_iron_lord2_squad", "tomb_iron_lord3_squad", /^tomb_wave3_/)})
    boss_done = true

def axe_gone(axe):
    return not (axe.is_alive() or axe.is_held())

# An axe that is used up comes back at its place. The 20 s are ours.
script sc_axes():
    while not boss_done:
        sleep(20)
        for axe in [axe_artifact_object, axe_artifact2_object, axe_artifact3_object, axe_artifact4_object]:
            if axe_gone(axe):
                axe.create()

def boss_cleared():
    return boss_done

def begin_escape():
    sc_escape.wake()

script sc_escape():
    mutt_escape_audio_object.create()
    siva_chamber_explode_windup_sequence.cue_start()
    sc_explode.wake()
${SETS.map((_, i) => `    sc_set${i + 1}.wake()`).join("\n")}
    ${e.P("escape_initial01_squad", "escape_initial02_squad")}
    sleep_until_timeout(escape_squads_spawn_monitor.test_any_inside() or escape_over, 15)  # ours: the second group comes by then at the latest
    if not escape_over:
        ${e.P("escape_inf_squad")}

# the chamber goes up behind the party, then the tomb all around it until the escape is over (ours: the wind-up first, by the names; the seconds)
script sc_explode():
    sleep_until_timeout(siva_chamber_explode_windup_sequence.is_done(), 15)  # stand-in, ours
    camera_shake_hop_on.set_all_players()
    siva_chamber_explode_sequence.cue_start()
    sleep(4)
    camera_shake_hop_on.clear_filter()
    while not escape_over:
        for blast in [${AMBIENT.join(", ")}]:
            if not escape_over:
                blast.cue_start()
                sleep(4)

# The staged explosions, each set once as somebody reaches its place and none waiting for another. Which belongs to which set is ours.
${SETS.map((set, i) => `script sc_set${i + 1}():
    sleep_until(explosion_set${i + 1}_monitor.test_any_inside() or escape_over, 0.1)  # a runner is through in less than a second
    if not escape_over:
${set.map((q) => `        ${q}.cue_start()`).join("\n")}`).join("\n\n")}

def end_escape():
    escape_over = true

def seal():
    sc_seal.wake()

# Everybody is out: the doors slam shut. They are made only now, already open (1, as the doors of other worlds; snapped,
# as a created object stands at 0 and would be seen to open first), so they never stand in the way
# before; and so is the debris, as whether it shuts a way is not known.
script sc_seal():
    for door in [${DOORS.join(", ")}]:
        door.snap_device_position(1)
        door.create()
    escape_siva_debris_object.create()
    sleep(1)
    for door in [${DOORS.join(", ")}]:
        door.set_device_position(0)
    final_camera_shake_hop_on.set_all_players()
    sleep(4)
    final_camera_shake_hop_on.clear_filter()

def run_out():
    sc_run_out.wake()

# The time is up and nobody is out: a white screen, and the chamber's blast kills who is still in it.
script sc_run_out():
    white_fade_hop_on.set_all_players()
    final_camera_shake_hop_on.set_all_players()
    replicator_explosion_killvolume_toggle.activate()
    sleep(3)
    replicator_explosion_killvolume_toggle.deactivate()
    white_fade_hop_on.clear_filter()
    final_camera_shake_hop_on.clear_filter()`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("mutt.mjs")) console.log(JSON.stringify(buildBatch10(spec)));
