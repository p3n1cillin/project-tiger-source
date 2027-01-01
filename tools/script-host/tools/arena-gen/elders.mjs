#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Builds the script folder of the Challenge of the Elders (world arena_angelfish, activities 337 and 338).
//   D1_BUNDLES_DIR=<export> node tools/arena-gen/elders.mjs     (or the export folder as the first argument)
//
// What comes from the content: the three rounds (one phase each), which faction and boss a week has in each (elder-weeks.tsv), the
// squads of each boss (their rows carry his number), the lines, the films, the doors. The doors, the film with its boss held still and the
// airlock work as in the Prison of Elders (build.mjs, steps.mjs), whose arena this is and whose level 28 was played to its end. No capture
// shows this activity: the order inside a round and every number in OURS is ours.
import { fileURLToPath } from "node:url";
import path from "node:path";
import { bundleKit, className, hasMembers, slotMode, waitClass, waitedSquads } from "../strike-gen/carry.mjs";
import { Enc, HDR, OUT, World, armedHelpers, comment, objectiveClass, write } from "../strike-gen/lib.mjs";
import { squadTask } from "./build.mjs";
import { weeks } from "./elder-weeks.mjs";

export const WORLD = "arena_angelfish";
export const REGION = "prison";
export const PHASES = ["phase_prison_angelfish_intro", ...[1, 2, 3].map((n) => `phase_prison_angelfish_round${n}`)];
// By number, as the week's list has them: each bundle's field door carries its faction's number.
export const FACTIONS = { 1: "fallen", 2: "vex", 3: "hive", 4: "cabal" };
export const BUNDLE = { sequences: 0xc21d6035, fallen: 0x5636f5a1, vex: 0x4ef583cc, hive: 0x2df6c231, cabal: 0xc30f23ec };
export const BOSSES = [1, 2, 3, 4, 5, 6];
export const OURS = {
  roundSeqAfter: 8.2, // s after the round's objective: its opening line, as in the Prison of Elders
  doorBeforeCue: 7, // s after the salutation: the way into the field opens, as there
  bossAfterFilm: 4.5, // s after the film's start: the boss is placed, as there
  freezeAfterBoss: 3.1, // s later he is held still until the film is over, as there
  filmLimit: 60, // s: the longest a film is waited for when the client never reports it over, as there
  afterFilm: 1, // s between the film's end and the fade-in, as there
  introLimit: 180, // s: the same for the opening film
  addsAgain: 4, // s after a boss's squads are dead: they come again, for as long as he stands
};
const AFTER_FILM = "0x9d133494"; // the behaviour the captures of the Prison of Elders give a boss once his film is over; no name found

const hex = (n) => `0x${(n >>> 0).toString(16).padStart(8, "0")}`;
const ind = (lines, n = 4) => lines.map((l) => (l ? " ".repeat(n) + l : l)).join("\n");
const head = (file, text) => `${HDR.trim()}\n#\n# es\\${file.replaceAll("/", "\\")}\n#\n${comment(text)}\n`;
const chain = (name, of) => BOSSES.flatMap((n) => [`if ${name} == ${n}:`, ...of(n).map((l) => `    ${l}`)]);
const C = (suffix) => `${WORLD}_${suffix}`;

// One faction's script: the six bosses with their squads.
function faction(world, fac, classes) {
  const e = new Enc(world, BUNDLE[fac]);
  const adds = (n) => e.rows.bases(1).filter((b) => b.endsWith(`_squads_${n}`));
  const all = BOSSES.flatMap(adds);
  if (all.length % BOSSES.length || !all.length) throw new Error(`${fac}: ${all}`);
  const field = [...e.rows.byName.keys()].find((n) => /^field_\d_door_object$/.test(n));
  if (FACTIONS[field?.match(/\d/)?.[0]] !== fac) throw new Error(`${fac}: its field door is ${field}`);
  const door = `${fac}_door`, dome = `${fac}_dome`, exits = [2, 3, 4, 5].map((n) => `teleport_${n}`);
  e.obj(field, door, dome, ...exits);
  e.decl("sequence", "seq_fade_in");
  e.decl("sequence", "seq_roar");
  for (const n of BOSSES) e.decl("squad", `sq_boss_${n}`);
  all.forEach((a) => e.decl("squad", a));
  e.bools.push("over = true");
  const film = `${fac}_intro`;
  if (!e.rows.has(film)) throw new Error(`${fac}: no film`);
  const list = (n) => `[], [${adds(n).join(", ")}]`;
  const def = (name, lines) => `def ${name}:\n${ind(lines)}`;
  const body = [
    def("world_up()", [field, door, dome, ...exits].flatMap((o) => [`if not ${o}.is_alive():`, `    ${o}.create()`])),
    def("round_start()", [`${field}.set_device_position(1)`, `${dome}.set_device_position(0)`]),
    def("open_door()", [`${field}.set_device_position(1)`, "door_pulse.wake()"]),
    `script door_pulse():  # ours: 2 s after the step, open 23 s, as a boss round of the Prison of Elders\n${ind(["sleep(2)", `${door}.set_device_position(1)`, "sleep(23)", `${door}.set_device_position(0)`])}`,
    def("start_film()", [`${film}.play()`, `${dome}.set_device_position(1)`]),
    def("film_over()", [`return ${film}.done()`]),
    def("place_boss(n)", chain("n", (n) => [`place_group([sq_boss_${n}])`])),
    def("hold_boss(n)", chain("n", (n) => [`sq_boss_${n}.activate_temperament("temper_freeze")`])),
    def("free_boss(n)", chain("n", (n) => [`sq_boss_${n}.deactivate_temperament("temper_freeze")`, `sq_boss_${n}.activate_temperament("${AFTER_FILM}")`])),
    def("fade_in()", ["seq_fade_in.start()"]),
    def("boss_down(n)", [...chain("n", (n) => [`return squads_dead([sq_boss_${n}], [])`]), "return true"]),
    def("bring_squads(groups)", ["for group in groups:", "    for sq in group:", "        arm_squad(sq)", "        carry_mark(sq)", "        sq.respawn()  # the first time as place(): nothing of it stands yet"]),
    def("bring_adds(n)", chain("n", (n) => [`bring_squads([${adds(n).join(", ")}])`])),
    def("adds_down(n)", [...chain("n", (n) => [`return squads_dead(${list(n)})`]), "return true"]),
    def("kill_adds(n)", chain("n", (n) => adds(n).flatMap((a) => [`for sq in ${a}:`, "    sq.kill()"]))),
    "# Ours: a boss's squads come again once they are all dead, until he falls.\n" + def("start_fight(n)", ["fighting = n", "over = false", "seq_roar.start()", "sc_fight.restart()"]),
    `script sc_fight():\n${ind(["while not over:", "    bring_adds(fighting)", "    sleep_until(over or adds_down(fighting))", `    sleep(${OURS.addsAgain})`])}`,
    def("end_fight(n)", ["over = true", "kill_adds(n)", ...exits.map((o) => `${o}.create()`)]),
    def("round_end()", [`${door}.set_device_position(1)`]),
    def("airlock_close()", [`${door}.set_device_position(0)`, "sleep(1.8)", `${field}.set_device_position(0)`]),
  ].join("\n\n");
  const named = BOSSES.map((n) => `sq_boss_${n}`);
  const finals = new Set(weeks().map((w) => `sq_boss_${w.bosses[2]}`)); // the last round's
  const slots = waitedSquads(body, e.rows.arrays).map((ref) => ({ ref, row: e.rows.byName.get(ref) })).filter((x) => hasMembers(x.row))
    .map((x) => ({ ...x, ...slotMode(x, finals, named) }));
  const kit = bundleKit(WORLD, slots);
  classes.set(className(WORLD), waitClass(WORLD));
  const objective = e.objective();
  const task = { boss: squadTask("sq_boss", objective.tasks), adds: squadTask("", objective.tasks) };
  if (!task.boss || !task.adds) throw new Error(`${fac}: no orders for its squads`);
  const arm = `def arm_squad(sq):\n    sq.set_objective(${objective.name})\n`;
  const helpers = armedHelpers(objective, false, kit).replace(arm, `${arm}    ${task.boss === task.adds ? `sq.set_task("${task.adds}")` : `if ${named.map((b) => `sq == ${b}`).join(" or ")}:\n        sq.set_task("${task.boss}")\n    else:\n        sq.set_task("${task.adds}")`}\n`);
  if (!helpers.includes("set_task(")) throw new Error(`${fac}: the orders found no place`);
  return `${head(`${WORLD}/${WORLD}/${C(fac)}.es`, `The ${fac} bosses of the Challenge of the Elders, in the bundle ${hex(BUNDLE[fac])} (slice set 8; no name found for it). A week names one by his number, 1 to 6: his squad sq_boss_<n> and the squads that carry his number. The rows hold two bosses, one for the odd numbers and one for the even. Ours: the squads with his number are placed together once his film is over and again ${OURS.addsAgain} s after they are all dead, until he falls; their orders, by their names. Each squad's wait is the shared rule of carry.mjs (${className(WORLD)}.esu); a boss is never given up on. Not written: the blights of the Taken bosses (pf_blight, whose squads the export has no members for; bm_left and bm_right, the Hive's blight mines), the hop-ons (ho_teleport_${fac}, ho_${fac}area and the cabal's shields), the performances (boss_machine), the warden, the door blocks and the squad groups.`)}
@activity_bundle(${hex(BUNDLE[fac])})
${e.emitDecls([`int fighting = 0  # the boss whose squads come`, `${C("cutscene")} ${film}`, kit.decls])}

${helpers}

${body}
`;
}

// The lines, and what a hard wipe must not forget: this script has no thread and writes no row of its own, so the reset leaves it alone.
function sequences(world) {
  const e = new Enc(world, BUNDLE.sequences);
  const names = ["seq_welcome", "seq_round_1", "seq_round_2", "seq_round_final", "seq_salutation", "seq_airlock", "seq_round_end", "seq_victory",
    ...Object.values(FACTIONS).flatMap((f) => [`seq_${f}_boss`, `seq_${f}_taken_boss`])];
  names.forEach((n) => e.decl("sequence", n));
  const table = weeks();
  const pick = (of) => ind([...table.flatMap((w) => [`if week == ${w.week}:`, `    return of_round(round, ${w[of].join(", ")})`]), "return 0"]);
  return `${head(`${WORLD}/${WORLD}/${C("sequences")}.es`, `The lines of the Challenge of the Elders, in the bundle ${hex(BUNDLE.sequences)} (no name found for it), and its weeks: which faction and which boss each round has. The ${table.length} weeks are the client's own lists (tools/arena-gen/elder-weeks.tsv), in their order. In the original an unlock flag names the week, by the calendar in the client's content; the activity host reads that and says which it is. Without one (a lab run) it is one at random (ours).`)}
@activity_bundle(${hex(BUNDLE.sequences)})
int week = -1
int round_at = 0
${e.emitDecls()}

def begin():
    if week < 0:
        week = seq_welcome.calendar_week()
        if week < 0 or week > ${table.length - 1}:
            week = mathlib.random_int_inclusive(0, ${table.length - 1})
        print("arena_angelfish: week", week)

# The round the party was last in: one entered again after a wipe has no airlock.
def entered():
    return round_at

def enter(round):
    round_at = round

def of_round(round, a, b, c):
    if round == 1:
        return a
    if round == 2:
        return b
    return c

# 1 fallen, 2 vex, 3 hive, 4 cabal
def faction(round):
${pick("factions")}

def boss(round):
${pick("bosses")}

def boss_line(faction, boss):
    taken = boss == 2 or boss == 4 or boss == 6  # inferred: every faction has two bosses and two lines, and the even one is the Taken
${ind(Object.entries(FACTIONS).flatMap(([n, f]) => [`if faction == ${n} and taken:`, `    seq_${f}_taken_boss.start()`, `if faction == ${n} and not taken:`, `    seq_${f}_boss.start()`]))}

${names.filter((n) => !n.endsWith("_boss")).map((n) => `def play_${n.slice(4)}():\n    ${n}.start()\n    sleep_until_timeout(${n}.is_done(), 30)  # open value: ours`).join("\n\n")}
`;
}

function phase(i, name, objective) {
  const round = i;
  const last = round === 3;
  const SEQ = C("sequences");
  const each = (call, before) => Object.entries(FACTIONS).flatMap(([n, f]) => [`if f == ${n}:`, `    ${before ?? ""}${C(f)}.${call}`]);
  const dispatch = [["round_start", ""], ["open_door", ""], ["start_film", ""], ["film_over", "", "return "], ["place_boss", "n"], ["hold_boss", "n"], ["free_boss", "n"], ["fade_in", ""],
    ["start_fight", "n"], ["boss_down", "n", "return "], ["end_fight", "n"], ["round_end", ""], ["airlock_close", ""]];
  const defs = dispatch.map(([op, arg, ret]) => `def ${op}(f${arg && ", n"}):\n${ind([...each(`${op}(${arg})`, ret), ...(ret ? ["return true"] : [])])}`).join("\n\n");
  const main = [
    "field_spawn_override_volume_toggle.deactivate()",
    ...(round === 1
      ? ["# the intro ran in pregame: the rounds run active, and going active spawns the party", "c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.active)"]
      : []),
    ...Object.values(FACTIONS).map((f) => `${C(f)}.world_up()`),
    `${SEQ}.begin()`,
    `f = ${SEQ}.faction(${round})`,
    `n = ${SEQ}.boss(${round})`,
    ...(round === 1
      ? []
      : [`if ${SEQ}.entered() < ${round}:`, "    airlock_objective.announce()", "    airlock_objective._player_objective.nav_point_activate(airlock_nav_point)  # ours: by the row's name", `    ${SEQ}.play_airlock()`, "    sleep_until(airlock_player_monitor.test_any_inside())  # ours, as in the Prison of Elders: a player inside the airlock",
        "    airlock_objective._player_objective.nav_point_clear()", "    airlock_objective.finish()", `    airlock_close(${SEQ}.faction(${round - 1}))`]),
    `${SEQ}.enter(${round})`,
    `round_${round}_objective.announce()`,
    ...(round === 1 ? ["insertion_point()"] : []),
    `sleep(${OURS.roundSeqAfter})  # open value: ours`,
    ...(round === 1 ? [`${SEQ}.play_welcome()`] : []),
    `${SEQ}.play_round_${last ? "final" : round}()`,
    "round_start(f)",
    ...(last ? [] : [`${SEQ}.play_salutation()`]),
    `sleep(${OURS.doorBeforeCue})  # open value: ours`,
    "open_door(f)",
    "start_film(f)",
    `${SEQ}.boss_line(f, n)`,
    `sleep(${OURS.bossAfterFilm})`,
    "place_boss(f, n)",
    `sleep(${OURS.freezeAfterBoss})`,
    "hold_boss(f, n)",
    `sleep_until_timeout(film_over(f), ${OURS.filmLimit})  # open value: ours, for a client that never reports it over`,
    `sleep(${OURS.afterFilm})  # ours: a game the film is stopped for fades to black first`,
    "free_boss(f, n)",
    "fade_in(f)",
    "start_fight(f, n)",
    "sleep_until(boss_down(f, n))",
    "end_fight(f, n)",
    `round_${round}_objective.finish()`,
    "round_end(f)",
    `${SEQ}.play_round_end()`,
    ...(last ? [`${SEQ}.play_victory()`, "sleep(3)  # ours, as in other missions", "set_activity_complete()"] : []),
  ];
  return `${head(`${WORLD}/${WORLD}/${C(`mission${i + 1}`)}.esp`, `Phase ${i + 1}, ${name}: round ${round} of 3${last ? ", the last" : ""}. ${round === 1 ? "The party's week is picked, the activity goes live" : "The airlock, unless the party comes back from a wipe"}; then the round's objective and line, the way into the field, the boss's film with his line, the boss (held still until the film is over) and his squads, which keep coming until he falls. The faction and the boss are the week's. A hard wipe starts the round again, with the same boss. Every number is ours or the Prison of Elders'. Not written: the score and its bonus timer (pve_score), the skulls (script_skulls), taken_util, the bonus round's line.`)}
@hard_wipe()
${objective.cls} round_${round}_objective
${round === 1 ? "" : `${objective.cls} airlock_objective
nav_point airlock_nav_point
trigger_volume airlock_trigger_volume
player_monitor airlock_player_monitor bind(airlock_trigger_volume)
`}trigger_volume field_spawn_override_volume
trigger_group field_spawn_override_volume_toggle bind(field_spawn_override_volume)
${[...Object.values(FACTIONS), "sequences"].map((f) => `encounter_handle ${C(f)}`).join("\n")}

script init(): pass

script complete():${last ? "\n    c_lifetime_script_utilities.get_lifetime_sensor().end_game(30)  # as in the Prison of Elders" : " pass"}

${defs}

script main():
${ind(main)}
`;
}

export function build() {
  const world = new World(WORLD);
  const root = `${OUT}/${WORLD}/es/${WORLD}`;
  const classes = new Map();
  const objective = objectiveClass(WORLD, { inc: true, comp: true });
  classes.set(objective.cls, objective.text);
  classes.set(C("cutscene"), `${head(`${WORLD}/${C("cutscene")}.esu`, "A cinematic as the bundle keeps it (row <group>._cinematic). Plays for the party and is done once every player has watched or skipped it. Our name for the class.")}
cinematic _cinematic

def play():
    _cinematic.start()

def done():
    return _cinematic.is_done()
`);
  const files = Object.fromEntries(Object.values(FACTIONS).map((f) => [`${C(f)}.es`, faction(world, f, classes)]));
  files[`${C("sequences")}.es`] = sequences(world);
  files[`${C("mission1")}.esp`] = `${head(`${WORLD}/${WORLD}/${C("mission1")}.esp`, `Phase 1, ${PHASES[0]}: the opening film, once the party is ready, still in pregame: going active first spawns the party, the film then fades the screen out and nothing in this one-area world lifts the fade (seen in the Prison of Elders). Done once every player has watched or skipped it, or after ${OURS.introLimit} s (ours).`)}
${C("cutscene")} intro

script init(): pass

script complete(): pass

script main():
    sleep_until(c_player_script_utilities.all_players_are_ready())
    intro.play()
    sleep_until_timeout(intro.done(), ${OURS.introLimit})  # open value: ours, for a client that never reports it done
`;
  [1, 2, 3].forEach((i) => { files[`${C(`mission${i + 1}`)}.esp`] = phase(i, PHASES[i], objective); });
  for (const [name, text] of Object.entries(files)) write(`${root}/${WORLD}/${name}`, text);
  for (const [cls, text] of classes) write(`${root}/${cls}.esu`, text);
  write(`${root}/${WORLD}.es`, `${head(`${WORLD}/${WORLD}.es`, `Challenge of the Elders (world ${WORLD}; activities 337 and 338, which the playlists 333 and 334 list once for every week). The root declares the four phase rows of its bundle (${WORLD}: the FNV-1 of that name is the bundle's group id) in the order of their names, and each phase is the mission file beside it: the opening film and three rounds, one boss each. The start is the prison region, slice set 8. Authored for this project from the rows of the content export; no capture shows this activity. It is not Bungie's script (see the README).`)}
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

Challenge of the Elders (337, 338): three rounds, one boss each. Generated by \`tools/script-host/tools/arena-gen/elders.mjs\`; a hand edit is
lost on the next run. It is not Bungie's script. Replayed offline only so far.

| What | From |
|---|---|
| The rounds, each a phase | the phase rows |
| The faction and the boss of each round, 26 weeks | the client's option lists (\`tools/script-host/tools/arena-gen/elder-weeks.tsv\`); weekly reports of 2016 agree for three of them |
| Which week a run plays | the client's calendar (12 April to 1 August 2016, flags 5452 to 5467), over again after its sixteen weeks, as a player's guide to the sixteenth says. The modifiers follow the same weeks. Without a week from the host: one at random |
| Which squads belong to a boss | the rows: they carry his number |
| His squads coming again until he falls, and the ${OURS.addsAgain} s before that | ours |
| Doors, airlock, film and the boss held still | as in the Prison of Elders (\`arena_champion\`), the same arena |
| The Taken line for the even bosses | inferred: every faction has two bosses and two lines |

Not written: the HUD of the score and its bonus timer (\`pve_score\`; the host keeps the score itself, \`elders_score.rs\`), the skulls, the blights of the Taken bosses and the Hive's blight mines, the hop-ons, the performances, the bonus
round's line.
`);
  return { world: WORLD, files: Object.keys(files).length + classes.size + 1 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(build()));
