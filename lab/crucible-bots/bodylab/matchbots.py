# SPDX-License-Identifier: GPL-2.0-or-later
"""py job / session companion (14 Dec): fill every Crucible match with bots, the way matchmaking fills a playlist.

It watches the client (the emulator log's world-controller states). When the client enters a Crucible world it reads
what was launched (the run folder's launched-activity.txt: the Private Match MODE's activity hash), looks the mode up
in the project's Crucible table (ps4/fixtures/56578/activities/crucible.json: teams, team size, players), and fills the
match to that size: two teams with you on Alpha (even players), or everyone alone in a free-for-all. It gets the map's
nav mesh (navscan.py, kept per world), places the bots (bodylab.py --do bots:N) and runs their brains (brainsrun.py)
until the client leaves the world (the brains stop themselves when it does). Then it waits for the next match.

    matchbots.py [once]          'once' handles one match and exits (tests); without it, it runs for the session
Env: CB_MAX_BOTS (cap, default 11), CB_HUMANS (players who are people, default 1).
Log: bodylab/matchbots.txt"""
import json, os, shutil, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.dirname(HERE)
APP = os.path.normpath(os.path.join(MOD, json.load(open(os.path.join(MOD, 'mod.json')))['d1reimagined_app']))
SHAD = os.environ.get('D1_SHAD_LOG') or os.path.join(APP, 'bin', 'shadPS4', 'user', 'log', 'shad_log.txt')   # the emulator log
CRUCIBLE = os.path.join(APP, 'ps4', 'fixtures', '56578', 'activities', 'crucible.json')
OUT = os.path.join(HERE, 'matchbots.txt')
sys.path.insert(0, os.path.join(MOD, 'lab'))
sys.path.insert(0, os.path.join(MOD, 'director'))


def say(m):
    line = time.strftime('%H:%M:%S ') + m
    print(line, flush=True)
    with open(OUT, 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def client():
    """(last state, last world) from the emulator log's tail."""
    try:
        with open(SHAD, 'rb') as f:
            f.seek(0, 2); n = f.tell(); f.seek(max(0, n - 12_000_000)); d = f.read().replace(b'\0', b'')
    except OSError:
        return None, None
    i = d.rfind(b"Entering state '")
    st = d[i + 16:d.index(b"'", i + 16)].decode() if i >= 0 else None
    j = d.rfind(b'successfully changed world to: ')
    w = d[j + 31:d.index(b'\n', j)].strip().decode(errors='replace') if j >= 0 else None
    return st, w


def running():
    r = subprocess.run(['tasklist', '/FI', 'IMAGENAME eq shadPS4.exe', '/NH'], capture_output=True, text=True)
    return 'shadPS4.exe' in r.stdout


def launched():
    """The activity hash the client launched (the responder writes it at LAUNCH), or None."""
    try:
        import lab
        folder = lab.run_folder()[0]
        return int(open(os.path.join(folder, 'launched-activity.txt')).read().split()[0])
    except BaseException:  # noqa: BLE001 (run_folder exits without a run)
        return None


def map_follow(state):
    """On each new launch of a Crucible game type, read the map the lobby chose (pmmap) and write it beside the
    launched activity (launched-map.txt: "MODE_HASH MAP_INDEX"), for the activity host (server-patch 11)."""
    try:
        import lab
        folder = lab.run_folder()[0]
        la = os.path.join(folder, 'launched-activity.txt')
        mt = os.path.getmtime(la)
    except BaseException:  # noqa: BLE001
        return
    if state.get('mt') == mt:
        return
    state['mt'] = mt
    h = int(open(la).read().split()[0])
    if mode_for(h) is None:
        return
    import pmmap
    t = pmmap.table()
    mode = next((i for i, r in t.items() if r[0] == h), None)
    seen = state.get('lobby', {}).get(mode)
    if seen and time.time() - seen[1] < 900:             # the lobby's choice, read while it was open
        m, votes = seen[0], seen[2]
    else:
        maps = [i for i, r in t.items() if r[2].startswith('pvp_')]
        try:
            g = lab.Game()
            m, votes = pmmap.chosen_map(g.p.h, mode, maps)
        except BaseException as e:  # noqa: BLE001
            say(f'map follow: could not read the lobby ({e})'); return
    out = os.path.join(folder, 'launched-map.txt')
    if m is None:
        say(f'map follow: launch {h:#010x} (index {mode}): no clear map in the lobby settings {dict(votes)}; the host keeps its world')
        if os.path.exists(out):
            os.replace(out, out + '.old')
        return
    tmp = out + '.tmp'
    with open(tmp, 'w') as f:
        f.write(f'{h} {m}\n')
    os.replace(tmp, out)
    say(f'map follow: launch {h:#010x} (index {mode}) on map {m} = {t[m][1]} ({t[m][2]}); copies {dict(votes)}')


def lobby_watch(state):
    """While the client is in orbit (the Private Match lobby is an orbit screen), read the lobby settings every 15 s and
    keep each game type's clear map choice, for map_follow at the launch."""
    if time.time() - state.get('lobby_at', 0) < 15:
        return
    state['lobby_at'] = time.time()
    try:
        import lab, pmmap
        t = pmmap.table()
        d = json.load(open(CRUCIBLE, encoding='utf-8'))
        hashes = {p['hash'] for p in d['playlists']}
        modes = [i for i, r in t.items() if r[0] in hashes]
        maps = [i for i, r in t.items() if r[2].startswith('pvp_')]
        g = lab.Game()
        votes = pmmap.lobby(g.p.h, modes, maps)
    except BaseException:  # noqa: BLE001
        return
    lob = state.setdefault('lobby', {})
    for md, v in votes.items():
        m = pmmap.clear(v)
        if m is not None:
            lim = (None, None)
            pairs = pmmap.LAST_OPTIONS.get((md, m))
            if pairs:
                if 'options' not in state:
                    state['options'] = pmmap.option_table(g.p.h)       # content: read once per session
                lim = pmmap.limits(pairs, state['options'])
            if lob.get(md, (None,))[0] != m or lob.get(md, (None,) * 4)[3] != lim:
                say(f'lobby: {t[md][1]} on {t[m][1]} ({t[m][2]}); score limit {lim[0]}, time limit {lim[1]} s')
            lob[md] = (m, time.time(), dict(v), lim)
    # for the activity host (server-patch 11): every game type's map, kept fresh while the lobby is open
    try:
        folder = lab.run_folder()[0]
        out = os.path.join(folder, 'crucible-lobby.txt')
        lines = [f'{t[md][0]} {e[0]}' + (f' score={int(e[3][0])}' if e[3][0] else '') + (f' time={e[3][1]}' if e[3][1] else '')
                 for md, e in lob.items() if time.time() - e[1] < 600]
        with open(out + '.tmp', 'w') as f:
            f.write('\n'.join(lines) + '\n')
        os.replace(out + '.tmp', out)
    except BaseException:  # noqa: BLE001
        pass


def mode_for(hash_):
    """The Crucible mode a launched activity plays: its playlist row's mode in crucible.json."""
    d = json.load(open(CRUCIBLE, encoding='utf-8'))
    pl = next((p for p in d['playlists'] if p['hash'] == hash_), None)
    if pl is None:
        return None
    return next((m for m in d['modes'] if m['id'] == pl['mode']), None)


def py(*a, env=None, timeout=None):
    r = subprocess.run([sys.executable, os.path.join(HERE, a[0]), *a[1:]], cwd=MOD, env=env, capture_output=True, text=True,
                       timeout=timeout)
    return r.returncode, (r.stdout + r.stderr)


def one_match(world):
    h = launched()
    mode = mode_for(h) if h is not None else None
    if mode is None:
        say(f'in {world}: launched {h if h is None else hex(h)} is not a Crucible playlist; no bots')
        return
    humans = int(os.environ.get('CB_HUMANS', '1'))
    n = max(0, min(int(mode['max_players']) - humans, int(os.environ.get('CB_MAX_BOTS', '11'))))
    ffa = int(mode['teams']) == 0
    key = 'default' if world == 'pvp_factory' else world          # Rusted Lands kept its old key (navmesh-factory.json)
    env = dict(os.environ, CB_MAP_KEY=key, CB_TEAM_MODE='ffa' if ffa else 'two')
    if 'keys' in sys.argv[1:]:
        env['CB_BOT_KEYS'] = '1'
    # CB_BOT_KEYS=1 (phantom.build_record) gives each bot its own scoreboard key; off: bots stopped fighting with it (14 Dec 11:20)
    say(f'{mode["name"]} on {world}: {mode["max_players"]} players ({"free-for-all" if ffa else str(mode["teams"]) + " teams of " + str(mode["team_size"])}), '
        f'{n} bots')
    mesh = os.path.join(HERE, 'navmesh-factory.json' if key == 'default' else f'navmesh-{key}.json')
    if not os.path.exists(mesh):
        rc, out = py('navscan.py', timeout=600)
        live = os.path.join(HERE, 'navmesh-live.json')
        try:
            layers = len(json.load(open(live)).get('layers') or []) if rc == 0 and os.path.exists(live) else 0
        except Exception:
            layers = 0
        if layers:                                          # an empty scan is not kept: the next match scans again
            shutil.copy2(live, mesh)
            say(f'nav mesh for {world} saved ({os.path.basename(mesh)})')
        else:
            say(f'nav mesh for {world} not found ({out.strip()[-200:]}); bots walk without routes')
    if os.environ.get('CB_NOAFK', '1') == '1':             # a solo test leaves the player idle: no inactivity kick
        rc, out = py('noafk.py', timeout=120)
        say(f'inactivity kick off ({rc})')
    rc, out = py('bodylab.py', '--attach', '--do', f'bots:{n}', env=env, timeout=900)
    say(f'bots placed: {out.strip().splitlines()[-1][:200] if out.strip() else rc}')
    secs = int(mode.get('time_limit_s') or 900) + 600       # the brains stop by themselves when the world goes
    rc, out = py('brainsrun.py', str(secs), 'nogod', 'localallies', f'map={key}', env=env)
    say(f'brains ended ({rc})')


def main():
    once = 'once' in sys.argv[1:]
    say('matchbots: watching for Crucible matches')
    last = None
    follow = {}
    try:
        import lab
        follow['mt'] = os.path.getmtime(os.path.join(lab.run_folder()[0], 'launched-activity.txt'))   # an old launch: not ours
    except BaseException:  # noqa: BLE001
        pass
    while True:
        if not running():
            if once:
                return
            time.sleep(10); continue
        st, world = client()
        if os.environ.get('CB_MAP_FOLLOW', '1') == '1':
            map_follow(follow)
            if st and st.startswith('setup:'):
                lobby_watch(follow)
        if st == 'activity:in_world' and last != 'activity:in_world' and world and world.startswith('pvp_'):
            time.sleep(5)               # the spawn settles; bodylab waits for your body too
            one_match(world)
            if once:
                return
            st, world = client()
        last = st
        time.sleep(3)


if __name__ == '__main__':
    main()
