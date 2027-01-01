// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { NO_CAPTURE, buildBatch11, sections } from "./batch14_common.mjs";
import { voiceRoot } from "./voice.mjs";

export const W = "mission_memory";
// The mission's four encounter bundles, one per region (hangar: slice set 80, graveyard: 56, breach: 16, highway: 88); no other world serves
// any of them. No name was found for any: each is a file named for its group id (ours). The bundles the other slice sets serve (and the
// world's music bundle, 0xf0e87875) are not written.
const HANGAR = "bundle_82e0ce44";
const GRAVE = "bundle_dc87362c";
const BREACH = "bundle_d04b35d2";
const HWY = "bundle_3d46de1e";

const SQ = (...n) => n;
const LINES = [
  ["phase_hinthangar.s_boots_on_ground", 1, 1, "the first ship they took from here"],
  ["phase_hinthangar.s_pulse_hangar", 2, 2, "no pin here"],
  ["phase_hintgraveyard.s_long_time_looking", 3, 3, "their first day"],
  ["phase_hintgraveyard.s_pulse_graveyard", 4, 5, "a captain has it"],
  ["phase_hintgraveyard.s_boss_warning", 5, 5, "how strong he is"],
  ["phase_hintgraveyard.s_chase_complete", 6, 7, "he got away, his trail did not"],
  ["phase_hintbreach.s_cloud_prompt", 7, 7, "to the cloud"],
  ["phase_hintbreach.s_tracking_chatter", 8, 8, "it is his trail"],
  ["phase_hintbreach.s_breach_room", 9, 9, "this room again, and he is near"],
  ["phase_hintbreach.s_boss_found", 10, 10, "there he is, shielded"],
  ["phase_combatbreach.s_ambush_complete", 11, 12, "the pin fits; the Iron Temple hears of it"],
  ["phase_hinthighway.s_fragile_wall", 12, 12, "a lucky day"],
  ["phase_hinthighway.s_phase_complete", 13, 14, "a view, over there"],
  ["phase_hinthighway.s_rail_lean_start", 14, 14, "what a Ghost is born with"],
  ["phase_hinthighway.s_rail_lean_mid", 14, 14],
  ["phase_hinthighway.s_rail_lean_end", 14, 14],
  ["phase_hinthighway.s_thankyou", 14, 14, "in no transcript we read: by its first word"],
];
const VOICE = voiceRoot({
  title: "A Khvostov Rising",
  transcript: "destinypedia",
  moments: [
    [1, "the party is in the hangar"],
    [2, "the Ghost has scanned it"],
    [3, "in the graveyard"],
    [4, "the Ghost has scanned it"],
    [5, "the captain comes"],
    [6, "he is beaten there"],
    [7, "in the Breach"],
    [8, "the Ghost has scanned the cloud"],
    [9, "in the room farther on (pt_breach_room)"],
    [10, "at the bars (pt_breach_bosstrigger)"],
    [11, "the stash is reached"],
    [12, "out on the highway"],
    [13, "the Ketch is taken"],
    [14, "at its rail"],
  ],
  lines: LINES,
});
const says = (phase) => LINES.filter(([row]) => row.startsWith(`${phase}.`)).map(([row]) => ["sequence", row.slice(phase.length + 1)]);
// A prompt of the mission's own: offered until a player has used it. 180 s: ours, so that a use never reported does not end the mission there.
const use = (object, prompt) => `${object}.create()
${prompt}.enable_all_players()
sleep_until_timeout(${prompt}.is_active(), 180)
sleep(6)  # ours: the scan's length is not observed
${object}.set_device_position(1)`;

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["hangar", "phase_hinthangar"],
  pad: 24,
  ...VOICE,
  encountersComment: `The encounters are the mission's own bundles, one per region (the hangar's is served in slice set 80, the graveyard's in 56, the breach's in 16 and the highway's in 88; no other world serves any of them); no name was found for any, so each is a file named for its group id. Which phase and objective a squad belongs to is ours (inferred from the row names; see the README). The music bundle (0xf0e87875) and the bundles the world's other slice sets serve are not written.`,
  rootComment: `A Khvostov Rising (world ${W}; activity 458). The root starts nothing of its own: it declares the five phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export. ${NO_CAPTURE("the phase rows are hinthangar, hintgraveyard, hintbreach, combatbreach and hinthighway, the order is ours, read from the names and the mission's story order, and is not the export's row order (the export lists hintgraveyard, combatbreach, hinthangar, hinthighway, hintbreach), and the bundles of four regions (hangar, graveyard, breach and highway) are served in slice sets of those names")}. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. There is no end phase row: the last phase completes the activity. The mission's dialogue and music sequences and checkpoints are not written.`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the name equals the region hash: hangar is slice set 80, graveyard 56, breach 16 and highway 88). The world has 26 slice sets: the others are served by none of the phases and are not written. The first phase starts in hangar, the region of the first phase in the order we read from the names (inferred; not the export's row order); combatbreach is placed in breach (inferred: its rows are the breach's triggers, a volume named breach_treasure and a stash). The world table's start (slice set 0, a stand-in) is not changed here, see the README.`,
  sliceNote: "# slices: inferred from the row names (no capture); test targets, not constants",
  phases: [
    {
      name: "phase_hinthangar",
      region: "hangar",
      short: "the hangar (the start)",
      comment: `the start (inferred from the names and the mission's story order; not the export's row order), so once the party is ready the activity goes live here. One objective, pobj_hinthangar (an incoming and a completion line, no trigger of its own). The hangar bundle (${HANGAR}, slice set 80) places its five squads one after the other in the order of their names (the locker room, the overwatch, the computer room, the transition, the scan; ours), each once the one before is dead; when they are dead the phase's interactable is offered at its nav point, and once it is used (or after 180 s, ours) the Ghost's pulse and the light beacon are raised and the objective is done. The monitor is not written.`,
      objectives: ["pobj_hinthangar"],
      decls: [["object", "o_ghost_pulse"], ["object", "o_light_beacon"], ["object", "o_hangar_interactable"], ...says("phase_hinthangar")],
      instances: [["interactable", "_use_hangar"]],
      userImport: ["_use_hangar.import_only_bind(o_hangar_interactable)"],
      encs: [HANGAR],
      handles: [W],
      body: `${READY}
${W}.reach(1)
pobj_hinthangar.announce()
${HANGAR}.begin_hangar()
sleep_until(${HANGAR}.hangar_cleared())
${use("o_hangar_interactable", "_use_hangar")}
${W}.reach(2)
o_ghost_pulse.create()
o_light_beacon.create()
pobj_hinthangar.finish()`,
    },
    {
      name: "phase_hintgraveyard",
      region: "graveyard",
      short: "the graveyard, chase the captain",
      comment: `the graveyard (inferred from the names). Two objectives in the order of their names (ours: go to the graveyard, chase the captain), pobj_gotograveyard and pobj_chasecaptain (each an incoming and a completion line, no trigger of its own). The graveyard bundle (${GRAVE}, slice set 56) places the ruins (the spider tank's squad, the two tank ruins and the power boxes) with the first and the street (the garage, the roof, the rushers and the two truck squads) and then the captain with the second, each group after the one before is dead (ours); the phase's interactable is offered once the ruins are quiet and the Ghost's pulse follows its use (or 180 s, ours), the light beacon comes with the second. The escape timer is not written.`,
      objectives: ["pobj_gotograveyard", "pobj_chasecaptain"],
      decls: [["object", "o_ghost_pulse"], ["object", "o_light_beacon"], ["object", "o_graveyard_interactable"], ...says("phase_hintgraveyard")],
      instances: [["interactable", "_use_graveyard"]],
      userImport: ["_use_graveyard.import_only_bind(o_graveyard_interactable)"],
      encs: [GRAVE],
      handles: [W],
      defs: `script sc_moments():
    sleep_until(${GRAVE}.sq_spidertank_ruins.area_entered())
    ${W}.reach(3)`,
      body: `sc_moments.wake()
pobj_gotograveyard.announce()
${GRAVE}.begin_ruins()
sleep_until(${GRAVE}.ruins_cleared())
${use("o_graveyard_interactable", "_use_graveyard")}
${W}.reach(4)
o_ghost_pulse.create()
pobj_gotograveyard.finish()
pobj_chasecaptain.announce()
o_light_beacon.create()
${GRAVE}.begin_street()
sleep_until(${GRAVE}.street_cleared())
${GRAVE}.begin_boss()
${W}.reach(5)
sleep_until(${GRAVE}.boss_cleared())
${W}.reach(6)
pobj_chasecaptain.finish()`,
    },
    {
      name: "phase_hintbreach",
      region: "breach",
      short: "the breach, the fake boss",
      comment: `the breach (inferred from the names). Two objectives in the order of their names (ours: go to the breach, then hint the breach), pobj_goto_breach (done when the phase's trigger pt_breach_blood has fired, which lies at the Siva cloud by the way in, or pt_breach_room, if somebody ran past it; inferred; in game this wait would stall if neither trigger ever fires) and pobj_hintbreach (each an incoming and a completion line, no trigger of its own). The cloud comes first: the content's clouds are numbered along the captain's trail, 1 at the way in and the prompt, 9 to 11 around the room (pt_breach_room), 14 at the bars (pt_breach_bosstrigger), and a published transcript of the original (destinypedia) has the scan, the trail, the room and the captain in this order. The Siva scan object is raised with the second objective, which waits for the use of the Siva interactable (or 180 s, ours) and then places the breach bundle's fake boss and its servitors, who stand behind bars and are not waited on (${BREACH}, slice set 16; ours); it is done 6 s (ours) after pt_breach_bosstrigger has fired. The monitor is not written.`,
      objectives: ["pobj_goto_breach", "pobj_hintbreach"],
      decls: [["object", "o_siva_scan"], ["object", "o_siva_interactable"], ...says("phase_hintbreach")],
      instances: [["interactable", "_use_siva"]],
      userImport: ["_use_siva.import_only_bind(o_siva_interactable)"],
      trigs: ["pt_breach_room", "pt_breach_blood", "pt_breach_bosstrigger"],
      encs: [BREACH],
      handles: [W],
      defs: `script sc_moments():
    sleep_until(${BREACH}.sq_captain_boss_fake.area_entered())
    ${W}.reach(7)

script sc_room():
    pt_breach_room.reset()
    sleep_until(pt_breach_room.is_triggered())
    ${W}.reach(9)`,
      body: `sc_moments.wake()
pobj_goto_breach.announce()
pt_breach_room.reset()
sleep_until(pt_breach_blood.is_triggered() or pt_breach_room.is_triggered())
pobj_goto_breach.finish()
pobj_hintbreach.announce()
o_siva_scan.create()
${use("o_siva_interactable", "_use_siva")}
${W}.reach(8)
sc_room.wake()
${BREACH}.begin_fake()
sleep_until(pt_breach_bosstrigger.is_triggered())
${W}.reach(10)
sleep(6)  # ours: a look at the captain behind the bars
pobj_hintbreach.finish()`,
    },
    {
      name: "phase_combatbreach",
      region: "breach",
      short: "the ambush and the stash",
      comment: `the fight in the breach (inferred from its name, combat; placed in the breach region because its rows are the breach's). Two objectives in the order of their names (ours: the combat, then the stash), pobj_combatbreach and pobj_stashbreach (each an incoming and a completion line, no trigger of its own). The breach bundle (${BREACH}) places the ambush (snipers, fodder, bouncers, pipe squads and the dropships in waves, then the servitors and the captain), each wave once the one before is dead (ours); then the fallen stash is raised and the second objective is done when the phase's trigger pt_breach_treasure has fired (inferred; in game this wait would stall if the trigger never fires).`,
      objectives: ["pobj_combatbreach", "pobj_stashbreach"],
      decls: [["object", "o_fallen_stash"], ...says("phase_combatbreach")],
      trigs: ["pt_breach_treasure"],
      encs: [BREACH],
      handles: [W],
      body: `pobj_combatbreach.announce()
${BREACH}.begin_ambush()
sleep_until(${BREACH}.ambush_cleared())
pobj_combatbreach.finish()
pobj_stashbreach.announce()
o_fallen_stash.create()
sleep_until(pt_breach_treasure.is_triggered())
${W}.reach(11)
pobj_stashbreach.finish()`,
    },
    {
      name: "phase_hinthighway",
      region: "highway",
      short: "the highway, storm the ketch, the rail (inferred last)",
      outro: true,
      comment: `the highway and the end of the mission (inferred last: nothing follows it by name; the export has no end phase row). Two objectives, pobj_storm_ketch and then pobj_gotorail, in the export's order (each an incoming and a completion line, no trigger of its own); a published transcript of the original (destinypedia) ends the same way: the fight aboard the Ketch, then the view over the ruins from its bow, where nav_rail lies. The highway bundle (${HWY}, slice set 88) places the way to the ship in groups, each once the one before is dead (ours); then it waits for its pt_dropship and places the reinforcements, then for pt_gangplank and places the jumpers, the originals and the ketch's squads. Then the rail's lean prompt is offered, and the second objective is done once a player has used it or stands there (the phase's trigger pt_rail; inferred; in game this wait would stall if neither is ever reported). The activity is completed after it: the phase waits a short time and completes the activity (ours; no end phase row is in the export). The lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified). The monitor is not written.`,
      objectives: ["pobj_storm_ketch", "pobj_gotorail"],
      decls: [["object", "o_rail_lean_interactable"], ...says("phase_hinthighway")],
      instances: [["interactable", "_use_rail"]],
      userImport: ["_use_rail.import_only_bind(o_rail_lean_interactable)"],
      trigs: ["pt_rail"],
      encs: [HWY],
      handles: [W],
      defs: `script sc_moments():
    sleep_until(${HWY}.sq_snowpit.area_entered())
    ${W}.reach(12)`,
      body: `sc_moments.wake()
pobj_storm_ketch.announce()
${HWY}.begin_approach()
sleep_until(${HWY}.approach_cleared())
${HWY}.begin_reinforcements()
sleep_until(${HWY}.reinforcements_cleared())
${HWY}.begin_ketch()
sleep_until(${HWY}.ketch_cleared())
${W}.reach(13)
pobj_storm_ketch.finish()
pobj_gotorail.announce()
o_rail_lean_interactable.create()
_use_rail.enable_all_players()
sleep_until(_use_rail.is_active() or pt_rail.is_triggered())
${W}.reach(14)
o_rail_lean_interactable.set_device_position(1)
pobj_gotorail.finish()
sleep(10)  # ours: the last lines take about 33 s, and the game ends 30 s after this
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: HANGAR,
      id: 0x82e0ce44,
      header: `The hangar: the bundle 0x82e0ce44 (slice set 80; no name found for it). Written: the five squads (the locker room, the overwatch, the computer room, the transition and the scan), placed in the order of their names (ours). Not written: the main objective, the squad members, the firing areas and influencer sets: nothing says what places them.`,
      body(e) {
        return sections(e, {
          hangar: [
            { pw: SQ("sq_locker_room") }, { pw: SQ("sq_overwatch") }, { pw: SQ("sq_computer_room") }, { pw: SQ("sq_transition") }, { pw: SQ("sq_scan") },
          ],
        });
      },
    },
    {
      bundle: GRAVE,
      id: 0xdc87362c,
      header: `The graveyard: the bundle 0xdc87362c (slice set 56; no name found for it). Written: the ten squads, in three groups (the ruins: the spider tank's squad, the two tank ruins and the power boxes; the street: the garage, the roof, the rushers and the two truck squads; the captain), in the order of their names (ours). Not written: the two enemy objectives (chase and adds), the captain's boss actor, the escape timer, the firing areas and influencer sets: nothing says what places them.`,
      body(e) {
        return sections(e, {
          ruins: [{ pw: SQ("sq_spidertank_ruins", "sq_tank_ruins_1", "sq_tank_ruins_2", "sq_power_boxes") }],
          street: [{ pw: SQ("sq_garage", "sq_roof") }, { pw: SQ("sq_rushers", "sq_trucks", "sq_trucks_roof") }],
          boss: [{ pw: SQ("sq_captain_boss") }],
        });
      },
    },
    {
      bundle: BREACH,
      id: 0xd04b35d2,
      header: `The breach: the bundle 0xd04b35d2 (slice set 16; no name found for it). Written: the fake boss and the servitors, and the ambush in four waves (snipers and fodder; bouncers, pipe hoppers and the two dropships; more fodder, the pipe shanks and the two bombers; the catwalk and final servitors) and the captain: 25 squads. The groups and their order are ours (inferred from the names). Not written: the two test squads, the two trickle respawn squads, the highway barrier and the eleven Siva areas of denial (objects), the three enemy objectives (fake boss, ambush and boss ambush), the pilots' actor rows, the nanite swarm hop-on and its filter, the firing areas and influencer sets: nothing says what places them.`,
      body(e) {
        return sections(e, {
          // the captain and his Servitors stand behind bars there: nobody has to kill them, and they are gone when he comes out himself
          fake: [{ p: SQ("sq_captain_boss_fake", "sq_servitors") }],
          ambush: [
            { pw: SQ("sq_sniper_near1", "sq_sniper_near2", "sq_sniper_far1", "sq_sniper_far2", "sq_fodder_near1", "sq_fodder_near2", "sq_fodder_far1", "sq_fodder_far2") },
            { pw: SQ("sq_bouncer_near", "sq_bouncer_far", "sq_pipe_hoppers", "sq_dropship_near", "sq_dropship_far") },
            { pw: SQ("sq_fodder_near3", "sq_fodder_far3", "sq_fodder_far4", "sq_fodder_far5", "sq_pipe_shanks", "sq_dropship_bomber", "sq_dropship_bomber_reverse") },
            { pw: SQ("sq_servitor_catwalk", "sq_servitor_final") },
            { x: ["sq_captain_boss_fake.remove()", "sq_servitors.remove()"] },
            { pw: SQ("sq_captain_boss") },
          ],
        });
      },
    },
    {
      bundle: HWY,
      id: 0x3d46de1e,
      header: `The highway: the bundle 0x3d46de1e (slice set 88; no name found for it). Written: the 17 squads in three sections (the way to the rail, in five groups; the reinforcements and their dropship, on pt_dropship; the jumpers, the originals and the ketch's four squads, on pt_gangplank) and the two player triggers with their volumes (that each gates the squads of its section is inferred from the names). The order is ours. Not written: the two enemy objectives (main and highway), the ketch door device, the dropships' pilots and entry and exit points, the monitor pm_highway, the firing areas and influencer sets: nothing says what places them.`,
      body(e) {
        e.trig("pt_dropship", "pt_gangplank");
        return sections(e, {
          approach: [
            { pw: SQ("sq_snowpit", "sq_busstop") }, { pw: SQ("sq_wallcliff", "sq_carchannel") }, { pw: SQ("sq_cliffrock", "sq_ramp") },
            { pw: SQ("sq_pedestal", "sq_pedestaldropship") }, { pw: SQ("sq_lake") },
          ],
          reinforcements: [{ g: "pt_dropship" }, { pw: SQ("sq_reinforcementsdropship", "sq_reinforcements") }],
          ketch: [
            { g: "pt_gangplank" }, { pw: SQ("sq_gangplank_jumpers", "sq_the_originals") },
            { pw: SQ("sq_ketch_sniper", "sq_ketch_gang", "sq_ketch_cargo_snipers", "sq_ketch_melee") },
          ],
        });
      },
    },
  ],
};

if (process.argv[1]?.endsWith("memory.mjs")) console.log(JSON.stringify(buildBatch11(spec)));
