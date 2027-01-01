# SPDX-License-Identifier: GPL-2.0-or-later
"""Validate a local Server Farm map and resolve a pair of monitor readings."""
import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "bodylab"))
import wrath


def load_grid(path):
    doc = json.loads(path.read_text(encoding="utf-8"))
    if doc.get("world") != "raid_promise" or str(doc.get("build")) != "56578":
        raise ValueError("Expected a Wrath 56578 sandbox map")
    objects, volumes = {}, {}
    for row in doc["rows"].values():
        name = row["name"]
        if not name.startswith("guard_caves_phase."):
            continue
        if name.startswith("guard_caves_phase.o_cylinder["):
            if len(row["places"]) != 1 or name in objects:
                raise ValueError(f"Missing or ambiguous placement for {name}")
            objects[name] = row["places"][0]["p"]
        elif name.startswith("guard_caves_phase.tv_puzzle_start["):
            box = row["box"]
            if not box or name in volumes or box["yaw"] != 0:
                raise ValueError(f"Missing or ambiguous volume for {name}")
            volumes[name] = [[v + sign*h for v,h in zip(box["c"],box["h"])] for sign in (-1,1)]
    grid = wrath.farm_grid(objects, volumes)
    for (section, col, row), name in grid.items():
        if wrath.farm_target(grid, section, f"{col:04b}", f"{row:04b}") != name:
            raise ValueError(f"Coordinate lookup failed for {name}")
    return grid, objects


def export_layout(path, output):
    """Store only confirmed map rows in the sidecar's private data directory."""
    grid, objects = load_grid(path)
    doc = json.loads(path.read_text(encoding="utf-8"))
    monitors = {}
    for side in ("left","right","center"):
        name = "o_binary_monitor" if side == "center" else "guard_caves_phase.o_" + side + "_monitor"
        rows = [r for r in doc["rows"].values() if r["name"] == name]
        if len(rows) != 1 or len(rows[0]["places"]) != 1:
            raise ValueError("Unresolved monitor " + side)
        monitors[side] = rows[0]["places"][0]["p"]
    # Older maps can lack the detached monitors. Keep named uses available.
    targets = {}
    for name in ("o_boss_room_monitor","o_nest_exit_monitor","o_horizon_monitor","o_guard_monitor","o_meta_chest"):
        rows = [r for r in doc["rows"].values() if r["name"] == name]
        if len(rows)==1 and len(rows[0]["places"])==1:
            targets[name] = rows[0]["places"][0]["p"]
    layout = {"build":"56578", "world":"raid_promise", "monitors":monitors, "targets":targets,
              "cells":[dict(section=s,column=c,row=r,name=n,at=objects[n])
                       for (s,c,r),n in grid.items()]}
    if output.resolve().is_relative_to(Path(__file__).resolve().parents[4]):
        raise ValueError("Use a private map folder outside the installation")
    with output.open("x", encoding="utf-8") as stream:
        json.dump(layout,stream)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("map", type=Path)
    parser.add_argument("--export", type=Path, help="Write the validated layout for D1_WRATH_FARM")
    parser.add_argument("--read", nargs=3, metavar=("SECTION", "COLUMN_BITS", "ROW_BITS"))
    args = parser.parse_args()
    try:
        if args.export:
            export_layout(args.map, args.export)
        grid, objects = load_grid(args.map)
        if args.read:
            section, column, row = args.read
            name = wrath.farm_target(grid, int(section), column, row)
            print(name, objects[name])
        else:
            print(f"Validated {len(grid)} cylinders and four starting volumes")
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
