# SPDX-License-Identifier: GPL-2.0-or-later
"""d1-world-geometry - a world's real level geometry (build 56578) as one GLB, from the user's own packages.

    d1-world-geometry.py WORLD [WORLD ...] [--out DIR] [--packages DIR] [--limit BYTES]

Writes OUT/<world>.glb: the baked static pieces and terrain of the world's bubbles, one node per area (set_<slice set>,
area_0 for what several share), metres, z up under a root node that turns it to glTF's y up, one flat colour per
material. Sky, water effects, decals, characters and placed objects are not in it. The output is game data: OUT must be
outside the repository. The work is the d1-world-geometry binary (ps4/d1-server, crate d1-pkg, whose src/world.rs says
where the tag layouts come from); this names the bubbles to read from ps4/fixtures/56578/worlds/slice-sets.tsv.

Locations: D1_NAV_PACKAGES (packages) and D1_OODLE_DIR (the folder holding the Oodle library), as for d1-navmesh.py;
D1_SANDBOX_CACHE (--out, default <D1_ROOT>/private/sandbox-map); D1_SERVER_BIN (folder of prebuilt binaries, else cargo
builds it).
"""
import argparse
import os
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import d1paths  # noqa: E402


def bubbles(world, lines):
    """['<static world hash>:<bubble>:<lowest slice set>'] of a world, from the lines of slice-sets.tsv."""
    head, out = None, {}
    for line in lines:
        if line.startswith('#'):
            continue
        cells = line.rstrip('\n').split('\t')
        if head is None:
            head = cells
            continue
        row = dict(zip(head, cells))
        if row['world'] == world and row['valid'] == '1':
            key = (row['static_world'], int(row['static_bubble']))
            out[key] = min(int(row['slice_set']), out.get(key, 1 << 30))
    return [f'{w}:{b}:{s}' for (w, b), s in sorted(out.items())]


def command():
    """The binary, or the cargo line that builds and runs it."""
    folder = os.environ.get('D1_SERVER_BIN')
    if folder:
        return [str(Path(folder) / ('d1-world-geometry' + ('.exe' if os.name == 'nt' else '')))]
    return ['cargo', 'run', '--release', '--quiet', '--manifest-path', str(d1paths.REPO / 'ps4' / 'd1-server' / 'Cargo.toml'),
            '-p', 'd1-pkg', '--bin', 'd1-world-geometry', '--']


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('worlds', nargs='+', help='world names, e.g. act_mars_m01_valley')
    ap.add_argument('--out', help='output folder (D1_SANDBOX_CACHE)')
    ap.add_argument('--packages', help='packages folder (D1_NAV_PACKAGES)')
    ap.add_argument('--limit', type=int, help='largest file in bytes (default 60 000 000)')
    a = ap.parse_args(argv)
    out = Path(a.out or os.environ.get('D1_SANDBOX_CACHE') or d1paths.root() / 'private' / 'sandbox-map').resolve()
    repo = d1paths.REPO.resolve()
    if out == repo or repo in out.parents:
        raise SystemExit(f'd1-world-geometry: refusing to write inside the repository ({out}): the geometry is game data')
    packages = a.packages or os.environ.get('D1_NAV_PACKAGES') \
        or str(d1paths.workspace() / 'dumps' / 'later-56578-CUSA00219' / 'CUSA00219' / 'packages')
    oodle = os.environ.get('D1_OODLE_DIR') or str(d1paths.staging() / 'tiger')
    tsv = (repo / 'ps4' / 'fixtures' / '56578' / 'worlds' / 'slice-sets.tsv').read_text(encoding='utf-8').splitlines()
    for world in a.worlds:
        found = bubbles(world, tsv) if re.fullmatch(r'[A-Za-z0-9_-]+', world) else []
        if not found:
            raise SystemExit(f'd1-world-geometry: {world!r}: not in slice-sets.tsv')
        args = command() + ['--packages', packages, '--oodle', oodle, '--out', str(out / (world + '.glb'))]
        args += [x for spec in found for x in ('--bubble', spec)]
        if a.limit:
            args += ['--limit', str(a.limit)]
        r = subprocess.run(args)
        if r.returncode:
            raise SystemExit(f'd1-world-geometry: {world}: failed ({r.returncode})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
