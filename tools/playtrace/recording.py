# SPDX-License-Identifier: GPL-2.0-or-later
"""A recording: one tester's mission run as player data (playtrace.txt) plus game data (the phase
timeline from the VPS activity-host log), built from a tester report. Standard library only.

A recording is a folder:
  playtrace.txt   the client's d1-playtrace v1 file, byte for byte
  phases.tsv      utc <TAB> phase <TAB> name <TAB> region      (from "script bridge: ... phase N" lines)
  meta.json       activity, activity_id, world, build, set_id, trace_start_utc, trace_id, duration_s,
                  phases_reached   (no tester key, install id, contact or hardware)

Reports are untrusted: archive members are only read into memory, never extracted by name, with a size
cap; `..`, absolute names, links and anything but the two log files / playtrace.txt are ignored.
"""
import datetime
import hashlib
import json
import os
import re
import tarfile
import zipfile
from typing import Dict, List, Optional

from . import routes

TRACE_CAP = routes.MEMBER_CAP
LOG_CAP = 256 * 1024 * 1024
LOG_NAMES = ('activity-host.log', 'set.log')
ANSI = re.compile(r'\x1b\[[0-9;]*m')
PHASE = re.compile(r'^(\d{4}-\d\d-\d\dT[\d:.]+Z)\s.*script bridge: (\S+) mission phase (\d+) "([^"]*)" '
                   r'\(region (?:None|Some\((\d+)\))\)')
WORLD = re.compile(r'world "([^"]+)" is a ')
ACTIVITY_ID = re.compile(r'\bactivity (\d+): (\S+)')
UTC = re.compile(r'^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.(\d+))?Z$')


class RecordingError(Exception):
    pass


def parse_utc(text: str) -> float:
    """Seconds since the epoch for 2026-12-12T15:15:47.719Z."""
    m = UTC.match(text.strip())
    if not m:
        raise ValueError('bad UTC time %r' % text)
    y, mo, d, h, mi, s = (int(m.group(i)) for i in range(1, 7))
    frac = float('0.' + m.group(7)) if m.group(7) else 0.0
    return datetime.datetime(y, mo, d, h, mi, s, tzinfo=datetime.timezone.utc).timestamp() + frac


def _read_capped(f, cap: int) -> bytes:
    data = f.read(cap + 1)
    if len(data) > cap:
        raise RecordingError('archive member over the size cap')
    return data


def _clean_name(name: str) -> bool:
    n = name.replace('\\', '/')
    return not (n.startswith('/') or re.match(r'^[A-Za-z]:', n) or '..' in n.split('/'))


def parse_phases(log_text: str) -> List[dict]:
    out = []
    for raw in log_text.splitlines():
        m = PHASE.match(ANSI.sub('', raw))
        if m:
            out.append({'utc': m.group(1), 'activity': m.group(2), 'phase': int(m.group(3)),
                        'name': m.group(4), 'region': m.group(5) or ''})
    return out


def trace_window(data: bytes):
    """(start_utc text, duration_s, build) from a trace's header and last readable t, else None."""
    head = data[:4096].decode('utf-8-sig', 'replace').splitlines()
    if not head or head[0].split()[:2] != ['#', 'd1-playtrace']:
        return None
    hdr = {}
    for ln in head:
        if ln.startswith('# '):
            k, _, v = ln[2:].partition(' ')
            hdr[k] = v.strip()
    if 'start_utc' not in hdr:
        return None
    last = 0
    for ln in reversed(data[-8192:].decode('utf-8', 'replace').splitlines()[1:]):
        p = ln.split()
        if len(p) > 2 and p[0] in ('S', 'E') and p[1].isdigit():
            last = int(p[1])
            break
    return hdr['start_utc'], last / 1000.0, hdr.get('build', '')


def _client_traces(zip_paths: List[str]) -> List[bytes]:
    out = []
    for zp in zip_paths:
        try:
            with zipfile.ZipFile(zp) as zf:
                for info in zf.infolist():
                    if not routes._safe_member(info) or info.file_size > TRACE_CAP:
                        continue
                    with zf.open(info) as f:
                        out.append(_read_capped(f, TRACE_CAP))
        except (zipfile.BadZipFile, OSError, RuntimeError, RecordingError):
            continue
    return out


def _server_logs(tar_path: str, set_id: Optional[str]) -> Dict[str, Dict[str, str]]:
    """{set dir: {log name: text}} for the activity-host.log and set.log files in the tar."""
    found: Dict[str, Dict[str, str]] = {}
    try:
        with tarfile.open(tar_path, 'r:*') as tf:
            for m in tf:
                if not m.isreg() or not _clean_name(m.name) or m.size > LOG_CAP:
                    continue
                parts = m.name.replace('\\', '/').strip('/').split('/')
                if parts[-1] not in LOG_NAMES or len(parts) < 2:
                    continue
                if set_id and parts[-2] != set_id:
                    continue
                f = tf.extractfile(m)
                if f is not None:
                    found.setdefault(parts[-2], {})[parts[-1]] = _read_capped(f, LOG_CAP).decode('utf-8', 'replace')
    except (tarfile.TarError, OSError, EOFError, RecordingError) as e:
        raise RecordingError('server logs unreadable: %s' % e)
    return found


def _find_inputs(src: str):
    """(client zips, server tar or None, meta dict) for a report dir or a client zip."""
    meta: dict = {}
    if os.path.isdir(src):
        mp = os.path.join(src, 'meta.json')
        fdir = os.path.join(src, 'files') if os.path.isdir(os.path.join(src, 'files')) else src
        if os.path.isfile(mp):
            try:
                with open(mp, encoding='utf-8') as f:
                    meta = json.load(f).get('meta') or {}
            except (OSError, ValueError, AttributeError):
                meta = {}
    elif os.path.isfile(src):
        fdir = os.path.dirname(os.path.abspath(src))
    else:
        raise RecordingError('no such report: %s' % src)
    names = sorted(os.listdir(fdir))
    zips = [os.path.join(fdir, n) for n in names if n.lower().endswith('.zip')]
    if os.path.isfile(src):
        zips = [src]
    tars = [os.path.join(fdir, n) for n in names if n.lower().endswith(('.tar.gz', '.tgz', '.tar'))]
    return zips, (tars[0] if tars else None), meta


def build_recording(src: str, out: str) -> dict:
    """Build the recording folder `out` from a report dir or client zip. Returns its meta dict.
    Raises RecordingError when there is no playtrace or no phase timeline in the trace's time."""
    zips, tar, rmeta = _find_inputs(src)
    if not zips:
        raise RecordingError('no client zip')
    if not tar:
        raise RecordingError('no server logs')
    set_id = rmeta.get('relay_session') if isinstance(rmeta.get('relay_session'), str) else None
    logs = _server_logs(tar, set_id)
    if not logs:
        raise RecordingError('no activity-host.log for set %s' % (set_id or '(any)'))
    traces = _client_traces(zips)
    if not traces:
        raise RecordingError('no playtrace')
    best = None     # (phases in window, trace bytes, window, set dir, phases, logs)
    for data in traces:
        win = trace_window(data)
        if not win:
            continue
        t0 = parse_utc(win[0])
        for sid, files in logs.items():
            ph = parse_phases(files.get('activity-host.log', ''))
            inside = [p for p in ph if t0 <= parse_utc(p['utc']) <= t0 + win[1]]
            if inside and (best is None or len(inside) > best[0]):
                best = (len(inside), data, win, sid, ph, files)
    if best is None:
        raise RecordingError('no phase timeline inside a trace window')
    _n, data, win, sid, ph, files = best
    t0 = parse_utc(win[0])
    reached = len({p['phase'] for p in ph if t0 <= parse_utc(p['utc']) <= t0 + win[1]})
    ah = ANSI.sub('', files.get('activity-host.log', ''))
    wm = WORLD.search(ah)
    am = ACTIVITY_ID.search(files.get('set.log', ''))
    meta = {'activity': ph[0]['activity'], 'activity_id': int(am.group(1)) if am else None,
            'world': wm.group(1) if wm else None, 'build': win[2], 'set_id': sid,
            'trace_start_utc': win[0], 'trace_id': hashlib.sha256(data).hexdigest()[:routes.HASH_LEN],
            'duration_s': round(win[1], 1), 'phases_reached': reached}
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'playtrace.txt'), 'wb') as f:
        f.write(data)
    with open(os.path.join(out, 'phases.tsv'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('utc\tphase\tname\tregion\n')
        for p in ph:
            f.write('%s\t%d\t%s\t%s\n' % (p['utc'], p['phase'], p['name'], p['region']))
    with open(os.path.join(out, 'meta.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(meta, f, indent=2)
        f.write('\n')
    return meta


def load_recording(folder: str):
    """(trace path, phases [{t_ms, phase, name, region}], meta) from a recording folder. Phase times
    are mapped onto the trace clock with the trace header's start_utc."""
    meta_p, ph_p, tr_p = (os.path.join(folder, n) for n in ('meta.json', 'phases.tsv', 'playtrace.txt'))
    for p in (meta_p, ph_p, tr_p):
        if not os.path.isfile(p):
            raise RecordingError('not a recording (missing %s)' % os.path.basename(p))
    with open(meta_p, encoding='utf-8') as f:
        meta = json.load(f)
    t0 = parse_utc(meta['trace_start_utc'])
    phases = []
    with open(ph_p, encoding='utf-8') as f:
        next(f, None)
        for ln in f:
            c = ln.rstrip('\n').split('\t')
            if len(c) < 4:
                continue
            phases.append({'t_ms': int(round((parse_utc(c[0]) - t0) * 1000)), 'phase': int(c[1]),
                           'name': c[2], 'region': int(c[3]) if c[3] else None})
    phases.sort(key=lambda p: p['t_ms'])
    return tr_p, phases, meta


def build_all(auto_dir: str, out: str, activity: Optional[str] = None, limit: Optional[int] = None) -> dict:
    """A recording per report in auto_dir (R-*/ with meta.json + files/) that has a playtrace and a
    phase timeline, at out/<report id>/, and out/index.json. Existing recordings are rebuilt."""
    index, skipped = [], []
    for rid in sorted(os.listdir(auto_dir)):
        d = os.path.join(auto_dir, rid)
        if not routes.REPORT_ID.match(rid) or not os.path.isdir(d):
            continue
        if limit is not None and len(index) >= limit:
            break
        dest = os.path.join(out, rid)
        try:
            meta = build_recording(d, dest)
        except (RecordingError, OSError, ValueError, KeyError) as e:
            skipped.append({'report': rid, 'why': str(e)})
            continue
        if activity is not None and activity not in (str(meta['activity_id']), meta['activity']):
            _rm_tree(dest)
            continue
        index.append(dict(meta, report=rid))
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'index.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'recordings': index, 'skipped': len(skipped)}, f, indent=2)
        f.write('\n')
    return {'recordings': index, 'skipped': skipped}


def _rm_tree(d: str):
    for n in ('playtrace.txt', 'phases.tsv', 'meta.json'):
        p = os.path.join(d, n)
        if os.path.isfile(p):
            os.unlink(p)
    try:
        os.rmdir(d)
    except OSError:
        pass
