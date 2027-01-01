// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// The steps applied to a played level's folder (levels.mjs `played`; gen.mjs runs them after build.mjs): a boss round's end, the
// three twists and the treasure room's floor door. Each works on the generated text, so the levels keep one builder.
// Order and timing follow the captures' rounds (the README); every other value is ours and says so.
//   - rotation.mjs owns the doors, transfers and dome for level 28.
//   - a boss round ends when its boss falls: its adds are killed then (squad.kill()), 0.8 s before the round goes on.
//   - defend: one mine at a time (a, b, c), each disarmed before the next comes; the objective counts them.
//   - destroy: two passes of three objects, one at a time; each pass counts its own objective.
//   - vip: the twist's objective and its target come after the VIP is placed; the VIP is given the twist's AI
//     objective; the twist ends when the VIP falls.
//   - the treasure room's floor door is made when the room's phase starts and opens 3.6 s later.
// A twist object's end is its is_alive(): the client reports it (object_alive), and the arena assist of the script
// host (D1_AH_SCRIPTS_ARENA_ASSIST) reports a disarm or a destroyed object from the client's incidents. The client
// sends no report for the row, so each twist also has one limit for all of it: with the assist off it still ends.
import fs from "node:fs";
import path from "node:path";

const files = (dir, re) => {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (re.test(e.name)) out.push(p);
    }
  };
  walk(dir);
  return out.sort();
};
const edit = (file, fn) => {
  const before = fs.readFileSync(file, "utf8");
  const after = fn(before);
  if (after !== before) fs.writeFileSync(file, after);
};
// A boss round's adds, killed as the boss falls.
function factionBossKill(src) {
  const adds = [...src.matchAll(/^def (r\d+)_adds\(\):\n    place_group\(\[(.*)\]\)\n/gm)];
  if (adds.length === 0) return src;
  return `${src.trimEnd()}\n${adds
    .map((m) => `\ndef ${m[1]}_adds_kill():\n${m[2].split(",").map((s) => s.trim()).filter(Boolean).map((s) => `    ${s}.kill()\n`).join("")}`)
    .join("")}`;
}

// A squad the script arms joins its objective (the objective's slot goes active).
function factionArm(src) {
  return src.replace(/^def arm_squad\(sq\):\n(?: {4}.*\n)*? {4}sq\.set_objective\(main_objective\)\n/m, "$&    main_objective.add_squad(sq)\n");
}

// The vip twist's thread: the VIP placed with the twist, then sent on by the twist itself.
function factionVip(src) {
  return src.replace(
    /^(\s+)(twist_vip_\w+)\.begin\(\)\n\1sleep\([\d.]+\)[^\n]*\n\1place_group\(\[(\w+)([^\]]*)\]\)\n/gm,
    (_, ind, twist, vip, rest) => `${ind}${twist}.begin()\n${ind}place_group([${vip}${rest}])\n${ind}${twist}.run(${vip})\n`,
  );
}

// Allow a full 30 seconds per object plus announcements, gaps, cleanup and polling.
export const DEFEND = `
bool run_done = false

def _disarm(mine, radius):
    mine.create()
    radius.create()
    sleep_until_timeout(mine.is_alive(), 15)  # ours: a mine made again keeps its last "fallen" report until the client reports it
    sleep_until(not mine.is_alive())
    sleep(2.5)
    radius.delete_object()
    mine.delete_object()

# one limit for the whole twist: without the arena assist no report of a disarm comes
def begin():
    run_done = false
    sc_run.restart()
    sleep_until_timeout(run_done, 135)  # open value: ours
    sc_run.kill()
    if not run_done:
        o_capture_radius_a.delete_object()
        o_twist_disarm_a.delete_object()
        o_capture_radius_b.delete_object()
        o_twist_disarm_b.delete_object()
        o_capture_radius_c.delete_object()
        o_twist_disarm_c.delete_object()

script sc_run():
    _player_objective.set_incoming()
    sleep(3.8)
    _player_objective.set_active()
    _player_objective.progress_activate(0, 3)
    sleep(5)
    _disarm(o_twist_disarm_a, o_capture_radius_a)
    _player_objective.progress_update(1)
    sleep(7)  # ours
    _disarm(o_twist_disarm_b, o_capture_radius_b)
    _player_objective.progress_update(2)
    sleep(7)  # ours
    _disarm(o_twist_disarm_c, o_capture_radius_c)
    _player_objective.progress_update(3)
    run_done = true

def finish():
    _player_objective.set_complete()
    _player_objective.clear()
`;
export const DESTROY = `
player_objective _player_objective
sequence _incoming_sequence
sequence _completion_sequence
static_array<object, 6> _objects
bool run_done = false

def _one(o):
    o.create()
    sleep_until_timeout(o.is_alive(), 15)  # ours: an object made again keeps its last "fallen" report until the client reports it
    sleep_until(not o.is_alive())
    sleep(2.9)
    o.delete_object()

def _pass(i0, i1, i2):
    _incoming_sequence.start()
    _player_objective.set_incoming()
    sleep(3.8)
    _player_objective.set_active()
    _player_objective.progress_activate(0, 3)
    _one(_objects[i0])
    _player_objective.progress_update(1)
    sleep(7.6)  # ours
    _one(_objects[i1])
    _player_objective.progress_update(2)
    sleep(7.6)  # ours
    _one(_objects[i2])
    _player_objective.progress_update(3)
    _player_objective.set_complete()
    _completion_sequence.start()
    sleep_until_timeout(_completion_sequence.is_done(), 15)  # ours
    _player_objective.clear()

# one limit for the whole twist: without the arena assist no report of a destroyed object comes
def begin():
    run_done = false
    sc_run.restart()
    sleep_until_timeout(run_done, 285)  # open value: ours
    sc_run.kill()
    if not run_done:
        for o in _objects:
            o.delete_object()
        _player_objective.set_complete()
        _player_objective.clear()

script sc_run():
    _pass(2, 0, 4)  # ours: which objects, in this order
    sleep(8.2)
    _pass(0, 3, 1)  # ours, as above
    run_done = true

def gone():
    for o in _objects:
        if o.is_alive():
            return false
    return true

def finish():
    pass  # each pass completes its own objective
`;
export const VIP = `
player_objective _player_objective_vip
object o_vip_target_c
object o_capture_radius_c
objective _ai_objective_c

def begin():
    pass  # the twist runs from run(), once the faction script has placed the VIP

def run(vip):
    sleep(6.8)
    _player_objective_vip.set_incoming()
    sleep(3.9)
    _player_objective_vip.set_active()
    sleep(1.0)
    o_vip_target_c.create()
    o_capture_radius_c.create()
    sleep(1.0)
    vip.set_objective(_ai_objective_c)
    vip.set_task("0x66853275")  # ours: the one of its four tasks the reference notes show (the name behind the hash is not known)

def finish():
    _player_objective_vip.set_complete()
    _player_objective_vip.clear()
    o_capture_radius_c.delete_object()
    o_vip_target_c.delete_object()
`;
// A twist class keeps its generated head (the licence and the file's comment) and takes the body above.
const twistBody = (src, body, what, at) => `${src.slice(0, src.indexOf(at)).replace(/^# The \w+ twist.*\n(?:#.*\n)*/m, `# ${what} Our name for the class.\n`).trimEnd()}\n${body}`;

export function applySteps(root) {
  for (const f of files(root, /_defend\.esu$/)) {
    edit(f, (s) => twistBody(s, DEFEND, "The defend twist (rows twist_disarm_<faction>._player_objective, .o_twist_disarm_a..c, .o_capture_radius_a..c): one mine at a time, each disarmed before the next comes; the objective counts them.", "\ndef begin():"));
  }
  for (const f of files(root, /_destroy\.esu$/)) {
    edit(f, (s) => twistBody(s, DESTROY, "The destroy twist (rows <instance>._player_objective, ._incoming_sequence, ._completion_sequence, ._objects[0..5]): two passes of three objects, one at a time; each pass counts its own objective.", "\nplayer_objective"));
  }
  for (const f of files(root, /_vip\.esu$/)) {
    edit(f, (s) => twistBody(s, VIP, "The vip twist (rows twist_vip_<faction>._player_objective_vip, .o_vip_target_c, .o_capture_radius_c, ._ai_objective_c): after the VIP is placed, the objective and the target come and the VIP is given the twist's AI objective; it ends when the VIP falls.", "\nplayer_objective"));
  }
  for (const dir of [...new Set(files(root, /_mission2\.esp$/).map((f) => path.dirname(f)))]) {
    for (const f of files(dir, /\.es$/)) {
      edit(f, s => factionArm(factionVip(factionBossKill(s))));
    }
    for (const f of files(dir, /_mission3\.esp$/)) {
      edit(f, (s) =>
        s
          .replace("object o_chest\n", "object o_chest\nobject floor_door_object\n")
          .replace(/(script main\(\):\n)/, "$1    floor_door_object.create()\n")
          .replace(/(\n    treasure_room\.announce\(\)\n)/, "$1    sleep(3.6)\n    floor_door_object.set_device_position(1)\n"),
      );
    }
  }
}
