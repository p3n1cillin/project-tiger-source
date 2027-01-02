# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""This PC and our servers run the same servers with the same things on (the owner's order of 2 January 2027). Both are started for real here, up to the
point where the programs would run, without any flag file: ps4/hosting/d1-set-run for the shared set, linux/d1-linux.sh for This PC, and the plan
d1-full-game.ps1 makes of the Windows one. What they give their servers is compared, name by name. To switch something on, put it in
ps4/profiles/full-game.env: both have it then."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PWSH = shutil.which('pwsh')

# All that may differ, and why. Every reason is that This PC is one player's own computer. What no longer differs fails too: take it off.
LOCAL = {
    'folders and files of that computer': 'D1_AH_PUBLIC_PATROL_CONTENT D1_CHARACTER_TRANSCRIPT_DIR D1_CLANS D1_EBOOT D1_LIVE_WEEKS D1_MANIFEST_FILE '
        'D1_ORACLE_WORKDIR D1_PROFILE_FILE D1_SCRIPTS_RECORD D1_STORE_DIR D1_UPLOAD_DIR D1_AH_SENSOR_CACHE D1_AH_WORLD_TABLE',
    "the game's own files are on that computer, and only there may its talent tool download the item names": 'D1_DIM_MANIFEST_DIR D1_FIXTURES D1_GAME '
        'D1_ITEM_MANAGER_DATA D1_ITEM_MANAGER_NO_FETCH D1_NODE D1_PKGDIR D1_REPO D1_STAGING',
    'the store is that one player\'s': 'D1_STORE_PLAYER D1_MP_ONE_PLAYER',
    'nobody else is there to invite, to be a friend or to write to; with nothing set everybody here is a friend': 'D1_SHADNET_PUSH D1_MP_FRIENDS D1_CHAT D1_CHAT_BIND '
        'D1_CHAT_HUB D1_CHAT_REPORTS D1_CHAT_ROLES D1_CHAT_SEAT_BIND D1_CHAT_SECRET_FILE D1_CHAT_STATE D1_CHAT_VOUCHED',
    'TIM: the same page is in the item manager that runs beside This PC\'s servers': 'D1_TIM_BIND D1_TIM_NAMES D1_TIM_PAGE D1_TIM_SECRET_FILE',
    'Discord: the relay asks the servers, here the game reads a file': 'D1_DISCORD_STATUS_FILE D1_DISCORD_STATUS_QUERY',
    'giving items, and the page that moves a mission on, are for This PC only': 'D1_CUSTOM_ITEMS D1_SANDBOX D1_SCRIPTS_STATE',
    'the value is the program\'s own default': 'D1_PUSH_AFTER_206',
}
# Not local, and not the same yet. Nothing may be added here.
OPEN = {
    'Crucible bots come by themselves only when the game is told so, and then its Director has no bots for strikes, raids and the rest '
    '(native/src/d1bots.c); until it can do both, one player starts a match here with the bots chosen in the Director': 'D1_PVP_BOT_FILL D1_MM_MIN_PLAYERS',
}
ALLOWED = {k for names in (*LOCAL.values(), *OPEN.values()) for k in names.split()}


def put(path, text='', program=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8')
    if program:
        path.chmod(0o755)


def knobs(text):
    return {k: v for k, v in re.findall(r'(?m)^(D1_\w+)=(.+)$', text)}


@unittest.skipUnless(sys.platform == 'linux' and shutil.which('openssl'), 'starts the scripts of the servers and of Linux')
class SameEverywhere(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        t = cls.t = Path(tmp.name).resolve()
        cls.clean = {**{k: v for k, v in os.environ.items() if not k.startswith(('D1', 'XDG_'))}, 'https_proxy': 'http://127.0.0.1:9'}   # nothing is fetched
        put(t / 'node', f"#!/bin/sh\necho '{json.dumps({'tiger': str(t / 'tiger'), 'bundles': str(t / 'bundles')})}'\n", True)
        (t / 'tiger/packages/bullshcript/dist').mkdir(parents=True)
        (t / 'bundles').mkdir()
        sources = [*(ROOT / 'ps4/d1-server/crates').rglob('*.rs'), *(ROOT / 'tools/script-host/src').glob('*.mjs'), *(ROOT / 'tools/item_manager').glob('*.py')]
        cls.read = set(re.findall(r'\bD1_\w+', '\n'.join(f.read_text(encoding='utf-8') for f in sources)))
        cls.ours, cls.ours_new = cls.hosted(True), cls.hosted(False)
        cls.here = cls.this_pc()

    @classmethod
    def hosted(cls, finished):
        """The shared set of Our servers as a machine with no flag file starts it."""
        t, logs = cls.t / 'hosted', cls.t / 'hosted/logs'
        shutil.rmtree(t, ignore_errors=True)
        (t / 'current').mkdir(parents=True)
        (t / 'current/repo').symlink_to(ROOT)
        for f in ('friends.tsv', 'clans.tsv', 'live-weeks.tsv', 'patrol-56578/x'):
            put(t / 'private' / f)
        (t / 'flags').mkdir()
        put(t / 'store/account-1.json', json.dumps({'characters': {'0xd100000000000101': {'completions': {'164': 1} if finished else {}}}}))
        put(t / 'set-env/1.env', ''.join(f"{k}='{v}'\n" for k, v in dict(
            D1R_SLOT=1, D1R_TESTER='together', D1R_SESSION='together', D1R_LAB_ADDR='127.77.1.2', D1R_LOOP_ADDR='127.77.1.1', D1R_STORE_DIR=t / 'store',
            D1R_LOG_DIR=logs, D1R_ACTIVITY='', D1R_ACCOUNT='', D1R_NPID='', D1R_START='').items()))
        put(t / 'settings')
        (t / 'settings').chmod(0o600)
        where = dict(ENV_FILE=t / 'settings', ENV_DIR=t / 'set-env', CURRENT=t / 'current', RUN_ROOT=t / 'run', FLAGS_DIR=t / 'flags', NODE=cls.t / 'node',
                     TIGER=cls.t / 'tiger', BUNDLES=cls.t / 'bundles', PRIVATE=t / 'private', CACHE_ROOT=t / 'cache', STORE_ROOT=t)
        r = subprocess.run(['bash', str(ROOT / 'ps4/hosting/d1-set-run'), '1', '--dry-run'], capture_output=True, text=True, timeout=120,
                           env={**cls.clean, **{f'D1H_{k}': str(v) for k, v in where.items()}})
        if r.returncode:
            raise AssertionError(r.stdout + r.stderr)
        got = knobs((logs / 'server-environment.txt').read_text(encoding='utf-8'))
        got.update(re.findall(r'(D1_\w+)=(\S+)', re.search(r'would start: env (.*)', r.stdout)[1]))   # what the activity host alone gets
        return cls.plain(got)

    @classmethod
    def this_pc(cls):
        """linux/d1-linux.sh run orbit, with programs that do nothing. It writes down what it gives the servers before it starts them."""
        t = cls.t / 'pc'
        put(t / 'game/packages/x.pkg')
        put(t / 'game/eboot.bin')
        put(t / 'emu/shadps4', '#!/bin/sh\n# D1_NET_CONTAINED D1_NET_LOW_PORT_OFFSET D1_NET_MOVED_PORTS\n', True)
        for name in 'shadnet-server d1-responder d1-activity-host d1-pkg d1-relay d1-link'.split():
            put(t / 'bin' / name, '#!/bin/sh\nexit 0\n', True)
        # the one program a start needs an answer from: it "decodes" to the same few bytes (ps4/hosting/d1-geared-profile)
        put(t / 'bin/d1-oracle', '#!/bin/sh\nwhile [ $# -gt 1 ]; do case $1 in --out|--out-obj) out=$2;; --obj-file) in=$2;; esac; shift; done\n'
                                 '[ -z "$out" ] || { [ -n "$in" ] && cp "$in" "$out" || head -c 60000 /dev/zero | tr "\\0" "\\2" > "$out"; }\n', True)
        for name in re.findall(r'(?m)^(?:ELF|MANIFEST|PATCH)="\$D1_DATA/([^"]+)"', (ROOT / 'linux/d1-linux.sh').read_text(encoding='utf-8')):
            put(t / 'data' / name)
        (t / 'home').mkdir()
        env = {**cls.clean, 'HOME': str(t / 'home'), 'D1_GAME': str(t / 'game'), 'D1_SRC': str(ROOT), 'D1_EMU': str(t / 'emu'), 'D1_SERVER_BIN': str(t / 'bin'),
               'D1_DATA': str(t / 'data'), 'D1_NODE': str(cls.t / 'node')}
        r = subprocess.run(['bash', str(ROOT / 'linux/d1-linux.sh'), 'run', 'orbit'], env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=170)
        cls.said = r.stdout + r.stderr
        made = list((t / 'data/runs').glob('*/server-environment.txt'))
        if not made:
            raise AssertionError(cls.said)
        cls.run_dir = made[0].parent
        return cls.plain(knobs(made[0].read_text(encoding='utf-8')))

    @classmethod
    def plain(cls, got):
        """The same place under the same name: only a knob's own folder may make it different."""
        places = ((cls.t / 'hosted/current/repo', 'REPO'), (ROOT, 'REPO'), (cls.t / 'hosted/run/slot1', 'RUN'), (cls.t / 'hosted/current/bin', 'BIN'), (cls.t / 'pc/bin', 'BIN'))
        out = {}
        for k, v in got.items():
            for path, name in places:
                v = v.replace(str(path), name)
            out[k] = re.sub(re.escape(str(cls.t / 'pc/data/runs')) + r'/[^/;]+', 'RUN', v).replace('"', '')   # quoted here: blanks in a player's folder
        return out

    def differ(self, here, ours):
        return {k: (here.get(k), ours.get(k)) for k in here.keys() | ours.keys() if here.get(k) != ours.get(k) and k in self.read}

    def test_this_pc_and_our_servers_have_the_same_on(self):
        self.assertIn('Mission scripts: on', self.said)
        self.assertGreater(len(self.ours.keys() & self.here.keys()), 180)
        differ = self.differ(self.here, self.ours)
        self.assertEqual({k: v for k, v in sorted(differ.items()) if k not in ALLOWED}, {}, '(This PC, our servers): put it in ps4/profiles/full-game.env')
        self.assertEqual(Path(self.here['D1_PROFILE_FILE']).name, Path(self.ours['D1_PROFILE_FILE']).name)
        self.assertEqual(sorted(ALLOWED - differ.keys()), [], 'the same now: take it off the list')

    def test_a_new_player_is_served_as_a_returning_one(self):
        self.assertEqual(self.ours, self.ours_new)

    def test_a_switch_in_one_place_only_is_found(self):
        self.assertEqual(list(self.differ({**self.here, 'D1_AH_GOES_ON': 'x'}, self.ours).keys() - ALLOWED), ['D1_AH_GOES_ON'])

    def test_what_is_not_finished_is_off_in_both(self):
        for place in (self.here, self.ours):
            self.assertNotIn('D1_AH_GOES_ON', place)

    def test_no_feature_of_our_servers_waits_for_a_file_on_the_machine(self):
        """A file there may turn a feature off (NAME.off). What one turns on is unfinished work or a developer's tool."""
        text = '\n'.join(re.sub(r'(?m)^\s*#.*$', '', (ROOT / 'ps4/hosting' / f).read_text(encoding='utf-8')) for f in ('d1-set-run', 'd1-slot', 'up', 'install-systemd'))
        self.assertEqual(set(re.findall(r'd1h_flag "?([\w$-]+\.(?:on|lab))\b', text)),
                         {'goes-on.on', 'store-pick.on', 'store-pick-lab.on', 'store-activity-clear.on', 'lab-direct-pick.on', 'ah-frames-lab.on', 'orbit-agr-steps.lab'})

    def test_the_other_sets_of_ours_keep_no_value_of_their_own(self):
        """sessions/base.env still serves a developer's own mission1 and tower sets: where the shared list has the name, it has the value."""
        text = (ROOT / 'ps4/hosting/sessions/base.env').read_text(encoding='utf-8')
        full = self.ours
        own = {k: v for k, v in knobs(text).items() if '${' not in v and full.get(k) != v}
        self.assertEqual(own, {'D1_ACTIVITY_HOST': '0'})

    def test_macos_gives_its_servers_what_linux_does(self):
        def given(path, start):
            text = (ROOT / path).read_text(encoding='utf-8').split(start, 1)[1].split('server-environment.txt', 1)[0]
            return set(re.findall(r'\b(D1_\w+)=', '\n'.join(l for l in text.splitlines() if re.search(r'\bexport\b', l)))) & self.read
        linux, mac = given('linux/d1-linux.sh', '\ncmd_run() {'), given('macos/d1-mac.sh', '\ncmd_run() {')
        self.assertGreater(len(mac), 30)
        # session-base.env has D1_TALENT_NODE_TOOL, the responder finds python3 by itself, and D1_STORE_DIR is the Mission 1 session's own
        self.assertEqual(linux ^ mac, {'D1_TALENT_NODE_TOOL', 'D1_PYTHON', 'D1_STORE_DIR'})

    @unittest.skipUnless(PWSH, 'pwsh is not installed')
    def test_windows_gives_its_servers_what_linux_does(self):
        profile = self.t / 'windows.env'
        profile.write_text((self.run_dir / 'this-pc.env').read_text(encoding='utf-8'), encoding='utf-8')
        r = subprocess.run([PWSH, '-NoProfile', '-File', str(ROOT / 'tools/ps4_setup/d1-full-game.ps1'), '-DryRun', '-Json', '-Profile', str(profile), '-Name', 'same'],
                           capture_output=True, text=True, env={**self.clean, 'D1_ROOT': str(self.t / 'win'), 'D1_SERVER_BIN': str(self.t / 'pc/bin')}, timeout=170)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        plan = json.loads(r.stdout)
        # Play stops at a name that is none of the servers' (0.1.50), or a file that is not there: none of them is from the two lists here
        names = {k['key'] for k in plan['knobs']}
        self.assertEqual([n for n in names if n.startswith('D1R_')], [])
        here = self.plain({k['key']: k['value'].removesuffix('.exe').replace(plan['run'], 'RUN').replace(plan['locations']['BIN'], 'BIN')
                           for k in plan['knobs'] if k['section'] in ('server', 'sidecar') and k['value']})
        # the rest of it is the start's own, in both scripts
        boot = (ROOT / 'tools/ps4_setup/Start-D1ContainedBoot.ps1').read_text(encoding='utf-8')
        block = boot.split('$serverEnv = [ordered]@{', 1)[1].split('\n    }\n', 1)[0]
        for name, value in re.findall(r"\b(D1_\w+) = ('[^']+'|\$\w+)", block) + re.findall(r"\$serverEnv\['(D1_\w+)'\] = ('[^']+'|\$Activity)", boot):
            here[name] = value.strip("'") if value[0] == "'" else self.ours[name]    # a variable: that it is given is what counts
        here['D1_PYTHON'] = self.ours['D1_PYTHON']    # the responder's own default, `python` on Windows
        differ = self.differ(here, self.ours)
        self.assertEqual({k: v for k, v in sorted(differ.items()) if k not in ALLOWED}, {}, '(Windows, our servers)')


if __name__ == '__main__':
    unittest.main()
