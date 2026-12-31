# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
"""Build a local, store-free raid session with the hosted picker and mission gear."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "ps4/fixtures/56578"
HOST = ROOT / "ps4/hosting"


def render(index, run, bundles, tiger, node):
    # Derive available editions from this release instead of assuming their indices.
    rows = (FIXTURES / "scripts/activities.txt").read_text(encoding="utf-8").splitlines()
    if not any(row.split()[:2] == [str(index), "raid_promise"] for row in rows):
        raise ValueError(f"{index} is not a Wrath activity in this release")
    data = json.loads((bundles / "raid_promise.json").read_text(encoding="utf-8"))
    if str(data.get("build", "")).split(".")[0] != FIXTURES.name or not data.get("bundles"):
        raise ValueError("The raid export must match this build and contain bundles")
    profile = HOST / "sessions/mission1.env"
    env = {k: v for k, v in os.environ.items() if not k.startswith("D1H_")}
    env.update(D1H_REPO=str(ROOT), D1H_NODE=str(node), D1H_TIGER=str(tiger), D1H_BUNDLES=str(bundles))
    overlay = subprocess.check_output(
        [sys.executable, "-X", "utf8", "-I", HOST / "d1-activity-env", ROOT, run, str(index), profile],
        env=env, encoding="utf-8",
    )
    values = {}
    for line in profile.read_text(encoding="utf-8").splitlines():
        key, _, value = line.partition("=")
        if key in {"D1_ANSWER_FAMILIES", "D1_FAMILY42", "D1_UNLOCKS", "D1_INACTIVITY_MS", "D1_RSAT_NATIVE",
                   "D1_AH_SENSOR_REPEAT_S", "D1_AH_SENSE_SCHEMAS", "D1_AH_SENSE_ALL_TYPES", "D1_AH_WORLD_PERIOD_MS", "D1_AH_ACTIVITY_TABLE",
                   "D1_ACTIVITY_FOLLOW_FILE", "D1_AH_ACTIVITY_FOLLOW_FILE"}:
            values[key] = value.replace("${FIXTURES}", str(FIXTURES)).replace("${RUN}", str(run))
    values.update(line.split("=", 1) for line in overlay.splitlines() if line.startswith("D1_"))
    # Keep the hosted base settings even with Wrath in the full-game
    # activity list. Profiles with an older list rely on HARD_WIPE_EVERYWHERE
    # for safe-zone counts, including the Siege Engine part checks.
    # Without abilities the script host substitutes a zero-second sleep for
    # point-targeted commands, including the two raid bosses' teleports.
    shared = {"D1_AH_SCRIPTS_ABILITIES", "D1_AH_HARD_WIPE", "D1_AH_HARD_WIPE_EVERYWHERE",
              "D1_AH_SCRIPTS_SQUAD_COUNTS", "D1_AH_SCRIPTS_DEVICE_ROWS",
              "D1_AH_SCRIPTS_NAMED_SQUADS", "D1_AH_SCRIPTS_SQUAD_CELLS",
              "D1_AH_SCRIPTS_CARRIERS", "D1_AH_SCRIPTS_PROGRESS"}
    for line in (HOST / "sessions/base.env").read_text(encoding="utf-8").splitlines():
        key, _, value = line.partition("=")
        if key in shared:
            values[key] = value
    required = shared | {"D1_AH_SCRIPTS_OBJECT_STATES", "D1_AH_SCRIPTS_MEMBER_STATES", "D1_AH_SCRIPTS_HOP_ONS"}
    missing = sorted(key for key in required if values.get(key) != "1")
    if missing:
        raise ValueError("Missing Wrath host settings: " + ", ".join(missing))
    gear = FIXTURES / "characters"
    grant = next(line.split("=", 1)[1] for line in profile.read_text(encoding="utf-8").splitlines()
                 if line.startswith("D1_LOOT_GRANT="))
    grant = grant.replace("${FIXTURES}", str(FIXTURES)).replace("profile-tutorial-th.bin", "profile-mission-gear-th.bin")
    # Mirror d1-set-run's shared mission gear. A plain tutorial profile leaves the player unarmed.
    values.update(
        D1_PROFILE_FILE=grant.split("|")[1], D1_LOOT_GRANT=grant, D1_LOOT_GRANT_AT_SIGNIN=grant.split("=")[0],
        D1_INVENTORY=str(gear / "inventory-mission-gear"), D1_ROSTER_DIR=str(gear / "roster-mission-gear"),
        D1_LOOT_GRANT_ROSTER=str(gear / "roster-mission-gear"), D1_MP_ONE_PLAYER="1",
        D1_SHARED_GEAR_LIGHT="385", D1_AH_SCRIPTS_SQUAD_COUNTS="1", D1_AH_SCRIPTS_DEVICE_ROWS="1",
        D1_AH_SCRIPTS_SIDECAR=f'"{node}" "{ROOT / "tools/script-host/src/sidecar.mjs"}"',
    )
    for key in ("D1_PROFILE_FILE", "D1_INVENTORY", "D1_ROSTER_DIR", "D1_AH_ACTIVITY_TABLE"):
        if not Path(values[key]).exists():
            raise FileNotFoundError(values[key])
    return values


def local_bot_session(run, settings, node=None):
    """Publish the local control path in the layout session.run_folder reads."""
    folder = run.resolve() / "matchmaking" / "active"
    folder.mkdir(parents=True, exist_ok=False)
    control = folder / "ah-control.txt"
    follow = folder / "launched-activity.txt"
    settings.update(D1_AH_CONTROL_FILE=str(control), D1_ACTIVITY_FOLLOW_FILE=str(follow),
                    D1_AH_ACTIVITY_FOLLOW_FILE=str(follow))
    if node is not None:
        mod = ROOT / "lab/crucible-bots"
        router = mod / "raid/sidecar.mjs"
        for path in (router, ROOT / "tools/script-host/src/sidecar.mjs",
                     mod / "content/generated/bundles-export/raid_promise.places.json"):
            if not path.is_file():
                raise FileNotFoundError(path)
        layout = os.environ.get("D1_WRATH_FARM")
        maps = os.environ.get("D1_SANDBOX_MAPS")
        if not maps:
            if os.environ.get("D1_SANDBOX_DATA"):
                maps = Path(os.environ["D1_SANDBOX_DATA"])/"maps"
            else:
                if sys.platform == "win32":
                    user = Path(os.environ.get("LOCALAPPDATA") or Path.home()/"AppData/Local")
                elif sys.platform == "darwin":
                    user = Path.home()/"Library/Application Support"
                else:
                    user = Path(os.environ.get("XDG_DATA_HOME") or Path.home()/".local/share")
                maps = user/"ProjectTiger/sandbox/maps"
        if layout and Path(layout).is_file():
            settings["D1_WRATH_FARM"] = str(Path(layout).resolve())
        elif layout:
            print("Server Farm layout missing, leaving the optional puzzle disabled", file=sys.stderr)
        elif maps and (Path(maps)/"raid_promise.farm.json").is_file():
            settings["D1_WRATH_FARM"] = str((Path(maps)/"raid_promise.farm.json").resolve())
        elif maps and (Path(maps)/"raid_promise.map.json").is_file():
            out = folder/"farm.json"
            tool = mod/"tools/raidbench/wrath_farm.py"
            result = subprocess.run([sys.executable, "-B", "-I", tool, Path(maps)/"raid_promise.map.json",
                                     "--export", out], stdout=subprocess.DEVNULL)
            if result.returncode == 0:
                settings["D1_WRATH_FARM"] = str(out)
            else:
                print("Server Farm map incomplete, leaving the optional puzzle disabled", file=sys.stderr)
        settings.update(D1_WRATH_STATE_DIR=str(folder), D1_RUN_STAGING=str(run.resolve()),
                        D1_AH_SCRIPTS_SIDECAR=f'"{node}" "{router}"')
    with (folder / "server.env").open("x", encoding="utf-8") as output:
        print(f"D1_AH_CONTROL_FILE={control}", file=output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("index", type=int)
    parser.add_argument("--bot-session", action="store_true")
    for arg in ("run", "bundles", "tiger", "node"):
        parser.add_argument("--" + arg, type=Path, required=True)
    args = parser.parse_args()
    settings = render(args.index, args.run, args.bundles, args.tiger, args.node)
    args.run.mkdir(parents=True, exist_ok=True)
    if args.bot_session:
        local_bot_session(args.run, settings, args.node)
    with (args.run / "raid.env").open("x", encoding="utf-8") as output:
        for key, value in settings.items():
            print(f"{key}={value}", file=output)
