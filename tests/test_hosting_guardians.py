# SPDX-License-Identifier: GPL-2.0-or-later
"""ps4/hosting/d1-guardians-sync offline: a made-up save through the real item manager and the repository's own tables."""
import base64
import importlib.machinery
import importlib.util
import json
import os
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

REPO = Path(__file__).resolve().parents[1]
SCRIPT = REPO / 'ps4' / 'hosting' / 'd1-guardians-sync'
ACCOUNT, OTHER = 'a0123456789ab', 'abbbbbbbbbbbb'
SOID = '0xd101000000001001'


def load():
    loader = importlib.machinery.SourceFileLoader('d1_guardians_sync', str(SCRIPT))
    mod = importlib.util.module_from_spec(importlib.util.spec_from_loader(loader.name, loader))
    dont, sys.dont_write_bytecode = sys.dont_write_bytecode, True
    try:
        loader.exec_module(mod)
    finally:
        sys.dont_write_bytecode = dont
    return mod


class Guardians(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = load()
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        before = {k: v for k, v in sys.modules.items() if k in ('item_manager', 'd1_platform', 'd1paths')}
        path = list(sys.path)
        with mock.patch.dict(os.environ), mock.patch.object(cls.s, 'STATE', os.path.join(cls.tmp.name, 'sent.json')), \
                mock.patch.object(cls.s, 'NAMES', cls.tmp.name), mock.patch.object(sys, 'dont_write_bytecode', True):
            for k in before:
                del sys.modules[k]
            cls.m = cls.s.load_tool(str(REPO))
            for k in ('item_manager', 'd1_platform', 'd1paths'):
                sys.modules.pop(k, None)
        sys.modules.update(before)
        sys.path[:] = path
        cls.t = cls.s.tables(str(REPO))
        # The public names are not in the repository: number the items instead.
        for c, item in cls.m.ITEMS.items():
            item['name'] = f'Item {c}'

    def character(self):
        """A Warlock with a helmet of the class and a weapon, a quest step and a bounty, one raid and one strike."""
        m = self.m
        pick = lambda bucket, cls: next(c for c, i in m.ITEMS.items() if i['bucket'] == bucket and i['cls'] == cls)
        quest, bounty = (next(c for c, kind in self.t['held'].items() if kind == k) for k in ('quest', 'bounty'))
        obj = bytearray(m.PROFILE_BYTES)
        for slot in range(340):
            struct.pack_into('<H', obj, m.SLOTS + 32 * slot, 0xFFFF)
        helmet = pick(7, 'Warlock')
        for n, (slot, content) in enumerate(((43, helmet), (93, 1))):
            struct.pack_into('<H', obj, m.SLOTS + 32 * slot, content)
            struct.pack_into('<Q', obj, m.SLOTS + 32 * slot + 8, 0x500 + n)
            struct.pack_into('<Q', obj, m.EQUIPPED + 8 * (1 + 5 * n), 0x500 + n)
        raid = next(i for i, (kind, _) in self.t['activities'].items() if kind == 'Raid')
        strikes = [i for i, a in self.t['activities'].items() if a == ('Strike', 'Dust Palace')][:2]
        return {'profile_object': base64.b64encode(bytes(obj)).decode(), 'light': 300,
                'summary': {'level': 34, 'progressions': {'133': 3600, '131': 999999, '117': 5}, 'inventory': [[133, quest, '0x0', 1], [262, bounty, '0x0', 1], [0, 2, '0x0', 5]]},
                'completions': {raid: {'count': 2}, strikes[0]: {'count': 1}, strikes[1]: {'count': 3}, '164': {'count': 1}}}, helmet, quest, bounty, raid

    def test_a_guardian_is_read_with_the_projects_own_tables(self):
        c, helmet, quest, bounty, raid = self.character()
        g = self.s.guardian(self.m, self.t, c)
        self.assertEqual((g['class'], g['level'], g['light']), ('Warlock', 34, 300))
        self.assertEqual(g['gear'], [['Primary', 'Item 1'], ['Helmet', f'Item {helmet}']])
        # Vanguard: 1,500 and 2,000 are two ranks, 100 more is none. Iron Banner does not repeat: it stops at its fifth.
        self.assertEqual(g['factions'], [['Vanguard', 2], ['Iron Banner', 5]])
        self.assertEqual((g['quests'], g['bounties']), ([f'Item {quest}'], [f'Item {bounty}']))
        self.assertEqual(g['finished'], [['Raid', self.t['activities'][raid][1], 2], ['Strike', 'Dust Palace', 4]])
        self.assertIsNone(self.s.guardian(self.m, self.t, {'summary': c['summary']}))

    def test_every_rank_name_is_in_the_table(self):
        self.assertEqual(len(self.t['factions']), len(self.s.FACTIONS))
        self.assertEqual(self.s.rank([1000, 3000], True, 1000 + 3000 * 3), 4)

    def test_only_changed_saves_of_known_owners(self):
        with tempfile.TemporaryDirectory() as store:
            ids = {'owners': {'t1': 'Ana'}, 'players': {'Ana': {'account': SOID}, 'Bob': {'account': '0xd101000000002001'}}}
            Path(store, 'identities.json').write_text(json.dumps(ids))
            save = Path(store, 'account-d101000000001001.json')
            save.write_text(json.dumps({'playing': '0x2', 'characters': {'0x1': {}, '0x2': self.character()[0]}}))
            Path(store, 'account-d101000000002001.json').write_text('{}')
            keys = [{'tester': 't1', 'account': ACCOUNT, 'name': 'Ana'}, {'tester': 't2', 'account': OTHER, 'name': 'Bob'}, {'tester': 't3'}]
            found = self.s.saves(store, keys)
            self.assertEqual(found, {ACCOUNT: str(save)})
            (account, at, guardians), = self.s.changed(self.m, self.t, found, {})
            self.assertEqual((account, len(guardians)), (ACCOUNT, 1))
            self.assertEqual(list(self.s.changed(self.m, self.t, found, {ACCOUNT: at})), [])
            self.assertEqual(list(self.s.changed(self.m, self.t, {}, {ACCOUNT: at})), [(ACCOUNT, None, [])])
            # Three Guardians on the account: all three, the one who plays first.
            three = {f'0x{n}': {**self.character()[0], 'light': 300 + n} for n in (1, 2, 3)}
            save.write_text(json.dumps({'playing': '0x2', 'characters': three}))
            (_, _, guardians), = self.s.changed(self.m, self.t, found, {})
            self.assertEqual(sorted(g['light'] for g in guardians), [301, 302, 303])
            self.assertEqual(guardians[0]['light'], 302)


if __name__ == '__main__':
    unittest.main()
