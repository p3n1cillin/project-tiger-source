# SPDX-License-Identifier: GPL-2.0-or-later
"""Patrol the Plaguelands (activity 424) on the project's own script runner (lab/script-runner): its scripts
compile, every row they name is in the content export (D1_BUNDLES_DIR, game data), a beacon starts a mission,
and one kill mission counts to its end and is paid once. Nothing here says it works in game."""
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

REPO = Path(__file__).resolve().parents[1]
RUNNER = REPO / 'lab' / 'script-runner'
sys.path.insert(0, str(RUNNER))
from d1script.natives import Object  # noqa: E402
from d1script.runtime import Runtime, fnv1  # noqa: E402

PATROL = 'plaguelands_patrol'      # activity 424, the Plaguelands
ROOT = REPO / 'ps4' / 'scripts' / '56578' / PATROL


class PatrolPlaguelands(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.export = Path(os.environ.get('D1_BUNDLES_DIR', '')) / f'{PATROL}.json'
        if not cls.export.is_file():
            raise unittest.SkipTest('needs D1_BUNDLES_DIR with plaguelands_patrol.json '
                                    '(a content export made from your own game files)')

    def host(self, out, root=ROOT):
        rt = Runtime()
        rt.out = out.append
        with mock.patch.dict(os.environ, D1S_OBJECTIVE_PROGRESS='1'):
            rt.handle({'type': 'hello', 'proto': 1, 'build': '56578', 'activity': PATROL,
                       'bundles_path': str(self.export), 'tick_hz': 10}, [str(root)])
            rt.handle({'type': 'start'}, [])
        return rt

    def test_the_scripts_compile_and_every_row_they_name_is_in_the_export(self):
        out = []
        rt = self.host(out)
        loaded = next(m for m in out if m['type'] == 'loaded')
        self.assertEqual(loaded['compile_errors'], [], loaded['notes'])
        self.assertFalse(loaded['stub'], 'the world has a script of its own')
        bad = sorted({u['name'] for u in rt.unresolved})
        self.assertEqual([n for n in bad if n.startswith('bundle_')], [],
                         'encounter bundles without scripts')
        self.assertEqual(bad, [], 'every row a script names, the export has')

    def test_a_beacon_starts_a_mission_that_counts_and_pays(self):
        out = []
        rt = self.host(out)
        bad = sorted({u['name'] for u in rt.unresolved})
        self.assertEqual(bad, [], 'every row a script names, the export has')
        beacons = [n for n in rt.natives.values()
                   if isinstance(n, Object) and 'patrol_terminal' in n.name and n.armed]
        self.assertTrue(beacons, 'the posts of the patrol have their terminals')

        def run(seconds, *said):
            for m in said:
                rt.handle(m, [])
            for _ in range(round(seconds * 10)):
                rt.handle({'type': 'tick', 'now': rt.now + 1}, [])
            self.assertEqual([m for m in out if m['type'] == 'error'], [])
            return out

        taken = run(5, {'type': 'interaction', 'names': [fnv1(beacons[0].name)]})
        self.assertIn('announce', [m['type'] for m in taken], 'the mission was taken')
        paid = [(m['reputation'], m['glimmer'], m['xp'], m['incident'])
                for m in run(6, *({'type': 'kill'} for _ in range(20)))
                if m['type'] == 'patrol_mission']
        self.assertEqual(paid, [(40, 250, 300, 0xb91e0757)], 'paid once, at its end')

    def test_a_missing_terminal_script_is_reported(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t) / PATROL
            shutil.copytree(ROOT, root)
            next(root.rglob('bundle_df0c8f3c.es')).unlink()
            rt = self.host([], root=root)
            self.assertEqual([u['name'] for u in rt.unresolved], ['bundle_df0c8f3c'])


if __name__ == '__main__':
    unittest.main()
