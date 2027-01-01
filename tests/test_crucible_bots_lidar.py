# SPDX-License-Identifier: GPL-2.0-or-later
"""The bots' map of the place around them, felt with rays (lab/crucible-bots/bodylab/lidar.py), and how brain.py asks for them. Offline, in made-up rooms."""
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
    import lidar
    import navmesh  # noqa: F401 (brain.py loads it when it needs it)


class Room:
    """Boxes (x0, y0, z0, x1, y1, z1), some of them somebody's or a thing's: owner."""

    def __init__(self, *boxes):
        self.boxes = {k: (b, None) for k, b in enumerate(boxes)}

    def ray(self, a, b):
        """As actions.ray_results says it: (hit, point, normal, share of the way, collider, owner word, 0 when it has one)."""
        best = None
        for box, owner in self.boxes.values():
            t0, t1, face = 0.0, 1.0, None
            for c in range(3):
                d = b[c] - a[c]
                if abs(d) < 1e-12:
                    if not box[c] < a[c] < box[c + 3]:
                        break
                    continue
                lo, hi = sorted(((box[c] - a[c]) / d, (box[c + 3] - a[c]) / d))
                if lo > t0:
                    t0, face = lo, (c, -1.0 if d > 0 else 1.0)
                t1 = min(t1, hi)
                if t0 > t1:
                    break
            else:
                if face and (best is None or t0 < best[0]):
                    best = t0, face, owner
        if best is None:
            return False, (0.0, 0.0, 0.0), (0.0, 0.0, 0.0), 1.0, 0, 0, 0
        t, (c, s), owner = best
        n = tuple(s if q == c else 0.0 for q in range(3))
        return True, tuple(a[q] + (b[q] - a[q]) * t for q in range(3)), n, t, 0, owner or 0, 0 if owner else 1


def hall(*more):
    """20 by 30 m, 5 m high, its floor at 0; what stands in it."""
    return Room((-1, -1, -9, 21, 31, 0), (-1, -1, 0, 0, 31, 5), (20, -1, 0, 21, 31, 5), (0, -1, 0, 20, 0, 5), (0, 30, 0, 20, 31, 5), (-1, -1, 5, 21, 31, 6), *more)


def look(room, at, rays=1500, map_=None, people=(), who=1, now=0.0):
    m = map_ or lidar.Lidar(rate=1e9)
    n = m.count['rays']
    while m.count['rays'] - n < rays:
        now += 0.05
        asked = m.asks(64, now, {who: at})
        m.answers([room.ray(a, b) for a, b in asked], people)
    return m


class Seeing(unittest.TestCase):
    def test_it_says_what_the_room_says(self):
        room = hall((8, 10, 0, 11, 13, 5), (4, 20, 0, 9, 21, 1.2))
        m = look(room, (10.2, 4.3, 0.0), 1500)
        m = look(room, (4.4, 14.6, 0.0), 1500, m, now=100.0)
        rnd, said = random.Random(1), {True: [0, 0], False: [0, 0], None: [0, 0]}
        for _ in range(3000):
            a, b = ((rnd.uniform(0.6, 19.4), rnd.uniform(0.6, 29.4), rnd.uniform(0.6, 2.2)) for _ in range(2))
            if any(all(x[c] - 0.01 < p[c] < x[c + 3] + 0.01 for c in range(3)) for x, _ in room.boxes.values() for p in (a, b)):
                continue
            said[m.clear(a, b)][room.ray(a, b)[0]] += 1
        right, wrong = said[True]
        self.assertGreater(right, 300, said)
        self.assertLess(wrong / (right + wrong), 0.05, said)
        wrong, right = said[False]
        self.assertGreater(right, 300, said)
        self.assertLess(wrong / (right + wrong), 0.03, said)

    def test_the_same_wall_from_two_places(self):
        room = hall()
        ends = [look(room, at, 800).meets((10.0, 15.0, 1.5), (30.0, 15.3, 1.5)) for at in ((6.0, 11.0, 0.0), (14.0, 19.0, 0.0))]
        for kind, place in ends:
            self.assertEqual(kind, 'level')
            self.assertAlmostEqual(place[0], 20.0, delta=lidar.CELL)

    def test_nobody_has_looked(self):
        m = lidar.Lidar()
        self.assertIsNone(m.clear((0, 0, 1), (5, 0, 1)))
        self.assertIsNone(m.floor(0, 0, 0))
        self.assertEqual((m.reach((0, 0, 0), 9.0), m.edges((0, 0, 0), 9.0), m.cover((0, 0, 0), [(5, 0, 1)])), ({}, [], None))

    def test_a_ray_that_passes_takes_nothing_away(self):
        g = lidar.Grid()
        for x in range(20):
            g.add((x / 2 + 0.2, 0.2, 1.3), (x / 2 + 0.2, 0.2, 0.1), True, (0, 0, 1))        # a floor at 0.1: in the middle of its cubes
        before = [g.at(i, 0, 0) for i in range(20)]
        for _ in range(60):
            g.add((0.1, 0.2, 0.4), (9.9, 0.2, 0.15))                                       # right over it
        self.assertEqual([g.at(i, 0, 0) for i in range(20)], before)
        for _ in range(before[5]):
            g.add((2.6, 0.2, 1.3), (2.6, 0.2, -1.0))                                       # through it: it is gone
        self.assertLess(g.at(5, 0, 0), 0)
        self.assertNotIn((5, 0, 0), g.faces)

    def test_a_door_that_opens_is_forgotten(self):
        room = hall((0, 15, 0, 9, 16, 5), (11, 15, 0, 20, 16, 5))
        room.boxes['door'] = (9, 15.4, 0, 11, 15.6, 5), 7
        m = look(room, (10.0, 11.0, 0.0), 1500)
        eye, there = (10.0, 11.0, 1.5), (10.0, 19.0, 1.5)
        kind, place = m.meets(eye, there)
        self.assertEqual(kind, 'thing', 'worth a try whether it opens')
        self.assertAlmostEqual(place[1], 15.4, delta=lidar.CELL)
        self.assertEqual(m.meets(eye, (3.0, 19.0, 1.5))[0], 'level')
        del room.boxes['door']
        look(room, (10.0, 11.0, 0.0), 1200, m, now=1000.0)                                 # 2.5 s at the usual rate
        self.assertIsNone(m.meets(eye, there))
        self.assertFalse(m.clear(eye, (3.0, 19.0, 1.5)), 'the wall beside it stays')

    def test_people_are_no_walls(self):
        room = hall()
        room.boxes['bot'] = (9.6, 11.6, 0, 10.4, 12.4, 1.9), 9
        m = look(room, (10.0, 6.0, 0.0), 1200, people=[(10.0, 12.0, 0.0), (10.0, 6.0, 0.0)])
        self.assertIsNone(m.meets((10.0, 6.0, 1.5), (10.0, 20.0, 1.5)))
        self.assertGreater(m.count['people'], 0)
        m = lidar.Lidar()                                            # an answer that doesn't say whose it is: by where they stand
        m.met((0, 0, 1.0), (9, 0, 1.0), (5.0, 0.0, 1.0), (-1, 0, 0), None, [(5.4, 0.0, 0.0)], sure=True)
        m.met((0, 0, 1.0), (9, 0, 1.0), (5.0, 0.0, 1.0), (-1, 0, 0), None, [(5.7, 0.0, 0.0)], sure=False)
        self.assertEqual(m.g.faces, {})
        m.met((0, 0, 1.0), (9, 0, 1.0), (5.0, 0.0, 1.0), (-1, 0, 0), None, [(5.7, 0.0, 0.0)], sure=True)
        self.assertIn((10, 0, 2), m.g.faces, 'the wall right behind somebody is a wall')
        m.met((5.4, 0, 1.0), (5.4, 9, 1.0), (5.4, 0.5, 1.0), (0, -1, 0), None, [(5.4, 0.0, 0.0)], sure=True)
        self.assertIn((10, 1, 2), m.g.faces, 'and the one right before whoever looks')


class Walking(unittest.TestCase):
    def test_edges(self):
        room = Room((-1, -1, -9, 21, 14, 0), (-1, 18, -9, 21, 31, 0), (-1, 14, -9, 21, 18, -8))         # a ditch 4 m wide and 8 deep
        m = look(room, (10.0, 11.0, 0.0), 1500)
        found = m.edges((10.0, 11.0, 0.0), 4.0)
        self.assertTrue(found)
        for (_, y, z), way in found:
            self.assertEqual(way, (0, 1))
            self.assertAlmostEqual(y, 13.75, delta=0.3)
            self.assertAlmostEqual(z, 0.0, delta=0.05)
        self.assertEqual(look(hall(), (10.0, 11.0, 0.0), 1500).edges((10.0, 11.0, 0.0), 4.0), [])

    def test_stairs_are_no_edge_and_a_table_is_none_to_walk_on(self):
        steps = [(4, 12 + k, 0, 16, 13 + k, 0.4 * (k + 1)) for k in range(5)]
        m = look(hall(*steps, (2, 6, 0, 4, 8, 1.0)), (10.0, 10.0, 0.0), 2500)
        got = m.reach((10.0, 10.0, 0.0), 8.0)
        self.assertAlmostEqual(got[20, 29][1], 1.2, delta=0.05)                             # (10.25, 14.75): on the third step
        self.assertNotIn((6, 14), got)
        self.assertEqual(m.edges((10.0, 10.0, 0.0), 6.0), [])


class Hiding(unittest.TestCase):
    ME, FOE = (10.2, 8.2, 0.0), (10.2, 24.0, 1.5)

    def test_behind_a_pillar(self):
        room = hall((12, 10, 0, 14, 12, 5))
        way, m, kind = look(room, self.ME, 2500).cover(self.ME, [self.FOE])
        self.assertEqual(kind, 'full')
        self.assertLess(m, 7.0)
        p = way[-1]
        self.assertTrue(room.ray(self.FOE, (p[0], p[1], 1.6))[0], p)
        for a, b in zip([self.ME, *way], way):                       # and one gets there without a wall in between
            self.assertFalse(room.ray((a[0], a[1], 1.0), (b[0], b[1], 1.0))[0], way)

    def test_behind_a_crate_one_has_to_crouch(self):
        room = hall((8, 10, 0, 12, 11, 1.3))
        way, _, kind = look(room, self.ME, 2500).cover(self.ME, [self.FOE])
        self.assertEqual(kind, 'low')
        self.assertTrue(room.ray(self.FOE, (way[-1][0], way[-1][1], 1.0))[0])

    def test_beside_the_end_of_a_wall_it_hides_indeed(self):
        for k in range(10):                                          # (by the middle alone five of these ten were no cover: the map knows a corner to half a metre)
            room = hall((9.0 + k / 10, 10, 0, 19.9, 10.4, 5))
            foe = (6.2, 24.0, 1.5)
            way, _, kind = look(room, (8.2, 8.2, 0.0), 2500).cover((8.2, 8.2, 0.0), [foe])
            self.assertTrue(room.ray(foe, (*way[-1][:2], 1.6 if kind == 'full' else 1.0))[0], (k, way[-1]))

    def test_none_of_them_sees_it(self):
        room = hall((12, 10, 0, 14, 12, 5))
        m = look(room, self.ME, 2500)
        self.assertIsNone(m.cover(self.ME, [self.FOE, (1.0, 9.0, 1.5), (19.0, 9.0, 1.5), (13.0, 1.0, 1.5)]))

    def test_an_empty_hall_has_none(self):
        self.assertIsNone(look(hall(), self.ME, 1500).cover(self.ME, [self.FOE]))


class Paying(unittest.TestCase):
    def spend(self, m, secs, who, now=0.0, room=64):
        n, end = 0, now + secs
        while now < end:
            now += 1 / 45
            asked = m.asks(room, now, who)
            self.assertLessEqual(len(asked), room)
            m.answers([hall().ray(a, b) for a, b in asked])
            n += len(asked)
        return n

    def test_no_more_than_its_rate(self):
        m = lidar.Lidar(rate=300)
        self.assertLessEqual(self.spend(m, 4.0, {k: (3.0 * k, 5.0, 0.0) for k in range(1, 6)}), 300 * 4.0 + lidar.BURST)

    def test_each_in_turn(self):
        m = lidar.Lidar(rate=300)
        self.spend(m, 3.0, {k: (3.0 * k, 5.0, 0.0) for k in range(1, 6)}, room=9)
        turns = [s[0] for s in m.sweeps.values()]
        self.assertEqual(len(turns), 5)
        self.assertGreater(min(turns), 0.6 * max(turns))

    def test_who_stands_still_looks_less(self):
        m = lidar.Lidar(rate=300)
        self.spend(m, 6.0, {1: (10.0, 10.0, 0.0)})
        still = self.spend(m, 4.0, {1: (10.0, 10.0, 0.0)}, 10.0)
        moved = self.spend(m, 1.0, {1: (10.0, 14.0, 0.0)}, 20.0)
        self.assertLess(still / 4.0, 0.5 * moved)

    def test_somebody_without_a_body(self):
        m = lidar.Lidar(rate=300)
        self.assertEqual(self.spend(m, 1.0, {1: None}), 0)
        self.assertEqual(self.spend(m, 1.0, {}), 0)


class Keeping(unittest.TestCase):
    def test_the_next_run_knows_the_level(self):
        room = hall((8, 10, 0, 11, 13, 5))
        room.boxes['door'] = (4, 10, 0, 6, 10.2, 5), 7
        with tempfile.TemporaryDirectory() as tmp:
            path = str(Path(tmp, 'lidar-x.json'))
            m = lidar.Lidar(path, 1e9)
            look(room, (9.0, 6.0, 0.0), 2500, m)
            self.assertTrue(m.save())
            known = lidar.Lidar(path)
            self.assertFalse(known.clear((9.0, 6.0, 1.5), (9.5, 16.0, 1.5)))
            self.assertTrue(known.clear((9.0, 6.0, 1.5), (14.0, 8.0, 1.5)))
            self.assertAlmostEqual(known.floor(9.2, 7.2, 0.3), 0.0, delta=0.02)
            self.assertEqual(known.g.things, set())
            self.assertIsNot(known.clear((5.0, 6.0, 1.5), (5.0, 9.0, 1.5)), False)
            self.assertNotEqual(known.clear((5.0, 6.0, 1.5), (5.0, 11.0, 1.5)), False, 'a door may stand open now')
            for text in ('', '{}', '[1]', json.dumps({'cell': 1.0, 'blocks': {}, 'faces': ''}), json.dumps({'cell': 0.5, 'blocks': {'0,0,0': 'AAAA'}, 'faces': ''})):
                Path(path).write_text(text, encoding='ascii')
                self.assertEqual(lidar.Lidar(path).g.blocks, {}, text)

    def test_a_plan_to_look_at(self):
        room = Room((-1, -1, -9, 21, 14, 0), (-1, 18, -9, 21, 31, 0), (-1, 14, -9, 21, 18, -8), (8, 7, 0, 9, 9, 5))
        rows = look(room, (10.2, 10.2, 0.0), 2500).plan((10.2, 10.2, 0.0), 5.0)
        self.assertEqual(rows[10][10], '@')
        self.assertEqual(rows[10][12], '.')
        self.assertEqual(rows[3][10], 'v', 'the last half metre before the ditch')
        self.assertIn('#', rows[14])
        with mock.patch('builtins.print'):
            self.assertEqual(lidar.main([]), 2)

    def test_a_file_nobody_can_write_ends_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            m = look(hall(), (9.0, 6.0, 0.0), 100, lidar.Lidar(str(Path(tmp, 'no such folder', 'x.json')), 1e9))
            self.assertFalse(m.save())


class Act:
    """The ray cave of actions.py: one batch at a time."""
    ray_data = 1

    def __init__(self, room):
        self.room, self.sent, self.rays = room, [], None

    def ray_request(self, rays):
        assert len(rays) <= 64
        self.rays = list(rays)
        self.sent.append(self.rays)
        return 1

    def ray_poll(self, n, t0):
        return [self.room.ray(r[0], r[1]) for r in self.rays[:n]]


class InTheBrain(unittest.TestCase):
    def setUp(self):
        for cell in (brain.LIDAR, ):
            self.addCleanup(cell.__setitem__, 0, cell[0])
        self.addCleanup(brain.RAYQ.update, dict(brain.RAYQ))
        self.addCleanup(brain.ENEMIES.update, dict(brain.ENEMIES))
        brain.ENEMIES.clear()
        brain.RAYQ.update(t0=None, bots=[], at=0.0, usual=-99.0)
        patch = mock.patch.object(brain, 'RAID', None)
        patch.start()
        self.addCleanup(patch.stop)
        self.poses = {0: (5.0, 5.0, 0.0), 1: (10.0, 8.0, 0.0), 2: None}
        self.bots = [types.SimpleNamespace(i=i, target=None, move_dir=(1.0, 0.0, 0.0), edge_dir=(1.0, 0.0, 0.0), los_seen={}) for i in (1, 2)]

    def play(self, act, secs, now=100.0):
        end = now + secs
        while now < end:
            for b in self.bots:
                b.move_dir = b.edge_dir = (1.0, 0.0, now)
            brain.ray_tick(act, self.bots, self.poses, now)
            now += 1 / 45

    def test_off_nobody_asks(self):
        brain.LIDAR[0] = None
        act = Act(hall())
        self.play(act, 1.0)
        self.assertTrue(act.sent)
        self.assertEqual({len(rays) for rays in act.sent}, {6}, 'the ground twice and the way ahead')
        self.assertFalse(brain.LIDAR_ON, 'off unless asked for')

    def test_on_it_gets_what_is_left_and_the_bots_come_first(self):
        brain.LIDAR[0] = lidar.Lidar(rate=480)
        act = Act(hall())
        self.play(act, 3.0)
        first = [rays for rays in act.sent if rays[0][0][:2] == (11.5, 8.0)]
        self.assertGreater(len(first), 15, 'the usual rays go on six times a second')
        self.assertAlmostEqual(self.bots[0].ground_ahead[1][0], 0.0, delta=0.01)
        n = brain.LIDAR[0].count['rays']
        self.assertGreater(n, 480 * 1.2)
        self.assertLess(n, 480 * 3.0 + lidar.BURST)
        self.assertFalse(brain.LIDAR[0].clear((10.0, 8.0, 1.5), (30.0, 8.0, 1.5)))

    def test_no_answer(self):
        brain.LIDAR[0] = lidar.Lidar(rate=480)
        act = Act(hall())
        act.ray_poll = lambda n, t0: None
        self.play(act, 3.0)
        self.assertEqual(brain.LIDAR[0].count['rays'], 0)
        del act.ray_poll
        self.play(act, 1.0, 103.0)
        self.assertGreater(brain.LIDAR[0].count['rays'], 100)

    def test_a_hurt_bot_goes_behind_the_pillar(self):
        me, foe = Hiding.ME, (10.2, 24.0, 0.0)
        bot = types.SimpleNamespace()
        with mock.patch.object(brain, 'NAV', None), mock.patch.object(brain, 'OBJECTIVE', None):
            brain.LIDAR[0] = None
            self.assertIsNone(brain.Brain.find_cover(bot, me, foe, 1.0))
            room = hall((12, 10, 0, 14, 12, 5))
            brain.LIDAR[0] = look(room, me, 2500)
            bot.cover = brain.Brain.find_cover(bot, me, foe, 1.0)
        self.assertTrue(room.ray((*foe[:2], 1.5), (*bot.cover[:2], 1.6))[0])
        self.assertFalse(bot.cover_low)
        at = me
        for _ in range(100):                                          # and it walks there, corner by corner
            to = brain.Brain.cover_step(bot, at)
            d = math.dist(at[:2], to[:2])
            if d < 0.2:
                break
            at = tuple(at[c] + (to[c] - at[c]) * min(1.0, 0.15 / d) for c in range(3))
            self.assertFalse(any(b[0] < at[0] < b[3] and b[1] < at[1] < b[4] and b[5] > 0.5 for b, _ in room.boxes.values() if b[2] >= 0 and b[2] < 5), at)
        self.assertLess(math.dist(at[:2], bot.cover[:2]), 0.6)


class Reading(unittest.TestCase):
    def test_whose_it_was(self):
        """actions.ray_results hands on the two words of the game's answer that say whose the hit was."""
        a = actions.Actions.__new__(actions.Actions)
        a.ray_data = 0
        mem = bytearray(0x3000)
        struct.pack_into('<I', mem, 8, 5)
        for k, (owner, none) in enumerate(((0x1234, 0), (0, 1))):
            struct.pack_into('<3f', mem, 0x1000 + k * 0x60, 1.0, 2.0, 3.0)
            struct.pack_into('<f', mem, 0x1000 + k * 0x60 + 0x28, 0.5)
            struct.pack_into('<I', mem, 0x1000 + k * 0x60 + 0x48, owner)
            struct.pack_into('<I', mem, 0x1000 + k * 0x60 + 0x54, none)
        mem[0x2800:0x2802] = b'\1\1'
        a.p = types.SimpleNamespace(u=lambda at, f: struct.unpack_from('<' + f, mem, at)[0], read=lambda at, n: bytes(mem[at:at + n]))
        got = a.ray_results(2, 4)
        self.assertEqual([r[5:7] for r in got], [(0x1234, 0), (0, 1)])
        self.assertEqual(got[0][:4], (True, (1.0, 2.0, 3.0), (0.0, 0.0, 0.0), 0.5))


if __name__ == '__main__':
    unittest.main()
