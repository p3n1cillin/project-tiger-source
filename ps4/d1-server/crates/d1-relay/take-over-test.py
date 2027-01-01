#!/usr/bin/env python3
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""Real d1-relay processes over the internet: three players with a game running, Our servers killed under them, then the host.

    take-over-test.py path/to/d1-relay

The games here are programs that hold a connection to the client's local port for as long as they run and sign in again on it after a loss, and
the servers answer with who they are and who they were asked by. Needs the internet (the players find each other through iroh's relays).
Linux only, as root (port 443 of a loopback address). Run by hand, not by CI. docs/players-pcs-take-over.md"""
import hashlib, json, os, re, signal, socket, subprocess, sys, tempfile, threading, time
from pathlib import Path

PACE, T0 = 1.0, time.time()
PORTS = (443, 4110)


def say(text):
    print(f"{time.time() - T0:6.1f} {text}", flush=True)


def serve(name, addrs, offset):
    """A set of game servers: every connection is told who answers."""
    def one(c):
        with c:
            while (line := c.recv(100)):
                c.sendall(f"{name}:{line.decode()}".encode())

    def accept(s):
        while True:
            threading.Thread(target=one, args=(s.accept()[0],), daemon=True).start()

    for a in addrs:
        for p in PORTS:
            s = socket.socket()
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            s.bind((a, p + offset))
            s.listen()
            threading.Thread(target=accept, args=(s,), daemon=True).start()


if sys.argv[1] == "servers":                              # a host's own, started by its client
    _, _, name, at, offset, doing = sys.argv
    serve(name, [at], int(offset))

    def status():                                         # what the activity host says the player does
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.bind((at, 4110 + int(offset)))
        while True:
            s.sendto(json.dumps({"status": {"details": Path(doing).read_text()}}).encode(), s.recvfrom(4096)[1])

    threading.Thread(target=status, daemon=True).start()
    ids = json.loads((Path(os.environ["D1_TAKEOVER_STORE"]) / "identities.json").read_text())
    print("d1-servers: ready", at, at, offset, flush=True)
    sys.stdin.read()                                      # the client is gone, or hosts no longer
    sys.exit()

if sys.argv[1] == "set":                                  # Our servers', started by the relay server
    serve("ours", [os.environ["D1R_LAB_ADDR"], os.environ["D1R_LOOP_ADDR"]], 0)
    Path(sys.argv[2]).write_text(str(os.getpid()))
    signal.pause()

RELAY, DIR = os.path.abspath(sys.argv[1]), Path(tempfile.mkdtemp(prefix="take-over-"))


class Ours:
    def __init__(self, port):
        self.port, self.proc, self.store = port, None, DIR / "store/together"
        self.store.mkdir(parents=True)
        keys, players = [], {}
        for i, n in enumerate(("Ana", "Bob", "Cyd", "Dan"), 5):
            keys.append({"tester": n.lower(), "key_sha256": hashlib.sha256(f"key-of-{n}".encode()).hexdigest(), "account": "a" + f"{i:012x}", "name": n})
            at = 0xD101000000000000 | i << 12
            players[n] = {"account": hex(at | 1), "character": hex(at | 0x101), "profile": hex(at | 0x201)}
            (self.store / f"account-{at | 1:016x}.json").write_text(json.dumps({"schema": 1, "account_soid": hex(at | 1), "revision": 7, "player": n}))
        (self.store / "identities.json").write_text(json.dumps({"schema": 1, "allocated": 9, "players": players}))
        (DIR / "keys.json").write_text(json.dumps({"keys": keys}))
        (self.store / "raid-checkpoints.json").write_text(json.dumps({"checkpoints": [[0xD101000000006101, 7, 2, "x", 9], [0xD101000000009101, 7, 1, "x", 9]], "looted": []}))
        (DIR / "on").write_text("")
        (DIR / "doing").write_text("Dust Palace")
        self.players = players

    def start(self):
        self.proc = subprocess.Popen(
            [RELAY, "server", "--listen", f"127.0.0.1:{self.port}", "--keys", DIR / "keys.json", "--launch-cmd", f"{sys.executable} {os.path.abspath(__file__)} set {DIR}/set.pid >/dev/null 2>&1 &", "--store-root", DIR / "store",
             "--log-root", DIR / "logs", "--addr-template", "127.99.{slot}.2", "--loop-template", "127.99.{slot}.1"],
            env={**os.environ, "D1R_TAKEOVER_FILE": str(DIR / "on")}, stdout=open(DIR / "ours.log", "a"), stderr=subprocess.STDOUT)


    def kill(self):
        self.proc.kill()
        self.proc.wait()
        os.kill(int((DIR / "set.pid").read_text()), signal.SIGKILL)


class Player:
    def __init__(self, n, name, score, url, me=None):
        self.name, self.dir, self.port, self.gone = name, DIR / name, 30000 + n * 1000, False
        self.dir.mkdir()
        (self.dir / "key").write_text(f"key-of-{name}")
        me = me or [sys.executable, os.path.abspath(__file__), "servers", name, f"127.99.{100 + n}.2", "22000", str(DIR / "doing")]
        env = {**os.environ, "D1_DIRECT": "1", "D1_TAKEOVER_DIR": str(self.dir / "take"), "D1_TAKEOVER_SERVE": json.dumps(me if score else []),
               "D1_TAKEOVER_PACE": str(int(PACE * 1000)), "D1_TAKEOVER_SCORE": str(score)}
        self.log = self.dir / "client.log"
        self.proc = subprocess.Popen(
            [RELAY, "client", "--url", url, "--key-file", self.dir / "key", "--install-id", name, "--release", "1", "--session", "together",
             "--lab-addr", f"127.98.{n}.2", "--loop-addr", f"127.98.{n}.1", "--port-offset", str(self.port), "--peer-net", f"127.{80 + n}"],
            env=env, stdout=open(self.log, "w"), stderr=subprocess.STDOUT, start_new_session=True)
        self.at, self.on, self.sign_ins = (f"127.98.{n}.2", 443 + self.port), None, 0
        threading.Thread(target=self.game, daemon=True).start()

    def game(self):
        """One process for the whole test, like the real one: it only ever sees its connection break."""
        while not self.gone:
            try:
                with socket.create_connection(self.at, 3) as s:
                    s.settimeout(5)
                    first = True
                    while True:
                        s.sendall(self.name.encode())
                        got = s.recv(100).decode()
                        if not got.endswith(":" + self.name):
                            break
                        self.sign_ins += first
                        first, self.on = False, got.split(":")[0]
                        time.sleep(0.3)
            except OSError:
                pass
            self.on = None
            time.sleep(0.3)

    def kill(self):
        self.gone = True
        os.killpg(self.proc.pid, signal.SIGKILL)

    def numbers(self):
        return set(re.findall(r"10\.78\.0\.\d+", self.log.read_text()))


def until(what, ok, most=90):
    end = time.time() + most
    while not ok():
        if time.time() > end:
            for p in players:
                print(f"--- {p.name}: on {p.on}\n" + "\n".join(p.log.read_text().splitlines()[-25:]))
            sys.exit(f"FAILED: {what}")
        time.sleep(0.1)
    say("OK " + what)


with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    free = s.getsockname()[1]
ours = Ours(free)
ours.start()
time.sleep(1)
players = [Player(1, "Ana", 50, f"ws://127.0.0.1:{free}/relay/v1"), Player(2, "Bob", 90, f"ws://127.0.0.1:{free}/relay/v1"),
           Player(3, "Cyd", 70, f"ws://127.0.0.1:{free}/relay/v1")]
ana, bob, cyd = players
try:
    until("all three play on Our servers", lambda: all(p.on == "ours" for p in players))
    company = lambda p: json.loads((p.dir / "take/company.json").read_text())["players"] if (p.dir / "take/company.json").exists() else []
    until("each knows the others, and has their own Guardian", lambda: all(
        len(company(p)) == 3 and json.loads((p.dir / "take/guardian.json").read_text())["player"] == p.name if (p.dir / "take/guardian.json").exists() else False for p in players))
    before = {p.name: p.numbers() for p in players}

    ours.kill()
    say("Our servers are killed under the running games")
    until("everybody plays on Bob's PC, the strongest", lambda: all(p.on == "Bob" for p in players))
    store = bob.dir / "take/store"
    assert json.loads((store / "identities.json").read_text())["players"] == {n: i for n, i in ours.players.items() if n != "Dan"}, "other ids"
    assert len(list(store.glob("account-*.json"))) == 3, "a Guardian is missing"
    assert json.loads((store / "raid-checkpoints.json").read_text())["checkpoints"] == [[0xD101000000006101, 7, 2, "x", 9]], "the raid"

    bob.kill()
    say("Bob's PC is gone")
    until("Cyd's PC takes over, and Ana is there", lambda: cyd.on == ana.on == "Cyd")

    ours.start()
    say("Our servers are back")
    time.sleep(15 * PACE)
    assert cyd.on == ana.on == "Cyd", "taken out of a strike"
    say("OK nobody is taken out of their strike")
    (DIR / "doing").write_text("Orbit")
    until("both play on Our servers again", lambda: cyd.on == ana.on == "ours")
    for p in players:
        assert len(before[p.name]) == 1 and p.numbers() == before[p.name], f"{p.name}'s number changed: {before[p.name]} {p.numbers()}"
    assert all("key-of-" not in f.read_text(errors="replace") for f in DIR.rglob("*.log")), "a key in a log"
    for p in (ana, cyd):
        p.kill()
    players[:] = [Player(4, "Dan", 50, f"ws://127.0.0.1:{free}/relay/v1", ["false"])]
    until("Dan plays on Our servers", lambda: players[0].on == "ours" and len(company(players[0])) == 1)
    ours.kill()
    say("Our servers are killed, and Dan's PC can't start any")
    time.sleep(40 * PACE)
    ours.start()
    until("Dan is back on Our servers", lambda: players[0].on == "ours", 30)
    say(f"PASSED: no game and no client was restarted; sign-ins: Ana {ana.sign_ins}, Cyd {cyd.sign_ins}")
finally:
    for p in players:
        if not p.gone:
            p.kill()
    ours.kill()
