# SPDX-License-Identifier: GPL-2.0-or-later
"""Plan a continuous first Voltage run for the posted-input walker."""
import argparse
import json
import math
from functools import lru_cache
from pathlib import Path

from navmesh import NoRoute

BASE = Path(__file__).resolve().parent


def plan(nav, objects, start, station, available=None, via=None):
    """Minimize the longest timed leg, avoiding jumps and unsupported seams."""
    beacons = [n for n in objects if "_beacon[" in n and (available is None or n in available)]
    points = {**objects, "start": start}
    if via is not None:
        points["via"] = via

    @lru_cache(None)
    def path(a, b):
        try:
            leg = nav.route(points[a], points[b], snap=3)
        except NoRoute:
            return None
        if leg.jumps or leg.bridges:
            return None
        if math.dist(leg.points[-1],points[b]) > (2.2 if b == station else 1.3):
            return None
        return leg

    # Search backwards from the dispenser. The trip to the first beacon
    # has no countdown. Bound the search using the direct distance.
    # At the walker's measured 4.1 m/s, reserve five seconds of each
    # chain interval for steering and observation.
    limit = 10 * 4.1
    paths = [(0, 0, (station,))]
    for depth in range(4):
        choices = []
        for peak, total, chain in paths:
            for n in beacons:
                if n in chain or math.dist(points[n],points[chain[0]]) > limit + 3:
                    continue
                leg = path(n,chain[0])
                if leg is not None and leg.length <= limit:
                    if len(chain) > 1 and math.dist(
                            leg.points[-1], path(chain[0],chain[1]).points[0]) > 0.5:
                        continue
                    choices.append((max(peak,leg.length), total+leg.length, (n,)+chain))
        # Test the untimed approach before discarding final candidates.
        # The nearest cluster may be unreachable from the current spawn.
        paths = choices if depth == 3 else sorted(choices)[:128]
    options = []
    approach = "start"
    if via is not None:
        if path("start","via") is None:
            raise NoRoute("No continuous route to approach waypoint")
        approach = "via"
    for peak, total, chain in paths:
        first = path(approach,chain[0])
        if first is None or math.dist(first.points[-1],path(chain[0],chain[1]).points[0]) > 0.5:
            continue
        if via is not None and math.dist(path("start","via").points[-1],first.points[0]) > 0.5:
            continue
        options.append((peak+0.1*total+0.15*first.length, (approach,)+chain))
    if not options:
        raise NoRoute(f"No continuous four-beacon approach to {station}")
    _, chain = min(options)
    route, marks = [], []
    if via is not None:
        route.extend(path("start","via").dense(spacing=3))
    for a,b in zip(chain,chain[1:]):
        leg = path(a,b)
        dense = leg.dense(spacing=3)
        if route and math.dist(route[-1],dense[0]) > 0.5:
            raise NoRoute("Inconsistent floor at " + a)
        route.extend(dense[1:] if route else dense)
        marks.append(dict(name=b, index=len(route)-1, metres=round(leg.length,2)))
    if via is not None:
        marks[0]["metres"] = round(marks[0]["metres"]+path("start","via").length,2)
    return dict(route=route, marks=marks)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--start", type=float, nargs=3)
    parser.add_argument("--station", type=int, choices=range(3), required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    import brain
    mesh = brain.game_nav(str(BASE/"navmesh-raid_promise.json")).nm
    objects = json.loads((BASE.parent/"content/generated/bundles-export/raid_promise.places.json").read_text(encoding="utf-8"))["objects"]
    target = f"station[{args.station}]"
    run = plan(mesh,objects,args.start or objects[target],target)
    with args.output.open("x",encoding="utf-8") as output:
        json.dump(run["route"],output)
    print(json.dumps(run["marks"]))
