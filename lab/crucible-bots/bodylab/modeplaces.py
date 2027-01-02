# SPDX-License-Identifier: GPL-2.0-or-later
"""Where a Crucible map's own things for the game modes stand, from YOUR packages: places-<world>.json, by which the bots know the zones of Control.

    modeplaces.py WORLD [KEY]           write the places of WORLD (as places-KEY.json): {"dominion.zones[0]": [[x, y, z]], "elimination.tiebreaker": ...}

Every map of build 56578 holds every mode's own objects (ps4/fixtures/56578/scripts/crucible-rows.tsv has their names). Their places are in the lists of the
world, which the game's packages hold; they are read as the places of chests are (lab/script-runner/tools/lootplaces.py). It needs what navmaps.py needs.
GAME DATA: what it writes stays on your PC (.gitignore)."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)                    # (the release's Python does not look beside the script by itself)
import navmaps  # noqa: E402

FIXTURES = os.path.join(navmaps.REPO, 'ps4', 'fixtures', '56578')
OBJECT = 4                                                    # an object's row (d1-crucible-rows.py)


def table(*path):
    """The rows of one of the project's tables, as {column: value}."""
    with open(os.path.join(FIXTURES, *path), encoding='utf-8') as f:
        lines = [line.rstrip('\n').split('\t') for line in f if not line.startswith('#')]
    return [dict(zip(lines[0], row)) for row in lines[1:]]


def names(world):
    """{(list, index): name} of the world's objects that belong to a mode."""
    return {(int(r['group'], 16), int(r['index'])): r['name'] for r in table('scripts', 'crucible-rows.tsv') if r['world'] == world and int(r['kind']) == OBJECT}


def lists(world):
    """The tags of the world's lists (bundlexport.py)."""
    rows = [r for r in table('worlds', 'slice-sets.tsv') if r['world'] == world]
    return list(dict.fromkeys(int(t, 16) for r in rows for col in ('global', 'authoritative', 'private') for t in r[col].split(',') if t not in ('-', '')))


def places(world, reader):
    """{name: [[x, y, z], ...]}"""
    from lootplaces import objects
    known, out = names(world), {}
    for group, index, at in objects(reader, lists(world)) if known else ():
        if at and (group, index) in known:
            out[known[group, index]] = at
    return out


def main(world, key):
    made = {}
    if names(world):
        with navmaps.reader(navmaps.package_folders()) as reader:
            made = places(world, reader)
    path = os.path.join(HERE, f'places-{key}.json')
    with open(path + '.new', 'w', encoding='utf-8') as f:     # (an empty one too: nobody asks again at every match)
        json.dump(made, f, indent=1, sort_keys=True)
    os.replace(path + '.new', path)
    print(f'{world}: {len(made)} things of the game modes have a place' if made else f'{world}: no things of the game modes')
    return 0 if made else 1


if __name__ == '__main__':
    sys.path[:0] = [navmaps.SETUP, navmaps.TOOLS]
    sys.exit(main(sys.argv[1], sys.argv[-1]))
