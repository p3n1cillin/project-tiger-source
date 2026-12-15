// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The wait on a squad that the generated scripts share (strike-gen's squads_dead() / fight() and every generator that builds on them).
// The pinned rule, one implementation:
//   - A squad is fallen only when the client reported it alive (was_reported_alive(): a count above 0 for this placement, true for
//     good once it was) and its count (alive_count() or count_at_firing_area()) has read 0 for HOLD seconds (a reading above 0 starts
//     the hold again). A squad reported alive has no cap.
//   - A squad the client has not reported alive (no report, or only a 0) NEVER_REPORTED seconds after ITS OWN placement is carried on:
//     the wait ends with one script line naming it, never earlier, never for a squad that is not placed, never twice. A new placement
//     (a hard wipe and a place() again) starts the NEVER_REPORTED seconds again.
//   - A boss is never carried on: the script says what it waits for every LOG_EVERY seconds.
//   - Every wait writes a line when it starts and one naming what released it.
// Every number here is an open value of ours, and so is the whole carry-on: nothing in the 56578 data says how the original handled a
// squad the client never senses. No clock completes a mission or an objective through this: it only ends the wait on a squad.
//
// How it is built: one class per world (<world>_squadwait.esu) holds the state of ONE squad and the rule; a bundle declares one
// instance per squad it waits on (squads named in its squads_dead() / fight() lists) and one thread, carry_clock, that lets every
// instance look at its squad once a second. The helpers squads_dead() and place_group() keep their names and arguments.
import fs from "node:fs";
import path from "node:path";
import { HDR, OUT, comment } from "./lib.mjs";

export const OV = {
  hold: 3, // s (open value, ours; the Sword of Crota ogre's pattern): a count at 0 must hold this long (a squad spawned in stages dips to 0)
  neverReported: 60, // s (open value, ours): how long after its placement a squad the client has not reported alive is waited on
  logEvery: 60, // s (open value, ours): how often a wait on a squad that is still standing (or a boss never seen) writes a script line
};

// Worlds that keep the plain waits for now: act_venus_m01_engineering is owned by an open pull request (#1055) that rewrites its generator, its test
// and its scripts; its waits move to the shared rule when that lands (take this entry out then).
export const EXEMPT_WORLDS = new Set(["act_venus_m01_engineering"]);

export const className = (world) => `${world}_squadwait`;

// The world's wait class, text of <world>_squadwait.esu.
export function waitClass(world) {
  return `${HDR.trim()}
#
# es\\${world}\\${className(world)}.esu
#
${comment(`The wait on one squad, as the generated scripts of this world share it (ours: a stand-in, the original script's wait on a squad the client never senses is not in our data). A squad counts as fallen only after the client reported it alive (was_reported_alive(): a count above 0 for this placement; the placed roster, which alive_count() and count_at_firing_area() answer until a report replaces it, does not count, and a 0 reported before the squad spawned is not a kill). It has then fallen when its count (alive_count() or count_at_firing_area()) has read 0 for ${OV.hold} s; a count above 0 in that time starts the ${OV.hold} s again. A squad reported alive has no cap. A squad the client has not reported alive ${OV.neverReported} s after ITS placement (never reported, or reported only at 0) is carried on: the wait ends and the script writes one line naming it. A squad that is not placed is never carried on, and a new placement (after a hard wipe) starts the ${OV.neverReported} s again. A boss is never carried on: the script says what it waits for every ${OV.logEvery} s. Every wait writes a line when it starts and when it ends. The ${OV.hold} s, the ${OV.neverReported} s and the ${OV.logEvery} s are open values of ours. One instance per squad; the bundle's carry_clock thread calls observe() once a sleep(1), and the squad's age counts those steps, so it is carried on at the first step that makes more than ${OV.neverReported} of them (a step is at least a second, and the host stretches a sleep by up to a tick: never earlier than ${OV.neverReported} s after the placement).`)}

bool placed = false
bool done = false
bool waited = false
int age = 0
int hold = 0
int quiet = 0

def mark():
    placed = true
    done = false
    waited = false
    age = 0
    hold = 0
    quiet = 0

def observe(sq, label, boss):
    if not placed:
        if sq.was_reported_alive() or sq.alive_count() > 0:
            placed = true
            age = 0
            hold = 0
            quiet = 0
        return
    if done:
        return
    if sq.was_reported_alive():
        age = 0
        if sq.alive_count() == 0 or sq.count_at_firing_area() == 0:
            hold = hold + 1
        else:
            hold = 0
        if hold >= ${OV.hold}:
            done = true
            print("${world}: " + label + " fell (reported alive, its count held at 0 for ${OV.hold} s)")
            return
    else:
        hold = 0
        age = age + 1
        if age >= ${OV.neverReported + 1} and not boss:
            done = true
            print("${world}: the client never reported " + label + " alive within ${OV.neverReported} s of placing it, carrying on")
            return
    if waited:
        quiet = quiet + 1
        if quiet >= ${OV.logEvery}:
            quiet = 0
            if sq.was_reported_alive():
                print("${world}: " + label + " was reported alive and has not fallen yet (no cap)")
            else:
                print("${world}: " + label + " has not been reported alive yet (a boss: no carry-on, the wait has no cap)")

def gone(sq, label, boss):
    if not waited:
        waited = true
        quiet = 0
        if boss:
            print("${world}: waiting for " + label + " to be reported alive and then fall (a boss: no carry-on)")
        else:
            print("${world}: waiting for " + label + " to be reported alive and then fall (carried on if the client has not reported it alive ${OV.neverReported} s after its placement)")
    return done
`;
}

// Squads a script text waits on: the lists of its squads_dead() and fight() calls, expanded to rows (an array row to its elements).
export function waitedSquads(text, arrays) {
  const out = [];
  const seen = new Set();
  const add = (n) => { if (!seen.has(n)) { seen.add(n); out.push(n); } };
  for (const m of text.matchAll(/\b(?:squads_dead|fight)\(\[([^\]]*)\], \[([^\]]*)\]\)/g)) {
    for (const part of [m[1], m[2]]) {
      for (const n of part.split(",").map((x) => x.trim()).filter(Boolean)) {
        if (n === "squads") continue;
        const count = arrays.get(n);
        if (count !== undefined) for (let i = 0; i < count; i++) add(`${n}[${i}]`);
        else add(n);
      }
    }
  }
  return out;
}

// A boss: the squad row is ONE member (the export's memberNames holds one archetype) and the row's own name ends in boss (sq_boss,
// boss_squad, sq_miniboss, sq_x_mboss01; not sq_boss_add_wave1, boss_minion_squads or sq_boss_skiff01: those are what comes with a
// boss). Ours. The export carries no boss flag, and the archetype the member names is a hash of a word no list resolves for every
// world, so the name alone is not enough (a one-member squad is required) and the content alone is not either: a squad whose archetype
// is used by no other squad of its world is as often a cloud or a skiff as a boss. A squad the rule does not call a boss is carried on
// after 60 s unreported; a boss the rule misses can therefore be skipped by a silent client, and one it wrongly names can stall one.
export function bossTest() {
  return (row) => !!row && (row.memberNames ?? []).length === 1 && /(^|_)(mini|m)?boss(_squad)?\d*$/i.test(row.name.split(".").pop());
}

// The bundle's side: declarations, the helpers (squad_gone, carry_mark) and the clock thread, for the given slot rows [{ref, row}].
export function bundleKit(world, slots, isBoss) {
  const cls = className(world);
  const lines = [];
  slots.forEach((s, k) => lines.push(`${cls} cw_${k}`));
  const decls = lines.join("\n");
  const label = (s) => s.ref;
  const bossOf = (s) => (isBoss(s.row) ? "true" : "false");
  const defs = `# The wait on a squad (ours, see ${cls}.esu): a squad named in a squads_dead() list has a wait instance; any other squad keeps the plain count.
def carry_mark(sq):
${slots.map((s, k) => `    if sq == ${s.ref}:\n        cw_${k}.mark()`).join("\n")}
    pass

def squad_gone(sq):
${slots.map((s, k) => `    if sq == ${s.ref}:\n        return cw_${k}.gone(sq, "${label(s)}", ${bossOf(s)})`).join("\n")}
    return sq.alive_count() == 0

@startup()
script carry_clock():
    while true:
        sleep(1)
${slots.map((s, k) => `        cw_${k}.observe(${s.ref}, "${label(s)}", ${bossOf(s)})`).join("\n")}`;
  return { decls, defs };
}

// ---- the world README -------------------------------------------------------------------------------------------------------------------
// Every world whose scripts use the wait says so in its README (a stand-in is labelled "ours" in the generator comment, the generated header
// and the README). The READMEs are written by many generators in no common order, so the paragraph is appended once at the end of the run.
const worlds = new Set();
export const registerWorld = (world) => worlds.add(world);
const MARK = "## The wait on a squad (ours)";
export const readmeNote = (world) => `${MARK}

**Ours, a stand-in: the original script's wait on a squad the client never senses is not in our data.** The waits on squads in this world's encounter scripts (\`squads_dead()\` and \`fight()\`) go through one shared rule, written in \`${world}_squadwait.esu\` and in the \`carry_clock\` thread of each encounter script that waits on squads. A squad counts as fallen only after the client reported it alive (\`was_reported_alive()\`: a count above 0 for this placement; the placed roster does not count, and a 0 reported before the squad spawned is not a kill) and its count (\`alive_count()\` or \`count_at_firing_area()\`) has then read 0 for ${OV.hold} s; a count above 0 in that time starts the ${OV.hold} s again. A squad reported alive has no cap. A squad the client has not reported alive (never reported, or reported only at 0) more than ${OV.neverReported} s after ITS OWN placement is carried on: the wait ends and the script writes one line, \`${world}: the client never reported <squad> alive within ${OV.neverReported} s of placing it, carrying on\`, never earlier, never for a squad that is not placed, never twice; a new placement (after a hard wipe) starts the ${OV.neverReported} s again. A boss (a one-member squad whose row name ends in \`boss\`, \`boss_squad\` or \`miniboss\`; ours, the export has no boss flag) is never carried on: the script says what it waits for every ${OV.logEvery} s. Every wait writes a line when it starts and one naming what released it. The ${OV.hold} s, ${OV.neverReported} s and ${OV.logEvery} s, the boss rule and the carry-on itself are open values of ours. A squad of this world that the scripts wait on in another way (a prefab class, a hand-written wait) is not covered. Offline results only: nothing here says how it plays in game.
`;
process.on("exit", () => {
  for (const world of worlds) {
    const file = path.join(OUT, world, "README.md");
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    if (text.includes(MARK)) continue;
    fs.writeFileSync(file, `${text.replace(/\s*$/, "")}\n\n${readmeNote(world)}`);
  }
});
