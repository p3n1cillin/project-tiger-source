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
        self.pushed = []  # the content of each profile-push.bin the responder would have taken
        self.extras = []  # the .item and .soid beside each (None when absent)
        self.published = []

    def sleep(self, _seconds):
        for path, sink in ((self.control, self.taken),):
            if path.exists():
                sink.append(path.read_text().splitlines()); path.unlink()
        push = self.run_dir / 'profile-push.bin'
        if push.exists():
            self.pushed.append(push.read_bytes()); push.unlink()
            item, soid = push.with_suffix('.item'), push.with_suffix('.soid')
            self.extras.append((item.read_bytes().decode() if item.exists() else None,
                                soid.read_text().strip() if soid.exists() else None))
        ah = self.run_dir / 'ah-control.txt'
        if ah.exists():
            self.published.append(ah.read_text().strip()); ah.unlink()

    def watcher(self, store, control=None):
        """store True/False pins the mode; None reads it from the set's files as the hosted run does."""
        calls = iter([True, False])  # the host is up for the first poll, gone for the second
        return watch.Watcher(str(self.run_dir), str(self.logs), str(self.fx), 1, store=store,
                             control=str(self.control) if control else '', sleep=self.sleep,
                             alive=lambda: next(calls, False), taken_wait=3, poll=0, settle=0)

    def settings(self, env=None):
        return watch.store_settings(str(self.run_dir), str(self.logs), env or {})

    def quick_cue(self):
        (self.logs / 'activity-host.log').write_text('activity 0x6e0dae89 complete\n')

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

    def test_another_missions_slice_sets_are_not_its_cues(self):
        follow = 'activity follow: the client launched activity hash 0x{:08x} = index {}; publishing it instead of 416'
        log = self.logs / 'activity-host.log'
        log.write_text('\n'.join([follow.format(0xdd37b123, 182)] + CUES) + '\n')
        self.assertEqual(self.watcher(True, control=True).run_loop(), 0)
        self.assertEqual((self.taken, self.published), ([], []))
        log.write_text('\n'.join([follow.format(0xdd37b123, 182)] + CUES + [follow.format(0x6e0dae89, 164)] + CUES) + '\n')
        self.assertEqual(self.watcher(True, control=True).run_loop(), 0)
        self.assertEqual(self.taken[0], ['activity 164', 'xp 0'])
        self.assertEqual(len(self.published), 2)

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

    def test_decoy_store_knobs_do_not_turn_the_store_on_but_d1_store_does(self):
        env = self.logs / 'server-environment.txt'
        decoys = 'D1_STORE_DIR=/srv/store\nD1_STORE_PLAYER=local\nD1_STORE_SEED_COMPLETED=164\nD1_STORE_SAVE_SECS=300\n'
        env.write_text(decoys)
        self.assertEqual(self.settings(), (True, False, ''))
        env.write_text(decoys + 'D1_STORE=1\nD1_STORE_CONTROL=/x/control.txt\n')
        self.assertEqual(self.settings(), (True, True, '/x/control.txt'))
        self.assertEqual(self.settings({'D1_STORE': '0'}), (True, True, '/x/control.txt'))  # any source on wins
        env.write_text('D1_STORE=0\n')
        self.assertEqual(self.settings({'D1_STORE': '0'}), (True, False, ''))

    def test_store_env_in_the_run_folder_alone_turns_the_store_on(self):
        (self.run_dir / 'store.env').write_text(f'D1_STORE=1\nD1_STORE_CONTROL={self.control}\n')
        self.assertEqual(self.settings(), (True, True, str(self.control)))
        (self.run_dir / 'store.env').unlink()
        (self.run_dir / 'server-environment.txt').write_text('D1_STORE=1\n')
        self.assertEqual(self.settings(), (True, True, ''))
        (self.run_dir / 'store.env').write_text(f'D1_STORE=1\nD1_STORE_CONTROL={self.control}\n')
        self.assertEqual(self.watcher(None).run_loop(), 0)
        self.assertEqual(self.taken, [['activity 164', 'xp 0'], ['xp 900'], ['complete 164', 'give 2390487995']])
        self.assertEqual(self.pushed, [])

    def test_no_readable_settings_pushes_no_profile_and_still_publishes(self):
        self.assertEqual(self.settings(), (False, False, ''))
        self.assertEqual(self.watcher(None).run_loop(), 0)
        self.assertEqual((self.taken, self.pushed), ([], []))
        self.assertFalse((self.run_dir / 'profile-push.bin').exists())
        self.assertIn('cannot tell whether the store is on; no profile pushed', self.log())
        self.assertEqual(len(self.published), 2)

    def test_a_readable_file_saying_the_store_is_off_pushes_the_fixtures(self):
        (self.logs / 'server-environment.txt').write_text('D1_STORE_DIR=/srv/store\n')
        self.assertEqual(self.watcher(None).run_loop(), 0)
        self.assertEqual(len(self.pushed), 3)

    def test_the_quick_cue_store_off_pushes_the_rifle_then_the_owned_profile_then_the_lists(self):
        self.quick_cue()
        self.assertEqual(self.watcher(False).run_loop(), 0)
        self.assertEqual([b.decode() for b in self.pushed], ['characters/grants/profile-tutorial-th.bin',
                                                             'postgame/arcadia-profile-xp900-owned.draft.bin'])
        self.assertEqual(self.extras, [('characters/grants/khvostov-3598.bin', 'd100000000000401'),
                                       ('postgame/arcadia-3517-inventory.draft.bin', 'd1000000000003f1')])
        self.assertEqual(len(self.published), 2)
        self.assertTrue(self.published[0].endswith('scoreboard-arcadia-ratio30.draft.txt'))
        self.assertTrue(self.published[1].endswith('agr-postgame-phase7.draft.txt'))

    def test_the_quick_cue_store_on_writes_no_profile_file(self):
        self.quick_cue()
        self.assertEqual(self.watcher(True, control=True).run_loop(), 0)
        self.assertEqual(self.taken, [['complete 164', 'give 2390487995']])
        self.assertEqual((self.pushed, self.extras), ([], []))
        self.assertIn('Breach rifle grant is skipped', self.log())
        self.assertEqual(len(self.published), 2)

    def test_a_missing_fixture_stops_the_store_off_watcher(self):
        (self.fx / 'postgame' / 'profile-active164-xp0.draft.bin').unlink()
        self.assertEqual(self.watcher(False).run_loop(), 3)
        self.assertIn('MISSING xp0', self.log())


if __name__ == '__main__':
    unittest.main()
