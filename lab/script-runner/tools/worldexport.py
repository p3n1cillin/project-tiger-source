#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
"""The content export of whole worlds in one go, checked: what the script runner needs to place squads and give them
their orders, and to know which object a player used (bundlexport.py, squadcells.py, squadorders.py, objectids.py, navpoints.py
and lootplaces.py).

    worldexport.py [--with PID] ORACLE EBOOT OUT PKGDIR[:PKGDIR...] [WORLD ...]

PKGDIRs: the game's packages folders, separated as in PATH, a later one's file wins (the base game, then its update).
No WORLD: the patrols' (PATROLS). The squads the project's scripts name in these worlds are then
looked up in the export, and one without its row, its cells or its objective's tasks is named.

It runs beside the game (--with: at low priority, and it ends when the process PID does), so that no start waits for it. A world's files
come whole and its own, WORLD.json, last; OUT/export.txt then names it. Whenever a run ends, the next one goes on with the worlds that are
not there yet, or are from other tools. GAME DATA: OUT must be outside any repository; nothing here is ever committed."""
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE)]
import bundlexport  # noqa: E402
import lootplaces  # noqa: E402
import navpoints  # noqa: E402
import objectids  # noqa: E402
import squadcells  # noqa: E402
import squadorders  # noqa: E402
from d1script.natives import Interactable, Loot, Squad  # noqa: E402
from d1script.runtime import Runtime  # noqa: E402

REPO = HERE.parents[2]
SCRIPTS = REPO / 'ps4' / 'scripts' / '56578'
FIXTURES = REPO / 'ps4' / 'fixtures' / '56578'
# The worlds of a player's own patrols: the public areas, and the patrols' own hosts with the beacons' terminals. d1-linux.sh has the same list.
# A planet's patrol and its public areas one after the other, the first planets of the game first.
PATROLS = ('patrol_deltas_com01', 'ambient_cosmo', 'patrol_accel_com01', 'ambient_moon', 'patrol_shat_com01', 'ambient_venus', 'patrol_plains_com01',
           'ambient_mars', 'hiveship_patrols_1', 'ambient_hiveship', 'plaguelands_patrol', 'ambient_cosmo_plaguelands')
STEPS = {'squads': squadcells, 'orders': squadorders, 'ids': objectids, 'navs': navpoints, 'places': lootplaces}
ALL, PART = 'all of the worlds', 'some of the worlds'      # d1-this-pc-scripts.py and d1-linux.sh read this line


def stamp(eboot, world):
    """What a world's export depends on: these tools, its scripts and the tables they are for, the game program."""
    h = hashlib.sha256()
    for p in [Path(m.__file__) for m in (bundlexport, *STEPS.values())] + [Path(__file__), FIXTURES / 'worlds' / 'slice-sets.tsv', FIXTURES / 'scripts' / 'slice-states.tsv'] \
            + sorted(p for p in (SCRIPTS / world).rglob('*.es*') if p.is_file()):
        h.update(p.read_bytes())
    h.update(str(os.path.getsize(eboot)).encode())
    return h.hexdigest()


def check(out, world):
    """(what the export lacks for `world`'s scripts, how many of their squads it can serve; None: they have none)."""
    rt = Runtime()
    export = Path(out) / f'{world}.json'
    rt.handle({'type': 'hello', 'proto': 1, 'build': '56578', 'activity': world, 'bundles_path': str(export), 'tick_hz': 10}, [str(SCRIPTS / world)])
    if rt.stub:
        return [f'{world}: no script starts it'], 0
    rt.start()
    bad = [f'{world}: no row for {name} ({bundle:#010x})' for (bundle, name), n in rt.by_name.items()
           if n.row is None and not isinstance(n, Interactable)]      # that one is a handle on an object's row, never a row
    good = 0
    for n in [n for k, n in rt.natives.items() if k[1] == 1]:
        obj = getattr(n, 'objective', None)
        lacks = []
        if not obj and not any(r[0] == 3 for r in rt.rows.get(n.bundle, {}).values()):
            pass        # its bundle has none for it: it stands where it comes in (the Taken's invasions)
        elif not obj:
            lacks.append('objective')
        elif not any(o['typeIndex'] == obj['typeIndex'] and o['tasks'] for o in rt.orders.get(str(n.bundle), [])):
            lacks.append('tasks of its objective')
        good += 'objective' not in lacks       # without tasks or cells it is still placed: where it stands, as one cell
        if not rt.squad_cells.get(f'{n.bundle:#010x}:{n.name}'):
            lacks.append('cells')
        bad += [f'{world}: no {what} for {n.name} ({n.bundle:#010x})' for what in lacks]
    used = {row for rows in rt.object_ids.values() for row in rows}
    bad += [f'{world}: no identifier for {n.target.name} ({n.target.bundle:#010x})' for n in rt.by_name.values()
            if isinstance(n, Interactable) and n.target is not None and n.target.row and (n.target.bundle, n.target.row[1]) not in used]
    bad += [f'{world}: no identifier for {n.name} ({n.bundle:#010x})' for n in rt.natives.values() if isinstance(n, Loot) and n.material() is None]
    return bad, good if any(isinstance(n, Squad) for n in rt.by_name.values()) else None


def refused(out):
    """Whether OUT (resolved) lies in a checkout. The launchers' own folders never count: a home folder can be one itself."""
    data = os.environ.get('XDG_DATA_HOME') or Path.home() / '.local' / 'share'
    own = [Path(data) / below / 'content-56578' for below in ('ProjectTiger/data', 'D1Reimagined')]
    # d1-this-pc-scripts.py: Windows, then macOS
    own += [Path(os.environ.get('LOCALAPPDATA') or Path.home() / 'AppData' / 'Local') / 'ProjectTiger' / 'sandbox' / 'patrols']
    own += [Path.home() / 'Library' / 'Application Support' / below / 'sandbox' / 'patrols' for below in ('ProjectTiger/data', 'D1Reimagined')]
    if out in [p.resolve() for p in own]:
        return False
    # REPO too: a downloaded release has no .git
    return any(p == REPO or (p / '.git').exists() for p in (out, *out.parents))


def finished(done):
    """What export.txt says is there: {world: [the world, its stamp and its squads, what it lacks ...]}"""
    lines = done.read_text(encoding='utf-8', errors='replace').splitlines() if done.is_file() else []
    if lines and lines[0] not in (ALL, PART):
        return {w: [w] for w in lines[0].split()[1:]}       # an earlier release's: of use until it is read again
    got = {}
    for line in lines[1:]:
        if line.startswith('  '):
            got[world].append(line)
        else:
            world = line.split()[0]
            got[world] = [line]
    return got


def write(path, text):
    """The whole file or none of it, whenever this ends."""
    new = path.with_name(path.name + '.new')
    with open(new, 'w', encoding='utf-8') as f:
        f.write(text)
        f.flush()
        os.fsync(f.fileno())
    os.replace(new, path)


def read(orc, out, world):
    """Read `world` and put its files in `out`, its own last: with it the world is there. (how many squads can be placed, what it lacks)"""
    orc.kept = {}
    doc, problems = bundlexport.export(orc, str(FIXTURES), world)
    print(*problems[:20], sep='\n  ')
    if not any(b['rows'] for b in doc['bundles']):
        raise ValueError(f'no squad can be placed in {world}: none of its content could be read')
    files = {}
    for suffix, step in STEPS.items():
        files[f'{world}.{suffix}.json'], said = step.export(orc, doc)
        print(f'{world}: {said}', flush=True)
    files[f'{world}.json'] = doc
    with tempfile.TemporaryDirectory(prefix='_new-', dir=out) as new:
        for name, what in files.items():
            write(Path(new) / name, json.dumps(what, sort_keys=True))
        bad, good = check(new, world)
        for name in files:
            os.replace(Path(new) / name, out / name)
    return good or 0, bad


def lock(f):
    """Wait until no other run writes to the same folder. The system lets go of it however that one ends."""
    while True:
        try:
            if os.name == 'nt':
                import msvcrt
                return msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            import fcntl
            return fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except (BlockingIOError, PermissionError):
            time.sleep(1)
        except OSError:
            return None     # a drive that knows no locks


def end_with(pid):
    while True:
        try:
            os.kill(pid, 0)
        except OSError:
            os._exit(0)     # nothing is half written at any time
        time.sleep(1)


def main(argv):
    if argv[:1] == ['--with']:
        threading.Thread(target=end_with, args=(int(argv[1]),), daemon=True).start()
        os.nice(19)
        argv = argv[2:]
    if len(argv) < 4:
        print(re.search(r'worldexport\.py \[--with.*', __doc__)[0], file=sys.stderr)
        return 2
    oracle, eboot, out, pkgdirs, worlds = argv[0], argv[1], Path(argv[2]).resolve(), argv[3].split(os.pathsep), argv[4:] or list(PATROLS)
    if refused(out):
        print(f'{out} is inside a git checkout: the export is game data, name a folder outside it', file=sys.stderr)
        return 2
    done, want = out / 'export.txt', {w: f'{w} {stamp(eboot, w)}' for w in worlds}
    missing = lambda have: [w for w in worlds if not have.get(w, [''])[0].startswith(want[w] + ' ')]
    if not missing(finished(done)):
        print(f'the content export in {out} is up to date')
        return 0
    if not any(p for d in pkgdirs for p in Path(d).glob('*.pkg')):
        print(f'no .pkg files in {argv[3]}', file=sys.stderr)
        return 1
    out.mkdir(parents=True, exist_ok=True)
    with open(out / 'export.lock', 'w') as f:
        lock(f)
        have = finished(done)
        for p in out.glob('_new-*'):
            shutil.rmtree(p, ignore_errors=True)
        for w in worlds:
            for name in [f'{w}.json', *(f'{w}.{s}.json' for s in STEPS)] if w not in have else ():
                (out / name).unlink(missing_ok=True)      # of an earlier release's run that was cut short: perhaps half a file
        orc = bundlexport.Reader(oracle, argv[3], eboot)
        failed = []
        for w in missing(have):
            began = time.monotonic()
            try:
                good, bad = read(orc, out, w)
            except Exception as e:      # the others can still be read, and this one at the next start
                print(f'{w}: {type(e).__name__}: {e}', flush=True)
                failed.append(w)
                continue
            have[w] = [f'{want[w]} {good} squads', *(f'  {b}' for b in bad)]
            write(done, '\n'.join([PART if missing(have) else ALL] + [line for lines in have.values() for line in lines]) + '\n')
            print(f'{w}: {good} squads, {len(bad)} things missing, {time.monotonic() - began:.0f} s', flush=True)
        shutil.rmtree(out / '_tags', ignore_errors=True)        # an earlier release's: thousands of files
    print(f'content export: {len(worlds) - len(failed)} of {len(worlds)} worlds -> {out}')
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
