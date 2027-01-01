# SPDX-License-Identifier: GPL-2.0-or-later
"""Wrath raid jobs. These consume visible state and request normal bot inputs only."""
import math
import os
from itertools import permutations

WORLD = "raid_promise"
LANES = ("zero", "one", "two")


def stations(objects, volumes):
    """Match by containment. Station object numbering differs from volume numbering."""
    result = {}
    for lane, word in enumerate(LANES):
        bounds = volumes.get("tv_station_" + word)
        if bounds:
            points = [p for name, p in objects.items() if name.startswith("station[")
                      and all(a <= x <= b for a, x, b in zip(bounds[0], p, bounds[1]))]
            if len(points) == 1:
                result[lane] = points[0]
    return result


def post(r, i, at, why, radius=0.75, **extra):
    # The existing revive selector prefers a free teammate over a runner
    # carrying an objective or trying to meet an interaction deadline.
    if any(extra.get(k) for k in ("stun","boost","aim_charge","wait_charge","use_station")):
        extra["keep"] = True
    r.order(i, "stand", at=at, r=radius, own=True, put=False, why=why, **extra)


def check_jump_continuity(r):
    """Do not finish an earlier body's jump after a death or disconnect."""
    for i,jump in list(r.hands.air.items()):
        if i not in r.pose:
            jump.setdefault("missing",r.now)
        if "missing" not in jump:
            continue
        last = jump.get("last",jump["t0"])
        before = r.lasts.get(i)
        if (r.now-last>.65 or before is None or
                (i in r.pose and math.dist(before,r.pose[i][:3])>5)):
            del r.hands.air[i]
        elif i in r.pose:
            # Freeze the arc across a missed sample, then resume at the
            # last observed point instead of skipping a section of it.
            jump["t0"] += r.now-last
            jump["last"] = r.now
            jump.pop("missing")


def revive_safe(r,helper,ghost):
    """A SIVA warning permits rescues only within the same shelter."""
    objects = r.st.get("objects",{})
    if r.part[0]=="nest_boss_phase":
        room = r.mem.get("room")
        active = any(k.startswith("promise_safe_house[") and k.endswith(".force_field")
                     and k in r.obj and not v.get("dead") for k,v in objects.items())
        if not active and not (room and "room_wipe_light_object" in objects):
            return True
        bounds = r.vol.get(room.split(".")[0]+".tv_safe_house") if room else None
    elif r.part[0]=="guard_boss_phase":
        lit = {k.rsplit(".",1)[0] for k,v in objects.items()
               if k.startswith("boss.safe_zone[") and k.endswith(".o_lights") and not v.get("dead")}
        if not lit:
            return True
        balcony = r.mem.get("balcony")
        bounds = r.vol.get(balcony+".tv_balcony") if balcony in lit else None
    else:
        return True
    return bool(bounds and inside(bounds,helper) and inside(bounds,ghost))


def voltage_pickups(r, seen):
    """Estimate pickups once per live-to-dead change, including lamps en route."""
    poses = {i: tuple(p[:3]) for i,p in r.pose.items()}
    if getattr(r, "you", None) is not None:
        poses[0] = tuple(r.you[:3])
    lamps = {n:o.get("inc") for n,o in seen.items() if "_beacon[" in n and n in r.obj and not o.get("dead")}
    recent = getattr(r, "st", {}).get("voltage_taken", {})
    last, prior, when, observed = r.mem.get("voltage_frame", ({}, {}, r.now, {}))
    r.mem["voltage_frame"] = lamps, poses, r.now, dict(recent)
    pickups = {}
    if not 0 < r.now - when <= 0.6:
        return pickups
    # A freshly respawned beacon under a runner can be taken before
    # its live incarnation reaches the bot. The host saw both changes.
    gone = {n for n,inc in last.items() if n in seen and seen[n].get("dead") and seen[n].get("inc") == inc}
    gone.update(n for n,inc in recent.items() if n in r.obj and observed.get(n) != inc)
    for n in gone:
        # Compare all nearby players, including the human. Never assign
        # a single lamp to two runners or guess at a contested pickup.
        pt = r.obj[n]
        nearby = []
        for i, end in poses.items():
            start = prior.get(i, end)
            delta = tuple(b-a for a,b in zip(start,end))
            length2 = sum(x*x for x in delta)
            t = 1.0
            if 0 < length2 <= 25:
                t = max(0, min(1, sum((p-a)*d for p,a,d in zip(pt,start,delta))/length2))
            if math.dist(pt, tuple(a+t*d for a,d in zip(start,delta))) <= 2.5:
                nearby.append(i)
        if len(nearby) == 1 and nearby[0]:
            pickups.setdefault(nearby[0],set()).add(n)
    return pickups


def voltage_slots(r, runners, active, places, doors):
    """Give each ready runner a different remaining quarter of a meter."""
    slots = {k:max(0,4-round(4*doors.get("d_station"+str(k),0))) for k in active}
    waiting = set()
    def priority(i):
        run = runners[i]
        return ("using" not in run, math.dist(r.pose[i][:3],places[run["lane"]]), run["expiry"], i)
    # Only contend on the final approach. A distant runner can still
    # change course when the host reports a delivery or a Shank drain.
    def approach(i,run):
        if run["stacks"] != 4:
            return False
        if "using" in run:
            # A higher meter means the host processed a delivery. Do not
            # count that same use against the new remaining capacity.
            level = doors.get("d_station"+str(run["lane"]),0)
            return level <= run["using_level"] and r.now-run["using"] <= 0.75
        return math.dist(r.pose[i][:3],places[run["lane"]]) <= 6
    approaching = (i for i,run in runners.items() if approach(i,run))
    for i in sorted(approaching,key=priority):
        run = runners[i]
        lane = run["lane"]
        if not slots[lane]:
            available = [k for k in active if slots[k]]
            if not available or "using" in run:
                waiting.add(i)
                continue
            lane = run["lane"] = min(available,key=lambda k:r.way(r.pose[i],places[k]))
        slots[lane] -= 1
    return waiting


def foundry(r):
    """Run four Voltage pickups to a generator while teammates defend it."""
    if "generators" not in r.mem:
        r.mem["generators"] = stations(r.obj, r.vol)
    places = r.mem["generators"]
    doors = r.st.get("doors", {})
    active = [k for k in places if doors.get("d_station" + str(k), 0) < 1]
    runners = r.mem.setdefault("runners", {})
    free = {b.i for b in r.free()}
    if doors.get("d_door", 0) >= 1:
        runners.clear()
        r.mem["foundry_exit"] = True
        passage(r)
        return
    if not active and len(places) == 3:
        runners.clear()
        exposed = r.st.get("vosik_open", False)
        charges(r, places, free, collect=not exposed)
        for i in free - r.new.keys():
            post(r, i, r.pose[i][:3], "Fire on Vosik" if exposed else "Cover charge carriers", full=True)
        return
    r.mem.pop("charges", None)
    # Record unrelated loose weapons while charging, before dispensers start.
    if r.now >= r.mem.get("scan_at", 0):
        r.mem["scan_at"] = r.now + 1
        inv = r.B.carried(r.hands.game(), r.now)
        if inv is not None:
            r.mem["before_power"] = {x["thing"] for x in inv.others}
    if not active:
        return
    seen = r.st.get("objects", {})
    names = [n for n in seen if "_beacon[" in n and n in r.obj and not seen[n].get("dead")]
    # Keep a runner through the whole chain even if another player tops off their lane.
    for i in list(runners):
        run = runners[i]
        if i not in free or r.now >= run["expiry"]:
            del runners[i]
        elif run["lane"] not in active:
            if run.get("using") is not None:
                del runners[i]
            else:
                run["lane"] = min(active, key=lambda k: r.way(r.pose[i], places[k]))
    # Keep all three runners working. A filled generator releases a runner
    # to help the least staffed open generator instead of idling there.
    while len(runners) < min(3, len(free)):
        available = free - runners.keys()
        if not available:
            break
        load = {k: sum(x["lane"] == k for x in runners.values()) for k in active}
        _, _, lane, i = min((load[k], r.way(r.pose[j], places[k]), k, j)
                            for k in active for j in available)
        runners[i] = dict(lane=lane, stacks=0, expiry=r.now + 15, avoid={})
    pickups = voltage_pickups(r, seen)
    reserved = {x.get("target") for x in runners.values()}
    for i, run in runners.items():
        target = run.get("target")
        collected = pickups.get(i, set())
        if collected and run["stacks"] < 4:
            run.update(stacks=min(4, run["stacks"] + len(collected)), expiry=r.now + 15)
            if target in collected or run["stacks"] == 4:
                reserved.discard(target)
                run["target"] = None
    waiting = voltage_slots(r,runners,active,places,doors)
    for i, run in runners.items():
        me = r.pose[i][:3]
        station = places[run["lane"]]
        target = run.get("target")
        if i in waiting:
            post(r,i,me,"Hold Voltage for an open slot",quiet=True,keep=True)
            continue
        if target:
            obj = seen.get(target)
            if not obj or obj.get("dead") or obj.get("inc") != run["inc"] or r.now > run["until"]:
                run["avoid"][target] = r.now + 15
                run["target"] = None
            else:
                distance = math.dist(me, r.obj[target])
                if distance < run["best"] - 0.75:
                    run.update(best=distance, stalled=r.now + 3)
                elif r.now > run["stalled"]:
                    run["avoid"][target] = r.now + 15
                    run["target"] = None
        if run["stacks"] == 4:
            if math.dist(me, station) < 2:
                run.setdefault("using", r.now)
                run.setdefault("using_level",doors.get("d_station"+str(run["lane"]),0))
            if "using" in run and r.now - run["using"] > 2.5:
                # No credit is issued here. Only the host changes the generator level.
                run.update(stacks=0, expiry=r.now + 15)
                del run["using"], run["using_level"]
            else:
                post(r, i, station, "Deposit Voltage", use_station=True, rush=True)
                continue
        if not run.get("target"):
            choices = [n for n in names if n not in reserved and run["avoid"].get(n, 0) <= r.now]
            if choices:
                def estimate(name):
                    pt = r.obj[name]
                    return math.dist(me, pt) + abs(pt[2] - me[2]) + 0.15 * run["stacks"] * math.dist(pt, station)
                # Prefer a nearby walkable approach but allow a jump to a
                # beacon off the mesh. A stalled approach expires above.
                candidates = []
                for name in sorted(choices, key=estimate):
                    pt = r.obj[name]
                    floor = r.on_floor(pt, 2.0, True)
                    waypoint = floor if floor and math.dist(floor, pt) < 1 else pt
                    # The fourth pickup starts the last 15-second leg.
                    # Account for the walk back around buildings and ledges.
                    home = (r.way(waypoint, station) if run["stacks"] == 3
                            else 0.15 * run["stacks"] * math.dist(pt, station))
                    candidates.append((r.way(me, waypoint) + abs(pt[2] - me[2]) +
                                       home, name, waypoint))
                    if len(candidates) == 10:
                        break
                if candidates:
                    _, n, point = min(candidates)
                    run.update(target=n, inc=seen[n].get("inc"), until=r.now + 11, point=point,
                               best=math.dist(me, r.obj[n]), stalled=r.now + 3)
                    reserved.add(n)
        if run.get("target"):
            post(r, i, run["point"], "Collect Voltage", rush=True)
    for i in sorted(free - runners.keys()):
        lane = min(active, key=lambda k: (sum(o.get("guard_lane") == k for o in r.new.values()),
                                          r.way(r.pose[i], places[k])))
        pt = places[lane]
        r.order(i, "guard", at=pt, thing=pt, guard_lane=lane, r=6, reach=25,
                put=False, own=True, why="Defend generator")


def charges(r, places, free, cores=None, *, volley=None, collect=True, aksis=False):
    """A new loose item at a powered dispenser is a candidate. Require actual ownership."""
    inv = r.B.carried(r.hands.game(), r.now)
    jobs = r.mem.setdefault("charges", {})
    retry = r.mem.setdefault("retry_charge", {})
    if inv is None:
        return
    loose = {x["thing"]: x["at"] for x in inv.others if x["by"] is None
             and x["thing"] not in r.mem.get("before_power", ())
             and (volley is None or x["thing"] in volley)
             and any(math.dist(x["at"], p) < 4 for p in places.values())}
    # A carrier still needs to throw. Other bots should spend the short
    # damage window firing instead of chasing the next dispenser drop.
    if not collect:
        loose.clear()
    targets = dict(cores or {})
    boss = None
    if cores is None:
        # The enemy cache can still contain the last position before a
        # teleport. Hold the charge until one fresh target is identifiable.
        names = ("boss.sq_boss","boss.sq_boss__boss") if aksis else ("sq_machine","sq_machine__boss")
        observed = [e for _,e,_ in r.enemies(lambda n:n in names)
                    if 0 <= r.now-e.get("pos_t", -math.inf) < 0.5]
        if len(observed) == 1:
            boss = observed[0]["pos"]
    if (cores is not None or aksis) and volley is None:
        # Only an unambiguous loose pickup near each recent Servitor loss.
        candidates = {}
        for point in places.values():
            near = [key for key,p in loose.items() if math.dist(point,p) < 4]
            if len(near) == 1:
                candidates[near[0]] = loose[near[0]]
        loose = candidates
    for i, j in list(jobs.items()):
        if i not in free:
            del jobs[i]
            continue
        try:
            owner = inv.on(j["thing"])
        except OSError:
            del jobs[i]
            continue
        if owner == i and j.get("asked"):
            j["held"] = True
            if cores is not None:
                target = j.get("core")
                if target not in targets:
                    target = min(targets, key=lambda k:math.dist(r.pose[i][:3],targets[k]), default=None)
                j["core"] = target
                if target is not None:
                    post(r, i, r.pose[i][:3], "Throw at exposed core", aim_charge=targets.pop(target), quiet=True)
                else:
                    post(r, i, r.pose[i][:3], "Wait for a core", wait_charge=True, quiet=True)
            elif boss is not None:
                post(r, i, r.pose[i][:3], "Throw SIVA charge", aim_charge=boss, quiet=True)
            else:
                post(r, i, r.pose[i][:3], "Locate Aksis" if aksis else "Locate Vosik", quiet=True, wait_charge=True)
        elif owner is not None or j.get("held") or j["thing"] not in loose or r.now >= j["until"]:
            del jobs[i]
        else:
            dist = math.dist(r.pose[i][:3], loose[j["thing"]])
            if dist < j.get("best", math.inf) - 0.5:
                j.update(best=dist, check=r.now + 5)
            elif r.now >= j["check"]:
                retry[i, j["thing"]] = r.now + 15
                del jobs[i]
    taken = {j["thing"] for j in jobs.values()}
    for key, pt in loose.items():
        if cores is not None and len(jobs) >= len(cores):
            break
        choices = [i for i in free - jobs.keys() if r.now >= retry.get((i, key), 0)]
        if key not in taken and choices:
            i = min(choices, key=lambda i: r.way(r.pose[i], pt))
            jobs[i] = dict(thing=key, until=r.now + 20)
    for i, j in jobs.items():
        if not j.get("held"):
            post(r, i, loose[j["thing"]], "Pick up SIVA charge", pickup=j, rush=True, quiet=True)


def cannon_trigger(cannon, aligned, now):
    """Aim before launching, then hold the trigger for the attached round."""
    # Lab tuning for the hold and retry cadence. The release frame is unverified.
    start = cannon.get("pressed")
    if start is not None:
        if now < start + 2.5:
            return True
        del cannon["pressed"]
        cannon["retry"] = now + 0.45
        return False
    if aligned and now >= cannon.get("retry", 0):
        cannon["pressed"] = now
        return True
    return False


def steer(r, bot, me, now):
    # An intro trigger can switch jobs midway through an entrance jump.
    # Finish the active arc before firing or accepting a pickup order.
    if r.mem.get("in_arena") and bot.i in r.hands.air:
        return r.hands.fly(bot,me,{},now)
    if r.mem.get("guard_walk") or r.mem.get("foundry_exit") or r.mem.get("den_exit") or bot.i in r.mem.get("den_crossing",()):
        return passage_inputs(r, bot, me, now)
    job = r.orders.get(bot.i, {})
    if job.get("wait_charge"):
        return {"yaw": bot.yaw}
    if job.get("aim_charge") is not None:
        x, y, z = (a - b for a, b in zip(job["aim_charge"], me))
        yaw = math.atan2(y, x)
        # Brain.step limits turn speed from the last steered heading.
        # Its combat aim may already point at the boss before the body turns.
        prior = getattr(bot, "_steered", None)
        heading = prior[0] if prior and now - prior[1] < 0.3 else bot.yaw
        aligned = abs(math.remainder(yaw - heading, math.tau)) < 0.06
        hit = cannon_trigger(job["cannon"], aligned, now) if "cannon" in job else aligned and now % 0.6 < 0.25
        return {"yaw": yaw, "pitch": -math.atan2(z - 1.5, math.hypot(x, y)), "hit": hit}
    if job.get("pickup") and 1.8 <= math.dist(me[:3], job["at"]) < 3.0 and abs(me[2] - job["at"][2]) < 1.5:
        # The mesh ends beside a dispenser. Walk the last step to the item.
        return r.hands.walk(bot, me, job["at"], now, straight=True, near=0.5)
    if job.get("pickup") and math.dist(me[:3], job["at"]) < 1.8:
        job["pickup"]["asked"] = True
        at = job["at"]
        return {"yaw": math.atan2(at[1] - me[1], at[0] - me[0]), "use": True, "square": 3}
    if job.get("use_station") and math.dist(me[:3], job["at"]) < 2:
        at = job["at"]
        return {"yaw": math.atan2(at[1] - me[1], at[0] - me[0]), "use": True}
    return None


def bias(r, bot, order, name, enemy, me, distance):
    if name in ("sq_machine", "sq_machine__boss") and "charges" in r.mem:
        return -100.0
    if name in ("sq_shank_center", "sq_shank_left", "sq_shank_right"):
        return -80.0 if order.get("guard_lane") is not None else -12.0
    return 0.0


def cannons(r, free, inv):
    """Track unique new drops at fallen captains and match the Servitor element."""
    jobs = r.mem.setdefault("cannons", {})
    seen = r.mem.setdefault("captain_seen", {})
    drops = r.mem.setdefault("cannon_drops", {})
    loose = {x["thing"]:tuple(x["at"][:3]) for x in inv.others if x["by"] is None}
    targets = {}
    servitors = r.mem.setdefault("servitor_seen",{})
    charge_drops = r.mem.setdefault("drops",{})
    for _,e,name in r.enemies(lambda n:n.startswith(("cannon_captain[","promise_servitor["))):
        squad = name.split("__")[0]
        element = squad.rsplit("_",1)[-1]
        if element not in ("solar","arc","void") or not r.alive(squad):
            continue
        if not 0 <= r.now-e.get("pos_t",-math.inf) < 0.5:
            continue
        at = tuple(e["pos"][:3])
        if ".sq_captain_" in squad:
            seen[squad] = (at,r.now,set(loose))
            drops.pop(squad,None)
        elif ".sq_servitor_" in squad:
            targets.setdefault(element,[]).append(at)
            servitors[squad] = (at,r.now,set(loose))
            charge_drops.pop(squad,None)
    for tracked,fallen,duration in ((seen,drops,6),(servitors,charge_drops,15)):
        for squad,(at,t,prior) in list(tracked.items()):
            if not r.alive(squad):
                if r.now-t < 2:
                    fallen[squad] = (at,r.now+duration,prior)
                del tracked[squad]
        for squad,(_,until,_) in list(fallen.items()):
            if r.now >= until:
                del fallen[squad]
    # Match both directions. Ignore old weapons, overlapping deaths and
    # stacks of unidentified loot. Never infer ownership from distance.
    # Pin each unique drop to the death that produced it. Later Servitors
    # can die on the same plate while runners are still crossing the room.
    ready = r.mem.setdefault("charge_sources",{})
    # A charge and a cannon may share a plate. Follow the confirmed
    # handle when a bot pressing interact receives the other pickup.
    runners = r.mem.setdefault("charges",{})
    for i,gun in list(jobs.items()):
        if gun.get("held") or gun["thing"] in loose or r.now >= gun["until"]:
            continue
        try:
            owner = inv.on(gun["thing"])
        except OSError:
            continue
        pickup = runners.get(owner)
        if owner in free and owner not in jobs and pickup and pickup.get("asked") and not pickup.get("held"):
            del runners[owner], jobs[i]
            if gun.get("asked") and i in free:
                try:
                    if inv.on(pickup["thing"]) == i:
                        runners[i] = pickup
                except OSError:
                    pass
            gun["asked"] = True
            jobs[owner] = gun
    # Keep the identity while the same loose handle stays at its drop.
    # A pickup can select a different charge on the same crowded plate.
    for key,at in list(ready.items()):
        if key in loose and math.dist(loose[key],at) < 4:
            continue
        del ready[key]
        try:
            owner = inv.on(key)
        except OSError:
            continue
        job = runners.get(owner)
        gun = jobs.get(owner)
        if owner in free and gun and gun.get("asked") and not gun.get("held") and gun["thing"] in loose:
            # Keep the identified cannon available for a new runner.
            del jobs[owner]
            r.mem.setdefault("unclaimed_guns",{})[gun["thing"]] = (gun["element"],loose[gun["thing"]],owner)
            for i,other in list(runners.items()):
                if other["thing"] == key:
                    del runners[i]
            job = runners[owner] = dict(thing=key,asked=True,until=r.now+20)
        if owner in free and job and job.get("asked") and not job.get("held"):
            job["thing"] = key
    unclaimed = r.mem.get("unclaimed_guns",{})
    for key,(element,origin,prior) in list(unclaimed.items()):
        if key not in loose or math.dist(loose[key],origin)>1:
            del unclaimed[key]
            continue
        available = free - jobs.keys() - runners.keys()
        if available:
            i = min(available-{prior} or available,key=lambda b:r.way(r.pose[b],loose[key]))
            jobs[i] = dict(thing=key,element=element,origin=origin,until=r.now+12)
            del unclaimed[key]
    matches = {}
    for fallen,radius in ((drops,3),(charge_drops,4)):
        for squad,(at,_,prior) in fallen.items():
            matches[squad] = [k for k,p in loose.items() if k not in prior and k not in ready and math.dist(p,at)<radius]
    # An older death expiring cannot resolve a previously ambiguous item.
    uncertain = r.mem.setdefault("ambiguous_drops",set())
    uncertain.intersection_update(loose)
    uncertain.update(k for k in loose if sum(k in keys for keys in matches.values()) > 1)
    assigned = {j["thing"] for j in jobs.values()} | {j["thing"] for j in r.mem.get("charges",{}).values()}
    for squad,keys in matches.items():
        if len(keys)!=1:
            continue
        key = keys[0]
        if key in uncertain or key in assigned:
            continue
        if squad in charge_drops:
            ready[key] = charge_drops.pop(squad)[0]
            continue
        eligible = free - jobs.keys() - r.mem.get("charges",{}).keys()
        if not eligible:
            continue
        i = min(eligible,key=lambda b:r.way(r.pose[b],loose[key]))
        jobs[i] = dict(thing=key,element=squad.rsplit("_",1)[-1],origin=loose[key],until=r.now+12)
        del drops[squad]
    for i,j in list(jobs.items()):
        key = j["thing"]
        try:
            owner = inv.on(key)
        except OSError:
            del jobs[i]
            continue
        if i not in free or r.now >= j["until"]:
            # An expired walk does not destroy the drop. Reassign only
            # the same unowned handle still at its identified location.
            if (not j.get("held") and owner is None and key in loose and
                    "origin" in j and math.dist(loose[key],j["origin"])<=1):
                r.mem.setdefault("unclaimed_guns",{})[key] = (j["element"],j["origin"],i)
            del jobs[i]
            continue
        if owner == i and j.get("asked"):
            if not j.get("held"):
                j.update(held=True,until=r.now+45)
            options = targets.get(j["element"],[])
            # The loose item list cannot distinguish a cannon and a
            # charge dropped together on one plate. Let the gunners
            # clear the captain first, without cutting short a held shot.
            if options and "pressed" not in j:
                blocked = [p for p,t,_ in seen.values() if 0 <= r.now-t < .5]
                blocked.extend(p for p,_,_ in drops.values())
                options = [p for p in options if all(math.dist(p,q)>=4 for q in blocked)]
            if options:
                target = min(options,key=lambda p:math.dist(p,r.pose[i][:3]))
                post(r,i,r.pose[i][:3],"Fire matching cannon",aim_charge=target,cannon=j,quiet=True)
            else:
                if j.pop("pressed", None) is not None:
                    j["retry"] = r.now + 0.45
                post(r,i,r.pose[i][:3],"Watch for matching Servitor",wait_charge=True,quiet=True)
        elif owner is None and not j.get("held") and key in loose:
            post(r,i,loose[key],"Pick up " + j["element"] + " cannon",pickup=j,rush=True,quiet=True)
        else:
            del jobs[i]
            continue
        free.remove(i)


def guard_approach(r):
    """Keep the party together from the last air lock to the intro fight."""
    box = getattr(r,"vol",{}).get("tv_intro")
    if not box or r.mem.get("in_arena"):
        return False
    if not r.mem.get("guard_walk"):
        if not any(inside(r.vol[k],r.you) for k in ("guard_caves_phase.tv_air_lock_2",
                   "guard_caves_phase.tv_air_lock_3") if k in r.vol):
            return False
        r.mem["guard_walk"] = True
        # The first players can change phase before the last teammates
        # clear the lock. Retain only consecutive, same-level footsteps.
        trail = []
        last = r.you[:3]
        for p in reversed(r.B.YOUR_STEPS[-24:]):
            if math.dist(last,p)>2 or abs(p[2]-r.you[2])>1:
                break
            trail.append(tuple(p))
            last = p
        r.mem.update(cave_path=trail[::-1],cave_seen=r.now)
    if r.you is None:
        for b in r.free():
            r.order(b.i,"steps",at=r.pose[b.i][:3],hold_lip=True,put=False,why="Wait for leader")
        # A revive pauses the walk. Preserve the last grounded route for
        # trailing bots only while the ghost remains at the trail end.
        ghost = getattr(r.B,"YOU_DOWN",{}).get("pos")
        trail = r.mem.get("cave_path")
        if ghost and trail and math.dist(ghost[:3],trail[-1])<=3 and 0<=r.now-r.mem["cave_seen"]<=.65:
            r.mem["cave_seen"] = r.now
        r.mem.pop("guard_sample",None)
        r.mem.pop("guard_lip",None)
        return True
    here = tuple(r.you[:3])
    prev = r.mem.get("guard_sample")
    r.mem["guard_sample"] = r.now,here
    drop = r.mem.get("guard_drop")
    if not drop and prev:
        dt = r.now-prev[0]
        dz = prev[1][2]-here[2]
        if 0<dt<.6 and 3*dt<dz<=65*dt and math.dist(prev[1][:2],here[:2])<5:
            lip = r.mem.setdefault("guard_lip",prev[1])
            if lip!=prev[1] and lip[2]-here[2]>7 and math.dist(lip[:2],here[:2])<14:
                drop = r.mem["guard_drop"] = lip
        else:
            r.mem.pop("guard_lip",None)
    if drop:
        # Follow the observed descent only from the lip. Late teammates
        # still need to walk the last metres of the corridor.
        for b in r.free():
            pos = r.pose[b.i][:3]
            if pos[2]<=box[1][2]+2:
                continue
            at = drop if pos[2]>=drop[2]-1 and math.dist(pos[:2],drop[:2])>2 else here
            r.order(b.i,"steps",at=at,rig_drop=True,put=False,why="Descend to Perfection Complex")
        if here[2]>box[1][2]+2:
            return True
    # A brief trigger crossing can happen while the back of the team
    # is still on the entrance steps. Do not require a second crossing.
    if inside(box,here) or (r.st.get("squads",{}).get("sq_intro") or {}).get("n",0)>0:
        r.mem["guard_entered"] = True
    if r.mem.get("guard_entered") and all(math.dist(r.pose[b.i][:3],here)<16 for b in r.free()):
        r.mem["in_arena"] = True
        r.mem.pop("guard_walk",None)
        return False
    cave_follow(r)
    return True


def containment(r):
    """Collect fresh Servitor drops and split the exposed cores among carriers."""
    if "guard_phase.o_boss_start" in r.st.get("objects",{}):
        # Keep the fresh boss trigger clear while the player collects
        # rewards. Return to the nearest lane instead of crowding them.
        lanes = [p for name,p in r.obj.items() if name.startswith("o_servitor_plate[")]
        if lanes:
            for b in r.free():
                at = min(lanes,key=lambda p:math.dist(r.pose[b.i][:3],p))
                r.order(b.i,"guard",at=at,thing=at,r=5,reach=40,put=False,own=True,why="Hold before Aksis")
        return
    if guard_approach(r):
        return
    if r.mem.get("in_arena"):
        # Raid.steer only runs on bots with orders. Keep a final
        # movement order until the entrance jump actually lands.
        for b in r.free():
            if b.i in r.hands.air:
                r.order(b.i,"steps",at=r.pose[b.i][:3],put=False,why="Land in arena")
    cores = {name:r.obj[name] for name,state in r.st.get("objects",{}).items()
             if name.startswith("exhaust_vent_controller.exhaust_vent[") and name.endswith(".o_exhaust_vent")
             and not state.get("dead") and name in r.obj}
    inv = r.B.carried(r.hands.game(),r.now)
    if inv is None:
        return
    free = {b.i for b in r.free()}
    cannons(r,free,inv)
    if not cores:
        r.mem["before_power"] = {x["thing"] for x in inv.others}
        for field in ("charges","servitor_seen","drops","charge_sources"):
            r.mem.pop(field,None)
    else:
        servitor_charges(r, free, inv, cores)
    # A runner who just threw a charge stays in the arena between waves.
    # Otherwise normal follow behaviour can pull them back to the leader.
    lanes = [p for name,p in r.obj.items() if name.startswith("o_servitor_plate[")]
    infantry = [r.obj[f"o_servitor_plate[{j}]"] for j,side in enumerate(("left","mid","right"))
                if f"o_servitor_plate[{j}]" in r.obj and any(
                    (r.st.get("squads",{}).get(f"sq_{side}_infantry[{n}]") or {}).get("n",0)>0
                    for n in range(3))]
    # Two nearby captains can die before anyone sees the far lane.
    # Use recent observations to redirect unoccupied fighters.
    captains = [at for at,t,_ in r.mem.get("captain_seen",{}).values() if 0<=r.now-t<.5]
    if (infantry or captains) and not cores:
        # Dispatch at least one free fighter per reported lane before
        # doubling up. Keep cannon and charge carriers on their jobs.
        idle = free - r.mem.get("charges",{}).keys()
        while idle:
            for at in captains or infantry:
                if not idle:
                    break
                i = min(idle,key=lambda j:math.dist(r.pose[j][:3],at))
                idle.remove(i)
                r.order(i,"guard",at=at,thing=at,r=5,reach=40,put=False,own=True,
                        why="Clear cannon captain" if captains else "Clear infantry lane")
        return
    if lanes and (cores or r.mem.get("captain_seen") or r.mem.get("cannons") or r.mem.get("defending")):
        r.mem["defending"] = True
        for i in sorted(free - r.mem.get("charges",{}).keys()):
            at = min(lanes,key=lambda p:math.dist(r.pose[i][:3],p))
            r.order(i,"guard",at=at,thing=at,r=5,reach=40,put=False,own=True,why="Guard Servitor lane")


def servitor_charges(r, free, inv, cores=None):
    ready = r.mem.get("charge_sources",{})
    if not ready and not r.mem.get("charges"):
        return
    charges(r,ready,free,cores,volley=ready,aksis=cores is None)


PARTS = {"foundry_phase": foundry, "guard_phase": containment}
STEER = {"foundry_phase": steer, "guard_phase": steer, "nest_boss_phase": steer}
def den_bias(r, bot, order, name, enemy, me, distance):
    if order.get("den_damage") and name in ("sq_machine","sq_machine__boss"):
        return -100.0
    return 0.0


BIAS = {"foundry_phase": bias, "nest_boss_phase":den_bias}


def inside(bounds, pos):
    # Poses are at the feet. A standing player's torso can be inside a
    # volume even when the floor lies a little below its lower plane.
    return pos is not None and all(a <= v <= b for a, b, v in
                                   zip(*bounds, (pos[0], pos[1], pos[2] + 0.9)))


def nest_entry(previous, current, memory):
    """Carry the trail through continuous Nest transitions, never through a wipe."""
    if (previous and previous[1] == current[1] and memory.get("route") and
            (previous[0],current[0]) in (("nest_exit_phase","horizon_cinematic_phase"),
                                        ("horizon_cinematic_phase","horizon_phase"))):
        return {**{k:memory[k] for k in ("observed","route") if k in memory},
                "wall_approach":True}
    if (previous and previous[0] == "nest_boss_phase" and current == ("nest_exit_phase",previous[1])
            and memory.get("den_exit") and memory.get("route")):
        return {**{k:memory[k] for k in ("observed","jump","route") if k in memory},
                "leaving_den":True}
    if (previous and previous[0] == "nest_phase" and current == ("nest_boss_phase",previous[1])
            and memory.get("route")):
        return {**{k:memory[k] for k in ("observed","jump","route") if k in memory},
                "den_arrived":set()}
    if (previous and previous[0] == "foundry_phase" and current == ("nest_phase",previous[1])
            and memory.get("foundry_exit") and memory.get("route")):
        return {**{k:memory[k] for k in ("observed","jump","route") if k in memory}, "leaving_yard":True}
    return {}


def passage_trail(mem, pos, now, mesh=None):
    """Record a moving leader's route. A jump needs ascent, descent and a level landing."""
    route = mem.setdefault("route", [])
    previous = mem.get("observed")
    if pos is None or not all(math.isfinite(x) for x in pos[:3]):
        mem.pop("observed", None)
        mem.pop("jump", None)
        route.clear()
        return route
    point = tuple(pos[:3])
    mem["observed"] = now, point
    # Near the bottom of a shaft a normal poll can span more than
    # five metres vertically. Only extend a fall already in progress.
    falling = (previous and mem.get("jump",{}).get("cave") and
               point[2]<previous[1][2] and math.dist(point[:2],previous[1][:2])<2 and
               previous[1][2]-point[2] <= 26*(now-previous[0]))
    if not previous or not 0 < now-previous[0] <= 0.65 or (math.dist(point,previous[1]) > 5 and not falling):
        mem.pop("jump", None)
        route[:] = [(point,None)]
        return route
    dz = point[2]-previous[1][2]
    velocity = dz/(now-previous[0])
    # A short hop toward a lower platform can peak before the second
    # poll. Distinguish it from walking uphill using the local floor.
    hop = False
    if "jump" not in mem and 2 < velocity <= 3 and dz > 0.6 and mesh is not None:
        floors = mesh.locate_all(*point,0.3,3)
        # Missing geometry alone cannot distinguish stairs from a hop.
        launch = mesh.locate_all(*previous[1],0.3,1)
        hop = (any(abs(previous[1][2]-p[2]) < 0.5 for _,p in launch)
               and not any(abs(point[2]-p[2]) < 0.5 for _,p in floors))
    if "jump" not in mem and (velocity > 3 or hop):
        # A poll just after takeoff may have recorded the first fraction
        # of the ascent as a walking point. Keep the grounded lip instead.
        if (len(route) > 1 and route[-1] == (previous[1],None)
                and previous[1][2]-route[-2][0][2] > 0.5
                and math.dist(previous[1][:2],route[-2][0][:2]) < 0.6):
            route.pop()
        mem["jump"] = {"at":previous[0],"top":point,"stable":0}
    # The Den vent is a drop, so there is no takeoff arc. Keep the
    # last lip until the leader has demonstrably reached the fight floor.
    if ("jump" not in mem and mem.get("den_floor") is not None and mesh is not None
            and velocity < -1 and dz < -0.25
            and any(mesh.islands[i] == mem["den_floor"] and 4 <= route[-1][0][2]-q[2] <= 15
                    for i,q in mesh.locate_all(point[0],point[1],None,4,6))):
        mem["jump"] = {"at":previous[0],"top":route[-1][0],"stable":0,"drop":True,"falls":0}
    if "jump" not in mem and mem.get("cave_walk") and velocity < -3 and dz < -0.35:
        # The shaft has several unmeshed landings. Track one descent
        # at a time and wait for evidence of level travel at the bottom.
        mem["jump"] = {"at":previous[0],"top":route[-1][0],"stable":0,
                       "drop":True,"cave":True,"falls":0}
    jump = mem.get("jump")
    if jump:
        if (mem.get("cave_walk") and not jump.get("drop") and velocity < -3
                and point[2]<route[-1][0][2]-1 and not jump.get("cave")):
            jump.update(cave=True,falls=0)
        if jump.get("drop") or jump.get("cave"):
            if velocity < -2:
                jump["falls"] += 1
            if velocity > 1:
                jump["reversed"] = True
        if point[2] > jump["top"][2]:
            jump["top"] = point
        # A shallow descent can span multiple polls at a high ledge.
        if velocity < -1 or (dz <= -0.15 and jump["top"][2]-point[2] > 0.25):
            jump["descending"] = True
        # Two slow samples can straddle the apex of a high jump.
        if jump.get("descending") and abs(velocity) < 1 and abs(dz) < 0.15:
            if not jump["stable"]:
                jump["landing"] = previous[1]
            jump["stable"] += 1
        else:
            jump["stable"] = 0
        start = route[-1][0]
        limit = 27 if jump.get("cave") else 17 if jump.get("drop") else 12
        # A shaft landing at the deadline still needs a poll to confirm
        # level movement. Use the time of the actual landing sample.
        # Repeated substeps can put an exact deadline a few picoseconds
        # past three seconds on long runs.
        deadline = jump["at"] + 3 + 1e-7
        waiting = jump.get("cave") and (jump["stable"] >= 2 or
                  (jump["stable"] == 1 and previous[0] <= deadline))
        if (now > deadline and not waiting) or (not jump["stable"] and math.dist(point,start) > limit):
            mem.pop("jump")
            route[:] = [(point,None)]
        elif jump["stable"] >= 2:
            # Confirm level travel, then use the beginning of that stretch.
            # The leader may already be several metres past the far lip.
            landing = jump["landing"]
            rise = landing[2]-start[2]
            # The Foundry wall has overlapping platforms. For a high
            # landing the apex may be only a little above the platform.
            # Require a sampled downslope and sustained level movement.
            clearance = 0.25 if 4 < rise <= 8 else 0.6
            # Deeper jumps also need a nearby floor under the observed
            # landing. A stationary report below the map is insufficient.
            supported = -4 <= rise <= 8
            if -8 <= rise < -4 and mesh is not None:
                supported = any(-0.25 <= landing[2]-floor[2] <= 1.2
                                and math.dist(landing[:2],floor[:2]) <= 0.4
                                for _,floor in mesh.locate_all(*landing,0.4,3))
            if jump.get("cave"):
                if math.dist(point[:2],landing[:2]) < 0.7:
                    return route
                valid = (not jump.get("reversed") and jump["falls"] >= 3 and -25 <= rise <= -3
                         and math.dist(start[:2],landing[:2]) <= 8)
            elif jump.get("drop"):
                valid = (not jump.get("reversed") and jump["falls"] >= 3 and -15 <= rise <= -4
                         and math.dist(start[:2],landing[:2]) <= 5 and mesh is not None
                         and any(mesh.islands[i] == mem.get("den_floor") and abs(q[2]-landing[2]) <= 0.6
                                 for i,q in mesh.locate_all(*landing,0.2,1)))
            else:
                valid = (jump.get("descending") and jump["top"][2] > max(start[2],landing[2])+clearance
                         and supported and math.dist(start,landing) <= 11)
            if valid:
                route.append((landing,start if jump.get("drop") else jump["top"]))
                for step in (previous[1],point):
                    if math.dist(step,route[-1][0]) >= 0.7:
                        route.append((step,None))
            else:
                route[:] = [(point,None)]
            mem.pop("jump")
    elif velocity < -3 or math.dist(point,route[-1][0]) > 3.5:
        route[:] = [(point,None)]
    elif math.dist(point,route[-1][0]) >= 0.7:
        route.append((point,None))
    del route[:-200]
    return route


def landing_spaces(mesh, point):
    """Keep side landings within takeoff range on the same supported surface."""
    floors = mesh.locate_all(*point,0.25,1)
    if not floors or not hasattr(mesh,"islands"):
        return [point]
    poly,base = floors[0]
    height = point[2]-base[2]
    if not -0.25 <= height <= 1.2:
        return [point]
    spots = [point]
    def floor_at(x,y):
        for i,p in mesh.locate_all(x,y,base[2],0,2):
            if mesh.islands[i] == mesh.islands[poly] and abs(p[2]-base[2]) <= 0.3:
                return p
    for n in range(18):
        dx,dy = 0.82*math.cos(n*math.pi/9),0.82*math.sin(n*math.pi/9)
        x,y = point[0]+dx,point[1]+dy
        p = floor_at(x,y)
        if p and all(floor_at(x+u,y+v) for u,v in (
                (-dx/2,-dy/2),(.18,0),(-.18,0),(0,.18),(0,-.18))):
            spots.append((x,y,p[2]+height))
    return spots


def passage_slot(r,mesh,i,goal,reserved):
    """Reserve across polls, including bots that are still flying."""
    spaces = r.mem.setdefault("landing_spaces",{})
    if goal not in spaces:
        if len(spaces) >= 32:
            spaces.pop(next(iter(spaces)))
        spaces[goal] = landing_spaces(mesh,goal)
    busy = [p[:3] for j,p in r.pose.items() if i != j and p is not None]
    if r.you is not None:
        busy.append(r.you[:3])
    busy.extend(s["to"] for s in r.hands.air.values() if "to" in s)
    busy.extend(reserved)
    def clearance(p):
        return min((math.dist(p[:2],q[:2]) for q in busy if abs(p[2]-q[2]) < 1.6),default=99)
    spot = next((p for p in spaces[goal] if clearance(p) >= 0.74),None)
    if spot is not None:
        reserved.append(spot)
        return spot


def passage(r, crossing=None):
    """Follow the leader between encounters, delaying each jump until the landing is known."""
    nav = getattr(getattr(r,"B",None),"NAV",None)
    mesh = getattr(nav,"nm",None)
    route = passage_trail(r.mem,r.you,r.now,mesh)
    reserved = []
    followers = [b for b in r.free() if crossing is None or b.i in crossing]
    for rank,b in enumerate(sorted(followers,key=lambda b:b.i),1):
        i = b.i
        me = tuple(r.pose[i][:3])
        if not route or i in r.hands.air:
            r.order(i,"steps",at=me,hold_lip=True,put=False,why="Wait for landing")
            continue
        # Stay behind by distance, but never stop halfway through a gap.
        end = len(route)-1
        left = 1.4*rank
        while end and left > 0 and route[end][1] is None:
            left -= math.dist(route[end][0],route[end-1][0])
            end -= 1
        near = min(range(end,-1,-1),key=lambda n:math.dist(me,route[n][0]))
        # Rounding at the midpoint can leave both waypoints inside the
        # stop radius. Consume any reached walking point before steering.
        # The steps controller stops on horizontal distance. A small
        # floor-height difference must not hold a reached waypoint.
        while near < end and route[near+1][1] is None:
            step = route[near+1][0]
            if abs(me[2]-step[2]) > 1 or math.dist(me[:2],step[:2]) > 0.55:
                break
            near += 1
        gap = math.dist(me,route[near][0])
        if gap > 3 and r.mem.get("cave_walk") and near==0 and gap<=10:
            # A checkpoint can spawn the team spread across the entry
            # before the leader has supplied a trail. Stay on its level.
            entry = r.vol.get("horizon_trench_phase.tv_complete_phase")
            aim = route[0][0]
            if (entry and inside(entry,me) and inside(entry,aim)
                    and abs(me[2]-aim[2])<0.5 and route[0][1] is None):
                r.order(i,"steps",at=aim,r=0.45,put=False,why="Join cave entrance")
                continue
        if gap > 3:
            # Rejoin the observed trail only over a connected walking route.
            # A discontinuity in leader telemetry is not a jump instruction.
            aim = route[near][0]
            path = nav.path(me,aim) if nav and (gap <= 35 or any(r.mem.get(k) for k in ("leaving_yard","foundry_exit","den_exit","leaving_den"))) else None
            if path and math.dist(path[-1][:3],aim) < 2:
                r.order(i,"stand",at=aim,put=False,why="Rejoin raid passage")
            else:
                r.order(i,"steps",at=me,put=False,why="Wait for a connected trail")
            continue
        # If straight steps catch on a corner, walk around it on the
        # mesh. Only look ahead on this side of the next recorded leap.
        progress = r.mem.setdefault("passage_progress", {})
        old, since = progress.setdefault(i,(me,r.now))
        if math.dist(old,me) > 0.45 or near >= end:
            progress[i] = me,r.now
        elif r.now - since >= 1:
            ahead = near
            while ahead < end and route[ahead+1][1] is None and math.dist(me,route[ahead][0]) < 3:
                ahead += 1
            aim = route[ahead][0]
            path = nav.path(me,aim) if nav and ahead > near else None
            if path and math.dist(path[-1][:3],aim) < 1:
                r.order(i,"stand",at=aim,put=False,why="Walk around passage obstruction")
                continue
        dest, top = route[near][0], None
        if near < end:
            following, apex = route[near+1]
            if apex is None:
                dest = following
                if r.mem.get("trench_walk") or r.mem.get("leaving_den") or r.mem.get("wall_approach"):
                    # The trench and Nest hallway have long unmapped stretches.
                    # One short sample per decision loses ground even at
                    # walking speed. Look ahead only over straight steps.
                    for j in range(near+2,min(near+5,end+1)):
                        ahead, jump = route[j]
                        if jump is not None or math.dist(me,ahead)>3 or abs(me[2]-ahead[2])>1:
                            break
                        if math.dist(me,dest)+math.dist(dest,ahead)>math.dist(me,ahead)+0.04:
                            break
                        dest = ahead
            elif gap <= 0.9:
                shaft = r.mem.get("cave_walk") and following[2] <= route[near][0][2]-3
                drop = apex == route[near][0] and (shaft or r.mem.get("den_floor") is not None)
                reach = 28 if shaft else 17 if drop else 12
                slot = passage_slot(r,mesh,i,following,reserved) if mesh else following
                if slot is not None and math.dist(me,slot) <= reach:
                    dest, top = slot, me if drop else apex
                else:
                    dest = me
        elif route[near][1] is not None and gap <= 0.9:
            # Preserve the assigned spacing until the leader moves on.
            dest = me
        r.order(i,"steps",at=dest,top=top,r=0.45,hold_lip=dest==me,put=False,why="Follow raid passage")


def passage_inputs(r, bot, me, now):
    if r.orders.get(bot.i,{}).get("rig_drop"):
        return descent_inputs(r.orders[bot.i],bot,me)
    if bot.i in r.hands.air:
        return r.hands.fly(bot,me,{},now)
    job = r.orders[bot.i]
    if job.get("hold_lip"):
        return {"yaw":bot.yaw,"speed":0.0}
    if job.get("top"):
        if math.dist(me[:3],job["at"]) <= 1:
            return {"yaw":bot.yaw,"speed":0.0}
        return r.hands.fly(bot,me,{"top":job["top"],"to":job["at"]},now)
    return None


for _phase in ("nest_phase","nest_exit_phase","horizon_trench_phase"):
    PARTS[_phase] = passage
    STEER[_phase] = passage_inputs


def farm_grid(objects, volumes):
    """Index the 56578 cylinder rows, cross-checking the four occupied start volumes."""
    # Sections are in object order. Start monitor order is different.
    # See tools/raidbench/WRATH.md for the calibration source.
    grid = {}
    for section, (first, end, axis, sign, pad, start) in enumerate((
            (0, 24, 1, 1, 0, (2, 2)), (24, 43, 0, -1, 2, (1, 2)),
            (43, 62, 1, -1, 3, (4, 1)), (62, 86, 0, 1, 1, (3, 5)))):
        names = [f"guard_caves_phase.o_cylinder[{i}]" for i in range(first,end)]
        points = [objects.get(name) for name in names]
        if any(not p or len(p) != 3 or not all(map(math.isfinite, p)) for p in points):
            raise ValueError("Incomplete cylinder placements")
        # Columns advance along the bridge. Row zero is closest to it.
        # Derive the pitch from consecutive cylinders in one column.
        # Skip the wider gap between adjacent columns.
        gaps = [abs(a[axis]-b[axis]) for a,b in zip(points,points[1:])
                if abs(a[1-axis]-b[1-axis]) < 1]
        if not gaps:
            raise ValueError("Missing cylinder spacing")
        pitch = sorted(gaps)[len(gaps)//2]
        if pitch <= 1:
            raise ValueError("Invalid cylinder spacing")
        zero = min(sign*p[axis] for p in points)
        column, across = -1, None
        for name, p in zip(names, points):
            if across is None or abs(across-p[1-axis]) > 1:
                column += 1
                across = p[1-axis]
            coordinate = (sign*p[axis]-zero)/pitch
            row = round(coordinate)
            key = (section,column,row)
            if column >= (6 if len(names) == 24 else 5) or not 0 <= row < 6 or abs(row-coordinate) > .2 or key in grid:
                raise ValueError(f"Ambiguous cylinder {name}")
            grid[key] = name
        bounds = volumes.get(f"guard_caves_phase.tv_puzzle_start[{pad}]")
        initial = objects.get(grid.get((section,*start)))
        # The map holds the cylinder origin, not a player's feet.
        if not bounds or not initial or not all(lo <= v <= hi for lo,hi,v in zip(*bounds,initial)):
            raise ValueError(f"Start pad mismatch in section {section}")
    return grid


def farm_target(grid, section, column_bits, row_bits):
    """Return the named cylinder for a complete pair of binary display readings."""
    if type(section) is not int or not 0 <= section < 4:
        raise ValueError("Unknown section")
    values = []
    for bits in (column_bits, row_bits):
        if not isinstance(bits,str) or len(bits) not in (3,4) or set(bits)-set("01"):
            raise ValueError("Invalid monitor reading")
        values.append(int(bits,2))
    if (section,*values) not in grid:
        raise ValueError("No cylinder at this coordinate")
    return grid[(section,*values)]


def farm_path():
    """Use the same private map folder as the sandbox and local router."""
    import sys
    from pathlib import Path
    env = os.environ
    if env.get("D1_WRATH_FARM"):
        return Path(env["D1_WRATH_FARM"])
    if env.get("D1_SANDBOX_MAPS"):
        maps = Path(env["D1_SANDBOX_MAPS"])
    elif env.get("D1_SANDBOX_DATA"):
        maps = Path(env["D1_SANDBOX_DATA"])/"maps"
    else:
        if sys.platform == "win32":
            user = Path(env.get("LOCALAPPDATA") or Path.home()/"AppData/Local")
        elif sys.platform == "darwin":
            user = Path.home()/"Library/Application Support"
        else:
            user = Path(env.get("XDG_DATA_HOME") or Path.home()/".local/share")
        maps = user/"ProjectTiger/sandbox/maps"
    return maps/"raid_promise.farm.json"


def farm_layout(r):
    """Use only private, calibrated layouts for the current build."""
    import json
    try:
        path = farm_path()
        with open(path, encoding="utf-8") as stream:
            doc = json.load(stream)
        if not isinstance(doc, dict) or doc.get("build") != "56578" or doc.get("world") != WORLD:
            return {}
        objects = {c["name"]:tuple(c["at"]) for c in doc["cells"]}
        grid = farm_grid(objects, r.vol)
        if len(doc["cells"]) == 86 and all(grid[c["section"],c["column"],c["row"]] == c["name"]
                                             for c in doc["cells"]):
            return {k:objects[name] for k,name in grid.items()}
    except (OSError, KeyError, TypeError, ValueError, IndexError, RuntimeError):
        pass
    return {}


def farm_step(me, target, points):
    """Find the first bounded leap in a shortest chain of known landings."""
    queue = [(tuple(me[:3]), None)]
    left = set(points)
    for here, first in queue:
        if math.dist(here, target) <= 1:
            return first or target
        for p in sorted(left, key=lambda p:(math.dist(p,target),p)):
            if math.dist(here,p) <= 11 and abs(here[2]-p[2]) <= 2:
                left.remove(p)
                queue.append((p, first or p))


def farm_slots(crew, poses, pads, grid, retained=None):
    # At most five bots compete for four starts. A nearby bot can be
    # the only viable runner for another pad, so assign the group together.
    from itertools import permutations
    retained = retained or {}
    costs = {}
    survivors = {}
    for section, pad in enumerate((0,2,3,1)):
        start = middle(pads[pad])
        points = [p for k,p in grid.items() if k[0] == section]
        if not points:
            return {}
        first = min(points, key=lambda p:math.dist(p,start))
        for i in crew:
            gap = math.dist(poses[i][:3],start)
            assigned = retained.get(section) == i
            if (assigned or gap <= 11) and farm_step(poses[i],first,points) is not None:
                costs[section,i] = gap
                if assigned:
                    survivors[section] = i
    # Keep established runners on their own chains even when several
    # jumps separate them from the start. Newcomers must reach a pad.
    choices = ((sum(costs[pair] for pair in enumerate(group)),group)
               for group in permutations(crew,4) if all(pair in costs for pair in enumerate(group))
               and all(group[s] == i for s,i in survivors.items()))
    group = min(choices,default=(0,()))[1]
    return dict(enumerate(group)) if group else survivors


def on_start(bounds, pos):
    """Match the local router's feet-to-torso check for shallow switches."""
    if pos is None:
        return False
    lo, hi = bounds
    return (lo[0] <= pos[0] <= hi[0] and lo[1] <= pos[1] <= hi[1]
            and pos[2]+.9 >= lo[2] and pos[2] <= hi[2])


def farm_open(r):
    return any(level and key.split(".")[-1] in ("d_puzzle_device_control","d_air_lock_1")
               for key,level in r.st.get("doors",{}).items())


def farm_descent(r, crew, puzzle):
    """Repeat a witnessed drop only after level travel on a mapped cylinder."""
    if not puzzle or "farm_home" in r.mem:
        r.mem.pop("farm_descent",None)
        return set()
    now = getattr(r,"now",r.st.get("phase_s",0))
    track = r.mem.setdefault("farm_descent",{"cave_walk":True})
    previous = track.get("observed")
    # Slow initial acceleration can otherwise replace the last grounded
    # point before the shaft detector observes a full falling sample.
    if previous and 0 < now-previous[0] <= .65:
        dt = now-previous[0]
        if abs(r.you[2]-previous[1][2]) <= .25*dt and math.dist(r.you[:2],previous[1][:2])<=2:
            track["level"] = (now,r.you[:3],list(track.get("route",())))
        if r.you[2]<previous[1][2]-2*dt and "launch" not in track:
            track["launch"] = track.get("level")
    else:
        track.pop("launch",None)
        track.pop("level",None)
    route = passage_trail(track,r.you,now)
    if previous and (not 0 < now-previous[0] <= .65 or len(route)==1):
        track.pop("entry",None)
    if "entry" not in track:
        for j in range(len(route)-1,0,-1):
            landing,top = route[j]
            if top is None:
                continue
            lip = route[j-1][0]
            path = [p for p,_ in route[:j]]
            launch = track.get("launch")
            if launch and now-launch[0]<=4 and math.dist(launch[1],lip)<=2:
                lip = tuple(launch[1])
                path = [p for p,_ in launch[2]]+[lip]
                if top[2] < lip[2]:
                    top = lip
            if not 3 <= lip[2]-landing[2] <= 25:
                break
            if "layout" not in r.mem:
                r.mem["layout"] = farm_layout(r)
            points = r.mem["layout"].values()
            dest = min(points,key=lambda p:math.dist(p,landing),default=None)
            if dest and math.dist(dest,landing)<=1 and math.dist(lip[:2],dest[:2])<=8:
                track["entry"] = (lip,top,dest,now+20,path)
            break
    if "entry" not in track:
        if "jump" not in track and previous and r.you[2]>=previous[1][2]:
            track.pop("launch",None)
        return set()
    lip,top,dest,until,path = track["entry"]
    if now >= until or r.you[2] > dest[2]+3:
        r.mem.pop("farm_descent",None)
        return set()
    busy = set()
    for i in crew:
        me = r.pose[i][:3]
        if i in r.hands.air:
            r.order(i,"steps",at=me,put=False,hold_lip=True,why="Finish Server Farm descent")
        elif math.dist(me,lip)<=1 and math.dist(me[:2],dest[:2])<=8:
            r.order(i,"steps",at=dest,top=top,farm_drop=True,put=False,why="Follow observed cylinder drop")
        else:
            near = min(range(len(path)),key=lambda j:math.dist(me,path[j]))
            if math.dist(me,path[near])>2 or me[2]<=dest[2]+2:
                continue
            end = near
            while end<min(near+2,len(path)-1) and math.dist(path[end],path[end+1])<=2:
                end += 1
            r.order(i,"steps",at=path[end],r=.5,put=False,why="Reach observed Server Farm lip")
        busy.add(i)
    return busy


def gather_farm(r, crew, pads, ready):
    """Spread from the player's first switch over verified cylinder tops."""
    group = r.mem.get("gather")
    if farm_open(r):
        r.mem.pop("gather",None)
        return set()
    at_start = any(on_start(p,r.you) for p in pads)
    if not at_start:
        r.mem.pop("farm_wait",None)
    if not group and (ready or len(crew)<4 or not at_start or r.mem.get("farm_wait")):
        return set()
    if "layout" not in r.mem:
        r.mem["layout"] = farm_layout(r)
    grid = r.mem["layout"]
    if not grid:
        return set()
    targets = [min((pt for k,pt in grid.items() if k[0]==s),
                   key=lambda pt:math.dist(pt,middle(pads[pad])))
               for s,pad in enumerate((0,2,3,1))]
    points = set(grid.values())
    now = r.st.get("phase_s",0)
    if not group:
        candidates = [i for i in crew if any(math.dist(r.pose[i][:3],p) <= 2 for p in points)]
        if len(candidates)<4:
            return set()
        order = min(permutations(candidates,4), key=lambda ids:sum(
            math.dist(r.pose[i][:3],p) for i,p in zip(ids,targets)))
        group = r.mem["gather"] = dict(ids=order,until=now+45)
        # Remember the player's confirmed entry cylinder. The leader
        # may be far away at the monitor by the time the room opens.
        r.mem["farm_home"] = min(points,key=lambda p:math.dist(r.you[:3],p))
    ids = group["ids"]
    if now >= group["until"] or not set(ids).issubset(crew):
        if now >= group["until"]:
            r.mem["farm_wait"] = at_start
        r.mem.pop("gather",None)
        return set()
    if ready and all(on_start(pads[pad],r.pose[i]) for i,pad in zip(ids,(0,2,3,1))):
        r.mem.setdefault("runners",{})["slots"] = dict(enumerate(ids))
        r.mem.pop("gather",None)
        return set()
    for i,target in zip(ids,targets):
        step = farm_step(r.pose[i],target,points)
        if step is not None:
            r.order(i,"steps",at=step,cylinder=True,put=False,why="Reach Server Farm start")
    return set(ids)


def farm_runners(r, crew, pads):
    if "layout" not in r.mem:
        r.mem["layout"] = farm_layout(r)
    grid = r.mem["layout"]
    if not grid or not all(pads) or farm_open(r):
        r.mem.pop("runners", None)
        return set()
    call = r.st.get("farm")
    now = r.st.get("phase_s",0)
    team = r.mem.setdefault("runners", {})
    if call is None:
        if team.pop("reading", None) is not None:
            # Preserve identities on a retry even if a landing is now
            # several jumps away from that runner's starting pad.
            slots = team.get("slots")
            team.clear()
            if slots:
                team["slots"] = slots
        if now > team.setdefault("until",now+150):
            team.pop("slots",None)
            return set()
    elif not (isinstance(call,list) and len(call)==3 and all(type(k) is int for k in call) and tuple(call) in grid):
        return set()
    # A fast operator can activate the monitor before the first idle tick,
    # or after the followers have stopped waiting. Keep trying on section
    # zero while the last runner approaches. Never swap established holders.
    if call is None or call[0] == 0:
        slots = team.get("slots")
        if not slots or len(slots)<4 or not set(slots.values()).issubset(crew):
            team["slots"] = farm_slots(crew,r.pose,pads,grid,slots)
            team.pop("reading",None)
            team.pop("off",None)
            for section in range(4):
                team.pop(section,None)
    elif team.get("slots"):
        # A future runner can fall without breaking an accepted hold.
        # Fill that vacancy only while all earlier holders are present.
        slots = team["slots"]
        if (not set(slots.values()).issubset(crew)
                and all(slots.get(s) in crew for s in range(call[0]))):
            revised = farm_slots(crew,r.pose,pads,grid,slots)
            if len(revised)==4 and all(revised[s]==i for s,i in slots.items() if i in crew):
                if revised[call[0]] != slots.get(call[0]):
                    team.pop("reading",None)
                    team.pop("off",None)
                team["slots"] = revised
    if not team.get("slots"):
        return set()
    if call is not None and len(team["slots"]) == 4:
        s = call[0]
        dest = grid[tuple(call)]
        i = team["slots"][s]
        retry = r.st.get("farm_retry",0)
        if team.get("reading") != call or team.get("retry") != retry:
            team["retry"] = retry
            team["reading"] = list(call)
            # A player already standing on the requested cylinder has to
            # step off and return. Never count the initial position as entry.
            if i in crew and math.dist(r.pose[i][:3],dest) <= 1.8:
                team["off"] = min((p for k,p in grid.items() if k[0]==s and p!=dest),
                                  key=lambda p:math.dist(p,dest))
            else:
                team.pop("off",None)
            team[s] = dest
        if "off" in team and team["slots"][s] in crew and math.dist(
                r.pose[team["slots"][s]][:3],team["off"]) <= 1:
            del team["off"]
    busy = set()
    for s,i in team.get("slots",{}).items():
        if i not in crew:
            continue
        dest = team.get(s, middle(pads[(0,2,3,1)[s]]))
        points = [p for k,p in grid.items() if k[0]==s]
        if call and call[0]==s:
            dest = team.get("off",dest)
        if s not in team:
            dest = min(points,key=lambda p:math.dist(p,dest))
        step = farm_step(r.pose[i],dest,points)
        if step is not None:
            busy.add(i)
            r.order(i,"steps",at=step, cylinder=True, keep=True, put=False, why="holds Server Farm cylinder")
    return busy


def clear_farm_landing(r, crew):
    busy = set()
    # A spare standing on the displayed cylinder makes the landing
    # ambiguous. Wait one jump away while the assigned runner enters.
    slots = r.mem.get("runners",{}).get("slots",{})
    call = r.st.get("farm")
    if len(slots)==4 and call and r.mem["runners"].get("reading")==call:
        grid = r.mem["layout"]
        dest = grid[tuple(call)]
        parking = r.mem.setdefault("farm_parking",{})
        for i in set(crew)-set(slots.values()):
            pos = r.pose[i][:3]
            if parking.get(i)==dest:
                del parking[i]
            if math.dist(pos,dest)<=1.8 and i not in parking:
                options = [p for k,p in grid.items() if k[0]==call[0] and p!=dest
                           and math.dist(pos,p)<=11 and abs(pos[2]-p[2])<=2]
                if options:
                    parking[i] = min(options,key=lambda p:math.dist(p,pos))
                    if "farm_home" in r.mem:
                        r.mem.setdefault("farm_spares",set()).add(i)
            if i in parking:
                r.order(i,"steps",at=parking[i],cylinder=True,put=False,why="Clear Server Farm landing")
                busy.add(i)
    else:
        r.mem.pop("farm_parking",None)
    return busy


def observe_farm_exit(r,crew):
    """Keep the operator's continuous route up from the cylinder floor."""
    state = r.mem.get("farm_exit")
    if state is None:
        if "farm_home" not in r.mem:
            return
        state = r.mem["farm_exit"] = {}
    now = getattr(r,"now",r.st.get("phase_s",0))
    if "farm_home" not in r.mem and now > state.setdefault("until",now+90):
        r.mem.pop("farm_exit",None)
        return
    route = passage_trail(state,r.you,now)
    if len(route)<2:
        state.pop("path",None)
        state.pop("next",None)
        state.pop("released",None)
        return
    if "path" not in state:
        for j in range(len(route)-1,0,-1):
            landing,top = route[j]
            if top is None:
                continue
            lip = route[j-1][0]
            if landing[2]-lip[2]<2:
                return
            launch = min(r.mem["layout"].values(),key=lambda p:math.dist(p,lip))
            if math.dist(launch,lip)>1 or math.dist(launch,landing)>11:
                return
            state["path"] = [(launch,None)]+route[j:]
            break
    path = state.get("path")
    if not path:
        return
    # The live trail rolls over while the operator visits the monitors.
    # Keep a bounded copy for runners who must stay on their cylinders.
    for j in range(len(route)-1,-1,-1):
        if route[j]==path[-1]:
            path.extend(route[j+1:])
            break
    else:
        r.mem.pop("farm_exit",None)
        return
    if len(path)>1000 or any(top is None and math.dist(path[j-1][0],p)>2
                             for j,(p,top) in enumerate(path) if j):
        r.mem.pop("farm_exit",None)
        return
    if farm_open(r) and not state.get("released"):
        # A late operator may climb after the runners already regrouped.
        # Route any spare still on the grid to the same takeoff point.
        others = {i for i in crew if any(math.dist(r.pose[i][:3],p)<=2
                                        for p in r.mem["layout"].values())}
        if others or "farm_home" in r.mem:
            r.mem["farm_home"] = path[0][0]
            r.mem.setdefault("farm_return",set(r.mem.get("farm_members",()))).update(others)
            state["released"] = True


def leave_farm(r,crew):
    state = r.mem.get("farm_exit",{})
    path = state.get("path")
    if not path or not farm_open(r):
        return set()
    progress = state.setdefault("next",{})
    busy = set()
    for i in crew:
        me = r.pose[i][:3]
        if i not in progress:
            if math.dist(me,path[0][0])>1 or i in r.hands.air:
                continue
            progress[i] = 1
        j = progress[i]
        if i in r.hands.air:
            r.order(i,"steps",at=me,put=False,hold_lip=True,why="Finish Server Farm jump")
            busy.add(i)
            continue
        while j<len(path) and math.dist(me,path[j][0])<=.65:
            j += 1
        if j > progress[i]:
            state["until"] = getattr(r,"now",r.st.get("phase_s",0))+90
        progress[i] = j
        if j==len(path):
            if "jump" in state:
                r.order(i,"steps",at=me,put=False,hold_lip=True,farm_up=True,why="Wait for exit landing")
                busy.add(i)
            continue
        dest,top = path[j]
        if top is not None:
            if math.dist(me,path[j-1][0])>1 or math.dist(me,dest)>11:
                continue
            r.order(i,"steps",at=dest,top=top,farm_up=True,put=False,why="Climb out of Server Farm")
        elif math.dist(me,dest)<=3:
            r.order(i,"steps",at=dest,r=.45,put=False,why="Follow Server Farm exit")
        else:
            continue
        busy.add(i)
    return busy


def return_from_farm(r, crew):
    """Rejoin at the observed entry using the same short, known landings."""
    home = r.mem.get("farm_home")
    if not home or not farm_open(r):
        return set()
    now = r.st.get("phase_s",0)
    targets = r.mem.setdefault("farm_return",set(r.mem.pop("farm_members",())))
    targets.update(r.mem.pop("farm_spares",()))
    deadline = r.mem.setdefault("farm_return_until",now+45)
    points = set(r.mem["layout"].values())
    targets.intersection_update(crew)
    for i in list(targets):
        pos = r.pose[i][:3]
        if now >= deadline or math.dist(pos,home) <= 1:
            targets.remove(i)
            continue
        step = farm_step(pos,home,points)
        if step is None and i not in r.hands.air:
            targets.remove(i)
            continue
        r.order(i,"steps",at=step or home,cylinder=True,put=False,why="Return to Server Farm entrance")
    if not targets:
        for name in ("farm_home","farm_return","farm_return_until"):
            r.mem.pop(name,None)
    return targets


def farm_inputs(r, bot, me, now):
    if bot.i in r.hands.air:
        return r.hands.fly(bot,me,{},now)
    job = r.orders[bot.i]
    if job.get("farm_drop") or job.get("farm_up") or r.mem.get("cave_walk") or r.mem.get("lower_cave"):
        return passage_inputs(r,bot,me,now)
    if not job.get("cylinder"):
        return r.hands.work(bot,me,now)
    at = job["at"]
    if 1 < math.dist(me[:3],at) <= 11 and abs(me[2]-at[2]) <= 2:
        top = ((at[0]+me[0])/2,(at[1]+me[1])/2,max(at[2],me[2])+1.6)
        return r.hands.fly(bot,me,{"top":top,"to":at},now)
    return {"yaw":bot.yaw,"speed":0.0}


STEER["guard_caves_phase"] = farm_inputs


def cave_follow(r):
    """Keep the route through stacked cave floors when a step changes height."""
    path = r.mem.setdefault("cave_path",[])
    now = r.now
    last = r.mem.get("cave_seen")
    r.mem["cave_seen"] = now
    if r.you is None or last is None or now-last>0.65:
        path.clear()
    if r.you is not None:
        p = tuple(r.you[:3])
        if path and (math.dist(path[-1][:2],p[:2])>4 or abs(p[2]-path[-1][2])>6):
            path.clear()
        if not path or math.dist(path[-1],p)>=0.7:
            path.append(p)
        del path[:-180]
    mesh = getattr(r.B.NAV,"nm",None)
    progress = r.mem.setdefault("cave_progress",{})
    for rank,b in enumerate(sorted(r.free(),key=lambda b:b.i),1):
        i = b.i
        me = tuple(r.pose[i][:3])
        if not path or i in r.hands.air:
            r.order(i,"steps",at=me,hold_lip=True,put=False,why="Wait for cave trail")
            continue
        end = max(0,len(path)-1-2*rank)
        near = min(range(end,-1,-1),key=lambda j:math.dist(path[j],me))
        dest = path[near]
        if math.dist(dest,me)>10:
            r.order(i,"steps",at=me,hold_lip=True,put=False,why="Wait for cave trail")
            continue
        for j in range(near+1,min(end+1,near+5)):
            if math.dist(me[:2],path[j][:2])>3.5:
                break
            dest = path[j]
            if abs(dest[2]-me[2])>1:
                break
        old,since = progress.setdefault(i,(me,now))
        if math.dist(me,old)>.55 or math.dist(me,dest)<.55:
            progress[i]=me,now
            since=now
        top = None
        if mesh is not None and (abs(dest[2]-me[2])>1 or now-since>.85):
            # Only bridge a short step to a visited floor, never a floor
            # directly below it on another storey.
            for j in range(min(near+5,end),near,-1):
                q = path[j]
                if not 1<math.dist(me,q)<7 or math.dist(me[:2],q[:2])>4.5:
                    continue
                if not any(math.dist(p,q)<.45 for _,p in mesh.locate_all(*q,.25,3)):
                    continue
                dest = q
                top = ((me[0]+q[0])/2,(me[1]+q[1])/2,max(me[2],q[2])+.8)
                break
            # A poll can straddle a narrow landing. Use the exported
            # bridge endpoint only if the leader passed it on this trail.
            if top is None and hasattr(mesh,"jump"):
                ahead = path[near+1:min(near+9,end+1)]
                for poly,_ in mesh.locate_all(*me,.6,3):
                    for _,a,bp,kind in mesh.jump[poly]:
                        if kind!="bridge" or math.dist(me,a)>1.3 or math.dist(me,bp)>6:
                            continue
                        if not any(math.dist(bp,p)<1.6 for p in ahead):
                            continue
                        floors = [q for _,q in mesh.locate_all(*bp,.2,3) if math.dist(q,bp)<1]
                        if not floors or math.dist(floors[0],me)<1:
                            continue
                        dest = tuple(floors[0])
                        top = ((me[0]+dest[0])/2,(me[1]+dest[1])/2,max(me[2],dest[2])+.8)
                        break
                    if top:
                        break
        r.order(i,"steps",at=dest,top=top,r=.45,put=False,why="Follow lower cave")


def server_farm(r):
    """Follow the leader's trail and hold visited starting pads until the lights turn on."""
    way = r.B.YOUR_STEPS
    pads = [r.vol.get(f"guard_caves_phase.tv_puzzle_start[{i}]") for i in range(4)]
    doors = r.st.get("doors", {})
    ready = any(v and k.split(".")[-1] == "d_server_farm_lights" for k, v in doors.items())
    held = r.mem.setdefault("starts", {})
    # The trail deliberately omits airborne samples. Keep grounded players
    # on their switches through a jump, without pursuing an airborne leader.
    trail_live = bool(way) and r.you is not None and math.dist(way[-1], r.you[:3]) <= 3
    puzzle = (not ready and not farm_open(r) and all(pads) and r.you is not None and
              min(math.dist(r.you[:3], middle(p)) for p in pads) <= 55)
    trench_exit = r.vol.get("horizon_trench_phase.tv_complete_phase")
    ambient = r.vol.get("guard_caves_phase.tv_spawn_ambient")
    if ambient and not ready and not puzzle and "farm_home" not in r.mem:
        if inside(ambient,r.you) and all(inside(ambient,r.pose[b.i]) for b in r.free()):
            if not r.mem.get("lower_cave"):
                r.mem["cave_path"] = [p for p,_ in r.mem.get("route",[]) if inside(ambient,p)]
                r.mem["cave_seen"] = r.now
                r.mem["lower_cave"] = True
        if r.mem.get("lower_cave"):
            cave_follow(r)
            return
        if trench_exit and inside(trench_exit,r.you):
            r.mem["cave_walk"] = True
        if r.mem.get("cave_walk"):
            r.mem["trench_walk"] = True
            passage(r)
            return
    r.mem.pop("cave_walk",None)
    r.mem.pop("lower_cave",None)
    if not puzzle:
        held.clear()
    crew = sorted(b.i for b in r.free())
    busy = farm_descent(r,crew,puzzle)
    if all(pads) and not busy:
        busy = gather_farm(r,crew,pads,ready)
    if ready and not busy:
        busy = farm_runners(r, crew, pads)
    elif farm_open(r):
        r.mem.pop("runners",None)
    if "farm_home" in r.mem and busy:
        r.mem["farm_members"] = tuple(r.mem.get("runners",{}).get("slots",{}).values()) or tuple(busy)
    busy.update(clear_farm_landing(r,crew))
    observe_farm_exit(r,crew)
    busy.update(return_from_farm(r,crew))
    busy.update(leave_farm(r,[i for i in crew if i not in busy]))
    crew = [i for i in crew if i not in busy]
    for i, slot in list(held.items()):
        if i not in crew or not on_start(pads[slot], r.pose[i]) or on_start(pads[slot], r.you):
            del held[i]
    rank = 0
    for i in crew:
        me = r.pose[i][:3]
        if i not in held and puzzle and trail_live and len(held) < 3:
            for n, pad in enumerate(pads):
                if n in held.values() or not on_start(pad, me) or on_start(pad, r.you):
                    continue
                if any(on_start(pad, point) for point in way):
                    held[i] = n
                    break
        if i in held:
            r.order(i, "steps", at=me, keep=True, put=False, why="holds Server Farm start")
            continue
        if not trail_live:
            r.order(i, "steps", at=me, put=False, why="waits for Server Farm landing")
            continue
        rank += 1
        # Follow recent footsteps, including bends around the cylinders.
        # A missing stretch of trail is not permission to cross a gap.
        end = max(0, len(way) - 1 - 2 * rank)
        # At a backtrack or crossing, resume on the most recent equal point.
        near = min(range(end, -1, -1), key=lambda j: math.dist(way[j], me))
        if math.dist(way[near], me) > 3:
            continue
        target = near
        while target < min(end, near + 2) and math.dist(way[target], way[target+1]) <= 2:
            target += 1
        r.order(i, "steps", at=way[target], r=0.5, put=False, why="follows Server Farm trail")


PARTS["guard_caves_phase"] = server_farm


def firing_places(r, name):
    """Estimate sightlines from nearby walkable polygons until the game supplies rays."""
    cache = r.mem.setdefault("firing_places", {})
    if name in cache:
        return cache[name]
    target = r.obj[name]
    nm, rooms = r.ground(target)
    if not rooms:
        return []
    main = max(rooms, key=rooms.get)
    x, y = (int(v // 8) for v in target[:2])
    candidates = {j for gx in range(x-5, x+6) for gy in range(y-5, y+6)
                  for j in nm._grid.get((gx, gy), ()) if nm.islands[j] == main}
    line = getattr(r.B, "mesh_sightline", r.B.clear_shot)
    cache[name] = [nm.cent[j] for j in candidates if math.dist(target, nm.cent[j]) < 38
                   and line(target, nm.cent[j])]
    return cache[name]


def den_volley(r, available):
    """Group new drops while all three lane dispensers are open."""
    banks = [k for k in range(3) if all(r.st.get("doors", {}).get(f"d_nest_grenade_{side}[{k}]") == 1
                                        for side in ("left", "center", "right"))]
    arena = r.vol.get("tv_quarantine_area")
    if not arena:
        return
    inv = r.B.carried(r.hands.game(), r.now)
    if len(banks) != 1:
        for key in ("den_bank", "den_items", "den_ready", "den_collect", "charges", "retry_charge"):
            r.mem.pop(key, None)
        if inv is not None:
            r.mem["before_power"] = {x["thing"] for x in inv.others}
        return
    if inv is None or "before_power" not in r.mem:
        return
    if r.mem.get("den_bank") != banks[0]:
        r.mem["den_bank"] = banks[0]
        for key in ("den_items", "den_ready", "den_collect", "charges", "retry_charge"):
            r.mem.pop(key, None)
    if "den_items" not in r.mem:
        drops = {x["thing"]: x["at"] for x in inv.others if x["by"] is None
                 and x["thing"] not in r.mem["before_power"] and inside(arena, x["at"])}
        # Device coordinates are absent from this export. Require several
        # separated drops instead of taking the first loose weapon.
        if not 2 <= len(drops) <= 6 or not any(math.dist(a,b) > 5 for a in drops.values() for b in drops.values()):
            return
        # Inventory scans may discover the three lanes on different ticks.
        # Allow time for the last one before freezing the candidate set.
        if r.now < r.mem.setdefault("den_collect", r.now + 0.8):
            return
        r.mem["den_items"] = drops
    items = r.mem["den_items"]
    charges(r, items, available, volley=items)
    jobs = r.mem.get("charges", {})
    holding = [i for i,j in jobs.items() if j.get("held")]
    if holding:
        deadline = r.mem.setdefault("den_ready", r.now + 12)
        if len(holding) < len(jobs) and r.now < deadline:
            for i in holding:
                post(r, i, r.pose[i][:3], "Wait for the volley", wait_charge=True, quiet=True)


def den_approach(r):
    """Keep late jumpers on the trail until each reaches the fight floor."""
    arrived = r.mem.get("den_arrived")
    if arrived is None:
        return
    start = r.vol.get("tv_start_fight")
    mesh = getattr(r.B.NAV,"nm",None)
    if mesh and start and "den_floor" not in r.mem:
        floors = mesh.locate_all(*middle(start),2,1)
        r.mem["den_floor"] = mesh.islands[floors[0][0]] if floors else None
    floor = r.mem.get("den_floor")
    for i,pos in r.pose.items():
        if i in arrived or i in r.hands.air:
            continue
        if start and inside(start,pos):
            arrived.add(i)
        elif mesh and floor is not None:
            if any(mesh.islands[j] == floor and abs(p[2]-pos[2]) <= 1.2
                   for j,p in mesh.locate_all(*pos[:3],0.4,1)):
                arrived.add(i)
        elif not start or math.dist(pos[:3],middle(start)) <= 15:
            arrived.add(i)
    crossing = r.mem["den_crossing"] = set(r.pose)-arrived
    if crossing:
        passage(r,crossing)


def den_watch(r, available, monitors):
    """Send spare runners toward opposite sightlines before a monitor lights."""
    if not hasattr(r,"ground"):
        return
    if not monitors and any(r.st.get("doors",{}).get(f"d_nest_grenade_center[{k}]")==1 for k in range(3)):
        r.mem["watch_until"] = r.now+4
    if not monitors and r.now >= r.mem.get("watch_until",0):
        r.mem.pop("watch",None)
        return
    if "watch" not in r.mem and not monitors:
        name = "promise_nest_boss_monitor_hard[0].countdown_monitor_damageable_1"
        if name not in r.obj or "tv_start_fight" not in r.vol:
            return
        if "watch_spots" not in r.mem:
            origin = middle(r.vol["tv_start_fight"])
            spots = firing_places(r,name)
            # The middle screen can be seen from both side lanes.
            near = sorted(spots,key=lambda p:math.dist(origin,p))
            chosen = []
            for _ in range(2):
                options = [p for p in near if all(math.dist(p,q)>20 for q in chosen)]
                if not options:
                    break
                chosen.append(min(options[:10],key=lambda p:r.way(origin,p)))
            r.mem["watch_spots"] = chosen
        pending = set(available)
        watch = r.mem["watch"] = {}
        for p in r.mem["watch_spots"]:
            if pending:
                i = min(pending,key=lambda j:r.way(r.pose[j],p))
                pending.remove(i)
                watch[i] = p
    for i,p in r.mem.get("watch",{}).items():
        if i not in available:
            continue
        if monitors:
            name = monitors[0][0]
            if p in firing_places(r,name):
                r.order(i,"shoot",key=("o",name),at=p,here=False,walk=True,run=True,
                        rush=True,put=False,why="Watch lit monitor")
        else:
            post(r,i,p,"Watch monitor lane",radius=0.7,run=True)


def den_cover(r, i):
    """Hold separate positions when the player reaches the fight trigger."""
    start = r.vol.get("tv_start_fight")
    if not start or not inside(start,r.you):
        return None
    mesh = getattr(r.B.NAV,"nm",None)
    if not mesh:
        return None
    spots = r.mem.setdefault("den_cover",{})
    if i not in spots:
        center = middle(start)
        angle = (2*i-1)*math.pi/5
        x,y = center[0]+4*math.cos(angle),center[1]+4*math.sin(angle)
        floor = mesh.locate_all(*center,0.3,1)
        spots[i] = next((p for j,p in mesh.locate_all(x,y,center[2],0,1)
                         if floor and mesh.islands[j] == mesh.islands[floor[0][0]]
                         and inside(start,p)),None)
    p = spots[i]
    return p if p and math.dist(p[:2],r.you[:2]) >= 1.5 else None


def den_room_choice(r, rooms, target):
    """Follow the player's branch after the routes to offered rooms diverge."""
    if r.you is None:
        return target
    for name,bounds in rooms.items():
        if inside(bounds,r.you):
            return name
    nav = getattr(getattr(r,"B",None),"NAV",None)
    if not nav or len(rooms)<2:
        return target
    if set(r.mem.get("room_paths",{})) != set(rooms):
        routes = {}
        for name,bounds in rooms.items():
            x,y,_ = middle(bounds)
            path = nav.path(r.you[:3],(x,y,bounds[0][2]+0.5))
            if not path or not inside(bounds,path[-1]):
                return target
            routes[name] = [tuple(r.you[:3]),*path]
        r.mem["room_paths"] = routes
    def distance(a,b):
        dx,dy = b[0]-a[0],b[1]-a[1]
        x,y = r.you[0]-a[0],r.you[1]-a[1]
        t = min(1,max(0,(x*dx+y*dy)/max(1e-6,dx*dx+dy*dy)))
        return math.hypot(x-t*dx,y-t*dy)
    ranked = sorted((min(distance(a,b) for a,b in zip(path,path[1:])),name)
                    for name,path in r.mem["room_paths"].items())
    if ranked[0][0]<=1.5 and ranked[1][0]-ranked[0][0]>=1:
        return ranked[0][1]
    return target


def den(r, shooters):
    """Shoot the active monitor and gather in a lit clean room before closing it."""
    if r.st.get("doors",{}).get("d_door_nest_boss")==1 or r.mem.get("den_exit"):
        if not r.mem.get("den_exit"):
            # Start a fresh outbound trail instead of replaying the vent
            # the party used to enter the fight.
            for key in ("route","jump","observed","den_floor","den_crossing","passage_progress",
                        "room","room_paths","watch","charges"):
                r.mem.pop(key,None)
            r.mem["den_exit"] = True
        passage(r)
        return
    den_approach(r)
    objects = r.st.get("objects", {})
    living = {n: o for n, o in objects.items() if not o.get("dead") and n in r.obj}
    available = {b.i for b in r.free()}
    if not available:
        return
    rooms = {}
    for name in living:
        if name.startswith("promise_safe_house[") and name.endswith(".force_field"):
            bounds = r.vol.get(name.split(".")[0] + ".tv_safe_house")
            if bounds:
                rooms[name] = bounds
    target = r.mem.get("room")
    if target and target not in rooms and "room_wipe_light_object" in objects:
        # Once the switch goes down, the other offered room may still be lit.
        for i in available:
            post(r, i, r.pose[i][:3], "Wait for SIVA to clear", quiet=True)
        return
    if rooms:
        if target not in rooms:
            # Stay with a teammate who already made it inside.
            def score(n):
                return (not inside(rooms[n], r.you),
                        sum(r.way(r.pose[i], r.obj[n]) for i in available))
            target = min(rooms, key=score)
        target = r.mem["room"] = den_room_choice(r,rooms,target)
        bounds = rooms[target]
        # Aim a few metres past the threshold on the room's floor.
        q = [(a + b) / 2 for a, b in zip(*bounds)]
        q[2] = bounds[0][2] + 0.5
        spot = r.on_floor(q, 6, True, bounds) or q
        if not inside(bounds, spot):
            spot = q
        if all(inside(bounds, p) for p in r.pose.values()) and (r.you is None or inside(bounds, r.you)):
            r.targets_up[target] = r.obj[target]
            shooters(r, [(target, living[target])], most=1, only=available)
            for o in r.new.values():
                if o.get("key") == ("o", target):
                    o.update(put=False, walk=False, here=True, at=None, why="Seal clean room")
        for i in available - r.new.keys():
            post(r, i, spot, "Shelter from SIVA", radius=1.5, rush=True, run=True, quiet=True)
        return
    r.mem.pop("room", None)
    r.mem.pop("room_paths", None)
    monitors = [(n, o) for n, o in living.items() if n.startswith("promise_nest_boss_monitor")
                and n.endswith(".countdown_monitor_damageable_1")]
    if monitors:
        for n, _ in monitors:
            r.targets_up[n] = r.obj[n]
        den_watch(r,available,monitors)
        shooters(r, monitors, most=3, only=available-r.new.keys())
        used = []
        for i, o in list(r.new.items()):
            if o.get("job") == "shoot" and o.get("why") != "Watch lit monitor":
                o.update(put=False, why="Destroy lit monitor")
                if o.get("here") or not hasattr(r, "ground"):
                    continue
                name = o["key"][1]
                spots = firing_places(r, name)
                # Prefer the shortest walk, with another angle for the second shooter.
                for j in [i] + sorted(available - r.new.keys())[:2]:
                    options = [p for p in spots if all(math.dist(p, q) > 4 for q in used)]
                    near = sorted(options, key=lambda p: math.dist(p, r.pose[j][:3]))[:6]
                    if not near:
                        break
                    previous = r.orders.get(j, {})
                    if previous.get("key") == ("o", name) and previous.get("at") in options:
                        at = previous["at"]
                    else:
                        at = min(near, key=lambda p: r.way(r.pose[j], p))
                    used.append(at)
                    r.order(j, "shoot", key=("o", name), at=at, here=False, walk=True,
                            run=True, rush=True, put=False, why="Find angle on monitor")
    if not monitors and "room_wipe_light_object" not in objects:
        if r.st.get("den_open"):
            r.mem.pop("watch",None)
            r.mem.pop("watch_until",None)
            if r.mem.get("charges"):
                charges(r,{},available,collect=False)
            # Monitor flankers can be a full room away when the warning
            # arrives. Regroup during damage while the Guardian is on
            # the fight platform. Keep firing and leave room to spread.
            platform = getattr(r,"vol",{}).get("tv_start_fight")
            regroup = platform and inside(platform,r.you)
            for i in available-r.new.keys():
                at = r.you[:3] if regroup else r.pose[i][:3]
                post(r,i,at,"Fire on Vosik",radius=8 if regroup else .75,full=True,den_damage=True)
            return
        den_volley(r, available)
        den_watch(r,available-r.new.keys(),monitors)
    for i in available - r.new.keys():
        spot = den_cover(r,i)
        if spot:
            post(r,i,spot,"Cover fireteam",radius=1.1)
        else:
            r.order(i, "with you", put=False, why="Cover fireteam")

COMPONENTS = tuple("o_carry_object_" + k + "_hard" for k in "abc")


def middle(box):
    return tuple((a+b)/2 for a,b in zip(*box))


def road_approach(r, start, deck):
    """Find the closest reachable road under the ramp using the rig's danger height."""
    danger = r.vol.get("tv_war_rig_danger")
    if not danger:
        return None
    center = middle(deck)
    guess = (*center[:2], middle(danger)[2])
    nav = r.B.NAV
    nm = getattr(nav, "nm", None)
    if nm is None:
        return None
    choices = sorted((p for p in nm.cent if abs(p[2]-guess[2]) < 3 and math.dist(guess,p)<22
                      and math.dist(start[:2],p[:2]) < math.dist(start[:2],center[:2])),
                     key=lambda p: math.dist(guess,p))
    for p in choices[:24]:
        if nav.path(start,p):
            return p
    return None


def part_inside(deck, pos):
    # Aim to put the dropped component inside the checkpoint. A player's
    # torso can cross the bottom of this volume before the carried part.
    return all(low <= v <= high for low,high,v in zip(*deck,pos[:3]))


def siege_intro(r):
    """Stay in place during the Siege Engine introduction."""
    if r.mem.get("wall_approach") and r.you is not None:
        passage_trail(r.mem,r.you,r.now)
    for b in r.free():
        r.order(b.i,"steps",at=r.pose[b.i][:3],hold_lip=True,quiet=True,put=False,
                why="Wait for Siege Engine intro")


PARTS["horizon_cinematic_phase"] = siege_intro
STEER["horizon_cinematic_phase"] = passage_inputs


def rig_descent(r, free):
    """Stay aboard past the crossing and follow a nearby leader off the far lip."""
    box = r.vol.get("horizon_phase.tv_spawn_loot")
    crossing = r.vol.get("tv_encounter_complete")
    you = getattr(r,"you",None)
    if not box or not crossing or you is None:
        return
    high = box[1][0]
    lead = you[:3]
    previous = r.mem.get("ride_sample")
    r.mem["ride_sample"] = (r.now,tuple(lead))
    if not (box[0][0] <= lead[0] <= crossing[1][0] and box[0][1] <= lead[1] <= box[1][1]):
        return
    # The far end of the road slopes down before the large drop. Confirm
    # separation from the deck instead of using the slope as a jump cue.
    if previous and 0 < r.now-previous[0] < 0.6 and lead[0] <= high+12:
        before = previous[1]
        if (0.3 < before[2]-lead[2] < 10 and math.dist(before,lead)<11
                and any(7 < r.pose[i][2]-lead[2] < 24 and
                        math.dist(r.pose[i][:2],lead[:2])<20 for i in free)):
            r.mem.setdefault("rig_drop",r.now)
    drop = r.mem.get("rig_drop")
    for i in sorted(free):
        pos = r.pose[i][:3]
        if drop is None:
            if (high <= pos[0] <= crossing[1][0]+12 and pos[2]>box[1][2]+35
                    and math.dist(pos,lead)<18 and abs(pos[2]-lead[2])<8):
                post(r,i,pos,"Stay on moving engine",guard_deck=True)
                free.remove(i)
        elif (r.now-drop<10 and high+22>=pos[0]>=box[0][0] and
              box[0][1]<=pos[1]<=box[1][1] and pos[2]>box[1][2]):
            aim = (min(high-6,lead[0]),lead[1],lead[2])
            r.order(i,"steps",at=aim,put=False,rig_drop=True,why="Follow engine descent")
            free.remove(i)


def descent_inputs(job, bot, me):
    pt = job["at"]
    distance = math.dist(pt[:2],me[:2])
    yaw = math.atan2(pt[1]-me[1],pt[0]-me[0]) if distance>0.2 else bot.yaw
    return {"yaw":yaw,"dir":yaw,"speed":min(1.0,distance/2)}


def trench(r):
    """Finish a late rider's descent before joining the passage trail."""
    free = {b.i for b in r.free()}
    if "rig_drop" in r.mem:
        rig_descent(r,free)
    r.mem["trench_walk"] = True
    passage(r,free)


PARTS["horizon_trench_phase"] = trench


def wall_approach(r):
    """Keep the observed hallway trail until everyone is on the road."""
    if not r.mem.get("wall_approach") or r.you is None:
        return False
    mesh = getattr(r.B.NAV,"nm",None)
    def floor(p):
        return {mesh.islands[i] for i,q in mesh.locate_all(*p[:3],.5,3)
                if abs(p[2]-q[2]) < 1.5} if mesh else set()
    common = floor(r.you)
    for p in r.pose.values():
        if not common:
            break
        common.intersection_update(floor(p))
    if common and not r.hands.air:
        for k in ("wall_approach","route","observed","jump","passage_progress"):
            r.mem.pop(k,None)
        return False
    passage(r)
    return True


def siege(r):
    """Relay parts to the engine. Only a reported holder can carry a part."""
    deck = r.vol.get("tv_war_rig_cp")
    state = r.st.get("objects", {})
    holders = r.st.get("held", {})
    active = [n for n in COMPONENTS if n in r.obj and n in state and not state[n].get("dead")]
    free = {b.i for b in r.free()}
    prev = r.mem.setdefault("fetch", {})
    assigned = {}
    runs = r.mem.setdefault("rig_parts", {})
    tired = r.mem.setdefault("exhausted", {})
    for n in list(runs):
        if n not in active or runs[n]["inc"] != state[n].get("inc"):
            del runs[n]
    if deck and r.mem.get("road") and not r.mem.get("rig_exit") and (
            active or (r.st.get("doors",{}).get("d_war_rig")==1
                       and r.now-r.mem.get("rig_repaired",r.now)<10)):
        road = r.mem["road"]
        below = r.mem.setdefault("under_rig",set())
        for i in sorted(free):
            pos = r.pose[i][:3]
            # A static walkway runs under the deployed deck. A runner
            # there cannot climb by walking toward the point overhead.
            if i in below and i in getattr(getattr(r,"hands",None),"air",{}):
                post(r,i,road,"Finish descent to ramp",ramp_descent=True,quiet=True)
                free.remove(i)
                continue
            if part_inside(deck,pos) or math.dist(pos,road)<2:
                below.discard(i)
            elif math.dist(pos[:2],middle(deck)[:2])<2 and pos[2]<deck[0][2]-5:
                below.add(i)
            if i in below:
                # The route ends at a ledge above the known road point.
                # Use the same short leap as the cave route to get down.
                descend = 2 < pos[2]-road[2] < 7 and math.dist(pos[:2],road[:2]) < 5
                post(r,i,road,"Return beneath rig to ramp",rush=True,run=True,
                     ramp_descent=descend,quiet=True)
                free.remove(i)
    if deck and active:
        goal = middle(deck)
        for name in active:
            if name not in runs:
                at = r.on_floor(r.obj[name], 5, True) or r.obj[name]
                runs[name] = dict(inc=state[name].get("inc"), at=at, by=None)
                if "road" not in r.mem:
                    r.mem["road"] = road_approach(r, at, deck)
            run = runs[name]
            key = holders.get(name)
            i = int(key[:2],16) if isinstance(key,str) and len(key)==16 and key[2:]=="00000000000bcb" else None
            # Use a reported handoff even when the release fell between
            # two bot decisions. Never send a bot back to the supply skiff.
            drop = r.st.get("rig_drops", {}).get(name)
            if key is None and drop is not None:
                run["at"] = tuple(drop[:3])
            elif key is not None and name in r.st.get("rig_local", ()) and r.you is not None:
                run["at"] = tuple(r.you[:3])
            if run["by"] is not None and run["by"] != i:
                tired[run["by"]] = r.now + 9
                run["settle"] = r.now + 1.5 if inside(deck,run["at"]) else r.now + 0.2
            run["by"] = i
            if i is None:
                continue
            if i in r.pose:
                run["at"] = tuple(r.pose[i][:3])
            if i not in free:
                continue
            free.remove(i)
            pos = run["at"]
            road = r.mem.get("road")
            # The supply skiff is already at deck height. Stay on the
            # road mesh until the carrier actually reaches the vehicle.
            near_deck = math.dist(pos[:2],goal[:2]) <= 12
            if road and math.dist(pos,goal) > math.dist(road,goal) + 3:
                run.pop("ramp",None)
            if road and math.dist(pos,road) < 2.5:
                run["ramp"] = True
            if part_inside(deck,pos):
                post(r,i,pos,"Fit engine part",fit=True,keep=True,quiet=True)
            elif run.get("ramp") or (near_deck and pos[2] >= deck[0][2] - 1):
                # The ramp belongs to the vehicle, outside the static mesh.
                # Permit forward steps across that boundary only on approach.
                post(r,i,goal,"Climb engine ramp",climb=True,keep=True,quiet=True,
                     ramp_entry=bool(road and math.dist(pos,road) < 6))
            elif road:
                post(r,i,road,"Carry to ramp",rush=True,keep=True,quiet=True)
            else:
                post(r,i,goal,"Carry engine part",quiet=True,keep=True)
        for name in active:
            run = runs[name]
            if name in holders or r.now < run.get("settle",0):
                continue
            eligible = [i for i in free if tired.get(i,0) <= r.now]
            if not eligible:
                continue
            pt = run["at"]
            # The static road path jumps between islands on the ramp.
            # Rank nearby rescuers by the actual slope distance so they
            # do not swap jobs on every step toward a dropped part.
            road = r.mem.get("road")
            ramp_drop = (run.get("ramp") and road and road[2]+1 < pt[2] <= deck[1][2]
                         and math.dist(pt[:2],goal[:2]) <= 12)
            def pickup_cost(i):
                p = r.pose[i][:3]
                distance = math.dist(p,pt) if ramp_drop and math.dist(p[:2],goal[:2])<=12 else r.way(p,pt)
                return distance - (4 if prev.get(i,{}).get("name")==name else 0)
            # A relief runner can end up on the road directly under the
            # ramp. Distance alone keeps selecting that same body forever.
            # Give another rested teammate a turn after a stalled approach.
            if ramp_drop:
                blocked = run.setdefault("ramp_blocked",{})
                available = [i for i in eligible if blocked.get(i,0) <= r.now]
                eligible = available or eligible
            i = min(eligible,key=pickup_cost)
            if ramp_drop:
                gap = math.dist(r.pose[i][:3],pt)
                last = prev.get(i,{})
                if (gap >= .35 and last.get("name")==name and last.get("at")==pt
                        and gap > last.get("best_gap",math.inf)-.35
                        and r.now-last.get("since",r.now) >= 1.5 and len(eligible)>1):
                    blocked[i] = r.now+4
                    eligible.remove(i)
                    i = min(eligible,key=pickup_cost)
            assigned[i] = {"name":name, "at":pt}
            if ramp_drop:
                gap = math.dist(r.pose[i][:3],pt)
                last = prev.get(i,{})
                if (last.get("name")==name and last.get("at")==pt and
                        gap > last.get("best_gap",math.inf)-.35):
                    assigned[i].update(best_gap=last["best_gap"],since=last["since"])
                else:
                    assigned[i].update(best_gap=gap,since=r.now)
            free.remove(i)
            # A known carrier climbed here. A part dropped on that slope
            # cannot be approached using the road below it as its floor.
            pos = r.pose[i][:3]
            if ramp_drop:
                if math.dist(pos,road) < 2.5 or (pos[2] > road[2]+1 and math.dist(pos[:2],goal[:2]) <= 12):
                    # A last sighting can trail a moving carrier. If the
                    # initial use hasn't picked up the part, approach the
                    # observed point more closely before trying again.
                    if math.dist(pos,pt)<1.2:
                        assigned[i]["near_since"] = (last.get("near_since",r.now)
                            if last.get("name")==name and last.get("at")==pt else r.now)
                    near = r.now-assigned[i].get("near_since",r.now)
                    # A lost pose on the incline can leave the part just
                    # uphill of the last observation. Probe one short step
                    # toward the deck, then return if no pickup is reported.
                    probe = near >= 1.2 and (near-1.2)%2 < 1
                    target = pt
                    if probe:
                        scale = min(1,1.5/max(.01,math.dist(pt,goal)))
                        target = tuple(a+(b-a)*scale for a,b in zip(pt,goal))
                    post(r,i,target,"Recover ramp part",grab_part=True,ramp_pickup=True,
                         close_pickup=near>=.6,probe=probe,quiet=True)
                else:
                    post(r,i,road,"Return to ramp",run=True,rush=True,quiet=True)
            else:
                post(r,i,pt,"Recover engine part",grab_part=True,run=True,rush=True,quiet=True)
        # Keep relief carriers near the parts even before the pickup
        # and during exhaustion. Returning to a distant leader between
        # handoffs can strand all three parts on the road.
        road = r.mem.get("road")
        def above_ramp(pos):
            return road and pos[2]>road[2]+1 and math.dist(pos[:2],goal[:2])<12
        # Ground routes under the rig do not connect to the deck. Never
        # chase an ascending carrier from below or walk a rider back off.
        escorts = [runs[n]["at"] for n in active if not inside(deck,runs[n]["at"])
                   and not above_ramp(runs[n]["at"])]
        for i in sorted(free):
            if not escorts:
                break
            if above_ramp(r.pose[i]):
                continue
            pt = min(escorts,key=lambda p:math.dist(p,r.pose[i][:3]))
            escorts.remove(pt)
            # Escorts may fire on the captain while the runners sprint.
            post(r,i,pt,"Escort carrier",radius=2,run=True,rig_escort=True)
        free -= r.new.keys()
        # When fewer parts remain, cover the ramp instead of running
        # back to a player who stayed behind at the first wall.
        road = r.mem.get("road")
        if road:
            for i in sorted(free):
                pos = r.pose[i][:3]
                if part_inside(deck,pos):
                    # The repair volume extends past the moving deck.
                    # While the rig is parked, bring riders off the rim.
                    centre = middle(deck)
                    inset = min(deck[1][k]-deck[0][k] for k in (0,1))*.4
                    if math.dist(pos[:2],centre[:2]) > inset:
                        post(r,i,(*centre[:2],pos[2]),"Step onto engine deck",deck_inset=inset)
                    else:
                        post(r,i,pos,"Guard engine deck",guard_deck=True)
                elif above_ramp(pos):
                    post(r,i,goal,"Finish boarding",climb=True,quiet=True,ramp_entry=True)
                else:
                    post(r,i,road,"Cover engine ramp",radius=3,run=True,rig_escort=True)
            free.clear()
    r.mem["fetch"] = assigned
    if deck and not active and r.st.get("doors",{}).get("d_war_rig")==1:
        # The ramp belongs to the rig. Only approach its original base
        # during boarding, never after the team has started travelling.
        road = r.mem.get("road")
        target = middle(deck)
        start = r.mem.setdefault("rig_repaired",r.now)
        you = getattr(r,"you",None)
        exit_box = r.vol.get("tv_encounter_complete")
        # The crossing is wider than the vehicle. Keep the rear riders
        # still until the leader passes the far side or drops below it.
        if exit_box and you and (you[0]<exit_box[0][0] or
                (you[0]<=exit_box[1][0] and you[2]<exit_box[0][2])):
            r.mem["rig_exit"] = True
        if r.mem.get("rig_exit"):
            rig_descent(r,free)
        if road and not r.mem.get("rig_exit"):
            for i in sorted(free):
                pos = r.pose[i][:3]
                aboard = part_inside(deck,pos)
                travelling = (you and pos[2]>=deck[0][2] and you[2]>=deck[0][2]-1
                              and math.dist(pos,you[:3])<18 and exit_box
                              and exit_box[0][0]-12<pos[0]<=deck[1][0])
                if travelling or (aboard and r.now-start<12):
                    post(r,i,pos,"Ride Siege Engine",guard_deck=True)
                elif r.now-start<10 and math.dist(pos,target)<26:
                    if math.dist(pos,road)<3 or (pos[2]>road[2]+1 and math.dist(pos[:2],target[:2])<12):
                        post(r,i,target,"Board Siege Engine",climb=True,quiet=True,
                             ramp_entry=True)
                    else:
                        post(r,i,road,"Approach Siege Engine",rush=True)
                else:
                    continue
                free.remove(i)
    else:
        r.mem.pop("rig_repaired",None)
        r.mem.pop("rig_exit",None)
    if wall_approach(r):
        return
    # Stagger following distances so the whole team does not stack
    # on the same point behind the player on the wall.
    for rank,i in enumerate(sorted(free)):
        r.order(i,"with you",r=5.2+1.6*rank,put=False,why="Guard the wall")


def siege_inputs(r, bot, me, now):
    if r.mem.get("wall_approach") and r.orders.get(bot.i,{}).get("job")=="steps":
        return passage_inputs(r,bot,me,now)
    job = r.orders.get(bot.i,{})
    at = job.get("at")
    if job.get("ramp_descent"):
        if bot.i not in r.hands.air and me[2]-at[2] < 2:
            return {"yaw":bot.yaw,"speed":0.0}
        top = ((at[0]+me[0])/2,(at[1]+me[1])/2,me[2]+.8)
        return r.hands.fly(bot,me,{"top":top,"to":at},now)
    if job.get("rig_drop"):
        return descent_inputs(job,bot,me)
    if "deck_inset" in job and math.dist(me[:2],at[:2]) > job["deck_inset"]:
        return r.hands.walk(bot,me,at,now,straight=True)
    if job.get("guard_deck") or "deck_inset" in job:
        return {"yaw":bot.yaw,"speed":0.0}
    if job.get("fit"):
        return {"yaw":bot.yaw, "use":True, "square":3}
    if job.get("ramp_pickup"):
        yaw = math.atan2(at[1]-me[1],at[0]-me[0])
        distance = math.dist(at,me[:3])
        if distance < (.35 if job.get("close_pickup") else 1.2):
            return {"yaw":yaw,"use":True,"square":3}
        # Avoid sprinting past the pickup on a steep downhill step.
        move = {"yaw":yaw,"dir":yaw,"speed":min(.65,distance/4),"rig_ramp":True}
        if job.get("probe"):
            move.update(use=True,square=3)
        return move
    if job.get("grab_part") and 0.65 <= math.dist(at,me[:3]) < 4 and abs(at[2]-me[2]) < 1.5:
        return r.hands.walk(bot,me,at,now,straight=True,near=0.3)
    if job.get("grab_part") and math.dist(at,me[:3]) < 0.65:
        return {"yaw":math.atan2(at[1]-me[1],at[0]-me[0]), "use":True, "square":3}
    if job.get("climb"):
        yaw = math.atan2(at[1]-me[1],at[0]-me[0])
        return {"yaw":yaw,"dir":yaw,"speed":1.0,"rig_ramp":job.get("ramp_entry",False)}
    return None


def siege_bias(r, bot, order, name, enemy, me, distance):
    if order.get("rig_escort") and name and name.split("__")[0] == "sq_p2_drop_squad_war_rig_cpt":
        return -80.0
    return 0.0


BIAS["horizon_phase"] = siege_bias
PARTS["horizon_phase"] = siege
STEER["horizon_phase"] = siege_inputs


def interrupt_posts(objects, lanes, pair=False, previous=None, rear_player=False):
    """Split the distance between the rear plates and forward interrupts."""
    vents = [objects.get(f"exhaust_vent_controller.exhaust_vent[{i}].o_exhaust_vent") for i in (0,2)]
    if len(lanes) != 3 or not all(vents):
        return lanes
    rear = lanes[1][1]
    centre = middle(vents)
    dx, dy = (centre[i]-rear[i] for i in (0,1))
    length = math.hypot(dx,dy)
    if length < 30:
        return lanes
    posts = []
    # Consecutive jumps cannot repeat a landing. After a side landing
    # its defender can cover both that plate and the rear plate. Only
    # infer a side when the observed boss clearly favours one lane.
    covered = None
    if previous is not None:
        distances = sorted((math.dist(previous[:2],p[:2]),n) for n,p in lanes)
        if distances[0][1] != lanes[1][0] and distances[1][0]-distances[0][0] > 15:
            covered = distances[0][1]
    for name,p in lanes:
        if name == covered:
            # With a rear volunteer, keep the backup a stride toward
            # the front so they can still reach a central landing.
            target = tuple((a+b)/2 for a,b in zip(p,rear)) if pair else p
            if pair and rear_player:
                target = (target[0]+6*dx/length,target[1]+6*dy/length,target[2])
            posts.append((name,target))
            continue
        if covered and not pair and name == lanes[1][0]:
            # The opposite runner may have to stun at front centre.
            # Cover their plate and the rear from the connecting deck.
            opposite = lanes[2 if covered == lanes[0][0] else 0][1]
            posts.append((name,tuple((a+b)/2 for a,b in zip(opposite,rear))))
            continue
        # With the human in the trio, keep both side runners a sprint
        # step closer to the rear. They may need to reach shelter without
        # a damage window if the human misses the central interrupt.
        span = math.dist(p[:2],rear[:2])
        inward = min(.2,7/span) if pair and span and not rear_player else 0
        posts.append((name,(p[0]+dx*16/length+(rear[0]-p[0])*inward,
                            p[1]+dy*16/length+(rear[1]-p[1])*inward,p[2])))
    return posts


def prepare_posts(r, lanes, previous=None):
    """Keep a rear option when the Guardian has not taken the rear role."""
    pair = len(r.st.get("preparing",()))==2
    volunteer = guardian_at_rear(r)
    posts = interrupt_posts(r.obj,lanes,pair,previous,volunteer)
    if not pair or volunteer or len(lanes)!=3 or posts==lanes:
        return posts
    # Cover both wings, with one runner on the connecting rear deck.
    # A previous side landing cannot immediately repeat, so its defender
    # already has the rear midpoint in that case.
    rear = lanes[1][1]
    if previous is not None and math.dist(previous[:3],rear)<=3:
        # The rear cannot repeat. Both wings now need a short approach
        # to their own side and a clear run to the low front platform.
        return interrupt_posts(r.obj,lanes,False)
    if min(math.dist(posts[i][1],rear) for i in (0,2))>32:
        wing = lanes[0][1]
        span = math.dist(wing,rear)
        if span>30:
            at = tuple(a+(b-a)*.32 for a,b in zip(wing,rear))
            # The central deck also offers a run-up to the low front
            # landing. Leave the other runner free for the far plate.
            nm = getattr(getattr(getattr(r,"B",None),"NAV",None),"nm",None)
            # Stay on the wing until the cannon team has cleared the
            # captains. The centre deck has no sightline to the far lane.
            mem = getattr(r,"mem",{})
            if nm and (mem.get("windows") or sum(bool(j.get("held")) for j in mem.get("cannons",{}).values())>=3):
                centre = tuple((a+b)/2 + .24*(c-b) for a,b,c in zip(wing,rear,lanes[2][1]))
                floors = nm.locate_all(*centre[:2],rear[2]-1,.5,1)
                if floors and math.dist(floors[0][1],rear)<28:
                    at = tuple(floors[0][1])
            posts[0] = (lanes[0][0],at)
    return posts


def spread_empowered(r, free, lanes, trio=None):
    """Assign distinct posts before the teleport without reserving busy carriers."""
    players = sorted(set(free).intersection(r.st.get("preparing", ()) if trio is None else trio))
    if not players or len(lanes) != 3 or len(players) > 3:
        return {}
    choices = list(range(3))
    if len(players) == 2:
        # The actual arena has two wing posts, one of which can cover
        # the rear. Keep the pair split even when the Guardian moves.
        if trio is None and lanes[1][0]=="o_servitor_plate[1]":
            choices.remove(1)
        elif getattr(r,"you",None) is not None:
            choices.remove(min(choices,key=lambda k:math.dist(r.you[:2],lanes[k][1][:2])))
    def cost(order):
        runs = [math.dist(r.pose[i][:3],lanes[k][1]) for i,k in zip(players,order)]
        # Near a crossing, small position changes can otherwise swap the
        # same two assignments on every poll and strand both in one lane.
        previous = getattr(r,"mem",{}).get("lane_posts",{})
        changes = sum(i in previous and previous[i]!=k for i,k in zip(players,order))
        return max(runs)+changes*2,sum(runs)
    return dict(zip(players,min(permutations(choices,len(players)),key=cost)))


def guardian_at_rear(r):
    rear = getattr(r,"obj",{}).get("o_servitor_plate[1]")
    return (rear is not None and getattr(r,"you",None) is not None
            and os.environ.get("D1_WRATH_REAR_PLAYER") == "1"
            and math.dist(r.you[:3],rear) <= 3)


def stage_interrupt(r, free, lanes, posts):
    """Move idle cannon holders and charge runners before the shield drops."""
    if not r.st.get("preparing") or len(lanes) != 3:
        return
    posts.update(spread_empowered(r, free, lanes))
    orders = getattr(r, "new", {})
    carriers = r.mem.get("charges", {})
    waiting = {i for i in free if i in posts and i in r.st["preparing"] and
               math.dist(r.pose[i][:2], lanes[posts[i]][1][:2]) > 4}
    if waiting and any(j.get("held") for j in carriers.values()):
        # Picking up the last charge at the rear can leave a side
        # runner over 40 metres from their post. Budget one sprint and
        # a turn, with a fixed deadline even if the route gets blocked.
        farthest = max(math.dist(r.pose[i][:2],lanes[posts[i]][1][:2]) for i in waiting)
        # Staggered pickups get independent deadlines. The last charge
        # must not inherit a timeout from an earlier carrier.
        for i,j in carriers.items():
            if j.get("held") and i in free:
                # With the Guardian on the rear plate, the last charge
                # may have to cross from one wing to the opposite post.
                # Keep a fixed deadline even if that carrier gets stuck.
                if "stage_until" not in j:
                    rear = guardian_at_rear(r)
                    cap = 10 if rear else 7
                    travel = farthest
                    # The central pit forces a detour between wings.
                    # Read the route once per pickup. An unreachable
                    # post must not extend a wait on every decision.
                    if rear and farthest > 45 and hasattr(r,"way"):
                        route = max(r.way(r.pose[k][:3],lanes[posts[k]][1]) for k in waiting)
                        if math.isfinite(route) and farthest < route < farthest + 60:
                            cap = 13
                            travel = route
                    j["stage_until"] = r.now + min(cap,max(5,travel/7 + .6))
                until = j["stage_until"]
                if r.now < until:
                    post(r,i,r.pose[i][:3],"Wait for interrupt coverage",wait_charge=True,quiet=True)
    for i in waiting:
        if orders.get(i,{}).get("wait_charge"):
            post(r,i,lanes[posts[i]][1],"Stage for Aksis",stage=True,quiet=True)


def aksis_cannon_volley(r, free, rally=None):
    """Use the third stun while leaving time to sprint back for density."""
    guns = r.mem.get("boss_guns")
    if not guns or r.mem.get("windows") != 3:
        return
    left = r.mem.get("rally_until",0) - r.now
    if left <= 0:
        return
    actors = [e for _,e,_ in r.enemies(lambda n:n in ("boss.sq_boss","boss.sq_boss__boss"))
              if 0 <= r.now-e.get("pos_t",-math.inf) < .5]
    if len(actors) != 1:
        return
    inv = r.B.carried(r.hands.game(), r.now)
    if inv is None:
        return
    for i,gun in guns.items():
        if i not in free:
            continue
        # Without a known return route, retain the single early shot.
        if rally is None and ("retry" in gun or left <= 11):
            continue
        # A new round needs 2.5s on the trigger. Leave two seconds for
        # aim, steering and the last few metres on the platform.
        if rally is not None and "pressed" not in gun and left <= 4.5 + math.dist(r.pose[i][:3],rally)/7:
            continue
        try:
            if inv.on(gun["thing"]) != i:
                continue
        except OSError:
            continue
        post(r,i,r.pose[i][:3],"Fire cannon at Aksis",aim_charge=tuple(actors[0]["pos"][:3]),
             cannon=gun,quiet=True)
        free.remove(i)


def final_stand(r, free):
    """Focus the observed boss after the host sees the last five percent."""
    actors = [e for _,e,_ in r.enemies(lambda n:n in ("boss.sq_boss","boss.sq_boss__boss"))
              if 0 <= r.now-e.get("pos_t",-math.inf) < .5]
    if len(actors) != 1:
        return False
    at = tuple(actors[0]["pos"][:3])
    guns = r.mem.get("boss_guns",{})
    inv = r.B.carried(r.hands.game(),r.now) if guns else None
    for i in free:
        gun = guns.get(i)
        if gun and inv is not None:
            try:
                if inv.on(gun["thing"]) == i:
                    post(r,i,r.pose[i][:3],"Fire final cannon",aim_charge=at,cannon=gun,quiet=True)
                    continue
            except OSError:
                pass
        r.order(i,"guard",at=at,thing=at,r=35,reach=95,put=False,final_fire=True,
                why="Focus Aksis in final stand")
    return True


def front_approach(r,me,at):
    """Can the runner reach the front jump without an immediate detour?"""
    d = math.dist(me[:2],at[:2])
    if not (2.5 < me[2]-at[2] < 6 and d>23):
        return True
    nm = getattr(getattr(getattr(r,"B",None),"NAV",None),"nm",None)
    if not nm:
        return True
    # Check the whole run-up. A few metres of floor on the connecting
    # deck can hide a gap wider than the short hop. Stop probing once
    # the runner can take the final leap to the front platform.
    dx,dy = (at[0]-me[0])/d,(at[1]-me[1])/d
    n,z = 0,me[2]
    while d-n>20:
        for step in ((1,6) if d-n>23 else (1,)):
            floors = nm.locate_all(me[0]+(n+step)*dx,me[1]+(n+step)*dy,z,.2,3)
            if floors:
                n += step
                z = min((p[2] for _,p in floors),key=lambda h:abs(h-z))
                break
        else:
            return False
    return True


def aksis(r):
    """Gather on one lit balcony for the duration of the density warning."""
    free = [b.i for b in r.free()]
    lit = {}
    for name, state in r.st.get("objects", {}).items():
        if not name.startswith("boss.safe_zone[") or not name.endswith(".o_lights") or state.get("dead"):
            continue
        base = name.rsplit(".", 1)[0]
        bounds = r.vol.get(base + ".tv_balcony")
        # The safe-zone object and volume centre are below the platform.
        at = r.obj.get(base + ".o_interact")
        if bounds and at and inside(bounds, at):
            lit[base] = (at, bounds)
    if not lit:
        if r.st.get("aksis_final") and final_stand(r,free):
            return
        r.mem.pop("balcony", None)
        # Count windows, not hits. A timeout can start density immediately.
        # Only the host knows whether a button press reached the actor.
        opened = bool(r.st.get("hop", {}).get("boss.ho_boss_interactable"))
        if r.mem.get("open_stun") and not opened:
            r.mem["windows"] = r.mem.get("windows", 0) + 1
            if r.mem["windows"] == 3:
                r.mem["rally_until"] = r.now + 15
        if opened and not r.mem.get("open_stun"):
            r.mem["stun_start"] = r.now
            r.mem.pop("boost_press", None)
            r.mem.pop("boost_helper", None)
            r.mem.pop("last_landing", None)
            r.mem.pop("rear_call", None)
        r.mem["open_stun"] = opened
        runner = helper = None
        rear_backup = False
        if opened and r.st.get("empowered"):
            eligible = [i for i in free if i in r.st["empowered"]]
            actors = [e for _,e,_ in r.enemies(lambda n: n in ("boss.sq_boss", "boss.sq_boss__boss"))
                      if 0 <= r.now - e.get("pos_t", -math.inf) < 0.5]
            if len(actors) == 1 and eligible:
                at = tuple(actors[0]["pos"][:3])
                r.mem["last_landing"] = at
                # Check sprint range even on the first observation. A
                # speculative plate run costs shelter time on a missed stun.
                # Reevaluate on every fresh observation in case the actor
                # moves or another empowered player becomes available.
                left = max(0, r.mem["stun_start"] + 5 - r.now)
                reachable = [i for i in eligible
                             if math.dist(r.pose[i][:2], at[:2]) <= 7*left + 2.5]
                if len(reachable)>1:
                    direct = [i for i in reachable if front_approach(r,r.pose[i],at)]
                    reachable = direct or reachable
            else:
                reachable = []
            live = [r.obj[n] for n,s in r.st.get("objects", {}).items()
                    if n.startswith("boss.o_boost_object[") and n in r.obj and not s.get("dead")]
            # Reserve one release and second press for a lost interaction.
            # If the helper has already left, keep the actor assignment.
            pressed = r.mem.get("boost_helper")
            # A press lost with its helper is not a completed slam. Wait
            # for the host to rotate empowerment before reallocating it.
            # Preserve the original deadline and any confirmed activation.
            if (pressed is not None and pressed not in r.st["empowered"]
                    and not r.st.get("plate_accepted") and len(live)==1):
                r.mem.pop("boost_helper",None)
                r.mem.pop("boost_press",None)
                pressed = None
            retry = (not r.st.get("plate_accepted") and len(live)==1 and pressed in eligible
                     and math.dist(r.pose[pressed][:3],live[0]) <= 1)
            hold = 1.25 if retry else .6
            # A helper pressing use does not prove that the plate fired.
            # Only call the rear stun after the host accepts the plate.
            if (eligible and r.st.get("guardian_empowered") and guardian_at_rear(r)
                    and len(actors)==1 and hasattr(r,"say")):
                cue = None
                if math.dist(r.you[:3],at) <= 3 and r.st.get("plate_accepted"):
                    cue = "Aksis - stun at rear now"
                elif (len(live)==1 and math.dist(r.you[:3],live[0]) <= 1
                      and not r.st.get("plate_accepted")):
                    cue = "Aksis - press rear plate now"
                if cue and cue != r.mem.get("rear_call"):
                    r.say(cue)
                    r.mem["rear_call"] = cue
            # The Guardian can be the only runner within reach of the rear
            # landing. Cover their plate without assuming they pressed use.
            if (eligible and len(actors)==1 and len(live)==1
                    and r.st.get("guardian_empowered") and getattr(r,"you",None) is not None
                    and math.dist(r.you[:3],at) <= 5
                    and r.now < r.mem.get("boost_press",math.inf) + hold):
                nearest = min(eligible,key=lambda i:math.dist(r.pose[i][:3],live[0]))
                # Keep the closest plate helper, but also send a second
                # empowered bot toward the rear in case the player misses.
                # An open actor window is the signal to keep trying.
                rear = r.obj.get("o_servitor_plate[1]")
                if (rear and os.environ.get("D1_WRATH_REAR_PLAYER") == "1"
                        and math.dist(rear,at) <= 3 and math.dist(r.you[:3],at) <= 3):
                    backup = [i for i in reachable if i != r.mem.get("boost_helper",nearest)]
                    if backup:
                        reachable = backup
                        rear_backup = True
                    elif "boost_press" not in r.mem:
                        reachable = []
                if (not reachable and not r.st.get("plate_accepted") and r.mem.get("boost_helper",nearest) == nearest
                        and math.dist(r.pose[nearest][:3],live[0]) <= 1 + 7*max(0,left-.75)):
                    helper = nearest
                    post(r,helper,live[0],"Supercharge at plate",boost=True,quiet=True)
            if reachable:
                # A challenge pair requires two different players. If
                # everyone else is too far away, prioritize the stun.
                other = [i for i in reachable if i != r.mem.get("boost_helper")]
                reachable = other or reachable
                runner = min(reachable, key=lambda i: math.dist(r.pose[i][:3], at))
                if "boost_press" in r.mem:
                    # Once the helper presses, a replacement runner needs
                    # only the actor. Never dispatch a second plate team
                    # just because the empowerment filter changed.
                    if (len(live)==1 and pressed in eligible and pressed != runner
                            and r.now < r.mem["boost_press"] + hold):
                        helper = pressed
                        post(r,helper,live[0],"Supercharge at plate",boost=True,quiet=True)
                elif not r.st.get("plate_accepted") and len(live) == 1 and len(eligible) > 1:
                    # Picking the closest runner alone can pull the only
                    # nearby plate helper across the arena at front centre.
                    def cost(pair):
                        a, b = pair
                        run = math.dist(r.pose[a][:3], at)
                        boost = math.dist(r.pose[b][:3], live[0])
                        return max(run, boost + 2.5), run + boost, a, b
                    runner, helper = min(((a,b) for a in reachable for b in eligible if a != b), key=cost)
                    post(r, helper, live[0], "Supercharge at plate", boost=True, quiet=True)
                # Budget the sprint to the one-metre activation radius.
                # The helper can release after the initial hold.
                # The runner caps any post-press delay at the same deadline.
                sprint = max(0, left - .75)
                near_plate = (helper is not None and
                              math.dist(r.pose[helper][:3],live[0]) <= 1 + 7*sprint)
                post(r, runner, at, "Interrupt Aksis", stun=True, rear_backup=rear_backup, paired=helper is not None,
                     plate_partner=(helper,live[0]) if helper is not None else None,
                     # Keep the same short retry budget if the helper fell
                     # and the host has not yet elected a living reserve.
                     retry_plate=(retry and helper==pressed) or (
                         pressed is not None and pressed not in eligible and "boost_press" in r.mem),
                     near_plate=near_plate, arriving=helper is not None and
                     math.dist(r.pose[helper][:3],live[0]) <= 2.5, quiet=True)
        rally = None
        # An expired stun gives no time to regroup. If the actor has not
        # been located, stage near cover while continuing to scan. Once
        # located, the boss runner and plate helper keep their jobs.
        staging = opened and ((runner is None and helper is None) or r.now - r.mem["stun_start"] >= 2.5
                              or r.now >= r.mem.get("boost_press", math.inf) + 0.6)
        if staging or ("rally_until" in r.mem and r.now < r.mem["rally_until"]):
            plates = [p for n,p in r.obj.items() if n.startswith("o_servitor_plate[")]
            pillars = [p for n,p in r.obj.items() if n.startswith("boss.safe_zone[") and n.endswith(".o_interact")]
            if plates and pillars:
                rally = min(plates, key=lambda p:max(math.dist(p,q) for q in pillars))
        if opened:
            if r.mem.get("cannons"):
                r.mem["boss_guns"] = {i:dict(thing=j["thing"]) for i,j in r.mem["cannons"].items() if j.get("held")}
            # Closing the shield retires all charge assignments.
            for field in ("cannons","captain_seen","cannon_drops","unclaimed_guns","charges","servitor_seen","drops","charge_sources"):
                r.mem.pop(field,None)
        elif not rally and (r.mem.get("cannons") or r.mem.get("unclaimed_guns") or r.mem.get("captain_seen") or r.mem.get("cannon_drops")
                or r.mem.get("charges") or r.mem.get("drops") or r.mem.get("charge_sources") or r.mem.get("servitor_seen")
                or any(n.startswith(("cannon_captain[","promise_servitor[")) for n in r.st.get("squads",{}))):
            inv = r.B.carried(r.hands.game(),r.now)
            if inv is not None:
                available = set(free) - r.mem.get("ledge",{}).keys()
                cannons(r,available,inv)
                servitor_charges(r,available,inv)
                lanes = sorted((n,p) for n,p in r.obj.items() if n.startswith("o_servitor_plate["))
                stage_interrupt(r, free, prepare_posts(r,lanes),
                                r.mem.setdefault("lane_posts", {}))
                free = [i for i in free if i not in r.mem["cannons"] and i not in r.mem.get("charges",{})]
        lanes = sorted((n,p) for n,p in r.obj.items() if n.startswith("o_servitor_plate["))
        if not opened:
            # Before the second teleport, pulling a defender back can
            # strand the team between the front and the opposite plate.
            # On the last rotation keep the far runner forward and send
            # the previous side's defender to the rear midpoint.
            previous = r.mem.get("last_landing")
            if guardian_at_rear(r) and r.mem.get("windows",0) < 2:
                previous = None
            lanes = prepare_posts(r,lanes,previous)
        if not opened:
            aksis_cannon_volley(r,free,rally)
        # Both reserve formations need a head start. When the human is
        # in reserve, the other two cover the lanes away from the human.
        reserves = set()
        if opened and (runner or helper) and r.mem.get("windows",0)<2 and len(lanes)==3:
            reserves = set(free).difference(r.st.get("empowered",()))
            if len(reserves) in (2,3):
                posts = r.mem.setdefault("lane_posts", {})
                posts.update(spread_empowered(r,free,lanes,reserves))
        # Trios alternate. Keep the outgoing pair on their existing
        # sides for the next rotation instead of crossing the arena twice.
        posts = r.mem.setdefault("lane_posts", {})
        if not opened and not rally and not (r.mem.get("cannons") or r.mem.get("charges")):
            posts.update(spread_empowered(r, free, lanes))
        for i in free:
            if i in (runner, helper):
                continue
            home = r.mem.get("ledge", {}).get(i)
            if home and math.dist(home, r.pose[i][:3]) < 1 and i not in r.hands.air:
                del r.mem["ledge"][i]
            elif home:
                post(r, i, home, "Return to arena", returning=True)
            elif rally:
                target = rally
                # Preserve a short head start for the next trio without
                # sending them beyond reach of the density balconies.
                if len(reserves) in (2,3) and i in reserves:
                    lane = lanes[posts[i]][1]
                    span = math.dist(lane,rally)
                    if span > 20:
                        # Both side runners can stage further forward
                        # when the Guardian has volunteered for the rear
                        # and is already on that deck.
                        lead = 16 if len(reserves)==3 or guardian_at_rear(r) else 10
                        target = tuple(a+lead*(b-a)/span for a,b in zip(rally,lane))
                r.order(i, "guard", at=target, thing=target, r=5, reach=85,
                        rally=True, put=False, why="Fire from the middle before density")
            elif lanes and r.st.get("squads", {}).get("boss.sq_boss"):
                lane = lanes[posts.get(i,i-1) % len(lanes)][1]
                # A five-metre stop radius can cost most of a second
                # on the far side. Finish the approach before the jump.
                radius = 1.5 if i in r.st.get("preparing",()) and r.mem.get("windows") else 5
                r.order(i, "guard", at=lane, thing=lane, r=6, reach=70, rally=True,
                        post_radius=radius,put=False, why="Cover the Servitor lane")
        return
    for key in ("boss_guns", "rally_until", "windows", "open_stun", "lane_posts", "last_landing", "boost_press", "boost_helper", "stun_start"):
        r.mem.pop(key, None)
    if not free:
        return
    chosen = r.mem.get("balcony")
    if chosen not in lit:
        def score(name):
            at, bounds = lit[name]
            joined = inside(bounds, r.you)
            distances = [math.dist(r.pose[i][:3], at) for i in free]
            # The player has the same density deadline as the bots.
            # Include their approach before anyone commits to a jump.
            if r.you is not None:
                distances.append(math.dist(r.you[:3],at))
            return (not joined, max(distances), sum(distances), name)
        chosen = r.mem["balcony"] = min(lit, key=score)
    at, bounds = lit[chosen]
    for i in free:
        target = r.pose[i][:3] if inside(bounds, r.pose[i]) and abs(r.pose[i][2] - at[2]) < 2 else at
        post(r, i, target, "Shelter from SIVA on " + chosen, quiet=True)


def balcony_inputs(r, bot, me, now):
    # Match the existing raid bot leap model. This drives the bot along a
    # simulated arc, so reaching the balcony is not native jump evidence.
    i = bot.i
    job = r.orders[i]
    at = job["at"]
    if i in getattr(r.hands,"air",{}):
        return r.hands.fly(bot,me,{},now)
    if job.get("aim_charge") is not None or job.get("wait_charge") or job.get("pickup"):
        return steer(r,bot,me,now)
    if job.get("final_fire"):
        return r.hands.walk(bot, me, at, now) if math.dist(me[:2], at[:2]) > 45 else None
    if job.get("stage"):
        return r.hands.walk(bot, me, at, now)
    if job.get("boost"):
        # The host can identify a nameless use only within one metre.
        if math.dist(me[:3], at) > 1.0:
            move = r.hands.walk(bot, me, at, now, near=0.35)
            # A late replacement needs the last few metres at a sprint.
            # Slow before the use radius so the helper can stop on it.
            if (now-r.mem.get("stun_start",now)>=3 and math.dist(me[:2],at[:2])>1.75
                    and move.get("speed",0)>0 and not move.get("jump")):
                move["sprint"] = True
            return move
        r.mem.setdefault("boost_press", now)
        r.mem.setdefault("boost_helper", i)
        elapsed = now-r.mem["boost_press"]
        if .45 <= elapsed < .7 and not r.st.get("plate_accepted"):
            return {"yaw":bot.yaw, "speed":0.0}
        return {"yaw":bot.yaw, "speed":0.0, "use":True, "square":3}
    if job.get("stun"):
        # Only press interact at the observed actor. The client must confirm
        # the use. No incident is constructed from the teleport command.
        d = math.dist(me[:2], at[:2])
        if d > 2.5:
            # The front landing is below the side decks across a gap.
            # The walking route doubles back via the rear and exceeds
            # the five-second window. Run to the lip and jump to the
            # mapped deck below the observed actor.
            if 2.5 < me[2]-at[2] < 6 and d <= 35:
                nm = getattr(getattr(getattr(r,"B",None),"NAV",None),"nm",None)
                floors = nm.locate_all(at[0],at[1],at[2]-1,0.6,3) if nm else []
                if floors:
                    goal = min((q[1] for q in floors), key=lambda p:abs(p[2]-at[2]+1))
                    if d > 20:
                        # A break in the side deck can trap a straight
                        # sprint before the long leap. Cross only a short
                        # gap with a confirmed same-level landing.
                        if d > 23:
                            dx,dy = (goal[0]-me[0])/d,(goal[1]-me[1])/d
                            if not nm.locate_all(me[0]+dx,me[1]+dy,me[2],.15,1):
                                across = nm.locate_all(me[0]+6*dx,me[1]+6*dy,me[2],.2,3)
                                if across:
                                    landing = min((q[1] for q in across),key=lambda p:abs(p[2]-me[2]))
                                    top = (me[0]+3*dx,me[1]+3*dy,me[2]+1.2)
                                    return r.hands.fly(bot,me,{"top":top,"to":landing},now)
                        return r.hands.walk(bot, me, goal, now, straight=True)
                    if abs(goal[2]-me[2]) <= 6.5:
                        top = ((at[0]+me[0])/2,(at[1]+me[1])/2,me[2]+1.6)
                        return r.hands.fly(bot,me,{"top":top,"to":goal},now)
            move = r.hands.walk(bot, me, at, now, near=1.6)
            # On a tight finish hold interact through the last stride.
            # Keep moving until in range. Only a client report counts.
            if (move and now >= r.mem["stun_start"]+4.5 and
                    math.dist(me[:3],at) <= 3.5 and me[2]-at[2] >= -1.75):
                move = dict(move,use=True,square=3)
            return move
        yaw = math.atan2(at[1]-me[1], at[0]-me[0])
        above = me[2]-at[2]
        # Leave time for the boss even if the helper cannot reach the plate.
        # A helper on the final approach can finish the plate press.
        # Orders are polled less often than movement. Recheck the assigned
        # helper before committing the stun, leaving two host ticks to use.
        wait = 4.45 if job.get("arriving") else 4.25 if job.get("near_plate") else 2.5
        if job.get("plate_partner"):
            partner,plate = job["plate_partner"]
            pose = getattr(getattr(r,"B",None),"POSES",{}).get(partner)
            if pose is not None:
                remaining = math.dist(pose[:3],plate)
                if remaining <= 2.75:
                    wait = 4.8
                elif remaining <= 1 + 7*(r.mem["stun_start"]+4.65-now):
                    # A sprint can reach the use radius before the last
                    # press even if the earlier order ruled the plate out.
                    wait = max(wait,4.45)
        if (job.get("retry_plate") and not r.st.get("plate_accepted")
                and now < min(r.mem["stun_start"]+4.8,r.mem["boost_press"]+1.15)):
            return {"yaw":yaw,"speed":0.0}
        if job.get("rear_backup") and now < min(r.mem["stun_start"] + 4.45, r.mem.get("boost_press", math.inf) + .6):
            return {"yaw":yaw, "speed":0.0}
        if job.get("paired") and now < min(r.mem["stun_start"] + wait, r.mem.get("boost_press", math.inf) + 0.35):
            return {"yaw":yaw, "speed":0.0}
        # Enemy observation is above its feet. The authored side markers
        # sit another 0.3-0.5 m above the walkable floor.
        reach = -1.75 <= above <= 4
        return {"yaw":yaw, "jump":above < 1.0, "use":reach, "square":3 if reach else 0}
    if job.get("rally"):
        radius = job.get("post_radius",5)
        return r.hands.walk(bot, me, at, now) if math.dist(me[:2], at[:2]) > radius else None
    d = math.dist(me[:2], at[:2])
    if d < 1:
        return {"yaw": bot.yaw, "speed": 0.0}
    # On the way back allow the same two-metre landing tolerance used
    # to hold the balcony. The destination is the recorded takeoff point.
    reach = 22 if job.get("returning") else 20
    if d > reach or abs(me[2]-at[2]) > 6:
        return r.hands.walk(bot, me, at, now)
    if not job.get("returning"):
        # A landing can precede the next team order by a frame. Preserve
        # the launch position if that old order requests a short correction.
        r.mem.setdefault("ledge", {}).setdefault(i, tuple(me[:3]))
    top = ((at[0]+me[0])/2, (at[1]+me[1])/2, max(at[2], me[2])+1.6)
    return r.hands.fly(bot, me, {"top":top, "to":at}, now)


def aksis_bias(r, bot, order, name, enemy, me, distance):
    if order.get("final_fire") and name in ("boss.sq_boss","boss.sq_boss__boss"):
        return -100.0
    return 0.0


BIAS["guard_boss_phase"] = aksis_bias
PARTS["guard_boss_phase"] = aksis
STEER["guard_boss_phase"] = balcony_inputs
