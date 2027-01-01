# SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
# SPDX-License-Identifier: GPL-2.0-or-later
"""This PC in a fresh release folder: the launcher's dry run comes first, and its check refuses the start if a file it names is missing."""
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest

SESSION = Path(__file__).resolve().parents[1] / 'tools' / 'launcher' / 'Start-D1Session.ps1'
PWSH = shutil.which('pwsh')


@unittest.skipUnless(PWSH, 'pwsh is not installed')
class LocalGuardiansFile(unittest.TestCase):
    def test_the_dry_run_makes_the_file_it_names(self):
        block = re.search(r"^    if \(-not \$Hosted\) \{\r?\n        \$import = .*?^    \}", SESSION.read_text('utf-8-sig'), re.M | re.S)
        self.assertIsNotNone(block, 'the block that names D1_STORE_IMPORT')
        with tempfile.TemporaryDirectory() as repo:
            out = subprocess.run([PWSH, '-NoProfile', '-Command', '$Repo = $env:D1_TEST_REPO; $Hosted = $false; $DryRun = $true; $set = @()\n'
                                  + block[0] + '\n($set -match "D1_STORE_IMPORT") -replace "^.*?=", ""'],
                                 env=dict(os.environ, D1_TEST_REPO=repo), capture_output=True, text=True, timeout=120)
            named = out.stdout.strip()
            self.assertTrue(named, out.stderr)
            self.assertTrue(Path(named).is_file(), named)


if __name__ == '__main__':
    unittest.main()
