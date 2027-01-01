#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Builds the script folder of Prison of Elders: Taken (world arena_goldfish, activity 336).
//   D1_BUNDLES_DIR=<export> node tools/arena-gen/taken.mjs     (or the export folder as the first argument)
//
// The world is the Prison of Elders' again (arena_champion): the same rows by the same names, but for its own phases, and every squad is of
// the Taken. So a round runs as level 28 of that one does (build.mjs, steps.mjs, rotation.mjs: the doors, the way in and out, the waves, the
// three twists, a boss and his film), with the waves and adds the captures of that arena show for each faction (levels.mjs), as far as this world has the squads.
//
// The activity names no rounds: its option list in the client is the one of the Prison of Elders without a level (335), which has no
// factions, twists or bosses in it, as the lists of the weekly levels do. So it draws them, and how is ours: four rounds, one of each faction in
// some order, the second to the fourth each with another twist, and then the Taken boss of a faction. No capture shows this activity.
import { fileURLToPath } from "node:url";
import path from "node:path";
import { bundleKit, className, hasMembers, slotMode, waitClass, waitedSquads } from "../strike-gen/carry.mjs";
import { Enc, HDR, OUT, World, armedHelpers, comment, objectiveClass, write } from "../strike-gen/lib.mjs";
import { OURS, squadTask } from "./build.mjs";
import { LEVELS } from "./levels.mjs";
import { room, transfer } from "./rotation.mjs";
import { DEFEND, DESTROY, VIP } from "./steps.mjs";

export const WORLD = "arena_goldfish";
export const REGION = "prison";
export const PHASES = ["phase_prison_goldfish_intro", "phase_prison_goldfish_main", "phase_prison_goldfish_treasure_room"];
// By the number of the field door each bundle has (field_<n>_door_object).
export const FACTIONS = { 1: "fallen", 2: "vex", 3: "hive", 4: "cabal" };
export const BUNDLE = { sequences: 0x272e6466, fallen: 0x01dba388, vex: 0x3dd12213, hive: 0xb863918c, cabal: 0x101da93b };
export const BOSS = { fallen: "sq_boss", vex: "sq_boss_1", hive: "sq_boss", cabal: "sq_boss" };
export const TWISTS = { 1: "destroy", 2: "defend", 3: "vip" };
export const ROUNDS = 5;
const TWIST_ROW = {
  destroy: { hive: "hive_destroy", vex: "vex_destroy_objects_twist", cabal: "cabal_destroy_objects_twist", fallen: "fallen_destroy_objects" },
  defend: Object.fromEntries(Object.values(FACTIONS).map((f) => [f, `twist_disarm_${f}`])),
  vip: Object.fromEntries(Object.values(FACTIONS).map((f) => [f, `twist_vip_${f}`])),
};
// What this world has besides: Taken Thrall and the Acolytes' Eyes, in the second and third wave and with the boss (ours).
const TAKEN_ONLY = { hive: [["shadow_thrall_squads[0]", "shadow_thrall_squads[1]"], ["acolyte_turret_squads[0]", "acolyte_turret_squads[1]"]], vex: [["acolyte_turret_squads[0]"], ["acolyte_turret_squads[1]", "acolyte_turret_squads[2]"]], cabal: [[], []], fallen: [[], []] };
// No captured level has a Hive boss: his adds are ours.
const HIVE_ADDS = ["thrall_squads[0]", "thrall_squads[1]", "thrall_squads[2]", "acolyte_squads[0]", "acolyte_squads[1]", "knight_squads[0]", "knight_squads[1]", "wizard_squads[0]", "shadow_thrall_squads[0]", "shadow_thrall_squads[1]"];
const AFTER_FILM = "0x9d133494"; // the behaviour the captures of the Prison of Elders give a boss once his film is over; no name found

const hex = (n) => `0x${(n >>> 0).toString(16).padStart(8, "0")}`;
const ind = (lines, n = 4) => lines.map((l) => (l ? " ".repeat(n) + l : l)).join("\n");
const head = (file, text) => `${HDR.trim()}\n#\n# es\\${file.replaceAll("/", "\\")}\n#\n${comment(text)}\n`;
const def = (name, lines) => `def ${name}:\n${ind(lines)}`;
const chain = (name, cases) => cases.flatMap(([n, lines]) => [`if ${name} == ${n}:`, ...lines.map((l) => `    ${l}`)]);
const base = (ref) => ref.replace(/\[\d+\]$/, "");
const C = (suffix) => `${WORLD}_${suffix}`;

// The first captured round of this faction with waves, and its first boss, in the squads the bundle has here.
function captured(fac, rows) {
  const here = (refs) => refs.filter((ref) => rows.has(ref));
  const rounds = LEVELS.flatMap((l) => l.rounds).filter((r) => r.faction === fac);
  const fight = rounds.find((r) => r.waves);
  return {
    pre: here(fight.pre ?? []),
    waves: fight.waves.map((w, k) => here([...w, ...(k ? TAKEN_ONLY[fac][k - 1] : [])])),
    adds: here(rounds.find((r) => r.boss)?.boss.adds ?? HIVE_ADDS),
  };
}

function faction(world, fac, classes) {
  const e = new Enc(world, BUNDLE[fac]);
  const { pre, waves, adds } = captured(fac, e.rows);
  const boss = BOSS[fac], vip = `vip_${fac}_major`, film = `${fac}_intro`;
  const field = [...e.rows.byName.keys()].find((n) => /^field_\d_door_object$/.test(n));
  if (FACTIONS[field?.match(/\d/)?.[0]] !== fac) throw new Error(`${fac}: its field door is ${field}`);
  if (waves.some((w) => !w.length) || !adds.length || !e.rows.has(boss) || !e.rows.has(vip) || !e.rows.has(film) || !e.rows.has("wardens_gift.o_wardens_gift")) throw new Error(`${fac}: a wave, the boss, the VIP, the film or the gift is not here`);
  const door = `${fac}_door`;
  e.obj(field, door);
  e.decl("sequence", "seq_fade_in");
  e.decl("sequence", "seq_roar");
  const all = [...pre, ...waves.flat(), ...adds, boss, vip];
  for (const ref of new Set(all.map(base))) e.decl("squad", ref);
  e.bools.push("twist_over = false", "adds_due = false");
  const list = (refs) => `[${refs.join(", ")}]`;
  const down = (refs) => `squads_dead(${list(refs)}, [])`;
  const twist = Object.fromEntries(Object.values(TWISTS).map((t) => [t, TWIST_ROW[t][fac]]));
  const run = (t, lines) => `script sc_${t}():\n${ind([...lines, `${twist[t]}.finish()`, "twist_over = true"])}`;
  const body = [
    room(fac, field, WORLD).replaceAll("# recorded", "# recorded in the Prison of Elders"),
    def("early()", pre.length ? [`place_group(${list(pre)})`] : ["pass  # no lone sniper of this faction here"]),
    def("wave(n)", chain("n", waves.map((w, k) => [k + 1, [...(k === 1 ? ["seq_roar.start()"] : []), `place_group(${list(w)})`]]))),
    def("wave_down(n)", [...chain("n", waves.map((w, k) => [k + 1, [`return ${down(w)}`]])), "return true"]),
    def("twist_begin(which)", ["twist_over = false", ...chain("which", Object.entries(TWISTS).map(([n, t]) => [n, [`sc_${t}.restart()`]]))]),
    def("twist_done()", ["return twist_over"]),
    run("destroy", [`${twist.destroy}.begin()`]),
    run("defend", [`${twist.defend}.begin()`]),
    run("vip", [`place_group([${vip}])`, `${twist.vip}.run(${vip})`, `sleep_until(${down([vip])})`]),
    def("start_film()", ["adds_due = false", `${film}.play()`, "adds_timer.restart()"]),
    `script adds_timer():\n${ind([`sleep(${OURS.addsAfterCue})`, "adds_due = true"])}`,
    def("film_over()", [`return ${film}.done()`]),
    def("adds_time()", ["return adds_due"]),
    def("place_boss()", [`place_group([${boss}])`]),
    def("hold_boss()", [`${boss}.activate_temperament("temper_freeze")`]),
    def("free_boss()", [`${boss}.deactivate_temperament("temper_freeze")`, `${boss}.activate_temperament("${AFTER_FILM}")`, "seq_fade_in.start()"]),
    def("boss_down()", [`return ${down([boss])}`]),
    def("bring_adds()", [`place_group(${list(adds)})`]),
    def("adds_down()", [`return ${down(adds)}`]),
    def("kill_adds()", adds.map((a) => `${a}.kill()`)),
  ].join("\n\n");
  const slots = waitedSquads(body, e.rows.arrays).filter((n) => e.rows.has(n)).map((ref) => ({ ref, row: e.rows.byName.get(ref) })).filter((x) => hasMembers(x.row))
    .map((x) => ({ ...x, ...slotMode(x, new Set([boss]), [boss]) }));
  const kit = bundleKit(WORLD, slots);
  classes.set(className(WORLD), waitClass(WORLD));
  const objective = e.objective();
  const usual = squadTask("", objective.tasks);
  const own = [...new Set(all)].map((ref) => [ref, squadTask(ref, objective.tasks)]).filter(([, task]) => task !== usual);
  if (!usual) throw new Error(`${fac}: no orders for its squads`);
  const arm = `def arm_squad(sq):\n    sq.set_objective(${objective.name})\n`;
  const orders = [`${objective.name}.add_squad(sq)`, ...own.flatMap(([ref, task]) => [`if sq == ${ref}:`, `    sq.set_task("${task}")`, "    return"]), `sq.set_task("${usual}")`];
  // A squad comes in more than one round: placed again as it is, it says nothing new to the game and nobody comes, so it is taken away first.
  const again = arm.replace("\n", "\n    if sq.was_reported_alive():\n        sq.remove()  # it comes again: place() alone brings nobody a second time\n");
  const helpers = armedHelpers(objective, false, kit).replace(arm, `${again}${ind(orders)}\n`);
  if (!helpers.includes("set_task(")) throw new Error(`${fac}: the orders found no place`);
  return `${head(`${WORLD}/${WORLD}/${C(fac)}.es`, `The ${fac} of Prison of Elders: Taken, in the bundle ${hex(BUNDLE[fac])} (slice set 8; no name found for it): three waves, the three twists, the boss with his film and his adds. Rows: all of them, by the names they have in the Prison of Elders. The waves and adds are those a captured level of that arena has for this faction${fac === "hive" ? " (the boss's adds are ours: no captured level has a Hive boss)" : ""}, as far as the squads are here${TAKEN_ONLY[fac].flat().length ? "; the squads only this world has come with the later waves (ours)" : ""}. Each squad's wait is the shared rule of carry.mjs (${className(WORLD)}.esu); a boss is never given up on. Not written: the blights (pf_blight, whose squads the export has no members for), the area effect (ho_${fac}area), the performance (boss_machine), the mines and the squad groups.`)}
@activity_bundle(${hex(BUNDLE[fac])})
${e.emitDecls([...Object.entries(twist).map(([t, row]) => `${C(t)} ${row}`), `${C("cutscene")} ${film}`, kit.decls])}

${helpers}

${body}
`;
}

// The lines, and what a hard wipe must not forget: this script has no thread and writes no row of its own, so the reset leaves it alone.
function sequences(world) {
  const e = new Enc(world, BUNDLE.sequences);
  const names = ["seq_welcome", ...[1, 2, 3, 4].map((n) => `seq_round_${n}`), "seq_round_final", "seq_round_end", "seq_salutation", "seq_airlock", "seq_victory", "seq_treasure_room", "seq_success",
    ...Object.values(TWISTS).map((t) => `seq_${t}_twist`), ...Object.values(FACTIONS).flatMap((f) => [`seq_${f}`, `seq_wave_start_${f}`, `seq_${f}_boss`])];
  names.forEach((n) => e.decl("sequence", n));
  const by = (table, of) => chain("which", Object.entries(table).map(([n, x]) => [n, [`${of(x)}.start()`]]));
  const line = (call, seq) => def(call, [`${seq}.start()`, `sleep_until_timeout(${seq}.is_done(), 30)  # open value: ours`]);
  return `${head(`${WORLD}/${WORLD}/${C("sequences")}.es`, `The lines of Prison of Elders: Taken, in the bundle ${hex(BUNDLE.sequences)} (no name found for it), and what a run has drawn: the faction of each round (1 fallen, 2 vex, 3 hive, 4 cabal), the twists of the second to the fourth (1 destroy, 2 defend, 3 vip) and the boss's. The client's option list for this activity names none of it, so the draw is ours: each faction once, each twist once, any boss.`)}
@activity_bundle(${hex(BUNDLE.sequences)})
int first = -1
int step = 1
int first_twist = 0
int twist_step = 1
int boss_of = 1
int round_at = 0
${e.emitDecls()}

def begin():
    if first >= 0:
        return
    first = mathlib.random_int_inclusive(0, 3)
    step = 1 + 2 * mathlib.random_int_inclusive(0, 1)
    first_twist = mathlib.random_int_inclusive(0, 2)
    twist_step = mathlib.random_int_inclusive(1, 2)
    boss_of = mathlib.random_int_inclusive(1, 4)

# The round the party was last in: a hard wipe starts it again.
def entered():
    return round_at

def enter(round):
    round_at = round

# every player's experience and reputation for the round that ends, as in the Prison of Elders
def pay_round():
    seq_round_end.round_won(round_at)

def faction(round):
    if round == ${ROUNDS}:
        return boss_of
    return (first + step * round) % 4 + 1

# 0: none, in the first round and the boss's
def twist(round):
    if round == 1 or round == ${ROUNDS}:
        return 0
    return (first_twist + twist_step * round) % 3 + 1

${def("say_faction(which)", by(FACTIONS, (f) => `seq_${f}`).concat("sleep(5)  # their length, as the rows have it"))}

${def("say_wave_start(which)", by(FACTIONS, (f) => `seq_wave_start_${f}`))}

${def("say_boss(which)", by(FACTIONS, (f) => `seq_${f}_boss`))}

${def("say_twist(which)", by(TWISTS, (t) => `seq_${t}_twist`))}

${def("say_success()", ["seq_success.start()"])}

${def("say_treasure_room()", ["seq_treasure_room.start()"])}

${def("play_round(round)", [...[1, 2, 3, 4].flatMap((n) => [`if round == ${n}:`, `    seq_round_${n}.start()`]), `if round == ${ROUNDS}:`, "    seq_round_final.start()", "sleep(4.5)  # the longest of them, as the rows have it"])}

${def("say_airlock()", ["seq_airlock.start()"])}

${def("say_round_end()", ["seq_round_end.start()"])}

${def("round_end_said()", ["return seq_round_end.is_done()"])}

${["welcome", "salutation", "victory"].map((n) => line(`play_${n}()`, `seq_${n}`)).join("\n\n")}
`;
}

function rounds(objective, counted) {
  const SEQ = C("sequences");
  const each = (call, ret) => [...Object.entries(FACTIONS).flatMap(([n, f]) => [`if f == ${n}:`, `    ${ret}${C(f)}.${call}`]), ...(ret ? ["return true"] : [])];
  const asks = new Set(["wave_down", "twist_done", "film_over", "adds_time", "boss_down", "adds_down"]);
  const calls = [["open_field", "boss"], ["clear_way"], ["enter_field"], ["open_hatch"], ["clear_hatch"], ["give_gift"], ["return_door"], ["close_field"], ["early"], ["wave", "n"], ["wave_down", "n"], ["twist_begin", "which"], ["twist_done"], ["start_film"], ["film_over"], ["adds_time"],
    ["place_boss"], ["hold_boss"], ["free_boss"], ["boss_down"], ["bring_adds"], ["adds_down"], ["kill_adds"]];
  const dispatch = calls.map(([op, arg]) => def(`${op}(f${arg ? `, ${arg}` : ""})`, each(`${op}(${arg ?? ""})`, asks.has(op) ? "return " : ""))).join("\n\n");
  const list = Array.from({ length: ROUNDS }, (_, i) => `round_${i + 1}_objective`);
  return `${head(`${WORLD}/${WORLD}/${C("mission2")}.esp`, `Phase 2, ${PHASES[1]}: the ${ROUNDS} rounds and the last airlock, one after the other as in the Prison of Elders. A round of a faction: its objective, which counts the waves, its lines, Variks' Servitor out of the way, the door, everybody inside, wave 1, then wave 2 with the round's twist, then wave 3 with Variks' gift, its pay, and the way back to the airlock. The last is a Taken boss: his film once everybody is inside, he held still until it is over, his adds, killed as he falls. What a round has the sequences script drew; it also knows the round the party is in, which a hard wipe starts again. Who is not inside 30 s after a door opened is brought in, as in level 28 (rotation.mjs). The waits are those of the Prison of Elders (build.mjs, OURS; steps.mjs), so ours or measured there. Not written: the sixth round's objective and the bonus round's line (nothing says when there is one), the skulls (script_skulls), o_taken_fx, the music (the row music, type 11) and the kill volumes.`)}
@hard_wipe()
${list.map((o, i) => `${i === ROUNDS - 1 ? objective.cls : counted.cls} ${o}`).join("\n")}
${objective.cls} airlock_objective
nav_point airlock_nav_point
trigger_volume airlock_trigger_volume
player_monitor airlock_player_monitor bind(airlock_trigger_volume)
object_filter of_center_teleport
hop_on ho_center_teleport
trigger_volume field_spawn_override_volume
trigger_group field_spawn_override_volume_toggle bind(field_spawn_override_volume)
${[...Object.values(FACTIONS), "sequences"].map((f) => `encounter_handle ${C(f)}`).join("\n")}

script init(): pass

script complete(): pass

def objectives():
    return [${list.join(", ")}]

def waves_done(n):
${ind(list.slice(0, -1).flatMap((o, i) => [`if ${SEQ}.entered() == ${i + 1}:`, `    ${o}.count(n)`]))}

${dispatch}

def airlock():
    airlock_objective.announce()
    airlock_objective._player_objective.nav_point_activate(airlock_nav_point)  # ours: by the row's name
    ${SEQ}.say_airlock()
${transfer("airlock_player_monitor", "airlock_trigger_volume", "of_center_teleport", "ho_center_teleport")}
    airlock_objective._player_objective.nav_point_clear()
    airlock_objective.finish()

def waves(f, twist):
    sleep(${OURS.preAfterCue})
    early(f)
    sleep(${OURS.wave1AfterCue - OURS.preAfterCue})
    wave(f, 1)
    sleep_until(wave_down(f, 1))
    waves_done(1)
    ${SEQ}.say_wave_start(f)
    sleep(${OURS.wave2AfterStart})
    wave(f, 2)
    if twist > 0:
        ${SEQ}.say_twist(twist)
        twist_begin(f, twist)
        sleep_until(twist_done(f))
        ${SEQ}.say_success()
    sleep_until(wave_down(f, 2))
    waves_done(2)
    wave(f, 3)
    give_gift(f)
    sleep_until(wave_down(f, 3))
    waves_done(3)

def boss_fight(f):
    start_film(f)
    ${SEQ}.say_boss(f)
    open_hatch(f)
    sleep(${OURS.bossAfterCue})
    place_boss(f)
    sleep(${OURS.freezeAfterBoss})
    hold_boss(f)
    sleep_until_timeout(film_over(f), ${OURS.filmLimit})  # open value: ours, for a client that never reports it over
    sleep(${OURS.afterFilm})  # ours: a game the film is stopped for fades to black first
    free_boss(f)
    clear_hatch(f)
    sleep_until(adds_time(f))
    bring_adds(f)
    sleep_until(boss_down(f))
    kill_adds(f)
    sleep_until_timeout(adds_down(f), 120)  # open value: ours, for a kill() that does not reach the client
    sleep(0.8)  # ours

def play_round(round):
    f = ${SEQ}.faction(round)
    last = round == ${ROUNDS}
    fresh = ${SEQ}.entered() < round
    ${SEQ}.enter(round)
    objectives()[round - 1].announce()
    if round == 1:
        insertion_point()
    sleep(${OURS.roundSeqAfter})  # open value: ours
    if round == 1 and fresh:
        ${SEQ}.play_welcome()
    open_field(f, last)
    ${SEQ}.play_round(round)
    if not last:
        ${SEQ}.say_faction(f)
        ${SEQ}.play_salutation()
        clear_way(f)
        sleep(${OURS.doorBeforeCue})  # open value: ours
    else:
        clear_way(f)
    enter_field(f)
    if last:
        boss_fight(f)
    else:
        waves(f, ${SEQ}.twist(round))
    objectives()[round - 1].finish()
    return_door(f)
    ${SEQ}.say_round_end()
    ${SEQ}.pay_round()
    sleep_until_timeout(${SEQ}.round_end_said(), 30)  # open value: ours
    airlock()
    close_field(f)

script main():
    field_spawn_override_volume_toggle.deactivate()
    # the intro ran in pregame: the rounds run active, and going active spawns the party
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.active)
${Object.values(FACTIONS).map((f) => `    ${C(f)}.world_up()`).join("\n")}
    ${SEQ}.begin()
    round = ${SEQ}.entered()
    if round < 1:
        round = 1
    while round <= ${ROUNDS}:
        play_round(round)
        round = round + 1
    ${SEQ}.play_victory()
`;
}

export function build() {
  const world = new World(WORLD);
  const root = `${OUT}/${WORLD}/es/${WORLD}`;
  const classes = new Map();
  const objective = objectiveClass(WORLD, { inc: true, comp: true });
  classes.set(objective.cls, objective.text);
  const counted = objectiveClass(WORLD, { inc: true, comp: true, count: 3 });
  classes.set(counted.cls, counted.text);
  classes.set(C("gift"), `${head(`${WORLD}/${C("gift")}.esu`, "Variks' gift (row wardens_gift.o_wardens_gift): the crate he leaves with a room's last wave, as in the Prison of Elders. Our name for the class.")}
object o_wardens_gift

def give():
    o_wardens_gift.create()

def take_away():
    o_wardens_gift.delete_object()
`);
  classes.set(C("cutscene"), `${head(`${WORLD}/${C("cutscene")}.esu`, "A cinematic as the bundle keeps it (row <group>._cinematic). Plays for the party and is done once every player has watched or skipped it. Our name for the class.")}
cinematic _cinematic

def play():
    _cinematic.start()

def done():
    return _cinematic.is_done()
`);
  const twist = (name, what, text) => classes.set(C(name), `${head(`${WORLD}/${C(name)}.esu`, `${what} As in the Prison of Elders (steps.mjs). Our name for the class.`)}${text}`);
  twist("destroy", "The destroy twist (rows <instance>._player_objective, ._incoming_sequence, ._completion_sequence, ._objects[0..5]): two passes of three objects, one at a time; each pass counts its own objective.", DESTROY);
  twist("defend", "The defend twist (rows twist_disarm_<faction>._player_objective, .o_twist_disarm_a..c, .o_capture_radius_a..c): one mine at a time, each disarmed before the next comes; the objective counts them.", `
player_objective _player_objective
${["a", "b", "c"].map((x) => `object o_twist_disarm_${x}\nobject o_capture_radius_${x}`).join("\n")}
${DEFEND}`);
  twist("vip", "The vip twist (rows twist_vip_<faction>._player_objective_vip, .o_vip_target_c, .o_capture_radius_c, ._ai_objective_c): after the VIP is placed, the objective and the target come and the VIP is given the twist's AI objective; it ends when the VIP falls.", VIP);
  const files = Object.fromEntries(Object.values(FACTIONS).map((f) => [`${C(f)}.es`, faction(world, f, classes)]));
  files[`${C("sequences")}.es`] = sequences(world);
  files[`${C("mission1")}.esp`] = `${head(`${WORLD}/${WORLD}/${C("mission1")}.esp`, `Phase 1, ${PHASES[0]}: the opening film, once the party is ready, still in pregame: going active first spawns the party, the film then fades the screen out and nothing in this one-area world lifts the fade (seen in the Prison of Elders). Done once every player has watched or skipped it, or after 180 s (ours). Not written: taken_intro, an object of the film's phase.`)}
${C("cutscene")} intro

script init(): pass

script complete(): pass

script main():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    intro.play()
    sleep_until_timeout(intro.done(), 180)  # open value: ours, for a client that never reports it done
`;
  files[`${C("mission2")}.esp`] = rounds(objective, counted);
  files[`${C("mission3")}.esp`] = `${head(`${WORLD}/${WORLD}/${C("mission3")}.esp`, `Phase 3, ${PHASES[2]}: the treasure room, as in the Prison of Elders: its floor door opens, the chests are there, and the room ends when a player stands in it or uses the chest (ours, a stand-in); the activity is then complete. Not written: ending_volume_toggle, a volume no recording of this world has switched on.`)}
${objective.cls} treasure_room
object o_chest
object o_chest_1
object o_chest_2
object o_chest_controller
object lighting_controller
object floor_door_object
trigger_volume tv_treasure_room
player_monitor pm_treasure_room bind(tv_treasure_room)
interactable chest_use
encounter_handle ${C("sequences")}

script init(): pass

script complete():
    c_lifetime_script_utilities.get_lifetime_sensor().end_game(30)  # as in the Prison of Elders

def user_import():
    chest_use.import_only_bind(o_chest)

script main():
    lighting_controller.create()
    lighting_controller.set_device_position(1)
    o_chest_controller.create()
    o_chest_controller.set_device_position(1)
    floor_door_object.create()
    treasure_room.announce()
    sleep(3.6)
    floor_door_object.set_device_position(1)
    o_chest.create()
    o_chest_1.create()
    o_chest_2.create()
    chest_use.enable_all_players()
    ${C("sequences")}.say_treasure_room()
    sleep_until(pm_treasure_room.test_any_inside() or chest_use.is_active())  # ours: a stand-in for what completes the treasure room
    treasure_room.finish()
    sleep(3)
    set_activity_complete()
`;
  for (const [name, text] of Object.entries(files)) write(`${root}/${WORLD}/${name}`, text);
  for (const [cls, text] of classes) write(`${root}/${cls}.esu`, text);
  write(`${root}/${WORLD}.es`, `${head(`${WORLD}/${WORLD}.es`, `Prison of Elders: Taken (world ${WORLD}; activity 336). The root declares the three phase rows of its bundle (${WORLD}: the FNV-1 of that name is the bundle's group id) in the order they are played, and each phase is the mission file beside it: the opening film, the ${ROUNDS} rounds, the treasure room. The start is the prison region, slice set 8. Authored for this project from the rows of the content export and the Prison of Elders' played level; no capture shows this activity. It is not Bungie's script (see the README).`)}
@activity_bundle("${WORLD}")
@activity("${WORLD}")
@start_slice("${REGION}", "${PHASES[0]}")
${PHASES.map((p) => `@phase("${p}", "${REGION}")`).join("\n")}

${PHASES.map((p, i) => `${C(`mission${i + 1}`)} ${p}`).join("\n")}

@startup()
script ss_${WORLD}():
    print("script startup")
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)
`);
  write(`${OUT}/${WORLD}/README.md`, `<!-- SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project -->
<!-- SPDX-License-Identifier: GPL-2.0-or-later -->
# ${WORLD}

Prison of Elders: Taken (336): four rounds, a Taken boss and the treasure room. Generated by \`tools/script-host/tools/arena-gen/taken.mjs\`; a hand
edit is lost on the next run. It is not Bungie's script. Replayed offline only so far.

| What | From |
|---|---|
| The phases, the doors, the twists, the squads (all of the Taken), the four bosses, the lines | the rows; the same names as in the Prison of Elders (\`arena_champion\`), the same arena |
| Which squads make up a wave, and a boss's adds | the captured levels of the Prison of Elders, as far as the squads are here; the Hive boss's adds and where the squads only this world has come in are ours |
| The doors, the airlock, who is late being brought in, Variks' Servitor and gift, the wave counter, the pay, the film and the boss held still, the twists, every wait | as in level 28 of the Prison of Elders (\`build.mjs\`, \`steps.mjs\`, \`rotation.mjs\`) |
| Which faction, twist and boss a round has | ours: drawn, each faction once, each twist once, any of the four bosses. The client's option list for this activity (the one of 335 as well) names none |

Not written: the sixth round's objective and the bonus round's line, the skulls, the blights (\`pf_blight\`), the area effects (\`ho_*area\`), the boss's
performance, the music.
`);
  return { world: WORLD, files: Object.keys(files).length + classes.size + 1 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(build()));
