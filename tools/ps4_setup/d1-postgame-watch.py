#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
"""d1-postgame-watch RUN LOGS FIXTURES AH_PID: the hosted (Linux) post-game watcher for mission1.

The same cues and moments as d1-agr-postgame-watch.ps1 (the Windows twin; keep them in step). It reads this
set's own activity-host.log and, at each cue, brings the client's profile to the state postgame5.sh pushed:
  client is now in slice set 96 (the Divide)   profile: activity 164 active, XP 0
  client is now in slice set 104 (Dock 13)     profile: activity 164 active, XP 900
  the outro over (4 mission steps after "is exactly zero", or "activity 0x6e0dae89 complete")
      [complete cue only: the Breach rifle first] mission complete, XP 900, the Arcadia owned;
      20 s later the scoreboard list, 15 s later phase 7.

Two ways to reach those states:
  store off   the fixture profiles are copied to RUN/profile-push.bin (the responder adopts a pushed profile
              whole, which is right when there is no saved Guardian to damage).
  store on    D1_STORE=1: the fixtures would replace the tester's own Guardian in the per-player store, so the
              states go through the store's command file (D1_STORE_CONTROL) instead, and the store pushes its
              own profile to the client: `activity 164` + `xp 0`; `xp 900`; `complete 164`, then
              `give 2390487995` (the Arcadia). Equipping it at the ship slot has no store command: left out.
The mode comes from the env var D1_STORE if set, else from LOGS/server-environment.txt (what the responder
itself ran with; this process may not inherit the set's environment). D1_STORE_CONTROL is read the same way.
With the store on and no control file named, no profile is touched (it logs why); the lists still publish.
Sends no input and reads no game memory. Ends when the activity host (AH_PID) stops."""
import os, re, shutil, sys, time

ARCADIA_HASH = 2390487995  # the Arcadia's item hash, as the brief's `give` line names it
ACTIVITY = 164             # A Guardian Rises (index)


def read_env_file(path):
    out = {}
    try:
        with open(path, encoding='utf-8', errors='replace') as f:
            for line in f:
                k, eq, v = line.strip().partition('=')
                if eq:
                    out[k] = v
    except OSError:
        pass
    return out


def store_settings(logs, environ=None):
    """(store_on, control_path) from the env var, else the set's server-environment.txt."""
    environ = os.environ if environ is None else environ
    recorded = read_env_file(os.path.join(logs, 'server-environment.txt'))
    store = environ.get('D1_STORE', recorded.get('D1_STORE', ''))
    control = environ.get('D1_STORE_CONTROL', recorded.get('D1_STORE_CONTROL', ''))
    return store.strip() == '1', control.strip()


class Watcher:
    def __init__(self, run, logs, fx, ah_pid, store=None, control=None, sleep=time.sleep, clock=time.time,
                 alive=None, start_wait=900, taken_wait=120, poll=2, settle=3):
        self.run, self.logs, self.fx, self.ah_pid = run, logs, fx, ah_pid
        if store is None:
            store, control = store_settings(logs)
        self.store, self.control = store, control
        self.sleep, self.clock = sleep, clock
        self.alive = alive or (lambda: os.path.exists(f'/proc/{ah_pid}'))
        self.taken_wait, self.poll, self.settle = taken_wait, poll, settle
        self.host_log = os.path.join(logs, 'activity-host.log')
        self.out = os.path.join(logs, 'postgame-watch.log')
        self.start_timeout = clock() + start_wait

    def note(self, text):
        with open(self.out, 'a', encoding='utf-8') as f:
            f.write(time.strftime('%H:%M:%S ') + text + '\n')

    def check_files(self):
        post, ch = os.path.join(self.fx, 'postgame'), os.path.join(self.fx, 'characters')
        need = {
            'scoreboard': os.path.join(post, 'agr-postgame-scoreboard-arcadia-ratio30.draft.txt'),
            'phase7': os.path.join(self.fx, 'mission', 'agr-postgame-phase7.draft.txt'),
        }
        if not self.store:
            need.update({
                'xp0': os.path.join(post, 'profile-active164-xp0.draft.bin'),
                'xp900': os.path.join(post, 'profile-active164-xp900.draft.bin'),
                'owned': os.path.join(post, 'arcadia-profile-xp900-owned.draft.bin'),
                'item': os.path.join(post, 'arcadia-3517-inventory.draft.bin'),
                'rifle': os.path.join(ch, 'grants', 'khvostov-3598.bin'),
                'rifleProf': os.path.join(ch, 'grants', 'profile-tutorial-th.bin'),
            })
        self.note(f'watching {self.host_log}')
        if self.store:
            if self.control:
                self.note(f'STORE MODE: D1_STORE=1; profile states go through the store control file {self.control}, '
                          'no profile-push.bin')
            else:
                self.note('STORE MODE: D1_STORE=1 but no D1_STORE_CONTROL is set; the saved Guardian is left alone and '
                          'no profile state is sent')
        else:
            self.note('PUSH MODE: the store is off; fixture profiles go to profile-push.bin')
        for k, p in need.items():
            if not os.path.exists(p):
                self.note(f'MISSING {k} : {p}; stopping'); return None
            if ' ' in p:
                self.note(f'path has a blank (control lines split at spaces): {p}; stopping'); return None
        self.need = need
        return need

    def wait_taken(self, path, seconds, what):
        for _ in range(seconds):
            if not os.path.exists(path):
                self.note(f'{what} taken'); return
            self.sleep(1)
        self.note(f'{what} NOT taken after {seconds} s')

    @staticmethod
    def put(src, dst):
        tmp = dst + '.tmp'
        shutil.copyfile(src, tmp); os.replace(tmp, dst)

    @staticmethod
    def write(dst, text):
        tmp = dst + '.tmp'
        with open(tmp, 'w', encoding='ascii') as f:
            f.write(text)
        os.replace(tmp, dst)

    def push_profile(self, file, what, item='', soid=''):
        if item:
            self.put(item, os.path.join(self.run, 'profile-push.item'))
            self.write(os.path.join(self.run, 'profile-push.soid'), soid + '\n')
        target = os.path.join(self.run, 'profile-push.bin')
        self.put(file, target)
        self.wait_taken(target, self.taken_wait, f'profile push ({what})')

    def store_state(self, lines, what):
        """One batch of store commands: written whole, after the last batch was taken (the store renames the
        file to take it, so a second write over an untaken file would lose the first)."""
        if not self.control:
            self.note(f'no store control file: {what} not sent'); return
        self.wait_taken(self.control, self.taken_wait, 'the store control file')
        self.write(self.control, ''.join(l + '\n' for l in lines))
        self.note(f'store control ({what}): ' + '; '.join(lines))
        self.wait_taken(self.control, self.taken_wait, f'store commands ({what})')
        self.sleep(self.settle)  # the store applies the batch after taking it, then pushes its own profile

    def state(self, name):
        if self.store:
            lines = {
                'xp0': ([f'activity {ACTIVITY}', 'xp 0'], 'activity 164, XP 0'),
                'xp900': (['xp 900'], 'activity 164, XP 900'),
                'owned': ([f'complete {ACTIVITY}', f'give {ARCADIA_HASH}'], 'mission complete, XP 900, Arcadia given'),
            }[name]
            self.store_state(*lines)
        else:
            what = {'xp0': 'activity 164, XP 0', 'xp900': 'activity 164, XP 900',
                    'owned': 'mission complete, XP 900, Arcadia owned'}[name]
            if name == 'owned':
                self.push_profile(self.need['owned'], what, self.need['item'], 'd1000000000003f1')
            else:
                self.push_profile(self.need[name], what)

    def publish(self, file, what):
        control = os.path.join(self.run, 'ah-control.txt')
        self.write(control, f'clients 0x4786c0e0 {file}\n')
        self.wait_taken(control, self.taken_wait, f'list ({what})')

    def run_loop(self):
        if self.check_files() is None:
            return 3
        need = self.need
        st = dict(divide=False, dock=False, zero=False, after=0, quick=False, done=False, seen=False)
        pos, carry = 0, ''
        while True:
            is_alive = self.alive()
            lines = []
            if os.path.exists(self.host_log):
                with open(self.host_log, 'rb') as f:
                    f.seek(0, 2); size = f.tell()
                    if size > pos:
                        f.seek(pos); buf = f.read(size - pos); pos += len(buf)
                        text = carry + buf.decode('utf-8', 'replace')
                        cut = text.rfind('\n')
                        if cut >= 0:
                            lines, carry = text[:cut].split('\n'), text[cut + 1:]
                        else:
                            carry = text
            for line in lines:
                if not st['divide'] and re.search(r'client is now in slice set 96\b', line):
                    st['divide'] = True; self.note('the Divide'); self.state('xp0')
                if not st['dock'] and re.search(r'client is now in slice set 104\b', line):
                    st['dock'] = True; self.note('Dock 13'); self.state('xp900')
                if 'is exactly zero' in line:
                    if not st['zero']:
                        self.note('the last cohort reads zero')
                    st['zero'] = True
                elif st['zero'] and re.search(r'mission step \d+ at ', line):
                    st['after'] += 1
                if 'activity 0x6e0dae89 complete' in line:
                    self.note('the schedule completed the mission'); st['quick'] = True
            if ((st['zero'] and st['after'] >= 4) or st['quick']) and not st['done']:
                st['done'] = True
                self.sleep(5)
                if st['quick']:
                    if self.store:
                        self.note('the Breach rifle grant is skipped in store mode (no item hash is pinned for it)')
                    else:
                        self.push_profile(need['rifleProf'], 'the Breach rifle (skipped by the schedule)',
                                          need['rifle'], 'd100000000000401')
                        self.sleep(5)
                self.state('owned')
                self.sleep(20)
                self.publish(need['scoreboard'], 'scoreboard')
                self.sleep(15)
                self.publish(need['phase7'], 'phase 7')
                self.note('post-game screens published; CONTINUE (triangle held about 3 s) leaves for the Tower')
            if is_alive:
                st['seen'] = True
            elif st['seen']:
                self.note('the activity host has stopped'); break
            elif self.clock() > self.start_timeout:
                self.note('the activity host never started'); break
            self.sleep(self.poll)
        return 0


def main(argv):
    run, logs, fx, ah_pid = argv[0], argv[1], argv[2], int(argv[3])
    return Watcher(run, logs, fx, ah_pid).run_loop()


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
