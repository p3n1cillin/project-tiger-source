# SPDX-License-Identifier: GPL-2.0-or-later
"""Decides whether the rolling tester release should be built now, and which version it gets.

Used by .github/workflows/rolling-release.yml. Pure decisions live in functions (tested in
tests/test_rolling_plan.py); main() reads git and prints key=value lines for the workflow:
  build=true|false  reason=<text>  version=<X.Y.Z>  tag=<vX.Y.Z>  range=<old..new>

A build is due when the emulator commit (fork d1) differs from the one the last release's RELEASE.txt
names, or the source changed under CLIENT_PATHS since that release's source commit. The next version is
the highest vX.Y.Z tag with its patch raised by one (the launcher compares major, minor, patch numerically).
Publishing is refused inside MIN_HOURS of the last release.
"""
import argparse
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone

CLIENT_PATHS = ("tools/launcher/", "tools/ps4_setup/", "linux/", "ps4/profiles/", "ps4/scripts/", "tools/release/")
TAG_RE = re.compile(r"^v(\d+)\.(\d+)\.(\d+)$")


def next_version(tags):
    """The next patch after the highest vX.Y.Z tag; non-matching tags are ignored."""
    best = None
    for t in tags:
        m = TAG_RE.match(t.strip())
        if m:
            v = tuple(int(x) for x in m.groups())
            if best is None or v > best:
                best = v
    if best is None:
        raise ValueError("no vX.Y.Z release tag to count from")
    return "%d.%d.%d" % (best[0], best[1], best[2] + 1)


def release_commits(release_txt):
    """(source commit, emulator commit) from a RELEASE.txt; None for a missing line."""
    s = re.search(r"^Source commit \([^)]*\): *([0-9a-f]{7,40})", release_txt, re.M)
    e = re.search(r"^Emulator commit \([^)]*\): *([0-9a-f]{7,40})", release_txt, re.M)
    return (s.group(1) if s else None, e.group(1) if e else None)


def same_commit(a, b):
    a, b = (a or "").lower(), (b or "").lower()
    return bool(a and b and (a.startswith(b) or b.startswith(a)))


def client_files(changed):
    return [p for p in changed if p.startswith(CLIENT_PATHS)]


def too_soon(last_published, now, min_hours):
    return min_hours > 0 and now - last_published < timedelta(hours=min_hours)


def decide(emu_last, emu_head, changed, last_published, now, min_hours):
    """(build, reason). A missing emulator commit in the last release counts as changed."""
    if too_soon(last_published, now, min_hours):
        return False, "the last release is under %g h old" % min_hours
    if not same_commit(emu_last, emu_head):
        return True, "the emulator commit changed"
    hits = client_files(changed)
    if hits:
        return True, "client-side files changed (%d, e.g. %s)" % (len(hits), hits[0])
    return False, "nothing client-side changed"


def _git(repo, *args):
    return subprocess.run(["git", "-C", repo, *args], check=True, capture_output=True, text=True).stdout


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--last-published", required=True, help="ISO time the last release was published")
    ap.add_argument("--last-release-txt", required=True, help="file holding the last release's RELEASE.txt")
    ap.add_argument("--emulator-head", required=True, help="the emulator commit this build would carry")
    ap.add_argument("--min-hours", type=float, default=6)
    a = ap.parse_args(argv)
    tags = _git(a.repo, "tag", "--list", "v*").split()
    version = next_version(tags)
    with open(a.last_release_txt, encoding="utf-8") as f:
        src_last, emu_last = release_commits(f.read())
    changed = []
    rng = ""
    if src_last:
        changed = _git(a.repo, "diff", "--name-only", src_last, "HEAD").split("\n")
        rng = "%s..%s" % (src_last, _git(a.repo, "rev-parse", "HEAD").strip())
    published = datetime.fromisoformat(a.last_published.replace("Z", "+00:00"))
    build, reason = decide(emu_last, a.emulator_head, changed, published, datetime.now(timezone.utc), a.min_hours)
    for k, v in (("build", str(build).lower()), ("reason", reason), ("version", version), ("tag", "v" + version), ("range", rng)):
        print("%s=%s" % (k, v))
    return 0


if __name__ == "__main__":
    sys.exit(main())
