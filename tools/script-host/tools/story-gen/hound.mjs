// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { SCANNER } from "./common.mjs";
import { READY } from "../strike-gen/build.mjs";
import { NO_CAPTURE, buildBatch10, sections } from "./batch10_common.mjs";
import { voice } from "./voice.mjs";

export const W = "mission_hound";
// The mission's own bundles (each served in one slice set; the other slice bundles are shared with the other Plaguelands worlds or public
// and are not written). None has a name found: each is a file named for its group id (ours).
const ROCKETYARD = "bundle_79d0106b"; // slice 112 (rocketyard)
const FOUNDRY = "bundle_9d3694b6"; // slice 168
const BLUFF = "bundle_d8f569fa"; // slice 8
const BUNKER = "bundle_7aae6008"; // slice 32
const TRENCHES = "bundle_56182075"; // slice 160
const VOICE = "bundle_ed59edab"; // every slice set: the voice lines and the music
// The slice sets of the foundry, the bluff and the bunker have no region name found: a phase there is in the region's hash.
const FOUNDRY_REGION = "0x4eeec4db"; // 1324270811
const BLUFF_REGION = "0xd14405b8"; // 3510896056
const BUNKER_REGION = "0x9dc7da06"; // 2647120390

const TANK = /^hound_trenches_(siva_tank|sivatank_skiff|skiff_|reinforce_|melee_)/;

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["rocketyard", "phase_rocketyard_intro"],
  binds: { 0: [["hound_10_30_dialogue_player_trigger", "hound_10_30_dialogue_trigger_volume"]], 3: [["bunker_dialogue_50_10_player_trigger", "bunker_dialogue_50_10_trigger_volume"]] },
  pad: 26,
  encountersComment: `The encounters are the mission's own bundles (each served in one slice set only); none has a name found, so each is a file named for its group id. Which phase and objective a squad belongs to is ours (inferred from the row names and the slice sets the bundles are served in; see the README). The other slice bundles are shared with the other Plaguelands worlds or public and are not written.`,
  rootComment: `The Plaguelands (world ${W}; activities 391 and 392 and the activities that name the same world). The root starts nothing of its own: it declares the six phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export. ${NO_CAPTURE("each phase's name, and its objectives' names and squads' names, say where it is: the rocketyard, the foundry, the bluff, the bunker and the trenches, and the mission's own bundles are served in one slice set each")}. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's music, its cinematics and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the names equals the region hashes: rocketyard is slice set 112 and turret 160; the names of slice sets 168, 8 and 32 were not found, so a phase there is in the region's hash: 0x4eeec4db, 0xd14405b8 and 0x9dc7da06). A phase's region is the slice set the bundle of its objectives is served in (inferred). The world's table has other slice sets whose bundles are shared with other worlds; they are not part of the script.`,
  sliceNote: "# slices: inferred from the row names (no capture); test targets, not constants",
  phases: [
    {
      name: "phase_rocketyard_intro",
      region: "rocketyard",
      short: "go to the foundry (the start)",
      comment: `the start (inferred from its name), so once the party is ready the activity goes live here. One objective, rocketyard_goto_foundry_obj (a volume with its own trigger): done when its trigger has fired (inferred from the row names; trigger firing is never on the wire, so in game this wait would stall if the trigger never fires). The rocketyard bundle (${ROCKETYARD}, slice 112) places its three squads as it starts (ours). The phase's dialogue trigger (hound_10_30_dialogue_player_trigger) is a moment of the voice lines (${VOICE}): there Shiro asks for a scan of a dead Vandal, and from then on a Ghost can scan it (hound_rocketyard_splicer_ghost_link). It is no objective and nothing waits on it.`,
      objectives: ["rocketyard_goto_foundry_obj"],
      decls: [["trigger_volume", "hound_10_30_dialogue_trigger_volume"], ["player_trigger", "hound_10_30_dialogue_player_trigger"]],
      instances: [SCANNER("il_scan")],
      encs: [ROCKETYARD],
      handles: [VOICE],
      defs: `script sc_moments():
    hound_10_30_dialogue_player_trigger.reset()
    sleep_until(hound_10_30_dialogue_player_trigger.is_triggered())
    ${VOICE}.reach(2)
    il_scan.bind_scan("0xCB140FAE", "phase_rocketyard_intro.hound_rocketyard_splicer_ghost_link")
    il_scan.start_scan()
    sleep_until(il_scan.is_scanned())
    il_scan.stop_scan()
    ${VOICE}.reach(3)

script sc_way_in():
    ${VOICE}.dialogue_hound_030_010_player_trigger.reset()
    sleep_until(${VOICE}.dialogue_hound_030_010_player_trigger.is_triggered())
    ${VOICE}.reach(4)`,
      body: `${READY}
${VOICE}.reach(1)
sc_moments.wake()
sc_way_in.wake()
rocketyard_goto_foundry_obj.announce()
${ROCKETYARD}.begin_rocketyard()
sleep_until(rocketyard_goto_foundry_obj.reached())
rocketyard_goto_foundry_obj.finish()`,
    },
    {
      name: "phase_foundry_arrival",
      region: FOUNDRY_REGION,
      short: "enter the foundry, kill, go to the bluff",
      comment: `the foundry. Three objectives in the order of their names (ours): foundry_interior_enter_plaguelands_generic_objective (no trigger of its own; an open value of ours completes it), foundry_interior_kill_ai_generic_objective (done once the foundry's interior squads are dead; inferred from the names) and foundry_goto_bluff_obj (a volume with its own trigger; done when it has fired, inferred; in game this wait would stall if the trigger never fires). The foundry bundle (${FOUNDRY}, slice 168) places the skiff squad with the first objective and the 14 interior squads with the second (ours).`,
      objectives: ["foundry_interior_enter_plaguelands_generic_objective", "foundry_interior_kill_ai_generic_objective", "foundry_goto_bluff_obj"],
      encs: [FOUNDRY],
      handles: [VOICE],
      defs: `script sc_moments():
    ${FOUNDRY}.hound_foundry_start_encounter_player_trigger.reset()
    # the first is armed in the phase before, which may end short of it
    sleep_until_timeout(${VOICE}.dialogue_hound_030_010_player_trigger.is_triggered() or ${FOUNDRY}.hound_foundry_start_encounter_player_trigger.is_triggered(), 30)
    ${VOICE}.reach(4)
    sleep_until_timeout(${FOUNDRY}.hound_foundry_start_encounter_player_trigger.is_triggered(), 30)
    ${VOICE}.reach(5)`,
      body: `sc_moments.wake()
foundry_interior_enter_plaguelands_generic_objective.announce()
${FOUNDRY}.begin_outside()
sleep(10)  # open value: ours, nothing observed says what completes the entry
foundry_interior_enter_plaguelands_generic_objective.finish()
foundry_interior_kill_ai_generic_objective.announce()
${FOUNDRY}.begin_interior()
sleep_until(${FOUNDRY}.interior_cleared())
foundry_interior_kill_ai_generic_objective.finish()
${VOICE}.reach(6)
foundry_goto_bluff_obj.announce()
sleep_until(foundry_goto_bluff_obj.reached())
foundry_goto_bluff_obj.finish()`,
    },
    {
      name: "phase_bluff_plaguelands",
      region: BLUFF_REGION,
      short: "wait for the guns, go to the bunker",
      comment: `the bluff. Two objectives in the order of their names (ours): bluff_wait_until_guns_generic_objective (no trigger of its own; done once the bluff's five squads are dead, inferred) and bluff_goto_bunker_objective (a volume with its own trigger; done when it has fired, inferred; in game this wait would stall if the trigger never fires). The bluff bundle (${BLUFF}, slice 8) places its squads as the first objective starts (ours).`,
      objectives: ["bluff_wait_until_guns_generic_objective", "bluff_goto_bunker_objective"],
      encs: [BLUFF],
      handles: [VOICE],
      defs: `script sc_moments():
    ${VOICE}.dialogue_hound_bluff_ext_player_trigger.reset()
    sleep_until(${VOICE}.dialogue_hound_bluff_ext_player_trigger.is_triggered())
    ${VOICE}.reach(7)
    ${VOICE}.dialogue_hound_bluff_030_25_player_trigger.reset()
    sleep_until(${VOICE}.dialogue_hound_bluff_030_25_player_trigger.is_triggered())
    ${VOICE}.reach(8)`,
      body: `sc_moments.wake()
bluff_wait_until_guns_generic_objective.announce()
${BLUFF}.begin_bluff()
sleep_until(${BLUFF}.bluff_cleared())
bluff_wait_until_guns_generic_objective.finish()
bluff_goto_bunker_objective.announce()
sleep_until(bluff_goto_bunker_objective.reached())
bluff_goto_bunker_objective.finish()`,
    },
    {
      name: "phase_bunker_takedown",
      region: BUNKER_REGION,
      short: "the bunker",
      comment: `the bunker. Four objectives in the order of their names (ours): bunker_go_to_gun_obj (a volume with its own trigger), bunker_goto_shield_obj and bunker_destroy_generators_generic_obj (no trigger of their own) and bunker_go_to_trenches_obj (a volume with its own trigger). The two goto objectives are done when their triggers have fired (inferred; in game these waits would stall if the triggers never fire). The bunker bundle (${BUNKER}, slice 32) places its exterior squads as the first objective starts, its interior squads with the second (done once they are dead or 15 s later: footage of the original shows the generators' objective come in the middle of the fight), the top squads and the second interior squad with the third (done once both generators are shot; with the top squads dead it waits 120 s more at most, ours). The phase's dialogue trigger at the shield (bunker_dialogue_50_10_player_trigger) and each generator are moments of the voice lines (${VOICE}). Its other two (30_20 and 040_035) are not used: both transcripts of the original have the lines of these numbers elsewhere.`,
      objectives: ["bunker_go_to_gun_obj", "bunker_goto_shield_obj", "bunker_destroy_generators_generic_obj", "bunker_go_to_trenches_obj"],
      decls: [["trigger_volume", "bunker_dialogue_50_10_trigger_volume"], ["player_trigger", "bunker_dialogue_50_10_player_trigger"], ["nav_point", "hound_bunker_generator_1_nav_point"], ["nav_point", "hound_bunker_generator_2_nav_point"]],
      encs: [BUNKER],
      handles: [VOICE],
      defs: `script sc_moments():
    bunker_dialogue_50_10_player_trigger.reset()
    sleep_until(bunker_dialogue_50_10_player_trigger.is_triggered())
    ${VOICE}.reach(9)

script sc_generators():
    bunker_destroy_generators_generic_obj._player_objective.progress_activate(0, 2)
    bunker_destroy_generators_generic_obj._player_objective.nav_point_activate(hound_bunker_generator_1_nav_point)
    sleep_until(not ${BUNKER}.bunker_int_destruct_1.o_siva_tendril_cloud.is_alive() or not ${BUNKER}.bunker_int_destruct_2.o_siva_tendril_cloud.is_alive())
    bunker_destroy_generators_generic_obj._player_objective.progress_update(1)
    if not ${BUNKER}.bunker_int_destruct_1.o_siva_tendril_cloud.is_alive():
        bunker_destroy_generators_generic_obj._player_objective.nav_point_activate(hound_bunker_generator_2_nav_point)
    ${VOICE}.reach(10)
    sleep_until(${BUNKER}.targets_gone_4())
    bunker_destroy_generators_generic_obj._player_objective.progress_update(2)
    ${VOICE}.reach(11)`,
      body: `sc_moments.wake()
bunker_go_to_gun_obj.announce()
${BUNKER}.begin_exterior()
sleep_until(bunker_go_to_gun_obj.reached())
bunker_go_to_gun_obj.finish()
bunker_goto_shield_obj.announce()
${BUNKER}.begin_interior()
sleep_until_timeout(${BUNKER}.interior_cleared(), 15)  # read from footage of the original, one observation: the generators come while the fight goes on
bunker_goto_shield_obj.finish()
bunker_destroy_generators_generic_obj.announce()
${BUNKER}.begin_top()
sc_generators.wake()
sleep_until(${BUNKER}.top_cleared())
sleep_until_timeout(${BUNKER}.targets_gone_4() or ${TRENCHES}.passed(), 120)  # the shield stands until both are shot; the limit is ours
bunker_destroy_generators_generic_obj._player_objective.nav_point_clear()
bunker_destroy_generators_generic_obj.finish()
bunker_go_to_trenches_obj.announce()
sleep_until(bunker_go_to_trenches_obj.reached())
bunker_go_to_trenches_obj.finish()`,
    },
    {
      name: "phase_trenches_infiltrate",
      region: "turret",
      short: "the trenches' exterior, the AA guns",
      comment: `the trenches. Two objectives in the order of their names (ours): trenches_go_to_exterior_obj (a volume with its own trigger; done when it has fired, inferred; in game this wait would stall if the trigger never fires) and trenches_destroy_aaguns_generic_obj (no trigger of its own; done once the three guns are shot, as footage of the original shows; with the trench squads dead it waits 120 s more at most, ours). The trenches bundle (${TRENCHES}, slice 160) places its trench squads (the dreg, captain, Vandal and Servitor squads) as the second objective starts, one group after the other (ours); its tank, skiff, reinforcement and melee squads are placed by the next phase. Each gun is a moment of the voice lines (${VOICE}).`,
      objectives: ["trenches_go_to_exterior_obj", "trenches_destroy_aaguns_generic_obj"],
      decls: [["nav_point", "turret_aagun_polip_1_nav_point"], ["nav_point", "turret_aagun_polip_2_nav_point"], ["nav_point", "turret_aagun_polip_3_nav_point"]],
      encs: [TRENCHES],
      handles: [VOICE],
      defs: `def guns_down():
    n = 0
    if not ${TRENCHES}.turret_aagun_destruct_1.o_siva_tendril_cloud.is_alive():
        n = n + 1
    if not ${TRENCHES}.turret_aagun_destruct_2.o_siva_tendril_cloud.is_alive():
        n = n + 1
    if not ${TRENCHES}.turret_aagun_destruct_3.o_siva_tendril_cloud.is_alive():
        n = n + 1
    return n

def mark_gun():  # the next one that stands (the order of their names, ours)
    if ${TRENCHES}.turret_aagun_destruct_1.o_siva_tendril_cloud.is_alive():
        trenches_destroy_aaguns_generic_obj._player_objective.nav_point_activate(turret_aagun_polip_1_nav_point)
    elif ${TRENCHES}.turret_aagun_destruct_2.o_siva_tendril_cloud.is_alive():
        trenches_destroy_aaguns_generic_obj._player_objective.nav_point_activate(turret_aagun_polip_2_nav_point)
    elif ${TRENCHES}.turret_aagun_destruct_3.o_siva_tendril_cloud.is_alive():
        trenches_destroy_aaguns_generic_obj._player_objective.nav_point_activate(turret_aagun_polip_3_nav_point)

script sc_moments():
    ${VOICE}.dialogue_hound_bunker_060_010_player_trigger.reset()
    sleep_until(${VOICE}.dialogue_hound_bunker_060_010_player_trigger.is_triggered())
    ${VOICE}.reach(12)

script sc_guns():
    trenches_destroy_aaguns_generic_obj._player_objective.progress_activate(0, 3)
    mark_gun()
    sleep_until(guns_down() >= 1)
    trenches_destroy_aaguns_generic_obj._player_objective.progress_update(1)
    mark_gun()
    ${VOICE}.reach(13)
    sleep_until(guns_down() >= 2)
    trenches_destroy_aaguns_generic_obj._player_objective.progress_update(2)
    mark_gun()
    ${VOICE}.reach(14)`,
      body: `sc_moments.wake()
trenches_go_to_exterior_obj.announce()
sleep_until(trenches_go_to_exterior_obj.reached())
trenches_go_to_exterior_obj.finish()
trenches_destroy_aaguns_generic_obj.announce()
${TRENCHES}.begin_trenches()
sc_guns.wake()
sleep_until(${TRENCHES}.trenches_cleared())
sleep_until_timeout(${TRENCHES}.targets_gone_5(), 120)  # the guns are what ends it (footage of the original); the limit is ours
${VOICE}.reach(15)
trenches_destroy_aaguns_generic_obj._player_objective.nav_point_clear()
trenches_destroy_aaguns_generic_obj.finish()`,
    },
    {
      name: "phase_trenches_destroy",
      region: "turret",
      short: "kill the tank (inferred last)",
      outro: true,
      comment: `the end of the mission (inferred last: nothing follows it by name). One objective, trenches_kill_tank_generic_obj (no trigger of its own), done once the Siva tank's squad is dead (inferred from the names). The trenches bundle places the tank and its skiff squads, the three skiffs, the four reinforcement squads, the two melee squads and the reinforcement captain as it starts, one group after the other, each once the one before is dead (ours). The activity is completed after it: the phase waits a short time and completes the activity, and the lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: ["trenches_kill_tank_generic_obj"],
      encs: [TRENCHES],
      handles: [VOICE],
      body: `trenches_kill_tank_generic_obj.announce()
${TRENCHES}.begin_tank()
${VOICE}.reach(16)
sleep_until(${TRENCHES}.tank_cleared())
${VOICE}.reach(17)
trenches_kill_tank_generic_obj.finish()
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    voice({
      bundle: VOICE,
      id: 0xed59edab,
      title: "The Plaguelands",
      note: "Where a trigger's number and both transcripts disagree (_030_020, _040_035) the transcripts are followed.",
      left: "cdm_hou_010_020, _040_010, _040_015, _040_020, _040_030 and _060_015 (no speech in the content), _070_020 and _070_030 (the tank wakes the guns again and that is stopped: our fight has no such step)",
      moments: [
        [0, "the loading screen"],
        [1, "the party has landed"],
        [2, "before the dead Vandal (hound_10_30_dialogue)"],
        [3, "a Ghost has scanned it"],
        [4, "the way into the foundry (dialogue_hound_030_010)"],
        [5, "in the foundry (hound_foundry_start_encounter)"],
        [6, "the foundry is clear"],
        [7, "out on the bluff (dialogue_hound_bluff_ext)"],
        [8, "farther along it (dialogue_hound_bluff_030_25)"],
        [9, "before the shield (bunker_dialogue_50_10)"],
        [10, "one generator is gone"],
        [11, "both are, the shield is open"],
        [12, "up at the guns (dialogue_hound_bunker_060_010)"],
        [13, "one gun is silent"],
        [14, "two are"],
        [15, "all three are"],
        [16, "the tank comes"],
        [17, "the tank is dead"],
      ],
      lines: [
        ["cdm_hou_010_010_loading_sequence", 0, 0, "by its name"],
        ["cdm_hou_020_010_boots_sequence", 1, 1],
        ["cdm_hou_010_030_goscan_sequence", 2, 2],
        ["cdm_hou_010_040_splicer_sequence", 3, 3],
        ["cdm_hou_030_010_welderspace_sequence", 4, 5],
        ["cdm_hou_030_030_sensorgrid_sequence", 5, 5],
        ["cdm_hou_030_020_transition_sequence", 6, 6],
        ["cdm_hou_040_040_greydown_sequence", 7, 8],
        ["cdm_hou_030_025_virus_sequence", 8, 8, "one of three remarks on SIVA", 9],
        ["cdm_hou_050_010_generators_sequence", 9, 9],
        ["cdm_hou_050_020_1gendown_sequence", 10, 10],
        ["cdm_hou_050_030_shielddown_sequence", 11, 11],
        ["cdm_hou_040_035_beachhead_sequence", 11, 11, "on the way up"],
        ["cdm_hou_060_010_killdregs_sequence", 12, 12],
        ["cdm_hou_060_020_1gundown_sequence", 13, 13],
        ["cdm_hou_060_030_2gunsdown_sequence", 14, 14],
        ["cdm_hou_060_040_3gunsdown_sequence", 15, 16],
        ["cdm_hou_070_010_tankintro_sequence", 16, 16],
        ["cdm_hou_070_040_tankdead_sequence", 17, 17],
      ],
      trigs: ["dialogue_hound_030_010_player_trigger:dialogue_hound_030_010_trigger_volume", "dialogue_hound_bluff_ext_player_trigger:dialogue_hound_bluff_ext_trigger_volume", "dialogue_hound_bluff_030_25_player_trigger:dialogue_hound_bluff_030_25_trigger_volume", "dialogue_hound_bunker_060_010_player_trigger:dialogue_hound_bunker_060_010_trigger_volume"],
    }),
    {
      bundle: ROCKETYARD,
      id: 0x79d0106b,
      header: `The rocketyard: the bundle 0x79d0106b (slice set 112; no name found for it). Written: its three squads (a dreg, a Vandal and an exterior squad). Not written: the rocketyard enemy objective.`,
      body(e) {
        return sections(e, { rocketyard: [{ p: ["hound_rocketyard_dreg_2_squad", "hound_rocketyard_vandal_1_squad", "hound_rocketyard_exterior_squad"] }] });
      },
    },
    {
      bundle: FOUNDRY,
      id: 0x9d3694b6,
      header: `The foundry: the bundle 0x9d3694b6 (slice set 168; no name found for it). Written: its 16 squads (a skiff squad, 14 interior squads and the explosive shank squad). The split into outside and interior is inferred from the names (ours). Its trigger hound_foundry_start_encounter_player_trigger is a moment of the voice lines. Not written: the other five progress, encounter and shank triggers, the interior enemy objective: nothing says what they place.`,
      body(e) {
        e.trig("hound_foundry_start_encounter_player_trigger:hound_foundry_start_encounter_trigger_volume");
        return sections(e, {
          outside: [{ p: ["hound_foundry_skiff_1_squad"] }],
          interior: [{ pw: [/^hound_foundry_int_/, "hound_foundry_int_expl_shank_3_squad"] }],
        });
      },
    },
    {
      bundle: BLUFF,
      id: 0xd8f569fa,
      header: `The bluff: the bundle 0xd8f569fa (slice set 8; no name found for it). Written: its five squads (two Vandal squads and three shank squads). Not written: the shield barrier, the enemy objective and the three triggers (their volumes carry other names).`,
      body(e) {
        return sections(e, { bluff: [{ pw: ["hound_bluff_ext_vandal_2_squad", "hound_bluff_ext_shank_1_squad", "hound_bluff_ext_shank_3_squad", "hound_bluff_ext_shank_3_squad_2", "hound_bluff_ext_vandal_3_squad"] }] });
      },
    },
    {
      bundle: BUNKER,
      id: 0x7aae6008,
      header: `The bunker: the bundle 0x7aae6008 (slice set 32; no name found for it). Written: its 27 squads, in three groups by the names (nine exterior squads, 13 interior squads, four top squads and the second interior's left-front squad). The groups are ours. Not written: the shield barriers, the four enemy objectives and the four triggers (their volumes carry other names).`,
      body(e) {
        return sections(e, {
          exterior: [{ p: [/^hound_bunker_ext_/] }],
          interior: [{ pw: [/^hound_bunker_int_/] }],
          // the second interior squad stands off the way up: a player can leave it behind (a hosted session, 22 December 2026)
          top: [{ p: ["hound_bunker_int2_leftfront_squad"] }, { pw: [/^hound_bunker_top_/] }],
        });
      },
    },
    {
      bundle: TRENCHES,
      id: 0x56182075,
      header: `The trenches: the bundle 0x56182075 (slice set 160; no name found for it). Written: its 30 squads, in two groups by the names: the trench squads (the three trench dreg squads, the captain, Vandal, Servitor and shank squads) and the tank squads (the Siva tank and its skiff squad, the three skiffs, the reinforcement squads, the melee squads and the reinforcement captain). The guards come in three groups, each bunker's captain when his bunker's trigger fires, and the reinforcements while the tank stands, by its health; the groups, the order and the health marks are ours. Not written: the scorch objects, the server light-up objects, and the two enemy objectives.`,
      body(e) {
        e.bools.push("trenches_done = false", "tank_done = false");
        const names = e.rows.rows.filter((r) => r.typeId === 1 && !r.name.includes(".")).map((r) => r.name);
        const tank = names.filter((n) => TANK.test(n));
        const trench = names.filter((n) => !TANK.test(n));
        const captains = [1, 2, 3].map((n) => `hound_trenches_capt_1_squad_${n}`);
        const guards = trench.filter((n) => !captains.includes(n));
        // in three groups (ours), so no more than a group and the captains stand at once
        const groups = [0, 1, 2].map((i) => guards.slice(Math.ceil(guards.length / 3) * i, Math.ceil(guards.length / 3) * (i + 1)));
        const first = ["hound_trenches_siva_tank_squad", "hound_trenches_sivatank_skiff_squad"];
        const of = (re) => tank.filter((n) => re.test(n));
        // open values: ours
        const reinforcements = [[0.8, of(/skiff_\d/)], [0.6, of(/reinforce_left/)], [0.4, of(/reinforce_right/)], [0.2, of(/melee|captain/)]];
        if (first.length + reinforcements.flatMap((r) => r[1]).length !== tank.length) throw new Error("mission_hound: a tank squad is in no group");
        e.member("hound_trenches_siva_tank_squad__tank");
        e.decl("objective", "hound_bunker_sivatank_enemy_obj");
        e.trig(...captains.map((_, i) => `hound_bunker0${i + 1}_captain_player_trigger:hound_bunker0${i + 1}_captain_trigger_volume`));
        return `def begin_trenches():
    sc_trenches.wake()

script sc_trenches():
${groups.map((g) => `    if not targets_gone_5():\n        ${e.P(...g)}\n        sleep_until(${e.D(...g)} or targets_gone_5())`).join("\n")}
    trenches_done = true
${captains.map((c, i) => `
# the captain of a gun's bunker comes as a player walks in there: the trigger of the same number lies at that gun
@startup()
script sc_captain_${i + 1}():
    sleep_until(hound_bunker0${i + 1}_captain_player_trigger.is_triggered())
    ${e.P(c)}`).join("\n")}

def trenches_cleared():
    return trenches_done

def begin_tank():
    sc_tank.wake()

script sc_tank():
    # by its name the tank would get the trenches' orders; outside its own area the game counts it as 0 (seen in the lab)
    for sq in [${tank.filter((n) => !/skiff/.test(n)).join(", ")}]:
        sq.set_objective(hound_bunker_sivatank_enemy_obj)
    ${e.P(...first)}
    sc_reinforcements.wake()
    sleep_until(${e.D("hound_trenches_siva_tank_squad")})
    tank_done = true

# the reinforcements come while the tank stands, as its health falls (the marks are ours)
script sc_reinforcements():
${reinforcements.map(([mark, list]) => `    sleep_until(tank_done or hound_trenches_siva_tank_squad__tank.get_health_fraction() <= ${mark})
    if not tank_done and hound_trenches_siva_tank_squad__tank.get_health_fraction() > 0:
        ${e.P(...list)}`).join("\n")}

def tank_cleared():
    return tank_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("hound.mjs")) console.log(JSON.stringify(buildBatch10(spec)));
