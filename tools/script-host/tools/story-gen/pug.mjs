// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { bundleKit, slotMode } from "../strike-gen/carry.mjs";
import { HELPERS, World, withKit } from "../strike-gen/lib.mjs";
import { READY } from "../strike-gen/build.mjs";
import { flights } from "../strike-gen/ships.mjs";
import { CUTSCENE_CLASS, NO_CAPTURE, buildBatch10, sections } from "./batch10_common.mjs";
import { voice } from "./voice.mjs";

export const W = "mission_pug";
// The mission's squads are mostly rows of the phase bundle itself (named <phase>.<squad>); the one other bundle that holds squads has no
// name found, so it is a file named for its group id (ours). Both are served in every slice set of the world (0, 8, 9 and 10).
const SET = "bundle_85519f31";
const VOICE = "bundle_67755624"; // every slice set: the voice lines and the music

const sq = (...names) => names.map((n) => ["squad", n]);
const G = (...names) => `[${names.join(", ")}]`;

// Sepiks is seen at the temple: the phase's trigger for that line, once he stands there. The 20 s are for a party already past it (ours).
const top = (w) => ({
  ...w,
  defs: `${w.defs.trim()}

script sc_moments():
    pt_top_060_20.reset()
    sleep_until_timeout(pt_top_060_20.is_triggered(), 20)
    ${VOICE}.reach(9)`,
});

// The phase's own squads that it waits on, through the shared wait of the encounters (carry.mjs): a dropship, whose only member is its
// pilot, is not waited on, and a squad counts as dead only once the client has reported it alive.
function waits(phase, ...refs) {
  const rows = new Map(new World(W).bundle(W).rows.map((r) => [r.name, r]));
  const slots = refs.map((ref) => ({ ref, ...slotMode({ ref, row: rows.get(`${phase}.${ref}`) }) }));
  return { instances: [...slots.map((_, i) => [`${W}_squadwait`, `cw_${i}`]), ...(phase === "phase_mountain_top" ? [["c_command_script", "__cs"]] : [])], defs: withKit(HELPERS, bundleKit(W, slots)) + (phase === "phase_mountain_top" ? `\n\n${topFlights().text}` : "") };
}
const CLEAR = ["sq_intro_stealth", "sq_intro_stealth_1", "sq_intro_stealth_2", "sq_intro_stealth_3", "sq_intro_stealth_4", "sq_intro_stealth_5", "sq_mountain_mid_1", "sq_mountain_mid_2", "sq_mountain_mid_3", "sq_mountain_mid_4"];
const WORSHIP = ["sq_reinforce_intro", "sq_reinforce_intro_2", "sq_dropship_top_1", "sq_dropship_top_2", "sq_dropship_top_3", "sq_dropship_top_4", "sq_mountain_top_1", "sq_mountain_top_2"];

// The top's four skiffs, whose rows and ways are the phase's own (strike-gen/ships.mjs).
const TOPS = [1, 2, 3, 4].map((n) => `sq_dropship_top_${n}`);
function topFlights() {
  const names = new Map(new World(W).bundle(W).rows.filter((r) => r.name.startsWith("phase_mountain_top.")).map((r) => [r.name.slice("phase_mountain_top.".length), r]));
  const decls = [];
  const text = flights({ rows: names, member: (n) => decls.push(["squad_member", n]), decl: (type, n) => decls.push([type, n]) }, 0x898e3eb8, TOPS);
  return { decls, text };
}

export const spec = {
  world: W,
  phaseBundle: W,
  start: ["peak", "phase_landing_cinematic"],
  pad: 28,
  extraClasses: [[`${W}_cutscene`, CUTSCENE_CLASS(W)]],
  encountersComment: `The encounters: the squads of the phases are rows of the phase bundle itself and are declared by the phase files; the one other bundle that holds squads (0x85519f31) has no name found, so it is a file named for its group id. Which phase and objective a squad belongs to is ours (inferred from the row names; see the README). Of the mission's dialogue and music bundle (0x67755624) the voice lines are written, not the music.`,
  rootComment: `King of the Mountain (world ${W}; activities 387 and 388 and the activities that name the same world). The root starts nothing of its own: it declares the seven phase rows of its bundle (named ${W}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it. Authored for this project from the rows of the content export. ${NO_CAPTURE("the phases' names say what each does (landing, intro to the gondola, the gondola, the mountain climb, the mountain top, the boss fight and the cave after the mountain is clear), and their rows name the one location, peak")}. It is not Bungie's script (see the README beside the scripts). The bundle lists the phases in no order. The mission's music and checkpoints are not written; its two cinematics are played by the first and the last phase (inferred from their names).`,
  regionsComment: `The regions are the slice sets' own (FNV-1 of the name equals the region hash: peak is slice sets 8, 9 and 10, which share one hash). The world's table has four slice sets (0, 8, 9 and 10) and every one serves the same bundles, so there is one region and the start is a reading of ours.`,
  sliceNote: "# slices: inferred from the row names (no capture); test targets, not constants",
  phases: [
    {
      name: "phase_landing_cinematic",
      region: "peak",
      short: "the landing cinematic (the start)",
      comment: `the start (inferred: the phase holds only a cinematic, bookened_cine_220_lnd, and its name says landing), so once the party is ready the activity goes live here. The cinematic is played and waited on; what it shows is not written (the playback is not observable).`,
      objectives: [],
      instances: [[`${W}_cutscene`, "bookened_cine_220_lnd"]],
      body: `${READY}
bookened_cine_220_lnd.play()
sleep_until(bookened_cine_220_lnd.done())`,
    },
    {
      name: "phase_intro_to_gondola",
      region: "peak",
      short: "go to the gondola",
      comment: `the walk to the gondola. One objective, obj_goto_gondola (no trigger of its own); done when the phase's gondola trigger (pt_gondola) or its broken-gondola trigger (pt_gondola_broken) has fired, or the gondola defence squad is dead (ours: inferred from the names; hosted runs on 18-20 Dec reported the approach trigger at the gondola, the broken trigger only once and pt_gondola never, so a wait on pt_gondola alone stalled every run). The phase's shank squad and four study dreg squads are placed as the objective starts and its gondola defence squad once the approach trigger has fired (ours: inferred from the names). The phase's other triggers (intro, fallback and the two dialogue triggers, whose lines have no speech in the content) are declared and not waited on. The tram (the object o_gondola of the other bundle) is created as the walk starts, so it stands there when the players arrive (ours). After that the objective stays until a player stands in the gondola (pt_gondola, no time limit), then 11 s for the others and the trigger is armed once more, so the tram of the next phase does not leave with nobody aboard (ours). The gondola's AI objective and the gondola power box are not written.`,
      objectives: ["obj_goto_gondola"],
      decls: sq("sq_intro_shanks", "sq_study_dreg01", "sq_study_dreg02", "sq_study_dreg03", "sq_study_dreg04", "sq_gondola_defense"),
      encs: [SET],
      trigs: ["pt_gondola", "pt_intro", "pt_gondola_approach", "pt_gondola_broken", "pt_fallback", "pt_intro_dialog_030_10", "pt_intro_dialog_040_10"],
      ...waits("phase_intro_to_gondola", "sq_gondola_defense"),
      handles: [VOICE],
      body: `${VOICE}.reach(1)
obj_goto_gondola.announce()
${SET}.place_gondola()
place_group(${G("sq_intro_shanks", "sq_study_dreg01", "sq_study_dreg02", "sq_study_dreg03", "sq_study_dreg04")})
sleep_until(pt_gondola_approach.is_triggered())
place_group(${G("sq_gondola_defense")})
sleep_until(pt_gondola.is_triggered() or pt_gondola_broken.is_triggered() or group_dead(${G("sq_gondola_defense")}))
pt_gondola.reset()  # the tram must not leave without a player: no time limit
sleep_until(pt_gondola.is_triggered())
sleep(11)  # ours: time for a fireteam to board, and past the 10 s the host keeps a fire over a re-arm
pt_gondola.reset()  # a player still standing in the cabin fires it again at once
sleep_until(pt_gondola.is_triggered())
obj_goto_gondola.finish()`,
    },
    {
      name: "phase_gondola",
      region: "peak",
      short: "start, ride and escape the gondola",
      comment: `the gondola. Three objectives, obj_start_gondola, obj_ride_the_gondola (neither has a trigger of its own) and obj_escape_gondola (a volume with its own trigger), in that order (ours: inferred from the names and from the interactable object o_gondola_interactable). The interactable is created with the first; nothing says what completes the first (the tram is ordered at once: the phase before has waited for a player aboard; no use prompt for the interactable was seen in the one game run) or the second: its wait is an open value of ours. The ridgeline squads (1 to 8, with the two parts of the third) are placed as the ride starts, one after the other, not waited on (ours: the order of the names), and the two gondola squads and the gondola's destroyer dropship of the other bundle (${SET}) as the escape starts. The escape is done when its trigger has fired (inferred; in game this wait would stall if the trigger never fires). As the start objective finishes the tram's device row d_gondola is ordered to position 1, which carries it up (ours: no recording covers this world; the recordings and the Last Rites bridge show device rows moved that way). Seen in the game once, solo (26 Dec 2026, build 56578): the tram rose with the Guardian inside and the escape trigger fired at the top; the wait for a player aboard is not yet seen in game. The phase's end trigger is declared and not waited on; the gondola's shoot objects and the AI objective are not written.`,
      objectives: ["obj_start_gondola", "obj_ride_the_gondola", "obj_escape_gondola"],
      decls: [["object", "o_gondola_interactable"], ...sq("sq_ridgeline_1", "sq_ridgeline_2", "sq_ridgeline_3", "sq_ridgeline_3_a", "sq_ridgeline_3_b", "sq_ridgeline_4", "sq_ridgeline_5", "sq_ridgeline_6", "sq_ridgeline_7", "sq_ridgeline_8")],
      trigs: ["pt_gondola_end"],
      encs: [SET],
      defs: `${HELPERS.trim()}

script sc_still_there():
    sleep(45)  # ours: how long the Ghost waits before it asks again
    if not obj_escape_gondola.reached():
        ${VOICE}.reach(5)`,
      handles: [VOICE],
      body: `${VOICE}.reach(2)
obj_start_gondola.announce()
o_gondola_interactable.create()
${SET}.start_gondola()
obj_start_gondola.finish()
${VOICE}.reach(3)
obj_ride_the_gondola.announce()
place_group(${G("sq_ridgeline_1")})
place_group(${G("sq_ridgeline_2")})
place_group(${G("sq_ridgeline_3", "sq_ridgeline_3_a", "sq_ridgeline_3_b")})
place_group(${G("sq_ridgeline_4")})
place_group(${G("sq_ridgeline_5")})
place_group(${G("sq_ridgeline_6")})
place_group(${G("sq_ridgeline_7")})
place_group(${G("sq_ridgeline_8")})
sleep(10)  # open value: ours, nothing observed says how long the ride takes
obj_ride_the_gondola.finish()
obj_escape_gondola.announce()
${SET}.begin_gondola()
${VOICE}.reach(4)
sc_still_there.wake()
sleep_until(obj_escape_gondola.reached())
obj_escape_gondola.finish()`,
    },
    {
      name: "phase_mountain_climb",
      region: "peak",
      short: "ascend the mountain",
      comment: `the climb. One objective, obj_ascend_mountain (a volume with its own trigger): done when its trigger has fired (inferred; in game this wait would stall if the trigger never fires). The four campfire squads are placed as it starts, one after the other, not waited on, and the climb dropship squad of the other bundle (${SET}) once its trigger (pt_climb_dropship) has fired (ours: inferred from the names). The phase's campsite and climbing triggers and pt_climb_040_25 are declared and not waited on; pt_climb_050_30 is a moment of the voice lines (${VOICE}).`,
      objectives: ["obj_ascend_mountain"],
      decls: sq("sq_campfire_0", "sq_campfire_1", "sq_campfire_2", "sq_campfire_3"),
      trigs: ["pt_campsite", "pt_climbing", "pt_climbing_end", "pt_climb_040_25", "pt_climb_050_30"],
      encs: [SET],
      defs: `${HELPERS.trim()}

script sc_moments():
    pt_climb_050_30.reset()
    sleep_until(pt_climb_050_30.is_triggered())
    ${VOICE}.reach(7)`,
      handles: [VOICE],
      body: `${VOICE}.reach(6)
sc_moments.wake()
obj_ascend_mountain.announce()
place_group(${G("sq_campfire_0", "sq_campfire_1")})
place_group(${G("sq_campfire_2", "sq_campfire_3")})
${SET}.begin_climb()
sleep_until(obj_ascend_mountain.reached())
obj_ascend_mountain.finish()`,
    },
    {
      name: "phase_mountain_top",
      region: "peak",
      short: "clear the top, kill the worshippers, kill Sepiks",
      comment: `the top. Four objectives in the order of their names (ours): obj_mountain_clear (no trigger of its own; done once the stealth intro squads and the mid squads are dead), obj_sepiks_investigate (a volume with its own trigger; done when it has fired, inferred; in game this wait would stall if the trigger never fires), obj_kill_worshippers (done once the reinforcement, dropship and top squads and the worshippers of the other bundle (${SET}) are dead) and obj_sepiks_kill (done once the party is at the way into the boss's arena, pt_top_070_10, or after 60 s: ours). Footage of the original (one run) has Sepiks over the temple as obj_kill_worshippers comes up and gone before the place is clear; obj_sepiks_kill comes up after that and its marker (nav_sepiks) stands in the arena. The three AI objectives of the phase (the top, the reinforcements and the mid) are not written. The phase's other eight triggers are declared and not waited on.`,
      objectives: ["obj_mountain_clear", "obj_sepiks_investigate", "obj_kill_worshippers", "obj_sepiks_kill"],
      decls: sq(
        "sq_intro_stealth", "sq_intro_stealth_1", "sq_intro_stealth_2", "sq_intro_stealth_3", "sq_intro_stealth_4", "sq_intro_stealth_5", "sq_reinforce_intro", "sq_reinforce_intro_2",
        "sq_dropship_top_1", "sq_dropship_top_2", "sq_dropship_top_3", "sq_dropship_top_4", "sq_mountain_top_1", "sq_mountain_top_2", "sq_mountain_mid_1", "sq_mountain_mid_2", "sq_mountain_mid_3", "sq_mountain_mid_4"
      ).concat([["objective", "obj_mountain_top"], ["objective", "obj_mountain_mid"]], topFlights().decls),
      trigs: ["pt_mountain", "pt_ambush", "pt_post_ambush", "pt_top_fallen_start", "pt_mountain_sepiks_intro", "pt_sepiks_event", "pt_mountain_top_cleanup", "pt_top_060_20", "pt_top_070_10"],
      encs: [SET],
      ...top(waits("phase_mountain_top", ...CLEAR, ...WORSHIP)),
      handles: [VOICE],
      body: `obj_mountain_clear.announce()
for sq in ${G("sq_intro_stealth", "sq_intro_stealth_1", "sq_intro_stealth_2", "sq_intro_stealth_3", "sq_intro_stealth_4", "sq_intro_stealth_5")}:  # by the names (ours)
    sq.set_objective(obj_mountain_top)
    sq.set_task("stealth")
place_group(${G("sq_intro_stealth", "sq_intro_stealth_1", "sq_intro_stealth_2", "sq_intro_stealth_3", "sq_intro_stealth_4", "sq_intro_stealth_5")})
for sq in ${G("sq_mountain_mid_1", "sq_mountain_mid_2", "sq_mountain_mid_3", "sq_mountain_mid_4")}:  # by the names (ours)
    sq.set_objective(obj_mountain_mid)
    sq.set_task("task")
place_group(${G("sq_mountain_mid_1", "sq_mountain_mid_2", "sq_mountain_mid_3", "sq_mountain_mid_4")})
sleep_until(group_dead(${G(...CLEAR)}))
obj_mountain_clear.finish()
${VOICE}.reach(8)
obj_sepiks_investigate.announce()
sleep_until(obj_sepiks_investigate.reached())
obj_sepiks_investigate.finish()
obj_kill_worshippers.announce()
for sq in ${G("sq_reinforce_intro", "sq_reinforce_intro_2")}:  # by the names (ours)
    sq.set_objective(obj_mountain_top)
    sq.set_task("intro_reinforce")
place_group(${G("sq_reinforce_intro", "sq_reinforce_intro_2")})
${TOPS.map((n) => `sc_fly_${n}.wake()`).join("\n")}
for sq in ${G("sq_mountain_top_1", "sq_mountain_top_2")}:  # by the names (ours)
    sq.set_objective(obj_mountain_mid)
    sq.set_task("top")
place_group(${G("sq_mountain_top_1", "sq_mountain_top_2")})
${SET}.begin_worshippers()
${SET}.begin_sepiks()
sc_moments.wake()
sleep_until(group_dead(${G(...WORSHIP)}))
sleep_until(${SET}.worshippers_cleared())
${SET}.send_sepiks_off()
sleep_until(${SET}.sepiks_cleared())
${VOICE}.reach(10)
obj_kill_worshippers.finish()
obj_sepiks_kill.announce()
pt_top_070_10.reset()
sleep_until_timeout(pt_top_070_10.is_triggered(), 60)  # ours: the walk took about 10 s in footage; he comes to the arena all the same
${VOICE}.reach(11)
obj_sepiks_kill.finish()`,
    },
    {
      name: "phase_boss_fight",
      region: "peak",
      short: "the boss fight",
      comment: `the boss fight. One objective, obj_kill_sepiks (no trigger of its own), done once the last Sepiks squad is dead. In footage of the original (one run) he is in the arena as the party comes, his Fallen come while he fights, and his death ends the mission. The boss dropships and the four pairs of reinforcement squads of the other bundle (${SET}) come in the order of their names as his health falls (the marks are ours). The phase's boss-fight trigger, its volumes and its upper-ground monitor are not written (the trigger is declared).`,
      objectives: ["obj_kill_sepiks"],
      trigs: ["pt_boss_fight"],
      encs: [SET],
      handles: [VOICE],
      body: `obj_kill_sepiks.announce()
${SET}.begin_boss()
sleep_until(${SET}.boss_cleared())
${VOICE}.reach(16)
obj_kill_sepiks.finish()`,
    },
    {
      name: "phase_post_mountain_clear",
      region: "peak",
      short: "the cave cinematic, the end (inferred last)",
      outro: true,
      comment: `the end of the mission. Inferred: the phase holds only a cinematic (bookend_cine_230_cav) and its name says it follows the mountain; it is placed last. The activity is completed as the phase starts and the cinematic then plays (the order the earlier outro phases use; ours), and the lifetime ends the game after the results (30 follows the #506 scripts' usage, unverified). What the cinematic shows is not written.`,
      objectives: [],
      instances: [[`${W}_cutscene`, "bookend_cine_230_cav"]],
      body: `set_activity_complete()
bookend_cine_230_cav.play()
sleep_until(bookend_cine_230_cav.done())`,
    },
  ],
  encounters: [
    voice({
      bundle: VOICE,
      id: 0x67755624,
      title: "King of the Mountain",
      note: "In the last fight both transcripts have only some of the calls; which of our four waves each goes with is ours, in the order of their numbers. Line _040_25 has a trigger of its number out on the mountain, but both transcripts have it in the tram: they are followed.",
      left: "seq_pug_030_10, _030_20, _040_10, _060_15, _060_30 and _060_40 (no speech in the content), _050_40 (no sound), _040_20, _040_31, _040_32, _040_33 and _040_36 (the weather, which side a ship comes from, where the snipers are, how far down it is: in neither transcript, and nothing says when), _070_25, _070_30, _070_60, _070_70 and _070_75 (in neither transcript: nothing says when)",
      moments: [
        [1, "the party has landed"],
        [2, "the tram is started"],
        [3, "it is under way"],
        [4, "the ship attacks it"],
        [5, "nobody has jumped for 45 s"],
        [6, "out on the mountain"],
        [7, "on the ledges (pt_climb_050_30)"],
        [8, "the top is clear: what is up there?"],
        [9, "Sepiks (pt_top_060_20)"],
        [10, "he is off to the arena"],
        [11, "the party is there too (pt_top_070_10)"],
        [12, "the first wave of his Fallen"],
        [13, "the second"],
        [14, "the third"],
        [15, "the fourth"],
        [16, "he is dead"],
      ],
      lines: [
        ["seq_pug_020_10", 1, 1],
        ["seq_pug_040_15", 2, 3],
        ["seq_pug_040_25", 3, 4],
        ["seq_pug_040_30", 4, 4],
        ["seq_pug_040_34", 4, 4],
        ["seq_pug_040_35", 4, 4],
        ["seq_pug_040_40", 4, 5, "one of two ways to say: jump", 5],
        ["seq_pug_040_50", 5, 5, "one of four, to whoever still stands there", 5],
        ["seq_pug_050_10", 6, 6],
        ["seq_pug_050_30", 7, 7],
        ["seq_pug_060_10", 8, 8],
        ["seq_pug_060_20", 9, 9],
        ["seq_pug_060_50", 10, 10],
        ["seq_pug_070_10", 11, 11],
        ["seq_pug_070_20", 12, 12],
        ["seq_pug_070_35", 13, 13],
        ["seq_pug_070_40", 14, 14],
        ["seq_pug_070_50", 15, 15],
      ],
    }),
    {
      bundle: SET,
      id: 0x85519f31,
      extraDecls: [`encounter_handle ${VOICE}`],
      header: `The other squads: the bundle 0x85519f31 (served in every slice set of the world; no name found for it). Written: the 27 squads of it (the dropships, the Sepiks and worshipper squads, the boss dropships and reinforcement squads and the two gondola squads) and the climb and the Sepiks intro triggers (pt_climb_dropship, pt_sepiks_intro_front and pt_sepiks_intro_side), declared, the tram (o_gondola) and its device row (d_gondola), and Sepiks's two sets of places (ps_boss_teleport00 and ps_final_boss_teleport00). The first set's places 0 to 2 are around the temple, 3 and 4 in the arena; the second's 0 to 3 are in the arena and 4 is far above it, while sq_sepiks_final's own spawn is about 50 m above the temple: so he leaves the temple for the arena, and the last Sepiks has to be sent there. The order that sends him is the Templar's (venus_raid_1). Which phase each belongs to is inferred from the names (ours). Not written: the siva clouds, the gondola shoot and boss door objects, the stim and signal objects, the iron tower gate and the two objectives: nothing says what places them.`,
      body(e) {
        e.obj("o_gondola");
        e.decl("device", "d_gondola");
        e.trig("pt_climb_dropship", "pt_sepiks_intro_front", "pt_sepiks_intro_side");
        e.bools.push("worshippers_done = false", "sepiks_done = false", "boss_done = false");
        e.member("sq_sepiks__sepiks");
        e.member("sq_sepiks_final__sepiks");
        e.decl("objective", "obj_observatory");
        e.decl("objective", "obj_boss_fight");
        e.decl("action_point", "ps_boss_teleport00");
        e.decl("action_point", "ps_final_boss_teleport00");
        e.bools.push("top_clear = false");
        const calls = [["sq_boss_reinforce_1", "sq_boss_reinforce_1b"], ["sq_boss_reinforce_2", "sq_boss_reinforce_2b"], ["sq_boss_reinforce_3", "sq_boss_reinforce_3b"], ["sq_boss_reinforce_4", "sq_boss_reinforce_4b"]];
        const st = (list) => list.map((s) => `    ${e.P(...s)}\n    sleep_until(${e.D(...s)})`).join("\n");
        return `def place_gondola():
    o_gondola.create()

def start_gondola():
    d_gondola.set_device_position(1)  # ours: no recording covers this world; 1 is the device's far end

def begin_gondola():
    sc_gondola.wake()

script sc_gondola():
    for sq in [sq_gondola_1, sq_gondola_2]:  # by the names (ours)
        sq.set_objective(obj_observatory)
        sq.set_task("gondola")
    ${e.P("sq_gondola_1", "sq_gondola_2")}
    ${e.P("sq_dropship_gondola_destroy")}

def begin_climb():
    sc_climb.wake()

script sc_climb():
    sleep_until(pt_climb_dropship.is_triggered())
    ${e.P("sq_dropship_mtn_climb_1")}

def begin_worshippers():
    sc_worshippers.wake()

script sc_worshippers():
${st([["sq_worshippers_intro"], ["sq_dropship_1", "sq_dropship_2", "sq_dropship_3", "sq_dropship_4", "sq_dropship_5"], ["sq_worshippers", "sq_worshippers_reinforce"]])}
    worshippers_done = true

def worshippers_cleared():
    return worshippers_done

def begin_sepiks():
    sc_sepiks.wake()

command_script cs_sepiks_to(place):
    point_targeted_ability("teleport", "command_script", ps_boss_teleport00, place)

command_script cs_final_to(place):
    point_targeted_ability("teleport", "command_script", ps_final_boss_teleport00, place)

# He stands over the temple while his Fallen fight, and is off to the arena at half his health (footage of the original: his bar is at
# half there and in the arena; one run) or once they are dead, whichever is first (ours).
script sc_sepiks():
    ${e.P("sq_sepiks")}
    sleep_until(top_clear or sq_sepiks.was_reported_alive() and sq_sepiks__sepiks.get_health_fraction() <= 0.5)
    if sq_sepiks.alive_count() > 0:
        sq_sepiks__sepiks.execute(cs_sepiks_to(3))
        sleep(3)  # open value: ours
        sq_sepiks.remove()
    sepiks_done = true

def send_sepiks_off():
    top_clear = true

def sepiks_cleared():
    return sepiks_done

def begin_boss():
    sc_boss.wake()

script sc_boss():
    ${e.P("sq_worshippers_final", "sq_sepiks_final")}
    sc_boss_places.wake()
    sc_boss_calls.wake()
    sleep_until(${e.D("sq_sepiks_final")})  # Sepiks alone ends it, whoever else still stands
    boss_done = true

# He goes from place to place in the arena, which footage of the original shows; the seconds are ours. Place 4 is far above it: left out.
script sc_boss_places():
    sleep_until_timeout(sq_sepiks_final.was_reported_alive(), 10)
    while not boss_done:
        for place in [0, 1, 2, 3]:
            if not boss_done:
                sq_sepiks_final__sepiks.execute(cs_final_to(place))
                sleep(15)

# His Fallen come while he stands, as his health falls (the marks are ours); nothing waits on them.
script sc_boss_calls():
    ${e.P("sq_boss_dropship_1", "sq_boss_dropship_2", "sq_boss_dropship_3", "sq_boss_dropship_4")}
    for sq in [${calls.flat().join(", ")}]:  # by the names (ours)
        sq.set_objective(obj_boss_fight)
        sq.set_task("reinforcements")
    sleep_until(boss_done or sq_sepiks_final.was_reported_alive())
${calls.map((list, i) => `    sleep_until(boss_done or sq_sepiks_final__sepiks.get_health_fraction() <= ${(0.8 - i * 0.2).toFixed(1)})
    if not boss_done and sq_sepiks_final__sepiks.get_health_fraction() > 0:
        ${e.P(...list)}
        ${VOICE}.reach(${12 + i})`).join("\n")}

def boss_cleared():
    return boss_done`;
      },
    },
  ],
};

if (process.argv[1]?.endsWith("pug.mjs")) console.log(JSON.stringify(buildBatch10(spec)));
