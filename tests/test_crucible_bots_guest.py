# SPDX-License-Identifier: GPL-2.0-or-later
"""The bots' way into the running game (lab/crucible-bots/bodylab/guest.py), against a small program of our own in the game's place: it holds a made-up
"game" (only the few bytes guest.py recognises it by), runs a function of it in a loop on some threads and sleeps in the kernel on others. No game needed.
With D1_NATIVE_PID set to a running d1native the read-only part is tried on the real program too."""
import contextlib
import importlib.util
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
BOTS = ROOT / 'lab' / 'crucible-bots'
sys.path.insert(0, str(BOTS / 'bodylab'))
import guest  # noqa: E402

STAND_IN = r'''
import ctypes, mmap, os, signal, struct, sys, threading, time
size, shared = 0x1950000, 'shared' in sys.argv
if os.name == 'nt':
    k = ctypes.WinDLL('kernel32'); k.VirtualAlloc.restype = ctypes.c_void_p
    k.VirtualAlloc.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_uint32, ctypes.c_uint32]
    base = k.VirtualAlloc(None, size, 0x3000, 0x40)
    put = lambda at, b: ctypes.memmove(base + at, b, len(b))
else:
    f = open(sys.argv[1], 'w+b'); f.truncate(size)
    w = mmap.mmap(f.fileno(), size)
    put = lambda at, b: w.__setitem__(slice(at, at + len(b)), b)
    # the game's own pages: read and run, not written
    c = ctypes.CDLL(None); c.mmap.restype = ctypes.c_void_p
    c.mmap.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_long]
    base = c.mmap(None, size, 5, 1 if shared else 2, f.fileno(), 0)
put(0x74C092, b'\xe8' + struct.pack('<i', 0x914A80 - 0x74C097))
put(0x19474B0, struct.pack('<Q', base + 0x1000))
put(0x1000, b'\xb8\x01\x00\x00\x00\xc3')                 # mov eax, 1; ret
fn = ctypes.CFUNCTYPE(ctypes.c_int)(base + 0x1000)
bad, naps, told = [], [0], [0]
def runs():
    while True:
        if fn() not in (1, 2, 7): bad.append(1)
def sleeps():
    while True:
        t = time.monotonic(); time.sleep(0.01)
        if time.monotonic() - t < 0.0099: bad.append(2)
        naps[0] += 1
if os.name != 'nt':
    signal.signal(signal.SIGALRM, lambda *a: told.__setitem__(0, told[0] + 1)); signal.setitimer(signal.ITIMER_REAL, 0.002, 0.002)
for f_ in (runs, runs, sleeps, sleeps): threading.Thread(target=f_, daemon=True).start()
print(hex(base), flush=True)
for line in sys.stdin: print(fn(), len(bad), naps[0], told[0], flush=True)
'''


@unittest.skipIf(sys.platform == 'darwin', 'macOS lets no ordinary program look into another one: that part has no test')
class StandIn(unittest.TestCase):
    way = 'private'

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.run_ = subprocess.Popen([sys.executable, '-c', STAND_IN, os.path.join(folder.name, 'game'), self.way], stdin=subprocess.PIPE,
                                     stdout=subprocess.PIPE, text=True)
        self.addCleanup(self.close)
        self.at = int(self.run_.stdout.readline(), 16)
        try:
            self.p, self.base = guest.attach(guest.Client(self.run_.pid, sys.executable, False))
        except guest.GuestError as exc:
            self.skipTest(f'no program may look into another one here: {exc}')

    def close(self):
        self.run_.kill()
        self.run_.wait()
        self.run_.stdin.close()
        self.run_.stdout.close()

    def ask(self):
        self.run_.stdin.write('\n')
        self.run_.stdin.flush()
        return [int(v) for v in self.run_.stdout.readline().split()]

    def test_finds_reads_and_says_what_it_cannot(self):
        self.assertEqual(self.base, self.at)
        self.assertEqual(self.p.read(self.base + 0x1000, 6), b'\xb8\x01\0\0\0\xc3')
        with self.assertRaises(OSError):
            self.p.read(8, 4)
        self.assertEqual(self.p.some(8, 4), b'')
        self.assertTrue(any(r.start <= self.base < r.start + r.size for r in self.p.regions()))

    def test_memory_of_our_own_and_a_hook_in_code_that_runs(self):
        self.assertEqual(self.ask()[0], 1)
        data, code = self.p.alloc(0x1000), self.p.alloc(0x1000, code=True)
        self.assertEqual(self.p.read(data, 0x1000), bytes(0x1000))
        self.assertTrue(any(r.start <= data < r.start + r.size for r in self.p.regions(writable=True)))
        self.assertNotEqual(self.p.alloc(0x1000), data)
        # the hook: counts in our page, returns 7
        self.p.write(code, b'\x48\xb8' + struct.pack('<Q', data) + b'\xf0\xff\x00' + b'\xb8\x07\0\0\0\xc3')
        for k in range(40):                                         # in and out, while two threads run through it
            self.p.patch(self.base + 0x1000, b'\x48\xb8' + struct.pack('<Q', code) + b'\xff\xe0')
            self.assertEqual(self.ask()[0], 7)
            self.p.patch(self.base + 0x1000, b'\xb8\x02\0\0\0\xc3' + bytes(6))
            self.assertEqual(self.ask()[0], 2)
        self.assertGreater(self.p.u(data, 'I'), 0)
        a = self.ask()
        time.sleep(0.3)
        b = self.ask()
        self.assertEqual(b[1], 0, 'a call that came back wrong, or a sleep that ended early')
        self.assertGreater(b[2], a[2], 'its sleeping threads go on')
        if os.name != 'nt':
            self.assertGreater(b[3], a[3], 'its signals still arrive')

    def test_standing_still(self):
        data = self.p.alloc(0x1000)
        code = self.p.alloc(0x1000, code=True)
        self.p.write(code, b'\x48\xb8' + struct.pack('<Q', data) + b'\xf0\xff\x00' + b'\xb8\x07\0\0\0\xc3')
        self.p.patch(self.base + 0x1000, b'\x48\xb8' + struct.pack('<Q', code) + b'\xff\xe0')
        with self.p.frozen():
            was = self.p.u(data, 'I')
            time.sleep(0.05)
            self.assertEqual(self.p.u(data, 'I'), was)
        time.sleep(0.05)
        self.assertGreater(self.p.u(data, 'I'), was)

    def test_it_sees_the_game_close(self):
        self.assertTrue(self.p.alive())
        self.assertIsNotNone(guest.usage(self.run_.pid))
        self.assertLess(abs(guest.started(self.run_.pid) - time.time()), 60)
        self.run_.kill()
        self.run_.wait()
        self.assertFalse(self.p.alive())


@unittest.skipIf(os.name == 'nt' or sys.platform == 'darwin', 'how the emulator on Linux may hold the game: pages shared with a file of its own')
class SharedPages(StandIn):
    way = 'shared'


class Names(unittest.TestCase):
    def test_both_clients_and_nothing_else(self):
        for name in ('shadPS4.exe', 'shadPS4', 'shadps4', 'shadPS4.AppImage', 'Shadps4-sdl.AppImage', 'd1native', 'd1native.exe'):
            self.assertTrue(guest.NAMES.fullmatch(name), name)
        for name in ('Destiny.exe', 'python3', 'd1native-emu.sh', 'my-shadps4', 'd1native.old'):
            self.assertFalse(guest.NAMES.fullmatch(name), name)

    def test_the_log_is_the_newest_one_there(self):
        with tempfile.TemporaryDirectory() as t, mock.patch.dict(os.environ, {'XDG_DATA_HOME': t, 'HOME': t}):
            os.environ.pop('D1_SHAD_LOG', None)
            client = guest.Client(0, os.path.join(t, 'bin', 'shadPS4.exe'), False)
            beside, usual = Path(t, 'bin', 'user', 'log', 'shad_log.txt'), Path(t, 'usual.txt')
            self.assertEqual(guest.log_path(None, str(usual)), str(usual))
            beside.parent.mkdir(parents=True)
            usual.write_text('old')
            beside.write_text('new')
            os.utime(usual, (1, 1))
            self.assertEqual(guest.log_path(client, str(usual)), str(beside))
            os.utime(beside, (0, 0))
            self.assertEqual(guest.log_path(client, str(usual)), str(usual))
            with mock.patch.dict(os.environ, {'D1_SHAD_LOG': 'mine'}):
                self.assertEqual(guest.log_path(client, str(usual)), 'mine')

    @unittest.skipIf(os.name == 'nt', 'the run folders of d1-linux.sh and d1-mac.sh')
    def test_the_run_folder_of_the_start_scripts(self):
        import session
        with tempfile.TemporaryDirectory() as t, mock.patch.dict(os.environ, {'D1_DATA': t}):
            os.environ.pop('D1_RUN_STAGING', None)
            for n, run in enumerate(('20260101-000000', '20260102-000000')):
                env = Path(t, 'runs', run, 'profile', 'server.env')
                env.parent.mkdir(parents=True)
                env.write_text(f'D1_AH_CONTROL_FILE={t}/runs/{run}/ah-control.txt\n')
                os.utime(env, (4e9 + n, 4e9 + n))
            run = os.path.join(t, 'runs', '20260102-000000')
            with mock.patch.object(guest, 'find', return_value=None):
                self.assertEqual(session.run_folder(), (run, f'{run}/ah-control.txt'))
            log = Path(t, 'elsewhere', 'runs', '20260103-000000', 'emulator.log')
            log.parent.mkdir(parents=True)
            log.write_text('')
            with mock.patch.dict(os.environ, {'D1_SHAD_LOG': str(log)}):
                self.assertIn(str(log.parents[1]), session.run_roots(), 'where the running game writes to')

    def test_nothing_else_of_the_bots_calls_the_system(self):
        for f in (*BOTS.glob('*/*.py'),):
            if f.name in ('guest.py', 'shot.py', 'sampler.py'):     # (a picture of the window; a finer clock for the sampler's own sleeps: Windows only, and optional)
                continue
            text = f.read_text(encoding='utf-8')
            for word in ('WinDLL', 'windll', 'tasklist', 'taskkill', 'VirtualAllocEx', "'powershell'"):
                self.assertNotIn(word, text, f'{f.name}: that belongs in guest.py')

    def test_the_releases_tool_loads_without_windows(self):
        sys.path.insert(0, str(BOTS / 'unlock'))
        import unlock_crucible
        with contextlib.redirect_stdout(None):
            g = unlock_crucible.load_winguest()
        self.assertIs(g['open_client'], unlock_crucible.open_client)
        self.assertTrue(callable(g['session']) and g['WORLD_POOL'])
        p = mock.MagicMock()
        g['patch_code'](p, 5, b'x')
        p.patch.assert_called_once_with(5, b'x')


class MacWithoutTheEmulator(unittest.TestCase):
    """What of it can be tried without a Mac and without the game (native/mac/bots_port.c is the other end)."""
    def test_code_goes_through_the_translator_and_data_does_not(self):
        p = guest.MacNative.__new__(guest.MacNative)
        p._ask = mock.Mock(return_value=1)
        with mock.patch.object(guest.MacProc, 'write') as plain:
            p.write(0x40C000010, b'x' * 5000)       # a page of code of the bots' own
            plain.assert_not_called()
            self.assertEqual([c.args for c in p._ask.call_args_list], [(2, 4096, 0x40C000010, b'x' * 4096), (2, 904, 0x40C001010, b'x' * 904)])
            p.write(0x400500000, b'y')
            plain.assert_called_once_with(0x400500000, b'y')
        p.alloc(4096, code=True)
        self.assertEqual(p._ask.call_args.args, (1, 4096))

    def test_the_translators_own_memory_is_never_looked_through(self):
        p = guest.MacNative.__new__(guest.MacNative)
        whole = lambda self, lo=0, hi=0, writable=False: [guest.Region(0x300000000, 0x600000000, True)]
        with mock.patch.object(guest.MacProc, 'regions', whole):
            got = [(r.start, r.start + r.size) for r in p.regions()]
        self.assertEqual(got, [(0x400000000, 0x410000000), (0x4C0000000, 0x800000000)])

    def test_both_ends_agree_on_the_question(self):
        text = (ROOT / 'native' / 'mac' / 'bots_port.c').read_text(encoding='utf-8')
        self.assertIn('PAGE_OF_CODE = 1, PATCH = 2', text)
        self.assertIn(f'u8 bytes[{guest.MacNative.CHUNK}];', text)

    def test_the_team_tool_loads_on_every_system(self):
        spec = importlib.util.spec_from_file_location('d1_teams', ROOT / 'tools/ps4_setup/d1-teams.py')
        teams = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(teams)
        self.assertEqual(teams.team_byte(0x1000, 1), 0x1000 + 0xE8 + 0x1D08)

    def test_on_windows_the_graphics_cards_memory_is_left_out(self):
        rows = [(0x1000, 0x04), (0x2000, 0x404), (0x3000, 0x204), (0x4000, 0x104), (0x5000, 0x40)]        # as VirtualQueryEx has them: what protects each

        def query(h, at, out, size):
            row = next((r for r in rows if r[0] >= at), None)
            if row:
                m = out._obj
                m.BaseAddress, m.RegionSize, m.State, m.Protect = row[0], 0x1000, 0x1000, row[1]
            return bool(row)
        p = guest.WinProc.__new__(guest.WinProc)
        p.h, p.k = 1, mock.Mock(VirtualQueryEx=query)
        self.assertEqual([r.start for r in p.regions()], [0x1000, 0x5000])

    def test_what_is_read_twice_in_a_moment_is_asked_of_the_game_once(self):
        memory, asked, clock = bytearray(range(256)) * 32, [], [1.0]

        class Game(guest._Proc):
            def some(self, addr, n):
                asked.append((addr, n))
                return bytes(memory[addr:addr + n])
            read = some

            def write(self, addr, data):
                memory[addr:addr + len(data)] = data

            def patch(self, addr, data):
                self.write(addr, data)
        p = Game()
        with mock.patch.object(guest.time, 'perf_counter', lambda: clock[0]):
            guest.share_reads(p)
            self.assertEqual((p.u(16, 'B'), p.read(32, 2), asked), (16, b'\x20\x21', [(0, 4096)]))
            self.assertEqual(p.read(4095, 2), b'\xff\x00')                     # over two pages: as it was
            p.write(16, b'\x07')
            self.assertEqual(p.u(16, 'B'), 7, 'its own writes are seen at once')
            memory[16] = 9
            self.assertEqual(p.u(16, 'B'), 7)
            clock[0] += 0.0031
            self.assertEqual(p.u(16, 'B'), 9, 'and those of the game 3 ms later')

    def test_windows_starts_them_for_shadps4_on_hosted_servers(self):
        boot = (ROOT / 'tools/ps4_setup/Start-D1ContainedBoot.ps1').read_text(encoding='utf-8-sig')
        self.assertLess(boot.index('$receipt.emulatorPid = $emu.Id'), boot.index("'server-fill') -WindowStyle Hidden"))
        self.assertIn('if (($nativeRun -or $Hosted) -and $python)', (ROOT / 'tools/launcher/Start-D1Session.ps1').read_text(encoding='utf-8-sig'))

    def test_the_mac_script_offers_them_on_this_pc_and_plays_the_servers_elsewhere(self):
        text = (ROOT / 'macos' / 'd1-mac.sh').read_text(encoding='utf-8')
        own, hosted, fill = (text.index(x) for x in ('export D1_BOTS_PYTHON=', 'start_emulator_hosted() {', 'D1_BOTS_SERVER_FILL=1'))
        self.assertTrue(own < hosted < fill)


@unittest.skipUnless(os.environ.get('D1_NATIVE_PID'), 'D1_NATIVE_PID is not set: no running d1native to look at')
class Native(unittest.TestCase):
    def test_the_real_program(self):
        pid = int(os.environ['D1_NATIVE_PID'])
        p, base = guest.attach(guest.Client(pid, 'd1native', True))
        self.assertIn(base, guest.NATIVE_BASES)
        self.assertTrue(p.alive())


if __name__ == '__main__':
    unittest.main()
