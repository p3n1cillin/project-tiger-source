# SPDX-License-Identifier: GPL-2.0-or-later
"""The zones of Control for the bots (lab/crucible-bots/bodylab): where they are, from the packages (modeplaces.py), and whose, from the log of the match's host (hostlog.py,
ControlZones in brain.py). Without a game."""
import contextlib
import io
import json
import os
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
BODYLAB, TOOLS = ROOT / 'lab' / 'crucible-bots' / 'bodylab', ROOT / 'lab' / 'script-runner' / 'tools'
with mock.patch.object(sys, 'path', [str(BODYLAB), str(TOOLS), *sys.path]):
    import brain
    import hostlog
    import lootplaces
    import matchbots
    import modeplaces

DRIVER, WIRE = 'INFO conn{s=0 p=?}: d1_activity_host::pvp_driver: ', 'INFO conn{s=0 p=?}: d1_activity_host::pvp_wire: '
HOST = 'crucible: host 0xd1a0000000000001 '
NEW, OPEN = DRIVER + '\u2b50 ' + HOST + 'lifetime 0 -> 1', [WIRE + f'\u2b50 crucible: zone 0x44cefbec/0x4/{i} is open' for i in (16, 17, 18)]


def joins(who, team):
    return DRIVER + f'crucible: {who:#x} joins host 0xd1a0000000000001 on team Some({team})'


def zone(i, was, now):
    return DRIVER + '\u2b50 ' + HOST + f'zone {i}: {was} -> {now}'


class Folder(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.log = self.folder / 'activity-host.log'
        self.log.write_bytes(b'')

    def host(self, *lines):
        with open(self.log, 'ab') as f:
            f.write(''.join(line + '\n' for line in lines).encode())


class Log(Folder):
    def test_whole_lines_once(self):
        self.host('one')
        log = hostlog.HostLog(self.log)
        self.assertEqual(log.new(), b'one\n')
        with open(self.log, 'ab') as f:
            f.write(b'two\nthr')
        self.assertEqual((log.new(), log.new()), (b'two\n', b''))
        with open(self.log, 'ab') as f:
            f.write(b'ee\n')
        self.assertEqual(log.new(), b'three\n')
        self.log.write_bytes(b'again\n')
        self.assertEqual(log.new(), b'again\n')

    def test_there_is_none(self):
        self.assertEqual(hostlog.HostLog(self.folder / 'none.log').new(), b'')
        with mock.patch.object(hostlog.session, 'run_folder', lambda: (None, None)):
            self.assertEqual(hostlog.HostLog().new(), b'')


class Zones(Folder):
    PLACES = {'dominion.zones[0]': [[10.0, 0.0, 0.0]], 'dominion.zones[1]': [[50.0, 0.0, 0.0]], 'dominion.zones[2]': [[90.0, 0.0, 0.0]]}

    def zones(self, places=PLACES):
        if places is not None:
            (self.folder / 'places-w.json').write_text(json.dumps(places), encoding='utf-8')
        with mock.patch.multiple(brain, HERE=str(self.folder), MAP_KEY='w'), mock.patch.object(hostlog, 'path', lambda: str(self.log)):
            return brain.ControlZones(None, None, lambda m: None)

    def test_they_are_the_maps_own(self):
        self.assertEqual([z[:4] for z in self.zones().zones], [['A', 10.0, 0.0, 0.0], ['B', 50.0, 0.0, 0.0], ['C', 90.0, 0.0, 0.0]])

    def test_your_own_file_goes_first(self):
        (self.folder / 'zones.json').write_text(json.dumps({'w': [['A', 1.0, 2.0, 3.0, 5.0]]}), encoding='utf-8')
        self.assertEqual(self.zones().zones, [['A', 1.0, 2.0, 3.0, 5.0]])

    def test_no_places_or_none_of_zones(self):
        for places in (None, {}, {'salvage.probe': [[1.0, 2.0, 3.0]]}):
            self.assertEqual(self.zones(places).zones, [])

    def test_whose_they_are_the_host_says(self):
        """The host's team 1 are the bots of the brains' team 0 here."""
        z = self.zones()
        self.host(NEW, joins(0xd100000000000201, 1), joins(brain.BOT_ID | 1, 0), joins(brain.BOT_ID | 2, 1), *OPEN, zone(1, 'None', 'Some(0)'), zone(0, 'None', 'Some(1)'))
        z.update(1.0, {}, lambda i: i % 2)
        self.assertEqual(z.owner, {'A': 0, 'B': 1, 'C': None})
        self.host(zone(1, 'Some(0)', 'None'))
        z.update(2.0, {}, lambda i: i % 2)
        self.assertEqual(z.owner, {'A': 0, 'B': None, 'C': None})
        for t in range(200):                             # standing in one takes it only when the host says so
            z.update(3.0 + 0.1 * t, {1: (90.0, 0.0, 0.0)}, lambda i: i % 2)
        self.assertIsNone(z.owner['C'])
        self.host(NEW)
        z.update(30.0, {}, lambda i: i % 2)
        self.assertEqual((z.owner, z.told), ({'A': None, 'B': None, 'C': None}, False))

    def test_in_salvage_they_go_for_the_relic_that_is_out(self):
        places = {f'salvage.relics[{k}]': [[100.0 * k, 0.0, 0.0]] for k in range(3)}
        with mock.patch.dict(os.environ, CB_MODE='salvage'):
            z = self.zones(places)
        bots, at = {1: (0.0, 0.0, 0.0), 2: (5.0, 0.0, 0.0)}, 1.0
        def goals(said):
            nonlocal at
            self.host(NEW.replace('lifetime 0 -> 1', f'goals {said}'))
            at += 3.0
            z.update(at, bots, lambda i: i % 2)
            return {i: a[0] for i, a in z.assign.items()}
        self.host(joins(brain.BOT_ID | 1, 0))
        self.assertEqual(goals([-2, -2, -2]), {})
        self.assertEqual(goals([-2, -2, -1]), {1: 'salvage.relics[2]', 2: 'salvage.relics[2]'})
        self.assertEqual(goals([-2, -2, 1]), {1: 'salvage.relics[2]'}, "side 1 is bot 2's: it has it")

    def test_in_rift_they_take_the_spark_up_and_run_to_the_rift(self):
        names = brain.GOALS['rift']
        with mock.patch.dict(os.environ, CB_MODE='rift'):
            z = self.zones({n: [[100.0 * k, 0.0, 0.0]] for k, n in enumerate(names)})
        at = {1: (1.0, 0.0, 0.0), 2: (9.0, 0.0, 0.0)}
        for t, (said, goes, takes) in enumerate([([-2, -2, -2], None, False), ([-1, -2, -2], names[0], True), ([-2, -2, -1], names[2], False)]):
            self.host(NEW.replace('lifetime 0 -> 1', f'goals {said}'))
            z.update(3.0 * t + 1, at, lambda i: i % 2)
            self.assertEqual({i: a[0] for i, a in z.assign.items()}, dict.fromkeys(at, goes) if goes else {})
            self.assertEqual((z.at_spark(at[1]), z.at_spark(at[2])), (takes, False))
        self.assertFalse(self.zones().at_spark((10.0, 0.0, 0.0)), 'Control has none')

    def test_every_mode_plays_for_things_the_maps_have(self):
        names = {r['name'] for r in modeplaces.table('scripts', 'crucible-rows.tsv')}
        for mode, things in brain.GOALS.items():
            self.assertIn(things[0], names, mode)
        self.assertLess(set(brain.GOALS['rift']), names)
        self.assertNotIn('salvage.relics[16]', names)

    def test_the_other_side_has_no_bots(self):
        z = self.zones()
        self.host(NEW, joins(brain.BOT_ID | 1, 0), *OPEN, zone(2, 'None', 'Some(1)'))
        z.update(1.0, {}, lambda i: i % 2)
        self.assertEqual(z.owner['C'], 0)

    def test_bots_go_on_to_what_is_not_theirs(self):
        """As it was, a zone counted as taken after 10 s of standing in it, taken or not."""
        z, bots = self.zones(), {i: (12.0, 0.0, 0.0) for i in (1, 3)}
        self.host(NEW, joins(brain.BOT_ID | 1, 1), *OPEN)
        for t in range(150):
            z.update(1.0 + 0.1 * t, bots, lambda i: i % 2)
        self.assertEqual({z.assign[i][0] for i in bots}, {'A'})
        self.host(zone(0, 'None', 'Some(1)'))
        for t in range(30):
            z.update(20.0 + 0.1 * t, bots, lambda i: i % 2)
        self.assertEqual({z.assign[i][0] for i in bots}, {'B'})

    def test_without_the_host_it_is_reckoned_as_before(self):
        z = self.zones()
        for t in range(250):
            z.update(1.0 + 0.1 * t, {1: (10.0, 0.0, 0.0)}, lambda i: i % 2)
        self.assertEqual(z.owner['A'], 1)


def definition(group, index, *at):
    d = bytearray(0x4A8)
    struct.pack_into('<IBxh', d, 0x458, group, lootplaces.OBJECT, index)
    struct.pack_into('<QQ', d, 0x480, len(at), 0x10)
    return bytes(d) + b''.join(struct.pack('<I28x4f3f4x', 0xAB, 0, 0, 0, 1, *p).ljust(0x90, b'\0') for p in at)


class FromThePackages(Folder):
    def test_a_map_has_its_zones(self):
        world = 'pvp_anomaly'
        named = {name: key for key, name in modeplaces.names(world).items()}
        own = modeplaces.lists(world)
        rows = [definition(*named['dominion.zones[0]'], (1.5, 2.5, 3.5)), definition(*named['salvage.probe'], (4.0, 5.0, 6.0), (7.0, 8.0, 9.0)), definition(0x1234, 0, (9.0, 9.0, 9.0))]
        tags = {own[-1]: struct.pack('<4I', 0, *(0x81000000 + i for i in range(3)))}
        for i, d in enumerate(rows):
            w = bytearray(88)
            struct.pack_into('<I', w, 0x0C, 0x81000100 + i)
            struct.pack_into('<I', w, 0x20, lootplaces.OBJECT_CLASS)
            tags[0x81000000 + i], tags[0x81000100 + i] = bytes(w), d
        with mock.patch.dict(sys.modules, lootplaces=lootplaces):
            got = modeplaces.places(world, mock.Mock(tag=tags.get))
        self.assertEqual(got, {'dominion.zones[0]': [[1.5, 2.5, 3.5]], 'salvage.probe': [[4.0, 5.0, 6.0], [7.0, 8.0, 9.0]]})

    def test_every_map_with_zones_is_on_the_list(self):
        worlds = {r['world'] for r in modeplaces.table('scripts', 'crucible-rows.tsv') if r['name'].startswith('dominion.zones[')}
        self.assertGreater(len(worlds), 25)
        for world in worlds:
            self.assertTrue({f'dominion.zones[{i}]' for i in range(3)} <= set(modeplaces.names(world).values()), world)
            self.assertTrue(modeplaces.lists(world), world)

    def test_a_world_without_any_asks_once(self):
        with mock.patch.object(modeplaces, 'HERE', str(self.folder)), contextlib.redirect_stdout(io.StringIO()) as said:
            self.assertEqual(modeplaces.main('city_tower_default1', 'k'), 1)
        self.assertEqual((json.loads((self.folder / 'places-k.json').read_text()), 'no things' in said.getvalue()), ({}, True))

    def test_read_once_and_a_slow_one_stops_nobody(self):
        ran = mock.Mock(return_value=(0, 'w: 23 things'))
        with mock.patch.multiple(matchbots, HERE=str(self.folder), OUT=str(self.folder / 'log.txt'), py=ran), contextlib.redirect_stdout(io.StringIO()):
            matchbots.ensure_places('w', 'k')
            ran.assert_called_once_with('modeplaces.py', 'w', 'k', timeout=60)
            ran.side_effect = subprocess.TimeoutExpired('modeplaces.py', 60)
            matchbots.ensure_places('w', 'k')
            (self.folder / 'places-k.json').write_text('{}')
            matchbots.ensure_places('w', 'k')
        self.assertEqual(ran.call_count, 2)


if __name__ == '__main__':
    unittest.main()
