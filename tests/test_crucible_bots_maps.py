# SPDX-License-Identifier: GPL-2.0-or-later
"""The bots' walking maps from the game's packages (lab/crucible-bots/bodylab/navmaps.py): which packages a world's is in, and when they are read. Offline, on made-up packages."""
import contextlib
import io
import json
import re
import struct
import subprocess
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

BODYLAB = Path(__file__).resolve().parents[1] / 'lab' / 'crucible-bots' / 'bodylab'
with mock.patch.object(sys, 'path', [str(BODYLAB), str(BODYLAB.parent / 'lab'), *sys.path]):
    import matchbots
    import navmaps
    import navmesh


def package(path, entries):
    head = bytearray(0x110)
    struct.pack_into('<II', head, 0xB4, len(entries), 0x110)
    path.write_bytes(head + b''.join(struct.pack('<IIQ', cls, kind, 0) for cls, kind in entries))


class InAFolder(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)


class Packages(InAFolder):
    def test_a_worlds_destination(self):
        self.assertEqual(navmaps.destination('strike_pandora'), 'hiveship')
        self.assertEqual(navmaps.destination('city_tower_default1'), 'city_tower')
        self.assertIsNone(navmaps.destination('no_such_world'))

    def test_names_cut_at_a_length(self):
        f = navmaps.of_destination
        self.assertEqual(f('ps4_cosmo_destination_026d_5.pkg', 'cosmo'), (0x26D, 5))
        self.assertEqual(f('ps4_cosmo_plaguelands_destina_07ed_2.pkg', 'cosmo_plaguelands'), (0x7ED, 2))
        for other in ('ps4_cosmo_plaguelands_destina_07ed_2.pkg', 'ps4_cosmo_activities_0260_1.pkg', 'ps4_cosmo_destination_0277_jpn_1.pkg', 'ps4_cosmo_026d_5.pkg'):
            self.assertIsNone(f(other, 'cosmo'), other)

    def test_the_newest_of_each_package_and_only_that_class(self):
        base, update = self.folder / 'base', self.folder / 'update'
        base.mkdir(), update.mkdir()
        package(base / 'ps4_moon_destination_0002_0.pkg', [(7, 16)] * 3)
        package(update / 'ps4_moon_destination_0002_1.pkg', [(9, 16), (7, 16), (7, 8)])
        package(base / 'ps4_moon_destination_0003_0.pkg', [(7, 16)])
        package(base / 'ps4_moonbase_destination_0004_0.pkg', [(7, 16)])
        self.assertEqual(navmaps.pieces([str(base), str(update)], 'moon', 7), [0x80800000 + 2 * 0x2000 + 1, 0x80800000 + 3 * 0x2000])


class TheMap(InAFolder):
    def made(self, polys):
        """games_own with a made-up package of two tags, each with so many polygons."""
        package(self.folder / 'ps4_moon_destination_0002_0.pkg', [(0x8080059D, 16)] * 2)
        verts = [(0.0, 0.0, 0.0), (1.0, 0.0, 0.0), (1.0, 1.0, 0.0)]
        layer = {'origin': (0, 0, 0), 'max': (1, 1, 1), 'verts': verts, 'polys': [(0, 1, 2)] * polys, 'links': [{'src': 0, 'dst': 0, 'a': verts[:2], 'b': verts[:2], 'kind': 1}]}
        nav = types.SimpleNamespace(NAV_CLASS=0x8080059D, decode_tag=lambda body: [layer])

        @contextlib.contextmanager
        def reader(folders):
            yield types.SimpleNamespace(tag=lambda tag: b'x')
        with mock.patch.object(navmaps, 'reader', reader), mock.patch.object(navmaps.importlib.util, 'module_from_spec', return_value=nav), \
                mock.patch.object(navmaps.importlib.util, 'spec_from_file_location', return_value=types.SimpleNamespace(loader=mock.Mock())), \
                mock.patch.object(navmaps, 'HERE', str(self.folder)), mock.patch.object(navmaps, 'package_folders', lambda: [str(self.folder)]), \
                contextlib.redirect_stdout(io.StringIO()) as said:
            code = navmaps.main('moon_x' if polys < 0 else 'act_moon_m00_pow', 'k')
        return code, said.getvalue(), self.folder / 'navmesh-k.json'

    def setUp(self):
        super().setUp()
        p = mock.patch.object(navmaps, 'destination', lambda world: None if world == 'moon_x' else 'moon')
        p.start()
        self.addCleanup(p.stop)

    def test_all_its_parts_are_in_the_file_and_whole(self):
        code, said, path = self.made(30)
        self.assertEqual(code, 0)
        made = json.loads(path.read_text(encoding='utf-8'))
        self.assertEqual([len(t['layers'][0]['polys']) for t in made['tiles']], [30, 30])
        self.assertTrue(made['complete'], 'nobody scans the memory for more of it')
        self.assertIn('60 pieces of floor in 2 part(s)', said)

    def test_a_leftover_is_no_map_and_an_unknown_world_has_none(self):
        for polys, why in ((9, 'no walking map'), (-1, 'not in worlds.tsv')):
            code, said, path = self.made(polys)
            self.assertEqual((code, path.exists(), path.with_suffix('.tried').exists()), (1, False, True))
            self.assertIn(why, said)


class AtTheStartOfAMatch(InAFolder):
    def match(self, navmaps_does):
        """What ensure_mesh starts, and what it says."""
        ran = []

        def py(name, *a, **k):
            ran.append(name)
            return navmaps_does() if name == 'navmaps.py' else (0, 'nothing')
        with mock.patch.multiple(matchbots, HERE=str(self.folder), OUT=str(self.folder / 'log.txt'), py=py), contextlib.redirect_stdout(io.StringIO()) as said:
            matchbots.ensure_mesh('w', 'w')
        return ran, said.getvalue()

    def test_the_packages_come_first_and_then_no_scan(self):
        def writes():
            (self.folder / 'navmesh-w.json').write_text('{}', encoding='utf-8')
            return 0, 'one\nw: 5 pieces of floor'
        self.assertEqual(self.match(writes), (['navmaps.py'], mock.ANY))
        self.assertEqual(self.match(writes)[0], [], 'the next match has it')

    def test_no_scan_holds_up_the_bots_where_they_have_none(self):
        def none():
            (self.folder / 'navmesh-w.tried').write_text('', encoding='utf-8')
            return 1, 'none'
        self.assertEqual(self.match(none)[0], ['navmaps.py'])
        self.assertEqual(self.match(none)[0], [], 'nor is that done at every match')
        with mock.patch.dict(matchbots.os.environ, CB_NAVSCAN='1'):
            self.assertEqual(self.match(none)[0], ['navscan.py'])

    def test_a_map_that_takes_too_long_does_not_stop_the_bots(self):
        ran, said = self.match(mock.Mock(side_effect=subprocess.TimeoutExpired('navmaps.py', 120)))
        self.assertEqual(ran, ['navmaps.py'])
        self.assertIn('goes on without it', said)

    def test_every_script_the_bots_start_finds_the_ones_beside_it(self):
        """The release's Python (-P) does not look beside the script: no walking map was ever made there, and the bots stood where they came in."""
        names = sorted(set(re.findall(r"py\('(\w+)\.py'", (BODYLAB / 'matchbots.py').read_text(encoding='utf-8'))))
        self.assertIn('navmaps', names)
        code = 'import runpy, sys\ntry: runpy.run_path(sys.argv[1])\nexcept SystemExit: pass\nimport session'
        for name in names:
            with self.subTest(name):
                r = subprocess.run([sys.executable, '-P', '-c', code, str(BODYLAB / f'{name}.py')], capture_output=True, text=True, timeout=60)
                self.assertEqual(r.returncode, 0, r.stderr)


class Alone(InAFolder):
    def test_the_programs_that_read_the_packages_find_their_neighbours(self):
        """The release's Python does not look beside the script (as with -I): no zones and no spawn points were read there, and both sides stood up around
        the player (0.1.49)."""
        for name in ('modeplaces.py', 'navmaps.py'):
            run = 'import runpy, sys; sys.argv = ["x", "no_such_world"]\ntry: runpy.run_path(' + repr(str(self.folder / name)) + ', run_name="__main__")\nexcept SystemExit: pass\nimport session, navmaps'
            for other in BODYLAB.glob('*.py'):
                (self.folder / other.name).write_bytes(other.read_bytes())               # (what they write is written beside them)
            got = subprocess.run([sys.executable, '-I', '-c', run], capture_output=True, text=True, timeout=60)
            self.assertNotIn('ModuleNotFoundError', got.stderr, name)


class Joined(unittest.TestCase):
    def test_parts_that_lie_over_each_other_are_joined_and_neighbours_are_not(self):
        square = lambda x, y, n: navmesh.Tile(n, [(x, y, 0.0), (x + 4.0, y, 0.0), (x + 4.0, y + 4.0, 0.0), (x, y + 4.0, 0.0)], [(0, 1, 2, 3)])
        joined = lambda *t: {i for i, _, _ in navmesh.NavMesh(list(t), 0).adj[0]}
        self.assertEqual(joined(square(0.0, 0.0, 'a'), square(2.0, 2.0, 'b')), {1})
        self.assertEqual(joined(square(0.0, 0.0, 'a'), square(6.0, 0.0, 'b')), set(), 'in one cell of the grid, but apart')


if __name__ == '__main__':
    unittest.main()
