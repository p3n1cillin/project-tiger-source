// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
//
// named_members.mjs on synthetic content (made-up names and indices, no game data).

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NamedMembers } from "../src/named_members.mjs";

const types = { Actor: 2, Squad: 1 };
const B = 0x1234;
const content = [{
  bundle: B,
  rows: [
    { name: "sq_walker", typeId: 1, typeIndex: 1, cells: [1] },
    { name: "sq_walker__walker", typeId: 2, typeIndex: 2 },
    { name: "sq_drones", typeId: 1, typeIndex: 3, cells: [1, 1] },
    { name: "sq_drones__drone01", typeId: 2, typeIndex: 4 },
    { name: "sq_drones__drone02", typeId: 2, typeIndex: 5 },
    { name: "sq_boss", typeId: 1, typeIndex: 6, cells: [1] },
    { name: "sq_boss__boss", typeId: 2, typeIndex: 7 },
    { name: "sq_mixed", typeId: 1, typeIndex: 8, cells: [1, 1, 1] },
    { name: "sq_mixed__captain", typeId: 2, typeIndex: 9 },
    { name: "sq_plain", typeId: 1, typeIndex: 10, cells: [3] },
  ],
}];
const squad = (typeIndex, state) => ({ item: { bundle: B, typeId: 1, typeIndex }, kind: "squad", state });
const actor = (typeIndex, state) => ({ item: { bundle: B, typeId: 2, typeIndex }, kind: "actor", state });
const objective = { bundle: B, typeId: 3, typeIndex: 0 };

describe("named members", () => {
  it("indexes members by their squad's name", () => {
    assert.equal(new NamedMembers(content, types).size, 5);
  });

  it("places a squad of named members as its members, not as unnamed bodies", () => {
    const n = new NamedMembers(content, types);
    const changes = [squad(1, { bodies: 1, objective, task: 0, taskInfluencer: 1, wave: 0 })];
    n.apply(changes);
    assert.equal(changes[0].state.bodies, 0);
    assert.notEqual(changes[0].state.placedAt ?? null, null);
    assert.equal(changes[0].state.task, 0);
    assert.deepEqual(changes.filter((c) => c.kind === "actor").map((c) => [c.item.typeIndex, c.state.placed]), [[2, true]]);
    const again = [squad(1, { bodies: 1, objective, task: 0, taskInfluencer: 1, wave: 0 })];
    n.apply(again);
    assert.equal(again.filter((c) => c.kind === "actor").length, 0, "a member is placed once");
  });

  it("leaves a member the script holds back for its own place()", () => {
    const n = new NamedMembers(content, types);
    const changes = [actor(7, { placed: false }), squad(6, { bodies: 1, objective, wave: 0 })];
    n.apply(changes);
    assert.equal(changes.find((c) => c.kind === "squad").state.bodies, 0);
    assert.equal(changes.filter((c) => c.kind === "actor").length, 1, "only the script's own placed: false");
  });

  it("sends a squad placed once its script places one of its members", () => {
    const n = new NamedMembers(content, types);
    n.apply([squad(3, { objective, task: 2, taskInfluencer: 3, wave: 0 })]);
    const changes = [actor(4, { placed: true })];
    n.apply(changes);
    const sq = changes.find((c) => c.kind === "squad");
    assert.ok(sq, "the squad goes out again");
    assert.notEqual(sq.state.placedAt ?? null, null);
    assert.deepEqual([sq.state.task, sq.state.taskInfluencer], [2, 3]);
    const later = [squad(3, { objective, task: 2, taskInfluencer: 3, wave: 0 })];
    n.apply(later);
    assert.notEqual(later[0].state.placedAt ?? null, null, "and stays placed in later changes");
  });

  it("leaves squads with unnamed cells, and squads without members, as the script placed them", () => {
    const n = new NamedMembers(content, types);
    const changes = [squad(8, { bodies: 3, wave: 0 }), squad(10, { bodies: 3, wave: 0 })];
    n.apply(changes);
    assert.deepEqual(changes.map((c) => c.state.bodies), [3, 3]);
    assert.equal(changes.length, 2);
  });

  it("keeps a squad counted while its named member reports alive", () => {
    const n = new NamedMembers(content, types);
    const sq = { bundle: B, typeIndex: 6 };
    assert.equal(n.squadCount(sq, 0), 0, "no member report: 0 holds");
    n.reportMember({ bundle: B, typeIndex: 7 }, true);
    assert.equal(n.squadCount(sq, 0), 1, "the boss reports alive: the squad is not empty");
    assert.equal(n.squadCount(sq, 2), 2, "a count above 0 is the client's");
    n.reportMember({ bundle: B, typeIndex: 7 }, false);
    assert.equal(n.squadCount(sq, 0), 0, "the boss is down: 0 holds");
    assert.equal(n.squadCount({ bundle: B, typeIndex: 10 }, 0), 0, "a squad without members is as reported");
  });

  it("names the squad whose 0 came before its member's own death report", () => {
    const n = new NamedMembers(content, types);
    const sq = { bundle: B, typeIndex: 6 };
    const boss = { bundle: B, typeIndex: 7 };
    n.reportMember(boss, true);
    assert.equal(n.squadCount(sq, 0), 1, "the client's 0 while the boss stands is held");
    assert.deepEqual(n.reportMember(boss, false), { bundle: B, typeIndex: 6 }, "the boss goes down after it: counted again");
    assert.equal(n.squadCount(sq, 0), 0, "and now 0 holds");
    assert.equal(n.reportMember(boss, false), undefined, "a second down report changes nothing");
    n.reportMember(boss, true);
    n.squadCount(sq, 1);
    assert.equal(n.reportMember(boss, false), undefined, "the client's last count was 1: its own 0 will follow");
    n.reportMember(boss, true);
    n.squadCount(sq, 0);
    n.placed(sq);
    assert.equal(n.reportMember(boss, false), undefined, "a new placement forgets the wave before's 0");
  });

  it("a new placement drops the wave before's alive reports", () => {
    const n = new NamedMembers(content, types);
    const sq = { bundle: B, typeIndex: 6 };
    n.reportMember({ bundle: B, typeIndex: 7 }, true);
    n.placed(sq);
    assert.equal(n.squadCount(sq, 0), 0, "a stale alive report does not hold the 0");
  });

  it("does nothing without row names", () => {
    const n = new NamedMembers([{ bundle: B, rows: [{ typeId: 1, typeIndex: 1 }] }], types);
    const changes = [squad(1, { bodies: 1, wave: 0 })];
    n.apply(changes);
    assert.equal(changes[0].state.bodies, 1);
  });
});
