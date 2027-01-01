# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""Write what each kill incident of the owned 56578 client says about the kill, offline.

A kill report lists every incident whose filter the kill passed. The filter of an incident (the race of the enemy, its kind,
its rank, what killed it) is in the incident registry that d1_incidents.py reads; its layout and the label names are from Project Golden
Age's server (d1-oracle, incident_defs.rs). Only facts are written: python3 d1_kill_kinds.py --packages DIR --tiger DIR
"""

import argparse
import os
from pathlib import Path
import struct
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from d1_incidents import ROOT, fnv1, read_registry  # noqa: E402

OUT = ROOT / "ps4/d1-server/crates/d1-responder/data/social/kill-kinds.tsv"
COMBATANT = 2389            # an enemy of the game died
KILL = 1825                 # anybody died: what is not below COMBATANT says it of other players' deaths too
FILTER = 0x18
ENEMY, RACE_AT, KILLER_ANY, KILLER_ALL, CLASS, RANK = 0x24, 0x34, 0x60, 0xE0, 0x2C8, 0x2D8
LABEL_LIST = 0x80800365
RACES = {1: "cabal", 2: "fallen", 4: "hive", 6: "vex"}   # the Taken are a class label
# the label -> our word. Left out: what is only reported for some of its kills (pulse rifle, sidearm, launchers).
WORDS = {"taken": "taken", "precision": "precision", "primary weapon": "primary", "special weapon": "special",
         "heavy weapon": "heavy", "auto rifle": "auto_rifle", "hand cannon": "hand_cannon", "scout rifle": "scout_rifle",
         "shotgun": "shotgun", "sniper rifle": "sniper_rifle", "energy weapon": "fusion_rifle", "melee": "melee",
         "grenade": "grenade", "super": "super",
         # Of an enemy the sword is told beside its rank alone: of every other kill with one nothing says so. The names of the
         # content: "attached" is a grenade that sticks, "axe" the Iron Battle Axe.
         "sword": "sword", "attached": "attached", "axe": "relic_axe",
         # Supers of the content's own names, an enemy's and a Guardian's defeat alike
         "ghost gun": "golden_gun", "shadow strike": "arc_blade", "radiance": "radiance"}
# the enemy itself, by the name the game's content gives it: with its race before it or without (the Acolyte is a trooper, the
# Colossus a gladiator, the Cyclops a titan, the Shrieker most likely the nightmask)
UNITS = ("dreg", "shank", "servitor", "vandal", "captain", "invisible", "thrall", "trooper", "knight", "wizard", "ogre", "nightmask",
         "goblin", "harpy", "hobgoblin", "minotaur", "hydra", "titan", "psion", "legionary", "phalanx", "centurion", "gladiator",
         "pike", "interceptor", "goliath", "sparrow", "vehicle")
WORDS |= {race + unit: unit for unit in UNITS for race in ("", "fallen_", "hive_", "vex_", "cabal_", "taken_")}
LABELS = {fnv1(k.encode()): v for k, v in WORDS.items()} | {0xA4FB017C: "major", 0x8AA6EBC8: "ultra"}
# of a player's death every weapon is reported, and the ability by its name
ABILITIES = ("blink strike", "throwing knife", "shoulder charge", "disintegrate", "burning punch", "arc lightning", "scorch",
             "fist of havoc", "thermal hammer", "nova bomb", "void bow", "smoke bomb")
PLAYER_LABELS = {k: v for k, v in LABELS.items() if v not in UNITS} | {fnv1(k.encode()): k.replace(" ", "_") for k in ("pulse rifle", "sidearm", *ABILITIES)}


def kinds(data):
    """[(incident, its words)] of a registry."""
    enemies = below(data, COMBATANT, LABELS)
    return sorted([*enemies.items(), *((i, w) for i, w in below(data, KILL, PLAYER_LABELS, COMBATANT).items() if i not in enemies)])


def below(data, root, names, stop=None):
    """{incident: its words} of what is reported when `root` is, and not `stop`."""
    def u32(at): return struct.unpack_from("<I", data, at)[0]
    def i64(at): return struct.unpack_from("<q", data, at)[0]
    count, first = i64(0x20), 0x28 + i64(0x28) + 16
    rows = [(u32(at), at + 8 + i64(at + 8), data[at + 0x18]) for at in range(first, first + 32 * count, 32)]
    by_name = {row[0]: i for i, row in enumerate(rows)}
    starts = sorted({row[1] for row in rows}) + [len(data)]
    ends = dict(zip(starts, starts[1:]))

    def own(i):
        at = rows[i][1]
        body = data[at:ends[at]]
        if rows[i][2] != 1 or len(body) < FILTER + 0x40:
            return None, set()

        def labels(slot):
            at = FILTER + slot
            if at + 16 > len(body):
                return []
            n, off = struct.unpack_from("<QQ", body, at)
            at += 8 + off
            if not 0 < n < 64 or at + 16 + 24 * n > len(body) or struct.unpack_from("<QI", body, at) != (n, LABEL_LIST):
                return []
            return [names.get(struct.unpack_from("<I", body, at + 16 + 24 * k)[0]) for k in range(n)]
        # of several only a list that asks for all of them says something of each
        words = {RACES.get(body[FILTER + RACE_AT]), names.get(struct.unpack_from("<I", body, FILTER + ENEMY)[0]), *labels(KILLER_ALL)}
        for one in (labels(KILLER_ANY), labels(CLASS), labels(RANK)):
            words.update(one if len(one) == 1 else [])
        return by_name.get(struct.unpack_from("<I", body, 0)[0]), words - {None}

    out = {}
    for i in range(count):
        words, at, seen = set(), i, set()
        while at is not None and at not in seen and at not in (root, stop):
            seen.add(at)
            at, more = own(at)
            words |= more
        if at == root and words:
            out[i] = sorted(words)
    return out


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--packages", type=Path, required=True, help="owned 56578 packages directory")
    parser.add_argument("--tiger", type=Path, default=os.environ.get("D1_TIGER"), help="built local tiger checkout (or D1_TIGER)")
    parser.add_argument("--node", default="node", help="Node executable")
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args(argv)
    if not args.tiger:
        parser.error("--tiger or D1_TIGER is required")
    rows = kinds(read_registry(args.packages, args.tiger, args.node)[0])
    args.out.write_text(
        "# GENERATED by tools/ps4_setup/d1_kill_kinds.py from the client's incident registry; do not edit.\n"
        "# What a kill was, by the incidents its report lists (the decoding is Project Golden Age's). major and ultra: the enemy's rank.\n"
        "incident\tkinds\n" + "".join(f"{i}\t{','.join(words)}\n" for i, words in rows), encoding="utf-8", newline="")
    print(f"{len(rows)} incidents")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
