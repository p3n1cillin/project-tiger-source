# SPDX-License-Identifier: GPL-2.0-or-later
"""Where no way leads (lab/crucible-bots/bodylab: navmesh.Budget, brain.GameNav.path, lost and nearest), and what a bot does then. Offline, on made-up maps.

Seen in The Devils' Lair (56578, 27 Dec): one search for a way that there is not took 24 s, and all bots stood still."""
import json
import math
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

BODYLAB = Path(__file__).resolve().parents[1] / 'lab' / 'crucible-bots' / 'bodylab'
with mock.patch.object(sys, 'path', [str(BODYLAB), str(BODYLAB.parent / 'lab'), *sys.path]):
    import brain
    import navmesh


def game_nav(rooms, size=2.0):
    """A walking map of rooms (x0, y0, x1, y1, z), each in squares, none joined to another."""
    verts, polys = [], []
    for x0, y0, x1, y1, z in rooms:
        at = {}
        nx, ny = int((x1 - x0) / size), int((y1 - y0) / size)
        for a in range(nx + 1):
            for b in range(ny + 1):
                at[a, b] = len(verts)
                verts.append((x0 + a * size, y0 + b * size, z))
        polys += [(at[a, b], at[a + 1, b], at[a + 1, b + 1], at[a, b + 1]) for a in range(nx) for b in range(ny)]
    with tempfile.TemporaryDirectory() as tmp:
        Path(tmp, 'm.json').write_text(json.dumps({'tiles': [{'tag': '1', 'layers': [{'verts': verts, 'polys': polys}]}], 'bridge': 0}), encoding='utf-8')
        return brain.GameNav(str(Path(tmp, 'm.json')))


class TwoParts(unittest.TestCase):
    """Two halls of 40 by 60 m with twelve metres of nothing between them."""
    HALLS = [(0, 0, 40, 60, 0.0), (52, 0, 92, 60, 0.0)]
    HERE, THERE = (10.0, 30.0, 0.0), (80.0, 30.0, 0.0)

    def setUp(self):
        self.now = 1000.0
        p = mock.patch.object(brain, 'time', types.SimpleNamespace(time=lambda: self.now))
        p.start()
        self.addCleanup(p.stop)
        self.nav = game_nav(self.HALLS)
        self.asked = 0
        real = self.nav.nm.route

        def route(*a, **more):
            self.asked += 1
            return real(*a, **more)
        self.nav.nm.route = route

    def test_nobody_looks_twice_for_what_is_not_there(self):
        self.assertIsNone(self.nav.path(self.HERE, self.THERE))
        n = self.asked
        for k in range(50):                                       # eleven bots, a second and a half
            self.now += 0.03
            self.assertIsNone(self.nav.path((self.HERE[0] + 0.3 * k, 30.0, 0.0), self.THERE))
        self.assertEqual(self.asked, n)
        self.assertTrue(self.nav.lost(self.HERE, self.THERE))
        self.assertFalse(self.nav.lost(self.HERE, (30.0, 30.0, 0.0)))
        self.assertIsNotNone(self.nav.path(self.HERE, (30.0, 30.0, 0.0)), 'the rest of the hall is another matter')
        self.now += brain.NO_WAY_S
        self.assertIsNone(self.nav.path(self.HERE, self.THERE))
        self.assertGreater(self.asked, n + 1, 'after a while somebody looks again')

    def test_a_new_way_is_known_at_once(self):
        self.assertIsNone(self.nav.path(self.HERE, self.THERE))
        self.nav.leap_link((38.0, 30.0, 0.0), (54.0, 30.0, 0.0))
        self.assertIsNotNone(self.nav.path(self.HERE, self.THERE))
        self.assertFalse(self.nav.lost(self.HERE, self.THERE))

    def test_as_near_as_one_gets(self):
        self.nav.path(self.HERE, self.THERE)
        way = self.nav.nearest(self.HERE, self.THERE)
        self.assertLess(math.dist(way[-1][:2], (39.0, 30.0)), 2.0)
        self.assertIsNone(self.nav.nearest((38.0, 30.0, 0.0), self.THERE), 'and who is there is there')

    def test_a_search_has_an_end(self):
        nav = game_nav([(0, 0, 200, 200, 0.0)])
        self.assertGreater(len(nav.path((5, 5, 0), (195, 195, 0))), 1)
        with mock.patch.object(brain, 'PLAN_NODES', 60):
            self.assertIsNone(nav.path((5, 195, 0), (195, 5, 0)))
            self.assertFalse(nav.lost((5, 195, 0), (195, 5, 0)), 'nobody knows that there is none')
            at, legs = (5, 195, 0), 0
            while at != (195, 5, 0) and legs < 30:                # a part of the way, and from there on
                self.now, legs = self.now + brain.NO_WAY_AGAIN_S, legs + 1
                way = nav.path(at, (195, 5, 0)) or nav.nearest(at, (195, 5, 0))
                self.assertLess(math.dist(way[-1][:2], (195, 5)), math.dist(at[:2], (195, 5)))
                at = tuple(way[-1])
        self.assertEqual(at, (195, 5, 0))
        clock = iter([0.0] + [9.0] * 99)
        self.assertFalse(navmesh.Budget(257, 1.0, lambda: next(clock)).spend(), 'time runs out as well')

    def test_ledges_are_looked_at_piece_by_piece(self):
        """A stair of ledges, each a step off the edge of the last: what that costs in one go has an end, and the way down is found all the same."""
        nav = game_nav([(6 * k, 0, 6 * k + 4, 60, -1.5 * k) for k in range(5)])
        looked, real = [], nav._edges_down
        nav._edges_down = lambda isl, *more: looked.append(isl) or real(isl, *more)
        way, goes = None, 0
        with mock.patch.object(brain, 'LET_DOWN_MOST', 100.0):
            while way is None and goes < 20:
                before, goes, self.now = len(looked), goes + 1, self.now + brain.NO_WAY_AGAIN_S
                way = nav.path((1, 30, 0), (25, 30, -6))
                self.assertLessEqual(len(looked) - before, 2, 'each of them has 128 m of edge, and the way is looked for twice')
        self.assertGreater(goes, 1)
        self.assertLess(math.dist(way[-1], (25, 30, -6)), 1.0)

    def test_places_no_way_leads_from_are_not_asked_about(self):
        """Whoever comes back beside you is put where a way leads to you: that is looked for from up to twelve places, and only one of these halls has any."""
        nav = game_nav([(0, 0, 12, 12, 0.0), (13, 0, 25, 12, 0.0)])
        nav.let_down = lambda at: self.fail(f'somebody asked for a way from {at}')
        for _ in range(20):
            self.assertLess(nav.near_spot((11, 6, 0), 1.0, 8.0)[0], 12.0)


class InTheBrain(TwoParts):
    def test_a_bot_goes_as_near_as_it_gets(self):
        """It had no path before, and walked straight on into what is between."""
        bot = brain.Brain.__new__(brain.Brain)
        bot.i = 1
        with mock.patch.object(brain, 'NAV', self.nav), mock.patch.object(brain, 'POSES', {}):
            way, there = bot.way_to(self.HERE, self.THERE)
            self.assertFalse(there)
            self.assertTrue(36.0 < way[-1][0] < 40.0, way)
            self.assertEqual(bot.way_to((39.0, 30.0, 0.0), self.THERE), (None, False), 'nearer it does not get')
            way, there = bot.way_to(self.HERE, (30.0, 30.0, 0.0))
            self.assertTrue(there and way)


for name in [n for n in dir(TwoParts) if n.startswith('test_')]:        # (that class is only the setting here)
    setattr(InTheBrain, name, None)


if __name__ == '__main__':
    unittest.main()
