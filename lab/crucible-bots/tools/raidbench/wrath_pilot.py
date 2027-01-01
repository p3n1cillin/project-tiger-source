# SPDX-License-Identifier: GPL-2.0-or-later
"""Drive one disposable Foundry client by posted input and verify Voltage reports."""
import argparse
import importlib.util
import json
import math
import os
import re
from pathlib import Path
import subprocess
import sys
import time

MOD = Path(__file__).resolve().parents[2]
APP = MOD.parents[1]
TOOLS = APP / "tools/ps4_setup"
sys.path[:0] = [str(MOD / "bodylab"), str(TOOLS)]


def deposited(log, offset):
    with log.open("rb") as stream:
        stream.seek(offset)
        return b"incident 107 reported by the client" in stream.read()


def at_device(position, station):
    # Native unit position is above the feet. Require horizontal proximity
    # and the same elevation before trying the interact button.
    return math.dist(position[:2], station[:2]) <= 3 and abs(position[2]-station[2]) <= 2.5


def movement(here, target, heading):
    angle = math.atan2(target[1]-here[1], target[0]-here[0])
    return ("W", "WA", "A", "AS", "S", "SD", "D", "DW")[round((angle-heading)*4/math.pi) % 8]


def trip_score(marks):
    # Approach time contributes to exposure, but only the remaining legs
    # have a Voltage deadline. Avoid trading a long return for a short start.
    distances = [m["metres"] for m in marks]
    return max(distances[1:]) + 0.1 * sum(distances)


def sprint_keys(pos, target, yaw, forward_time):
    keys = movement(pos, target, yaw)
    angle = math.atan2(target[1]-pos[1],target[0]-pos[0])
    delta = math.remainder(angle-yaw, math.tau)
    if abs(delta) > 0.43:
        return keys + ("J" if delta > 0 else "L")
    # L3 must follow the forward stick. Pulse once per forward segment.
    return keys + ("X" if keys == "W" and 0.12 <= forward_time < 0.31 else "")


def run_chain(trip, sample, hold, sprint=False, transient=()):
    """Steer by strafing so the Voltage timer runs during movement, even at bends."""
    keys = {}
    marks = {m["index"]:m["name"] for m in trip["marks"]}
    start = time.monotonic()
    forward = None
    try:
        for i, target in enumerate(trip["route"]):
            best = math.inf
            last = time.monotonic()
            while True:
                try:
                    pos, yaw = sample()
                except transient:
                    # The unit's transform copies may briefly disagree. Drop
                    # movement and retry once with the original handle bound.
                    for held in keys.values():
                        held.release()
                    keys.clear()
                    forward = None
                    time.sleep(.12)
                    pos, yaw = sample()
                now = time.monotonic()
                distance = math.dist(pos[:2],target[:2])
                if abs(pos[2]-target[2]) > 5 or distance > 9:
                    print("Off route at",i,pos,target,flush=True)
                    return False
                if distance < (0.8 if i in marks else 1.15):
                    print(round(now-start,2),i,marks.get(i,""),tuple(round(v,1) for v in pos),flush=True)
                    break
                if distance < best-0.3:
                    best, last = distance, now
                if now-last > 4 or now-start > 160:
                    print("Blocked at",i,pos,target,flush=True)
                    return False
                wanted = movement(pos,target,yaw)
                if sprint:
                    if wanted != "W":
                        forward = None
                    elif forward is None:
                        forward = now
                    wanted = sprint_keys(pos,target,yaw,now-forward if forward is not None else 0)
                for key in list(keys):
                    if key not in wanted:
                        keys[key].release()
                        del keys[key]
                for key in wanted:
                    if key not in keys:
                        keys[key] = hold(key,post=True)
                time.sleep(0.085)
        return True
    finally:
        for held in keys.values():
            held.release()


def defenders(export):
    # The shielded boss is not a viable rifle target during charging.
    return sorted({r["typeIndex"] for b in export["bundles"]
                   if any(x.get("name") == "sq_machine" for x in b["rows"])
                   for r in b["rows"] if r["typeId"] == 1
                   and (r.get("name") or "").startswith(("sq_grunts_", "sq_shank_"))})


def defend(run):
    data = MOD/"content/generated/bundles-export/raid_promise.json"
    numbers = defenders(json.loads(data.read_text(encoding="utf-8")))
    if not numbers:
        raise RuntimeError("Missing Foundry squad rows")
    cmd = [sys.executable, "-I", "-B", "-u", str(APP/"lab/tower-route/combat2.py"),
           "--post", "--seconds", "30", "--idle-passes", "3", "--engage-within", "45",
           "--squads", ",".join(map(str,numbers)), "--log", str(run/"foundry-combat.jsonl")]
    process = subprocess.run(cmd)
    if process.returncode != 3:
        process.check_returncode()


def fresh_spawn(walker, client, timeout=16, valid=None):
    """Wait without holding movement. A spawn may take several seconds."""
    deadline = time.monotonic()+timeout
    while True:
        client.unit_handle = None
        try:
            pos = walker.position(client, [])
            if valid is None or valid(pos):
                return pos
            raise walker.UnitUnavailable(f"Outside the Foundry approach at {pos}")
        except walker.UnitUnavailable:
            if time.monotonic() >= deadline:
                raise
            time.sleep(.4)


def meter_state(log):
    # A session can restart or begin a second damage cycle. Never add
    # historical deposits to the most recent three device levels.
    with log.open("rb") as stream:
        data = stream.read().rsplit(b"script-host: phase foundry_phase", 1)[-1]
    readings = re.findall(rb"raid_promise: voltage meters ([0-4]) ([0-4]) ([0-4])(?=\r?\n)", data)
    return tuple(map(int, readings[-1])) if readings else None


def measured_cycle(deliver, read, pause=time.sleep):
    levels = read()
    if levels is None:
        print("Missing Foundry device readings. Check the loaded scripts.", flush=True)
        return False
    for count in range(24):
        if levels == (4, 4, 4):
            return True
        station = next(i for i,n in zip((1,0,2),levels) if n < 4)
        print(f"Host meters {levels}, requesting station {station}", flush=True)
        if not deliver(station):
            return False
        # The host logs a client incident before the script processes it.
        for _ in range(12):
            pause(0.25)
            current = read()
            if current is not None and current != levels:
                break
        if current is None:
            return False
        levels = current
    return levels == (4, 4, 4)


# Live decisions always use host meter readings.
def runtime(args):
    if os.environ.get("D1_KEYS_POST") != "1" or not os.environ.get("D1_PAD_PID","").isdigit():
        raise RuntimeError("A selected posted-input emulator is required")
    if Path(os.environ["D1_SHADPS4"]).resolve() != (args.run / "emulator").resolve():
        raise RuntimeError("Use the disposable emulator created by Start-D1Wrath")
    if not args.host_log.resolve().is_relative_to(args.run.resolve()):
        raise RuntimeError("Wrong host log for this run")
    if "raid_promise" not in args.host_log.read_text(errors="replace"):
        raise RuntimeError("No Wrath session in this host log")
    import brain
    import d1_keys
    from wrath_route import plan, BASE, NoRoute
    spec = importlib.util.spec_from_file_location("walker", TOOLS/"d1-walk.py")
    walker = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(walker)
    client = walker.Client()
    client.native_unit = True
    def walk(trip):
        def sample():
            return walker.position(client,[]),walker.facing(client,[])
        return run_chain(trip,sample,d1_keys.Held,args.sprint,walker.UnitUnavailable)
    mesh = brain.game_nav(str(BASE/"navmesh-raid_promise.json")).nm
    data = json.loads((MOD/"content/generated/bundles-export/raid_promise.places.json").read_text())
    objects = data["objects"]
    def deliver(index):
        return one_delivery(args, index, objects, walker, client, plan, NoRoute, mesh, walk, d1_keys)
    if args.cycle:
        return measured_cycle(deliver, lambda: meter_state(args.host_log))
    return deliver(args.station)


def one_delivery(args, index, objects, walker, client, plan, NoRoute, mesh, walk, d1_keys):
    stations = [f"station[{i}]" for i in range(3) if index is None or index == i]
    # A late report may arrive between attempts or just after losing the
    # unit. Keep one cursor for this pilot so those events are not lost.
    offset = args.host_log.stat().st_size
    protected = None
    for attempt in range(args.attempts):
        try:
            if deposited(args.host_log,offset):
                return True
            start = fresh_spawn(walker, client, valid=lambda pos:
                                any(math.dist(pos,objects[n]) <= 190 for n in stations))
            order = sorted(stations, key=lambda n:math.dist(start,objects[n]))
            print("Attempt",attempt+1,"live position",start,flush=True)
            plans = []
            for name in order:
                try:
                    via = args.via
                    if args.cycle and start[0] < 440 and start[1] > -215 and index in (0,2):
                        via = (459.72,-231.89,4.57)
                    trip = plan(mesh, objects, start, name, via=via)
                except NoRoute as exc:
                    print(exc,flush=True)
                    continue
                plans.append((trip_score(trip["marks"]), name, trip))
            if not plans:
                raise RuntimeError("No mapped Foundry route from this spawn")
            _, name, trip = min(plans)
            if math.dist(start,walker.position(client,[])) > 3:
                continue
            if args.defend and not args.plan_only and client.unit_handle != protected:
                # Stop outside the initial dispenser before picking up Voltage.
                # Combat can move the player. Always replan from its endpoint.
                first = trip["marks"][0]["index"]
                steps = trip["route"][:first]
                cutoff = next((i for i,p in enumerate(steps)
                               if min(math.dist(p,objects[f"station[{j}]"]) for j in range(3)) < 44),None)
                if cutoff is not None and first-cutoff >= 3:
                    print("Clearing approach before first beacon", flush=True)
                    if cutoff and not walk(dict(route=steps[:cutoff+1],marks=[])):
                        continue
                    protected = client.unit_handle
                    defend(args.run)
                    continue
            route = args.run / f"voltage-{time.time_ns()}.json"
            route.write_text(json.dumps(trip["route"]))
            print(route,trip["marks"],flush=True)
            if args.plan_only:
                return None
            cmd = [sys.executable,"-B","-I","-u",str(TOOLS/"d1-walk.py"),"--native-unit","--memory-facing",
                   "--post","--turn-sign","1","--turn-rate","2.26","--tolerance","0.95","--give-up","12",
                   "--max-seconds","160","--route",str(route)]
            if args.continuous or args.sprint:
                if not walk(trip):
                    continue
            else:
                process = subprocess.run(cmd,timeout=195)
                if process.returncode == 3:
                    time.sleep(5)
                    continue
                process.check_returncode()
            if deposited(args.host_log,offset):
                return True
            station = objects[name]
            if not at_device(walker.position(client,[]),station):
                continue
            for _ in range(6):
                pos = walker.position(client,[])
                if not at_device(pos,station):
                    break
                yaw = math.atan2(station[1]-pos[1],station[0]-pos[0])
                error = math.remainder(yaw-walker.facing(client,[]), math.tau)
                if abs(error)>0.18:
                    key = "L" if error<0 else "J"
                    d1_keys.press(f"Hold:{key}:{min(900,int(abs(error)/0.00226))}",post=True)
                else:
                    d1_keys.press("Hold:NumPad4:1500",post=True)
                    time.sleep(0.5)
                    if deposited(args.host_log,offset):
                        return True
        except walker.UnitUnavailable as exc:
            print("Waiting for a fresh Guardian before replanning:", exc, flush=True)
            time.sleep(.4)
    return deposited(args.host_log,offset)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--run",type=Path,required=True)
    ap.add_argument("--station",type=int,choices=range(3),help="Only plan this generator")
    ap.add_argument("--cycle",action="store_true",help="Follow the three host meters until all are charged")
    ap.add_argument("--via",type=float,nargs=3,help="Approach waypoint before the first beacon")
    ap.add_argument("--continuous",action="store_true",help="Keep moving between waypoints")
    ap.add_argument("--defend",action="store_true",help="Spend an attempt clearing the approach after each spawn")
    ap.add_argument("--sprint",action="store_true",help="Turn toward the route and click L3 on forward segments")
    ap.add_argument("--host-log",type=Path,required=True)
    ap.add_argument("--attempts",type=int,choices=range(1,11),default=3)
    ap.add_argument("--plan-only", action="store_true", help="Read live position and save the approach without sending any input")
    args = ap.parse_args()
    if args.cycle:
        if args.plan_only or args.station is not None or args.via is not None:
            ap.error("--cycle selects its own route and requires live input")
        args.sprint = True
    lock = args.run / "replay.lock"
    with lock.open("x") as output:
        print(os.getpid(),file=output)
    try:
        ok = runtime(args)
        if ok is None:
            print("Approach planned without input")
            sys.exit(0)
        if args.cycle:
            print("Host reports three full Voltage meters" if ok else "Incomplete delivery cycle")
        else:
            print("Client reported a Voltage deposit" if ok else "No Voltage deposit confirmed")
        sys.exit(0 if ok else 1)
    finally:
        lock.unlink()
