# SPDX-License-Identifier: GPL-2.0-or-later
"""Bots that don't walk off cliffs, and learn from who did (lab/crucible-bots/bodylab/edges.py, brain.py edge_guard). Offline."""
import math
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

BODYLAB = Path(__file__).resolve().parents[1] / 'lab' / 'crucible-bots' / 'bodylab'
sys.path.insert(0, str(BODYLAB))
try:
    import brain
    import edges
    import navmesh  # noqa: F401 (brain.py loads it when it needs it)
finally:
    sys.path.remove(str(BODYLAB))


class Looking(unittest.TestCase):
    def test_what_to_do(self):
        self.assertEqual(edges.look((0.1, 0.4), 6.0), 'go')
        self.assertEqual(edges.look((0.9, 2.2), 6.0), 'go', 'stairs')
        self.assertEqual(edges.look((0.1, None), 6.0), 'slow')
        self.assertEqual(edges.look((None, None), 6.0), 'back')
        self.assertEqual(edges.look((None, None), 0.5), 'stop')
        self.assertEqual(edges.look((0.0, 0.0), 0.5, known=True), 'stop')


class Falling(unittest.TestCase):
    def fall(self, falls, i=1, start=(0.0, 0.0, 10.0), deep=20.0, t=0.0):
        """Somebody runs 6 m along x, and then there is no floor."""
        x, z, v = start[0], start[2], 0.0
        while z > start[2] - deep:
            falls.see(i, t, (x, start[1], z))
            x, t = x + 0.2, t + 1 / 30
            if x > start[0] + 6:
                v -= 10 / 30
                z += v / 30
        return falls.died(i)

    def test_the_edge_is_learnt_and_kept(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = str(Path(tmp, 'falls-x.json'))
            edge = self.fall(edges.Falls(path))
            self.assertAlmostEqual(edge[0], 7.5, delta=2.0)
            self.assertGreater(edge[2], 8.0)
            known = edges.Falls(path)
            self.assertTrue(known.ahead((5.0, 0.0, 10.0), (1.0, 0.0)))
            self.assertFalse(known.ahead((5.0, 0.0, 10.0), (-1.0, 0.0)), 'away from it is fine')
            self.assertFalse(known.ahead((5.0, 0.0, 2.0), (1.0, 0.0)), 'another storey')
            self.assertEqual(len(known.avoid((0, 0, 0))), 1)
            self.assertEqual(known.avoid((500, 0, 0)), [])

    def test_a_death_in_a_fight_is_no_edge(self):
        f = edges.Falls()
        for k in range(40):
            f.see(1, k / 10, (k * 0.5, 0.0, 10.0 - k * 0.2))       # down a slope
        self.assertIsNone(f.died(1))
        self.assertIsNone(f.died(1), 'nor one of nobody')

    def test_put_somewhere_else_is_no_fall(self):
        f = edges.Falls()
        f.see(1, 0.0, (0.0, 0.0, 10.0))
        f.see(1, 0.2, (0.0, 0.0, -200.0))                           # (a body cleared away)
        self.assertIsNone(f.died(1))

    def test_a_file_nobody_can_write_ends_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            f = edges.Falls(str(Path(tmp, 'no such folder', 'falls.json')))
            f.see(1, 100.0, (0, 0, 20)), f.see(1, 100.2, (1, 0, 20)), f.see(1, 101.0, (2, 0, 5))
            self.assertEqual(f.died(1), (1.0, 0.0, 20.0))
            self.assertEqual(len(f.edges), 1)

    def test_the_same_edge_once(self):
        f = edges.Falls()
        self.fall(f)
        self.fall(f, i=2)
        self.assertEqual(len(f.edges), 1)


class Guard(unittest.TestCase):
    """brain.Brain.edge_guard, with the floor ending at x = 10."""

    def setUp(self):
        self.addCleanup(brain.FALLS.__setitem__, 0, brain.FALLS[0])
        brain.FALLS[0] = None
        B = brain.Brain
        self.b = types.SimpleNamespace(yaw=0.0, strafe_sign=1.0, trail=[], unstick_until=0.0, i=1)
        self.b.on_way = types.MethodType(B.on_way, self.b)
        self.guard = types.MethodType(B.edge_guard, self.b)

    def run_at_it(self, over, secs=6.0, way=0.0, jump=0):
        x, y, t, vx, vy, flags = 0.0, 0.0, 100.0, 0.0, 0.0, 0
        while t < 100.0 + secs and x < 12.0:
            d = getattr(self.b, 'edge_dir', None)
            if d and int(t * 30) % 5 == 0:                         # the answers of the rays, six times a second
                self.b.ground_ahead = (t, tuple(0.0 if x + p * d[0] < 10.0 else None for p in edges.PROBES), math.atan2(d[1], d[0]))
            out = list(over)
            flags = self.guard((x, y, 0.0), out, brain.JUMP if jump else 0, t)
            mv = dict(out)
            f, s = mv[0x20], mv[0x24]
            ax, ay = f * math.cos(way) - s * math.sin(way), f * math.sin(way) + s * math.cos(way)
            vx, vy = vx + (ax * 7.0 - vx) * 0.25, vy + (ay * 7.0 - vy) * 0.25         # (a body has weight)
            x, y, t = x + vx / 30, y + vy / 30, t + 1 / 30
            self.b.trail = [*self.b.trail, (t, (x, y))][-60:]
        return x, flags

    def test_who_sprints_at_a_cliff_stays_up(self):
        x, flags = self.run_at_it([(0x20, 1.0), (0x24, 0.0), (0x38, 1)])
        self.assertLess(x, 10.0)
        self.assertGreater(x, 5.0, 'but goes near')

    def test_sideways_in_a_fight_too(self):
        self.b.yaw = -math.pi / 2                                     # looks along -y, slides along x
        x, _ = self.run_at_it([(0x20, 0.0), (0x24, 1.0)], way=-math.pi / 2)
        self.assertLess(x, 10.0)

    def test_no_hop_at_the_edge(self):
        _, flags = self.run_at_it([(0x20, 1.0), (0x24, 0.0)], jump=1)
        self.assertFalse(flags & brain.JUMP)

    def test_without_the_guard_they_go_over(self):
        self.addCleanup(setattr, brain, 'RAY_CLIFF', brain.RAY_CLIFF)
        brain.RAY_CLIFF = False
        self.assertGreater(self.run_at_it([(0x20, 1.0), (0x24, 0.0)])[0], 10.0)

    def test_a_way_that_leads_down_is_taken(self):
        self.b.path_used, self.b.navt_path = ('navt', 1e9), [(0.0, 0.0, 0.0), (12.0, 0.0, -3.0)]
        self.b.on_way = lambda me, way, now: True
        self.assertGreater(self.run_at_it([(0x20, 1.0), (0x24, 0.0)])[0], 10.0)

    def test_a_way_that_leads_elsewhere_is_no_leave_to_fall(self):
        self.b.path_used = ('navt', 1e9)
        self.b.navt_path = [(0.0, 4.0, 0.0), (0.0, 30.0, 0.0)]         # its way leads along y, the fight pushes it along x
        self.assertLess(self.run_at_it([(0x20, 1.0), (0x24, 0.0)])[0], 10.0)
        for way, on in ((math.pi / 2, True), (math.pi / 2 + 0.4, True), (0.0, False), (math.pi, False), (-math.pi / 2, False)):
            self.assertEqual(self.b.on_way((0.0, 0.0, 0.0), way, 100.0), on, way)


class RoundIt(unittest.TestCase):
    def test_a_way_is_found_round_a_place_somebody_fell_from(self):
        nav = brain.GameNav.__new__(brain.GameNav)
        square = lambda x, y: [(x, y, 0.0), (x + 2.0, y, 0.0), (x + 2.0, y + 2.0, 0.0), (x, y + 2.0, 0.0)]
        rooms = [(2 * a, 2 * b) for a in range(10) for b in range(5)]
        nav.nm = navmesh.NavMesh([navmesh.Tile('floor', [p for r in rooms for p in square(*r)], [tuple(range(4 * k, 4 * k + 4)) for k in range(len(rooms))])], 0)
        nav.NoRoute, nav.let_down_done, nav.areas = navmesh.NoRoute, set(), {}
        falls = edges.Falls()
        near = lambda way: min(math.dist((a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20), (10.0, 1.0)) for a, b in zip(way, way[1:]) for k in range(21))
        way = lambda: [(1.0, 1.0), *(nav.path((1.0, 1.0, 0.0), (19.0, 1.0, 0.0)))]
        with mock.patch.object(brain, 'FALLS', [falls]):
            self.assertLess(near(way()), 0.5)
            falls.edges.append((10.0, 1.0, 0.0))
            self.assertGreater(near(way()), 1.5)


if __name__ == '__main__':
    unittest.main()
