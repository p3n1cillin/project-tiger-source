# SPDX-License-Identifier: GPL-2.0-or-later
"""tools/release/New-TesterRelease.ps1 builds the tester zip from a committed tree and built binaries.

Everything here is fake: a throwaway git repository stands in for the source tree and the "executables" are
text files, so no build, no network and no game files are involved. The script is run with -Repo pointing at
the throwaway repository. Skipped where pwsh is absent.
"""
import hashlib
import os
import re
import shutil
import subprocess
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "tools" / "release" / "New-TesterRelease.ps1"
PWSH = shutil.which("pwsh")
SERVERS = ["d1-responder", "d1-activity-host", "shadnet-server", "d1-oracle", "d1-pkg", "d1-relay"]
GIT_ENV = {**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.invalid",
           "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.invalid"}


def said(r):
    """Everything the script printed as one line: pwsh colours an error and wraps it at the terminal's width."""
    text = re.sub(r"\x1b\[[0-9;]*m", "", r.stdout + r.stderr)
    return " ".join(re.sub(r"\n\s*\|", " ", text).split())


def git(repo, *args):
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True, env=GIT_ENV).stdout.strip()


MIT_TEXT = ("MIT License\n\nCopyright (c) 2026 Blam Network\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\n"
            "of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction.\n")

# What tiger-trim.ps1 takes from make_tiger()'s synthetic checkout (declaration files, src, fukugen-daihon, .git and other node_modules stay out).
TIGER_TRIM = {f"bin/tiger/{n}" for n in (
    "packages/bullshcript/package.json", "packages/bullshcript/dist/versions/destiny1/v1.js",
    "packages/gibbon/package.json", "packages/gibbon/dist-cjs/index.js",
    "packages/poodle/package.json", "packages/poodle/dist-cjs/index.js",
    "node_modules/@blamnetwork/poodle/package.json", "node_modules/@blamnetwork/poodle/dist-cjs/index.js",
    "node_modules/@craftycodie/cstruct/package.json", "node_modules/@craftycodie/cstruct/dist/index.js",
    "node_modules/@craftycodie/cstruct/dist-cjs/index.js",
    "LICENSES/bullshcript.txt", "LICENSES/gibbon.txt", "LICENSES/poodle.txt", "LICENSES/cstruct.txt")}

# The launcher exe carries its version as "D1L-VERSION=<version>" (tools/launcher/src/destiny_main.cpp); the release script checks it.
LAUNCHER_BYTES = b"launcher\0D1L-VERSION=0.1.0\0"


@unittest.skipUnless(PWSH, "pwsh is not installed: the release script is not run")
class TesterRelease(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="d1 rel "))   # a path with spaces
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.repo = self.tmp / "repo"
        (self.repo / "docs").mkdir(parents=True)
        (self.repo / "README.md").write_text("readme\n")
        (self.repo / "docs" / "TESTING.md").write_text("guide\n")
        git(self.repo, "init", "-q")
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "init")
        self.sha = git(self.repo, "rev-parse", "HEAD")
        self.launcher = self.tmp / "Destiny.exe"
        self.launcher.write_bytes(LAUNCHER_BYTES)
        self.emu = self.tmp / "emu"
        self.emu.mkdir()
        (self.emu / "shadPS4.exe").write_text("emulator")
        (self.emu / "SDL3.dll").write_text("dll")
        self.srv = self.tmp / "srv"
        self.srv.mkdir()
        for n in SERVERS:
            (self.srv / f"{n}.exe").write_text(f"server {n}")
        self.out = self.tmp / "out"
        self.pwsh_zip = self.tmp / "PowerShell-9.9.9-win-x64.zip"
        self.pwsh_files = {"pwsh.exe": b"fake pwsh", "LICENSE.txt": b"MIT", "ThirdPartyNotices.txt": b"notices",
                           "Modules/m/m.psm1": b"module", "pwsh.dll": b"dll"}
        self.make_pwsh_zip(self.pwsh_files)
        self.python_zip = self.tmp / "python-9.9.9-embed-amd64.zip"
        self.python_files = {"python.exe": b"fake python", "pythonw.exe": b"fake pythonw", "LICENSE.txt": b"PSF",
                             "python99.dll": b"dll"}
        self.make_python_zip(self.python_files)
        self.node_zip = self.tmp / "node-v9.9.9-win-x64.zip"
        self.node_files = {"node-v9.9.9-win-x64/node.exe": b"fake node", "node-v9.9.9-win-x64/LICENSE": b"MIT",
                           "node-v9.9.9-win-x64/npm.cmd": b"npm", "node-v9.9.9-win-x64/node_modules/npm/x.js": b"npm"}
        self.make_node_zip(self.node_files)
        self.tiger = self.tmp / "tiger"
        self.make_tiger()

    def make_tiger(self, extra=None):
        """A synthetic tiger checkout (the shape tiger-trim.ps1 reads), with things that must not ship beside it."""
        files = {"packages/bullshcript/package.json": '{"name":"@blamnetwork/bullshcript","version":"0.1.0","license":"MIT"}',
                 "packages/bullshcript/dist/versions/destiny1/v1.js": "export {}", "packages/bullshcript/dist/x.d.ts": "d",
                 "packages/bullshcript/src/secret.ts": "src",
                 "packages/gibbon/package.json": '{"name":"@blamnetwork/gibbon","version":"0.1.0","license":"MIT"}',
                 "packages/gibbon/dist-cjs/index.js": "x", "packages/gibbon/dist/index.js": "esm",
                 "packages/poodle/package.json": '{"name":"@blamnetwork/poodle","version":"0.1.0","license":"MIT"}',
                 "packages/poodle/dist-cjs/index.js": "x",
                 "packages/rsat/LICENSE": MIT_TEXT,
                 "packages/fukugen-daihon/script.txt": "restored scripts, no licence",
                 "node_modules/@craftycodie/cstruct/package.json": '{"name":"@craftycodie/cstruct","version":"2.0.0","license":"MIT","repository":{"type":"git","url":"git+https://example.invalid/cs/cstruct.git"}}',
                 "node_modules/@craftycodie/cstruct/dist-cjs/index.js": "x", "node_modules/@craftycodie/cstruct/dist/index.js": "x",
                 "node_modules/typescript/index.js": "not shipped", ".git/config": "no"}
        files.update(extra or {})
        shutil.rmtree(self.tiger, ignore_errors=True)
        for name, data in files.items():
            f = self.tiger / name
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(data)

    def make_node_zip(self, files):
        with zipfile.ZipFile(self.node_zip, "w", zipfile.ZIP_DEFLATED) as z:
            for name, data in files.items():
                z.writestr(name, data)
        self.node_pin = hashlib.sha256(self.node_zip.read_bytes()).hexdigest()

    def make_python_zip(self, files):
        with zipfile.ZipFile(self.python_zip, "w", zipfile.ZIP_DEFLATED) as z:
            for name, data in files.items():
                z.writestr(name, data)
        self.python_pin = hashlib.sha256(self.python_zip.read_bytes()).hexdigest()

    def make_pwsh_zip(self, files):
        with zipfile.ZipFile(self.pwsh_zip, "w", zipfile.ZIP_DEFLATED) as z:
            for name, data in files.items():
                z.writestr(name, data)
        self.pin = hashlib.sha256(self.pwsh_zip.read_bytes()).hexdigest()

    def node_args(self):
        return ["-NodeZip", str(self.node_zip), "-TigerDir", str(self.tiger)]

    def pin_args(self):
        """The pin is swapped for the synthetic zip's hash; the tests of the real pin set real_pin instead."""
        return [] if getattr(self, "real_pin", False) else ["-TestPinVersion", "9.9.9", "-TestPinSha256", self.pin,
                                                            "-TestPythonSha256", self.python_pin, "-TestNodeSha256", self.node_pin]

    def script_env(self):
        """Only the tests of a swapped pin set D1_RELEASE_TESTPIN; a real pinned run never has it."""
        env = {k: v for k, v in os.environ.items() if k != "D1_RELEASE_TESTPIN"}
        if not getattr(self, "real_pin", False):
            env["D1_RELEASE_TESTPIN"] = "1"
        return env

    def test_a_swapped_pin_is_refused_without_the_environment_variable(self):
        cmd = [PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", "0.1.0", "-Repo", str(self.repo), "-LauncherExe", str(self.launcher),
               "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv), "-ForkCommit", "abc1234", "-Out", str(self.out),
               "-PwshZip", str(self.pwsh_zip), "-PythonZip", str(self.python_zip), *self.node_args(), *self.pin_args()]
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=300, env={k: v for k, v in os.environ.items() if k != "D1_RELEASE_TESTPIN"})
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("D1_RELEASE_TESTPIN", said(r))
        self.assertFalse(self.out.exists())

    def test_a_swapped_pin_is_marked_everywhere(self):
        r = self.run_script()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("WARNING: TEST PIN, NOT A RELEASE", r.stdout)
        zpath = self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip"
        self.assertTrue(zpath.is_file())
        with zipfile.ZipFile(zpath) as z:
            lines = z.read("RELEASE.txt").decode().splitlines()
        self.assertIn("TEST PIN, NOT A RELEASE", "\n".join(lines[:3]))

    def test_the_zip_is_copied_once_and_the_copy_is_cleaned_up(self):
        import glob
        pattern = os.path.join(tempfile.gettempdir(), "d1-pwsh-*.zip")
        before = set(glob.glob(pattern))
        self.assertEqual(self.run_script().returncode, 0)
        self.assertEqual(self.run_script("-DryRun").returncode, 0)
        self.pwsh_files["pwsh.exe"] = b"tampered"
        pin = self.pin
        self.make_pwsh_zip(self.pwsh_files)
        self.pin = pin
        self.assertNotEqual(self.run_script().returncode, 0)
        self.assertEqual(set(glob.glob(pattern)), before)

    def run_script(self, *extra, version="0.1.0"):
        cmd = [PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", version, "-Repo", str(self.repo),
               "-LauncherExe", str(self.launcher), "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv),
               "-ForkCommit", "abc1234def", "-Out", str(self.out), "-PwshZip", str(self.pwsh_zip), "-PythonZip", str(self.python_zip), *self.node_args(), *self.pin_args(), *extra]
        return subprocess.run(cmd, capture_output=True, text=True, timeout=300, env=self.script_env())

    def test_dry_run_lists_and_writes_nothing(self):
        r = self.run_script("-DryRun")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        for want in ["Destiny.exe", "bin/shadPS4/shadPS4.exe", "bin/shadPS4/SDL3.dll", "bin/servers/d1-pkg.exe",
                     "RELEASE.txt", "SHA256SUMS.txt", "2 files"]:
            self.assertIn(want, r.stdout)
        self.assertFalse(self.out.exists())

    def test_builds_the_pinned_layout(self):
        r = self.run_script()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        zpath = self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip"
        self.assertTrue(zpath.is_file(), r.stdout)
        zip_digest = hashlib.sha256(zpath.read_bytes()).hexdigest()
        self.assertIn(zip_digest, r.stdout)
        self.assertEqual({p.name for p in self.out.iterdir()}, {zpath.name, "SHA256SUMS-TESTPIN.txt"})
        self.assertEqual((self.out / "SHA256SUMS-TESTPIN.txt").read_bytes(), f"{zip_digest}  {zpath.name}\n".encode())
        with zipfile.ZipFile(zpath) as z:
            names = set(z.namelist())
            want = {"README.md", "docs/TESTING.md", "Destiny.exe", "bin/shadPS4/shadPS4.exe", "bin/shadPS4/SDL3.dll",
                    "RELEASE.txt", "SHA256SUMS.txt", *(f"bin/servers/{n}.exe" for n in SERVERS),
                    *(f"bin/pwsh/{n}" for n in self.pwsh_files), *(f"bin/python/{n}" for n in self.python_files),
                    "bin/node/node.exe", "bin/node/LICENSE", *TIGER_TRIM}
            self.assertEqual(names, want)
            for n, data in self.pwsh_files.items():
                self.assertEqual(z.read(f"bin/pwsh/{n}"), data)
            release = z.read("RELEASE.txt").decode()
            sums = z.read("SHA256SUMS.txt").decode()
            exe_bytes = {"Destiny.exe": LAUNCHER_BYTES, "bin/shadPS4/shadPS4.exe": b"emulator",
                         **{f"bin/servers/{n}.exe": f"server {n}".encode() for n in SERVERS}}
            for name, data in exe_bytes.items():
                digest = hashlib.sha256(data).hexdigest()
                self.assertIn(f"{digest}  {name}", release)
                self.assertIn(f"{digest}  {name}", sums)
            self.assertEqual(z.read("bin/shadPS4/shadPS4.exe"), b"emulator")
            # SHA256SUMS.txt covers every bundled file, as it does the other added ones.
            for n, data in self.pwsh_files.items():
                self.assertIn(f"{hashlib.sha256(data).hexdigest()}  bin/pwsh/{n}", sums)
        # RELEASE.txt names the PowerShell version, its licence and its source.
        for field in ["Bundled PowerShell 9.9.9 in bin/pwsh/", f"SHA-256 {self.pin}", "Licence: MIT",
                      "https://github.com/PowerShell/PowerShell/releases/tag/v9.9.9"]:
            self.assertIn(field, release)
        for field in [f"Source commit (project-tiger-source): {self.sha}", "Emulator commit (project-tiger-shadps4, branch d1): abc1234def",
                      "Build date (UTC): 20", "GPL-2.0-or-later", "Bring your own game", "project-tiger-source", "0.1.0"]:
            self.assertIn(field, release)
        self.assertNotIn("third-party", release)

    @unittest.skipUnless(os.name == "nt", "short (8.3) names are a Windows thing")
    def test_an_output_folder_given_by_its_short_windows_name(self):
        import ctypes
        parent = self.tmp / "a long folder name"
        parent.mkdir()
        buf = ctypes.create_unicode_buffer(1024)
        if not ctypes.windll.kernel32.GetShortPathNameW(str(parent), buf, 1024) or "~" not in Path(buf.value).name:
            self.skipTest("this drive has no short names")
        self.out = Path(buf.value) / "out"
        r = self.run_script()
        self.assertEqual(r.returncode, 0, said(r))
        with zipfile.ZipFile(self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip") as z:
            sums = [line.split("  ", 1)[1] for line in z.read("SHA256SUMS.txt").decode().splitlines()]
            self.assertIn("bin/pwsh/pwsh.exe", sums)
            self.assertLessEqual(set(sums), set(z.namelist()))

    def test_dry_run_names_the_bundled_powershell(self):
        r = self.run_script("-DryRun")
        self.assertIn("bin/pwsh/", r.stdout)
        self.assertIn("hash verified", r.stdout)

    def test_the_real_pin_accepts_the_official_zip_when_it_is_given(self):
        """Set D1_PWSH_ZIP to the official PowerShell-7.x.y-win-x64.zip to check the pinned hash and layout for real."""
        official = os.environ.get("D1_PWSH_ZIP")
        if not official or not Path(official).is_file():
            self.skipTest("D1_PWSH_ZIP is not set to the official PowerShell zip")
        self.real_pin = True
        self.pwsh_zip = Path(official)
        r = self.run_script("-DryRun")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("hash verified", r.stdout)
        # A normal pinned build carries no test marker anywhere.
        r = self.run_script()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("TEST PIN", r.stdout)
        zpath = self.out / "ProjectTiger-tester-0.1.0.zip"
        self.assertTrue(zpath.is_file())
        zip_digest = hashlib.sha256(zpath.read_bytes()).hexdigest()
        self.assertFalse((self.out / "D1Reimagined-tester-0.1.0.zip").exists(), "the legacy-named copy is retired (0.1.16)")
        sums = (self.out / "SHA256SUMS.txt").read_text().splitlines()
        self.assertEqual(sums, [f"{zip_digest}  {zpath.name}"])
        with zipfile.ZipFile(zpath) as z:
            self.assertNotIn("TEST PIN", z.read("RELEASE.txt").decode())

    def test_refuses_a_zip_with_a_different_hash(self):
        # A zip that is not the pinned one is refused, with or without a licence file, before anything is written.
        self.pwsh_files["pwsh.exe"] = b"tampered"
        pin = self.pin
        self.make_pwsh_zip(self.pwsh_files)
        self.assertNotEqual(pin, self.pin)
        self.pin = pin
        for mode in ("-DryRun", None):
            r = self.run_script(*([mode] if mode else []))
            self.assertNotEqual(r.returncode, 0, r.stdout)
            self.assertIn("not the pinned PowerShell", said(r))
        self.assertFalse(self.out.exists())

    def test_the_python_zip_is_bundled_and_listed(self):
        r = self.run_script()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        with zipfile.ZipFile(self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip") as z:
            names = z.namelist()
            self.assertIn("bin/python/pythonw.exe", names)
            self.assertIn("bin/python/LICENSE.txt", names)
            self.assertIn("bin/python/pythonw.exe", z.read("SHA256SUMS.txt").decode())
            self.assertIn("Bundled Python", z.read("RELEASE.txt").decode())

    def test_refuses_a_python_zip_with_a_different_hash_or_layout(self):
        self.python_files["pythonw.exe"] = b"tampered"
        pin = self.python_pin
        self.make_python_zip(self.python_files)
        self.python_pin = pin
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("not the pinned Python", said(r))
        del self.python_files["pythonw.exe"]
        self.make_python_zip(self.python_files)
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("no pythonw.exe", said(r))
        self.assertFalse(self.out.exists())

    def test_the_python_test_pin_needs_the_swapped_pwsh_pin(self):
        cmd = [PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", "0.1.0", "-Repo", str(self.repo), "-LauncherExe", str(self.launcher),
               "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv), "-ForkCommit", "abc1234", "-PwshZip", str(self.pwsh_zip),
               "-PythonZip", str(self.python_zip), *self.node_args(), "-TestPythonSha256", self.python_pin, "-DryRun"]
        r = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, "D1_RELEASE_TESTPIN": "1"})
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("for the tests only", said(r))

    def test_the_real_pin_refuses_a_synthetic_zip(self):
        self.real_pin = True
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("not the pinned PowerShell 7.", said(r))
        self.assertFalse(self.out.exists())

    def test_the_test_pin_needs_both_values(self):
        cmd = [PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", "0.1.0", "-Repo", str(self.repo), "-LauncherExe", str(self.launcher),
               "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv), "-ForkCommit", "abc1234", "-PwshZip", str(self.pwsh_zip),
               "-PythonZip", str(self.python_zip), *self.node_args(), "-TestPinVersion", "9.9.9", "-DryRun"]
        r = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, "D1_RELEASE_TESTPIN": "1"})
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("go together", said(r))

    def test_refuses_a_zip_without_its_licence_files(self):
        for missing in ("LICENSE.txt", "ThirdPartyNotices.txt", "pwsh.exe"):
            with self.subTest(missing=missing):
                files = {k: v for k, v in self.pwsh_files.items() if k != missing}
                self.make_pwsh_zip(files)   # the pin follows the zip, so only the layout check can refuse it
                r = self.run_script()
                self.assertNotEqual(r.returncode, 0, r.stdout)
                self.assertIn(f"no {missing}", said(r))
                self.assertFalse(self.out.exists())

    def test_refuses_a_missing_powershell_zip(self):
        self.pwsh_zip.unlink()
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("missing PowerShell zip", said(r))

    def test_the_bundled_files_are_exempt_from_the_name_rules_only(self):
        # Inside the pinned zip a file the rules would refuse elsewhere is allowed ...
        self.pwsh_files["Modules/x/cert.pfx"] = b"in the pinned zip"
        self.make_pwsh_zip(self.pwsh_files)
        r = self.run_script()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        with zipfile.ZipFile(self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip") as z:
            self.assertIn("bin/pwsh/Modules/x/cert.pfx", z.namelist())
        # ... while the same name in the emulator folder or the repository is still refused.
        shutil.rmtree(self.out)
        (self.emu / "x.pfx").write_text("k")
        self.assertNotEqual(self.run_script().returncode, 0)

    def test_refuses_a_missing_binary(self):
        (self.srv / "d1-oracle.exe").unlink()
        r = self.run_script()
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("d1-oracle.exe", said(r))
        self.assertFalse(self.out.exists())

    def test_refuses_a_dirty_tree(self):
        (self.repo / "README.md").write_text("changed\n")
        r = self.run_script()
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("uncommitted", said(r))
        self.assertFalse(self.out.exists())

    def test_refuses_forbidden_files(self):
        for bad in ["game/eboot.bin", "pkg/base.pkg", "cap/run.pcap", "x/config.json", "sce_sys/param.sfo", "keys/dev.pem"]:
            with self.subTest(bad=bad):
                p = self.repo / bad
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_text("private")
                git(self.repo, "add", "-A")
                git(self.repo, "commit", "-q", "-m", f"add {bad}")
                r = self.run_script("-DryRun")
                self.assertNotEqual(r.returncode, 0, r.stdout)
                self.assertIn(Path(bad).name, said(r))
                git(self.repo, "rm", "-q", "-r", "-f", bad.split("/")[0])
                git(self.repo, "commit", "-q", "-m", f"remove {bad}")
        self.assertEqual(self.run_script("-DryRun").returncode, 0)

    def test_refuses_a_large_file_but_not_a_source_name_like_eboot_atlas(self):
        (self.repo / "eboot-atlas.py").write_text("print()\n")   # a source file, not a game executable
        (self.repo / "big.bin").write_bytes(b"\0" * (2 * 1024 * 1024))
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "big")
        r = self.run_script("-DryRun", "-MaxFileMB", "1")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("big.bin", said(r))
        self.assertNotIn("eboot-atlas", said(r))

    def test_emulator_folder_is_an_allow_list(self):
        (self.emu / "audio-tap").mkdir()
        (self.emu / "audio-tap" / "x.wav").write_text("w")
        (self.emu / "user").mkdir()
        (self.emu / "user" / "config.json").write_text("{}")
        for f in ["shadPS4.exe.before-x", "DEPLOYED.txt", "config.json.default", "CMakeCache.txt"]:
            (self.emu / f).write_text("x")
        for mode in ("-DryRun", None):
            r = self.run_script(*([mode] if mode else []))
            out = said(r)
            self.assertNotEqual(r.returncode, 0, out)
            self.assertIn("unexpected file in the emulator folder", out)
            for f in ["shadPS4.exe.before-x", "DEPLOYED.txt", "config.json.default", "CMakeCache.txt", "audio-tap", "user"]:
                self.assertIn(f, out)
        self.assertFalse(self.out.exists())
        shutil.rmtree(self.emu / "audio-tap")
        shutil.rmtree(self.emu / "user")
        for f in ["shadPS4.exe.before-x", "DEPLOYED.txt", "config.json.default", "CMakeCache.txt"]:
            (self.emu / f).unlink()
        self.assertEqual(self.run_script().returncode, 0)

    def test_refuses_more_game_shaped_names(self):
        for bad in ["a/game.elf", "a/x.sprx", "a/x.dmp", "a/x.rap", "a/x.self", "a/x.har"]:
            (self.repo / "a").mkdir(exist_ok=True)
            (self.repo / bad).write_text("private")
            git(self.repo, "add", "-A")
            git(self.repo, "commit", "-q", "-m", bad)
            r = self.run_script("-DryRun")
            self.assertNotEqual(r.returncode, 0, bad)
            self.assertIn(Path(bad).name, said(r))
            git(self.repo, "rm", "-q", "-f", bad)
            git(self.repo, "commit", "-q", "-m", "rm")

    def test_builds_a_commit_other_than_head(self):
        (self.repo / "later.txt").write_text("later")
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "later")
        r = self.run_script("-Commit", self.sha)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        with zipfile.ZipFile(self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip") as z:
            self.assertNotIn("later.txt", z.namelist())
            self.assertIn(f"Source commit (project-tiger-source): {self.sha}", z.read("RELEASE.txt").decode())

    def test_refuses_a_bad_fork_commit(self):
        cmd = [PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", "0.1.0", "-Repo", str(self.repo), "-LauncherExe", str(self.launcher),
               "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv), "-ForkCommit", "not-a-sha", "-PwshZip", str(self.pwsh_zip), "-PythonZip", str(self.python_zip), *self.node_args(), *self.pin_args(), "-DryRun"]
        self.assertNotEqual(subprocess.run(cmd, capture_output=True, text=True).returncode, 0)

    def test_refuses_a_launcher_stamped_with_another_version(self):
        self.launcher.write_bytes(b"launcher\0D1L-VERSION=0.1.7\0")
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("0.1.7", said(r))
        self.assertIn("build.ps1 -Version 0.1.0", said(r))
        self.launcher.write_bytes(b"launcher")
        self.assertNotEqual(self.run_script("-DryRun").returncode, 0)

    def test_refuses_a_bad_version(self):
        r = self.run_script("-DryRun", version="latest")
        self.assertNotEqual(r.returncode, 0)

    def test_the_zip_carries_node_and_the_tiger_trim_and_never_fukugen(self):
        r = self.run_script()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        with zipfile.ZipFile(self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip") as z:
            names = set(z.namelist())
            release = z.read("RELEASE.txt").decode()
            sums = z.read("SHA256SUMS.txt").decode()
        for want in ["bin/node/node.exe", "bin/node/LICENSE", "bin/tiger/packages/bullshcript/dist/versions/destiny1/v1.js",
                     "bin/tiger/packages/bullshcript/package.json", "bin/tiger/packages/gibbon/dist-cjs/index.js",
                     "bin/tiger/packages/poodle/dist-cjs/index.js", "bin/tiger/node_modules/@blamnetwork/poodle/dist-cjs/index.js",
                     "bin/tiger/node_modules/@craftycodie/cstruct/dist-cjs/index.js", "bin/tiger/LICENSES/bullshcript.txt",
                     "bin/tiger/LICENSES/gibbon.txt", "bin/tiger/LICENSES/poodle.txt", "bin/tiger/LICENSES/cstruct.txt"]:
            self.assertIn(want, names)
            self.assertIn(want, sums)
        for never in ["bin/node/npm.cmd", "bin/node/node_modules/npm/x.js", "bin/tiger/packages/bullshcript/src/secret.ts",
                      "bin/tiger/packages/bullshcript/dist/x.d.ts", "bin/tiger/packages/gibbon/dist/index.js",
                      "bin/tiger/node_modules/typescript/index.js"]:
            self.assertNotIn(never, names)
        self.assertFalse([n for n in names if "fukugen" in n.lower() or "/.git/" in n or n.startswith("bin/tiger/.git")])
        self.assertIn("Bundled node ", release)
        self.assertIn("Bundled tiger runtime", release)

    def test_dry_run_names_node_and_tiger(self):
        r = self.run_script("-DryRun")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("bin/node/", r.stdout)
        self.assertIn("bin/tiger/", r.stdout)

    def test_refuses_a_node_zip_that_is_not_the_pin(self):
        r = subprocess.run([PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", "0.1.0", "-Repo", str(self.repo), "-LauncherExe", str(self.launcher),
                            "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv), "-ForkCommit", "abc1234", "-PwshZip", str(self.pwsh_zip),
                            "-PythonZip", str(self.python_zip), *self.node_args(), "-TestPinVersion", "9.9.9", "-TestPinSha256", self.pin,
                            "-TestPythonSha256", self.python_pin, "-DryRun"],
                           capture_output=True, text=True, env=self.script_env())
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("not the pinned node 22.", said(r))

    def test_refuses_a_node_zip_without_node_exe_or_licence(self):
        for missing in ("node.exe", "LICENSE"):
            with self.subTest(missing=missing):
                self.make_node_zip({k: v for k, v in self.node_files.items() if not k.endswith("/" + missing)})
                r = self.run_script("-DryRun")
                self.assertNotEqual(r.returncode, 0)
                self.assertIn(f"no {missing}", said(r))

    def test_refuses_a_tiger_checkout_that_is_not_built(self):
        shutil.rmtree(self.tiger / "packages" / "bullshcript" / "dist")
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("missing packages/bullshcript/dist", said(r))
        self.assertFalse(self.out.exists())

    def test_the_tiger_trim_refuses_a_non_mit_package(self):
        self.make_tiger({"packages/gibbon/package.json": '{"name":"@blamnetwork/gibbon","version":"0.1.0","license":"UNLICENSED"}'})
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("not MIT", said(r))

    def test_the_tiger_trim_refuses_game_shaped_files(self):
        self.make_tiger({"packages/bullshcript/dist/dump.dmp": "x"})
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("forbidden", said(r))

    MAKE_ZIP = ROOT / "tools" / "release" / "make-tiger-trim-zip.ps1"

    def trim_zip(self, out=None):
        """tiger-trim-<sha7>.zip of the synthetic checkout (made a git checkout first: the zip is named after its commit)."""
        git(self.tiger, "init", "-q")
        git(self.tiger, "add", "-A")
        git(self.tiger, "commit", "-q", "-m", "tiger")
        out = out or self.tmp / "tz"
        r = subprocess.run([PWSH, "-NoProfile", "-File", str(self.MAKE_ZIP), "-TigerDir", str(self.tiger), "-Out", str(out)],
                           capture_output=True, text=True, timeout=300)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        zpath = out / f"tiger-trim-{git(self.tiger, 'rev-parse', '--short=7', 'HEAD')}.zip"
        self.assertTrue(zpath.is_file())
        return zpath, hashlib.sha256(zpath.read_bytes()).hexdigest()

    def test_the_trim_zip_is_deterministic_sorted_and_lf(self):
        z1, h1 = self.trim_zip(self.tmp / "tz1")
        # CRLF in a text file (a Windows checkout) comes out LF
        (self.tiger / "packages" / "gibbon" / "dist-cjs" / "index.js").write_bytes(b"a\r\nb\r\n")
        git(self.tiger, "add", "-A")
        git(self.tiger, "commit", "-q", "-m", "crlf")
        out = self.tmp / "tz3"
        r = subprocess.run([PWSH, "-NoProfile", "-File", str(self.MAKE_ZIP), "-TigerDir", str(self.tiger), "-Out", str(out)],
                           capture_output=True, text=True, timeout=300)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        z3 = next(out.iterdir())
        with zipfile.ZipFile(z3) as z:
            self.assertEqual(z.read("packages/gibbon/dist-cjs/index.js"), b"a\nb\n")
        r = subprocess.run([PWSH, "-NoProfile", "-File", str(self.MAKE_ZIP), "-TigerDir", str(self.tiger), "-Out", str(self.tmp / "tz4")],
                           capture_output=True, text=True, timeout=300)
        self.assertEqual((self.tmp / "tz4" / z3.name).read_bytes(), z3.read_bytes())   # same checkout, same bytes
        with zipfile.ZipFile(z1) as z:
            names = z.namelist()
            self.assertEqual(names, sorted(names))
            self.assertTrue(all(i.date_time[:3] == (2000, 1, 1) for i in z.infolist()))
            self.assertFalse([n for n in names if "fukugen" in n or ".git" in n or n.endswith(".d.ts")])
            self.assertIn("LICENSES/cstruct.txt", names)

    def test_licence_notices_have_the_exact_wording(self):
        z, _ = self.trim_zip()
        with zipfile.ZipFile(z) as zf:
            for n in ("bullshcript", "gibbon", "poodle"):
                t = zf.read(f"LICENSES/{n}.txt").decode()
                self.assertIn("Licensed MIT per its package.json. The upstream repository ships no LICENSE file for this package; "
                              "the MIT text below is the one in the same repository's packages/rsat/LICENSE.", t)
                self.assertNotIn("authors:", t)
                self.assertIn("Copyright (c) 2026 Blam Network", t)
                self.assertIn("Permission is hereby granted, free of charge", t)
            t = zf.read("LICENSES/cstruct.txt").decode()
            self.assertIn("Licensed MIT per its package.json (repository: git+https://example.invalid/cs/cstruct.git); "
                          "no licence text is shipped with it.", t)
            self.assertIn("Copyright (c) the cstruct authors", t)
            self.assertNotIn("Blam Network", t)
            self.assertIn("Permission is hereby granted, free of charge", t)

    def test_the_trim_stops_when_a_licence_fact_changes(self):
        """The notices say what the source shows; if the source changes, the trim fails and says the wording needs updating."""
        cases = {
            "a licence file appears": {"packages/gibbon/LICENSE": "MIT"},
            "cstruct gets a licence file": {"node_modules/@craftycodie/cstruct/LICENSE": "MIT"},
            "cstruct names an author": {"node_modules/@craftycodie/cstruct/package.json":
                                        '{"name":"@craftycodie/cstruct","version":"2","license":"MIT","author":"x","repository":"https://example.invalid/c"}'},
            "cstruct names no repository": {"node_modules/@craftycodie/cstruct/package.json": '{"name":"@craftycodie/cstruct","version":"2","license":"MIT"}'},
            "a package is not MIT": {"packages/poodle/package.json": '{"name":"@blamnetwork/poodle","version":"0.1.0","license":"ISC"}'},
        }
        for label, extra in cases.items():
            with self.subTest(label):
                self.make_tiger(extra)
                r = self.run_script("-DryRun")
                self.assertNotEqual(r.returncode, 0, r.stdout)
                self.assertIn("needs updating", said(r))
        self.make_tiger()
        (self.tiger / "packages" / "rsat" / "LICENSE").unlink()
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("packages/rsat/LICENSE", said(r))

    def tz_args(self, z, h):
        return ["-NodeZip", str(self.node_zip), "-TigerTrimZip", str(z), "-TigerTrimSha256", h]

    def run_with_tiger_zip(self, z, h, *extra):
        cmd = [PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", "0.1.0", "-Repo", str(self.repo), "-LauncherExe", str(self.launcher),
               "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv), "-ForkCommit", "abc1234def", "-Out", str(self.out),
               "-PwshZip", str(self.pwsh_zip), "-PythonZip", str(self.python_zip), *self.tz_args(z, h), *self.pin_args(), *extra]
        return subprocess.run(cmd, capture_output=True, text=True, timeout=300, env=self.script_env())

    def test_a_pre_trimmed_zip_gives_the_same_bin_tiger(self):
        z, h = self.trim_zip()
        r = self.run_with_tiger_zip(z, h)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        with zipfile.ZipFile(self.out / "ProjectTiger-tester-0.1.0-TESTPIN.zip") as rz:
            names = set(rz.namelist())
        self.assertTrue(TIGER_TRIM <= names)
        self.assertEqual({n for n in names if n.startswith("bin/tiger/")}, TIGER_TRIM)

    def test_a_pre_trimmed_zip_is_hash_checked_and_vetted(self):
        z, h = self.trim_zip()
        r = self.run_with_tiger_zip(z, "0" * 64, "-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("is not 000", said(r))
        # a fukugen-daihon entry, a stray package, a missing licence and a path out of the folder are all refused even with a right hash
        with zipfile.ZipFile(z) as zf:
            base = {n: zf.read(n) for n in zf.namelist()}
        cases = {"fukugen": {"packages/fukugen-daihon/a.js": b"x"}, "stray": {"node_modules/typescript/index.js": b"x"},
                 "dotdot": {"../evil.txt": b"x"}}
        for label, extra in cases.items():
            with self.subTest(label):
                bad = self.tmp / f"bad-{label}.zip"
                with zipfile.ZipFile(bad, "w") as bz:
                    for n, d in {**base, **extra}.items():
                        bz.writestr(n, d)
                r = self.run_with_tiger_zip(bad, hashlib.sha256(bad.read_bytes()).hexdigest(), "-DryRun")
                self.assertNotEqual(r.returncode, 0, r.stdout)
        nolic = self.tmp / "nolic.zip"
        with zipfile.ZipFile(nolic, "w") as bz:
            for n, d in base.items():
                if n != "LICENSES/gibbon.txt":
                    bz.writestr(n, d)
        r = self.run_with_tiger_zip(nolic, hashlib.sha256(nolic.read_bytes()).hexdigest(), "-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("LICENSES/gibbon.txt", said(r))
        self.assertFalse(self.out.exists())

    def test_exactly_one_tiger_source(self):
        z, h = self.trim_zip()
        r = self.run_with_tiger_zip(z, h, "-TigerDir", str(self.tiger), "-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("exactly one of", said(r))
        cmd = [PWSH, "-NoProfile", "-File", str(SCRIPT), "-Version", "0.1.0", "-Repo", str(self.repo), "-LauncherExe", str(self.launcher),
               "-EmulatorDir", str(self.emu), "-ServerDir", str(self.srv), "-ForkCommit", "abc1234def", "-PwshZip", str(self.pwsh_zip),
               "-PythonZip", str(self.python_zip), "-NodeZip", str(self.node_zip), *self.pin_args(), "-DryRun"]
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=300, env=self.script_env())
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("exactly one of", said(r))
        r = self.run_with_tiger_zip(z, "", "-DryRun")
        self.assertNotEqual(r.returncode, 0)

    def test_a_fukugen_folder_in_the_snapshot_is_refused(self):
        (self.repo / "fukugen-daihon").mkdir()
        (self.repo / "fukugen-daihon" / "a.txt").write_text("x")
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-q", "-m", "bad")
        r = self.run_script("-DryRun")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("fukugen-daihon", said(r))

    def test_real_repository_passes_the_guards(self):
        """The repository's own tree at HEAD holds nothing the guards refuse (dry run, nothing written)."""
        if git(ROOT, "status", "--porcelain", "--untracked-files=no"):
            self.skipTest("the work tree has uncommitted changes; the script refuses them")
        if not (ROOT / "tools" / "release").is_dir():
            self.skipTest("no release tooling in this tree")
        self.repo = ROOT
        r = self.run_script("-DryRun")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("repository snapshot", r.stdout)


if __name__ == "__main__":
    unittest.main()
