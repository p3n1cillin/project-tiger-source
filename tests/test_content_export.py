# SPDX-License-Identifier: GPL-2.0-or-later
"""The content export Setup builds from the tester's own dump (offline, a stub node and synthetic dump files).

- d1-tester-setup.ps1 -MakeBundles runs `node export-bundles.mjs <base packages> <bundles>.new`, with D1_TIGER_DIR set, and swaps the
  result in as <data>\\bundles-56578 with .d1-stamp; it refuses (node, tiger or the dump missing, a short export, a path inside the
  repository) and keeps what was there.
- The `bundles` check, Test-D1BundlesReady and d1paths.bundles_ready() agree: index.json, the stamp, and enough worlds.
- Get-D1Node / Get-D1TigerDir / Get-D1BundlesDir and their Python twins.
Nothing here starts a server or the emulator; no game file is read.
"""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

REPO = Path(__file__).resolve().parents[1]
SETUP = REPO / 'tools' / 'ps4_setup'
sys.path.insert(0, str(SETUP))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import d1paths  # noqa: E402
from test_tester_mode import Layout  # noqa: E402

PWSH = shutil.which('pwsh')
TESTER_SETUP = SETUP / 'd1-tester-setup.ps1'
D1PATHS_PS1 = SETUP / 'D1Paths.ps1'
TOOL = REPO / 'tools' / 'script-host' / 'tools' / 'export-bundles.mjs'
TSV = REPO / 'ps4' / 'fixtures' / '56578' / 'worlds' / 'activities.tsv'
WINDOWS = os.name == 'nt'
NODE_REL = Path('bin') / 'node' / 'node.exe' if WINDOWS else Path('bin') / ('macos' if sys.platform == 'darwin' else 'linux') / 'node' / 'bin' / 'node'


def stamp():
    return 'build=56578 tool=' + hashlib.sha256(TOOL.read_bytes()).hexdigest()


def needed():
    return d1paths.bundles_worlds_needed()


def pwsh(args, env, timeout=300):
    return subprocess.run([PWSH, '-NoProfile', '-NonInteractive', *args], capture_output=True, text=True, env=env, timeout=timeout)


def write_export(out, worlds):
    out.mkdir(parents=True, exist_ok=True)
    (out / 'index.json').write_text(json.dumps({'build': 'x', 'problems': [], 'worlds': [{'world': f'w{i}'} for i in range(worlds)]}), encoding='utf-8')


class StubNode:
    """A stand-in node (a PowerShell script, run by -NodeExe): `--version` prints the version; otherwise it records its arguments and
    D1_TIGER_DIR in <log> and writes an index.json of $env:D1_STUB_WORLDS worlds into its last argument, exiting $env:D1_STUB_EXIT."""

    def __init__(self, tmp, version='v22.11.0'):
        self.log = Path(tmp) / 'node-calls.txt'
        self.exe = Path(tmp) / 'stub-node.ps1'
        self.exe.write_text(
            "if ($args[0] -eq '--version') { '%s'; exit 0 }\n"
            "Add-Content -LiteralPath '%s' -Value (($args -join '|') + '|tiger=' + $env:D1_TIGER_DIR)\n"
            "$out = $args[$args.Count - 1]\n"
            "New-Item -ItemType Directory -Force $out | Out-Null\n"
            "$w = @(1..[int]$env:D1_STUB_WORLDS | ForEach-Object { @{ world = \"w$_\" } })\n"
            "[IO.File]::WriteAllText((Join-Path $out 'index.json'), (@{ build = 'x'; problems = @(); worlds = $w } | ConvertTo-Json -Depth 5))\n"
            "exit [int]$env:D1_STUB_EXIT\n" % (version, str(self.log).replace("'", "''")), encoding='utf-8')

    def calls(self):
        return self.log.read_text(encoding='utf-8').splitlines() if self.log.is_file() else []


def bundles_env(lay, tmp, worlds=None, exit_code=0, tiger=True, **extra):
    tg = Path(tmp) / 'tiger'
    if tiger:
        tg.mkdir(exist_ok=True)
    env = lay.env(D1_STUB_WORLDS=str(needed() if worlds is None else worlds), D1_STUB_EXIT=str(exit_code), **extra)
    env.pop('D1_TIGER_DIR', None)
    if tiger:
        env['D1_TIGER_DIR'] = str(tg)
    return env


@unittest.skipUnless(PWSH, 'pwsh is not installed')
class MakeBundles(unittest.TestCase):
    def run_setup(self, lay, *args, env):
        return pwsh(['-File', str(TESTER_SETUP), *args], env)

    def bundles(self, lay):
        return Path(lay.tmp) / 'cfg' / 'bundles-56578'

    def checks(self, r):
        return {c['check']: c for c in (j for j in (json.loads(l) for l in r.stdout.splitlines() if l.strip()) if 'check' in j)}

    def test_writes_index_and_stamp_then_is_ready_and_skips_a_second_run(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            env = bundles_env(lay, tmp)
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=env)
            self.assertEqual(r.returncode, 0, r.stderr + r.stdout)
            out = self.bundles(lay)
            self.assertTrue((out / 'index.json').is_file())
            self.assertEqual((out / '.d1-stamp').read_text(encoding='utf-8').strip(), stamp())
            self.assertFalse(Path(str(out) + '.new').exists())
            calls = node.calls()
            self.assertEqual(len(calls), 1, calls)
            parts = calls[0].split('|')
            self.assertEqual(Path(parts[0]), TOOL)
            self.assertEqual(Path(parts[1]), lay.game / 'packages')            # the base packages folder
            self.assertEqual(Path(parts[2]), Path(str(out) + '.new'))            # written beside the target, then swapped in
            self.assertEqual(Path(parts[3][len('tiger='):]), Path(tmp) / 'tiger')
            r = self.run_setup(lay, '-Json', env=env)
            self.assertTrue(self.checks(r)['bundles']['ok'], r.stdout)
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=env)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertIn('already up to date', r.stderr)
            self.assertEqual(len(node.calls()), 1)                               # ready: node was not run again

    def test_a_split_dump_uses_the_base_packages_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            base = Path(tmp) / 'dumps' / 'CUSA00219'
            (base / 'sce_sys').mkdir(parents=True)
            (base / 'packages').mkdir()
            (base / 'eboot.bin').write_bytes((lay.game / 'eboot.bin').read_bytes())
            (base / 'sce_sys' / 'param.sfo').write_bytes((lay.game / 'sce_sys' / 'param.sfo').read_bytes())
            (base / 'packages' / 'x.pkg').write_bytes(b'pkg')
            update = Path(tmp) / 'dumps' / 'CUSA00219-UPDATE'
            (update / 'packages').mkdir(parents=True)
            (update / 'packages' / 'u.pkg').write_bytes(b'pkg')
            node = StubNode(tmp)
            env = bundles_env(lay, tmp, D1_GAME=str(base))
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=env)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual(Path(node.calls()[0].split('|')[1]), base / 'packages')

    def test_a_stale_stamp_exports_again(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            env = bundles_env(lay, tmp)
            out = self.bundles(lay)
            write_export(out, needed())
            (out / '.d1-stamp').write_text('build=56578 tool=old\n', encoding='utf-8')
            r = self.run_setup(lay, '-Json', env=env)
            self.assertFalse(self.checks(r)['bundles']['ok'])
            self.assertIn('built again', self.checks(r)['bundles']['detail'])
            self.assertNotIn('.d1-stamp', self.checks(r)['bundles']['detail'])
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=env)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual(len(node.calls()), 1)
            self.assertEqual((out / '.d1-stamp').read_text(encoding='utf-8').strip(), stamp())

    def test_too_few_worlds_is_refused_and_keeps_the_old_export(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            out = self.bundles(lay)
            write_export(out, 1)                        # an old, short export (no stamp): not ready
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=bundles_env(lay, tmp, worlds=3))
            self.assertEqual(r.returncode, 2, r.stderr)
            self.assertIn('refused', r.stderr)
            self.assertFalse(Path(str(out) + '.new').exists())
            self.assertEqual(len(json.loads((out / 'index.json').read_text(encoding='utf-8'))['worlds']), 1)
            self.assertFalse((out / '.d1-stamp').exists())

    def test_a_failing_node_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=bundles_env(lay, tmp, exit_code=3))
            self.assertEqual(r.returncode, 2)
            self.assertIn('node exited 3', r.stderr)
            self.assertFalse(self.bundles(lay).exists())

    def test_node_missing_or_too_old_is_a_clear_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(Path(tmp) / 'no-node.ps1'), env=bundles_env(lay, tmp))
            self.assertEqual(r.returncode, 1)
            self.assertIn('node is not found', r.stderr)
            old = StubNode(tmp, version='v20.1.0')
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(old.exe), env=bundles_env(lay, tmp))
            self.assertEqual(r.returncode, 4)
            self.assertIn('node 22 or newer', r.stderr)
            self.assertEqual(old.calls(), [])
            self.assertFalse(self.bundles(lay).exists())

    def test_tiger_missing_is_a_clear_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=bundles_env(lay, tmp, tiger=False))
            self.assertEqual(r.returncode, 1)
            self.assertIn('tiger runtime is not found', r.stderr)
            self.assertEqual(node.calls(), [])
            env = bundles_env(lay, tmp, tiger=False)
            env['D1_TIGER_DIR'] = str(Path(tmp) / 'nope')     # set, but not a folder
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=env)
            self.assertEqual(r.returncode, 1)
            self.assertIn('tiger runtime is not found', r.stderr)

    def test_dump_missing_is_a_clear_failure(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            env = bundles_env(lay, tmp)
            env['D1_GAME'] = str(Path(tmp) / 'no dump here')
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=env)
            self.assertEqual(r.returncode, 3)
            self.assertIn('not a folder', r.stderr)
            shutil.rmtree(lay.game / 'packages')
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=bundles_env(lay, tmp))
            self.assertEqual(r.returncode, 3)
            self.assertIn('no packages folder', r.stderr)
            env = bundles_env(lay, tmp)
            env.pop('D1_GAME')
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=env)
            self.assertEqual(r.returncode, 3)
            self.assertEqual(node.calls(), [])

    def test_the_bundles_row_is_plain_for_a_tester(self):
        jargon = ('export-bundles', '.mjs', 'activities', '.tsv', '.d1-stamp', 'index.json', 'node', 'tiger', '-MakeBundles', 'bundles-56578')
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            env = bundles_env(lay, tmp)
            row = self.checks(self.run_setup(lay, '-Json', env=env))['bundles']          # nothing built yet
            self.assertEqual(row['detail'], 'not ready: not built yet')
            for text in (row['detail'], row['fix']):
                for word in jargon:
                    self.assertNotIn(word, text.lower() if word != '-MakeBundles' else text, (word, text))
            out = self.bundles(lay)
            write_export(out, 1)
            (out / '.d1-stamp').write_text('build=56578 tool=old\n', encoding='utf-8')   # a stale export
            row = self.checks(self.run_setup(lay, '-Json', env=env))['bundles']
            self.assertEqual(row['detail'], 'not ready: needs to be built again')
            write_export(out, needed())
            (out / '.d1-stamp').write_text(stamp() + '\n', encoding='utf-8')
            row = self.checks(self.run_setup(lay, '-Json', env=env))['bundles']          # ready
            self.assertEqual((row['ok'], row['detail']), (True, 'ready'))

    def test_hosted_mode_has_nothing_to_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            settings = Path(tmp) / 'hosted.env'
            settings.write_text('D1_SERVERS=hosted\n', encoding='utf-8')
            r = self.run_setup(lay, '-MakeBundles', '-Settings', str(settings), '-NodeExe', str(node.exe), env=bundles_env(lay, tmp))
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertIn('Our servers mode: the mission content is on the server, nothing to build', r.stderr)
            self.assertEqual(node.calls(), [])
            self.assertFalse(self.bundles(lay).exists())

    @unittest.skipUnless(WINDOWS, 'a locked file stops a folder rename on Windows')
    def test_a_locked_file_keeps_the_old_export_and_nests_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            out = self.bundles(lay)
            write_export(out, 1)                        # an old export (no stamp: not ready, so Prepare rebuilds it)
            with open(out / 'index.json', 'rb'):        # held open: the folder cannot be renamed
                r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=bundles_env(lay, tmp))
            self.assertEqual(r.returncode, 2, r.stderr)
            self.assertIn('the previous export was kept', r.stderr)
            self.assertIn('cannot move', r.stderr)
            self.assertEqual(sorted(p.name for p in out.iterdir()), ['index.json'])    # nothing nested inside the survivor
            self.assertEqual(len(json.loads((out / 'index.json').read_text(encoding='utf-8'))['worlds']), 1)
            self.assertFalse(Path(str(out) + '.new').exists())
            self.assertFalse(Path(str(out) + '.old').exists())
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=bundles_env(lay, tmp))   # unlocked: replaces it
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual((out / '.d1-stamp').read_text(encoding='utf-8').strip(), stamp())
            self.assertFalse(Path(str(out) + '.old').exists())

    def test_a_data_folder_inside_the_repository_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            lay = Layout(tmp)
            node = StubNode(tmp)
            inside = REPO / 'tmp-content-export-test-do-not-create'
            r = self.run_setup(lay, '-MakeBundles', '-NodeExe', str(node.exe), env=bundles_env(lay, tmp, D1_ROOT=str(inside)))
            self.assertEqual(r.returncode, 2)
            self.assertIn('inside the repository', r.stderr)
            self.assertFalse(inside.exists())
            self.assertEqual(node.calls(), [])


@unittest.skipUnless(PWSH, 'pwsh is not installed')
class PathsTwins(unittest.TestCase):
    """Get-D1Node, Get-D1TigerDir, Get-D1BundlesDir and Test-D1BundlesReady, against d1paths.py, in a fake release and in a checkout."""

    def release(self, tmp):
        rel = Path(tmp) / 'rel'
        (rel / 'tools' / 'ps4_setup').mkdir(parents=True)
        for name in ('D1Paths.ps1', 'd1paths.py'):
            shutil.copy(SETUP / name, rel / 'tools' / 'ps4_setup' / name)
        (rel / 'tools' / 'script-host' / 'tools').mkdir(parents=True)
        shutil.copy(TOOL, rel / 'tools' / 'script-host' / 'tools' / TOOL.name)
        (rel / 'ps4' / 'fixtures' / '56578' / 'worlds').mkdir(parents=True)
        shutil.copy(TSV, rel / 'ps4' / 'fixtures' / '56578' / 'worlds' / TSV.name)
        (rel / 'RELEASE.txt').write_text('Project Tiger tester release\n', encoding='utf-8')
        (rel / NODE_REL).parent.mkdir(parents=True)
        (rel / NODE_REL).write_bytes(b'node')
        (rel / 'bin' / 'tiger').mkdir(parents=True)
        return rel

    def env(self, tmp, **extra):
        env = {k: v for k, v in os.environ.items() if not k.startswith('D1_')}
        env['D1_PATHS_CONFIG'] = str(Path(tmp) / 'cfg' / 'paths.json')
        env.update(extra)
        return env

    def python_twin(self, rel):
        spec = importlib.util.spec_from_file_location('d1paths_rel', rel / 'tools' / 'ps4_setup' / 'd1paths.py')
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod

    def ps(self, rel, expr, env):
        r = pwsh(['-Command', f". '{rel / 'tools' / 'ps4_setup' / 'D1Paths.ps1'}'; {expr}"], env)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.strip()

    def test_release_layout_resolves_the_bundled_node_tiger_and_the_data_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            rel = self.release(tmp)
            data = Path(tmp) / 'data'
            env = self.env(tmp, D1_ROOT=str(data), D1_TIGER_DIR=str(Path(tmp) / 'ignored'))
            self.assertEqual(Path(self.ps(rel, 'Get-D1Node', env)), rel / NODE_REL)
            self.assertEqual(Path(self.ps(rel, 'Get-D1TigerDir', env)), rel / 'bin' / 'tiger')   # the release wins over D1_TIGER_DIR
            self.assertEqual(Path(self.ps(rel, 'Get-D1BundlesDir', env)), data / 'bundles-56578')
            old = dict(os.environ)
            try:
                for k in list(os.environ):
                    if k.startswith('D1_'):
                        del os.environ[k]
                os.environ.update({k: v for k, v in env.items() if k.startswith('D1_')})
                twin = self.python_twin(rel)
                self.assertEqual(twin.node_path(), rel / NODE_REL)
                self.assertEqual(twin.tiger_dir(), rel / 'bin' / 'tiger')
                self.assertEqual(twin.bundles_dir(), data / 'bundles-56578')
            finally:
                os.environ.clear()
                os.environ.update(old)

    def test_checkout_falls_back_to_d1_tools_and_d1_tiger_dir(self):
        with tempfile.TemporaryDirectory() as tmp:
            rel = self.release(tmp)
            (rel / 'RELEASE.txt').unlink()                 # a source checkout
            tools = Path(tmp) / 'tools'
            node = tools / 'node' / ('node.exe' if WINDOWS else 'node')
            node.parent.mkdir(parents=True)
            node.write_bytes(b'node')
            tiger = Path(tmp) / 'tiger'
            tiger.mkdir()
            env = self.env(tmp, D1_TOOLS=str(tools), D1_TIGER_DIR=str(tiger))
            self.assertEqual(Path(self.ps(rel, 'Get-D1Node', env)), node)
            self.assertEqual(Path(self.ps(rel, 'Get-D1TigerDir', env)), tiger)
            # No root: the data folder is the one beside paths.json.
            self.assertEqual(Path(self.ps(rel, 'Get-D1BundlesDir', env)), Path(tmp) / 'cfg' / 'bundles-56578')
            nothing = self.env(tmp)
            self.assertEqual(self.ps(rel, 'Get-D1TigerDir', nothing), '')

    def test_a_missing_part_of_the_install_is_not_ready_and_never_throws(self):
        with tempfile.TemporaryDirectory() as tmp:
            rel = self.release(tmp)
            env = self.env(tmp, D1_ROOT=str(Path(tmp) / 'data'))
            for victim, words in ((rel / 'ps4' / 'fixtures' / '56578' / 'worlds' / TSV.name, 'list of mission worlds'),
                                  (rel / 'tools' / 'script-host' / 'tools' / TOOL.name, 'export tool')):
                victim.unlink()
                self.assertEqual(self.ps(rel, 'Test-D1BundlesReady', env), 'False')
                why = self.ps(rel, '(Get-D1BundlesStatus).Why', env)
                self.assertEqual(why, 'part of this install is missing')                  # plain: what a tester may read
                tech = self.ps(rel, '(Get-D1BundlesStatus).Tech', env)
                self.assertIn(words, tech)                                                 # the detail stays technical
                twin = self.python_twin(rel)
                old = dict(os.environ)
                try:
                    os.environ.update({k: v for k, v in env.items() if k.startswith('D1_')})
                    ok, py_why = twin.bundles_status()
                finally:
                    os.environ.clear()
                    os.environ.update(old)
                self.assertFalse(ok)
                self.assertEqual(py_why, 'part of this install is missing')
                os.environ.update({k: v for k, v in env.items() if k.startswith('D1_')})
                try:
                    self.assertIn(words, twin.bundles_status(technical=True)[1])
                finally:
                    os.environ.clear()
                    os.environ.update(old)
                shutil.copy(TSV if victim.name == TSV.name else TOOL, victim)

    def test_ready_agrees_between_powershell_and_python(self):
        with tempfile.TemporaryDirectory() as tmp:
            rel = self.release(tmp)
            data = Path(tmp) / 'data'
            env = self.env(tmp, D1_ROOT=str(data))
            out = data / 'bundles-56578'
            tool_sha = hashlib.sha256((rel / 'tools' / 'script-host' / 'tools' / TOOL.name).read_bytes()).hexdigest()
            want = 'build=56578 tool=' + tool_sha
            twin = self.python_twin(rel)
            need = twin.bundles_worlds_needed()
            self.assertGreater(need, 100)                   # the committed table names its worlds
            old = dict(os.environ)

            def both():
                ps = self.ps(rel, 'Test-D1BundlesReady', env) == 'True'
                os.environ.clear()
                os.environ.update(old)
                os.environ.update({k: v for k, v in env.items() if k.startswith('D1_')})
                py = twin.bundles_ready()
                os.environ.clear()
                os.environ.update(old)
                self.assertEqual(ps, py)
                return ps
            try:
                self.assertFalse(both())                                         # nothing there
                write_export(out, need)
                self.assertFalse(both())                                         # no stamp
                (out / '.d1-stamp').write_text(want + '\n', encoding='utf-8')
                self.assertTrue(both())
                (out / '.d1-stamp').write_text('build=56578 tool=0\n', encoding='utf-8')
                self.assertFalse(both())                                         # the tool changed
                (out / '.d1-stamp').write_text(want + '\n', encoding='utf-8')
                write_export(out, need - 1)
                self.assertFalse(both())                                         # short of the table's worlds
                write_export(out, need + 5)
                self.assertTrue(both())
                (out / 'index.json').write_text('not json', encoding='utf-8')
                self.assertFalse(both())
            finally:
                os.environ.clear()
                os.environ.update(old)


class PythonMakeBundles(unittest.TestCase):
    """d1paths.make_bundles, the unix launchers' shell entry: refusals first (no node run), then a stub node that writes the export."""

    def setUp(self):
        self.old = dict(os.environ)
        for k in list(os.environ):
            if k.startswith('D1_'):
                del os.environ[k]
        self.tmp = tempfile.TemporaryDirectory()
        t = Path(self.tmp.name)
        os.environ['D1_PATHS_CONFIG'] = str(t / 'cfg' / 'paths.json')
        os.environ['D1_ROOT'] = str(t / 'data')
        self.packages = t / 'dump' / 'packages'
        self.packages.mkdir(parents=True)
        self.tiger = t / 'tiger'
        self.tiger.mkdir()

    def tearDown(self):
        os.environ.clear()
        os.environ.update(self.old)
        self.tmp.cleanup()

    def stub(self, worlds, code=0):
        t = Path(self.tmp.name)
        out_json = json.dumps({'worlds': [{'world': f'w{i}'} for i in range(worlds)]})
        script = t / ('stub.cmd' if WINDOWS else 'stub.sh')
        if WINDOWS:   # %3 is the output folder; the JSON has no quotes the shell would eat
            (t / 'index.src').write_text(out_json, encoding='utf-8')
            script.write_text('@echo off\r\nmkdir "%3"\r\ncopy /y "' + str(t / 'index.src') + '" "%3\\index.json" >nul\r\nexit /b ' + str(code) + '\r\n')
        else:
            (t / 'index.src').write_text(out_json, encoding='utf-8')
            script.write_text('#!/bin/sh\nmkdir -p "$3"\ncp "' + str(t / 'index.src') + '" "$3/index.json"\nexit ' + str(code) + '\n')
            script.chmod(0o755)
        return script

    def test_refusals_run_nothing(self):
        os.environ['D1_TIGER_DIR'] = str(self.tiger)
        self.assertEqual(d1paths.make_bundles(self.packages, node=Path(self.tmp.name) / 'no-node'), 1)             # node missing
        stub = self.stub(1)
        del os.environ['D1_TIGER_DIR']
        self.assertEqual(d1paths.make_bundles(self.packages, node=stub), 1)                                       # tiger missing
        os.environ['D1_TIGER_DIR'] = str(self.tiger)
        self.assertEqual(d1paths.make_bundles(Path(self.tmp.name) / 'no dump', node=stub), 1)                     # dump missing
        self.assertFalse(d1paths.bundles_dir().exists())
        os.environ['D1_FIXTURES'] = str(Path(self.tmp.name) / 'no fixtures')                                       # the mission list missing
        self.assertEqual(d1paths.make_bundles(self.packages, node=stub), 1)
        self.assertFalse(d1paths.bundles_dir().exists())

    def test_the_swap_never_loses_a_good_export(self):
        os.environ['D1_TIGER_DIR'] = str(self.tiger)
        out = d1paths.bundles_dir()
        write_export(out, 1)                                               # an old export, not ready (no stamp)
        real = os.rename
        try:
            def fail_second(src, dst, *a, **k):                           # the new export cannot be moved into place
                if str(src).endswith('.new'):
                    raise PermissionError('locked')
                return real(src, dst, *a, **k)
            os.rename = fail_second
            self.assertEqual(d1paths.make_bundles(self.packages, node=self.stub(needed())), 2)
        finally:
            os.rename = real
        self.assertEqual(len(json.loads((out / 'index.json').read_text(encoding='utf-8'))['worlds']), 1)   # the old one is back
        self.assertFalse(Path(str(out) + '.old').exists() or Path(str(out) + '.new').exists())
        self.assertEqual(d1paths.make_bundles(self.packages, node=self.stub(needed())), 0)
        self.assertTrue(d1paths.bundles_ready())
        self.assertFalse(Path(str(out) + '.old').exists())

    @unittest.skipUnless(WINDOWS, 'a locked file stops a folder rename on Windows')
    def test_a_locked_file_keeps_the_old_export(self):
        os.environ['D1_TIGER_DIR'] = str(self.tiger)
        out = d1paths.bundles_dir()
        write_export(out, 1)
        with open(out / 'index.json', 'rb'):
            self.assertEqual(d1paths.make_bundles(self.packages, node=self.stub(needed())), 2)
        self.assertEqual(sorted(p.name for p in out.iterdir()), ['index.json'])
        self.assertFalse(Path(str(out) + '.new').exists())

    def test_a_good_export_is_stamped_and_ready_and_a_short_one_is_refused(self):
        os.environ['D1_TIGER_DIR'] = str(self.tiger)
        self.assertEqual(d1paths.make_bundles(self.packages, node=self.stub(2)), 2)                               # short of the table's worlds
        self.assertFalse(d1paths.bundles_dir().exists())
        self.assertEqual(d1paths.make_bundles(self.packages, node=self.stub(needed(), code=1)), 2)                # node failed
        self.assertEqual(d1paths.make_bundles(self.packages, node=self.stub(needed())), 0)
        self.assertEqual((d1paths.bundles_dir() / '.d1-stamp').read_text(encoding='utf-8').strip(), stamp())
        self.assertTrue(d1paths.bundles_ready())
        self.assertFalse(Path(str(d1paths.bundles_dir()) + '.new').exists())


@unittest.skipUnless(PWSH and WINDOWS, 'the 8.3 short name needs Windows and pwsh')
class SidecarPathsWithABlank(unittest.TestCase):
    """The activity host splits D1_AH_SCRIPTS_SIDECAR on blanks (script_bridge.rs): a path with a blank is used through its 8.3 short name
    where the volume has one; otherwise the start stops with a plain message. Nothing else is made (no links, no folders)."""
    SESSION = REPO / 'tools' / 'launcher' / 'Start-D1Session.ps1'

    def short(self, path):
        text = self.SESSION.read_text(encoding='utf-8')
        start = text.index('function Get-ShortPath')
        func = text[start:text.index('# True for a real program only', start)]
        r = pwsh(['-Command', f"{func}\n(Get-ShortPath '{path}')"], dict(os.environ))
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.strip()

    def test_the_short_name_is_used_when_the_volume_gives_one_else_the_path_is_returned_as_it_is(self):
        with tempfile.TemporaryDirectory() as tmp:
            spaced = Path(tmp) / 'my folder'
            spaced.mkdir()
            (spaced / 'node.exe').write_text('x', encoding='utf-8')
            got = self.short(spaced / 'node.exe')
            if ' ' in got:
                self.assertEqual(Path(got), spaced / 'node.exe')    # no short name on this volume: unchanged, and the start stops (below)
            else:
                self.assertTrue(Path(got).is_file())                  # one word for the host's split
                self.assertEqual(Path(got).read_text(encoding='utf-8'), 'x')
            self.assertEqual(self.short(Path(tmp) / 'plain.exe'), str(Path(tmp) / 'plain.exe'))

    def test_without_a_short_name_the_start_stops_with_a_plain_message_and_a_dry_run_lists_it(self):
        text = self.SESSION.read_text(encoding='utf-8')
        self.assertIn('Move the launcher folder (and Setup\'s node folder) to a path without spaces, then press Play again.', text)
        block = text[text.index('$sidecarWords = foreach'):]
        block = block[:block.index("# The VPS's activity table")]
        self.assertIn('Get-ShortPath $word', block)
        self.assertIn('$planned += "MISSING: $msg"', block)         # a dry run lists it
        self.assertIn('} else { throw $msg }', block)               # a start stops
        self.assertNotRegex(block, r'(?i)junction|symlink|mklink|New-Item')

    def test_no_script_or_source_makes_a_link(self):
        import re
        bad = re.compile(r'(?i)ItemType\s+(Junction|SymbolicLink)|mklink|CreateSymbolicLink|Get-D1BlankFreePath')
        hits = []
        for folder in (REPO / 'tools' / 'launcher', REPO / 'tools' / 'ps4_setup'):
            for f in folder.rglob('*'):
                if not f.is_file() or f.suffix.lower() not in ('.ps1', '.cmd', '.py', '.cpp', '.h'):
                    continue
                rel = f.relative_to(REPO).as_posix()
                if '/tests/' in rel or '/third_party/' in rel or 'node_modules' in rel or '.generated' in rel:
                    continue
                if bad.search(f.read_text(encoding='utf-8', errors='replace')):
                    hits.append(rel)
        self.assertEqual(hits, [])


class MakeBundlesUnexpectedErrors(unittest.TestCase):
    def test_an_uncaught_error_exits_2_not_1(self):
        text = TESTER_SETUP.read_text(encoding='utf-8')
        block = text[text.index('if ($MakeBundles) {\ntry {') if 'if ($MakeBundles) {\ntry {' in text else text.index('if ($MakeBundles) {'):]
        self.assertIn('try {', block[:80])
        self.assertRegex(block, r'\} catch \{[^}]*failed: \$\(\$_\.Exception\.Message\)[^}]*exit 2')

if __name__ == '__main__':
    unittest.main()
