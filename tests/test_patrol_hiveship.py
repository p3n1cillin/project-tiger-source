# SPDX-License-Identifier: GPL-2.0-or-later
"""Patrol the Dreadnaught (hiveship_patrols_1) in the Python runner (lab/script-runner): the world's own host
serves its beacons' terminals (the three bundles of slice set 8), and a kill mission counts to its end and is
paid. The rows are the real content export (D1_BUNDLES_DIR, made from your own game files): skip when it is
absent."""
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
RUNNER = REPO / 'lab' / 'script-runner'
sys.path.insert(0, str(RUNNER))
from d1script.runtime import Runtime  # noqa: E402

WORLD = 'hiveship_patrols_1'
SCRIPTS = REPO / 'ps4' / 'scripts' / '56578' / WORLD
ROOT_BUNDLE = 0x78708B21      # the activity bundle the root's rows are on
TERMINALS = (0x5F241E51, 0x1E3D5BDF, 0xD4F4A38A)   # the beacon bundles (slice set 8: all of them)


class PatrolHiveship(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        d = os.environ.get('D1_BUNDLES_DIR')
        p = Path(d) / f'{WORLD}.json' if d else None
        if p is None or not p.is_file():
            raise unittest.SkipTest('needs D1_BUNDLES_DIR with hiveship_patrols_1.json '
                                    '(a content export made from your own game files)')
        cls.export = p

    def open(self, bundles_path=None):
        rt, out = Runtime(), []
        rt.out = out.append
        rt.handle({'type': 'hello', 'proto': 1, 'build': '56578', 'activity': WORLD, 'tick_hz': 10,
                   'bundles_path': bundles_path or str(self.export)}, [str(SCRIPTS)])
        rt.handle({'type': 'start'}, [])
        return rt, out

    def ident(self, bundle, type_index):
        """The real identifier the export gives the row, as the host reports a use by (tools/objectids.py)."""
        ids = self.export.with_suffix('.ids.json')
        if not ids.is_file():
            self.skipTest(f'needs {ids.name} beside the export (tools/objectids.py, made from your own game files)')
        for h, rows in json.loads(ids.read_text(encoding='utf-8')).items():
            if [bundle, type_index] in [r for r in rows if len(r) == 2]:
                return int(h, 16)
        self.skipTest(f'the export names no identifier for the terminal row {bundle:#x}/{type_index}')

    def play(self, rt, out, seconds, *said):
        out.clear()
        for m in said:
            rt.handle(m, [])
        for i in range(round(seconds * 10)):
            rt.handle({'type': 'tick', 'now': rt.now + 1}, [])
        self.assertEqual([m for m in out if m['type'] == 'error'], [], 'no error')
        return [m for m in out if m['type'] in ('announce', 'patrol_mission')]

    def terminal_use(self, rt, bundle, terminal):
        _, index = rt.rows[bundle][f'{terminal}._terminal']
        return self.ident(bundle, index)

    def test_the_world_compiles_and_names_rows_the_export_has(self):
        rt, out = self.open()
        loaded = [m for m in out if m['type'] == 'loaded'][0]
        self.assertEqual(loaded['compile_errors'], [], 'no parse error')
        self.assertFalse([n for n in loaded['notes'] if n.startswith('no script starts activity')],
                         'the root of the world is found')
        self.assertEqual(rt.unresolved, [], 'nothing unresolved')
        for h in TERMINALS:
            self.assertIn(h, rt.bundle_insts, 'a script for the beacon bundle')
        for name in ('patrol_kill_any._player_objective', 'patrol_loot_hive_all_armor_a._player_objective',
                     'patrol_scan_breach._player_objective', 'patrol_vip_block_knight._player_objective'):
            self.assertIn(name, rt.rows.get(ROOT_BUNDLE, {}), 'the export has the row the script names')

    def test_a_beacon_starts_a_mission(self):
        rt, out = self.open()
        use = self.terminal_use(rt, 0x1E3D5BDF, 'patrol_terminal_1')   # its first turn is patrol_kill_any
        self.play(rt, out, 1)
        got = self.play(rt, out, 4, {'type': 'interaction', 'names': [use], 'class': 1})
        self.assertEqual([m['name_hash'] for m in got if m['type'] == 'announce'],
                         [h for h in range(0xB3042D14, 0xB3042D18) if h in [m['name_hash'] for m in got]],
                         'the kill mission says one of its four incidents')

    def test_a_kill_mission_counts_to_its_end_and_is_paid_once(self):
        rt, out = self.open()
        use = self.terminal_use(rt, 0x1E3D5BDF, 'patrol_terminal_1')
        self.play(rt, out, 1, {'type': 'interaction', 'names': [use], 'class': 1})
        self.play(rt, out, 4)
        bundle, row = rt.rows[ROOT_BUNDLE]['patrol_kill_any._player_objective']
        obj = rt.natives[(bundle, *row)]
        self.assertEqual(obj.progress, [0, 20], 'the objective counts 20 enemies')
        self.play(rt, out, 1, {'type': 'kill', 'count': 10})
        self.assertEqual(obj.progress, [10, 20])
        self.play(rt, out, 1, {'type': 'kill', 'count': 5})
        self.assertEqual(obj.progress, [10, 20], 'not before all 20 are dead')
        paid = [(m['reputation'], m['glimmer'], m['xp'], m['incident'])
                for m in self.play(rt, out, 12, {'type': 'kill', 'count': 10}) if m['type'] == 'patrol_mission']
        self.assertEqual(paid, [(40, 250, 300, 0xB91E0757)], 'paid once')
        self.assertEqual(obj.stage, 3, 'shown as complete')

    def test_a_taken_out_terminal_bundle_leaves_the_scripts_unresolved(self):
        doc = json.loads(self.export.read_text(encoding='utf-8'))
        doc['bundles'] = [b for b in doc['bundles'] if b['bundle'] != TERMINALS[0]]
        with tempfile.TemporaryDirectory() as t:
            p = Path(t) / f'{WORLD}.json'
            p.write_text(json.dumps(doc), encoding='utf-8')
            rt, out = self.open(str(p))
            self.assertTrue([u for u in rt.unresolved if u.get('bundle') == f'{TERMINALS[0]:#010x}'],
                            'the terminals of that beacon have no rows')


if __name__ == '__main__':
    unittest.main()
