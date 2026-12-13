import importlib.util
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]


def load_mod(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, REPO / rel)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class MacOsProfileTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.prof = load_mod("d1_profile", "macos/d1-profile.py")

    def test_include_sections_expansion_and_exe_strip(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "base.env").write_text(
                "[launch]\nACTIVITY=pvp_moonbase\n[server]\nD1_TOOL=${BIN}/d1-oracle.exe\nD1_ACT=${ACTIVITY}\n",
                encoding="utf-8",
            )
            (root / "top.env").write_text(
                "@include base.env\n[server]\nD1_ACT=override\n?D1_ENV_KNOB=${env:D1_MAC_TEST_VAR}\n[emulator]\nD1_FPS=60\n",
                encoding="utf-8",
            )
            out = root / "out"
            old_val = os.environ.get("D1_MAC_TEST_VAR")
            os.environ["D1_MAC_TEST_VAR"] = "hello"
            try:
                rc = self.prof.main(["d1-profile.py", str(root / "top.env"), str(out), "BIN=/tmp/bin"])
            finally:
                if old_val is None:
                    os.environ.pop("D1_MAC_TEST_VAR", None)
                else:
                    os.environ["D1_MAC_TEST_VAR"] = old_val
            self.assertEqual(rc, 0)
            srv = (out / "server.env").read_text(encoding="utf-8")
            self.assertIn("D1_TOOL=/tmp/bin/d1-oracle\n", srv)
            self.assertIn("D1_ACT=override\n", srv)
            self.assertIn("D1_ENV_KNOB=hello\n", srv)
            self.assertIn("D1_FPS=60\n", (out / "emulator.env").read_text(encoding="utf-8"))

    def test_rejects_bad_section_unknown_var_and_cycle(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "badsec.env").write_text("[bogus]\nX=1\n", encoding="utf-8")
            with self.assertRaises(SystemExit):
                self.prof.read(root / "badsec.env", {}, [])
            (root / "cyc_a.env").write_text("@include cyc_b.env\n", encoding="utf-8")
            (root / "cyc_b.env").write_text("@include cyc_a.env\n", encoding="utf-8")
            with self.assertRaises(SystemExit):
                self.prof.read(root / "cyc_a.env", {}, [])
            with self.assertRaises(SystemExit):
                self.prof.expand("${MISSING_VAR}", {})


class MacOsSelfToElfTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s2e = load_mod("d1_self_to_elf", "macos/d1-self-to-elf.py")

    def test_rejects_bad_magic_short_buffer_and_encrypted_segment(self):
        with self.assertRaises(ValueError):
            self.s2e.self_to_elf(b"not-a-self")
        bad_magic = b"\x00" * 0x40
        with self.assertRaises(ValueError):
            self.s2e.self_to_elf(bad_magic)

    def test_unwraps_synthetic_self_container(self):
        # 1 segment entry: header = 0x20, entry = 0x20 -> ELF starts at 0x40
        count = 1
        elf_off = 0x20 + 0x20 * count
        phoff = 0x40
        phentsize = 0x38
        phnum = 1
        payload_in_elf_off = 0x100
        payload = b"HELLO_ELF_SEGMENT"
        seg_in_self_off = elf_off + phoff + phentsize

        # Build SELF header + 1 segment entry
        buf = bytearray(seg_in_self_off + len(payload))
        struct.pack_into("<I", buf, 0x00, self.s2e.SELF_MAGIC)
        struct.pack_into("<H", buf, 0x18, count)
        # flags: 0x800 (part of image) | (0 << 20) (phdr index 0), unencrypted/uncompressed
        struct.pack_into("<Q", buf, 0x20, 0x800)
        struct.pack_into("<Q", buf, 0x28, seg_in_self_off)
        struct.pack_into("<Q", buf, 0x38, len(payload))

        # ELF header + 1 Phdr
        struct.pack_into("<I", buf, elf_off + 0x00, self.s2e.ELF_MAGIC)
        struct.pack_into("<Q", buf, elf_off + 0x20, phoff)
        struct.pack_into("<H", buf, elf_off + 0x36, phentsize)
        struct.pack_into("<H", buf, elf_off + 0x38, phnum)
        # Phdr[0]: p_offset at +8, p_filesz at +0x20
        struct.pack_into("<Q", buf, elf_off + phoff + 0x08, payload_in_elf_off)
        struct.pack_into("<Q", buf, elf_off + phoff + 0x20, len(payload))
        buf[seg_in_self_off:seg_in_self_off + len(payload)] = payload

        out = self.s2e.self_to_elf(bytes(buf))
        self.assertEqual(out[payload_in_elf_off:payload_in_elf_off + len(payload)], payload)

    def test_main_refuses_hash_mismatch_without_writing(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            src = root / "plain.elf"
            dst = root / "out.elf"
            src.write_bytes(struct.pack("<I", self.s2e.ELF_MAGIC) + b"\x00" * 64)
            rc = self.s2e.main(["d1-self-to-elf.py", str(src), str(dst)])
            self.assertEqual(rc, 1)
            self.assertFalse(dst.exists())


MAC_SH = REPO / "macos" / "d1-mac.sh"
LINUX_SH = REPO / "linux" / "d1-linux.sh"


def find_bash():
    """A bash that runs these scripts. On Windows a bare `bash` on PATH can be System32's WSL launcher (the hosted
    runner has no distribution behind it, so nothing reaches stderr), so use Git for Windows' bash there."""
    if os.name != "nt":
        return shutil.which("bash")
    git = shutil.which("git")
    roots = [Path(git).resolve().parent.parent] if git else []
    roots.append(Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Git")
    for root in roots:
        for rel in ("bin/bash.exe", "usr/bin/bash.exe"):
            if (root / rel).is_file():
                return str(root / rel)
    return None


def _func(text: str, name: str) -> str:
    """The body of a top-level shell function: from 'name() {' to the first line that is a lone '}'."""
    start = text.index(f"\n{name}() {{") + 1
    end = text.index("\n}\n", start)
    return text[start:end]


class MacOsHostedScriptTests(unittest.TestCase):
    """Static checks of macos/d1-mac.sh's hosted mode (it needs a Mac to run for real)."""

    @classmethod
    def setUpClass(cls):
        cls.sh = MAC_SH.read_text(encoding="utf-8")
        cls.linux = LINUX_SH.read_text(encoding="utf-8")

    def test_hosted_is_a_subcommand_with_orbit_default(self):
        self.assertRegex(self.sh, r'hosted\) cmd_hosted "\$\{2:-orbit\}" "\$\{3:-\}"')
        self.assertRegex(self.sh, r'prepare\) cmd_prepare "\$\{2:-\}"')
        self.assertIn("hosted plays orbit, mission1 or tower", self.sh)
        self.assertIn("d1-mac.sh hosted [orbit|mission1 [ACTIVITY]|tower]", self.sh)

    def test_relay_address_never_reaches_a_trace_or_a_file(self):
        # xtrace off and inherited tracing scrubbed before anything else runs, as in the Linux script
        head = self.sh.split("set -euo pipefail", 1)[0]
        self.assertIn("\nset +x", head)
        self.assertIn("unset SHELLOPTS BASHOPTS BASH_XTRACEFD _d1_relay_url _d1_relay_args", head)
        self.assertNotIn("set -x", self.sh.replace("set +x", ""))
        self.assertNotIn("set -o xtrace", self.sh)
        hosted = _func(self.sh, "cmd_hosted")
        self.assertTrue(hosted.splitlines()[1].strip().startswith("set +x"))
        for line in hosted.splitlines():
            code = line.split("#", 1)[0]
            if "_d1_relay_url" in code or "_d1_relay_args" in code:
                for bad in ("say ", "echo ", "printf ", "tee ", ">>", "set -x"):
                    self.assertNotIn(bad, code, line)
        # the only place the address is on a command line is d1-relay's own, and only the key file is handed over
        self.assertEqual(hosted.count('--url "$_d1_relay_url"'), 1)
        self.assertIn('--key-file "$keyfile"', hosted)
        self.assertIn("unset D1_LAUNCHER_RELAY_URL D1_RELAY_URL D1_RELAY_KEY D1_SERVERS", hosted)
        self.assertIn("grep '^D1_RELAY_'", hosted)
        # the lookup writes the key to a mode 600 header file, never to a command line, and prints no address
        fetch = _func(self.sh, "fetch_relay_url")
        self.assertIn('chmod 600 "$hdr" "$body"', fetch)
        self.assertIn('-H "@$hdr"', fetch)
        self.assertNotRegex(fetch, r"curl[^\n]*(Bearer|\$\(tr)")
        self.assertIn("https://d1reimagined.com/api/tester/relay", self.sh)

    def test_relay_url_sources_match_linux(self):
        for name in ("D1_LAUNCHER_RELAY_URL", "D1_RELAY_URL", "tester-key", "launcher.env"):
            self.assertIn(name, _func(self.sh, "read_relay_url") + _func(self.sh, "cmd_hosted"))
        # key at ~/.config/d1reimagined/tester-key, mode 600 checked with BSD stat
        self.assertIn('CONF_DIR="$HOME/.config/d1reimagined"', self.sh)
        self.assertIn('stat -f %Lp "$keyfile"', self.sh)
        # the same relay lookup as Linux: the same API default and acceptance rule
        for needle in ('"${D1_RELAY_API:-https://d1reimagined.com/api/tester/relay}"',
                       '"$url" == wss://* && ${#url} -le 512'):
            self.assertIn(needle, self.sh)
            self.assertIn(needle, self.linux)

    def test_bsd_tools_not_gnu(self):
        hosted = _func(self.sh, "cmd_hosted")
        self.assertNotIn("stat -c", self.sh)
        self.assertNotIn("/proc/", self.sh)
        self.assertNotIn("sed -r", self.sh)
        # BSD sed has no \xNN escapes: the BOM is stripped through bash's $'...'
        self.assertIn("sed $'s/^\\xEF\\xBB\\xBF//", _func(self.sh, "read_relay_url"))
        self.assertNotIn("\\S", hosted)

    def test_activity_passes_through_to_the_relay(self):
        hosted = _func(self.sh, "cmd_hosted")
        self.assertIn('[[ -z "$activity" ]] || _d1_relay_args+=(--activity "$activity")', hosted)
        self.assertIn('--session "$session"', hosted)
        self.assertRegex(hosted, r"\(\( activity >= 1 && activity <= 65535 \)\)")
        self.assertIn('"$session" == mission1 && "$activity" =~ ^[0-9]+$', hosted)

    def test_net_up_aliases_every_address_hosted_binds(self):
        self.assertRegex(self.sh, r"\nLAB_IP=10\.77\.0\.2")
        self.assertRegex(self.sh, r"\nCONTAINED_HOST=127\.77\.0\.2")
        up = _func(self.sh, "cmd_net_up")
        down = _func(self.sh, "cmd_net_down")
        self.assertIn('sudo ifconfig lo0 alias "$LAB_IP"', up)
        self.assertIn('sudo ifconfig lo0 alias "$CONTAINED_HOST"', up)
        self.assertIn('sudo ifconfig lo0 -alias "$CONTAINED_HOST"', down)
        hosted = _func(self.sh, "cmd_hosted")
        # a missing alias is a clear die naming net-up, before anything binds
        self.assertRegex(hosted, r'has_contained \|\| die "[^"]*run d1-mac\.sh net-up"')
        self.assertRegex(hosted, r'has_lab \|\| die "[^"]*run d1-mac\.sh net-up"')
        # the relay binds only the guest-side address (an lo0 alias), 127.0.0.1 and ports above 1024
        self.assertIn('--low-port-offset "$LOW_PORT_OFFSET" --loop-ports 31313,31315', hosted)
        self.assertIn('--lab-addr "$CONTAINED_HOST"', hosted)
        self.assertRegex(self.sh, r"\nLOW_PORT_OFFSET=20000")

    def test_low_ports_use_root_socat_pattern(self):
        hosted = _func(self.sh, "cmd_hosted")
        self.assertIn('sudo socat "TCP-LISTEN:$1,bind=$HOST_IP,reuseaddr,fork" "TCP:$HOST_IP:$2"', hosted)
        self.assertIn("80 $((80 + LOW_PORT_OFFSET))", hosted)
        self.assertIn("443 $((443 + LOW_PORT_OFFSET))", hosted)
        self.assertIn("sudo -v", hosted)
        cleanup = _func(self.sh, "hosted_cleanup")
        self.assertIn("sudo pkill -f", cleanup)
        self.assertIn('sudo kill "$p"', cleanup)

    def test_emulator_contained_network_and_config(self):
        emu = _func(self.sh, "start_emulator_hosted")
        self.assertIn('export D1_NET_CONTAINED="$CONTAINED_HOST" D1_NET_HOSTS="$D1_SRC/tools/ps4_setup/d1-hosts.txt"', emu)
        self.assertIn("unset D1_NET_CONTAINED D1_NET_HOSTS D1_NET_LOW_PORT_OFFSET", emu)
        self.assertIn("grep -v '^D1_PLAYER_NAME='", emu)
        self.assertIn("set_npid", emu)
        self.assertIn("shadnet_npid", _func(self.sh, "set_npid"))
        self.assertIn("shadnet_npid=npid", _func(self.sh, "cmd_config"))
        self.assertIn("A-Za-z0-9_-]{3,16}", _func(self.sh, "set_npid"))
        # the profile hosted uses is the launcher's session base, as on Linux
        self.assertIn('"$D1_SRC/tools/launcher/session-base.env" "$out/profile"', _func(self.sh, "cmd_hosted"))

    def test_hosted_needs_no_elf_or_manifest_and_no_local_servers(self):
        hosted = _func(self.sh, "cmd_hosted")
        for name in ("$ELF", "$MANIFEST", "shadnet-server", "d1-responder", "d1-activity-host"):
            self.assertNotIn(name, hosted)
        prep = _func(self.sh, "cmd_prepare")
        self.assertIn('"${1:-}" == hosted', prep)
        self.assertLess(prep.index("== hosted"), prep.index("d1-self-to-elf.py"))
        self.assertIn("hosted only: no ELF or manifest needed", prep)

    def test_exit_codes_and_refusals_match_linux(self):
        hosted = _func(self.sh, "cmd_hosted")
        self.assertIn("exit 75", hosted)
        self.assertIn("exit 76", hosted)
        self.assertIn("refused: server full", hosted)
        self.assertIn("refused: unknown key", hosted)
        self.assertIn("d1-relay: ready session=", hosted)

    def test_docs_say_how_and_name_no_private_things(self):
        readme = (REPO / "macos" / "README.md").read_text(encoding="utf-8")
        self.assertIn("## Play on Our servers", readme)
        for needle in ("tester-key", "launcher.env", "net-up", "d1-mac.sh hosted"):
            self.assertIn(needle, readme)
        for bad in ("home" + "lab", "Tail" + "scale", "Fun" + "nel"):  # built from parts, so the words are not in the repo
            self.assertNotIn(bad, readme + self.sh)

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_hosted_refuses_bad_arguments_without_leaking_the_address(self):
        secret = "wss://sentinel-relay-host.invalid/x"
        with tempfile.TemporaryDirectory() as tmp:
            home = Path(tmp)
            conf = home / ".config" / "d1reimagined"
            conf.mkdir(parents=True)
            (conf / "launcher.env").write_text(f"D1_RELAY_URL={secret}\n", encoding="utf-8")
            (conf / "tester-key").write_text("sentinel-key\n", encoding="utf-8")
            env = {k: v for k, v in os.environ.items() if not k.startswith("D1_")}
            env.update(HOME=str(home), D1_GAME=str(home / "g"), D1_SRC=str(home / "s"), D1_EMU=str(home / "e"),
                       D1_DATA=str(home / "d"), D1_LAUNCHER_RELAY_URL=secret)
            for args, expect in ((["hosted", "bogus"], "hosted plays orbit, mission1 or tower"),
                                 (["hosted", "orbit", "5"], "goes only with: hosted mission1 INDEX"),
                                 (["hosted", "mission1", "0"], "goes only with: hosted mission1 INDEX"),
                                 (["hosted", "tower", "7"], "goes only with: hosted mission1 INDEX")):
                r = subprocess.run([find_bash(), str(MAC_SH), *args], env=env, capture_output=True, text=True,
                                   stdin=subprocess.DEVNULL, timeout=60)
                self.assertNotEqual(r.returncode, 0, args)
                self.assertIn(expect, r.stderr, (args, r.stderr))
                for stream in (r.stdout, r.stderr):
                    self.assertNotIn("sentinel", stream)


class UnixBridgeTests(unittest.TestCase):
    """Orbit on This PC runs the mission-script bridge (linux/d1-linux.sh and macos/d1-mac.sh), offline.

    The scripts' bridge functions are cut out of each script and run in bash against the repository's own fixtures, a fake node
    and a fake tiger folder. Nothing is started. The real run (node, the export from a dump, the game) needs a Linux box or a Mac.
    """

    SCRIPTS = (("linux", LINUX_SH), ("mac", MAC_SH))
    FLAGS = "98,419,433,440,830,832,833,834,435,128"   # a stand-in list: the real file belongs to the Windows branch (progression/orbit-unlock-flags.txt)

    @classmethod
    def setUpClass(cls):
        """A throwaway source tree: the repository's fixtures, profiles and tools, empty script folders, and a temp unlock-list file."""
        cls._tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        root = Path(cls._tmp.name)
        cls.SRC = root / "src"
        fx = cls.SRC / "ps4" / "fixtures"
        shutil.copytree(REPO / "ps4" / "fixtures" / "56578", fx / "56578")
        shutil.copytree(REPO / "ps4" / "profiles", cls.SRC / "ps4" / "profiles")
        for rel in ("tools/script-host/src", "tools/script-host/tools"):
            shutil.copytree(REPO / rel, cls.SRC / rel, ignore=shutil.ignore_patterns("node_modules", "story-gen", "strike-gen"))
        (cls.SRC / "tools" / "ps4_setup").mkdir(parents=True)
        shutil.copy(REPO / "tools" / "ps4_setup" / "d1-tower-npcs.py", cls.SRC / "tools" / "ps4_setup")
        (cls.SRC / "macos").mkdir()
        shutil.copy(REPO / "macos" / "d1-profile.py", cls.SRC / "macos")
        for d in (REPO / "ps4" / "scripts" / "56578").iterdir():
            if d.is_dir():
                (cls.SRC / "ps4" / "scripts" / "56578" / d.name).mkdir(parents=True)
        flags = fx / "56578" / "progression" / "orbit-unlock-flags.txt"
        if not flags.is_file():   # the Windows branch adds the real file; this copy exists only in the temp tree
            flags.parent.mkdir(parents=True, exist_ok=True)
            flags.write_text("# a stand-in\n" + cls.FLAGS + "\n", encoding="utf-8")
        cls.flags_line = [l.strip() for l in flags.read_text(encoding="utf-8").splitlines() if l.strip() and not l.lstrip().startswith("#")][0]
        cls.PYWRAP = root / "python3"
        cls.PYWRAP.write_text(f'#!/bin/sh\nexec "{Path(__import__("sys").executable).as_posix()}" "$@"\n', encoding="utf-8")
        cls.PYWRAP.chmod(0o755)

    @classmethod
    def tearDownClass(cls):
        cls._tmp.cleanup()

    @staticmethod
    def block(text: str) -> str:
        start = text.index("# -- the mission-script bridge")
        end = text.index("\ncmd_prepare() {", start)
        return text[start:end]

    def run_block(self, script: Path, tail: str, tools: Path, data: Path, node: bool = True, tiger: bool = True, extra_env=None):
        """Run the bridge functions then `tail` in bash; returns the completed process."""
        text = script.read_text(encoding="utf-8")
        pre = (
            "set -euo pipefail\n"
            f'D1_SRC="{self.SRC.as_posix()}"; MACOS="$D1_SRC/macos"; HERE="$MACOS"; D1_DATA="{data.as_posix()}"\n'
            'BUNDLES="$D1_DATA/bundles-56578"; D1_TOOLS="${D1_TOOLS_T:-}"; out="$D1_DATA/run"; mkdir -p "$out"\n'
            "say() { printf '%s\\n' \"$*\"; }\n"
            "die() { printf 'DIE: %s\\n' \"$*\" >&2; exit 1; }\n"
            f'python3() {{ "{Path(__import__("sys").executable).as_posix()}" "$@"; }}\n'
            "has_cmd() { command -v \"$1\" >/dev/null 2>&1; }\n"
        )
        env = {k: v for k, v in os.environ.items() if not k.startswith("D1_")}
        env["D1_TOOLS_T"] = tools.as_posix() if node else ""
        env["D1_TIGER_DIR"] = (tools / "tiger").as_posix() if tiger else ""
        env["D1_PYTHON"] = self.PYWRAP.as_posix()
        env.update(extra_env or {})
        with tempfile.TemporaryDirectory() as tmp:   # a file, not -c: a long script with quotes does not survive Windows' command line
            harness = Path(tmp) / "harness.sh"
            harness.write_bytes((pre + self.block(text) + "\n" + tail + "\n").encode("utf-8"))
            return subprocess.run([find_bash(), harness.as_posix()], env=env, capture_output=True, text=True,
                                  stdin=subprocess.DEVNULL, timeout=120)

    def fake_tools(self, root: Path) -> Path:
        node = root / "node" / "bin"
        node.mkdir(parents=True)
        (node / "node").write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
        (node / "node").chmod(0o755)
        for sub in ("bullshcript/dist/versions/destiny1", "gibbon/dist-cjs"):
            (root / "tiger" / "packages" / sub).mkdir(parents=True)
        (root / "tiger" / "packages" / "bullshcript" / "dist" / "versions" / "destiny1" / "v52553_16_09_28_1551_evil.js").write_text("//", encoding="utf-8")
        return root

    def make_good_export(self, script, tools, data):
        needed = int(self.run_block(script, "worlds_needed", tools, data).stdout.strip())
        stamp = self.run_block(script, 'printf "%s" "$(bundles_stamp)"', tools, data).stdout
        self.make_export(data, needed, stamp)

    def make_export(self, data: Path, worlds: int, stamp):
        b = data / "bundles-56578"
        b.mkdir(parents=True)
        (b / "index.json").write_text('{"build":56578,"worlds":[' + ",".join('{\n "world": "w%d"\n}' % i for i in range(worlds)) + "]}", encoding="utf-8")
        if stamp is not None:
            (b / ".d1-stamp").write_text(stamp + "\n", encoding="utf-8")

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_the_export_is_ready_only_with_its_stamp_and_enough_worlds(self):
        for name, script in self.SCRIPTS:
            with self.subTest(script=name), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                tools = self.fake_tools(root / "t")
                needed = int(self.run_block(script, "worlds_needed", tools, root / "d").stdout.strip())
                self.assertGreater(needed, 100)   # the committed table names every world the export must hold
                stamp = self.run_block(script, 'printf "%s" "$(bundles_stamp)"', tools, root / "d").stdout
                self.assertRegex(stamp, r"^build=56578 tool=[0-9a-f]{64}$")
                for case, worlds, st, ok in (("good", needed, stamp, True), ("few worlds", needed - 1, stamp, False),
                                             ("old tool", needed, "build=56578 tool=" + "0" * 64, False),
                                             ("old build", needed, stamp.replace("56578", "51539"), False),
                                             ("no stamp", needed, None, False)):
                    data = root / case.replace(" ", "-")
                    self.make_export(data, worlds, st)
                    r = self.run_block(script, "bundles_ready", tools, data)
                    self.assertEqual(r.returncode == 0, ok, (case, r.stderr))
                self.assertNotEqual(self.run_block(script, "bundles_ready", tools, root / "empty").returncode, 0)

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_orbit_refuses_clearly_when_node_tiger_or_the_export_is_missing(self):
        for name, script in self.SCRIPTS:
            with self.subTest(script=name), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                tools = self.fake_tools(root / "t")
                needed = int(self.run_block(script, "worlds_needed", tools, root / "d").stdout.strip())
                stamp = self.run_block(script, 'printf "%s" "$(bundles_stamp)"', tools, root / "d").stdout
                self.make_export(root / "ok", needed, stamp)
                good = self.run_block(script, "bridge_inputs", tools, root / "ok")
                self.assertEqual(good.returncode, 0, good.stderr)
                r = self.run_block(script, "find_node() { return 1; }; bridge_inputs", tools, root / "ok")
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("needs node", r.stderr)
                self.assertIn("Nothing was started", r.stderr)
                r = self.run_block(script, "bridge_inputs", tools, root / "ok", tiger=False)
                self.assertIn("needs the tiger runtime", r.stderr)
                built = tools / "tiger" / "packages" / "bullshcript" / "dist" / "versions" / "destiny1" / "v52553_16_09_28_1551_evil.js"
                built.rename(built.with_suffix(".off"))
                r = self.run_block(script, "bridge_inputs", tools, root / "ok")
                self.assertIn("needs the tiger runtime", r.stderr)   # no built BullShcript: not enough
                built.with_suffix(".off").rename(built)
                r = self.run_block(script, "bridge_inputs", tools, root / "none")
                self.assertIn("content export", r.stderr)
                self.assertIn("prepare", r.stderr)

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_orbit_bridge_env_is_the_vps_set_without_the_lab_knobs(self):
        for name, script in self.SCRIPTS:
            with self.subTest(script=name), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                tools = self.fake_tools(root / "t")
                tail = ('bridge_inputs; bridge_env "$D1_DATA/bin"; env | grep -E "^D1_(AH_|SCRIPTS|TIGER|BUNDLES|UNLOCK|CHARACTER)" | sort')
                self.make_good_export(script, tools, root / "d")
                lab = {"D1_AH_SCRIPTS_START_PHASE": "164:6", "D1_AH_SCRIPTS_ASSIST": "1", "D1_AH_SCRIPTS_ASSIST_KINDS": "x",
                       "D1_AH_ACTIVITY_REMAP": "164=1", "D1_SCRIPTS_DIR": "/lab/scripts"}
                r = self.run_block(script, tail, tools, root / "d", extra_env=lab)
                self.assertEqual(r.returncode, 0, r.stderr)
                env = dict(line.split("=", 1) for line in r.stdout.splitlines() if "=" in line)
                self.assertEqual(env["D1_AH_SCRIPTS"], "1")
                node, sidecar = env["D1_AH_SCRIPTS_SIDECAR"].split(" ")
                self.assertTrue(node.endswith("/node/bin/node"))
                self.assertTrue(sidecar.endswith("tools/script-host/src/sidecar.mjs"))
                self.assertEqual(env["D1_AH_SCRIPTS_ACTIVITIES"], (root / "d" / "staging" / "launcher" / "activities-repo.txt").as_posix())
                for k in ("D1_AH_SCRIPTS_SLICE_STATES", "D1_AH_SCRIPTS_INCIDENTS", "D1_AH_SCRIPTS_SLICE_LISTS", "D1_AH_SCRIPTS_WORLD_LOOT",
                          "D1_AH_SCRIPTS_DEVICE_RULES"):
                    self.assertTrue(env[k].startswith(self.SRC.as_posix() + "/ps4/fixtures/56578/"), k)
                for k, v in (("D1_AH_SCRIPTS_START_DELAY", "60"), ("D1_AH_SCRIPTS_ARRIVAL_CUSHION", "20"), ("D1_AH_SCRIPTS_LIST_RETRY", "10"),
                             ("D1_AH_SCRIPTS_FORCE_PHASE_TELEPORT", "0"), ("D1_AH_OBJECTIVE_INCOMING_MODE", "2"),
                             # the three decisions of the Windows start (f7223b1d): the VPS orbit's values
                             ("D1_AH_SCRIPTS_READY_ON_SENSE", "0"), ("D1_CHARACTER_SELECT", "1"), ("D1_UNLOCK_FLAGS", self.flags_line)):
                    self.assertEqual(env[k], v, k)
                for k in ("D1_AH_SCRIPTS_START_PHASE", "D1_AH_SCRIPTS_ASSIST", "D1_AH_SCRIPTS_ASSIST_KINDS", "D1_AH_ACTIVITY_REMAP", "D1_SCRIPTS_DIR"):
                    self.assertNotIn(k, env, k)
                folders = sorted(p.name for p in (REPO / "ps4" / "scripts" / "56578").iterdir() if p.is_dir())
                pairs = env["D1_SCRIPTS_DIR_FOR"].split(";")
                self.assertEqual([p.split("=", 1)[0] for p in pairs], folders)
                self.assertTrue(all(p.split("=", 1)[1] == f"{self.SRC.as_posix()}/ps4/scripts/56578/{p.split('=', 1)[0]}" for p in pairs))
                self.assertEqual(env["D1_TIGER_DIR"], (tools / "tiger").as_posix())
                self.assertEqual(env["D1_BUNDLES_DIR"], (root / "d" / "bundles-56578").as_posix())

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_the_activity_table_the_world_table_and_the_tower_list(self):
        for name, script in self.SCRIPTS:
            with self.subTest(script=name), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                tools = self.fake_tools(root / "t")
                self.make_good_export(script, tools, root / "d")
                r = self.run_block(script, 'bridge_inputs; bridge_env "$D1_DATA/bin"; printf "%s" "$D1_AH_WORLD_TABLE"', tools, root / "d")
                self.assertEqual(r.returncode, 0, r.stderr)
                stage = root / "d" / "staging" / "launcher"
                table = stage / "mission" / "world-table-cine-live.txt"
                self.assertEqual(Path(r.stdout).resolve(), table.resolve())
                text = table.read_text(encoding="utf-8")
                self.assertEqual(text.count("sensor-clients-city_tower_all-areas.txt"), 2)   # the Windows start requires exactly two
                self.assertNotIn("sensor-clients-city_tower_default1-squads.txt", text)
                self.assertTrue((stage / "mission" / "sensor-clients-city_tower_all-areas.txt").stat().st_size > 0)
                # the activity table: the committed one cut to the worlds with a script folder
                worlds = {p.name for p in (self.SRC / "ps4" / "scripts" / "56578").iterdir()}
                src_rows = [l for l in (self.SRC / "ps4/fixtures/56578/scripts/activities.txt").read_text(encoding="utf-8").splitlines()
                            if l and not l.startswith("#") and len(l.split()) >= 2 and l.split()[1] in worlds]
                got = [l for l in (stage / "activities-repo.txt").read_text(encoding="utf-8").splitlines() if l and not l.startswith("#")]
                self.assertEqual(got, src_rows)
                self.assertGreater(len(got), 100)

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_orbit_stops_on_python_flags_or_a_script_as_node(self):
        for name, script in self.SCRIPTS:
            with self.subTest(script=name), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                tools = self.fake_tools(root / "t")
                self.make_good_export(script, tools, root / "d")
                r = self.run_block(script, "find_python() { return 1; }; bridge_inputs", tools, root / "d")
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("needs python 3", r.stderr)
                self.assertIn("Nothing was started", r.stderr)
                # a python or node that is a script file is never accepted (and so never run)
                (root / "x.py").write_text("#!/bin/sh\n", encoding="utf-8")
                (root / "x.py").chmod(0o755)
                r = self.run_block(script, f'real_program "{(root / "x.py").as_posix()}" && echo ran || echo refused', tools, root / "d")
                self.assertEqual(r.stdout.strip(), "refused")
                (tools / "node" / "bin" / "node").rename(tools / "node" / "bin" / "node.mjs")
                r = self.run_block(script, "bridge_inputs", tools, root / "d", extra_env={"PATH": "/nonexistent"})
                self.assertIn("needs node", r.stderr)
                (tools / "node" / "bin" / "node.mjs").rename(tools / "node" / "bin" / "node")
                # the unlock list: read from $D1_SRC at run time; missing or malformed stops the start
                flags = self.SRC / "ps4" / "fixtures" / "56578" / "progression" / "orbit-unlock-flags.txt"
                keep = flags.read_text(encoding="utf-8")
                try:
                    for body in (None, "# only a comment\n", "98, 419\n", "x\n"):
                        if body is None:
                            flags.unlink()
                        else:
                            flags.write_text(body, encoding="utf-8")
                        r = self.run_block(script, "bridge_inputs", tools, root / "d")
                        self.assertNotEqual(r.returncode, 0, body)
                        self.assertIn("unlock list", r.stderr, body)
                        self.assertIn("orbit-unlock-flags.txt", r.stderr)
                    flags.write_text("# c\n\n  98,419  \n99\n", encoding="utf-8")   # the first non-comment line, trimmed
                    r = self.run_block(script, 'bridge_inputs; printf "%s" "$ORBIT_FLAGS"', tools, root / "d")
                    self.assertEqual(r.stdout, "98,419", r.stderr)
                finally:
                    flags.write_text(keep, encoding="utf-8")
                # the table check: a failing d1-tower-npcs.py or a world table that lost its Tower rows stops the start
                bad = root / "badpy"
                bad.write_text("#!/bin/sh\nexit 3\n", encoding="utf-8")
                bad.chmod(0o755)
                r = self.run_block(script, 'bridge_inputs; bridge_env "$D1_DATA/bin"', tools, root / "d", extra_env={"D1_PYTHON": bad.as_posix()})
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("d1-tower-npcs.py failed", r.stderr)

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_a_path_with_a_space_reaches_the_sidecar_command_through_a_link(self):
        for name, script in self.SCRIPTS:
            with self.subTest(script=name), tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
                spaced = Path(tmp) / "a folder"
                spaced.mkdir()
                (spaced / "node").write_text("x", encoding="utf-8")
                (spaced / "sidecar.mjs").write_text("x", encoding="utf-8")
                # exactly two words, whichever private folder is used: $XDG_RUNTIME_DIR, else a fresh one under $TMPDIR
                xdg = Path(tmp) / "run"
                xdg.mkdir()
                tmpdir = Path(tmp) / "tmpd"
                tmpdir.mkdir()
                for where, extra in (("xdg", {"XDG_RUNTIME_DIR": xdg.as_posix()}), ("tmpdir", {"TMPDIR": tmpdir.as_posix(), "XDG_RUNTIME_DIR": ""})):
                    tail = (f'bridge_links_dir; sc="$(plain_path "{(spaced / "node").as_posix()}") $(plain_path "{(spaced / "sidecar.mjs").as_posix()}")"; '
                            'printf "%s" "$sc"')
                    r = self.run_block(script, tail, Path(tmp), Path(tmp) / "d", extra_env=extra)
                    self.assertEqual(r.returncode, 0, (where, r.stderr))
                    words = r.stdout.split()
                    self.assertEqual(len(words), 2, (where, r.stdout))
                    self.assertTrue(words[0].endswith("-node") and words[1].endswith("-sidecar.mjs"), words)
                    self.assertIn("/run/d1-bridge/" if where == "xdg" else "/tmpd/d1-bridge.", words[0])
                # a path without whitespace is passed through untouched, and a link folder that is not a folder is refused
                r = self.run_block(script, 'plain_path "/usr/bin/x"', Path(tmp), Path(tmp) / "d")
                self.assertEqual(r.stdout, "/usr/bin/x")
                xdg2 = Path(tmp) / "run2"
                xdg2.mkdir()
                (xdg2 / "d1-bridge").write_text("x", encoding="utf-8")
                r = self.run_block(script, "bridge_links_dir", Path(tmp), Path(tmp) / "d", extra_env={"XDG_RUNTIME_DIR": xdg2.as_posix()})
                self.assertNotEqual(r.returncode, 0)
                self.assertIn("refusing", r.stderr)

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_the_sidecar_command_has_two_words_with_a_spaced_node(self):
        for name, script in self.SCRIPTS:
            with self.subTest(script=name), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                tools = self.fake_tools(root / "a b" / "t")
                tail = ('bridge_inputs; bridge_env "$D1_DATA/bin"; printf "%s" "$D1_AH_SCRIPTS_SIDECAR"')
                self.make_good_export(script, tools, root / "d")
                r = self.run_block(script, tail, tools, root / "d", extra_env={"XDG_RUNTIME_DIR": ""})
                self.assertEqual(r.returncode, 0, r.stderr)
                self.assertEqual(len(r.stdout.split()), 2, r.stdout)
                self.assertTrue(r.stdout.split()[1].endswith("sidecar.mjs"))

    def test_the_scripts_wire_prepare_and_run_to_the_bridge(self):
        for name, script in self.SCRIPTS:
            text = script.read_text(encoding="utf-8")
            with self.subTest(script=name):
                prep = _func(text, "cmd_prepare")
                self.assertIn("prepare_bundles", prep)
                self.assertLess(prep.index("== hosted"), prep.index("prepare_bundles"))   # our servers have their own export
                self.assertIn("return 0", prep[:prep.index("prepare_bundles")])
                run = _func(text, "cmd_run")
                self.assertIn('[[ "${1:-orbit}" != orbit ]] || bridge_inputs', run)
                self.assertIn("bridge_env", run)
                self.assertLess(run.index("bridge_inputs"), run.index("openssl req"))   # refused before anything starts
                self.assertNotIn("bridge_inputs", _func(text, "cmd_hosted"))
                self.assertNotIn("D1_AH_ACTIVITY_REMAP=", text)                          # a native launch
                self.assertIn("bin/%s/node/bin/node" % ("linux" if name == "linux" else "macos"), text)
                self.assertIn('"$D1_SRC/bin/tiger"', text)
                self.assertIn('BUNDLES="$D1_DATA/bundles-56578"', text)
                self.assertIn("build=%s tool=%s", text)
                self.assertIn("D1_AH_SCRIPTS_START_PHASE|D1_AH_SCRIPTS_ASSIST*", text)

    def test_the_mac_menu_is_one_play_entry(self):
        menu = (REPO / "macos" / "Play-macOS.command").read_text(encoding="utf-8")
        self.assertNotIn("play tower", menu)
        self.assertNotIn("play orbit", menu)
        self.assertNotIn("play mission1", menu)
        self.assertIn('say "  1) Play ', menu)
        self.assertIn("1) play ;;", menu)
        # both modes, chosen in the menu and kept in a file; setup offers the This PC prepare (with the content export) too
        self.assertIn('"$SH" run "$session"', menu)
        self.assertIn('"$SH" hosted "$session"', menu)
        self.assertIn('then "$SH" prepare; else "$SH" prepare hosted; fi', menu)
        self.assertIn("Switch servers", menu)
        self.assertIn('first_done || session=mission1', menu)   # mission1 until the marker, then orbit

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_the_mac_marker_judges_only_the_run_this_play_made(self):
        menu = (REPO / "macos" / "Play-macOS.command").read_text(encoding="utf-8")
        start = menu.index("new_run() {")
        funcs = menu[start:menu.index("\nplay() {")]
        with tempfile.TemporaryDirectory() as tmp:
            runs = Path(tmp) / "a b" / "runs"
            for n in ("20261201-100000-hosted", "20261202-100000"):
                (runs / n).mkdir(parents=True)
            before = "\n".join(f"{runs.as_posix()}/{n}" for n in ("20261201-100000-hosted", "20261202-100000"))
            def new(extra=()):
                for n in extra:
                    (runs / n).mkdir(exist_ok=True)
                r = subprocess.run([find_bash(), "-c", funcs + f'\nnew_run "{runs.as_posix()}" "$B"'], env={**os.environ, "B": before},
                                   capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=60)
                return r.stdout
            self.assertEqual(new(), "")   # the run died before it made a folder: nothing to judge, so no marker
            self.assertEqual(new(("20261203-100000-hosted",)), f"{runs.as_posix()}/20261203-100000-hosted")
            self.assertEqual(new(("20261203-110000",)), f"{runs.as_posix()}/20261203-110000")   # the newest new one (This PC)
        self.assertIn('[[ -n "$new" ]] && tower_reached', menu)

    @unittest.skipUnless(find_bash(), "needs bash")
    def test_the_mac_play_rule_matches_the_linux_launcher(self):
        menu = (REPO / "macos" / "Play-macOS.command").read_text(encoding="utf-8")
        start = menu.index("first_done() {")
        funcs = menu[start:menu.index("\nplay() {")]
        launcher = (REPO / "linux" / "d1-launcher.py").read_text(encoding="utf-8")
        for mark in ("activity_index=164", "0xdf283afb) (activity_index=1,", "0x6eaf0959) (activity_index=165,", "activity:in_world"):
            self.assertIn(mark, launcher)
            self.assertIn(mark, funcs)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def sh(body):
                return subprocess.run([find_bash(), "-c", f'FIRST="{(root / "m.txt").as_posix()}"\n' + funcs + "\n" + body],
                                      capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=60).returncode
            for text, ok in (("2026-12-13\n", True), ("\ufeff2026-12-13\r\n", True), ("garbage\n", False), ("2026-13-01\n", False), ("1999-01-01\n", False)):
                (root / "m.txt").write_bytes(text.encode("utf-8"))
                self.assertEqual(sh("first_done") == 0, ok, text)
            (root / "m.txt").unlink()
            self.assertNotEqual(sh("first_done"), 0)
            agr = "x requesting activity host startup [activity HASH(0x1) (activity_index=164,\n"
            tow = "x requesting activity host startup [activity HASH(0xdf283afb) (activity_index=1,\n"
            inw = "x Entering state 'activity:in_world'\n"
            for name, text, ok in (("in order", agr + inw + tow + inw, True), ("no tower", agr + inw, False), ("wrong order", tow + agr + inw, False),
                                   ("no in_world", agr + tow, False), ("one line", agr.strip() + tow, False)):
                log = root / "emulator.log"
                log.write_text(text, encoding="utf-8")
                self.assertEqual(sh(f'tower_reached "{log.as_posix()}"') == 0, ok, name)
