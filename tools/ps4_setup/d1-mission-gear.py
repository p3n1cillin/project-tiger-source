# SPDX-License-Identifier: GPL-2.0-or-later
"""Build the full-gear variant of the shared Guardian a picked mission runs on (build 56578).

    python -I d1-mission-gear.py [--fixtures DIR] [--out DIR] [--check]

A picked mission ("Missions and Strikes") runs with the player store off, on the tutorial fixtures: the
Guardian that has not finished A Guardian Rises, armed from sign-in with the Khvostov grant. Its gear is
the tutorial's armour, Ghost and class item plus the Khvostov: no special, no heavy, no artifact equipped,
so the Light its gear sums to is far below the 385 its cards and profile override say.

This writes the same Guardian with a full set, reading ps4/fixtures/56578/characters and writing to
--out (default: the same folder, so the result is committed beside its sources):

  grants/profile-mission-gear-th.bin   grants/profile-tutorial-th.bin (every progress flag, the completion
                                       record, the Khvostov as primary) with ONLY: the special and heavy
                                       item slots and their equipped entries from the geared profile, the
                                       tutorial's artifact equipped, and the Light override value
  inventory-mission-gear/              inventory-tutorial/ plus the geared inventory's Special and Heavy
                                       weapons, renumbered 0xD1..030B and 0xD1..030C (the server keys each
                                       served element by its position, d1-inventory-renumber.py)
  roster-mission-gear/                 roster-def1200-helm-saint14/ (the cards after the Khvostov pickup)
                                       with the geared card's special and heavy weapon entries (same SOIDs
                                       as the inventory) and the Light the gear sums to on both card kinds

Only the geared fixtures' item ids, levels and entries are used: nothing is typed in. The Light is the
server's `D1_LIGHT_FROM_GEAR` rule (player_store.rs gear_light) applied to the committed stat-curve export:
the weighted sum over curve 0's equip indexes of each equipped element's curve value at its level (+0x18)
plus the quality of its curve offset (+0x20), floored per item, then floored. Every edited object goes
through the client's codec (d1-oracle object): decode, edit, encode (must report IDENTICAL), decode again.

Needs d1-oracle (D1_ORACLE, else D1_SERVER_BIN, else the lab workspace's build) and the 56578 executable
(D1_EBOOT). --check builds into a temporary folder and compares with --out instead of writing.
"""
import argparse
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import d1paths  # sibling: local paths from D1_ROOT or paths.json

PEER, CARD, ITEM, PROFILE = 0x808017FD, 0x80801810, 0x80801732, 0x80801743
SLOT0, SLOT_STRIDE = 0x38, 32          # profile item slots: u16 content, u64 instance at +8
EQUIPPED, EQUIPPED_COUNT = 0x2B80, 20  # u64 instances
LIGHT_OVERRIDE_VALUE = 0x6FE4          # flag +0x6FDC, key +0x6FE0, value here
PEER_LIGHT, CARD_LIGHT = 0x83C, 0x14   # player_store.rs PEER_LIGHT_AT / ROSTER_LIGHT_AT
ELEMENT_LEVEL, ELEMENT_CURVE_OFFSET = 0x18, 0x20
PEER_WEAPON_BYTES = 14                 # soid + content index and the fields up to the first stat
SOID_BASE = 0xD100000000000301
# The geared profile's bucket positions of the weapon slots (item slot index) and equipped indexes, verified
# against the geared and tutorial profiles below rather than assumed: see weapon_rows().
WEAPONS = (('Special Weapons', 7), ('Heavy Weapons', 8))
ARTIFACT_EQUIP = 16


def oracle_path():
    if os.environ.get('D1_ORACLE'):
        return os.environ['D1_ORACLE']
    exe = '.exe' if os.name == 'nt' else ''
    if d1paths.is_set('server_bin'):
        return str(Path(d1paths.server_bin()) / f'd1-oracle{exe}')
    return str(Path(d1paths.workspace()) / 'd1-server' / 'target' / 'release' / f'd1-oracle{exe}')


def run(*args):
    r = subprocess.run([oracle_path(), *map(str, args)], capture_output=True, text=True, timeout=600)
    if r.returncode:
        sys.exit(f'd1-oracle {" ".join(map(str, args))} failed: {r.stdout[-400:]} {r.stderr[-400:]}')
    return r


def decode(path, tag):
    with tempfile.TemporaryDirectory() as t:
        obj = Path(t) / 'o.obj'
        run('object', '--tag', hex(tag), '--decode-file', path, '--out-obj', obj)
        return bytearray(obj.read_bytes())


def encode(obj, tag, out):
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        f = Path(t) / 'o.obj'
        f.write_bytes(bytes(obj))
        r = run('object', '--tag', hex(tag), '--obj-file', f, '--out', out)
    if 'IDENTICAL' not in r.stdout:
        sys.exit(f'{out}: the client encoder did not round-trip: {r.stdout[-300:]}')
    if decode(out, tag) != obj:
        sys.exit(f'{out}: re-decoded object differs from the edited object')


def u64(b, at):
    return struct.unpack_from('<Q', b, at)[0]


# --- the Light, as player_store.rs gear_light computes it (the client's single-precision sampling) ------------

def f32(x):
    return struct.unpack('<f', struct.pack('<f', x))[0]


def sample(points, x):
    """content.rs sample(): clamped piecewise-linear, a + t*(b-a) in single precision."""
    x = f32(x)
    if x <= points[0][0]:
        return f32(points[0][1])
    if x >= points[-1][0]:
        return f32(points[-1][1])
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        if ax <= x < bx:
            t = f32(f32(x - ax) / f32(bx - ax))
            return f32(f32(ay) + f32(t * f32(by - ay)))
    raise ValueError(x)


def load_curve(fixtures):
    data = json.loads((Path(fixtures) / 'items' / 'stat-curves.json').read_text(encoding='utf-8'))['data']
    return next(c for c in data if c['index'] == 0)


def item_light(curve, level, curve_offset):
    quality = sample([tuple(p) for p in curve['quality_points']], curve_offset) if curve['quality_points'] else 0.0
    v = sample([tuple(p) for p in curve['points']], f32(level + quality))
    return int(v)


def gear_light(curve, profile, element):
    """The weighted Light of the profile's equipped SOIDs; `element(soid)` -> decoded item element (or None)."""
    total = sum(w for _, w in curve['slot_weights'])
    s = 0
    for key, weight in curve['slot_weights']:
        soid = u64(profile, EQUIPPED + 8 * (key >> 8))
        if soid == 0:
            continue
        e = element(soid)
        if e is None:
            raise ValueError(f'equipped {soid:#x} has no element')
        s += weight * item_light(curve, struct.unpack_from('<i', e, ELEMENT_LEVEL)[0],
                                 struct.unpack_from('<h', e, ELEMENT_CURVE_OFFSET)[0])
    return s // total


# --- the build ------------------------------------------------------------------------------------------------

def slot_of(profile, soid):
    """The item slot index holding `soid`, or None."""
    for k in range(340):
        if u64(profile, SLOT0 + SLOT_STRIDE * k + 8) == soid:
            return k
    return None


def build(fx, out):
    ch = fx / 'characters'
    curve = load_curve(fx)
    inv_t, inv_g = ch / 'inventory-tutorial', ch / 'inventory'
    out_inv, out_ros = out / 'inventory-mission-gear', out / 'roster-mission-gear'
    for d in (out_inv, out_ros):
        shutil.rmtree(d, ignore_errors=True)
    # Inventory: the tutorial's ten elements as they are, then the geared Special and Heavy, renumbered.
    tutorial_files = sorted(p for p in inv_t.glob('*.bin'))
    out_inv.mkdir(parents=True)
    for p in tutorial_files:
        shutil.copyfile(p, out_inv / p.name)
    new_soid = {}
    for i, (bucket, _) in enumerate(WEAPONS):
        src = next(p for p in inv_g.glob('*.bin') if p.stem.split('-', 1)[1] == bucket)
        element = decode(src, ITEM)
        old = u64(element, 0)
        soid = SOID_BASE + len(tutorial_files) + i
        struct.pack_into('<Q', element, 0, soid)
        encode(element, ITEM, out_inv / f'{len(tutorial_files) + i:02d}-{bucket}.bin')
        new_soid[bucket] = (old, soid)
    elements = {}
    for p in sorted(out_inv.glob('*.bin')):
        e = decode(p, ITEM)
        elements[u64(e, 0)] = e
    elements[0xD100000000000401] = decode(ch / 'grants' / 'khvostov-3598.bin', ITEM)
    # Profile: the tutorial's after-pickup profile, plus the two weapons, the artifact, and the Light.
    geared = decode(ch / 'profile-geared-385-director-c.bin', PROFILE)
    prof = decode(ch / 'grants' / 'profile-tutorial-th.bin', PROFILE)
    for bucket, equip in WEAPONS:
        old, soid = new_soid[bucket]
        k = slot_of(geared, old)
        if k is None or u64(geared, EQUIPPED + 8 * equip) != old:
            sys.exit(f'the geared profile does not hold {bucket} ({old:#x}) at equip index {equip}')
        if u64(prof, SLOT0 + SLOT_STRIDE * k + 8) != 0 or u64(prof, EQUIPPED + 8 * equip) != 0:
            sys.exit(f'the tutorial profile already uses slot {k} or equip index {equip}')
        row = bytearray(geared[SLOT0 + SLOT_STRIDE * k:SLOT0 + SLOT_STRIDE * (k + 1)])
        struct.pack_into('<Q', row, 8, soid)
        prof[SLOT0 + SLOT_STRIDE * k:SLOT0 + SLOT_STRIDE * (k + 1)] = row
        struct.pack_into('<Q', prof, EQUIPPED + 8 * equip, soid)
    artifact_file = next(p for p in tutorial_files if p.stem.split('-', 1)[1] == 'Artifacts')
    artifact = u64(decode(artifact_file, ITEM), 0)
    if u64(prof, EQUIPPED + 8 * ARTIFACT_EQUIP) != 0:
        sys.exit('the tutorial profile already wears an artifact')
    struct.pack_into('<Q', prof, EQUIPPED + 8 * ARTIFACT_EQUIP, artifact)
    light = gear_light(curve, prof, elements.get)
    struct.pack_into('<I', prof, LIGHT_OVERRIDE_VALUE, light)
    encode(prof, PROFILE, out / 'grants' / 'profile-mission-gear-th.bin')
    # Cards: the after-pickup cards with the two weapon entries and the Light.
    src_ros = ch / 'roster-def1200-helm-saint14'
    geared_card = decode(ch / 'rosters-f0-geared' / 'f0t1-d100000000000501.bin', PEER)
    out_ros.mkdir(parents=True)
    for p in src_ros.glob('*.bin'):
        if not p.name.startswith(('f0t1-', 'f2t1-')):
            shutil.copyfile(p, out_ros / p.name)
    card = decode(src_ros / 'f0t1-d100000000000501.bin', PEER)
    for bucket, equip in WEAPONS:
        old, soid = new_soid[bucket]
        at = next((a for a in range(0x398, 0x440, 0x40) if u64(geared_card, a) == old), None)
        if at is None or u64(card, at) != 0:
            sys.exit(f'{bucket}: no free matching weapon entry in the cards')
        card[at:at + PEER_WEAPON_BYTES] = geared_card[at:at + PEER_WEAPON_BYTES]
        struct.pack_into('<Q', card, at, soid)
    struct.pack_into('<I', card, PEER_LIGHT, light)
    encode(card, PEER, out_ros / 'f0t1-d100000000000501.bin')
    small = decode(src_ros / 'f2t1-d100000000000501.bin', CARD)
    struct.pack_into('<I', small, CARD_LIGHT, light)
    encode(small, CARD, out_ros / 'f2t1-d100000000000501.bin')
    return light, new_soid


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--fixtures', default=None, help='ps4/fixtures/56578 (default: this repository)')
    ap.add_argument('--out', default=None, help='the characters folder to write (default: the fixtures characters folder)')
    ap.add_argument('--check', action='store_true', help='build to a temporary folder and compare with --out')
    a = ap.parse_args()
    fx = Path(a.fixtures) if a.fixtures else Path(d1paths.fixtures())
    out = Path(a.out) if a.out else fx / 'characters'
    if a.check:
        with tempfile.TemporaryDirectory() as t:
            light, _ = build(fx, Path(t))
            for p in sorted(Path(t).rglob('*.bin')):
                q = out / p.relative_to(t)
                if not q.is_file() or q.read_bytes() != p.read_bytes():
                    sys.exit(f'{q} differs from what this generator builds')
        print(f'ok: Light {light}')
        return
    light, soids = build(fx, out)
    print(f'wrote {out}: Light {light}; ' + ', '.join(f'{b} {o:#x} -> {n:#x}' for b, (o, n) in soids.items()))


if __name__ == '__main__':
    main()
