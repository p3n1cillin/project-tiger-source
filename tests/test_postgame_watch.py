# SPDX-License-Identifier: GPL-2.0-or-later
"""tools/ps4_setup/d1-postgame-watch.py offline: a fake run folder, a hand-written activity-host.log, no game,
no relay, no private inputs. The watcher's sleeps are injected, and the fake sleep plays the other side (the
store taking its control file, the responder taking a profile push), so the tests run in well under a second.
"""
import importlib.util
from pathlib import Path
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]
SCRIPT = REPO / 'tools' / 'ps4_setup' / 'd1-postgame-watch.py'

spec = importlib.util.spec_from_file_location('d1_postgame_watch', SCRIPT)
watch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(watch)

CUES = [
    'client is now in slice set 96 (the Divide)',
    'client is now in slice set 104 (Dock 13)',
    'the cohort is exactly zero',
    'mission step 1 at 10', 'mission step 2 at 11', 'mission step 3 at 12', 'mission step 4 at 13',
]


class Watch(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        t = Path(self._tmp.name)
        self.run_dir, self.logs, self.fx = t / 'run', t / 'logs', t / 'fx'
        for d in (self.run_dir, self.logs, self.fx / 'postgame', self.fx / 'characters' / 'grants', self.fx / 'mission'):
            d.mkdir(parents=True)
        for rel in ('postgame/profile-active164-xp0.draft.bin', 'postgame/profile-active164-xp900.draft.bin',
                    'postgame/arcadia-profile-xp900-owned.draft.bin', 'postgame/arcadia-3517-inventory.draft.bin',
                    'postgame/agr-postgame-scoreboard-arcadia-ratio30.draft.txt', 'mission/agr-postgame-phase7.draft.txt',
                    'characters/grants/khvostov-3598.bin', 'characters/grants/profile-tutorial-th.bin'):
            (self.fx / rel).write_bytes(rel.encode())
        (self.logs / 'activity-host.log').write_text('\n'.join(CUES) + '\n')
        self.control = t / 'store-control.txt'
        self.taken = []   # what the store would have read, batch by batch
        self.pushed = []  # (name, content) of each profile-push.bin the responder would have taken
        self.published = []

    def sleep(self, _seconds):
        for path, sink in ((self.control, self.taken),):
            if path.exists():
                sink.append(path.read_text().splitlines()); path.unlink()
        push = self.run_dir / 'profile-push.bin'
        if push.exists():
            self.pushed.append(push.read_bytes()); push.unlink()
        ah = self.run_dir / 'ah-control.txt'
        if ah.exists():
            self.published.append(ah.read_text().strip()); ah.unlink()

    def watcher(self, store, control=None):
        calls = iter([True, False])  # the host is up for the first poll, gone for the second
        w = watch.Watcher(str(self.run_dir), str(self.logs), str(self.fx), 1, store=store,
                          control=str(self.control) if control else '', sleep=self.sleep,
                          alive=lambda: next(calls, False), taken_wait=3, poll=0, settle=0)
        return w

    def log(self):
        return (self.logs / 'postgame-watch.log').read_text()

    def test_store_on_sends_the_states_through_the_control_file_and_never_pushes_a_profile(self):
        self.assertEqual(self.watcher(True, control=True).run_loop(), 0)
        self.assertEqual(self.taken, [['activity 164', 'xp 0'], ['xp 900'], ['complete 164', 'give 2390487995']])
        self.assertEqual(self.pushed, [])
        self.assertFalse((self.run_dir / 'profile-push.bin').exists())
        self.assertFalse((self.run_dir / 'profile-push.item').exists())
        self.assertEqual(len(self.published), 2)  # scoreboard, then phase 7, as before
        self.assertIn('STORE MODE', self.log())
        self.assertIn('store control (activity 164, XP 0): activity 164; xp 0', self.log())

    def test_store_off_copies_the_fixture_profiles_as_before(self):
        self.assertEqual(self.watcher(False).run_loop(), 0)
        names = [b.decode() for b in self.pushed]
        self.assertEqual(names, ['postgame/profile-active164-xp0.draft.bin', 'postgame/profile-active164-xp900.draft.bin',
                                 'postgame/arcadia-profile-xp900-owned.draft.bin'])
        self.assertEqual(self.taken, [])
        self.assertEqual((self.run_dir / 'profile-push.soid').read_text(), 'd1000000000003f1\n')
        self.assertEqual(len(self.published), 2)
        self.assertIn('PUSH MODE', self.log())

    def test_store_on_without_a_control_file_touches_no_profile(self):
        self.assertEqual(self.watcher(True).run_loop(), 0)
        self.assertEqual((self.taken, self.pushed), ([], []))
        self.assertIn('no D1_STORE_CONTROL', self.log())
        self.assertEqual(len(self.published), 2)

    def test_the_mode_comes_from_the_env_var_before_the_recorded_environment(self):
        (self.logs / 'server-environment.txt').write_text('D1_STORE=1\nD1_STORE_CONTROL=/x/control.txt\n')
        self.assertEqual(watch.store_settings(str(self.logs), {}), (True, '/x/control.txt'))
        self.assertEqual(watch.store_settings(str(self.logs), {'D1_STORE': '0'}), (False, '/x/control.txt'))
        (self.logs / 'server-environment.txt').write_text('D1_STORE=0\n')
        self.assertEqual(watch.store_settings(str(self.logs), {}), (False, ''))

    def test_a_missing_fixture_stops_the_store_off_watcher(self):
        (self.fx / 'postgame' / 'profile-active164-xp0.draft.bin').unlink()
        self.assertEqual(self.watcher(False).run_loop(), 3)
        self.assertIn('MISSING xp0', self.log())


if __name__ == '__main__':
    unittest.main()
