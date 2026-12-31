// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The Strike Hoard: sixteen strikes have a bundle of their own for the boss's area with one object row and nothing else, o_boss_chest.
// Their last phase puts it out as it begins, before the strike is complete. The chest itself asks for the Skeleton Key, and the store pays
// (`rewards::strike_hoard` in d1-responder).
//
// Both generators call applyHoards() after writing; running it again changes nothing. It also edits the hand-written worlds.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const HOARDS = {
  cosmo_portal_2: "0x63E444FB",
  mars_portal_1_com01: "0xE1ABC1D0",
  mars_portal_2_com01: "0x4CEB3CC5",
  mars_portal_3_com01: "0xB0DC7EBC",
  strike_dolphin_dlc03: "0x78F5FE34",
  strike_kingpin: "0x3B2A59D6",
  strike_lobster: "0xD462FA3D",
  strike_oath: "0x527CBE00",
  strike_overlord: "0x109B8F7D",
  strike_oyster: "0x3049B868",
  strike_pandora: "0xDDF0712B",
  strike_reliquary: "0x0E72181A",
  strike_starfish: "0x7EFEBC76",
  strike_tracker: "0x6B22E47C",
  strike_turtle_dlc03: "0x6FFE2452",
  strike_vampire: "0x8EE0CC86",
};

const SCRIPTS = fileURLToPath(new URL("../../../../ps4/scripts/56578", import.meta.url));

const encounter = (world, bundle) => `# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
#
# es\\${world}\\${world}\\enc_hoard.es
#
# The Strike Hoard (tools/strike-gen/hoard.mjs): the bundle's only row.

@activity_bundle(${bundle})
object o_boss_chest

def put_out():
    o_boss_chest.create()
    o_boss_chest.enable_all_players()
`;

export function applyHoards(out = process.env.D1_STRIKE_GEN_OUT ?? SCRIPTS) {
  for (const [world, bundle] of Object.entries(HOARDS)) {
    const dir = `${out}/${world}/es/${world}`;
    if (!existsSync(`${dir}/${world}.es`)) continue;
    const phases = [...readFileSync(`${dir}/${world}.es`, "utf8").matchAll(/^(\w+) \w+\r?$/gm)].map((m) => m[1]).filter((m) => m.startsWith(world));
    const last = `${dir}/${world}/${phases.at(-1)}.esp`;
    const raw = readFileSync(last, "utf8");
    if (!raw.includes("set_activity_complete()")) throw new Error(`${world}: ${phases.at(-1)} does not complete the strike`);
    const nl = raw.includes("\r\n") ? "\r\n" : "\n";
    writeFileSync(`${dir}/${world}/enc_hoard.es`, encounter(world, bundle).replaceAll("\n", nl));
    if (raw.includes("enc_hoard.put_out()")) continue;
    writeFileSync(last, raw
      .replace(/(\r?\n)*(?=(@hard_wipe\(\)\r?\n)?script init\(\))/, `${nl}encounter_handle enc_hoard${nl}${nl}`)
      .replace(/^script main\(\):\r?\n/m, `$&    enc_hoard.put_out()${nl}`));
  }
}
