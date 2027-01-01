// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { SCAN, SCANNER } from "./common.mjs";
import { READY } from "../strike-gen/build.mjs";
import { NO_CAPTURE, buildBatch11, sections } from "./batch12_common.mjs";
import { voiceRoot } from "./voice.mjs";

export const W = "mission_research";
// The mission's one encounter bundle (0xc7ffb218, served in the world's one slice set); no name was found for it: it is a file named for
// its group id (ours). The region is named pvp_city_battleground (the FNV-1 of that name equals the region hash).
const LAB = "bundle_c7ffb218";
const REGION = "pvp_city_battleground";

const BOMB = (n) => `    o_bomb${n}_capture_zone.create()
    o_bomb${n}_hack_device.create()
    o_bomb${n}_interactable.create()
    _use_bomb${n}.enable_all_players()`;

const LINES = [
  ["phase_prep.s_boots_on_ground", 1, 1, "where to begin"],
  ["phase_prep.s_billboard_done", 2, 2, "where the archives and the workshop are"],
  ["phase_prep.s_boots_walking", 2, 2, "how many towers are left"],
  ["phase_prep.s_library_arrival", 3, 4, "the right place"],
  ["phase_prep.s_blueprint", 4, 4, "not this one"],
  ["phase_prep.s_blueprint3", 4, 4, "there it is; on to the workshop"],
  ["phase_prep.s_workshop", 5, 5, "parts of other launchers"],
  ["phase_prep.s_workshop3", 5, 5, "the right parts"],
  ["phase_prep.s_ambush_start", 5, 5, "the Fallen are here; the turrets"],
  ["phase_prep.s_activate_turrets", 6, 6, "Fallen all around"],
  ["phase_fight.s_bomb_start", 7, 7, "two bombs"],
  ["phase_fight.s_bomb1_prompt", 8, 8, "at the first"],
  ["phase_fight.s_bomb1_start", 9, 10, "it needs time"],
  ["phase_fight.s_bomb1_progress", 10, 10, "under fire"],
  ["phase_fight.s_bomb1_finish", 11, 11, "one down"],
  ["phase_fight2.s_bomb2_start", 12, 12, "the same again"],
  ["phase_fight2.s_bombs_complete", 13, 13, "both, and a captain comes"],
  ["phase_boss.s_boss_dead", 14, 14, "now it is over"],
  ["phase_boss.s_mission_complete", 14, 14, "back to the Iron Temple"],
];
const VOICE = voiceRoot({
  title: "A Symbol of Honor",
  transcript: "destinypedia",
  left: "s_blueprint2 and s_workshop2, something else found in the same two places: the transcript has neither",
  moments: [
    [1, "the party has landed"],
    [2, "the tower's database is scanned"],
    [3, "in the archives"],
    [4, "they are scanned"],
    [5, "the weapons table is scanned, and the alarm sounds"],
    [6, "the turrets are on"],
    [7, "the bombs are there"],
    [8, "at the first"],
    [9, "the Ghost is at it"],
    [10, "and still is, under fire"],
    [11, "the first is done"],
    [12, "the Ghost is at the second"],
    [13, "the second is done"],
    [14, "the captain is dead"],
  ],
  lines: LINES,
});
const says = (phase) => LINES.filter(([row]) => row.startsWith(`${phase}.`)).map(([row]) => ["sequence", row.slice(phase.length + 1)]);
const PLACED = (what) => `180)  # ours: ${what}`;

export const spec = {
  world: W,
  phaseBundle: W,
  start: [REGION, "phase_prep"],
  pad: 14,
  ...VOICE,
  encountersComment: `The encounter is the mission's own bundle (0xc7ffb218, served in the world's one slice set); no name was found for it, so it is a file named for its group id. Which phase and objective a squad belongs to is ours (inferred from the row names; see the README).`,
  rootComment: `A Symbol of Honor (world ${W}; activity 459). The root starts nothing of its own: it declares the four phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export. ${NO_CAPTURE("the phases are prep, fight, fight2 and boss, and their objectives are named console, library, workshop, activate_turrets and defend, defuse_bomb1, defuse_bomb2 and boss")}. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's checkpoints are not written.`,
  regionsComment: `The world has one slice set (0) and so one region, pvp_city_battleground (the FNV-1 of that name equals the region hash). Every phase is in it.`,
  sliceNote: "# slices: inferred from the row names (no capture); test targets, not constants",
  phases: [
    {
      name: "phase_prep",
      region: REGION,
      short: "the preparations: console to defence (the start)",
      comment: `the start (inferred from its name, prep), so once the party is ready the activity goes live here. Five objectives in the order of the export's rows (ours): pobj_console (a Ghost scans the tower's database, gl_billboard: that this is the one is known from what s_billboard_done says; or after 180 s, ours), pobj_library (the archives: somebody is there once the phase's trigger pt_library, bound to tv_library, has fired or a Ghost has scanned gl_library_console, or after 180 s, ours, as the waypoint, itself ours, is 1.3 m outside that volume; the scan is then waited on for 60 s, ours), pobj_workshop (a Ghost scans the weapons table, gl_weapons_table), pobj_activate_turrets (the five turret objects are raised; a Ghost scans gl_turret_billboard) and pobj_defend (the ambush: it starts when pt_ambush has fired, bound to tv_ambush, inferred, and is done when the ambush squads are dead). Each objective has an incoming and a completion line and no trigger of its own. The launcher shell object is raised with the first. The ambush's three waves of squads, the hawk and the three skiffs are the encounter bundle's (${LAB}), placed in the order of their names (ours). The voice lines are said from the activity's own file.`,
      objectives: ["pobj_console", "pobj_library", "pobj_workshop", "pobj_activate_turrets", "pobj_defend"],
      decls: [["object", "o_launcher_shell"], ...says("phase_prep")],
      instances: [SCANNER("il_scan")],
      trigs: ["pt_library", "pt_ambush"],
      encs: [LAB],
      handles: [W],
      body: `${READY}
${W}.reach(1)
pobj_console.announce()
o_launcher_shell.create()
${SCAN("il_scan", "0x89C2DAB7", "phase_prep.gl_billboard", PLACED("no player has been seen to scan it yet"))}
${W}.reach(2)
pobj_console.finish()
pobj_library.announce()
il_scan.bind_scan("0x89C2DAB7", "phase_prep.gl_library_console")
il_scan.start_scan()
sleep_until_timeout(il_scan.is_scanned() or pt_library.is_triggered(), 180)  # ours: the objective's waypoint is outside that volume
${W}.reach(3)
sleep_until_timeout(il_scan.is_scanned(), 60)  # ours: no player has been seen to scan it yet
il_scan.stop_scan()
${W}.reach(4)
pobj_library.finish()
pobj_workshop.announce()
${SCAN("il_scan", "0x89C2DAB7", "phase_prep.gl_weapons_table")}
${W}.reach(5)
pobj_workshop.finish()
pobj_activate_turrets.announce()
${LAB}.raise_turrets()
${SCAN("il_scan", "0x89C2DAB7", "phase_prep.gl_turret_billboard", "180)  # ours: a player has been seen to scan it, 28 s after it came up")}
${W}.reach(6)
pobj_activate_turrets.finish()
pobj_defend.announce()
sleep_until(pt_ambush.is_triggered())
${LAB}.begin_ambush()
sleep_until(${LAB}.ambush_cleared())
pobj_defend.finish()`,
    },
    {
      name: "phase_fight",
      region: REGION,
      short: "defuse the first bomb",
      comment: `the first bomb (inferred from the names; fight comes before fight2). One objective, pobj_defuse_bomb1 (an incoming and a completion line, no trigger of its own), done when the phase's trigger pt_bomb1 (bound to tv_bomb1) has fired, the bomb's interaction (the phase's object o_bomb1_interactable with an interactable bound to it) has been used or a Ghost has scanned the bomb and the left side's squads are dead (ours: the bomb sides are inferred from the squad names; in game the trigger wait would stall if it never fires). The capture zone, the hack device and the interactable are raised when the trigger has fired, the first bomb's salvage object and the two skiffs of the first bomb with it. The voice lines are said from the activity's own file.`,
      objectives: ["pobj_defuse_bomb1"],
      decls: [["object", "o_bomb1_capture_zone"], ["object", "o_bomb1_interactable"], ["object", "o_bomb1_hack_device"], ...says("phase_fight")],
      instances: [["interactable", "_use_bomb1"], SCANNER("il_scan")],
      userImport: ["_use_bomb1.import_only_bind(o_bomb1_interactable)"],
      trigs: ["pt_bomb1"],
      encs: [LAB],
      handles: [W],
      defs: `# the Ghost speaks up again, unless they are beaten by then (the mission never goes back to an earlier moment)
script sc_under_fire():
    sleep(20)  # ours
    ${W}.reach(10)`,
      body: `${W}.reach(7)
pobj_defuse_bomb1.announce()
sleep_until(pt_bomb1.is_triggered())
${W}.reach(8)
${BOMB(1).replace(/^ {4}/gm, "")}
${LAB}.begin_bomb1()
il_scan.bind_scan("0x89C2DAB7", "phase_fight.gl_bomb1")  # the game places a scan point at the bomb
il_scan.start_scan()
sleep_until(_use_bomb1.is_active() or il_scan.is_scanned())
il_scan.stop_scan()
${W}.reach(9)
sc_under_fire.wake()
sleep_until(${LAB}.bomb1_cleared())
${W}.reach(11)
pobj_defuse_bomb1.finish()`,
    },
    {
      name: "phase_fight2",
      region: REGION,
      short: "defuse the second bomb",
      comment: `the second bomb (inferred from the names). One objective, pobj_defuse_bomb2 (an incoming and a completion line, no trigger of its own), done when the bomb's interaction (the phase's object o_bomb2_interactable with an interactable bound to it) has been used or a Ghost has scanned the bomb and the right side's squads are dead (ours: the bomb sides are inferred from the squad names). The capture zone, the hack device and the interactable are raised as the objective starts, the second bomb's salvage object and its two skiffs with them. The phase has no trigger of its own. The voice lines are said from the activity's own file.`,
      objectives: ["pobj_defuse_bomb2"],
      decls: [["object", "o_bomb2_capture_zone"], ["object", "o_bomb2_interactable"], ["object", "o_bomb2_hack_device"], ...says("phase_fight2")],
      instances: [["interactable", "_use_bomb2"], SCANNER("il_scan")],
      userImport: ["_use_bomb2.import_only_bind(o_bomb2_interactable)"],
      encs: [LAB],
      handles: [W],
      body: `pobj_defuse_bomb2.announce()
${BOMB(2).replace(/^ {4}/gm, "")}
${LAB}.begin_bomb2()
il_scan.bind_scan("0x89C2DAB7", "phase_fight2.gl_bomb2")  # the game places a scan point at the bomb
il_scan.start_scan()
sleep_until(_use_bomb2.is_active() or il_scan.is_scanned())
il_scan.stop_scan()
${W}.reach(12)
sleep_until(${LAB}.bomb2_cleared())
${W}.reach(13)
pobj_defuse_bomb2.finish()`,
    },
    {
      name: "phase_boss",
      region: REGION,
      short: "the boss, the end (inferred last)",
      outro: true,
      comment: `the boss and the end of the mission (inferred last: nothing follows it by name). One objective, pobj_boss (an incoming and a completion line, no trigger of its own), done once the boss squad, its four fodder squads and the second hawk are dead (ours). The activity is completed after it: the phase waits a short time and completes the activity, and the lifetime then ends the game after the results (30 follows the #506 scripts' usage, unverified).`,
      objectives: ["pobj_boss"],
      decls: says("phase_boss"),
      encs: [LAB],
      handles: [W],
      body: `pobj_boss.announce()
${LAB}.begin_boss()
sleep_until(${LAB}.boss_cleared())
${W}.reach(14)
pobj_boss.finish()
sleep(3)  # open value: ours
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: LAB,
      id: 0xc7ffb218,
      header: `The research lab: the bundle 0xc7ffb218 (the world's one slice set; no name found for it). Written: the five turret objects, the two salvage bombs and the alarm, and the squads in groups by their names (the ambush: three waves, the first hawk and three skiffs; the first bomb: the left side and two skiffs; the second bomb: the right side and two skiffs; the boss: the boss, four fodder and the second hawk). The groups, the order and which phase places which are ours (inferred from the names). Not written: the four enemy objectives (ambush, left, right and boss), the squad members (pilots and the boss), the squad group, the firing areas and influencer sets: nothing says what places them.`,
      body(e) {
        e.obj("o_turret_1", "o_turret_2", "o_turret_3", "o_turret_4", "o_turret_5");
        const side = (side, n) => [
          { c: [`o_salvage_bomb_${n}`] },
          { pw: [`sq_skiff_bomb${n}`, `sq_skiff2_bomb${n}`] },
          { pw: [new RegExp(`^sq_${side}_(arch|ledge|courtyard|catwalk|hallway|fodder)$`)] },
          { pw: [`sq_${side}_bomb_guards`, `sq_${side}_upper`, `sq_${side}_rooftop`, `sq_${side}_back_rooftop_1`, `sq_${side}_back_rooftop_2`, `sq_${side}_back_hallway`] },
        ];
        const text = sections(e, {
          ambush: [
            { c: ["o_alarm_1"] },
            { pw: ["sq_hawk_1", /^sq_wave1_/, "sq_skiff_front"] },
            { pw: [/^sq_wave2_/, "sq_skiff_front2", "sq_skiff_back"] },
            { pw: [/^sq_wave3_/] },
          ],
          bomb1: side("left", 1),
          bomb2: side("right", 2),
          boss: [{ p: ["sq_hawk_2", /^sq_boss_fodder/] }, { pw: ["sq_boss"] }], // the boss alone ends it: the ship flies off, the fodder may hide
        });
        return `def raise_turrets():
    o_turret_1.create()
    o_turret_2.create()
    o_turret_3.create()
    o_turret_4.create()
    o_turret_5.create()

${text}`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("research.mjs")) console.log(JSON.stringify(buildBatch11(spec)));
