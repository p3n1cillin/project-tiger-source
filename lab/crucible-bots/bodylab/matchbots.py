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
    # 20:50: the lobby's choice only shows in memory at the launch: read it NOW (the regions the lobby copies live in,
    # milliseconds; then a full scan), and only fall back to what the lobby showed earlier. The host waits up to 6 s
    # for this file (server-patch 15).
    maps = [i for i, r in t.items() if r[2].startswith('pvp_')]
    m, votes = None, {}
    try:
        g = state.get('game') or lab.Game()
        if pmmap.LAST_REGIONS:
            v_ = pmmap.lobby(g.p.h, [mode], maps, regions=list(pmmap.LAST_REGIONS)).get(mode)
            if v_:
                m, votes = pmmap.clear(v_), v_
        if m is None:
            m, votes = pmmap.chosen_map(g.p.h, mode, maps)
    except BaseException as e:  # noqa: BLE001
        say(f'map follow: could not read the lobby ({e})')
    seen = state.get('lobby', {}).get(mode)
    if m is None and seen and time.time() - seen[1] < 900:
        m, votes = seen[0], seen[2]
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
    # 17:45: a full scan (~10 s) every 15 s, and between them a re-read of the copies it found every second, so a map
    # changed right before the launch reaches crucible-lobby.txt in time (14:27: Rusted Lands chosen, The Anomaly served)
    full = time.time() - state.get('lobby_at', 0) >= 15
    if not full and time.time() - state.get('quick_at', 0) < 1.0:
        return
    try:
        import lab, pmmap
        t = pmmap.table()
        if 'lobby_sets' not in state:
            d = json.load(open(CRUCIBLE, encoding='utf-8'))
            hashes = {p['hash'] for p in d['playlists']}
            state['lobby_sets'] = ([i for i, r in t.items() if r[0] in hashes], [i for i, r in t.items() if r[2].startswith('pvp_')])
        modes, maps = state['lobby_sets']
        g = state.get('game') or lab.Game()
        state['game'] = g
        if full:
            state['lobby_at'] = time.time()
            votes = pmmap.lobby(g.p.h, modes, maps)
        else:
            state['quick_at'] = time.time()
            # 20:30: re-scan the regions the copies live in (new copies land there), not only the old addresses
            votes = pmmap.lobby(g.p.h, modes, maps, regions=list(pmmap.LAST_REGIONS)) if pmmap.LAST_REGIONS else pmmap.reread(g.p.h, modes, maps)
            lob0 = state.get('lobby', {})
            if not any(pmmap.clear(v) is not None and lob0.get(md, (None,))[0] != pmmap.clear(v) for md, v in votes.items()):
                for md, v in votes.items():            # nothing changed: keep the choices fresh for the host's 10-min age
                    if md in lob0 and pmmap.clear(v) == lob0[md][0]:
                        lob0[md] = (lob0[md][0], time.time()) + tuple(lob0[md][2:])
                return
    except BaseException:  # noqa: BLE001
        state.pop('game', None)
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


def mode_env(mode):
    """The brain's mode settings for a Crucible mode row: CB_MODE (revives are gated by mode) and CB_CONTROL (zone play
    only in Control modes, cleared otherwise so a Control round followed by Clash leaves no zone goals behind)."""
    m = str(mode.get('id', ''))
    return {'CB_MODE': m, 'CB_CONTROL': 'auto' if m in ('control', 'zone_control') else ''}


def nav_tiles(scan):
    """navscan.py's output (a list of tags, or one tag) -> (the tags with layers, their layer count)."""
    tiles = [t for t in (scan if isinstance(scan, list) else [scan]) if isinstance(t, dict) and t.get('layers')]
    return tiles, sum(len(t['layers']) for t in tiles)


# The bots' identities in the activity host's control file (`crucible-bot-join CHARACTER FIRETEAM`): ids the lab makes
# up, not game values. Fireteams: one per team (A for odd bots, E for even), one per bot in a free-for-all.
BOT_CHARACTER, BOT_FIRETEAM_ODD, BOT_FIRETEAM_EVEN, BOT_FIRETEAM_SOLO = (
    0xCB0B000000000000, 0xCB0BE00000000000, 0xCB0BA00000000000, 0xCB0BF00000000000)


def bot_join_lines(n, ffa):
    """The control-file lines that join bots 1..n to the match before they are placed: odd bots first (one team),
    then even (the other)."""
    out = []
    for i in [i for i in range(1, n + 1) if i % 2] + [i for i in range(1, n + 1) if not i % 2]:
        ft = (BOT_FIRETEAM_SOLO | i) if ffa else (BOT_FIRETEAM_ODD if i % 2 else BOT_FIRETEAM_EVEN)
        out.append(f'crucible-bot-join {BOT_CHARACTER | i:#x} {ft:#x}\n')
    return out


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
    env.update(mode_env(mode))                     # 16 Dec: revives by mode; zone play only in Control
    if 'keys' in sys.argv[1:]:
        env['CB_BOT_KEYS'] = '1'
    # CB_BOT_KEYS=1 (phantom.build_record) gives each bot its own scoreboard key; off: bots stopped fighting with it (14 Dec 11:20)
    say(f'{mode["name"]} on {world}: {mode["max_players"]} players ({"free-for-all" if ffa else str(mode["teams"]) + " teams of " + str(mode["team_size"])}), '
        f'{n} bots')
    mesh = os.path.join(HERE, 'navmesh-factory.json' if key == 'default' else f'navmesh-{key}.json')
    # 16 Dec 01:55 (you, G3: navigation scanning took 78 s of a 125 s match start): navscan finds no nav tags outside
    # Rusted Lands, and an empty scan was not kept, so EVERY match on those maps scanned again before the bots joined.
    # An empty scan now leaves navmesh-<key>.none and is not repeated (the bots route over the learned floor instead;
    # delete the .none file - or set CB_NAVSCAN=1 - to scan again).
    none_ = mesh[:-5] + '.none'
    if not os.path.exists(mesh) and (not os.path.exists(none_) or os.environ.get('CB_NAVSCAN') == '1'):
        rc, out = py('navscan.py', timeout=600)
        live = os.path.join(HERE, 'navmesh-live.json')
        # 16 Dec 07:25 (G3, your 15 Dec notes): navscan writes a LIST of tags, and this read called .get('layers') on it,
        # so even a good scan counted 0 and was never kept. Count every tag's layers and keep the tags with layers as
        # {"tiles": [...]}, the shape GameNav reads for several tiles.
        try:
            tiles_, layers = nav_tiles(json.load(open(live)) if rc == 0 and os.path.exists(live) else [])
        except Exception:
            tiles_, layers = [], 0
        if layers:                                          # an empty scan is not kept: the next match scans again
            json.dump({'tiles': tiles_}, open(mesh, 'w'))
            say(f'nav mesh for {world} saved ({os.path.basename(mesh)}: {len(tiles_)} tags, {layers} layers)')
        else:
            say(f'nav mesh for {world} not found ({out.strip()[-200:]}); bots route over the learned floor; not scanning this map again')
            if rc == 0:
                open(none_, 'w').write(time.strftime('%Y-%m-%d %H:%M:%S') + ' navscan found no nav mesh layers\n')
    if os.environ.get('CB_NOAFK', '1') == '1':             # a solo test leaves the player idle: no inactivity kick
        rc, out = py('noafk.py', timeout=120)
        say(f'inactivity kick off ({rc})')
    # 14 Dec 21:20: the match starts (and you get a body) only once enough players joined, while bodylab waits for your
    # body before it adds bots - so it waited 3 min, added one bot and gave up. The bots join the host FIRST (as
    # brain.match_join writes it), then bodylab places them once you are in.
    try:
        import lab
        cf = lab.run_folder()[1]
        with open(cf, 'a', encoding='utf-8') as f:
            f.writelines(bot_join_lines(n, ffa))
        say(f'{n} bots joined the match before placement (the match starts once they have)')
    except BaseException as e:  # noqa: BLE001
        say(f'early bot join failed ({e})')
    rc, out = py('bodylab.py', '--attach', '--do', f'bots:{n}', env=env, timeout=900)
    say(f'bots placed: {out.strip().splitlines()[-1][:200] if out.strip() else rc}')
    secs = int(mode.get('time_limit_s') or 900) + 600       # the brains stop by themselves when the world goes
    rc, out = py('brainsrun.py', str(secs), 'localallies', f'map={key}', env=env)   # 17:40: lock-on (godaim) on; CB_GOD=0 turns it off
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
        time.sleep(1 if st and st.startswith("setup:") else 3)   # 17:45: the lobby is re-read every second in orbit


if __name__ == '__main__':
    main()
