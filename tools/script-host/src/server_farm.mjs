// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
// Optional 56578 cylinder sequence. The map comes from wrath_farm.py.
import { readFileSync } from "node:fs";

const point = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const distance = (p,q) => Math.hypot(...p.map((v,i) => v-q[i]));
const near = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]) <= 1.3 && Math.abs(p[2]-q[2]) <= 1.1;
const prefix = "guard_caves_phase.";

export function readFarm(path) {
  if (!path) return;
  return JSON.parse(readFileSync(path, "utf8"));
}

export class ServerFarm {
  constructor(layout, random = Math.random) {
    this.random = random;
    if (layout?.world !== "raid_promise" || layout.build !== "56578" ||
        !point(layout.monitors?.left) || !point(layout.monitors.right) ||
        distance(layout.monitors.left,layout.monitors.right) <= 2 ||
        !Array.isArray(layout.cells) || layout.cells.length !== 86) throw Error("Invalid Server Farm layout");
    this.monitors = {left:layout.monitors.left,right:layout.monitors.right};
    this.center = layout.monitors.center;
    if (this.center !== undefined && (!point(this.center) ||
        Object.values(this.monitors).some(p => distance(p,this.center) <= 2)))
      throw Error("Invalid central monitor");
    this.sections = [[],[],[],[]];
    const unique = new Set(), slots = new Set();
    for (const cell of layout.cells) {
      const {section,column,row,name,at} = cell;
      const id = /^guard_caves_phase\.o_cylinder\[(\d+)\]$/.exec(name)?.[1];
      const slot = [section,column,row].join("/");
      if (![section,column,row].every(Number.isInteger) || !this.sections[section] ||
          column < 0 || column > 5 || row < 0 || row > 5 || !point(at) ||
          id === undefined || +id < [0,24,43,62][section] || +id >= [24,43,62,86][section] || unique.has(+id) || slots.has(slot) ||
          layout.cells.some(other => other !== cell && point(other.at) && distance(at,other.at) < 2.6))
        throw Error("Invalid or overlapping Server Farm cylinder");
      unique.add(+id);
      slots.add(slot);
      this.sections[section].push(cell);
    }
    if (this.sections.some((s,i) => s.length !== [24,19,19,24][i])) throw Error("Incomplete Server Farm section");
    this.reset();
  }

  reset() {
    this.armed = false;
    this.clearRun();
  }

  clearRun() {
    this.solved = false;
    this.centerUsed = false;
    this.accepted = new Map();
    this.lastPose = undefined;
    this.lastCapture = undefined;
    this.target = undefined;
    this.candidate = undefined;
    this.operator = undefined;
    this.deadline = undefined;
  }

  activate(name, at, player, now) {
    if (!this.armed || this.target || !player || player === "?") return false;
    if (this.solved) {
      const central = name ? name === "o_binary_monitor" : this.center && point(at) && distance(at,this.center) <= 1;
      if (!central || this.centerUsed || this.lastDisplay !== "opened") return false;
      this.centerUsed = true;
      return true;
    }
    const screen = Object.entries(this.monitors).find(([side,p]) =>
      name ? name === prefix+"o_"+side+"_monitor" : point(at) && distance(at,p) <= 1);
    if (!screen) return false;
    this.operator = player;
    this.select(now);
    return true;
  }

  select(now) {
    const cells = this.sections[this.accepted.size];
    this.target = cells[Math.floor(this.random()*cells.length)];
    this.candidate = undefined;
    this.outside = new Set();
    this.reentry = undefined;
    // Provisional play window and dwell. A timeout only permits another attempt.
    this.deadline = now + 15;
  }

  tick(now) {
    if (this.target && (now >= this.deadline ||
        (this.accepted.size && now - this.lastPose > 0.8))) this.clearRun();
  }

  // A death or departure between two frames still breaks a hold.
  interrupt(key) {
    if (!this.target) return;
    if (this.accepted.has(key)) return this.clearRun();
    if (this.candidate?.key === key) this.candidate = undefined;
    this.outside.delete(key);
  }

  sample(now, poses, captured = now) {
    if (!Number.isFinite(now) || now < this.lastPose) return;
    this.tick(now);
    if (!this.target || !(poses instanceof Map) ||
        !Number.isFinite(captured) || captured <= this.lastCapture) return;
    // Host time controls the puzzle. Capture time can disprove continuity
    // during catch-up. Compare intervals since the clocks have different origins.
    if (captured - this.lastCapture > 0.8 || now - this.lastPose > 0.8) {
      if (this.accepted.size) return this.clearRun();
      // A witnessed arrival can restart its dwell from zero. Never infer
      // a new arrival from an outside pose recorded before the outage.
      for (const key of this.outside) if (key !== this.candidate?.key) this.outside.delete(key);
      this.candidate = undefined;
    }
    this.lastCapture = captured;
    this.lastPose = now;
    // Each prior landing must still be occupied by its original player.
    for (const [key,cell] of this.accepted) {
      if (!point(poses.get(key)) || !near(poses.get(key),cell.at)) return this.clearRun();
    }
    for (const key of this.outside) if (!point(poses.get(key))) this.outside.delete(key);
    const here = [];
    for (const [key,p] of poses) {
      if (!key || key === "?" || key === this.operator || this.accepted.has(key) || !point(p)) continue;
      if (!near(p,this.target.at)) this.outside.add(key);
      else here.push(key);
    }
    // A disconnect or death may occur between snapshots. A replacement
    // may also first appear on the landing. Ask once per occupied spell
    // and only when no other runner is competing for this cylinder.
    const retry = here.length === 1 && !this.outside.has(here[0]) ? here[0] : undefined;
    if (retry && retry !== this.reentry) this.log?.("Server Farm reenter section "+this.target.section);
    this.reentry = retry;
    if (here.length !== 1 || retry) {
      this.candidate = undefined;
      return;
    }
    const key = here[0];
    if (this.candidate?.key !== key || now - this.candidate.last > 0.8)
      this.candidate = { key, since:now };
    this.candidate.last = now;
    if (now - this.candidate.since < 2) return;
    this.accepted.set(key, this.target);
    if (this.accepted.size < 4) return this.select(now);
    this.solved = true;
    this.target = undefined;
  }
}

// Drive the two screen devices and the room control through normal row revisions.
// The display animation values and screen orientation are provisional on 56578.
export class FarmBridge extends ServerFarm {
  constructor(layout, runtime, bundles, types, log, random) {
    super(layout, random);
    this.runtime = runtime;
    this.log = log;
    const group = bundles.find(b => b.rows.some(r => r.name === prefix+"pm_puzzle_start[0]"));
    this.rows = new Map(group.rows.map(r => [r.name, {bundle:group.bundle,typeIndex:r.typeIndex,typeId:r.typeId}]));
    for (const name of [prefix+"d_left_monitor",prefix+"d_right_monitor","d_puzzle_device_control"])
      if (this.rows.get(name)?.typeId !== 22) throw Error("Missing Farm device "+name);
    for (const {name} of layout.cells)
      if (this.rows.get(name)?.typeId !== types.Object) throw Error("Missing Farm cylinder "+name);
  }

  phase(name) {
    this.reset();
    this.lastDisplay = undefined;
    this.active = name === "guard_caves_phase";
  }

  device(name, position) {
    const item = this.rows.get(name);
    const revision = (this.runtime.journal.last("device",item)?.state.revision ?? 0)+1;
    this.runtime.writer.set(item,{kind:"device",state:{position,revision}},"Server Farm "+name);
  }

  update() {
    if (!this.active || !this.armed) return;
    this.tick(this.runtime.now);
    const next = this.solved ? "opened" : this.target?.name;
    if (this.lastDisplay === next) return;
    this.lastDisplay = next;
    if (this.solved) {
      this.device("d_puzzle_device_control",1);
      this.log("Server Farm: four occupied cylinders, opening the center");
    } else {
      const {section,column,row} = this.target ?? {};
      this.device(prefix+"d_left_monitor",this.target ? (column+1)/7 : 1);
      this.device(prefix+"d_right_monitor",this.target ? (row+1)/7 : 1);
      this.log(this.target ? "Server Farm section "+section+" column "+column+" row "+row : "Server Farm retry");
    }
  }
}
