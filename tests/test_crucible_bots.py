# SPDX-License-Identifier: GPL-2.0-or-later
"""The crucible bots' pure parts (offline): the spawn map and the aim calibration. No game, no emulator."""
import json
import math
import random
import sys
import tempfile
import unittest
from pathlib import Path

BODYLAB = Path(__file__).parents[1] / 'lab/crucible-bots/bodylab'
sys.path.insert(0, str(BODYLAB))
import spawnmap  # noqa: E402


def team_of(i):
    return 0 if i == 0 else i % 2


class SpawnMapTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.old_file = spawnmap.FILE
        spawnmap.FILE = str(Path(self.tmp.name) / 'spawnmap.json')
        random.seed(1)

    def tearDown(self):
        spawnmap.FILE = self.old_file
        self.tmp.cleanup()

    def test_no_knowledge_no_choice(self):
        m = spawnmap.SpawnMap('t')
        self.assertIsNone(m.choose(0, {0: (0, 0, 0)}, team_of))

    def test_spawns_closer_than_4m_merge(self):
        m = spawnmap.SpawnMap('t')
        m.add_spawn((0, 0, 0), 0)
        m.add_spawn((3, 0, 0), 0)
        m.add_spawn((10, 0, 0), 0)
        self.assertEqual(len(m.spawns), 2)

    def test_choice_avoids_enemies(self):
        m = spawnmap.SpawnMap('t')
        for xyz in ((0, 0, 0), (40, 0, 0), (0, 40, 0), (40, 40, 0)):
            m.add_spawn(xyz, 0)
        enemies = {1: (1, 1, 0), 3: (2, 0, 0)}   # both odd: team 1, standing on the first spawn
        for _ in range(50):
            pt = m.choose(0, enemies, team_of)
            self.assertGreaterEqual(min(math.dist(pt, e) for e in enemies.values()), 12)

    def test_respawn_after_a_second_is_recorded_with_facing(self):
        m = spawnmap.SpawnMap('t')
        m.observe(0.0, {0: (5, 5, 0), 1: (30, 0, 0)}, team_of=team_of)
        m.observe(1.0, {0: None, 1: (30, 0, 0)}, team_of=team_of)
        m.observe(3.5, {0: (50, 50, 0), 1: (30, 0, 0)}, yaw0=1.25, team_of=team_of)
        self.assertEqual(m.spawns, [[50, 50, 0, 0]])
        self.assertEqual(m.log[-1]['yaw'], 1.25)
        self.assertEqual(m.log[-1]['enemies'], [[30, 0, 0]])

    def test_save_and_reload(self):
        m = spawnmap.SpawnMap('t')
        m.add_spawn((1, 2, 3), 1)
        m.save()
        self.assertEqual(spawnmap.SpawnMap('t').spawns, [[1, 2, 3, 1]])
        self.assertEqual(spawnmap.SpawnMap('other').spawns, [])


class AimCalTests(unittest.TestCase):
    def setUp(self):
        try:
            import brain  # actions.py loads ctypes.wintypes at import time
        except (ImportError, ValueError) as exc:
            self.skipTest(f'brain.py does not import here: {exc}')
        self.cal = brain.AimCal()
        self.cal.bind({})
        random.seed(2)

    def test_bands(self):
        self.assertEqual([self.cal.band(d) for d in (5, 15, 40)], ['near', 'mid', 'far'])

    def test_offset_that_hits_wins(self):
        good = self.cal.GRID[5]
        for off in self.cal.GRID:
            for _ in range(20):
                self.cal.shot(5, off)
        for _ in range(10):
            self.cal.hit(5, good)
        self.assertEqual(self.cal.best()['near'][0], f'{good:+.3f}')
        picks = [self.cal.pick(5) for _ in range(400)]
        self.assertGreater(picks.count(good), 200)   # exploits the winner, still explores (25%)



class PrivateMatchTests(unittest.TestCase):
    """The Private Match helpers' pure parts (matchbots.py, pmmap.py): no game, no emulator."""

    @classmethod
    def setUpClass(cls):
        sys.path.insert(0, str(BODYLAB.parent / 'lab'))
        import pmmap
        import matchbots
        cls.pmmap, cls.matchbots = pmmap, matchbots

    def test_a_clear_map_needs_three_copies_and_twice_the_runner_up(self):
        from collections import Counter
        clear = self.pmmap.clear
        self.assertEqual(clear(Counter({131: 8, 152: 1})), 131)
        self.assertIsNone(clear(Counter({131: 2})), 'two copies are not a choice')
        self.assertIsNone(clear(Counter({131: 7, 144: 4})), 'content holding the same pair can outvote the lobby')
        self.assertIsNone(clear(Counter()))

    def test_limits_read_the_option_lists_by_index(self):
        table = [[0.0]] * 24
        table[1] = [2500.0, 5000.0, 10000.0, 15000.0, 20000.0, 30000.0]
        table[18] = [300.0, 420.0, 600.0, 720.0, 900.0, 1800.0]
        self.assertEqual(self.pmmap.limits([(1, 4), (18, 3), (21, 0)], table), (20000.0, 720))
        self.assertEqual(self.pmmap.limits([(99, 0)], table), (None, None), 'an option past the table is unknown')

    def test_the_activity_table_names_the_maps(self):
        # pmmap.table() needs no private input: without the mod's generated table it reads the committed
        # ps4/fixtures/56578/worlds/activities.tsv, so this runs (and passes) on CI.
        t = self.pmmap.table()
        maps = {i: r for i, r in t.items() if r[2].startswith('pvp_')}
        self.assertTrue(maps, 'the world table has Crucible maps')
        self.assertTrue(all(r[0] for r in maps.values()), 'every map row has its hash')

    def test_a_launched_playlist_finds_its_mode(self):
        d = json.load(open(self.matchbots.CRUCIBLE, encoding='utf-8'))
        for pl in d['playlists'][:20]:
            mode = self.matchbots.mode_for(pl['hash'])
            self.assertIsNotNone(mode, pl['name'])
            self.assertGreater(int(mode['max_players']), 0)
        self.assertIsNone(self.matchbots.mode_for(0x12345678), 'an unknown hash is not a Crucible playlist')


if __name__ == '__main__':
    unittest.main()
