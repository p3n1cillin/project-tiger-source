# SPDX-License-Identifier: GPL-2.0-or-later
"""What the bots know of the place around them, felt out with the game's own rays, like a LIDAR: a sweep all round, kept as a small map of walls, edges
and cover. Offline by itself: it says which rays it wants and is told what they met (brain.py ray_tick puts them to the game, actions.py ray_request).

  Grid      cubes of half a metre, one signed byte each, in blocks of 16 x 16 x 16 made only where a ray went: over 0 something is there, under 0 a ray went
            through, 0 nobody has looked. Beside it, for each cube something was met in, the surface itself (its direction and how far along that it lies)
  Lidar     a Grid, and whose turn it is to look where: .asks(room, now, who) -> rays, .answers(what they met, people)
            .clear(a, b)          does one see b from a? True, False, None: nobody knows
            .meets(a, b)          what is in the way: ('level' or 'thing', the place), or None. A thing (it has an owner in the game) may be a door: worth one "use"
            .floor(x, y, z)       the floor's height there, near z; None: none known
            .reach(at, m)         where one gets to on foot from there: {(column, column): (m, height, from which)}
            .edges(at, m)         where it goes down further than STEP_DOWN: [(place, way)]
            .cover(at, eyes, m)   the nearest place none of these eyes sees: (the corners of the way there, m on foot, 'full' or 'low': hidden only when crouched), or None
            .plan(at, m)          the same to look at: lines of text, seen from above. For a map that was kept: python lidar.py lidar-<world>.json X Y Z [M]
            .save(), .load()      the walls of the level for the next run, in lidar-<world>.json: made from your game, never in the repository

The idea of counting for and against, with limits, so that a door that opens is forgotten after some looks, comes from another project's bot. Ours: a ray
that goes through a cube something was met in only speaks against it when it goes through the surface itself. So a ray along a floor or past a corner takes
nothing away, and cubes can be as small as a body needs.

Known (56578, answers of the game's ray written down by a tool of ours, 28 to 31 December 2026): most of what a ray meets has no owner, some has one. Taken
from that: without one it is the level, with one a thing. Not known: whether people have one. So what is met right where somebody stands is left out either
way. All numbers below are ours."""
import base64
import heapq
import json
import math
import os
import struct
import sys
import zlib

CELL = 0.5                      # m, a cube's side
SIDE = 16                       # cubes, a block's side
LEVEL, MAYBE, GUESS = 4, 3, 1   # what a hit on the level counts, one on who knows what, and one right beside it on the same wall: few rays, large walls
PASS, THROUGH = 1, 2            # what a ray that passes takes away, and one that goes through the surface
MOST, THING_MOST, LEAST = 24, 8, -30        # the most a cube of the level counts, one of a thing (a door is forgotten sooner); the least
INTO = 0.05                     # m into the surface: the cube on its far side is the one that is full, also where it lies right between two
STEEP = 0.64                    # a floor's upward part of its direction at least (some 50 degrees)
STEP, STEP_DOWN = 0.6, 2.5      # m from one column to the next one walks up or down; and from here on it is an edge
TALL, LOW = 1.7, 1.1            # m over the feet: the head of who stands, and of who crouches
UNSEEN = 0.02                   # so much of a line may be unseen while it still counts as clear
EYE = 1.5                       # m over the feet the sweep begins
SHOULDER = 0.25                 # m to either side of the middle that have to be hidden as well
# The sweep: (m over the feet, degrees up, m far), one after the other, each a golden angle on from the one before: wherever it is broken off, it has looked all round evenly
RINGS = ((1.65, 0, 30.0), (1.2, 0, 30.0), (0.8, 0, 20.0), (1.5, -7, 20.0), (1.65, 0, 30.0), (1.2, 0, 30.0), (1.5, 7, 25.0))
GOLDEN = math.pi * (3.0 - math.sqrt(5.0))
LOOKS, AGAIN = 3, 8             # for each ray so many directions are held against the map: what it knows already is not asked again, but every so-manieth: doors open
GROUND_M, GROUND_DOWN = 4.5, 7.0      # m round somebody the floor is looked for with rays straight down; m down
AGAIN_S = 6.0                   # s until the same column is asked again
RATE, BURST = 480, 96           # rays a second for all together; and at most so many saved up
PERSON_M, PERSON_UP = 0.9, 2.4  # m round somebody's feet, and over them: what is met there is them, not a wall
CLOSE = 0.67                    # so much of that where the game names no owner: most likely the wall behind them
RUB = 0.25                      # m a step right beside a wall counts more
TRIES = 80                      # places looked at for one cover
KEPT = 8                        # what a cube from an earlier run counts at most: now is worth more
BLOCKS = 4000                   # at most (16 MB)
AROUND = sorted(((i, j) for i in range(-12, 13) for j in range(-12, 13) if math.hypot(i, j) * CELL <= GROUND_M), key=lambda c: math.hypot(*c))
BESIDE = ((1, 0), (0, 1), (-1, 0), (0, -1), (1, 1), (-1, 1), (-1, -1), (1, -1))


def cubes(a, b):
    """The cubes a line goes through, in order: [(i, j, k, the share of the line where it comes in)]."""
    x, y, z = a[0] / CELL, a[1] / CELL, a[2] / CELL
    dx, dy, dz = b[0] / CELL - x, b[1] / CELL - y, b[2] / CELL - z
    i, j, k = math.floor(x), math.floor(y), math.floor(z)
    n = abs(math.floor(x + dx) - i) + abs(math.floor(y + dy) - j) + abs(math.floor(z + dz) - k)
    far = math.inf
    si, ti, gi = (1, (i + 1 - x) / dx, 1 / dx) if dx > 0 else (-1, (i - x) / dx, -1 / dx) if dx < 0 else (0, far, far)
    sj, tj, gj = (1, (j + 1 - y) / dy, 1 / dy) if dy > 0 else (-1, (j - y) / dy, -1 / dy) if dy < 0 else (0, far, far)
    sk, tk, gk = (1, (k + 1 - z) / dz, 1 / dz) if dz > 0 else (-1, (k - z) / dz, -1 / dz) if dz < 0 else (0, far, far)
    out, t = [(i, j, k, 0.0)], 0.0
    for _ in range(n):
        if ti <= tj and ti <= tk:
            t, i, ti = ti, i + si, ti + gi
        elif tj <= tk:
            t, j, tj = tj, j + sj, tj + gj
        else:
            t, k, tk = tk, k + sk, tk + gk
        out.append((i, j, k, t))
    return out


def cube(p):
    return math.floor(p[0] / CELL), math.floor(p[1] / CELL), math.floor(p[2] / CELL)


class Grid:
    def __init__(self):
        self.blocks = {}                       # (a, b, c) -> 4096 signed bytes
        self.faces = {}                        # a cube something was met in -> {'floor' or 'wall': (nx, ny, nz, d)}: the surface, n * p = d
        self.things = set()                    # those of them whose last hit had an owner

    def at(self, i, j, k):
        b = self.blocks.get((i >> 4, j >> 4, k >> 4))
        if b is None:
            return 0
        v = b[(i & 15) << 8 | (j & 15) << 4 | k & 15]
        return v - 256 if v > 127 else v

    def put(self, i, j, k, v):
        b = self.blocks.get((i >> 4, j >> 4, k >> 4))
        if b is None:
            if len(self.blocks) >= BLOCKS:
                return False
            b = self.blocks[i >> 4, j >> 4, k >> 4] = bytearray(SIDE ** 3)
        b[(i & 15) << 8 | (j & 15) << 4 | k & 15] = v & 255
        return True

    def add(self, a, b, hit=False, normal=None, owner=None, sure=True):
        """What one ray said: from a to b (where it met something, or its end). owner: whose that was, None: the level's. sure: the answer has a word for the owner."""
        full = None
        if hit:
            n = normal if normal and any(normal) else tuple(a[c] - b[c] for c in range(3))
            size = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) or 1.0
            n = (n[0] / size, n[1] / size, n[2] / size)
            if sum(n[c] * (a[c] - b[c]) for c in range(3)) < 0:            # (seen from the side the ray came from)
                n = (-n[0], -n[1], -n[2])
            full = cube((b[0] - INTO * n[0], b[1] - INTO * n[1], b[2] - INTO * n[2]))
        line = cubes(a, b)
        blocks, last, block = self.blocks, None, None
        for m, (i, j, k, t) in enumerate(line):
            key = (i >> 4, j >> 4, k >> 4)
            if key != last:
                last, block = key, blocks.get(key)
                if block is None:
                    if len(blocks) >= BLOCKS:
                        continue
                    block = blocks[key] = bytearray(SIDE ** 3)
            at = (i & 15) << 8 | (j & 15) << 4 | k & 15
            v = block[at]
            if v == 0 or v > 127:                                          # nothing was met there so far
                if v != 256 + LEAST and (i, j, k) != full:
                    block[at] = (v - PASS) & 255
            elif (i, j, k) != full and self.through((i, j, k), a, b, t, line[m + 1][3] if m + 1 < len(line) else 1.0):
                v -= THROUGH
                if v <= 0:
                    self.faces.pop((i, j, k), None)
                    self.things.discard((i, j, k))
                    v = -1
                block[at] = v & 255
        v = max(0, self.at(*full)) if full is not None else 0
        if full is not None and self.put(*full, max(v, min(v + (LEVEL if sure else MAYBE), MOST)) if owner is None else min(v + LEVEL, THING_MOST)):
            self.faces.setdefault(full, {})['floor' if n[2] >= STEEP else 'wall'] = (*n, n[0] * b[0] + n[1] * b[1] + n[2] * b[2])
            (self.things.discard if owner is None else self.things.add)(full)
            if n[2] < STEEP:                                               # (of a floor nothing is guessed: it may end there)
                self._beside(b, n, owner)

    def _beside(self, p, n, owner):
        """The wall goes on for half a metre to each side, unless somebody has seen that it doesn't."""
        c = max(range(3), key=lambda q: abs(n[q]))
        u, v = [q for q in range(3) if q != c]
        d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2]
        for a, b in BESIDE:
            q = [0.0, 0.0, 0.0]
            q[u], q[v] = p[u] + a * CELL, p[v] + b * CELL
            q[c] = (d - n[u] * q[u] - n[v] * q[v]) / n[c]
            at = cube([q[m] - INTO * n[m] for m in range(3)])
            if self.at(*at) == 0 and self.put(*at, GUESS):
                self.faces.setdefault(at, {})['wall'] = (*n, d)
                if owner is not None:
                    self.things.add(at)

    def through(self, c, a, b, t0, t1):
        """Does the line go through a surface that was met in that cube, between these two shares of it?"""
        faces = self.faces.get(c)
        if not faces:
            return True
        more = INTO / (math.dist(a, b) or 1.0)                             # (walls like to lie right between two cubes)
        t0, t1 = t0 - more, t1 + more
        for nx, ny, nz, d in faces.values():
            ends = [nx * (a[0] + (b[0] - a[0]) * t) + ny * (a[1] + (b[1] - a[1]) * t) + nz * (a[2] + (b[2] - a[2]) * t) - d for t in (t0, t1)]
            if ends[0] * ends[1] < 0:
                return True
        return False


class Lidar:
    def __init__(self, path=None, rate=RATE):
        self.g, self.path, self.rate = Grid(), path, rate
        self.sweeps, self.asked, self.out = {}, {}, []       # who -> [directions so far, when it was their turn]; column -> when; what was asked and not answered yet
        self.purse, self.then = float(BURST), None
        self.count = {'rays': 0, 'hits': 0, 'people': 0, 'ground': 0}
        if path:
            self.load()

    # -- the sweep ---------------------------------------------------------------------------------------------------------------------------------------
    def due(self, now):
        """How many rays there is money for now."""
        if self.then is not None:
            self.purse = min(BURST, self.purse + self.rate * max(0.0, now - self.then))
        self.then = now
        return int(self.purse)

    def asks(self, room, now, who):
        """At most so many rays: [(from, to)]. who: {anybody: (x, y, z) of the feet}, each looks all round in turn."""
        n = min(room, self.due(now))
        self.out, who = [], {k: p for k, p in who.items() if p is not None}
        if n <= 0 or not who:
            return []
        for k in [k for k in self.sweeps if k not in who]:
            del self.sweeps[k]
        each = max(4, n // len(who))
        for k in sorted(who, key=lambda k: self.sweeps.get(k, (0, -1.0))[1]):          # (who has waited longest first)
            if len(self.out) >= n:
                break
            self.purse -= self._look(k, who[k], min(each, n - len(self.out)), now)
        return [(a, b) for a, b in self.out]

    def _look(self, who, at, n, now):
        """At most n rays for somebody there. What it costs: the rays, or the looks at the map where that was more."""
        s = self.sweeps.setdefault(who, [0, now])
        s[1] = now
        down = self._ground(at, n // 2, now)
        for x, y, z in down:
            self.out.append(((x, y, z), (x, y, z - EYE - GROUND_DOWN)))
        self.count['ground'] += len(down)
        sent, looks = len(down), 0
        while sent < n and looks < LOOKS * n:
            up, tilt, far = RINGS[s[0] % len(RINGS)]
            turn, tilt = GOLDEN * s[0], math.radians(tilt)
            a = (at[0], at[1], at[2] + up)
            b = (a[0] + far * math.cos(tilt) * math.cos(turn), a[1] + far * math.cos(tilt) * math.sin(turn), a[2] + far * math.sin(tilt))
            s[0] += 1
            looks += 1
            if s[0] % AGAIN:
                met, maybe, unseen = self.line(a, b)
                if not maybe and not unseen:
                    continue
            self.out.append((a, b))
            sent += 1
        return max(sent, len(down) + looks / LOOKS)

    def _ground(self, at, n, now):
        """Columns near by that are free at the height of the eyes and whose floor nobody knows, the nearest first."""
        i, j, k = cube((at[0], at[1], at[2] + EYE))
        out = []
        if len(self.asked) > 20000:
            self.asked.clear()
        for di, dj in AROUND:
            if len(out) >= n:
                break
            c = i + di, j + dj
            if self.g.at(*c, k) >= 0 or now - self.asked.get((*c, k), -99.0) < AGAIN_S:
                continue
            if self._down(*c, at[2]) is not None:
                continue
            self.asked[(*c, k)] = now
            out.append(((c[0] + 0.5) * CELL, (c[1] + 0.5) * CELL, at[2] + EYE))
        return out

    def answers(self, got, people=()):
        """got: for each ray of the last asks (hit, point, normal, share of the way[, collider, owner word, 0 when it has one]), as actions.ray_results has them.
        people: (x, y, z) of the feet[, m round them] of everybody who may stand in the way, those who look as well."""
        out, self.out = self.out, []
        for (a, b), r in zip(out, got):
            sure = len(r) > 6
            self.met(a, b, r[1] if r[0] else None, r[2], r[5] if sure and r[6] == 0 else None, people, sure)

    def lost(self):
        self.out = []

    def met(self, a, b, point, normal=None, owner=None, people=(), sure=True):
        self.count['rays'] += 1
        if point is None:
            self.g.add(a, b)
            return
        for p in people:
            wide = p[3] if len(p) > 3 else PERSON_M
            if math.hypot(a[0] - p[0], a[1] - p[1]) < 0.3:                 # (whoever looks: a ray that begins in a body doesn't meet it)
                continue
            if math.hypot(point[0] - p[0], point[1] - p[1]) < (wide if owner is not None or not sure else wide * CLOSE) and -0.6 < point[2] - p[2] < PERSON_UP + (wide if len(p) > 3 else 0.0):
                self.count['people'] += 1                # (somebody: up to them it is free)
                far = math.dist(a, point)
                if far > CELL:
                    self.g.add(a, tuple(a[c] + (point[c] - a[c]) * (1.0 - CELL / far) for c in range(3)))
                return
        self.count['hits'] += 1
        self.g.add(a, tuple(point[:3]), True, normal, owner, sure)

    # -- what one asks it ----------------------------------------------------------------------------------------------------------------------------------
    def line(self, a, b):
        """Along a line: (what is in the way, as meets(), or None; is something guessed to be; how many cubes nobody has looked into up to there)."""
        g, unseen, maybe = self.g, 0, False
        some = cubes(a, b)
        for m, (i, j, k, t) in enumerate(some):
            v = g.at(i, j, k)
            if v == 0:
                unseen += 1
            elif v > 0:
                t1 = some[m + 1][3] if m + 1 < len(some) else 1.0
                if g.through((i, j, k), a, b, t, t1):
                    if v > GUESS:
                        return ('thing' if (i, j, k) in g.things else 'level', tuple(a[c] + (b[c] - a[c]) * (t + t1) / 2 for c in range(3))), maybe, unseen
                    maybe = True
        return None, maybe, unseen

    def meets(self, a, b):
        """The first thing in the way: ('level' or 'thing', the place); None: nothing that anybody knows of."""
        return self.line(a, b)[0]

    def clear(self, a, b):
        met, maybe, unseen = self.line(a, b)
        return False if met else None if maybe or unseen > UNSEEN * math.dist(a, b) / CELL else True

    def _floor(self, i, j, z, up=STEP, down=STEP):
        """The highest floor of that column between z - down and z + up."""
        x, y = (i + 0.5) * CELL, (j + 0.5) * CELL
        for k in range(math.floor((z + up) / CELL), math.floor((z - down) / CELL) - 2, -1):
            f = self.g.faces.get((i, j, k))
            f = f and f.get('floor')
            if f:
                h = (f[3] - f[0] * x - f[1] * y) / f[2]
                if z - down <= h <= z + up:
                    return h
        return None

    def floor(self, x, y, z, up=STEP, down=STEP):
        return self._floor(math.floor(x / CELL), math.floor(y / CELL), z, up, down)

    def _down(self, i, j, z):
        """How far down the floor is there: m, inf: STEP_DOWN and more and no floor seen; None: nobody has looked."""
        h = self._floor(i, j, z, STEP, GROUND_DOWN)
        if h is not None:
            return z - h
        k = math.floor((z - INTO) / CELL)
        return math.inf if all(self.g.at(i, j, k - n) < 0 for n in range(int(STEP_DOWN / CELL) + 1)) else None

    def reach(self, at, far):
        """Where one gets to on foot (no jumps): {(i, j): (m, the floor's height, from which column)}. A place between two walls half a metre apart is none."""
        out = {}
        for _ in self._spread(at, far, out):
            pass
        return out

    def _spread(self, at, far, out):
        """The same column by column, the nearest first, for whoever needs only the first few."""
        i, j, _ = cube(at)
        h = self._floor(i, j, at[2], 1.0, 1.0)
        if h is None:
            return
        heap, stands = [(0.0, i, j, h, None)], {}

        def room(i, j, h):
            key = i, j, math.floor((h + STEP) / CELL), math.floor((h + TALL) / CELL)
            if key not in stands:
                stands[key] = all(self.g.at(i, j, k) <= GUESS for k in range(key[2], key[3] + 1))
            return stands[key]
        while heap:
            m, i, j, h, before = heapq.heappop(heap)
            if (i, j) in out:
                continue
            out[i, j] = m, h, before
            yield (i, j), m, h
            for n, (di, dj) in enumerate(BESIDE):
                c = i + di, j + dj
                more = m + CELL * (1.0 if n < 4 else 1.4142)
                if c in out or more > far:
                    continue
                q = self._floor(*c, h)
                if q is None or not room(*c, q):
                    continue
                if n < 4 and not room(c[0] + dj, c[1] + di, q) and not room(c[0] - dj, c[1] - di, q):
                    continue
                if n >= 4 and not (room(i + di, j, h) and room(i, j + dj, h)):        # (not through a corner)
                    continue
                if not all(room(c[0] + a, c[1] + b, q) for a, b in BESIDE[:4]):         # (rather not along a wall: the body is as wide as two columns)
                    more += RUB
                heapq.heappush(heap, (more, *c, q, (i, j)))

    def edges(self, at, far):
        """Where the floor one gets to ends in a depth: [((x, y, z) of the last step, (x, y) the way it goes down)]."""
        out = []
        for (i, j), (_, h, _) in self.reach(at, far).items():
            for di, dj in BESIDE[:4]:
                if (self._down(i + di, j + dj, h) or 0.0) > STEP_DOWN:
                    out.append((((i + 0.5) * CELL, (j + 0.5) * CELL, h), (di, dj)))
        return out

    @staticmethod
    def way(reached, to):
        """The corners of the way to that column from the one that reach() was asked from: from each the next one is reached in a straight line."""
        cols = []
        while to is not None:
            cols.append(to)
            to = reached[to][2]
        cols.reverse()
        out, here = [], 0
        while here < len(cols) - 1:
            n = here + 1
            while n + 1 < len(cols) and Lidar._straight(reached, cols[here], cols[n + 1]):
                n += 1
            here = n
            out.append(((cols[n][0] + 0.5) * CELL, (cols[n][1] + 0.5) * CELL, reached[cols[n]][1]))
        return out or [((i + 0.5) * CELL, (j + 0.5) * CELL, reached[i, j][1]) for i, j in cols]

    @staticmethod
    def _straight(reached, a, b):
        """Is every column under that line one that one gets to, without a step too high?"""
        h = reached[a][1]
        for i, j, _, _ in cubes(((a[0] + 0.5) * CELL, (a[1] + 0.5) * CELL, 0.0), ((b[0] + 0.5) * CELL, (b[1] + 0.5) * CELL, 0.0)):
            got = reached.get((i, j))
            if got is None or abs(got[1] - h) > STEP:
                return False
            h = got[1]
        return True

    def hidden(self, at, eyes, up):
        """Does the map have something between that height over a place and every one of these eyes?"""
        for e in eyes:
            d = math.hypot(e[0] - at[0], e[1] - at[1]) or 1.0
            x, y = (at[1] - e[1]) / d * SHOULDER, (e[0] - at[0]) / d * SHOULDER
            if any(self.meets(e, (at[0] + x * k, at[1] + y * k, at[2] + up)) is None for k in (0, -1, 1)):
                return False                          # (by the middle alone one place in five was none: an arm out past the corner)
        return True

    def cover(self, at, eyes, far=14.0):
        """eyes: (x, y, z) of those one hides from. The nearest place on foot where none of them sees the head of who crouches ('low'), or of who stands ('full',
        worth two metres more). Only what is known to be in the way hides anybody."""
        best, tries, reached = None, 0, {}
        for (i, j), m, h in self._spread(at, far, reached) if eyes else ():
            if tries >= TRIES or best is not None and m > best[1] + 2.0:
                break
            p = ((i + 0.5) * CELL, (j + 0.5) * CELL, h)
            if not self._behind(i, j, h, eyes[0]):
                continue
            tries += 1
            if self.hidden(p, eyes, LOW):
                if self.hidden(p, eyes, TALL):
                    best = (i, j), m, 'full'
                    break
                best = best or ((i, j), m, 'low')
        return best and (self.way(reached, best[0]), *best[1:])

    def _behind(self, i, j, h, eye):
        """Is there something within a step or three toward that eye? (Quick: most places have nothing, and need no look along the whole line.)"""
        x, y = (i + 0.5) * CELL, (j + 0.5) * CELL
        d = math.hypot(eye[0] - x, eye[1] - y)
        if d < 2 * CELL:
            return False
        k = math.floor((h + 0.8) / CELL)
        return any(self.g.at(math.floor((x + (eye[0] - x) / d * s) / CELL), math.floor((y + (eye[1] - y) / d * s) / CELL), k + up) > GUESS for s in (0.5, 1.0, 1.5) for up in (0, 1))

    def told(self):
        """One line on what is known."""
        seen = [v for b in self.g.blocks.values() for v in b if v]
        full = sum(v < 128 for v in seen)
        return (f"{self.count['rays']} rays, {self.count['hits']} met something, {self.count['people']} somebody; {len(self.g.blocks)} blocks of {SIDE * CELL:.0f} m, "
                f"{full} cubes full, {len(seen) - full} free, {len(self.g.things)} of a thing")

    def plan(self, at, far=15.0):
        """Seen from above, north (y) at the top, a character for each cube's width: # something at the height of a body, . floor, v an edge, ~ free but no floor known, @ the place."""
        i0, j0, _ = cube(at)
        n, out = int(far / CELL), []
        edges = {(math.floor(p[0] / CELL), math.floor(p[1] / CELL)) for p, _ in self.edges(at, far)}
        low, high = math.floor((at[2] + STEP) / CELL), math.floor((at[2] + TALL) / CELL)
        for j in range(j0 + n, j0 - n - 1, -1):
            row = ''
            for i in range(i0 - n, i0 + n + 1):
                some = [self.g.at(i, j, k) for k in range(low, high + 1)]
                row += ('@' if (i, j) == (i0, j0) else '#' if max(some) > GUESS else 'v' if (i, j) in edges else '.' if self._floor(i, j, at[2], 1.5, 1.5) is not None
                        else '~' if min(some) < 0 else ' ')
            out.append(row.rstrip())
        return out

    # -- for the next run ------------------------------------------------------------------------------------------------------------------------------------
    def save(self):
        """The level only (no things: they may have moved), and where it is free. A file that cannot be written ends nothing."""
        if not self.path or not self.g.blocks:
            return False
        rows = [(c, kind, f) for c, some in self.g.faces.items() if c not in self.g.things and self.g.at(*c) > GUESS for kind, f in some.items()]
        faces = b''.join(struct.pack('<3h4f', *c, *f) for c, _, f in rows)
        blocks = {}
        for key, b in self.g.blocks.items():
            b = bytearray(b)
            for i, j, k in self.g.things:
                if (i >> 4, j >> 4, k >> 4) == key:
                    b[(i & 15) << 8 | (j & 15) << 4 | k & 15] = 0
            blocks[','.join(map(str, key))] = base64.b64encode(zlib.compress(bytes(b), 6)).decode('ascii')
        try:
            with open(self.path + '.new', 'w', encoding='ascii') as f:
                json.dump({'cell': CELL, 'blocks': blocks, 'faces': base64.b64encode(zlib.compress(faces, 6)).decode('ascii')}, f, separators=(',', ':'))
            os.replace(self.path + '.new', self.path)
        except OSError:
            return False
        return True

    def load(self):
        try:
            with open(self.path, encoding='ascii') as f:
                got = json.load(f)
            if got['cell'] != CELL:
                return False
            g = Grid()
            for key, b in got['blocks'].items():
                b = zlib.decompress(base64.b64decode(b))
                if len(b) != SIDE ** 3:
                    return False
                g.blocks[tuple(map(int, key.split(',')))] = bytearray(min(v, KEPT) if v < 128 else max(v, 256 - KEPT) for v in b)
            for i, j, k, *f in struct.iter_unpack('<3h4f', zlib.decompress(base64.b64decode(got['faces']))):
                g.faces.setdefault((i, j, k), {})['floor' if f[2] >= STEEP - 1e-4 else 'wall'] = tuple(f)
        except (OSError, ValueError, KeyError, TypeError, AttributeError, zlib.error, struct.error):
            return False
        self.g = g
        return True


def main(args):
    if len(args) not in (4, 5):
        print(__doc__)
        return 2
    m = Lidar(args[0])
    if not m.g.blocks:
        print(f'{args[0]}: no map in it')
        return 1
    print('\n'.join([m.told(), *m.plan(tuple(map(float, args[1:4])), float(args[4]) if len(args) == 5 else 15.0)]))
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv[1:]))
