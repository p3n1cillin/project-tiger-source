# SPDX-License-Identifier: GPL-2.0-or-later
"""You fell, and one of the bots comes for you (lab/crucible-bots/bodylab/brain.py: you_down_update, Brain.gets_you_up, revive_you). Offline, in a made-up world: rooms
and walls drawn below, bots that run brain.Brain.step() as in the game, enemies who shoot at whom they see. The game's own part is made up too: the prompt, from
REACH_M and in front of the eyes, and the hold of HOLD_S (both seen in the game on 30 December 2026, 56578). How fast somebody runs, what a hit takes and how a
fight goes is ours, and so is STAND_S, how long after that you stand; nothing here says how it goes in the game."""
import contextlib
import json
import math
import random
import struct
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

BODYLAB = Path(__file__).resolve().parents[1] / 'lab' / 'crucible-bots' / 'bodylab'
with mock.patch.object(sys, 'path', [str(BODYLAB), str(BODYLAB.parent / 'lab'), *sys.path]):
    import actions
    import brain
    import firetest
    import goto
    import navmesh  # noqa: F401  (brain.py asks for it when it makes a map)
    import uses

DT, WALK, SPRINT, TURN = 1 / 15, 5.0, 7.5, 7.0
REACH_M, HOLD_S, STAND_S = 2.5, 1.8, 0.3
HEALTH, BACK_AFTER_S, BACK_RATE = 200.0, 5.0, 60.0
CELL = 2.0


class Place:
    """A drawing: '#' is a wall, a digit is floor so many times 1.25 m up, '.' is floor at 0, '/' a ramp between its neighbours left and right; letters are places, as
    high as what is left of them: Y you, small ones a bot each, others an enemy."""

    def __init__(self, drawing):
        self.rows, self.at, self.high = [r.strip() for r in drawing.strip().splitlines()][::-1], {}, {}
        for b, row in enumerate(self.rows):
            for a, c in enumerate(row):
                if c != '#':
                    self.high[a, b] = (float(c) * 1.25,) * 2 if c.isdigit() else self.high.get((a - 1, b), (0.0, 0.0)) if c.isalpha() else (0.0, 0.0)
                    if c.isalpha():
                        self.at[c] = (a * CELL + CELL / 2, b * CELL + CELL / 2, self.high[a, b][0])
        for a, b in self.high:
            if self.rows[b][a] == '/':
                self.high[a, b] = self.high[a - 1, b][1], self.high[a + 1, b][0]
        corners, polys = {}, []
        for (a, b), (l, r) in self.high.items():
            polys.append([corners.setdefault(c, len(corners)) for c in ((a, b, l), (a + 1, b, r), (a + 1, b + 1, r), (a, b + 1, l))])
        layer = {'verts': [(a * CELL, b * CELL, z) for a, b, z in corners], 'polys': polys}
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp, 'm.json').write_text(json.dumps({'tiles': [{'tag': '1', 'layers': [layer]}], 'bridge': 0}), encoding='utf-8')
            self.nav = brain.GameNav(str(Path(tmp, 'm.json')))

    def floor(self, x, y):
        h = self.high.get((int(x // CELL), int(y // CELL)))
        return h and h[0] + (h[1] - h[0]) * (x / CELL - x // CELL)

    def sees(self, a, b):
        n = max(1, int(math.dist(a[:2], b[:2]) / 0.4))
        return all(self.floor(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) is not None for k in range(n + 1))


class Man:
    def __init__(self, at):
        self.at, self.look, self.action, self.health, self.hit_t = list(at), 0.0, {}, HEALTH, -99.0


class World:
    """You at Y, a bot at each of a, b, ... `foes`: {place: (health, damage a second to one it sees)}. mode: '' a mission, 'elimination' a round. You fall after `fall` s."""

    def __init__(self, drawing, mode='', foes=(), seed=1, fall=2.0, shy=0.0, **own):
        self.place, self.shy = Place(drawing), shy                           # (shy: s until the game gives anybody its prompt)
        self.now, self.said, self.up_t, self.fell_t, self.fall, self.held, self.by, self.on, self.mode, self.use_t = 1000.0, [], None, None, fall, {}, None, 1, mode, None
        self.men = {0: Man(self.place.at['Y'])}
        for i, c in enumerate(sorted(c for c in self.place.at if c.islower()), 1):
            self.men[i] = Man(self.place.at[c])
        self.foes = {(5 + k if mode else ('e', k)): [list(self.place.at[c]), *what] for k, (c, what) in enumerate(dict(foes).items(), 1)}      # (in a round: players 6 to 11)
        self.uses, self.walked = dict.fromkeys(self.men, 0), dict.fromkeys(self.men, 0.0)
        random.seed(seed)
        pve = not mode
        read = lambda at, n: struct.pack('<3f', math.cos(self.men[self.on].look), math.sin(self.men[self.on].look), 0.0) if n == 12 else bytes(n)
        self.game = types.SimpleNamespace(p=types.SimpleNamespace(read=read, u=lambda *a: 0, write=lambda *a: None), base=0, g={})
        self.act = types.SimpleNamespace(set=lambda i, words: setattr(self.men[i], 'action', dict(words)), action=lambda i: bytes(0xE0))
        clock = types.SimpleNamespace(time=lambda: self.now, sleep=lambda s: None, strftime=lambda *a: '', monotonic=lambda: self.now)
        self.world = [
            mock.patch.multiple(brain, NAV=self.place.nav, GODAIM=None, FOLLOW=pve, PVE=pve, PVE_ONLY=pve, STRIKE_ROUTE=[], ENEMIES={}, POSES={}, YOU_DOWN={}, BOT_DOWN={}, WHO={}, BRAINS=[],
                                HOT_CELLS={}, RAID=None, COACH=None, ROUNDS=mode in brain.rounds.MODES, time=clock, body_object=lambda g, i: 0, interaction=self.offer,
                                YOU_AT={'last': None, 'floor': None, 'floor_t': -99.0, 'look_t': -99.0}, team_of=lambda i: int(i > 5), **{'RUN': True, **own}),
            mock.patch.object(actions, 'pose', lambda g, i: self.pose(i) and (self.pose(i), [0, 0, 0, 1])), mock.patch.object(actions, 'unit_record', lambda g, i: (0, 1)),
            mock.patch.object(goto, '_object', lambda p, base, h: 0), mock.patch.object(firetest, 'held_weapon', lambda g, i: 0), mock.patch.object(firetest, 'held_handle', lambda g, i: 0),
            mock.patch.object(uses, 'hold', lambda g, i, down: True)]

    @property
    def lies(self):
        return self.fell_t is not None and self.up_t is None

    def pose(self, i):
        if i in self.foes:
            return tuple(self.foes[i][0])
        return tuple(self.men[i].at) if i in self.men and self.men[i].health > 0 and not (i == 0 and self.lies) else None

    def offer(self, game, i):
        """The game's prompt: near enough, nothing in between, in front of the eyes."""
        m, you = self.men[i], self.men[0]
        ahead = abs(brain.wrap(math.atan2(you.at[1] - m.at[1], you.at[0] - m.at[0]) - m.look)) < 0.5
        near = self.lies and self.now - self.fell_t >= self.shy and math.dist(m.at, you.at) < REACH_M and ahead and self.place.sees(m.at, you.at)
        return {'prompt': near, 'held': self.held.get(i, 0.0), 'count': self.uses[i], 'need': 105}

    def fight(self, bots):
        for at, _, dmg in self.foes.values():
            seen = [i for i in self.men if self.pose(i) and self.place.sees(at, self.men[i].at)]
            if seen:
                i = min(seen, key=lambda j: math.dist(at, self.men[j].at))
                self.men[i].health, self.men[i].hit_t = self.men[i].health - dmg * DT, self.now
                if i:
                    bots[i].dmg_taken.append((self.now, dmg * DT))
        for i, b in bots.items():
            on = b.target[0] if b.target else None
            if self.pose(i) and on in self.foes and self.men[i].action.get(0x04, 0) & b.fire and self.place.sees(self.men[i].at, self.foes[on][0]):
                self.foes[on][1] -= 90.0 * DT
                if self.foes[on][1] <= 0:
                    del self.foes[on]
                    brain.ENEMIES.pop(on, None)
        for man in self.men.values():
            if man.health > 0 and self.now - man.hit_t > BACK_AFTER_S:
                man.health = min(HEALTH, man.health + BACK_RATE * DT)

    def walk(self, i):
        man, a = self.men[i], self.men[i].action
        man.look = brain.wrap(man.look + max(-TURN * DT, min(TURN * DT, brain.wrap(a.get(0x08, man.look) - man.look))))
        fwd, side = a.get(0x20, 0.0), a.get(0x24, 0.0)
        step = (SPRINT if a.get(0x38, 0) & 1 and fwd > 0.5 else WALK) * DT / max(1.0, math.hypot(fwd, side))
        vx, vy = (math.cos(man.look) * fwd - math.sin(man.look) * side) * step, (math.sin(man.look) * fwd + math.cos(man.look) * side) * step
        for dx, dy in ((vx, vy), (vx, 0.0), (0.0, vy)):
            z = self.place.floor(man.at[0] + dx, man.at[1] + dy)
            if z is not None and abs(z - man.at[2]) < 0.6:
                man.at = [man.at[0] + dx, man.at[1] + dy, z]
                self.walked[i] += math.hypot(dx, dy)
                break

    def look_after(self, bots):
        brain.POSES.update({i: self.pose(i) for i in range(12)})
        brain.you_down_update(self.now, dict(brain.POSES), list(bots), lambda m: self.said.append((round(self.now - (self.fell_t or self.now), 1), m)))

    def run(self, secs):
        """Seconds from your fall until a bot has got you up, or None."""
        with contextlib.ExitStack() as stack:
            for w in self.world:
                stack.enter_context(w)
            for foe, (at, _, _) in self.foes.items() if not self.mode else ():
                brain.ENEMIES[foe] = {'pos': list(at), 'pos_t': self.now, 'vel': (0.0, 0.0, 0.0), 'seen': self.now, 'type': 'x', 'th': None, 'bursts': False, 'body': None}
            bots = {i: brain.Brain(self.game, i, self.act, {}) for i in self.men if i}
            brain.BRAINS[:] = bots.values()
            begin = self.now
            while self.now < begin + self.fall + secs:
                self.now += DT
                if self.fell_t is None and self.now >= begin + self.fall:
                    self.fell_t = self.now
                self.look_after(bots)
                for i, b in bots.items():
                    if not self.pose(i):
                        continue
                    self.on = i
                    for foe, (at, _, _) in self.foes.items():
                        brain.ENEMIES.get(foe, {}).update(pos_t=self.now, seen=self.now)
                        b.los_seen[foe] = (int(self.place.sees(self.men[i].at, at)), self.now)
                    b.step(self.now)
                    self.walk(i)
                    if self.men[i].action.get(0x04, 0) & brain.INTERACT and self.offer(None, i)['prompt']:
                        self.held[i] = self.held.get(i, 0.0) + DT
                        if self.held[i] >= HOLD_S and self.use_t is None:
                            self.uses[i], self.by, self.use_t = self.uses[i] + 1, i, self.now
                    else:
                        self.held[i] = 0.0
                self.fight(bots)
                if self.use_t is not None and self.now - self.use_t > STAND_S:
                    self.up_t, self.now = self.now, self.now + DT
                    self.look_after(bots)                                   # (the last word of the log)
                    return self.up_t - self.fell_t
        return None


CORNER = """
    ########################
    #a.....................#
    #......................#
    ####################...#
    ####################...#
    ####################...#
    ####################...#
    ####################...#
    ####################..Y#
    ########################"""

# a is four metres from you, and eighty to walk; b sees you, 34 m away
BEHIND_THE_WALL = """
    ######################
    #a...................#
    ###################..#
    #Y................b..#
    ######################"""

# no way leads out of the room a is in
SHUT_IN = """
    ####################
    #a.#...............#
    ####...............#
    #Y................b#
    ####################"""

# you lie on a ledge, 2.5 m up; the way from a to the ramp leads past right below you
LEDGE = """
    ######################
    #22222222222Y222222/1#
    #a................./1#
    ######################"""

# F and G see the last ten metres of the way to you, and the place where you lie
UNDER_FIRE = """
    ########################
    #a.....................#
    #b.....................#
    ####################...#
    ####################...#
    ####################...#
    #F.....................#
    #G.....................#
    ####################..Y#
    ########################"""

MISSION, ROUND = '', 'elimination'


class FromAnywhere(unittest.TestCase):
    def comes(self, drawing, mode, within, by=1, **more):
        w = World(drawing, mode, **more)
        took = w.run(within)
        self.assertIsNotNone(took, (mode or 'mission', w.walked, w.said[-6:]))
        self.assertEqual(w.by, by, w.said)
        return w

    def test_forty_metres_away_and_behind_a_corner(self):
        for mode in (MISSION, ROUND):
            w = self.comes(CORNER, mode, 16.0)
            self.assertGreater(w.walked[1], 40.0)
            self.assertTrue(any('got you up' in m for _, m in w.said), w.said)

    def test_where_you_come_back_by_yourself_only_who_is_near(self):
        self.assertIsNone(World(CORNER, 'skirmish').run(10.0))
        self.comes(CORNER.replace('a.', '..').replace('#......................#', '#...................a..#'), 'skirmish', 10.0)

    def test_the_one_with_the_shortest_way_comes(self):
        """Not the one that is nearest as the crow flies."""
        for mode in (MISSION, ROUND):
            self.comes(BEHIND_THE_WALL, mode, 10.0, by=2)
            self.comes(SHUT_IN, mode, 10.0, by=2)

    def test_round_the_wall_beside_you(self):
        """It was four metres away when it set out, and stopped as near as that on the other side: no nearer than it had been."""
        for mode in (MISSION, ROUND):
            self.comes(BEHIND_THE_WALL.replace('b', '.'), mode, 20.0)

    def test_up_the_ledge_you_lie_on(self):
        for mode in (MISSION, ROUND):
            self.comes(LEDGE, mode, 18.0)

    def test_it_does_not_give_up_where_nobody_hears_it(self):
        """In a raid a bot that gets no prompt asks for your respawn to be opened. In a mission nobody hears that."""
        w = self.comes(CORNER, MISSION, 30.0, shy=20.0)
        self.assertFalse(any('asks for the respawn' in m for _, m in w.said), w.said)


class UnderFire(FromAnywhere):
    def test_one_enemy(self):
        for mode in (MISSION, ROUND):
            for seed in range(4):
                self.comes(UNDER_FIRE.replace('G', '.').replace('b', '.'), mode, 40.0, foes={'F': (300, 40)}, seed=seed)

    def test_two_enemies_and_two_bots(self):
        """The two kill a bot in two and a half seconds. In a round the one that came walked to you sideways, its eyes on them, and was shot on the way or beside you."""
        for mode in (MISSION, ROUND):
            for seed in range(4):
                w = World(UNDER_FIRE, mode, foes={'F': (300, 40), 'G': (300, 40)}, seed=seed)
                self.assertIsNotNone(w.run(40.0), (mode or 'mission', seed, w.walked, w.said))


for name in [n for n in dir(FromAnywhere) if n.startswith('test_')]:        # (that class has the setting)
    setattr(UnderFire, name, None)


if __name__ == '__main__':
    unittest.main()
