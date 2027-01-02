// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// New challenges from what an area really has: one phase of a mission with its own steps switched off, and steps of these
// instead. The enemies are the groups the phase's own scripts place, the points its own triggers. Used by the page and the tests.
import { addItem, addStep, allSteps, clone } from "./draft_ops.js";

const NO_FOE = /dropship|skiff|harvester|tombship|thresher|(^|_)cloud|(^|_)(?:arc|solar|void)?_?cannon(_\d+)?$/i; // nobody shoots these down
const BOSS = /(^|_)(mini|m)?(boss|ultra)(_|\d|$)/i;
const TOUGH = /boss|ultra|major|capt|knight|sentinel|servitor|minotaur|hydra|centurion|colossus|ogre|wizard|champion|tank/i;
const ESCORT = /trash|add|minion|fodder|wave|guard|support/i;

const wait = (mode, ...conds) => ({ wait: { mode, conds } });
const place = (row) => ({ do: { verb: "place", row } });
const dead = (row) => ({ type: "dead", row, n: 0 });
const parts = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const far = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : 0);

// Groups as far from each other as they come; in the scripts' order where the places are not known.
function spread(list, count) {
  const left = [...list];
  const out = left.splice(0, 1);
  while (left.length && out.length < count) {
    const score = (r) => Math.min(...out.map((o) => far(o.at, r.at)));
    out.push(...left.splice(left.reduce((best, r, i) => (score(r) > score(left[best]) ? i : best), 0), 1));
  }
  return out;
}
// From each to the nearest of the rest.
function course(list) {
  const left = [...list];
  const out = left.splice(0, 1);
  while (left.length) out.push(...left.splice(left.reduce((best, r, i) => (far(out.at(-1).at, r.at) < far(out.at(-1).at, left[best].at) ? i : best), 0), 1));
  return out;
}

const fight = (title, groups) => [title, [...groups.map((g) => place(g.name)), wait("all", ...groups.map((g) => dead(g.name)))]];

// `needs`: how many groups (or points) the area must have. `steps({ squads, triggers })`: [[title, items]].
export const CHALLENGES = {
  waves: {
    title: "Waves in an arena", text: "Three groups at a time; the next come when the last has fallen.", needs: { squads: 3 },
    steps: ({ squads }) => parts(squads.slice(0, 18), 3).map((g, i) => fight(`Wave ${i + 1}`, g)),
  },
  bosses: {
    title: "Boss rush", text: "The strongest enemies of the area, one after another.", needs: { tough: 2 },
    steps: ({ tough }) => tough.slice(0, 8).map((g) => [`Boss: ${g.name}`, [place(g.name), wait("all", dead(g.name)), wait("all", { type: "seconds", seconds: 5 })]]), // each once: a group placed again does not come back
  },
  defend: {
    title: "Defend a place", text: "Reach the place; then enemies come every 30 seconds, whether the last have fallen or not.", needs: { squads: 3 },
    steps: ({ squads, triggers }) => [
      ...(triggers.length ? [["Reach the place", [wait("all", { type: "reach", row: triggers[0].name })]]] : []),
      ...parts(squads.slice(0, 15), 3).map((g, i) => [`Attack ${i + 1}`, [...g.map((x) => place(x.name)), wait("all", { type: "seconds", seconds: 30 })]]),
      ["The last of them", [wait("all", ...squads.slice(0, 15).map((g) => dead(g.name)))]],
    ],
  },
  race: {
    title: "Race between points", text: "From point to point, no enemies. The timeline says how long each took.", needs: { triggers: 2 },
    steps: ({ triggers }) => course(triggers).slice(0, 10).map((t, i) => [`Point ${i + 1}`, [wait("all", { type: "reach", row: t.name })]]),
  },
  hide: {
    title: "Hide and seek", text: "Up to eight groups hide as far apart as the area allows, with no marker. Find them all.", needs: { squads: 4 },
    steps: ({ squads }) => {
      const hidden = spread(squads, 8);
      return [["They hide", hidden.map((g) => place(g.name))], ["Find them", [wait("all", ...hidden.map((g) => dead(g.name)))]]];
    },
  },
};

// What a phase has: the rows its own scripts use and a step can name. `uses` is the server's list by item, `at(key)` a row's place.
export function areaOf(draft, phase, uses, rows, at = () => undefined) {
  const names = { squads: new Set(), triggers: new Set() };
  for (const { step } of allSteps(draft).filter((s) => s.phase === phase)) {
    for (const item of step.items) for (const kind of Object.keys(names)) for (const n of uses[item.id]?.[kind] ?? []) names[kind].add(n);
  }
  const pick = (kind, set) => [...set].map((name) => rows.find((r) => r.kind === kind && r.declare?.name === name && (!r.declare.phase || r.declare.phase === phase)))
    .filter((r) => r && !r.transport).map((r) => ({ name: r.declare.name, at: at(r.key) }));
  const squads = pick("squad", names.squads).filter((s) => !NO_FOE.test(s.name));
  const own = (s) => s.name.replace(/boss_?(battle|fight|room|pit|arena)/gi, ""); // the place, not who stands in it
  const tough = squads.filter((s) => TOUGH.test(own(s)) && !ESCORT.test(s.name)).sort((a, b) => BOSS.test(own(b)) - BOSS.test(own(a)));
  return { squads: [...squads.filter((s) => !tough.includes(s)), ...tough], tough, triggers: pick("trigger", names.triggers) };
}

export const possible = (kind, area) => Object.entries(CHALLENGES[kind].needs).every(([what, n]) => area[what].length >= n);

// What the switched off steps did for whoever plays there: the party is waited for, the mission is under way, the phase's doors open.
const READY = /^sleep_until\([\w.]*all_players_are_ready\(\)\)$|\.set_state\(e_activity_lifetime_state\.active\)$/;
const OPEN = /^\w+\.open_\w*\(\)$/;
function readyFor(draft, phase) {
  const items = (of) => of.flatMap(({ step }) => step.items).filter((i) => i.code);
  const own = allSteps(draft).filter((s) => s.phase === phase);
  const bare = (code) => code.replace(/#.*$/gm, "").trim();
  return [...items(allSteps(draft)).filter((i) => READY.test(bare(i.code))), ...items(own).filter((i) => OPEN.test(bare(i.code)))].map(({ code }) => ({ code }));
}

// The mission as this challenge alone: every step it had is switched off, so each can be switched on again.
export function challenge(draft, kind, phase, area) {
  let next = clone(draft);
  for (const { step } of allSteps(next)) step.off = true;
  next.title = CHALLENGES[kind].title;
  let last = next.phases.find((p) => p.phase === phase).steps.at(-1).id;
  for (const [title, items] of [["Get ready", readyFor(draft, phase)], ...CHALLENGES[kind].steps(area), ["The end", [{ do: { verb: "complete" } }]]]) {
    const before = new Set(allSteps(next).map((s) => s.step.id));
    next = addStep(next, last, "empty");
    const { step } = allSteps(next).find((s) => !before.has(s.step.id));
    step.title = title;
    last = step.id;
    for (const item of items) next = addItem(next, last, item);
  }
  return next;
}
