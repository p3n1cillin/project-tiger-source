# SPDX-License-Identifier: GPL-2.0-or-later
"""The full-gear shared Guardian of a picked mission (tools/ps4_setup/d1-mission-gear.py, #966).

The Light formula and the wiring need nothing private. The fixture checks decode the committed objects with the
client's own codec, so they need d1-oracle (D1_ORACLE, or D1_SERVER_BIN) and the 56578 executable (D1_EBOOT) and
skip without them. Offline results: nothing here is an in-game observation.
"""
import importlib.util
import os
import re
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
FX = REPO / 'ps4' / 'fixtures' / '56578'
CH = FX / 'characters'
TOOL = REPO / 'tools' / 'ps4_setup' / 'd1-mission-gear.py'

spec = importlib.util.spec_from_file_location('d1_mission_gear', TOOL)
mg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mg)


def _oracle():
    if os.environ.get('D1_ORACLE'):
        return os.environ['D1_ORACLE']
    if os.environ.get('D1_SERVER_BIN'):
        return str(Path(os.environ['D1_SERVER_BIN']) / ('d1-oracle.exe' if os.name == 'nt' else 'd1-oracle'))
    return ''


ORACLE = _oracle()
EBOOT = os.environ.get('D1_EBOOT', '')
HAVE = bool(ORACLE and Path(ORACLE).is_file() and EBOOT and Path(EBOOT).is_file())
needs_oracle = unittest.skipUnless(HAVE, 'needs d1-oracle (D1_ORACLE or D1_SERVER_BIN) and the 56578 executable (D1_EBOOT)')


def u64(b, at):
    return struct.unpack_from('<Q', b, at)[0]


class LightFormula(unittest.TestCase):
    def setUp(self):
        self.curve = mg.load_curve(FX)

    def test_items_follow_the_exported_curve(self):
        self.assertEqual(mg.item_light(self.curve, 40, 0), 200)
        self.assertEqual(mg.item_light(self.curve, 40, 70), 270)   # the helmet's curve offset
        self.assertEqual(mg.item_light(self.curve, 1, 0), 5)

    def test_the_weights_cover_ten_equip_indexes_summing_to_one_hundred(self):
        self.assertEqual(sorted(k >> 8 for k, _ in self.curve['slot_weights']), [1, 2, 3, 4, 5, 6, 7, 8, 11, 16])
        self.assertEqual(sum(w for _, w in self.curve['slot_weights']), 100)

    def test_an_empty_slot_counts_zero_and_the_sum_is_floored(self):
        prof = bytearray(0x3000)
        el = bytearray(0xB8)
        struct.pack_into('<i', el, mg.ELEMENT_LEVEL, 40)
        for idx in (6, 7, 8):   # the three weapons only: 36 of 100
            struct.pack_into('<Q', prof, mg.EQUIPPED + 8 * idx, 0xD100000000000300 + idx)
        self.assertEqual(mg.gear_light(self.curve, prof, lambda soid: el), 72)   # 36 * 200 // 100


class Wiring(unittest.TestCase):
    def test_the_hosted_flag_and_the_launcher_knob_name_the_generators_fixtures(self):
        setrun = (REPO / 'ps4' / 'hosting' / 'd1-set-run').read_text(encoding='utf-8')
        launcher = (REPO / 'tools' / 'launcher' / 'Start-D1Session.ps1').read_text(encoding='utf-8')
        self.assertIn('mission-gear.on', setrun)
        self.assertIn('D1_LAUNCHER_MISSION_GEAR', launcher)
        for text in (setrun, launcher):
            for name in ('profile-mission-gear-th.bin', 'inventory-mission-gear', 'roster-mission-gear'):
                self.assertIn(name, text)
        # off by default: neither the flag nor the knob is in any profile or session file
        for p in list((REPO / 'ps4' / 'profiles').glob('*.env')) + list((REPO / 'ps4' / 'hosting' / 'sessions').glob('*.env')):
            self.assertNotIn('MISSION_GEAR', p.read_text(encoding='utf-8'), p.name)


@needs_oracle
class Fixtures(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ['D1_ORACLE'] = ORACLE
        cls.curve = mg.load_curve(FX)
        dec = mg.decode
        cls.th = dec(CH / 'grants' / 'profile-tutorial-th.bin', mg.PROFILE)
        cls.t = dec(CH / 'profile-tutorial-t.bin', mg.PROFILE)
        cls.geared = dec(CH / 'profile-geared-385-director-c.bin', mg.PROFILE)
        cls.gear = dec(CH / 'grants' / 'profile-mission-gear-th.bin', mg.PROFILE)
        cls.elements = {}
        for p in sorted((CH / 'inventory-mission-gear').glob('*.bin')):
            e = dec(p, mg.ITEM)
            cls.elements[u64(e, 0)] = e
        e = dec(CH / 'grants' / 'khvostov-3598.bin', mg.ITEM)
        cls.elements[u64(e, 0)] = e

    def test_only_the_gear_and_the_light_differ_from_the_tutorial_profile(self):
        allowed = set()
        for k in (103, 113):   # the special and heavy item slots (the geared profile's own positions)
            allowed.update(range(mg.SLOT0 + 32 * k, mg.SLOT0 + 32 * (k + 1)))
        for idx in (7, 8, 16):
            allowed.update(range(mg.EQUIPPED + 8 * idx, mg.EQUIPPED + 8 * idx + 8))
        allowed.update(range(mg.LIGHT_OVERRIDE_VALUE, mg.LIGHT_OVERRIDE_VALUE + 4))
        self.assertEqual(len(self.gear), len(self.th))
        diff = [i for i in range(len(self.th)) if self.th[i] != self.gear[i]]
        self.assertEqual([hex(i) for i in diff if i not in allowed], [])
        self.assertTrue(diff)
        # the progress flags, completion record and activity fields are the tutorial's, byte for byte
        flags = slice(0x53C0, 0x53C0 + 2200)
        self.assertEqual(self.gear[flags], self.th[flags])
        self.assertEqual(self.gear[0x2C20:0x2C40], self.th[0x2C20:0x2C40])

    def test_every_weighted_slot_is_filled_and_has_its_element(self):
        for key, _ in self.curve['slot_weights']:
            idx = key >> 8
            soid = u64(self.gear, mg.EQUIPPED + 8 * idx)
            self.assertNotEqual(soid, 0, f'equip index {idx} is empty')
            self.assertIn(soid, self.elements, f'equip index {idx}: {soid:#x} is not in the inventory')
        self.assertEqual(u64(self.gear, mg.EQUIPPED + 8 * 6), 0xD100000000000401)   # the Khvostov stays the primary
        for k in (103, 113):
            self.assertIn(u64(self.gear, mg.SLOT0 + 32 * k + 8), self.elements)
        names = sorted(p.name for p in (CH / 'inventory-mission-gear').glob('*.bin'))
        self.assertEqual([int(n[:2]) for n in names], list(range(len(names))))
        self.assertEqual(sorted(self.elements)[:len(names)], [mg.SOID_BASE + i for i in range(len(names))])

    def test_the_cards_and_the_override_carry_the_light_the_gear_sums_to(self):
        light = mg.gear_light(self.curve, self.gear, self.elements.get)
        self.assertEqual(light, 207)
        self.assertEqual(struct.unpack_from('<I', self.gear, mg.LIGHT_OVERRIDE_VALUE)[0], light)
        ros = CH / 'roster-mission-gear'
        peer = mg.decode(ros / 'f0t1-d100000000000501.bin', mg.PEER)
        card = mg.decode(ros / 'f2t1-d100000000000501.bin', mg.CARD)
        self.assertEqual(struct.unpack_from('<I', peer, mg.PEER_LIGHT)[0], light)
        self.assertEqual(struct.unpack_from('<I', card, mg.CARD_LIGHT)[0], light)
        weapons = {u64(peer, a) for a in (0x398, 0x3D8, 0x418)}
        self.assertEqual(weapons, {u64(self.gear, mg.EQUIPPED + 8 * i) for i in (6, 7, 8)})
        # the other card files are the after-pickup cards'
        for name in ('f0t0-d100000000000001.bin', 'f2t0-d100000000000001.bin'):
            self.assertEqual((ros / name).read_bytes(), (CH / 'roster-def1200-helm-saint14' / name).read_bytes())

    def test_the_committed_fixtures_are_what_the_generator_builds(self):
        env = dict(os.environ, D1_ORACLE=ORACLE)
        r = subprocess.run([os.environ.get('PYTHON', 'python'), '-I', str(TOOL), '--fixtures', str(FX), '--check'],
                           capture_output=True, text=True, env=env, stdin=subprocess.DEVNULL)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn('ok: Light 207', r.stdout)


if __name__ == '__main__':
    unittest.main()
