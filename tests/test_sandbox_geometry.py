# SPDX-License-Identifier: GPL-2.0-or-later
"""d1-world-geometry.py's own part (no game files): which bubbles it names, and where it refuses to write."""
import importlib.util
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'tools' / 'ps4_setup' / 'd1-world-geometry.py'
spec = importlib.util.spec_from_file_location('d1_world_geometry', SCRIPT)
geometry = importlib.util.module_from_spec(spec)
spec.loader.exec_module(geometry)


class WorldGeometry(unittest.TestCase):
    def test_bubbles_take_the_lowest_slice_set(self):
        lines = ['# generated', 'world\tslice_set\tvalid\tstatic_world\tstatic_bubble',
                 'w\t9\t1\t0xaa\t1', 'w\t8\t1\t0xaa\t1', 'w\t0\t1\t0xaa\t0', 'w\t16\t0\t0xaa\t2', 'x\t0\t1\t0xbb\t0']
        self.assertEqual(geometry.bubbles('w', lines), ['0xaa:0:0', '0xaa:1:8'])
        self.assertEqual(geometry.bubbles('none', lines), [])

    def test_output_inside_the_repository_is_refused(self):
        with self.assertRaises(SystemExit) as stop:
            geometry.main(['act_mars_m01_valley', '--out', str(geometry.d1paths.REPO / 'out')])
        self.assertIn('inside the repository', str(stop.exception))


if __name__ == '__main__':
    unittest.main()
