// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { READY } from "../strike-gen/build.mjs";
import { plainObjective, sections } from "./batch14_common.mjs";
import { questWave } from "./lithium.mjs";
import { echoComes } from "./echo.mjs";

const world = "quest_sightline";
const note = "Kings of Decay (266, 267, 544). The way is destinypedia's (Kings of Decay): Tsugoth in the Rocketyard, then the King's Watch command centre and the Echo of Oryx. Which rows belong to which step and the order of the waves are ours, inferred from the names and the slice membership.";
const YARD = "bundle_3fdf251c"; // slice set 160, rocketyard
const COMMAND = "bundle_41a7d88d"; // slice set 32, command
// The way through the command centre, up to the lookout: a bundle of slice set 32 that no other world loads. Its spawn places lie between where
// the party comes in and the entrance phase's own end_volume, and a recording has two of its squads (encounter_a_turret_squads[2],
// encounter_a_anchor_squads[1]) fall; no other bundle of this world has squads of those names.
const ENTRANCE = "bundle_47a9fe94";
const OBJECTIVE = plainObjective(world);
const obj = (name) => [OBJECTIVE.cls, name];
const [bossClass, bossText] = questWave(world, "public_boss", { boss_squad: 1, primary_squads: 4 });
// Tsugoth is a single row, and like every boss never given up.
const BOSS_CLASS = [bossClass, bossText
  .replace("static_array<squad, 1> boss_squad", "squad boss_squad")
  .replaceAll("boss_squad[0]", "boss_squad")
  .replaceAll(`"${bossClass}.boss_squad", false, ""`, `"${bossClass}.boss_squad", true, "a boss"`)];
// The enemies on the way from Tsugoth to the King's Watch (rows followup_encounter._squad[i]).
const FOLLOWUP = questWave(world, "followup", { _squad: 2 });

export const spec = {
  generic: true, // the device orders below must not count as hand-tuned squads (build.mjs)
  world,
  extraClasses: [[OBJECTIVE.cls, OBJECTIVE.text], BOSS_CLASS, FOLLOWUP],
  phaseBundle: world,
  binds: { 2: [["lure_trigger", "lure_volume"]] },
  readme: `The second phase has its own fight: \`0x47a9fe94\` (slice set 32), which no other world loads and no script of ours used before, so the way into the command centre was empty. In the content its spawn places lie between where the party comes in and \`command_entrance_phase.end_volume\`. A recording has \`encounter_a_turret_squads[2]\` and \`encounter_a_anchor_squads[1]\` fall, and no other bundle of this world has squads of those names.

Before, the phase ended as soon as a player entered the command centre. It now ends at \`end_volume\`, the spot its waypoint leads to, so the waves of the lookout no longer start while the party is still at the way in.

Ours: both groups come together once a player is in the command centre, and the phase also ends when both are dead, so a spot that is never reported does not hold the mission. When the original placed the second group is not known. The Ruling House goes through the same rooms, and there a recording shows the groups of all of them placed as the party comes in.

## The lookout's lure, the Taken effects and the lines

- The lure. In the content \`command_lookout_phase.lure_object\` stands in the middle of \`lure_volume\`, the volume \`lure_trigger\` watches, in the lookout, and destinypedia tells of a single blight there that vanishes as the player comes near, before the Taken attack. So the lookout's fight starts when a player is in that volume, and the lure leaves (position 1). Recorded: a lure of the same model goes from 0 to 1 in Shadow Thief's base; this world's own lure is ordered to a position other than 0 in a recording (\`recorded_data.mjs\`). Ours: the fight starts after 60 s in any case, so a spot that is never reported holds nothing, and the lure is taken away 3.5 s after it leaves, as King's Fall does.
- The Taken effects (\`taken_fx_object\` at the lookout, \`taken_fx_objects\` in the Rocketyard) stand at 0.9 and go back to 0. The two in the Rocketyard are recorded at 0.9 and 0, and so is the lookout's model in Fear's Embrace, where it goes to 0 as the last objective ends. That each comes and goes with the fight around it is ours.
- \`shade_spawner_object\` stands on the Echo's own place and is ordered to 1 as he comes. A recording orders it to a position other than 0; the moment is ours.
- The follow-up squads and their turret stand between Tsugoth and the King's Watch. The turret and one of the two squads are seen to fall in two recordings of this mission. That they come once Tsugoth is dead, and the second squad with them, is ours, from their name. Nothing waits for them to end the step.
- Two recordings have the mission's three lines (\`tools/script-host/tools/strike-gen/sequences.tsv\`). The first is said 2.9 s after the start. The recordings tie the other two only to a Taken effect; that they follow Tsugoth's and the Echo's death is inferred from the mission's transcript (destinypedia), which during play has a line at each of these three moments and at no other.

Not written: \`wall_object\`. It stands in the doorway of the lookout; no recording we know of raises it, and raised it could shut a player out. Also not written: the quarantine volume, the music and the Echo's teleport points: nothing says when they are used.

The Echo comes in with the content's own entrance (\`elevator_taken_ultra_knight_spawn\`, key 0xF1FD5203 in his list of sequences), and nobody can hurt him for five seconds. That the rows for his performance and his shield are for this is inferred from their names; the seconds are ours.`,
  start: ["rocketyard", "rocketyard_phase"],
  rootComment: note,
  encountersComment: note,
  regionsComment: "The region hashes and the start slice are the world table's: rocketyard is slice set 160, command 32.",
  phases: [
    {
      name: "rocketyard_phase",
      region: "rocketyard",
      short: "kill Tsugoth (the start)",
      comment: "Tsugoth, Gauntlet of Oryx, with four squads. Done when all are dead. The follow-up squads on the way to the King's Watch come then.",
      objectives: [],
      instances: [obj("rocketyard_kill_boss_objective")],
      encs: [YARD],
      body: `${READY}
rocketyard_kill_boss_objective.announce()
${YARD}.begin_boss()
sleep_until(${YARD}.boss_cleared())
rocketyard_kill_boss_objective.finish()`,
    },
    {
      name: "command_entrance_phase",
      region: "rocketyard",
      short: "track the Taken signal",
      comment: "the way into the King's Watch and through it. The two groups on the way come once a player is in the command centre. Done when a player reaches the end volume of the phase, at the lookout, or when both groups are dead, whichever is first (ours: so the wait cannot stall on the spot).",
      objectives: [],
      instances: [obj("hunt_taken_objective")],
      decls: [["location", "command"], ["player_trigger", "command_trigger"], ["trigger_volume", "end_volume"], ["player_trigger", "end_trigger"]],
      userImport: ["command_trigger.import_only_bind(command)"],
      encs: [ENTRANCE],
      body: `hunt_taken_objective.announce()
sleep_until(command_trigger.is_triggered() or ${ENTRANCE}.entered() or end_trigger.is_triggered())
${ENTRANCE}.begin_entrance()
sleep_until(end_trigger.is_triggered() or ${ENTRANCE}.entrance_cleared())
hunt_taken_objective.finish()`,
    },
    {
      name: "command_lookout_phase",
      region: "command",
      short: "destroy the Taken and the Echo, the end",
      outro: true,
      comment: "the command centre: a lure stands in the room, and the fight starts as a player comes near it (or after 60 s, ours: so the wait cannot stall on the spot). Four waves, then the Echo of Oryx (boss_squad). The mission is done with it. Not written: the wall and the quarantine volume.",
      objectives: [],
      instances: [obj("kill_shade_objective")],
      decls: [["object", "lure_object"], ["trigger_volume", "lure_volume"], ["player_trigger", "lure_trigger"]],
      encs: [COMMAND],
      body: `lure_object.create()
lure_object.set_device_position(0)
kill_shade_objective.announce()
lure_trigger.reset()
sleep_until_timeout(lure_trigger.is_triggered(), 60)  # ours: the party may be past the spot, or it is never reported
${COMMAND}.begin_echo()
lure_object.set_device_position(1)  # it leaves
sleep(3.5)  # the time King's Fall takes its lures away after
lure_object.delete_object()
sleep_until(${COMMAND}.echo_cleared())
kill_shade_objective.finish()
sleep(3)  # ours, as in other quests
set_activity_complete()`,
    },
  ],
  encounters: [
    {
      bundle: YARD,
      id: 0x3fdf251c,
      header: `${note} The Rocketyard (slice set 160): the prefab public_boss_encounter, then the follow-up squads with their turret, and a Taken effect with each. Nothing waits for the follow-up squads but their effect.`,
      extraDecls: [`${bossClass} public_boss_encounter`, `${FOLLOWUP[0]} followup_encounter`],
      body(e) {
        e.bools.push("boss_done = false");
        e.obj("taken_fx_objects");
        return `def begin_boss():
    sc_boss.wake()

script sc_boss():
    for fx in taken_fx_objects:
        fx.snap_device_position(0.9)
        fx.create()
    public_boss_encounter.place_all()
    sleep_until(public_boss_encounter.dead())
    taken_fx_objects[1].set_device_position(0)  # the one at Tsugoth's place
    sc_followup.wake()
    boss_done = true

script sc_followup():
    ${e.P("followup_turret_squad")}
    followup_encounter.place_all()
    sleep_until(followup_encounter.dead())
    taken_fx_objects[0].set_device_position(0)  # the one at theirs

def boss_cleared():
    return boss_done`;
      },
    },
    {
      bundle: ENTRANCE,
      id: 0x47a9fe94,
      header: `${note} The way through the command centre (slice set 32): encounter_a where the party comes in and encounter_b on the way to the lookout, placed together (ours: a party that runs past the first group still meets the second). Not written: the trooper helpers.`,
      body(e) {
        return `${sections(e, { entrance: [{ pw: [/^encounter_[ab]_/] }] })}

# The host makes a bundle active only for a slice set the client is in: this one answers that the party is here.
def entered():
    return encounter_a_primary_squads[0].area_entered()`;
      },
    },
    {
      bundle: COMMAND,
      id: 0x41a7d88d,
      header: `${note} The command centre (slice set 32). The waves come one after the other, the Echo with the last (ours). The Taken effect stands from the first wave until the Echo is dead. His entrance is the content's (echo.mjs). Not written: his teleport points, the reinforcement helpers.`,
      body(e) {
        e.obj("taken_fx_object", "shade_spawner_object");
        const comes = echoComes({ squad: "boss_squad", performance: "boss_performance", hopOn: "invulnerability_hop_on", filter: "invulnerability_filter" });
        comes.declare(e);
        e.decl("objective", "boss_objective");
        e.decl("squad_member", "boss_squad__boss");
        const fx = ["taken_fx_object.snap_device_position(0.9)", "taken_fx_object.create()", "shade_spawner_object.create()", "shade_spawner_object.set_device_position(0)"];
        return `${sections(e, { echo: [{ x: fx }, { pw: [/^wave_1_/] }, { pw: [/^wave_2_/] }, { pw: [/^wave_3_/] }, { x: [...comes.before, "boss_squad.set_objective(boss_objective)", 'boss_squad.set_task("phase_0")'] }, { p: ["boss_squad", /^wave_4_/] }, { x: [...comes.after, "sc_stages.wake()", "shade_spawner_object.set_device_position(1)"] }, { w: ["boss_squad"] }, { x: ["taken_fx_object.set_device_position(0)"] }] })}

# The content has four orders for him, phase_0 to phase_3 (names found by their hashes): he goes from one to the next as his health
# falls, where he kept to one place before. The quarters are ours.
script sc_stages():
    sleep_until_timeout(boss_squad__boss.is_alive(), 30)
    sleep_until(echo_done or boss_squad__boss.get_health_fraction() <= 0.75)
    boss_squad.set_task("phase_1")
    sleep_until(echo_done or boss_squad__boss.get_health_fraction() <= 0.5)
    boss_squad.set_task("phase_2")
    sleep_until(echo_done or boss_squad__boss.get_health_fraction() <= 0.25)
    boss_squad.set_task("phase_3")

${comes.script}`;
      },
    },
  ],
};
