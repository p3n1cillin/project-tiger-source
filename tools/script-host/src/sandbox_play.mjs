// SPDX-FileCopyrightText: Copyright 2027 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A draft in the real game, on This PC only. The draft that is played is the mod in <sandbox data>/play, which every This PC
// session names as D1_SCRIPTS_MOD (tools/ps4_setup/d1-this-pc-scripts.py empties it at a start nobody asked for from here;
// our servers force the knob empty). A game that runs takes it over by `sandbox reload`; a game that doesn't is started by
// the launcher, which looks for the file START.

import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { exportMod } from "./sandbox_mission.mjs";

export const PLAY = "play";
export const START = "start-mission"; // one line: the index of the activity to start

const modPath = (data) => join(data, PLAY, "mod.json");
const replace = (path, text) => {
  writeFileSync(`${path}.tmp`, text);
  renameSync(`${path}.tmp`, path);
};

// `activities`: every activity that plays in the draft's world; `phase`: where a start of the game begins, counted in the draft.
export function putPlayed(data, draft, worldDir, activities, phase, now = Date.now()) {
  rmSync(join(data, PLAY), { recursive: true, force: true });
  exportMod(draft, worldDir, data, PLAY);
  const mod = JSON.parse(readFileSync(modPath(data), "utf8"));
  replace(modPath(data), JSON.stringify({ ...mod, draft: draft.name, phase, asked: now, missions: [{ ...mod.missions[0], activities }] }));
}

export function clearPlayed(data) {
  mkdirSync(join(data, PLAY), { recursive: true });
  replace(modPath(data), JSON.stringify({ missions: [] }));
}

// The name of the draft This PC plays; undefined without one.
export function played(data) {
  try {
    return JSON.parse(readFileSync(modPath(data), "utf8")).draft;
  } catch {
    return undefined;
  }
}

export const askStart = (data, index) => replace(join(data, START), `${index}\n`);
export const startWaits = (data) => existsSync(join(data, START));
