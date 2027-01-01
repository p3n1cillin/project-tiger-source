# SPDX-License-Identifier: GPL-2.0-or-later
"""How the bots come into a match (lab/crucible-bots/bodylab: matchbots.py, and match_join in brain.py): at once when it runs already, and once. Without a game."""
import contextlib
import io
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

BODYLAB = Path(__file__).resolve().parents[1] / 'lab' / 'crucible-bots' / 'bodylab'
with mock.patch.object(sys, 'path', [str(BODYLAB), *sys.path]):
    import brain
    import matchbots
    import session

NEW, PLAY = 'pvp_driver: \u2b50 crucible: host 0xd1a0000000000001 lifetime 0 -> 1', 'pvp_wire: crucible: play started: scoreboard sent again with the match clock (host Some(1))'


class Joining(unittest.TestCase):
    """The host reads the bots' lines a second after they are written, and says who is in."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder, self.now, self.ran = Path(folder.name), 0.0, []
        self.log, self.control = self.folder / 'activity-host.log', self.folder / 'control.txt'
        self.log.write_bytes(b'')

    def host(self, text):
        with open(self.log, 'ab') as f:
            f.write((text + '\n').encode())

    def join(self, n=5, play_at=None, takes=True):
        """Gives (the second at which the bodies are ordered, what the bots' program was started with)."""
        def sleep(s):
            self.now += s
            if play_at is not None and self.now >= play_at > self.now - s:
                self.host(PLAY)
            if self.control.exists() and self.now >= 1.0:
                for line in self.control.read_text().splitlines():
                    if takes:
                        self.host(f'pvp_wire: crucible: bot {line.split()[1]} joins host 0xd1a0000000000001 (fireteam {line.split()[2]})')
                self.control.unlink()

        def py(*a, env=None, timeout=None):
            self.ran.append((self.now, a[0], env))
            return 0, ''
        clock = types.SimpleNamespace(time=lambda: self.now, sleep=sleep, strftime=lambda f: '')
        lab = types.SimpleNamespace(run_folder=lambda: (str(self.folder), str(self.control)))
        with mock.patch.dict(sys.modules, lab=lab, session=session), mock.patch.multiple(matchbots, OUT=str(self.folder / 'out.txt'), py=py, time=clock), \
                contextlib.redirect_stdout(io.StringIO()):
            matchbots.crucible_join_and_run('w', 'w', n, False, {'CB_MODE': 'elimination'}, {})
        self.assertEqual([name for _, name, _ in self.ran], ['bodylab.py', 'brainsrun.py'])
        return self.ran[0][0], self.ran[1][2]

    def test_a_match_that_runs_already(self):
        self.host(NEW)
        self.host(PLAY)
        at, env = self.join()
        self.assertLess(at, 4.0, 'nobody waits for a match that has begun')
        self.assertEqual(env.get('CB_JOINED'), '1')

    def test_one_that_begins_when_they_are_in(self):
        self.host(NEW)
        at, env = self.join(play_at=9.0)
        self.assertTrue(12.0 <= at < 14.0, at)                      # (3 s after: bodies built before the play begins are gone with it)
        self.assertEqual(env.get('CB_JOINED'), '1')

    def test_the_match_before_does_not_count(self):
        for line in (NEW, PLAY, NEW):
            self.host(line)
        self.assertGreaterEqual(self.join(play_at=20.0)[0], 20.0)

    def test_the_host_did_not_take_them(self):
        """Then the bots' program tries again, as before."""
        self.host(NEW)
        self.host(PLAY)
        self.assertNotIn('CB_JOINED', self.join(takes=False)[1])

    def test_who_is_in_does_not_join_again(self):
        """In a round of Elimination that is coming in late, and counts as down."""
        with mock.patch.object(brain, '_control_file', lambda: str(self.control)), mock.patch.object(brain, 'PVE_ONLY', False):
            with mock.patch.dict(os.environ, CB_JOINED='1'):
                brain.match_join([1, 2], lambda m: None)
                self.assertFalse(self.control.exists())
                brain.match_join([1, 2], lambda m: None, raid=True)
                self.assertEqual(len(self.control.read_text().splitlines()), 2)
            with mock.patch.dict(os.environ, CB_JOINED=''):
                brain.match_join([1, 2], lambda m: None)
        self.assertEqual(len(self.control.read_text().splitlines()), 4)


if __name__ == '__main__':
    unittest.main()
