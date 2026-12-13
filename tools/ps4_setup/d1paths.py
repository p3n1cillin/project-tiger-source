# SPDX-License-Identifier: GPL-2.0-or-later
"""d1paths - where the local D1 lab files live, without hardcoding anyone's machine.

Every location resolves lazily, so importing this module never fails. Sources, first match wins:

  1. an environment variable (D1_ROOT, D1_TOOLS, ...);
  2. for a packaged tester release (RELEASE.txt at root), the release's own bundled
     bin/shadPS4 and bin/servers;
  3. the same name, lowercase without the D1_ prefix ("root", "tools", ...), in the per-user
     config file: %APPDATA%\\d1reimagined\\paths.json on Windows,
     ${XDG_CONFIG_HOME:-~/.config}/d1reimagined/paths.json elsewhere (D1_PATHS_CONFIG overrides);
  4. the default, relative to another location (below).

  root         D1_ROOT         (required unless every location you use is set directly)
  tools        D1_TOOLS        root/tools
  shadps4      D1_SHADPS4      tools/shadPS4/0.19.0
  liborbispkg  D1_LIBORBISPKG  tools/liborbispkg/0.2.245
  third_party  D1_THIRD_PARTY  root/third-party (other people's code and data, read-only inputs)
  workspace    D1_WORKSPACE    root/d1preservation-main
  staging      D1_STAGING      workspace/cfw-staging
  pkg_dir      D1_PKG_DIR      root/01.29/d1shad
  fixtures     D1_FIXTURES     this repository's ps4/fixtures/56578 (served characters, mission lists)
  game         D1_GAME         no default: a tester's own dump folder (eboot.bin, sce_sys/param.sfo,
                               packages/); setting it switches the scripts to tester mode
  server_bin   D1_SERVER_BIN   no default: folder of prebuilt d1-responder, d1-activity-host,
                               shadnet-server, d1-oracle and d1-pkg; when set, nothing runs cargo
  manifest     D1_MANIFEST     root/manifests/later-56578-full_en.bin (the served manifest file)
  eboot        D1_EBOOT        the plain ELF the servers read: later-56578-eboot.elf beside the manifest

Use from a sibling script (works under `python -I`, which drops the script directory):

    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import d1paths
    log = d1paths.shadps4() / 'user' / 'log' / 'shad_log.txt'

Content export (the mission-script sidecar's bundles, built by d1-tester-setup.ps1 -MakeBundles from the tester's dump):
node_path(), tiger_dir(), bundles_dir() (<data>/bundles-56578) and bundles_ready(); `python d1paths.py make-bundles
<dump>/packages` builds it and `python d1paths.py bundles-ready` reports it (exit 0 or 1).

`python d1paths.py` prints every location and where it came from; `python d1paths.py staging`
prints one (as a forward-slash path, for shell scripts). D1Paths.ps1 is the
PowerShell twin and must resolve the same way.
"""
import hashlib, json, os, shutil, subprocess, sys
from pathlib import Path

# name -> (parent location or None, default path below the parent)
LOCATIONS = {
    'root': (None, None),
    'tools': ('root', 'tools'),
    'shadps4': ('tools', 'shadPS4/0.19.0'),
    'liborbispkg': ('tools', 'liborbispkg/0.2.245'),
    'third_party': ('root', 'third-party'),
    'workspace': ('root', 'd1preservation-main'),
    'staging': ('workspace', 'cfw-staging'),
    'pkg_dir': ('root', '01.29/d1shad'),
    # 'repo': below this repository (two folders up from tools/ps4_setup), not below the root.
    'fixtures': ('repo', 'ps4/fixtures/56578'),
    # No default and no D1_ROOT needed: unset raises D1PathError (use is_set()).
    'game': ('none', None),
    'server_bin': ('none', None),
    'manifest': ('root', 'manifests/later-56578-full_en.bin'),
    'eboot': ('manifest', 'later-56578-eboot.elf'),   # beside the manifest file
}
REPO = Path(__file__).resolve().parents[2]


class D1PathError(SystemExit):
    """A location could not be resolved. Exits with the message when uncaught."""


def env_name(name):
    return 'D1_' + name.upper()


def config_file():
    explicit = os.environ.get('D1_PATHS_CONFIG')
    if explicit:
        return Path(explicit)
    if os.name == 'nt':
        base = os.environ.get('APPDATA') or os.path.join(os.path.expanduser('~'), 'AppData', 'Roaming')
    else:
        base = os.environ.get('XDG_CONFIG_HOME') or os.path.join(os.path.expanduser('~'), '.config')
    return Path(base) / 'd1reimagined' / 'paths.json'


def _config():
    path = config_file()
    try:
        with open(path, encoding='utf-8-sig') as f:
            data = json.load(f)
    except FileNotFoundError:
        return {}
    except (OSError, ValueError) as e:
        raise D1PathError(f'd1paths: cannot read {path}: {e}')
    if not isinstance(data, dict):
        raise D1PathError(f'd1paths: {path} must hold a JSON object, e.g. {{"root": "D:/Games/D1"}}')
    return data


def _clean(value):
    return Path(os.path.abspath(os.path.expanduser(os.path.expandvars(str(value)))))


def resolve(name):
    """Return (Path, source) for a location; source is 'env', 'release', 'config' or 'default'."""
    if name not in LOCATIONS:
        raise KeyError(f'unknown D1 location {name!r} (known: {", ".join(LOCATIONS)})')
    value = os.environ.get(env_name(name))
    if value:
        return _clean(value), 'env'
    # A packaged tester release (RELEASE.txt at root) carries its own bundled emulator and servers;
    # prefer them over stale paths recorded in paths.json by an earlier release.
    if (REPO / 'RELEASE.txt').is_file():
        if name == 'shadps4':
            cand = REPO / 'bin' / 'shadPS4'
            exe = 'shadPS4.exe' if os.name == 'nt' else 'shadPS4'
            if (cand / exe).is_file():
                return cand, 'release'
        if name == 'server_bin':
            cand = REPO / 'bin' / 'servers'
            if cand.is_dir():
                return cand, 'release'
    value = _config().get(name)
    if value:
        return _clean(value), 'config'
    parent, below = LOCATIONS[name]
    if parent == 'repo':
        return REPO.joinpath(*below.split('/')), 'default'
    if parent == 'manifest':
        return resolve('manifest')[0].parent / below, 'default'
    if name == 'manifest' and is_set('game') and not is_set('root'):
        # Tester mode (D1_GAME set, no root): a manifests folder beside paths.json, as D1Paths.ps1 does.
        return Path(os.path.abspath(config_file())).parent / 'manifests' / 'later-56578-full_en.bin', 'default'
    if parent == 'none':
        raise D1PathError(f'd1paths: {name} is not set. Set the environment variable {env_name(name)} '
                          f'or the "{name}" key in {config_file()}.')
    if parent is None:
        raise D1PathError(
            'd1paths: the D1 root folder is not set. Either set the environment variable D1_ROOT\n'
            '(e.g. D1_ROOT=D:/Games/D1), or create ' + str(config_file()) + ' containing\n'
            '{"root": "D:/Games/D1"} (see tools/ps4_setup/paths.example.json). Individual locations\n'
            'can be set the same way: ' + ', '.join(env_name(n) for n in LOCATIONS if LOCATIONS[n][0]) + '.')
    if name == 'staging' and is_set('game') and not is_set('workspace'):
        # Tester mode (D1_GAME set, no lab workspace): runs write beside paths.json.
        return Path(os.path.abspath(config_file())).parent / 'staging', 'default'
    return resolve(parent)[0].joinpath(*below.split('/')), 'default'


def get(name):
    return resolve(name)[0]


def root(): return get('root')
def tools(): return get('tools')
def shadps4(): return get('shadps4')
def liborbispkg(): return get('liborbispkg')
def third_party(): return get('third_party')
def workspace(): return get('workspace')
def staging(): return get('staging')
def pkg_dir(): return get('pkg_dir')
def fixtures(): return get('fixtures')
def game(): return get('game')
def server_bin(): return get('server_bin')
def manifest(): return get('manifest')
def eboot(): return get('eboot')


def is_set(name):
    """True when the location resolves (set, or has a default); never raises."""
    try:
        resolve(name)
        return True
    except SystemExit:
        return False


# --- the content export (the mission-script sidecar's bundles, made from the tester's own dump) -------------
# Twins of D1Paths.ps1's Get-D1Node, Get-D1TigerDir, Get-D1BundlesDir and Test-D1BundlesReady.
EXPORT_TOOL = REPO / 'tools' / 'script-host' / 'tools' / 'export-bundles.mjs'
ACTIVITIES_TSV = Path('worlds') / 'activities.tsv'


def _is_release():
    return (REPO / 'RELEASE.txt').is_file()


def node_path():
    """node 22: a release's bundled copy (bin/node/node.exe, bin/linux/node/bin/node, bin/macos/node/bin/node),
    else D1_TOOLS/node/node(.exe), else node on the PATH; None when there is none."""
    if _is_release():
        if os.name == 'nt':
            cand = REPO / 'bin' / 'node' / 'node.exe'
        elif sys.platform == 'darwin':
            cand = REPO / 'bin' / 'macos' / 'node' / 'bin' / 'node'
        else:
            cand = REPO / 'bin' / 'linux' / 'node' / 'bin' / 'node'
        if cand.is_file():
            return cand
    if is_set('tools'):
        cand = tools() / 'node' / ('node.exe' if os.name == 'nt' else 'node')
        if cand.is_file():
            return cand
    found = shutil.which('node')
    return Path(found) if found else None


def tiger_dir():
    """The tiger runtime: a release's bin/tiger, else $D1_TIGER_DIR; None when neither is a folder."""
    if _is_release() and (REPO / 'bin' / 'tiger').is_dir():
        return REPO / 'bin' / 'tiger'
    value = os.environ.get('D1_TIGER_DIR')
    if value and _clean(value).is_dir():
        return _clean(value)
    return None


def bundles_dir():
    """<data>/bundles-56578: below D1_ROOT (the Setup data folder), else beside paths.json."""
    data = root() if is_set('root') else Path(os.path.abspath(config_file())).parent
    return data / 'bundles-56578'


def bundles_stamp():
    """The one stamp line a finished export holds in <bundles>/.d1-stamp."""
    return 'build=56578 tool=' + hashlib.sha256(EXPORT_TOOL.read_bytes()).hexdigest()


def bundles_worlds_needed():
    """How many distinct worlds the committed ps4/fixtures/56578/worlds/activities.tsv names."""
    worlds = set()
    rows = [l for l in (fixtures() / ACTIVITIES_TSV).read_text(encoding='utf-8').splitlines() if l and not l.startswith('#')]
    for line in rows[1:]:
        cols = line.split('\t')
        if len(cols) > 4 and cols[4] and cols[4] != '-':
            worlds.add(cols[4])
    return len(worlds)


def bundles_status(technical=False):
    """(ready, why): index.json exists, the stamp matches, and the index holds at least as many worlds as the table needs.
    Never raises. `why` is plain ("not built yet", "needs to be built again", "part of this install is missing"), the text a
    tester may read; technical=True gives the reason with paths instead (for a log or the shell)."""
    try:
        ok, plain, tech = _bundles_status()
    except Exception as e:   # noqa: BLE001 - a status question must not raise
        ok, plain, tech = False, 'could not be checked', f'could not check: {e}'
    return ok, (tech or plain) if technical else plain


def _bundles_status():
    if not EXPORT_TOOL.is_file():
        return False, 'part of this install is missing', f'the export tool is missing: {EXPORT_TOOL}'
    if not (fixtures() / ACTIVITIES_TSV).is_file():
        return False, 'part of this install is missing', f'the list of mission worlds is missing: {fixtures() / ACTIVITIES_TSV}'
    d = bundles_dir()
    index = d / 'index.json'
    if not index.is_file():
        return False, 'not built yet', f'missing {index}'
    stamp = d / '.d1-stamp'
    have = stamp.read_text(encoding='utf-8').strip() if stamp.is_file() else ''
    if have != bundles_stamp():
        return False, ('needs to be built again' if have else 'not built yet'), \
            f'{stamp} is ' + ('out of date (the export tool changed)' if have else 'missing')
    try:
        worlds = len(json.loads(index.read_text(encoding='utf-8-sig')).get('worlds', []))
    except (OSError, ValueError, AttributeError) as e:
        return False, 'needs to be built again', f'cannot read {index}: {e}'
    needed = bundles_worlds_needed()
    if worlds < needed:
        return False, 'needs to be built again', f'{index} has {worlds} worlds, the mission table needs {needed}'
    return True, '', ''


def bundles_ready():
    return bundles_status()[0]


def make_bundles(packages, node=None):
    """Shell entry for the unix launchers: `node export-bundles.mjs <packages> <bundles_dir()>` with D1_TIGER_DIR from tiger_dir(),
    then the stamp. Written beside the target and swapped in, so a failed run keeps the old export. Returns 0; 1 with the reason on
    stderr when node, tiger or the packages folder is missing; 2 when the export fails or comes up short of worlds."""
    node = Path(node) if node else node_path()
    tiger = tiger_dir()
    packages = Path(packages)
    out = bundles_dir()
    why = None
    if node is None or not Path(node).is_file():
        why = 'node is not found (the release bundles node 22; or set D1_TOOLS)'
    elif tiger is None:
        why = 'the tiger runtime is not found (the release bundles bin/tiger; or set D1_TIGER_DIR)'
    elif not packages.is_dir():
        why = f'no packages folder: {packages}'
    elif not EXPORT_TOOL.is_file():
        why = f'missing {EXPORT_TOOL}'
    elif not (fixtures() / ACTIVITIES_TSV).is_file():
        why = f'the list of mission worlds is missing from this install ({fixtures() / ACTIVITIES_TSV})'
    if why:
        print(f'make-bundles: {why}', file=sys.stderr)
        return 1
    tmp = out.with_name(out.name + '.new')
    shutil.rmtree(tmp, ignore_errors=True)
    env = dict(os.environ, D1_TIGER_DIR=str(tiger), D1_TIGER=str(tiger))
    r = subprocess.run([str(node), str(EXPORT_TOOL), str(packages), str(tmp)], env=env)
    try:
        worlds = len(json.loads((tmp / 'index.json').read_text(encoding='utf-8-sig')).get('worlds', []))
    except (OSError, ValueError, AttributeError):
        worlds = -1
    needed = bundles_worlds_needed()
    if r.returncode != 0 or worlds < needed:
        shutil.rmtree(tmp, ignore_errors=True)
        print(f'make-bundles: refused: the export exited {r.returncode} with {max(worlds, 0)} worlds '
              f'(the table needs {needed}); nothing was kept', file=sys.stderr)
        return 2
    (tmp / '.d1-stamp').write_text(bundles_stamp() + '\n', encoding='utf-8', newline='\n')
    err = _swap_in(tmp, out)
    if err:
        shutil.rmtree(tmp, ignore_errors=True)
        print(f'make-bundles: could not put the new export in place: {err}; the previous export was kept', file=sys.stderr)
        return 2
    print(f'make-bundles: wrote {out} ({worlds} worlds)', file=sys.stderr)
    return 0


def _swap_in(new, out):
    """Replace `out` by `new` without ever losing a good `out`: out -> out.old, new -> out, then delete out.old; when the second
    rename fails, out.old is put back. Returns None, or the reason (and then `out` is as it was)."""
    old = out.with_name(out.name + '.old')
    shutil.rmtree(old, ignore_errors=True)
    if old.exists():
        return f'cannot clear {old}'
    had = out.exists()
    try:
        if had:
            os.rename(out, old)
    except OSError as e:
        return f'cannot move {out} aside ({e})'
    try:
        os.rename(new, out)
    except OSError as e:
        if had:
            try:
                os.rename(old, out)
            except OSError as e2:
                return f'cannot move the new export into {out} ({e}) and cannot restore the old one from {old} ({e2})'
        return f'cannot move the new export into {out} ({e})'
    shutil.rmtree(old, ignore_errors=True)
    return None


def main():
    if len(sys.argv) > 2 and sys.argv[1] == 'make-bundles':   # `python d1paths.py make-bundles <dump>/packages`
        return make_bundles(sys.argv[2])
    if len(sys.argv) > 1 and sys.argv[1] == 'bundles-ready':  # exit 0 when the export is ready, else 1 and why
        ok, why = bundles_status(technical=True)
        print('ready' if ok else f'not ready: {why}')
        return 0 if ok else 1
    if len(sys.argv) > 1:   # `python d1paths.py staging [child]`: print one location (for shell scripts)
        print(get(sys.argv[1]).joinpath(*sys.argv[2:]).as_posix())
        return 0
    print(f'config file: {config_file()}' + ('' if config_file().is_file() else ' (absent)'))
    failed = False
    for name in LOCATIONS:
        try:
            path, source = resolve(name)
        except D1PathError as e:
            print(f'{name:12} {env_name(name):15} unresolved')
            if LOCATIONS[name][0] != 'none':
                failed = e
            continue
        print(f'{name:12} {env_name(name):15} {source:8} {path}')
    if failed:
        print(failed.code, file=sys.stderr)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
