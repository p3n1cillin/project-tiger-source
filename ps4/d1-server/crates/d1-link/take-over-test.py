#!/usr/bin/env python3
# SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
# SPDX-License-Identifier: GPL-2.0-or-later
"""take-over-test.py D1-LINK: three players' PCs take over from Our servers, with real d1-link processes (by hand: it needs the internet,
about 5 minutes). Stand-ins: the website and Our servers (one small HTTP server each), the launcher (this script), and instead of the
game's servers a port that answers whose PC it is and which Guardian copies it was given."""
import http.server, json, os, shutil, socket, subprocess, sys, tempfile, threading, time
from pathlib import Path

LINK, PACE, T0 = sys.argv[1], 2, time.time()
ROOT = Path(tempfile.mkdtemp(prefix="take-over-"))
nodes, site = {}, {"on": True}


def log(*a):
    print(f"{time.time() - T0:6.1f}", *a, flush=True)


class Web(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def reply(self, status, body):
        self.send_response(status); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)

    def do_GET(self): self.reply(400, b"")       # a WebSocket is asked for here: the relay's own answer to a plain request

    def do_POST(self):
        body, who = json.loads(self.rfile.read(int(self.headers["Content-Length"]))), self.headers["Authorization"][7:]
        if self.path == "/relay/v1":
            return self.reply(200, json.dumps({"schema": 1, "player": who, "characters": {}}).encode())
        if not site["on"]:
            return self.reply(503, b"")
        nodes[who] = body["node"]
        peers = [{"node": n, "rank": 0} for w, n in nodes.items() if w != who]
        self.reply(200, json.dumps({"relay_url": f"ws://127.0.0.1:{ours_port}/relay/v1", "update": 0, "peers": peers}).encode())


def serve(port=0):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", port), Web)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


class Pc:
    def __init__(self, name, score, port):
        self.name, self.port, self.dir, self.plan, self.kids = name, port, ROOT / name, "home", []
        self.own = self.dir / "takeover"
        self.own.mkdir(parents=True)
        self.relay = socket.create_server(("127.0.0.1", 0))
        threading.Thread(target=self.servers, daemon=True).start()
        self.node = subprocess.Popen([LINK, "peers", "--api", f"http://127.0.0.1:{web.server_port}/api/peers", "--dir", self.dir, "--open-file",
                                      self.own / "open.json", "--release", "1", "--score", str(score), "--pace", str(PACE)],
                                     env={**os.environ, "D1_LINK_KEY": name}, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.tell("playing")
        threading.Thread(target=self.follow, daemon=True).start()

    def tell(self, word):
        self.node.stdin.write(word + "\n"); self.node.stdin.flush()

    def servers(self):                            # the relay server's place
        while True:
            c, _ = self.relay.accept()
            c.recv(1)
            try: copies = (self.own / "copies/import.tsv").read_text()
            except OSError: copies = ""
            c.sendall(json.dumps([self.name, sorted(json.loads((Path(r.split("\t")[1]) / "account-copy.json").read_text())["player"] for r in copies.splitlines())]).encode())
            c.close()

    def stop(self):
        for k in self.kids: k.kill(); k.wait()
        self.kids = []
        (self.own / "open.json").unlink(missing_ok=True)

    def follow(self):
        for line in self.node.stdout:
            if " plan " not in line: continue
            word = line.split()[2:]
            self.stop()
            log(self.name, "plan", word[0])
            common = ["--identity", self.own / "identity.txt", "--key-file", self.own / "key.txt", "--name", self.name, "--release", "1", "--guardian", self.dir / "guardian.json"]
            if word[0] == "host":
                shutil.rmtree(self.own / "copies", ignore_errors=True)
                self.kids = [subprocess.Popen([LINK, "host", "--relay-port", str(self.relay.getsockname()[1]), "--keys", self.own / "keys.json", "--code-file",
                                               self.own / "code.txt", "--copies", self.own / "copies", *common], stdout=open(self.dir / "link.log", "a"))]
            elif word[0] == "join":
                self.kids = [subprocess.Popen([LINK, "join", "--port", str(self.port), *common], env={**os.environ, "D1_LINK_CODE": word[1]}, stdout=open(self.dir / "link.log", "a"))]
            self.plan = word[0]

    def reaches(self):
        """Whose servers this PC's game would be on, and the Guardians there."""
        try:
            with socket.create_connection(("127.0.0.1", self.port), 2) as c:
                c.settimeout(5)
                c.sendall(b"?")                  # the caller speaks first, as the relay client does
                return json.loads(c.makefile().read())
        except (OSError, ValueError):
            return None


def until(what, test, most=150):
    end = time.time() + most
    while time.time() < end:
        hosts = [p.name for p in pcs if p.plan == "host" and p.node.poll() is None]
        assert len(hosts) <= 1, f"two hosts: {hosts}"
        if test():
            return log("OK", what)
        time.sleep(0.2)
    sys.exit(f"FAILED: {what}: " + str([(p.name, p.plan, p.reaches(), (p.dir / "link.log").read_text()) for p in pcs]))


web, ours = serve(), serve()
ours_port = ours.server_port
pcs = []
try:
    pcs = [Pc("Ana", 16, 47801), Pc("Bob", 64, 47802), Pc("Cyd", 32, 47803)]
    ana, bob, cyd = pcs
    until("three known to each other, each with a copy of their own Guardian", lambda: all((p.dir / "guardian.json").exists() for p in pcs) and
          all(len(json.loads((p.dir / "peers.json").read_text() if (p.dir / "peers.json").exists() else "[]")) == 2 for p in pcs))
    ours.shutdown(); ours.server_close(); site["on"] = False
    log("Our servers and the website are killed")
    until("Bob hosts, Ana and Cyd are there with their Guardians", lambda: bob.plan == "host" and
          all((p.reaches() or [""])[0] == "Bob" and {"Bob", p.name} <= set(p.reaches()[1]) for p in (ana, cyd)))
    for k in bob.kids: k.kill()
    bob.node.kill(); log("Bob's PC is gone")
    until("Cyd hosts, Ana is there", lambda: cyd.plan == "host" and (ana.reaches() or [""])[0] == "Cyd" and "Ana" in ana.reaches()[1])
    ours = serve(ours_port); log("Our servers are back")
    until("Ana goes home", lambda: ana.plan == "home")
    assert cyd.plan == "host" or ana.plan == "home"
    until("Cyd goes home once nobody plays there any more", lambda: cyd.plan == "home")
    log("PASSED")
finally:
    for p in pcs:
        p.stop(); p.node.kill()
    shutil.rmtree(ROOT, ignore_errors=True)
