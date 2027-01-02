# SPDX-License-Identifier: GPL-2.0-or-later
"""Where the teams stand up on a map that nobody has played yet (lab/crucible-bots/bodylab/spawnmap.py): at the map's own places, each on its side. Without a game."""
import json
import math
import random
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

BODYLAB = Path(__file__).resolve().parents[1] / 'lab' / 'crucible-bots' / 'bodylab'
with mock.patch.object(sys, 'path', [str(BODYLAB), *sys.path]):
    import spawnmap

# a made-up map, 100 m long: two ends, the middle, and what a match has more
PLACES = {'dominion.zones[0]': [[50, 0, 1]], 'dominion.zones[1]': [[0, 0, 1]], 'dominion.zones[2]': [[-50, 0, 1]], 'singularity.flag_capture_zones[0]': [[50, 1, 1]],
          'singularity.flag_capture_zones[1]': [[-50, 1, 1]], 'salvage.relics[0]': [[40, 30, 1]], 'salvage.relics[1]': [[-40, 30, 1]],
          'special_ammo_manager.special_ammo[0]': [[44, 12, 1]], 'elimination.tiebreaker': [[0, 12, 1]]}
YOU = (46.0, 6.0, 1.0)


def team_of(i):
    return i % 2


class Sides(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        for name, value in (('HERE', str(self.folder)), ('FILE', str(self.folder / 'spawnmap.json'))):
            patch = mock.patch.object(spawnmap, name, value)
            patch.start()
            self.addCleanup(patch.stop)
        random.seed(1)

    def the_map(self, places=PLACES, spawns=(), floor=()):
        if places is not None:
            (self.folder / 'places-m.json').write_text(json.dumps(places), encoding='utf-8')
        (self.folder / 'spawnmap.json').write_text(json.dumps({'m': {'spawns': [[*s, 0] for s in spawns], 'floor': {f'{i},0': [*p, 9] for i, p in enumerate(floor)}}}), encoding='utf-8')
        return spawnmap.SpawnMap('m')

    def round_(self, m):
        """Everybody but you stands up, one after the other, in both orders."""
        at = {0: YOU}
        for i in random.sample(range(1, 6), 5):
            at[i] = tuple(m.choose(team_of(i), at, team_of))
        return at

    def test_each_team_stands_up_on_its_own_side(self):
        for _ in range(50):
            at = self.round_(self.the_map())
            for i in (1, 3, 5):
                self.assertGreater(math.dist(at[i], YOU), 40, at)
                self.assertGreater(min(math.dist(at[i], at[j]) for j in (0, 2, 4)), 30, at)

    def test_what_it_was_like_without_the_maps_places(self):
        """Only the few metres where you have been are known: both teams stand up there."""
        near = [(46 + x, 6 + y, 1) for x in (-6, 0, 6) for y in (-6, 0, 6)]
        at = self.round_(self.the_map(places=None, floor=near))
        self.assertLess(max(math.dist(at[i], YOU) for i in (1, 3, 5)), 10)

    def test_when_you_begin_at_the_other_end_the_sides_change(self):
        m = self.the_map()
        self.round_(m)
        m.home = {}                                            # brain.py: a round begins
        there = (-46.0, 6.0, 1.0)
        at = {0: there}
        for i in range(1, 6):
            at[i] = tuple(m.choose(team_of(i), at, team_of))
        self.assertTrue(all(at[i][0] > 30 for i in (1, 3, 5)) and all(at[i][0] < -30 for i in (2, 4)), at)

    def test_a_spawn_point_that_was_seen_takes_the_place_of_one_nearby(self):
        m = self.the_map(spawns=[(53, 4, 2)])
        self.assertIn([53, 4, 2], m.points())
        self.assertNotIn([50.0, 0.0, 1.0], m.points())
        self.assertIn([-50.0, 0.0, 1.0], m.points())

    def test_only_places_somebody_can_stand_at_on_a_side_and_each_once(self):
        self.assertEqual(sorted(self.the_map().places), sorted([[50, 0, 1], [-50, 0, 1], [40, 30, 1], [-40, 30, 1]]))

    def test_without_the_file_or_with_a_broken_one_it_is_as_before(self):
        self.assertEqual(self.the_map(places=None).places, [])
        (self.folder / 'places-m.json').write_text('{', encoding='utf-8')
        self.assertEqual(spawnmap.SpawnMap('m').points(), [])


    def test_not_beside_an_enemy_while_there_is_another_place(self):
        m = self.the_map()
        for _ in range(50):
            at = {0: (50.0, 2.0, 1.0), 2: (-40.0, 28.0, 1.0)}
            self.assertGreater(min(math.dist(m.choose(1, at, team_of), p) for p in at.values()), 20)

    def test_the_start_puts_each_side_together_and_the_other_far_away(self):
        for people in ({0: YOU}, {0: YOU, 1: (-45.0, 5.0, 1.0)}):
            bots = [i for i in range(6) if i not in people]
            at = {**people, **self.the_map().start(bots, people, team_of)}
            self.assertGreater(min(math.dist(at[i], at[j]) for i in at for j in at if team_of(i) != team_of(j)), 40, at)
        self.assertEqual(self.the_map(places={}).start([1, 2], {0: YOU}, team_of), {})

    def test_nobody_stands_up_where_an_enemy_sees_it(self):
        m = self.the_map()
        sees = lambda points, enemies: [p[1] < 10 for p in points]                       # all but the two Relics' places
        for _ in range(50):
            self.assertEqual(m.choose(1, {0: YOU, 1: (-45, 0, 1)}, team_of, sees), [-40, 30, 1])
        everywhere = lambda points, enemies: [True] * len(points)
        self.assertLess(m.choose(1, {0: YOU}, team_of, everywhere)[0], 0, 'seen from everywhere: its own side all the same')
        self.assertLess(m.choose(1, {0: YOU}, team_of, lambda p, e: ())[0], 0, 'the game did not answer')

    def test_a_side_full_of_enemies_is_left_for_the_other(self):
        m = self.the_map()
        m.home = {0: 0, 1: 1}
        ends = [p for p in m.points() if p in m.zones()[1]]
        at = {0: tuple(ends[0]), 2: tuple(ends[1])}
        self.assertGreater(min(math.dist(m.choose(1, at, team_of), e) for e in at.values()), 20)


if __name__ == '__main__':
    unittest.main()
