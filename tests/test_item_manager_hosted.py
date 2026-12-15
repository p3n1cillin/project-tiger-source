# SPDX-License-Identifier: GPL-2.0-or-later
"""The item manager's hosted mode (D1_ITEMS_HOSTED=1): one per tester session on a shared host.

Offline checks: a real server on an ephemeral port in this process, and the program started as a process
for the refusals. Nothing here needs the game, the oracle or the network."""
import builtins
import http.client
import importlib.util
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest import mock

REPO = Path(__file__).resolve().parents[1]
SCRIPT = REPO / "tools" / "item_manager" / "item_manager.py"
DISABLED = {"ok": False, "error": "not available on Our servers"}
HOSTED_NAMES = ("D1_STORE_DIR", "D1_STORE_CONTROL", "D1_PROFILE_PUSH_FILE", "D1_ITEM_MANAGER_DATA",
                "D1_ITEM_MANAGER_BIND", "D1_ITEM_MANAGER_PORT")


def load_item_manager():
    spec = importlib.util.spec_from_file_location("item_manager", SCRIPT)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def hosted_env(tmp, port="8777", bind="127.0.0.1"):
    """The six settings a host gives, in folders under `tmp`; the control and push files sit outside the store and data folders."""
    tmp = Path(tmp)
    for d in ("store", "run"):
        (tmp / d).mkdir(exist_ok=True)
    return {"D1_ITEMS_HOSTED": "1", "D1_STORE_DIR": str(tmp / "store"), "D1_STORE_CONTROL": str(tmp / "run" / "store-control.txt"),
            "D1_PROFILE_PUSH_FILE": str(tmp / "run" / "profile-push.bin"), "D1_ITEM_MANAGER_DATA": str(tmp / "data"),
            "D1_ITEM_MANAGER_BIND": bind, "D1_ITEM_MANAGER_PORT": port}


def clean_env():
    """This process's environment without anything that would steer the item manager."""
    env = dict(os.environ)
    for k in list(env):
        if k.startswith(("D1_ITEM", "D1_STORE", "D1_PROFILE", "D1_RESPONDER", "D1_ORACLE", "D1_EBOOT", "D1_DIM")):
            del env[k]
    return env


def distinct_stamps():
    """time.strftime that never gives the same stamp twice (the backups are named by the second)."""
    real, count = time.strftime, iter(range(10**6))
    return lambda fmt, *a: real(fmt, *a) + f"-{next(count)}"


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def run_script(env, *args):
    return subprocess.run([sys.executable, "-I", str(SCRIPT), "--no-browser", *args], env=env, capture_output=True, text=True,
                          timeout=60, stdin=subprocess.DEVNULL)


class StartTests(unittest.TestCase):
    def test_hosted_refuses_to_start_without_each_setting(self):
        for name in HOSTED_NAMES:
            with self.subTest(missing=name), tempfile.TemporaryDirectory() as tmp:
                env = clean_env()
                env.update(hosted_env(tmp, port=str(free_port())))
                del env[name]
                r = run_script(env)
                self.assertNotEqual(r.returncode, 0)
                self.assertIn(name, r.stderr)
                self.assertEqual(len(r.stderr.strip().splitlines()), 1, r.stderr)

    def test_hosted_refuses_invalid_settings(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = hosted_env(tmp, port=str(free_port()))
            cases = {
                "D1_STORE_DIR": str(Path(tmp) / "missing"),
                "D1_STORE_CONTROL": str(Path(tmp) / "nowhere" / "control.txt"),
                "D1_PROFILE_PUSH_FILE": base["D1_STORE_CONTROL"],
                "D1_ITEM_MANAGER_PORT": "70000",
                "D1_ITEM_MANAGER_DATA": "relative-data",
            }
            for name, value in cases.items():
                with self.subTest(name=name):
                    env = clean_env()
                    env.update(base)
                    env[name] = value
                    r = run_script(env)
                    self.assertNotEqual(r.returncode, 0)
                    self.assertEqual(len(r.stderr.strip().splitlines()), 1, r.stderr)
            self.assertFalse((Path(tmp) / "data").exists(), "a refused start creates nothing")

    def test_bad_bind_refuses_in_every_mode(self):
        for value in ("0.0.0.0", "localhost", "::1", "10.0.0.1", "128.0.0.1", "127.0.0.1/8", " 127.0.0.1", "", "127.1", "1.2.3"):
            for hosted in (False, True):
                with self.subTest(bind=value, hosted=hosted), tempfile.TemporaryDirectory() as tmp:
                    env = clean_env()
                    if hosted:
                        env.update(hosted_env(tmp, port=str(free_port())))
                    env["D1_ITEM_MANAGER_BIND"] = value
                    r = run_script(env)
                    self.assertNotEqual(r.returncode, 0)
                    self.assertIn("D1_ITEM_MANAGER_BIND", r.stderr)
                    self.assertNotIn("Traceback", r.stderr)

    def test_bind_address_accepts_loopback_only(self):
        im = load_item_manager()
        with mock.patch.dict(os.environ, clean_env(), clear=True):
            self.assertEqual(im.bind_address(), "127.0.0.1")
            for ok in ("127.0.0.1", "127.0.0.2", "127.255.255.254"):
                with mock.patch.dict(os.environ, {"D1_ITEM_MANAGER_BIND": ok}):
                    self.assertEqual(im.bind_address(), ok)

    def test_hosted_start_serves_on_the_bind_address_and_reports_hosted(self):
        port = free_port()
        with tempfile.TemporaryDirectory() as tmp:
            env = clean_env()
            env.update(hosted_env(tmp, port=str(port), bind="127.0.0.2"))
            p = subprocess.Popen([sys.executable, "-I", str(SCRIPT), "--no-browser"], env=env, stdout=subprocess.DEVNULL,
                                 stderr=subprocess.PIPE, stdin=subprocess.DEVNULL)
            try:
                status = None
                for _ in range(100):
                    if p.poll() is not None:
                        break
                    try:
                        c = http.client.HTTPConnection("127.0.0.2", port, timeout=5)
                        c.request("GET", "/api/status", headers={"Host": f"127.0.0.1:{port}"})
                        status = json.loads(c.getresponse().read())
                        break
                    except OSError:
                        time.sleep(0.3)
                self.assertIsNotNone(status, "did not start: " + (p.stderr.read().decode() if p.poll() is not None else ""))
                self.assertIs(status["hosted"], True)
                self.assertEqual(set(status["disabled"]), {"names-download", "icons", "player-name"})
                # the bind address is not an allowed Host
                c = http.client.HTTPConnection("127.0.0.2", port, timeout=5)
                c.request("GET", "/api/status", headers={"Host": f"127.0.0.2:{port}"})
                self.assertEqual(c.getresponse().status, 403)
                self.assertTrue((Path(tmp) / "data").is_dir(), "the data folder is created")
            finally:
                p.terminate()
                p.wait(timeout=20)
                p.stderr.close()


class ServerCase(unittest.TestCase):
    """A hosted (or default) item manager in this process, on an ephemeral port."""
    hosted = True

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        env = clean_env()
        if self.hosted:
            env.update(hosted_env(self.root))
        else:
            env["D1_ITEM_MANAGER_DATA"] = str(self.root / "data")
            env["D1_STORE_DIR"] = str(self.root / "store")
            (self.root / "store").mkdir()
        patcher = mock.patch.dict(os.environ, env, clear=True)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.im = load_item_manager()
        self.store = self.root / "store"
        (self.root / "data").mkdir(exist_ok=True)
        os.makedirs(self.im.WORK, exist_ok=True)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), self.im.Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.port = self.server.server_port
        p = mock.patch.object(self.im, "PORT", self.port)
        p.start()
        self.addCleanup(p.stop)

    def call(self, method, path, body=None, headers=None, raw=None):
        h = {"Host": f"127.0.0.1:{self.port}"}
        h.update(headers or {})
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=20)
        try:
            data = raw if raw is not None else (None if body is None else json.dumps(body).encode())
            c.request(method, path, body=data, headers=h)
            r = c.getresponse()
            payload = r.read()
            try:
                return r.status, json.loads(payload)
            except ValueError:
                return r.status, payload
        finally:
            c.close()

    def account(self, characters=None):
        rec = {"revision": 1, "characters": characters if characters is not None else {"c1": {}}}
        (self.store / "account-d100000000000001.json").write_text(json.dumps(rec), encoding="utf-8")


class HostedServerTests(ServerCase):
    def test_host_and_origin_checks(self):
        port = self.port
        self.assertEqual(self.call("GET", "/api/status")[0], 200)
        self.assertEqual(self.call("GET", "/api/status", headers={"Host": f"localhost:{port}"})[0], 200)
        for host in ("evil.example:%d" % port, f"127.0.0.2:{port}", "127.0.0.1", f"127.0.0.1:{port + 1}", ""):
            self.assertEqual(self.call("GET", "/api/status", headers={"Host": host})[0], 403, host)
            self.assertEqual(self.call("POST", "/api/select", {}, headers={"Host": host})[0], 403, host)
        self.assertEqual(self.call("POST", "/api/select", {})[0], 200)
        self.assertEqual(self.call("POST", "/api/select", {}, headers={"Origin": f"http://127.0.0.1:{port}"})[0], 200)
        self.assertEqual(self.call("POST", "/api/select", {}, headers={"Origin": f"http://localhost:{port}"})[0], 200)
        for origin in ("http://evil.example", f"http://127.0.0.2:{port}", f"https://127.0.0.1:{port}", "null"):
            self.assertEqual(self.call("POST", "/api/select", {}, headers={"Origin": origin})[0], 403, origin)
        # every other state-changing method: the same checks, and nothing done
        for method in ("PUT", "PATCH", "DELETE"):
            self.assertEqual(self.call(method, "/api/keep", {}, headers={"Origin": "http://evil.example"})[0], 403)
            self.assertEqual(self.call(method, "/api/keep", {}, headers={"Origin": f"http://127.0.0.1:{port}"})[0], 405)
        self.assertFalse((self.root / "data" / "saved-guardian").exists())

    def test_status_lists_what_is_off(self):
        status = self.call("GET", "/api/status")[1]
        self.assertIs(status["hosted"], True)
        self.assertEqual(sorted(status["disabled"]), ["icons", "names-download", "player-name"])

    def test_disabled_routes_answer_403_json(self):
        for path in ("/icon/abc.png", "/icon/", "/icon/..%2f..%2fsecret.png", "/icon/../../x"):
            self.assertEqual(self.call("GET", path), (403, DISABLED), path)
        for path in ("/api/names/fetch", "/api/player-name"):
            self.assertEqual(self.call("POST", path, {"name": "Someone"}), (403, DISABLED), path)
            self.assertEqual(self.call("POST", path, raw=b"not json"), (403, DISABLED), path)
        self.assertEqual(self.im.get_player_name(), "")
        with self.assertRaises(self.im.Refused):
            self.im.set_player_name("Someone")

    def test_restore_refuses_every_name_that_is_not_a_saved_file(self):
        guardians = self.store / "guardians"
        guardians.mkdir()
        (guardians / "1700000000-before-swap.json").write_text("{}", encoding="utf-8")
        (self.root / "outside.json").write_text("{}", encoding="utf-8")
        (self.store / "account-d100000000000001.json").write_text("{}", encoding="utf-8")
        bad = ["..", ".", "../account-d100000000000001.json", "../../outside.json", "..\\..\\outside.json", "a/b.json",
               "/etc/passwd", str(self.root / "outside.json"), "", None, 5, ["x.json"], {"a": 1}, "missing.json", "x.json\x00",
               ".hidden.json", "1700000000-before-swap.json/"]
        try:
            os.symlink(self.root / "outside.json", guardians / "9-link.json")
            bad.append("9-link.json")
        except (OSError, NotImplementedError):
            pass
        for name in bad:
            code, r = self.call("POST", "/api/guardians/restore", {"file": name})
            self.assertIn(code, (200, 500), name)
            self.assertIs(r.get("ok", False), False, (name, r))
            self.assertFalse((self.store / "guardian-swap.json").exists(), name)
        code, r = self.call("POST", "/api/guardians/restore", {"file": "1700000000-before-swap.json"})
        self.assertEqual((code, r.get("ok")), (200, True), r)
        self.assertEqual(json.loads((self.store / "guardian-swap.json").read_text(encoding="utf-8")),
                         {"file": "1700000000-before-swap.json"})

    def test_select_refuses_names_the_store_does_not_have(self):
        self.account({"c1": {}, "Hunter-2": {}})
        for key in ("../c1", "..", "c1/", "nobody", 5, ["c1"], {"k": 1}, "x" * 200, "c1\x00"):
            code, r = self.call("POST", "/api/select", {"key": key})
            self.assertIs(r.get("ok", False), False, (key, r))
            self.assertIsNone(self.im.SELECTED["key"])
        self.assertEqual(self.call("POST", "/api/select", {"key": "hunter-2"})[1], {"ok": True, "selected": "hunter-2"})
        self.assertEqual(self.call("POST", "/api/select", {"key": ""})[1], {"ok": True, "selected": None})

    def test_body_cap(self):
        cap = 256 * 1024
        self.assertEqual(cap, self.im.MAX_BODY)
        fits = b" " * (cap - 2) + b"{}"
        self.assertEqual(self.call("POST", "/api/select", raw=fits)[0], 200)
        code, r = self.call("POST", "/api/select", raw=fits + b" ")
        self.assertEqual((code, r["error"]), (413, "request too large"))
        self.assertEqual(self.call("POST", "/api/select", raw=b" " * (3 * cap))[0], 413)
        self.assertEqual(self.call("POST", "/api/select", raw=b"{}", headers={"Origin": "http://evil.example"})[0], 403)
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        c.putrequest("POST", "/api/select", skip_host=True)
        c.putheader("Host", f"127.0.0.1:{self.port}")
        c.putheader("Content-Length", "-5")
        c.endheaders()
        self.assertEqual(c.getresponse().status, 400)
        c.close()

    def test_responder_running_is_the_alive_file(self):
        im = self.im
        with mock.patch.object(im, "_proc_responder", side_effect=AssertionError("/proc scanned")), \
                mock.patch.object(im.subprocess, "run", side_effect=AssertionError("a process started")):
            self.assertTrue(im.responder_running(), "no alive file named: running as long as this runs")
            alive = self.root / "run" / "alive"
            with mock.patch.dict(os.environ, {"D1_RESPONDER_ALIVE_FILE": str(alive)}):
                self.assertFalse(im.responder_running())
                self.assertFalse(im.servers_may_run())
                alive.write_text("", encoding="utf-8")
                self.assertTrue(im.responder_running())

    def test_nothing_is_looked_for_and_nothing_connects(self):
        im = self.im
        staging = self.root / "data" / "staging" / "run1"
        staging.mkdir(parents=True)
        (staging / "server.env").write_text("D1_STORE_CONTROL=/elsewhere/c\nD1_PROFILE_PUSH_FILE=/elsewhere/p\n"
                                            "D1_ORACLE=/elsewhere/oracle\nD1_STORE=1\n", encoding="utf-8")
        import icon_net
        import manifest_fetch
        boom = AssertionError("a network helper was called")
        real_connect = socket.socket.connect

        def only_loopback(sock, address):
            if not (isinstance(address, tuple) and str(address[0]).startswith("127.")):
                raise AssertionError(f"connect to {address}")
            return real_connect(sock, address)
        real_create, real_info = socket.create_connection, socket.getaddrinfo

        def create_loopback(address, *a, **k):
            if not str(address[0]).startswith("127."):
                raise AssertionError(f"create_connection to {address}")
            return real_create(address, *a, **k)

        def info_loopback(host, *a, **k):
            if host not in ("127.0.0.1", None):
                raise AssertionError(f"name lookup of {host}")
            return real_info(host, *a, **k)
        patches = [mock.patch.object(manifest_fetch, "fetch", side_effect=boom),
                   mock.patch.object(icon_net, "real_address", side_effect=boom),
                   mock.patch.object(icon_net, "Connection", side_effect=boom),
                   mock.patch.object(icon_net, "get_icon", side_effect=boom),
                   mock.patch.object(socket, "create_connection", create_loopback),
                   mock.patch.object(socket, "getaddrinfo", info_loopback),
                   mock.patch.object(socket.socket, "connect", only_loopback),
                   mock.patch.object(im, "_discover_run_files", side_effect=AssertionError("run folder looked for")),
                   mock.patch.object(im, "_find_run", side_effect=AssertionError("run folder looked for"))]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        self.assertEqual(im._store_dir(), str(self.store))
        self.assertEqual(im._control_path(), str(self.root / "run" / "store-control.txt"))
        self.assertEqual(im._push_path(), str(self.root / "run" / "profile-push.bin"))
        self.assertNotEqual(im._oracle_path(), "/elsewhere/oracle")
        self.assertEqual(im._eboot_choice()[1] == "run D1_EBOOT", False)
        self.assertTrue(im.session_has_store())
        self.assertFalse(im.ensure_names(say=lambda *_: None))
        self.assertIn("Our servers", im.NAMES_STATUS["message"])
        self.assertFalse(im.lazy_icon("0123abcd.png"))
        for method, path in (("GET", "/icon/0123abcd.png"), ("POST", "/api/names/fetch"), ("POST", "/api/player-name"),
                             ("GET", "/api/items"), ("GET", "/api/status")):
            self.assertIn(self.call(method, path, {} if method == "POST" else None)[0], (200, 403), path)
        self.assertEqual(self.call("GET", "/icon/0123abcd.png")[0], 403)

    def test_confinement_check(self):
        im = self.im
        for ok in (self.store / "account-x.json", self.root / "data" / "work" / "a.bin", self.root / "data" / "new" / "deeper" / "f",
                   self.root / "run" / "store-control.txt", self.root / "run" / "profile-push.bin",
                   self.root / "run" / "profile-push.bin.tmp", self.root / "run" / "profile-push.item", self.root / "run" / "profile-push.soid"):
            self.assertEqual(im.W(str(ok)), str(ok))
        for bad in (self.root / "elsewhere.txt", self.store / ".." / "elsewhere.txt", self.root / "data" / ".." / ".." / "x",
                    self.root / "run" / "other.txt", self.root / "run" / "profile-push.bin.prev", self.root / "run" / "profile-push.evil",
                    Path(self.tmp.name).parent / "x", self.root / "storeX" / "f", self.root / "dataX"):
            with self.assertRaises(im.Refused, msg=str(bad)):
                im.W(str(bad))
        outside = self.root / "outside"
        outside.mkdir()
        try:
            os.symlink(outside, self.store / "linkdir")
            os.symlink(outside / "f", self.root / "data" / "linkfile")
            os.symlink(outside / "f", self.root / "run" / "profile-push.item")
        except (OSError, NotImplementedError):
            self.skipTest("symbolic links cannot be made here")
        for bad in (self.store / "linkdir" / "f", self.root / "data" / "linkfile", self.root / "run" / "profile-push.item"):
            with self.assertRaises(im.Refused, msg=str(bad)):
                im.W(str(bad))
        self.assertIsNotNone(im.data_tree_problem())

    def test_every_write_stays_in_the_session(self):
        """Run each writing path with the write calls recorded; every target is inside the store or data folder or is a named file."""
        im = self.im
        self.account({"c1": {}})
        (self.store / "guardians").mkdir()
        (self.store / "guardians" / "1-a.json").write_text("{}", encoding="utf-8")
        wrote = []
        real_open, real_replace, real_copy2 = builtins.open, os.replace, __import__("shutil").copy2
        real_makedirs, real_remove, real_copytree = os.makedirs, os.remove, __import__("shutil").copytree

        def mode_writes(mode):
            return any(c in mode for c in "wax+")

        def rec_open(file, mode="r", *a, **k):
            if isinstance(file, (str, os.PathLike)) and mode_writes(str(mode)):
                wrote.append(os.fspath(file))
            return real_open(file, mode, *a, **k)

        def rec_replace(src, dst, *a, **k):
            wrote.extend([os.fspath(src), os.fspath(dst)])
            return real_replace(src, dst, *a, **k)

        def rec_copy2(src, dst, *a, **k):
            wrote.append(os.fspath(dst))
            return real_copy2(src, dst, *a, **k)

        def rec_makedirs(name, *a, **k):
            wrote.append(os.fspath(name))
            return real_makedirs(name, *a, **k)

        def rec_remove(path, *a, **k):
            wrote.append(os.fspath(path))
            return real_remove(path, *a, **k)

        def rec_copytree(src, dst, *a, **k):
            wrote.append(os.fspath(dst))
            return real_copytree(src, dst, *a, **k)

        def fake_oracle(args):
            out = args[args.index("--out") + 1] if "--out" in args else args[args.index("--out-obj") + 1]
            with real_open(out, "wb") as f:
                f.write(bytes(im.ELEMENT_BYTES))
            return im._Ran("IDENTICAL", 0)

        stub = mock.Mock()
        stub.ensure_progressions_present = lambda obj: None
        obj = bytearray(im.PROFILE_BYTES)
        for s in range(340):
            obj[im.SLOTS + 32 * s:im.SLOTS + 32 * s + 2] = b"\xff\xff"
        with mock.patch.dict(sys.modules, {"dress_guardian": stub}), mock.patch.object(im.time, "sleep"), \
                mock.patch.object(im, "_oracle", fake_oracle), \
                mock.patch.object(builtins, "open", rec_open), mock.patch.object(os, "replace", rec_replace), \
                mock.patch.object(im.shutil, "copy2", rec_copy2), mock.patch.object(os, "makedirs", rec_makedirs), \
                mock.patch.object(os, "remove", rec_remove), mock.patch.object(im.shutil, "copytree", rec_copytree):
            im.set_name("Clan", "CL")
            im.control("set-xp 1")
            im.encode(im.PROFILE_TAG, bytes(im.PROFILE_BYTES), "profile")
            im.next_soid({"characters": {"c1": {"items": []}}}, obj)
            im.choose_saved_guardian("1-a.json")
            for tag in ("pre-equip", "pre-clan", "pre-talent", "pre-x"):
                im.backup_store(tag)
            with mock.patch.object(im.time, "strftime", distinct_stamps()):
                im.keep()
                im.keep()
            self.assertTrue(im.push(obj, (0x123, bytes(im.ELEMENT_BYTES)), "x")["ok"])
            self.assertEqual(im.set_name("", "")["ok"], True)
        self.assertGreater(len(wrote), 10)
        roots = [os.path.realpath(self.store), os.path.realpath(self.root / "data")]
        named = {os.path.realpath(self.root / "run" / n) for n in
                 ("store-control.txt", "profile-push.bin", "profile-push.bin.tmp", "profile-push.item", "profile-push.soid")}
        for path in wrote:
            real = os.path.realpath(path)
            self.assertTrue(real in named or any(real == r or real.startswith(r + os.sep) for r in roots), path)
        self.assertTrue(any(p.endswith("profile-push.item") for p in wrote))
        self.assertTrue((self.store / "guardian-name.json").is_file())
        self.assertLessEqual(len(list((self.root / "data" / "saved-guardian-backups").iterdir())), 3)

    def test_at_most_three_backups_and_links_in_the_store_are_not_followed(self):
        im = self.im
        self.account()
        secret = self.root / "secret.json"
        secret.write_text('{"secret": true}', encoding="utf-8")
        linked = True
        try:
            os.symlink(secret, self.store / "link.json")
        except (OSError, NotImplementedError):
            linked = False
        for i, tag in enumerate(("pre-equip", "pre-clan", "pre-talent", "pre-x", "pre-y")):
            dest = im.backup_store(tag)
            os.utime(dest, (time.time() - 100 + i, time.time() - 100 + i))
        kept = sorted(p.name for p in (self.root / "data" / "saved-guardian-backups").iterdir())
        self.assertEqual(len(kept), 3, kept)
        self.assertTrue(all(n.startswith(("pre-talent", "pre-x", "pre-y")) for n in kept), kept)
        for d in (self.root / "data" / "saved-guardian-backups").iterdir():
            self.assertTrue((d / "account-d100000000000001.json").is_file())
            if linked:
                self.assertFalse((d / "link.json").exists())
        with mock.patch.object(im.time, "strftime", distinct_stamps()):  # one backup folder per second otherwise
            im.keep()
            im.keep()
            im.keep()
        self.assertLessEqual(len(list((self.root / "data" / "saved-guardian-backups").iterdir())), 3)
        if linked:
            self.assertFalse((self.root / "data" / "saved-guardian" / "link.json").exists())


class DefaultModeTests(ServerCase):
    hosted = False

    def test_default_mode_is_what_it_was(self):
        im = self.im
        self.assertFalse(im.HOSTED)
        self.assertEqual(im.bind_address(), "127.0.0.1")
        self.assertEqual(im.BACKUP_KEEP, 10)
        status = self.call("GET", "/api/status")[1]
        self.assertIs(status["hosted"], False)
        self.assertEqual(status["disabled"], [])
        self.assertEqual(self.call("GET", "/icon/0123abcd.png")[0], 404)  # not the hosted 403
        self.assertEqual(im.W("/anywhere/at/all"), "/anywhere/at/all")
        self.assertIs(im.NO_FETCH(), False)
        with mock.patch.object(im, "_discover_run_files", return_value={"D1_STORE_CONTROL": "from-run"}):
            self.assertEqual(im._run_files(), {"D1_STORE_CONTROL": "from-run"})
        self.assertEqual(self.call("PUT", "/api/keep", {})[0], 501)

    def test_body_cap_applies_in_default_mode_too(self):
        cap = 256 * 1024
        self.assertEqual(self.call("POST", "/api/select", raw=b" " * (cap - 2) + b"{}")[0], 200)
        self.assertEqual(self.call("POST", "/api/select", raw=b" " * (cap + 1))[0], 413)

    def test_default_mode_restore_and_select_as_before(self):
        guardians = self.store / "guardians"
        guardians.mkdir()
        (guardians / "any name.json").write_text("{}", encoding="utf-8")
        self.assertEqual(self.call("POST", "/api/guardians/restore", {"file": "any name.json"})[1]["ok"], True)
        self.assertEqual(self.call("POST", "/api/select", {"key": "whatever"})[1], {"ok": True, "selected": "whatever"})
        self.im.SELECTED["key"] = None


if __name__ == "__main__":
    unittest.main()
