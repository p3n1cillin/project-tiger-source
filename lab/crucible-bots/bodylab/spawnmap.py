# SPDX-License-Identifier: GPL-2.0-or-later
"""Spawn zones for the bots, learned from the map as it is played (crucible-bots).

- Floor points: every player's position, sampled every 0.5 s while the height is steady, kept on a 2 m grid.
- Native spawns: each time YOU come back after a death, the game put you somewhere it considers a spawn: kept as a
  spawn point (the game's own spawn logic picks them, so they are real spawn rooms).
- The map's own places (places-<key>.json, modeplaces.py): where its zones, Relics and the Spark's two goals stand. Each side has some, on open
  floor, and on The Anomaly they lie beside the native spawns. Those in the middle are left out. They count as spawn points where no native one is known within 10 m, so that
  each team has its side also on a map nobody has played yet.
- Choosing a spot for a bot of team T (what Destiny does): among the spawn points (or, until there are 3, the floor
  points), the one farthest from living enemies and close to living teammates; never within 20 m of an enemy, nor where
  one can see it, if anything else exists. A zone the enemy has walked into stops being chosen and the team spawns elsewhere: zones
  flip by themselves.
Saved to bodylab/spawnmap.json (per map key)."""
import json, math, os, random, time
HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(HERE, 'spawnmap.json')


PLACES = ('dominion.zones[', 'salvage.relics[', 'singularity.flag_capture_zones[')          # the map's own places that somebody can stand at
GOALS = [f'singularity.flag_capture_zones[{i}]' for i in (0, 1)]                            # Rift's: one at each team's end
# Ours. A native spawn so near takes the place of one of them; and what is not nearer to one end than to the other by this part of the way between them is nobody's side.
NEAR_M, SIDE = 10.0, 0.2
ENEMY_M = 20.0                                                                              # ours too: nobody stands up nearer to an enemy


def places(key):
    """[[x, y, z]]: the map's own places, or nothing where they were not read."""
    try:
        with open(os.path.join(HERE, f'places-{key}.json'), encoding='utf-8') as f:
            known = json.load(f)
    except (OSError, ValueError):
        return []
    ends = [known[g][0] for g in GOALS if known.get(g)]
    between = math.dist(*ends) if len(ends) == 2 else 0.0
    out = []
    for name in sorted(known):
        for p in known[name] if name.startswith(PLACES) else ():
            if between and abs(math.dist(p, ends[0]) - math.dist(p, ends[1])) < SIDE * between:
                continue
            if all(math.dist(p, q) >= NEAR_M for q in out):
                out.append([float(c) for c in p])
    return out


class SpawnMap:
    def __init__(self, key=None):
        key = key or os.environ.get('CB_MAP_KEY', 'default')   # 14 Dec: the match's map (matchbots.py)
        self.key = key
        try:
            allm = json.load(open(FILE))
        except (OSError, ValueError):
            allm = {}
        m = allm.get(key, {})
        self.floor = {tuple(k.split(',')): v for k, v in m.get('floor', {}).items()}   # (gx, gy) -> [x, y, z, n]
        self.spawns = m.get('spawns', [])        # [x, y, z, team_seen]
        self.places = places(key)                # the map's own
        self.log = m.get('spawn_log', [])        # your native spawns with facing and everyone's positions
        self.last = {}                            # player -> (t, xyz)
        self.t = 0.0
        self.p0_gone = None

    def cell(self, xyz):
        return (str(int(xyz[0] // 2)), str(int(xyz[1] // 2)))

    def observe(self, now, poses, yaw0=None, team_of=None):
        """poses: {player: xyz or None}. Call often; samples every 0.5 s. yaw0: your facing (for spawn rotation)."""
        p0 = poses.get(0)
        if p0 is None and self.p0_gone is None:
            self.p0_gone = now
        elif p0 is not None and self.p0_gone is not None:
            if now - self.p0_gone > 1.0:          # you were dead (no body) and are back: a native spawn
                self.add_spawn(p0, 0)
                # 19:23: every native spawn of yours is kept with its facing and where everyone was, so the spawn
                # rules (zones, flips when enemies hold them) can be learned from the game itself
                friends = [[round(v, 1) for v in xyz] for i, xyz in poses.items() if xyz and i and team_of and team_of(i) == 0]
                enemies = [[round(v, 1) for v in xyz] for i, xyz in poses.items() if xyz and team_of and team_of(i) == 1]
                self.log.append({'t': time.strftime('%Y-%m-%d %H:%M:%S'), 'pos': [round(v, 2) for v in p0],
                                 'yaw': None if yaw0 is None else round(yaw0, 3), 'dead_for': round(now - self.p0_gone, 1),
                                 'friends': friends, 'enemies': enemies})
            self.p0_gone = None
        if now - self.t < 0.5:
            return
        self.t = now
        for i, xyz in poses.items():
            if xyz is None:
                continue
            prev = self.last.get(i)
            self.last[i] = (now, xyz)
            if prev and abs(prev[1][2] - xyz[2]) < 0.15 and math.dist(prev[1][:2], xyz[:2]) < 6:
                c = self.cell(xyz)
                v = self.floor.get(c)
                if v:
                    v[3] += 1
                else:
                    self.floor[c] = [round(xyz[0], 2), round(xyz[1], 2), round(xyz[2], 2), 1]

    def add_spawn(self, xyz, team):
        for s in self.spawns:
            if math.dist(s[:3], xyz) < 4:
                return
        self.spawns.append([round(xyz[0], 2), round(xyz[1], 2), round(xyz[2], 2), team])

    def points(self):
        """The spawn points there are: the native ones that were seen, and the map's own places where none of those is near."""
        seen = [s[:3] for s in self.spawns]
        return seen + [p for p in self.places if all(math.dist(p, q) >= NEAR_M for q in seen)]

    def candidates(self):
        pts = self.points()
        if len(pts) >= 3:
            return pts
        pts = [v[:3] for v in self.floor.values() if v[3] >= 3]
        # 16 Dec 02:15 (you: a Guardian spawned inside a concrete ledge on Twilight Gap): this floor map keeps one height
        # per 2 m cell (an upper floor, a wall top or a mid-jump point can stand for the cell), so without 3 native spawns
        # the brain's check (valid_fn: a well-walked, non-trap 3D floor cell at that height) filters the points
        vf_ = getattr(self, 'valid_fn', None)
        if vf_ is not None:
            pts = [p_ for p_ in pts if vf_(p_)] or pts
        return pts + [s[:3] for s in self.spawns]

    def zones(self):
        """23:35: the spawn points in two halves (seeded by the two farthest apart), like Crucible's team sides."""
        pts = self.points()
        a, b = max(((p, q) for p in pts for q in pts), key=lambda pq: math.dist(pq[0][:2], pq[1][:2]))
        za = [p for p in pts if math.dist(p[:2], a[:2]) <= math.dist(p[:2], b[:2])]
        zb = [p for p in pts if p not in za]
        return za, zb

    def start(self, bots, people, team_of):
        """{bot: (x, y, z)}: where each begins, one after the other, each side together and away from the other. people: {i: xyz} of who stands there already."""
        at = dict(people)
        for i in bots:
            spot = self.choose(team_of(i), at, team_of)
            if spot is None:
                return {}
            at[i] = spot
        return {i: at[i] for i in bots}

    def choose(self, team, players, team_of, seen=None):
        """players: {i: xyz} of living players. seen(points, enemies): which of the points an enemy can see ([bool]), where somebody can say.
        -> (x, y, z) or None (no map knowledge yet)."""
        c = every = self.candidates()
        if len(c) < 3:
            return None
        enemies = [xyz for i, xyz in players.items() if team_of(i) != team]
        friends = [xyz for i, xyz in players.items() if team_of(i) == team]
        # team sides: each team owns the half nearer its own people at the first choice; when two or more enemies
        # stand in a team's half (within 15 m of its points), that team's spawns flip to the other half
        if len(self.points()) >= 4:
            za, zb = self.zones()
            if not hasattr(self, 'home'):
                self.home = {}
            # the first of a team to stand up takes the half where the others are not
            by = friends or (enemies if os.environ.get('CB_TEAM_MODE') != 'ffa' else [])
            if team not in self.home and by:
                cx = sum(f[0] for f in by) / len(by); cy = sum(f[1] for f in by) / len(by)
                da = min(math.dist((cx, cy), p[:2]) for p in za); db = min(math.dist((cx, cy), p[:2]) for p in zb)
                self.home[team] = 0 if (da <= db) == bool(friends) else 1
                self.home.setdefault(1 - team if team in (0, 1) else -1, 1 - self.home[team])
            h = self.home.get(team)
            if h is not None:
                mine, other = (za, zb) if h == 0 else (zb, za)
                held = sum(1 for e in enemies if any(math.dist(e[:2], p[:2]) < 15 for p in mine))
                pool = other if held >= 2 else mine
                self.flips = getattr(self, 'flips', 0) + (1 if held >= 2 else 0)
                if len(pool) >= 1:
                    c = pool
        # (a side with no safe point left takes one of the other's)
        if c is not every and all(any(math.dist(pt, e) < ENEMY_M for e in enemies) for pt in c):
            c = every
        sights = seen(c, enemies) if seen and enemies else ()
        scored = []
        for k, pt in enumerate(c):
            de = min((math.dist(pt, e) for e in enemies), default=60.0)
            df = min((math.dist(pt, f) for f in friends), default=20.0)
            score = min(de, 45.0) - 0.25 * min(df, 40.0) + random.uniform(0, 3)
            if de < ENEMY_M:
                score -= 200 - de                 # (and with nothing else, as far as it goes)
            elif k < len(sights) and sights[k]:
                score -= 100
            if df < 3:
                score -= 20                       # (not in a teammate, while there is another)
            scored.append((score, pt))
        scored.sort(reverse=True)
        clear = [s for s in scored if s[0] > -50]                     # (near an enemy or in his sight only when there is nothing else)
        return random.choice(clear[:3])[1] if clear else scored[0][1]

    def save(self):
        try:
            allm = json.load(open(FILE))
        except (OSError, ValueError):
            allm = {}
        allm[self.key] = {'floor': {','.join(k): v for k, v in self.floor.items()}, 'spawns': self.spawns, 'spawn_log': self.log[-2000:],
                          'saved': time.strftime('%Y-%m-%d %H:%M:%S')}
        json.dump(allm, open(FILE, 'w'))
