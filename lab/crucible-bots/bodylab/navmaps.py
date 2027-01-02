# SPDX-License-Identifier: GPL-2.0-or-later
"""The game's own walking map of any world, from YOUR packages: navmesh-<world>.json, which brain.py plans on.

    navmaps.py WORLD [KEY]             write the map of WORLD (as navmesh-KEY.json); exit code 0 when there is one, with a line that says what it is

The game has one for every place its enemies walk: patrol zones, strikes, raids, the Tower, some Crucible maps. They are in the packages of
the world's destination (ps4/fixtures/56578/worlds/worlds.tsv names it), one piece for each part. navscan.py looks for them in the running
game and finds few. Most Crucible maps have an empty one: for those nothing is written but navmesh-KEY.tried, so that matchbots.py doesn't ask again
at every match.

It needs what a session has: d1-oracle (D1_SERVER_BIN, else the running session's) and the game (d1paths). GAME DATA: what it writes stays on
your PC (.gitignore)."""
import contextlib
import importlib.util
import json
import os
import re
import struct
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)                    # (the release's Python does not look beside the script by itself)
REPO = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
SETUP = os.path.join(REPO, 'tools', 'ps4_setup')
TOOLS = os.path.join(REPO, 'lab', 'script-runner', 'tools')
WORLDS = os.path.join(REPO, 'ps4', 'fixtures', '56578', 'worlds', 'worlds.tsv')
MIN_PIECES = 50          # fewer polygons than this are a leftover, not a map (Crucible maps with 9 and 19)


def destination(world, table=WORLDS):
    """The destination a world is on: strike_pandora -> hiveship; None for a world nobody knows."""
    head = None
    with open(table, encoding='utf-8') as f:
        for line in f:
            if line.startswith('#'):
                continue
            row = line.rstrip('\n').split('\t')
            if head is None:
                head = row
            elif row[0] == world:
                return dict(zip(head, row))['destination']
    return None


def of_destination(package, dest):
    """(id, patch) when this package (ps4_cosmo_plaguelands_destina_07ed_5.pkg) is the destination's own. Their names are cut at a length: destina, desti, des."""
    m = re.fullmatch(r'ps4_(.+)_([0-9a-f]{4})_(\d+)\.pkg', package)
    if not m or not m[1].startswith(dest + '_'):
        return None
    rest = m[1][len(dest) + 1:]
    return (int(m[2], 16), int(m[3])) if rest and 'destination'.startswith(rest) else None


def package_folders():
    """The packages folders of the game: base, then update."""
    if os.environ.get('D1_NAV_PACKAGES') or os.environ.get('D1_PKGDIR'):
        return (os.environ.get('D1_NAV_PACKAGES') or os.environ['D1_PKGDIR']).split(os.pathsep)
    import d1paths
    game = str(d1paths.game()).rstrip('/\\')
    return [p for p in (os.path.join(d, 'packages') for d in (game, game + '-UPDATE', game + '-patch')) if os.path.isdir(p)][:2]


def pieces(folders, dest, wanted_class):
    """The tags of that class in a destination's newest packages."""
    newest = {}
    for folder in folders:
        for name in os.listdir(folder):
            got = of_destination(name, dest)
            if got and got[1] >= newest.get(got[0], (-1,))[0]:
                newest[got[0]] = (got[1], os.path.join(folder, name))
    out = []
    for pid, (_, path) in sorted(newest.items()):
        with open(path, 'rb') as f:
            count, at = struct.unpack_from('<II', f.read(0x110), 0xB4)
            f.seek(at)
            table = f.read(count * 16)
        out += [0x80800000 + pid * 0x2000 + k for k in range(count)
                if struct.unpack_from('<I', table, 16 * k)[0] == wanted_class and table[16 * k + 4] == 16]
    return out


def program(name):
    """One of the project's server programs, where the session has them."""
    exe = name + ('.exe' if os.name == 'nt' else '')
    if os.environ.get('D1_SERVER_BIN'):
        return os.path.join(os.environ['D1_SERVER_BIN'], exe)
    import session
    oracle = session.server_setting('D1_ORACLE')
    if oracle:
        return os.path.join(os.path.dirname(oracle), exe)
    import d1paths
    return str(d1paths.server_bin() / exe)


@contextlib.contextmanager
def reader(folders):
    """The game's packages, to read tags from (bundlexport.py's Oracle) while the block runs."""
    from bundlexport import Oracle
    import d1paths
    with tempfile.TemporaryDirectory() as tmp:
        oracle = Oracle(program('d1-oracle'), os.pathsep.join(folders), str(d1paths.eboot()), tmp)
        try:
            yield oracle
        finally:
            oracle.p.kill()
            oracle.p.wait()


def games_own(dest, folders):
    """The game's own map of a destination, or None when there is none worth the name."""
    spec = importlib.util.spec_from_file_location('d1nav', os.path.join(SETUP, 'd1-navmesh.py'))
    nav = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(nav)
    tiles, tags = [], pieces(folders, dest, nav.NAV_CLASS)
    if not tags:
        return None
    with reader(folders) as oracle:
        for tag in tags:
            body = oracle.tag(tag)
            layers = nav.decode_tag(body) if body else []
            if layers and layers[0]['polys']:
                first = layers[0]
                tiles.append({'tag': f'{tag:08x}', 'layers': [{'origin': first['origin'], 'max': first['max'], 'verts': first['verts'], 'polys': first['polys'],
                              'links': [{k: lk[k] for k in ('src', 'dst', 'a', 'b')} for lk in first.get('links') or ()]}]})
    if sum(len(t['layers'][0]['polys']) for t in tiles) < MIN_PIECES:
        return None
    return {'tiles': tiles, 'complete': True, 'made': 'the game'}


def main(world, key):
    path = os.path.join(HERE, f'navmesh-{key}.json')
    dest = destination(world)
    made = games_own(dest, package_folders()) if dest else None
    if made is None:
        with open(path[:-5] + '.tried', 'w', encoding='utf-8') as f:
            f.write('the packages have no walking map of this world\n')
        print(f'{world}: ' + (f'the game has no walking map of {dest}' if dest else 'not in worlds.tsv'))
        return 1
    with open(path + '.new', 'w', encoding='utf-8') as f:
        json.dump(made, f, separators=(',', ':'))
    os.replace(path + '.new', path)
    print(f"{world}: {sum(len(t['layers'][0]['polys']) for t in made['tiles'])} pieces of floor in {len(made['tiles'])} part(s), the game's own ({dest})")
    return 0


if __name__ == '__main__':
    sys.path[:0] = [HERE, SETUP, TOOLS]          # (HERE: the release's Python does not look beside the script by itself)
    sys.exit(main(sys.argv[1], sys.argv[-1]))
