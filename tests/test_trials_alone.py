# SPDX-License-Identifier: GPL-2.0-or-later
"""One or two people can start Trials: the patch is in both files the clients read, and fits the code it replaces."""
import os
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
AT, WAS, NOW = 0x545EA6, '89D85B415E5DC30F1F00', '31C0FFC05B415E5DC390'


class TrialsAlone(unittest.TestCase):
    def test_both_patch_files_have_it(self):
        for name in ('lab-orbit', 'lab-orbit-60hz'):
            text = (ROOT / 'ps4' / 'patches' / f'CUSA00219-56578-{name}.xml').read_text(encoding='utf-8')
            self.assertEqual(re.findall(rf'Address="{AT + 0x400000:X}" Value="(\w+)"', text), [NOW], name)
        self.assertEqual(len(WAS), len(NOW))

    @unittest.skipUnless(os.environ.get('D1_EBOOT'), 'set D1_EBOOT to the build 56578 executable')
    def test_the_code_is_what_it_replaces(self):
        code = Path(os.environ['D1_EBOOT']).read_bytes()
        self.assertEqual(code[AT + 0x4000:][:10].hex().upper(), WAS)          # (the program begins 0x4000 into the file)


if __name__ == '__main__':
    unittest.main()
