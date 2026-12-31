// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
import { test } from "node:test";
import assert from "node:assert/strict";
import { ServerFarm } from "../src/server_farm.mjs";

const panel = [1,1,5];
const layout = {
  build:"56578", world:"raid_promise", monitors:{left:panel,right:[30,40,1]},
  cells:[24,19,19,24].flatMap((size,section) => Array.from({length:size}, (_,i) => ({
    section,column:Math.floor(i/6),row:i%6,at:[i*6,section*30,9],
    name:"guard_caves_phase.o_cylinder["+([0,24,43,62][section]+i)+"]",
  }))),
};

function start() {
  const room = new ServerFarm(layout, () => 0);
  assert.equal(room.activate("",panel,"op",0),false);
  room.armed = true;
  assert.equal(room.activate("",panel,"?",0),false);
  assert.equal(room.activate("",panel,"op",0),true);
  return room;
}

test("Server Farm rejects ambiguous or incomplete local maps", () => {
  for (const field of ["at","name"]) {
    const copy = structuredClone(layout);
    copy.cells[1][field] = copy.cells[0][field];
    assert.throws(() => new ServerFarm(copy));
  }
  assert.throws(() => new ServerFarm({...layout, cells:layout.cells.slice(1)}));
});

test("Server Farm requires a fresh entry and continuous hold by one runner", () => {
  const room = start();
  const poses = new Map([["a",room.target.at],["op",panel]]);
  for (let i=0;i<7;i++) room.sample(i/2,poses);
  assert.equal(room.accepted.size,0);
  poses.set("a",panel);
  room.sample(4,poses);
  poses.set("a",room.target.at);
  room.sample(4.5,poses);
  room.sample(7,poses);
  assert.equal(room.accepted.size,0);
  for (let i=1;i<=4;i++) room.sample(7+i/2,poses);
  assert.equal(room.accepted.get("a"),layout.cells[0]);
  poses.set("op",room.target.at);
  for (let i=1;i<=6;i++) room.sample(9+i/2,poses);
  assert.equal(room.accepted.size,1);
  poses.delete("a");
  room.sample(13,poses);
  assert.equal(room.accepted.size,0);
  assert.equal(room.target,undefined);
  assert.equal(room.solved,false);
});

test("Server Farm rejects a second occupant and releases stale holders", () => {
  const room = start();
  const poses = new Map([["a",panel],["b",room.target.at]]);
  room.sample(0,poses);
  poses.set("a",room.target.at);
  for (let i=1;i<=6;i++) room.sample(i/2,poses);
  assert.equal(room.accepted.size,0);
  poses.delete("b");
  for (let i=7;i<=11;i++) room.sample(i/2,poses);
  assert.equal(room.accepted.size,1);
  room.tick(6.4);
  assert.equal(room.target,undefined);
  assert.equal(room.accepted.size,0);
});

test("Server Farm never credits a landing across a death or missing pose", () => {
  for (const gap of ["death","absent","invalid"]) {
    const room = start();
    const poses = new Map([["a",panel]]);
    room.sample(0,poses);
    poses.set("a",room.target.at);
    for (let i=1;i<=4;i++) room.sample(i/2,poses);
    if (gap === "death") room.interrupt("a");
    else room.sample(2.1,gap === "absent" ? new Map() : new Map([["a",[null,0,0]]]));
    for (let i=5;i<=11;i++) room.sample(i/2,poses);
    assert.equal(room.accepted.size,0,gap);
    poses.set("a",panel);
    room.sample(6,poses);
    poses.set("a",room.target.at);
    for (let i=13;i<=17;i++) room.sample(i/2,poses);
    assert.equal(room.accepted.size,1);
  }
});

test("Server Farm requests one fresh entry if the first landing report was lost", () => {
  const room = start(), notices = [];
  room.log = text => notices.push(text);
  room.sample(0,new Map([["a",panel]]));
  room.sample(.5,new Map());
  const here = new Map([["a",room.target.at]]);
  for (let i=2;i<=7;i++) room.sample(i/2,here);
  assert.deepEqual(notices,["Server Farm reenter section 0"]);
  assert.equal(room.accepted.size,0);
  room.sample(4,new Map([["a",panel]]));
  for (let i=9;i<=13;i++) room.sample(i/2,here);
  assert.equal(room.accepted.size,1);
  assert.equal(notices.length,1);
});

test("Server Farm recovers a runner interrupted between observations", () => {
  for (const reason of ["departure","outage","late arrival"]) {
    const room = start(), notices = [];
    room.log = text => notices.push(text);
    const here = new Map([["a",room.target.at]]);
    if (reason !== "late arrival") room.sample(0,new Map([["a",panel]]));
    if (reason === "departure") {
      room.sample(.25,here);
      room.interrupt("a");
    }
    const t = reason === "outage" ? 1 : .5;
    for (let i=0;i<=5;i++) room.sample(t+i/2,here);
    assert.equal(room.accepted.size,0,reason);
    assert.deepEqual(notices,["Server Farm reenter section 0"],reason);
    room.sample(t+3,new Map([["a",panel]]));
    for (let i=7;i<=11;i++) room.sample(t+i/2,here);
    assert.equal(room.accepted.size,1,reason);
    assert.equal(room.deadline,t+5.5+15);
  }
});

test("Server Farm cannot bridge a capture outage with regular host ticks", () => {
  const room = start();
  const poses = new Map([["a",panel]]);
  room.sample(0,poses,100);
  poses.set("a",room.target.at);
  for (let i=1;i<=4;i++) room.sample(i/2,poses,100+i/2);
  room.sample(2.5,poses,104);
  assert.equal(room.accepted.size,0);
  for (let i=1;i<=4;i++) room.sample(2.5+i/2,poses,104+i/2);
  assert.equal(room.accepted.size,1);
  room.sample(5,poses,108);
  assert.equal(room.target,undefined);
  assert.equal(room.accepted.size,0);
});

test("Server Farm needs a current outside observation and ignores replayed samples", () => {
  const room = start();
  const poses = new Map([["a",panel]]);
  room.sample(0,poses,100);
  poses.set("a",room.target.at);
  for (let i=1;i<=6;i++) room.sample(i/2,poses,103+i/2);
  assert.equal(room.accepted.size,0);
  poses.set("a",panel);
  room.sample(3.5,poses,106.5);
  poses.set("a",room.target.at);
  room.sample(4,poses,107);
  for (let i=1;i<=6;i++) room.sample(4+i/2,poses,107);
  assert.equal(room.accepted.size,0);
});

test("Server Farm rejects simultaneous arrivals and resets on wipe", () => {
  const room = start();
  const poses = new Map([["a",panel],["b",panel]]);
  room.sample(0,poses);
  poses.set("a",room.target.at);
  poses.set("b",room.target.at);
  for (let i=1;i<=6;i++) room.sample(i/2,poses);
  assert.equal(room.accepted.size,0);
  room.reset();
  assert.equal(room.armed,false);
  assert.equal(room.target,undefined);
});
