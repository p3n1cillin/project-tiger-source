// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Regenerates the script folders of strike_pandora, strike_reliquary, strike_overlord and
// strike_kingpin (ps4/scripts/56578/<world>/es/...) from the content export. The READMEs are
// written by hand and are not generated.
//
//   node gen.mjs [--bundles <export folder>] [--out <ps4/scripts/56578>]
//
// --bundles defaults to D1_BUNDLES_DIR (the folder holding strike_<name>.json). --out
// defaults to the repository's ps4/scripts/56578. Offline; reads the private export, writes
// only scripts that carry row names and group ids.

import fs from "node:fs";

const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  if (args[i] === "--bundles") process.env.D1_BUNDLES_DIR = args[i + 1];
  else if (args[i] === "--out") process.env.D1_STRIKE_GEN_OUT = args[i + 1];
  else throw new Error("unknown argument " + args[i]);
}
if (!process.env.D1_BUNDLES_DIR) throw new Error("set D1_BUNDLES_DIR or pass --bundles <export folder>");
for (const world of ["pandora", "reliquary", "overlord", "kingpin"]) {
  await import("./" + world + ".mjs");
}
// the specs write on exit, so this goes after them
const { applyArrival } = await import("../arrival.mjs");
const { applyPositions, applyRecorded } = await import("../recorded.mjs");
const { applyOnward } = await import("../onward.mjs");
const { applyWaves } = await import("../waves.mjs");
const { applySequences } = await import("../sequences.mjs");
const { flyPlaced } = await import("../ships.mjs");
const { loadWorld, OUT } = await import("./lib.mjs");
process.on("exit", () => {
  applyArrival();
  applyRecorded();
  applyWaves();
  applySequences();
  applyOnward();
  applyPositions();
  for (const [world, script, id] of [["strike_pandora", "enc_tower_pandora", 0x36befb56], ["strike_reliquary", "enc_hive_shore_reliquary", 0x3e36929d]]) {
    const file = `${OUT}/${world}/es/${world}/${world}/${script}.es`;
    fs.writeFileSync(file, flyPlaced(fs.readFileSync(file, "utf8"), id, new Map(loadWorld(world).by.get(id).rows.map((r) => [r.name, r]))));
  }
});
console.log("regenerated the four strike folders");
