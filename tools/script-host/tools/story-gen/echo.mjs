// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// An Echo of Oryx comes in: Fear's Embrace, Kings of Decay and Entropy's Pinnacle have the same enemy, and each has a row for his
// entrance and one that lets nobody hurt him.
//
// The content: the three are different actors with one list of sequences, and in it stands elevator_taken_ultra_knight_spawn, the one
// that brings somebody in, with the key 0xF1FD5203 (tables 0x80CC1D38, 0x812A7411, 0x80FEBEA5; its own name is not known, as with
// Skolas' escape). Inferred from the names: that the row `<boss>_performance` is for it, and that he cannot be hurt while it plays.
// The second name, "complete", is what every boss's entrance has: without it the scene never lets go of him (Vurok hung on the spot, #2519).
// Ours: the five seconds. They run on the clock alone, so he cannot stay out of reach.
export const ENTRANCE = "0xF1FD5203";
export const SECONDS = 5;

// squad: his; performance, hopOn, filter: the world's names of the rows.
// scene, from: another enemy's own entrance and its name in the content.
export const echoComes = ({ squad, performance, hopOn, filter, scene = ENTRANCE, from = "elevator_taken_ultra_knight_spawn" }) => ({
  declare(e) {
    e.decl("performance", performance);
    e.decl("hop_on", hopOn);
    e.decl("object_filter", filter);
  },
  before: [`${filter}.clear()`, `${filter}.add(${squad})`, `${hopOn}.set_filter(${filter})`],
  after: [`${performance}.start_performance("${scene}", "complete")`, "sc_entrance.wake()"],
  script: `# His entrance: the content's own (${from}). That nobody can hurt him meanwhile is inferred from the names of
# the rows; the ${SECONDS} s are ours. They run on the clock alone, so he cannot stay out of reach.
script sc_entrance():
    sleep(${SECONDS})
    ${hopOn}.clear_filter()`,
});
