# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""Opt-in local companion for assignments from a shared activity host."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

BEGAN = time.time()            # (not each time watch() starts over: what the server said before that still holds)


def assignment(status, modes):
    """Accept only a known local mode and a bounded count. No remote commands or paths."""
    row = status.get('pvp_fill') if isinstance(status, dict) else None
    if not isinstance(row, dict):
        return None
    mode = next((m for m in modes if m['id'] == row.get('mode')), None)
    n, serial = row.get('count'), row.get('round_id')
    if not mode or type(serial) is not int or serial < 1 or type(row.get('leader')) is not bool:
        return None
    if type(n) is not int or not 0 <= n <= min(11, int(mode['max_players']) - 1):
        return None
    sides = row.get('sides') or []
    if not isinstance(sides, list) or any(type(s) is not int or s not in (0, 1) for s in sides):
        return None
    return serial, mode, n if row['leader'] else 0, tuple(sides) if row['leader'] and n else ()


def current(modes, since):
    import hostlog
    path = hostlog.status_path()
    if not path:
        return None
    try:
        if Path(path).stat().st_mtime < since:
            return None
        return assignment(json.loads(Path(path).read_text(encoding='utf-8-sig')), modes)
    except (OSError, ValueError):
        return None


def stop(app, child, wait=12):
    """The brains end themselves and take their code out of the game. Ended from outside they leave it there: it goes on writing where the bots'
    bodies were, and after the match the game hung on the way to orbit."""
    if not child or child.poll() is not None:
        return
    end = time.time() + wait
    while child.poll() is None:
        if time.time() > end:
            app.say('The brains did not stop when asked, and were ended')
            child.terminate()
            child.wait(timeout=10)
            return
        Path(app.HERE, 'brain-control.txt').write_text('stop', encoding='utf-8')      # (again: one that is only starting writes over it)
        time.sleep(0.5)


def watch(app):
    """Only the elected host runs brains. Reconcile on migration, late joins and rematches. A lone player's search is ended
    after 30 s, the original's own wait, so people who search together find each other first."""
    modes = json.loads(Path(app.CRUCIBLE).read_text(encoding='utf-8'))['modes']
    since, seen = BEGAN, time.time()
    previous = child = refused = None
    search = {}
    app.say('Watching for server fill assignments. Start this watcher before matchmaking.')
    try:
        while app.newest_watcher():
            time.sleep(2)
            there = app.running()
            if there:
                seen = time.time()
            elif time.time() - seen > 60:                 # (the game that started this is gone)
                return
            state, world = app.client() if there else (None, None)
            if state != 'setup:matchmaking':
                search = {}
            elif time.time() - search.setdefault('since', time.time()) >= 30 and not search.get('mm_done') and app.team_pick_refused():
                app.past_team_pick(search, search['since'])
            row = current(modes, since) if state == 'activity:in_world' and (world or '').startswith('pvp_') else None
            if row == previous and (not child or child.poll() is None):
                continue
            stop(app, child)
            child = None
            if previous and previous[2] and previous != row and state == 'activity:in_world' and (world or '').startswith('pvp_'):
                app.py('together.py', 'release', timeout=30)
            previous = None
            if not row:
                continue
            serial, mode, count, sides = row
            key = 'default' if world == 'pvp_factory' else world
            rc, out = app.py('together.py', 'join', timeout=30)
            if rc:
                if out != refused:
                    app.say(f'The game cannot take the bots of match {serial} yet: ' + ' '.join(out.split())[-300:])
                refused = out
                continue
            # While the minute still runs: read for the first time, a map's walking map can take longer than the countdown.
            app.ensure_mesh(world, key)
            app.ensure_places(world, key)              # the zones, and in every mode where a side can stand up (spawnmap.py)
            if not count:
                previous = row
                continue
            env = dict(os.environ, CB_SERVER_FILL='1', CB_SHARED_BOTS='1', CB_MAP_KEY=key, CB_MATCH=str(serial),
                       CB_TEAM_MODE='ffa' if not mode['teams'] else 'two',
                       CB_SIDES=','.join(map(str, sides)), **app.mode_env(mode))
            if current(modes, since) != row:
                continue
            rc, out = app.py('bodylab.py', '--attach', '--do', f'bots:{count}', env=env, timeout=120)
            if rc or 'bots: could not' in out:
                app.say(f'Bot placement failed for match {serial}: ' + ' '.join(out.split())[-300:])
                continue
            previous = row
            child = subprocess.Popen([sys.executable, os.path.join(app.HERE, 'brainsrun.py'),
                                      '3600',                 # (it is ended with the match; nine rounds are longer than any clock)
                                      f'map={key}'],       # (no 'localallies': with your identity their kills and medals are yours)
                                     cwd=app.MOD, env=env, **app.NO_WINDOW)
            app.say(f'Match {serial}: playing {count} bots in {mode["id"]}')
    finally:
        stop(app, child)
