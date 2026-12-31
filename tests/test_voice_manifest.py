# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""Windows, This PC: the served package list follows the game language, and stays the pinned English one when it cannot.
A stand-in d1-pkg writes the list; no game files. The Mac's and Linux's function is macos/voices.sh (test_macos_tools.py)."""
import os
import tempfile
import unittest
from pathlib import Path

from test_hosted_session import BOOT, EXTRACT, PWSH, REPO, run_pwsh


@unittest.skipUnless(PWSH and os.name != 'nt', 'needs pwsh and a shell script as the stand-in tool')
class VoiceManifest(unittest.TestCase):
    def test_it_is_built_once_for_a_language_the_copy_has(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            packages = root / 'game [1]' / 'packages'
            packages.mkdir(parents=True)
            (packages / 'ps4_city_tower_0001_fr_0.pkg').touch()
            (packages / 'ps4_city_tower_0002_de_0.pkg').touch()
            (root / 'later.bin').write_text('english')
            tool = root / 'd1-pkg'
            tool.write_text('#!/bin/sh\necho "$*" >> "%s/calls"\ncase "$*" in *"--lang de"*) exit 1;; esac\n'
                            'while [ "$1" != -o ]; do shift; done\necho list > "$2"\n' % root)
            tool.chmod(0o755)
            script = root / 't.ps1'
            script.write_text(EXTRACT + r'''
foreach ($l in '2', '2', '4', '3', '1', '') {
    "$l=" + (Split-Path -Leaf (Get-D1VoiceManifest "$env:T/later.bin" $l "$env:T/d1-pkg" @("$env:T/game [1]/packages")))
}
''')
            r = run_pwsh(['-File', str(script)], env={'T': str(root), 'D1_TEST_SRC': str(BOOT), 'D1_TEST_FUNCS': 'Get-D1VoiceManifest'})
            got = [x for x in r.stdout.splitlines() if '=' in x]
            self.assertEqual(got, ['2=later-fr.bin', '2=later-fr.bin', '4=later.bin', '3=later.bin', '1=later.bin', '=later.bin'],
                             r.stdout + r.stderr)
            calls = (root / 'calls').read_text().splitlines()
            self.assertEqual(len(calls), 2, 'French once, German once; Spanish is not in this copy')
            self.assertIn('manifest --lang fr --allow-overflow', calls[0])


class OrbitSessionCarriesTheLanguage(unittest.TestCase):
    """d1-full-game.ps1 drops an optional [emulator] knob the game's program does not name, and shadPS4 (unlike d1native) does not
    name D1_LAUNCHER_LANGUAGE: the orbit branch sets it itself, or the boot's Get-D1VoiceManifest keeps the English list."""

    def test_the_orbit_branch_sets_the_language_before_d1_full_game_runs(self):
        text = (REPO / "tools" / "launcher" / "Start-D1Session.ps1").read_text(encoding="utf-8")
        orbit = text[text.index("# -- orbit and tower"):text.index("# -- mission1:")]
        lines = orbit.splitlines()
        sets = [i for i, l in enumerate(lines) if "$env:D1_LAUNCHER_LANGUAGE =" in l]
        self.assertEqual(len(sets), 1, "the orbit branch sets the launcher's language in the environment once")
        run = [i for i, l in enumerate(lines) if l.strip() == "& $pwsh @fullArgs"]
        self.assertEqual(len(run), 1, "the orbit branch's d1-full-game.ps1 call moved")
        self.assertLess(sets[0], run[0])


if __name__ == '__main__':
    unittest.main()
