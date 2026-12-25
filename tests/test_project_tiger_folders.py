# SPDX-License-Identifier: GPL-2.0-or-later
# Copyright 2026 Project Tiger contributors
"""The folders under their new names (offline, temporary folders only): the Python and PowerShell resolvers, the Unix move
(linux/d1-folders.sh), and that the launchers move before they read. The Windows move is tools/launcher/tests/folders_tests.cpp."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools' / 'ps4_setup'))
import d1paths  # noqa: E402

FOLDERS = ROOT / 'linux' / 'd1-folders.sh'
PWSH = shutil.which('pwsh')
BASH = None if os.name == 'nt' else shutil.which('bash')     # Git Bash's ln copies: the script moves nothing there
# which of (old, new) exist -> which one is used
CASES = ((False, False, 'new'), (True, False, 'old'), (False, True, 'new'), (True, True, 'new'))


class Resolvers(unittest.TestCase):
    def layouts(self):
        with self.subTest('a file at the new name'), tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / 'd1reimagined').mkdir()
            (Path(tmp) / 'ProjectTiger').write_text('not a folder')
            yield Path(tmp), Path(tmp) / 'd1reimagined'
        for old, new, used in CASES:
            with self.subTest(old=old, new=new), tempfile.TemporaryDirectory(prefix='d1 Jos\u00e9 ') as tmp:
                names = {'old': Path(tmp) / 'd1reimagined', 'new': Path(tmp) / 'ProjectTiger'}
                for key, there in (('old', old), ('new', new)):
                    if there:
                        names[key].mkdir()
                yield Path(tmp), names[used]

    def test_python(self):
        for base, want in self.layouts():
            self.assertEqual(d1paths.user_folder(base), want)

    @unittest.skipUnless(PWSH, 'pwsh is not installed')
    def test_powershell(self):
        for base, want in self.layouts():
            r = subprocess.run([PWSH, '-NoProfile', '-Command', '[Console]::OutputEncoding = [Text.Encoding]::UTF8; . $env:D1_TEST_PATHS; Get-D1UserFolder $env:D1_TEST_BASE'],
                               env={**os.environ, 'D1_TEST_PATHS': str(ROOT / 'tools' / 'ps4_setup' / 'D1Paths.ps1'), 'D1_TEST_BASE': str(base)},
                               capture_output=True, text=True, encoding='utf-8', stdin=subprocess.DEVNULL, timeout=60)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual(Path(r.stdout.strip()).name, want.name)


@unittest.skipUnless(BASH, 'needs a Unix bash (Linux, macOS or WSL)')
class UnixMove(unittest.TestCase):
    # old name -> new name, below the home folder; each holds one file
    PAIRS = {'.config/d1reimagined': '.config/ProjectTiger', '.local/share/D1Reimagined': '.local/share/ProjectTiger/data',
             '.local/share/d1reimagined': '.local/share/ProjectTiger/launcher', '.d1reimagined': '.project-tiger'}
    MAC = {'Library/Application Support/D1Reimagined': 'Library/Application Support/ProjectTiger/data'}

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name) / 'a player Jos\u00e9'
        self.home.mkdir()
        self.pairs = dict(self.PAIRS)
        if sys.platform == 'darwin':
            del self.pairs['.local/share/D1Reimagined']
            self.pairs.update(self.MAC)

    def put(self, names):
        for name in names:
            (self.home / name / 'sub').mkdir(parents=True)
            (self.home / name / 'sub' / 'file').write_text(name)

    def run_sh(self, code='d1_move_old_folders', env=None):
        r = subprocess.run([BASH, '-c', f'set -euo pipefail; . "$1"; {code}', 'test', str(FOLDERS)], capture_output=True, text=True,
                           env={'HOME': str(self.home), 'PATH': os.environ['PATH'], **(env or {})}, stdin=subprocess.DEVNULL, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r

    def log(self):
        found = list(self.home.glob('.local/share/*/launcher-events.log')) + list(self.home.glob('.local/share/*/launcher/launcher-events.log'))
        return found[0].read_text().splitlines() if found else []

    def snapshot(self):
        return sorted((str(p.relative_to(self.home)), p.is_symlink()) for p in self.home.rglob('*'))

    def linked(self, pairs):
        for old, new in pairs.items():
            with self.subTest(old=old):
                self.assertTrue((self.home / old).is_symlink() and (self.home / new).is_dir())
                (self.home / new / 'probe').write_text(old)
                self.assertEqual((self.home / old / 'probe').read_text(), old)

    def test_a_fresh_player_gets_the_new_names_linked_from_the_old_ones(self):
        self.run_sh()
        self.linked(self.pairs)
        r = self.run_sh('d1_folder "$HOME/new" "$HOME/old"')
        self.assertEqual(r.stdout.strip(), f'{self.home}/new')

    def test_old_folders_move_and_old_paths_still_open_the_same_files(self):
        self.put(self.pairs)
        self.run_sh()
        for old, new in self.pairs.items():
            with self.subTest(old=old):
                self.assertTrue((self.home / old).is_symlink())
                self.assertFalse((self.home / new).is_symlink())
                self.assertEqual((self.home / new / 'sub' / 'file').read_text(), old)
                self.assertEqual((self.home / old / 'sub' / 'file').read_text(), old)
        after, log = self.snapshot(), self.log()
        self.assertEqual(sum('left a link' in line for line in log), len(self.pairs))
        self.run_sh()                                        # twice: the same
        self.assertEqual((self.snapshot(), self.log()), (after, log))

    def test_a_move_cut_short_before_the_link_is_finished(self):
        self.put(self.pairs.values())                        # renamed, no link yet
        self.run_sh()
        self.linked(self.pairs)
        for old, new in self.pairs.items():
            self.assertEqual((self.home / old / 'sub' / 'file').read_text(), new)

    def test_a_new_name_that_cannot_be_opened_leaves_the_old_one_in_use(self):
        self.put(['.config/d1reimagined', '.d1reimagined'])
        (self.home / '.config/ProjectTiger').write_text('a file')
        (self.home / '.project-tiger').symlink_to(self.home / 'gone')
        self.run_sh()
        for old, new in (('.config/d1reimagined', '.config/ProjectTiger'), ('.d1reimagined', '.project-tiger')):
            self.assertFalse((self.home / old).is_symlink())
            self.assertEqual(self.run_sh(f'd1_folder "$HOME/{new}" "$HOME/{old}"').stdout.strip(), f'{self.home}/{old}')
        self.assertEqual(sum('cannot be opened' in line or 'not a folder that can be opened' in line for line in self.log()), 2)

    def test_two_launchers_at_once(self):
        self.put(self.pairs)
        lock = self.home / '.project-tiger.lock'
        lock.mkdir()
        self.run_sh()                                        # another one is moving: a short wait, then nothing is touched
        self.assertFalse(any((self.home / old).is_symlink() for old in self.pairs))
        os.utime(lock, (0, 0))                               # left by a killed run: removed, and the next start moves
        self.run_sh()
        self.assertFalse(lock.exists())
        self.run_sh()
        self.linked(self.pairs)
        self.assertFalse(lock.exists())
        for old, new in self.pairs.items():
            (self.home / old).unlink()
            (self.home / new).rename(self.home / old)
        r = subprocess.run([BASH, '-c', 'for i in 1 2 3 4 5 6; do bash "$1" & done; wait', 'test', str(FOLDERS)], capture_output=True,
                           env={'HOME': str(self.home), 'PATH': os.environ['PATH']}, stdin=subprocess.DEVNULL, timeout=60)
        self.assertEqual(r.returncode, 0)
        self.linked(self.pairs)
        self.assertEqual(sorted(str(p.relative_to(self.home)) for p in self.home.rglob('*') if p.is_symlink()), sorted(self.pairs))

    def test_set_xdg_folders_move_too(self):
        env = {'XDG_CONFIG_HOME': str(self.home / 'c f g'), 'XDG_DATA_HOME': str(self.home / 'd a t a')}
        self.put(['c f g/d1reimagined', 'd a t a/d1reimagined', '.config/d1reimagined'])
        self.run_sh(env=env)
        for new, old in (('c f g/ProjectTiger', 'c f g/d1reimagined'), ('d a t a/ProjectTiger/launcher', 'd a t a/d1reimagined'),
                         ('.config/ProjectTiger', '.config/d1reimagined')):
            self.assertEqual((self.home / new / 'sub' / 'file').read_text(), old)

    def test_no_link_back_to_the_old_name(self):
        self.put(self.pairs)
        self.run_sh('d1_link() { return 1; }; d1_move_old_folders')
        for old, new in self.pairs.items():
            self.assertEqual(((self.home / old).is_symlink(), (self.home / old / 'sub' / 'file').read_text()), (False, old))
            self.assertFalse((self.home / new).exists())
            used = self.run_sh(f'd1_folder "$HOME/{new}" "$HOME/{old}"').stdout.strip()
            self.assertEqual(used, f'{self.home}/{old}')

    def test_two_real_folders_and_a_linked_old_one_are_left_alone(self):
        elsewhere = self.home / 'elsewhere'
        self.put(['.config/d1reimagined', '.config/ProjectTiger', 'elsewhere'])
        (self.home / '.d1reimagined').symlink_to(elsewhere)
        self.run_sh()
        self.assertEqual((self.home / '.config/d1reimagined/sub/file').read_text(), '.config/d1reimagined')
        self.assertEqual((self.home / '.config/ProjectTiger/sub/file').read_text(), '.config/ProjectTiger')
        self.assertFalse((self.home / '.config/d1reimagined').is_symlink())
        self.assertFalse((self.home / '.project-tiger').exists())
        self.assertEqual(os.readlink(self.home / '.d1reimagined'), str(elsewhere))
        self.run_sh()
        self.assertEqual(sum('both' in line for line in self.log()), 1)      # written once


class BeforeAnythingIsRead(unittest.TestCase):
    def test_the_launchers_move_first(self):
        def order(path, *pieces):
            text = (ROOT / path).read_text(encoding='utf-8')
            at = [text.index(piece) for piece in pieces]
            self.assertEqual(at, sorted(at), path)

        order('linux/d1-launcher.py', 'd1-folders.sh"', '\nCONF_DIR =')
        order('native/launcher/d1-native-launcher.py', '"d1-folders.sh"', '\nCONF_DIR =')
        order('linux/d1-linux.sh', 'd1_move_old_folders', '\nCONF_DIR=', '. "$CONF"')
        order('macos/d1-mac.sh', 'd1_move_old_folders', '\nCONF_DIR=', '. "$CONF"')
        order('macos/Play-macOS.command', 'd1_move_old_folders', '\nCONF_DIR=')
        # Windows: --dry-run and --report return before the mutexes, the move comes after them and before anything is opened.
        order('tools/launcher/src/destiny_main.cpp', 'return dryRun(picked);', 'bugReportTo(app.root, reportFile)', 'CreateMutexW(',
              'd1l::moveOldFolder(', 'recoverInterruptedSwap(installRoot', 'app.logPath = logFile();')


if __name__ == '__main__':
    unittest.main()
