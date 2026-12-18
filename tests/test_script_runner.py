# SPDX-License-Identifier: GPL-2.0-or-later
"""lab/script-runner (d1script, the script sidecar without BullShcript): it reads every script in the repository, a
world folder overlays only its own files, and, with a content export (D1_BUNDLES_DIR, game data) and a port of
strike_starfish (D1_DEVILS_LAIR_SCRIPTS), Devil's Lair plays to its end against a simulated game. Nothing here says anything works in game."""
import os
import sys
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
RUNNER = REPO / 'lab' / 'script-runner'
sys.path.insert(0, str(RUNNER))
from d1script import lang as L  # noqa: E402
from d1script.runtime import SCRIPT_EXT, Runtime  # noqa: E402


class ScriptRunnerTests(unittest.TestCase):
    def test_every_script_in_the_repository_parses(self):
        files = [p for p in sorted((REPO / 'ps4' / 'scripts' / '56578').rglob('*')) if p.suffix in SCRIPT_EXT and p.is_file()]
        self.assertGreater(len(files), 1000, 'the project scripts')
        bad = []
        for p in files:
            try:
                L.parse(p.read_text(encoding='utf-8', errors='replace'), str(p))
            except L.ParseError as e:
                bad.append(f'{p.relative_to(REPO)}: {e}')
        self.assertEqual(bad, [])

    def test_a_world_folder_overlays_only_its_own_files(self):
        with tempfile.TemporaryDirectory() as t:
            base, over = Path(t) / 'base', Path(t) / 'over' / 'w'
            for d, names in ((base / 'w' / 'es' / 'w', ('a.es', 'b.es')), (over / 'es' / 'w', ('b.es',))):
                d.mkdir(parents=True)
                for n in names:
                    (d / n).write_text('# empty\n', encoding='utf-8')
            rt = Runtime(lambda m: None, lambda line: None)
            rt.load([str(over), str(base)], 'w', None)
            loaded = sorted(Path(m.path).relative_to(t).as_posix() for m in rt.all_mods)
        self.assertEqual(loaded, ['base/w/es/w/a.es', 'over/w/es/w/b.es'])

    def test_devils_lair_plays_to_its_end_against_a_simulated_game(self):
        bundles = os.environ.get('D1_BUNDLES_DIR')
        port = os.environ.get('D1_DEVILS_LAIR_SCRIPTS')
        export = Path(bundles) / 'cosmo_portal_1.json' if bundles else None
        if export is None or not export.is_file() or not port or not Path(port).is_dir():
            self.skipTest('needs D1_BUNDLES_DIR with cosmo_portal_1.json (a content export made from your own game files) '
                          'and D1_DEVILS_LAIR_SCRIPTS (the strike_starfish port made with port.py, kept outside the repository)')
        import simgame
        rt, events, _ = simgame.run([port], 'cosmo_portal_1', str(export))
        phases = [e[2] for e in events if e[1] == 'phase']
        self.assertIn('phase07', ' '.join(map(str, phases)), phases)
        self.assertIn('activity_complete', [e[1] for e in events])
        self.assertTrue(any(e[1] == 'dropped' for e in events), 'the Walker is dropped from its skiff')


if __name__ == '__main__':
    unittest.main()
