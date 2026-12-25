// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// A named member as a raid's boss needs it: the channels, flags and events of its unit, the second health of it, and its end
// (src/row_reports.mjs); who may be named to it, a filter that holds only within a volume and a zone's count; a squad that
// puts down one body of another; and a verb whose path has the hash of a row's name (src/verb_names.mjs). A made-up mission,
// offline: no emulator, no client. The names are the test's own, but for the two whose hashes are the same.

import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { findBullshcript, loadBullshcript } from "../src/bullshcript.mjs";
import { IncidentTable } from "../src/incidents.mjs";
import { ScriptSet } from "../src/scripts.mjs";
import { ActivitySession } from "../src/session.mjs";

const skip = findBullshcript() ? false : "no built BullShcript checkout (set D1_BULLSHCRIPT_DIR)";
const KNOBS = ["SQUAD_GENERATION", "HOP_ONS", "OBJECT_STATES", "CARRIERS", "INTERACTABLE", "NAMED_SQUADS", "MEMBER_STATES"].map((k) => `D1_AH_SCRIPTS_${k}`);

const FILES = [
  {
    path: "bs/activities/common/story_common.bs",
    text: `@activity_bundle("story_common")
class c_encounter__story_common : c_encounter:
    lifetime lifetime
    timer lifetime_timer
`,
  },
  {
    path: "es/testland/test_king/test_king.es",
    text: `@activity_bundle("test_king")
@activity("test_king")
@start_slice("test_hall", "test_phase")
@phase("test_phase", "test_hall")
test_king_mission1 test_phase

@startup()
script ss_test_king():
    c_lifetime_script_utilities.get_lifetime_sensor().set_state(e_activity_lifetime_state.pregame)
`,
  },
  {
    path: "es/testland/test_king/test_king_mission1.esp",
    text: `squad sq_king
squad_member sq_king__king
@member_counts({0x00000001: 2})
squad sq_acolytes
@member_counts({0x00000002: 4})
squad sq_eyes
@member_counts([{0x00000003: 1}, {0x00000003: 1}, {0x00000003: 1}, {0x00000003: 1}])
static_array<squad, 4> sq_lurk
object_filter of_inside
trigger_volume tv_room
trigger_volume tv_hall
safe_zone om_hall
object o_told
object o_fights
object o_hurt
object o_all_in

script init():
    pass

script complete():
    pass

script main():
    of_inside.add_all_players()
    of_inside.keep_in(tv_room)
    sq_king__king.set_control_flag(16, true)
    sq_king__king.set_channel_scalar("0x8F5DEA89", 2)
    sq_king__king.listen_for_event("attack_complete")
    sq_king.place()
    sq_king__king.place()
    for i in range(0, 4):
        sq_lurk[i].activate_temperament("0x1EB290E3")
    sq_lurk[2].respawn()
    sq_acolytes.respawn()
    sleep_until(sq_king__king.event_has_come("attack_complete"), 0.1)
    o_told.create()
    sq_king__king.listen_for_event("attack_complete")
    sq_king__king.set_channel_scalar("0x8F5DEA89", 0)
    sleep_until(sq_king__king.get_shield_fraction() < 0.85, 0.1)
    o_hurt.create()
    sleep_until(sq_acolytes.is_fighting(), 0.1)
    o_fights.create()
    sq_acolytes.drop_squad(sq_eyes, 1)
    sleep_until(om_hall.count_inside() >= 2, 0.1)
    o_all_in.create()
    sq_king.kill()
`,
  },
];

describe("a named member, and what a raid's boss asks of it", { skip }, () => {
  const was = KNOBS.map((k) => process.env[k]);
  for (const k of KNOBS) process.env[k] = "1";
  after(() => KNOBS.forEach((k, i) => (was[i] === undefined ? delete process.env[k] : (process.env[k] = was[i]))));

  it("its channels, flags and events, its second health, and who stands where", async () => {
    const bs = await loadBullshcript();
    const scripts = new ScriptSet(bs.api, FILES);
    const make = (bundles) => ActivitySession.create({ activity: "test_king", bs, bundles, emit: () => undefined, incidents: IncidentTable.load(), scripts });
    const session = await make((await make()).bundles); // (the stand-in bundles, taken for the content's: a named member is only looked for there)
    assert.deepEqual([...scripts.errorsByPath], []);
    const rows = Object.fromEntries(session.bundles.flatMap((b) => b.rows.map((r) => [r.name.replace(/^test_phase\./, ""), { bundle: b.bundle, type_index: r.typeIndex }])));
    const said = [];
    const send = (m) => said.push(...session.handle(m));
    let now = 0;
    const run = (seconds) => { for (let i = 0; i < seconds * session.tickHz; i++) send({ now: (now += 1), type: "tick" }); };
    const changes = (name, kind) => said.flatMap((m) => (m.type === "rows" ? m.changes : [])).filter((c) => c.kind === kind && c.item.typeIndex === rows[name].type_index && c.item.bundle === rows[name].bundle).map((c) => JSON.parse(JSON.stringify(c.state)));
    const last = (name, kind) => changes(name, kind).at(-1);
    const there = (name) => !!last(name, "object")?.present;
    send({ type: "start" });
    send({ players: [{ key: "aaaa", ready: true, slot: 0 }, { key: "bbbb", ready: true, slot: 1 }], type: "players" });
    send({ key: "aaaa", type: "player_spawned" });
    run(3);

    // What the unit is told: a channel known by its number only, the flag that is its own, and the event it is asked for.
    const king = last("sq_king__king", "actor"), fnv = (s) => bs.api.fnv1(s) >>> 0;
    assert.equal(king.placed, true);
    assert.deepEqual(king.behaviour.channels, [{ id: 0x8f5dea89, values: [2] }]);
    assert.deepEqual(king.events.map((e) => (e ? [e.name >>> 0, e.count] : e)).filter(Boolean), [[fnv("attack_complete"), 1]]);
    assert.deepEqual([king.behaviour.awarenessFlags & 16, king.behaviour.awarenessMask & 16], [16, 16]);

    // The filter's second predicate: only who stands in the volume, so whoever does not is taken out.
    const [all, room] = last("of_inside", "objectFilter").predicates;
    assert.deepEqual([all.kind, room.kind, room.remove, room.inside, room.item.typeIndex], ["allPlayers", "volume", true, false, rows.tv_room.type_index]);

    // "sq_lurk[2].activate_temperament" is a verb, although the hash of it is that of the row "lifetime": the thread went on.
    assert.equal(fnv("sq_lurk[2].activate_temperament"), fnv("lifetime"));
    assert.equal(last("sq_lurk[2]", "squad").bodies, 1);

    // The event as the client reports it: how often it has heard each of them, and which has come since it was asked for.
    assert.equal(there("o_told"), false);
    send({ ...rows.sq_king__king, counts: [1, 0, 0, 0], fired: 1, type: "actor_events" });
    run(0.5);
    assert.equal(there("o_told"), true);
    assert.deepEqual(last("sq_king__king", "actor").behaviour.channels, [{ id: 0x8f5dea89, values: [0] }]);
    assert.deepEqual(last("sq_king__king", "actor").events.map((e) => e?.count).filter(Boolean), [2]);

    // Its second health is whole until something else is reported.
    send({ ...rows.sq_king__king, fraction: 0.93, type: "actor_shield" });
    run(0.5);
    assert.equal(there("o_hurt"), false);
    send({ ...rows.sq_king__king, fraction: 0.8, type: "actor_shield" });
    run(0.5);
    assert.equal(there("o_hurt"), true);

    // A squad fights once its own state says so; then its members put down one of the four Eyes.
    send({ ...rows.sq_acolytes, state: 2, type: "squad_state" });
    run(0.5);
    assert.equal(there("o_fights"), false);
    send({ ...rows.sq_acolytes, state: 3, type: "squad_state" });
    run(0.5);
    assert.equal(there("o_fights"), true);
    assert.deepEqual([last("sq_eyes", "squad").bodies, last("sq_eyes", "squad").spawnMode], [1, 3]);

    // Two of them are in the hall, and he is told to die.
    send({ ...rows.om_hall, inside: 1, type: "safe_zone" });
    run(0.5);
    assert.equal(there("o_all_in"), false);
    send({ ...rows.om_hall, inside: 2, type: "safe_zone" });
    run(0.5);
    assert.equal(there("o_all_in"), true);
    assert.deepEqual([last("sq_king", "squad").killed, last("sq_king", "squad").bodies], [1, 0]);
  });
});
