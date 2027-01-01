# SPDX-License-Identifier: GPL-2.0-or-later
"""Add five teammates to one running Start-D1Wrath -BotSession client."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time

BODY = Path(__file__).resolve().parents[2] / "bodylab"
sys.path.insert(0, str(BODY))
import guest
import session


def configure(run, pid):
    run = run.resolve(strict=True)
    match = re.fullmatch(r"wrath-(380|381|622|626)-[a-f0-9]{10}", run.name)
    folder = run / "matchmaking/active"
    if not match or pid <= 0 or folder.resolve() != folder:
        raise ValueError("Expected a disposable Wrath client")
    for key in list(os.environ):
        if key.startswith("CB_"):
            del os.environ[key]
    os.environ.update(D1_WRATH_STATE_DIR=str(folder), D1_RUN_STAGING=str(run),
                      D1_PAD_PID=str(pid), D1_SHADPS4=str(run/"emulator"),
                      CB_MAP_KEY="raid_promise", CB_HITLOG="0", CB_GOD="0", CB_REAL_AMMO="1")
    return folder, int(match[1])


def verify(folder, index):
    if session.run_folder() != (str(folder), str(folder/"ah-control.txt")):
        raise ValueError("Missing run-specific control file")
    activity_hash, reported, _ = session.launched(folder)
    settings = dict(row.split("=", 1) for row in
                    (folder.parents[1]/"raid.env").read_text(encoding="utf-8").splitlines() if "=" in row)
    os.environ.pop("D1_WRATH_FARM", None)
    if settings.get("D1_WRATH_FARM"):
        os.environ["D1_WRATH_FARM"] = settings["D1_WRATH_FARM"]
    table = Path(settings["D1_AH_ACTIVITY_TABLE"]).read_text(encoding="utf-8").splitlines()
    lookup = {int(row[1],0):int(row[0]) for line in table
              if len(row := line.split("\t")) >= 2 and row[0].isdigit()}
    published = lookup.get(activity_hash)
    for pair in settings.get("D1_AH_ACTIVITY_REMAP", "").split(","):
        if pair:
            source, dest = map(int, pair.split(":"))
            if published == source:
                published = dest
    if published != index or reported not in (None, index):
        raise ValueError("Activity follow has not confirmed this raid")
    state = json.loads((folder/"raid.json").read_text(encoding="utf-8"))
    if state.get("world") != "raid_promise" or not state.get("phase") or not 0 <= time.time()-state["t"] < 15:
        raise ValueError("No fresh Wrath phase")
    if not guest.find():
        raise ValueError("Disposable emulator PID and executable must both match")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--pid", type=int, required=True)
    parser.add_argument("--seconds", type=int, default=3600)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--rear-player",action="store_true",
                        help="Cover the rear Aksis landing yourself when empowered")
    args = parser.parse_args()
    os.environ["D1_WRATH_REAR_PLAYER"] = "1" if args.rear_player else "0"
    folder, index = configure(args.run, args.pid)
    verify(folder, index)
    if args.check:
        print("Verified disposable raid", index, args.pid)
        sys.exit(0)
    if not 1 <= args.seconds <= 86400:
        parser.error("Expected a duration of 1 to 86400 seconds")
    with (folder/"team-started.txt").open("x") as marker:
        print(args.pid, file=marker)
    for script, opts in [
        ("bodylab.py", ["--attach", "--do", "bots:5"]),
        ("brainsrun.py", [str(args.seconds), "pveonly", "follow", "map=raid_promise",
                           "withyou", "nosynth", "leash=40"]),
    ]:
        verify(folder, index)
        subprocess.run([sys.executable, "-B", "-u", BODY/script, *opts], cwd=BODY, check=True)
