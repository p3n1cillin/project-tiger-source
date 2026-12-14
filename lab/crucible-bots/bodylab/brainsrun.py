# SPDX-License-Identifier: GPL-2.0-or-later
# ADDRESS PROVENANCE: every eboot address, offset and code site in this file is for build 56578 (the 01.33 eboot).
# Source: unverified. Read from the client's code in live lab sessions (emulator a5784ec); no Ghidra export or
# capture backs them yet. Re-derive before trusting them (see README.md).
"""py job: on the open game: localize bots 1-5 and run the brains for N s (default 300). Log -> auto-run.txt style lines."""
import os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); MOD = os.path.dirname(HERE)
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(MOD, 'lab')); sys.path.insert(0, os.path.join(MOD, 'director'))
import lab, brain, firetest, phantom
if 'pve' in sys.argv[2:] or 'pveonly' in sys.argv[2:]:
    brain.PVE = True
if 'pveonly' in sys.argv[2:]:
    brain.PVE_ONLY = True
for a_ in sys.argv[2:]:
    if a_.startswith('map='):
        brain.MAP_KEY = a_[4:]
if 'mixed' in sys.argv[2:]:       # 01:15 team A pro, team B normal
    brain.MIXED_SKILL = True
if 'mixedb' in sys.argv[2:]:      # 02:00 team B pro (the idle player 0 is on team A and feeds team B kills)
    brain.MIXED_SKILL = 'b'
if 'normal' in sys.argv[2:]:      # 01:00 A/B against the pro preset (brain.PRO, CB_SKILL)
    brain.PRO = False
if 'follow' in sys.argv[2:]:
    brain.FOLLOW = True
if 'los' in sys.argv[2:]:
    brain.USE_LOS = True
if 'focus0' in sys.argv[2:]:      # 13 Dec: every bot against you hunts YOU first (the 'can I get a kill' test)
    brain.FOCUS = 0
if 'nogod' in sys.argv[2:]:
    brain.GOD_ON = False
if 'nolos' in sys.argv[2:]:
    brain.USE_LOS = False
if 'norespawn' in sys.argv[2:]:
    brain.MAX_RESPAWNS = 0
if 'nospread' in sys.argv[2:]:
    brain.SPREAD_AT_START = False
g = lab.Game()
log = open(os.path.join(HERE, 'brainsrun.txt'), 'a')
def say(m):
    line = time.strftime('%H:%M:%S ') + m
    print(line); log.write(line + '\n'); log.flush()
r0 = phantom.player0(g); me = g.p.read(r0 + 0x620, 8)
BOTS = [i for i in range(1, 12) if g.p.u(r0 + i * phantom.STRIDE + 0x1660, 'I') != 0xFFFFFFFF]   # every added bot | 56578, unverified
# 01:35: only players the game really added: the salt (u16 at the record's +0, the handle's high half, as
# phantom.build_body forms it) is set. Stale records of slots 6-11 passed the definition test and got bodies
# rebuilt every 10 s ('handle 0x6', biped FAILED) until the game crashed (00:49:30, 01:00:17)
def _live(i):
    try:
        salt = g.p.u(r0 + i * phantom.STRIDE, 'H')
    except OSError:
        return False
    return salt not in (0, 0xFFFF)
BOTS = [i for i in BOTS if _live(i)]
# 04:45: stale records 6-11 can carry a salt too (run 04:31: bots [1..11] again): keep only the game's active players
try:
    _bits = int(phantom.players(g)['bits'], 16)
    BOTS = [i for i in BOTS if _bits >> i & 1]
except Exception as _e:  # noqa: BLE001
    print('active-player bits unreadable:', _e)
if brain.FOLLOW:   # 06:00 strike mode: only the bots that have a body now (old records from other sessions stay out)
    import actions as _ac
    def _has_body(i):
        try:
            return bool(_ac.pose(g, i))
        except OSError:
            return False
    BOTS = [i for i in BOTS if _has_body(i)]
# 13:20 (you stood still and 3 bots missed you for 5 s): a bot with YOUR identity shooting you is the local player
# shooting himself, which the game likely ignores; and your identity is why their medals/supers are yours.
#   nolocal     no bot gets your identity
#   localallies only your teammates do (bot-vs-bot damage was thought to need a local attacker or victim)
LOCAL_MODE = 'none' if 'nolocal' in sys.argv[2:] else 'allies' if 'localallies' in sys.argv[2:] else 'all'
for i in BOTS:
    if LOCAL_MODE == 'none' or (LOCAL_MODE == 'allies' and brain.team_of(i) != brain.team_of(0)):
        continue
    own = bytearray(me); own[6] = i; own[7] = 0x40
    firetest.LOCALIZED[i] = bytes(own)
    firetest.localize(g, i, say)
say(f'bots {BOTS}, your identity given to: {LOCAL_MODE}')
say(f'bots {BOTS}')
brain.run_team(g, BOTS, say, float(sys.argv[1]) if len(sys.argv) > 1 else 300)
