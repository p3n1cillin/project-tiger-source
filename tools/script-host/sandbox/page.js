// SPDX-FileCopyrightText: Copyright 2026 Destiny 1 Preservation Project
// SPDX-License-Identifier: GPL-2.0-or-later
"use strict";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const KINDS = {
  step: "Steps", squad: "Squads", object: "Objects", volume: "Trigger volumes", trigger: "Triggers", console: "Consoles",
  door: "Doors and devices", sequence: "Sequences", film: "Films", objective: "Objectives",
};
const view = { x: 0, y: 0, zoom: 4 };
const ticked = new Set();
let state = { world: null, rows: {}, phases: [], findings: [], timeline: [] };
let rows = [];
let map = null;
let loaded = null;
let selected = null;
let listed = new Map(); // row key -> its state label in the list
let meshLayer = null;

async function post(path, body) {
  try {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) $("status").textContent = (await res.json()).error;
  } catch {
    $("status").textContent = "the sandbox server does not answer";
  }
}
const act = (verb, more = {}) => post("/api/do", { do: verb, ...more });

// ---- Rows -------------------------------------------------------------------------------------------------

const inKind = (row, kind) => {
  if (kind === "trigger") return row.kind === "trigger" || row.kind === "monitor";
  if (kind === "console") return row.kind === "object" && (state.rows[row.key]?.usable || /console|interact|terminal|_use\b/i.test(row.name));
  if (kind === "door") return row.kind === "device" || (row.kind === "object" && /door|gate|barrier|device|^dm_|\.dm_/i.test(row.name));
  return row.kind === kind;
};

function label(row) {
  const s = state.rows[row.key];
  if (row.kind === "squad") return !s || s.s === "none" ? "not placed" : s.s === "alive" ? `alive ${s.alive}` : s.s;
  if (!s) return "";
  if (row.kind === "trigger") return s.fired ? "fired" : s.armed ? "armed" : "off";
  if (row.kind === "monitor") return s.inside ? `${s.inside} inside` : "empty";
  if (row.kind === "objective") return s.s;
  if (row.kind === "sequence" || row.kind === "film") return s.playing ? "playing" : "";
  const parts = [s.usable ? "usable" : s.present ? "there" : ""];
  if (s.position != null) parts.push(`at ${s.position}`);
  return parts.filter(Boolean).join(", ");
}

const button = (text, run) => el("button", { textContent: text, onclick: run });

function actions(row, kind) {
  const key = row.key;
  if (row.kind === "squad") {
    const count = el("input", { type: "number", min: 1, max: 99, placeholder: "n", ariaLabel: `Count for ${row.name}` });
    return [button("Place squad", () => act("place", count.value ? { key, count: Number(count.value) } : { key })), count,
      button("Kill", () => act("kill", { key })), button("Remove", () => act("remove", { key }))];
  }
  if (row.kind === "trigger" || row.kind === "monitor") return [button("Fire", () => act("fire", { key }))];
  if (kind === "door") {
    const slider = el("input", { type: "range", min: 0, max: 1, step: 0.1, value: state.rows[key]?.position ?? 0, ariaLabel: `Position of ${row.name}` });
    slider.onchange = () => act("device", { key, position: Number(slider.value) });
    return [button("Open", () => act("device", { key, position: 1 })), button("Close", () => act("device", { key, position: 0 })), slider];
  }
  if (row.kind === "object") return [button("Use", () => act("use", { key }))];
  if (row.kind === "sequence") return [button("Play", () => act("sequence", { key }))];
  if (row.kind === "film") return [button("Play", () => act("film", { key })), button("Finish", () => act("film_done", { key }))];
  if (row.kind === "objective") {
    return [button("Activate", () => act("objective", { key, to: "active" })), button("Complete", () => act("objective", { key, to: "complete" })),
      button("Clear", () => act("objective", { key, to: "clear" }))];
  }
  return [];
}

const place = (key) => {
  const known = map?.rows?.[key];
  return known?.places?.[0]?.p ?? known?.box?.c;
};

function drawList() {
  const kind = $("kind").value;
  const want = $("search").value.toLowerCase();
  listed = new Map();
  if (kind === "step") {
    $("list").replaceChildren(...state.phases.map((name, index) => el("li", {}, el("div", { className: "name" }, `${index}. ${name}`),
      el("div", { className: "actions" }, button("Jump here", () => act("phase", { index }))))));
    return;
  }
  const shown = rows.filter((r) => inKind(r, kind) && r.name.toLowerCase().includes(want));
  if (map) shown.sort((a, b) => (place(a.key) ? 0 : 1) - (place(b.key) ? 0 : 1));
  $("list").replaceChildren(...shown.map((row) => {
    const tick = el("input", { type: "checkbox", checked: ticked.has(row.key), ariaLabel: `Draw ${row.name} on the map` });
    tick.onchange = () => {
      if (tick.checked) ticked.add(row.key);
      else ticked.delete(row.key);
      draw();
    };
    const status = el("span", { className: "state", textContent: label(row) });
    listed.set(row.key, { status, row });
    const extra = [row.members?.join(", "), row.cells?.join("+"), map && !place(row.key) ? "no known place" : ""].filter(Boolean).join(" · ");
    const item = el("li", { className: row.key === selected ? "selected" : "", title: extra },
      el("div", { className: "name" }, tick, el("span", { textContent: row.name }), status),
      el("div", { className: "actions" }, ...actions(row, kind)));
    item.dataset.key = row.key;
    return item;
  }));
  if (shown.length === 0) $("list").append(el("li", { textContent: state.world ? "none" : "open a world" }));
}

function refreshLabels() {
  for (const { status, row } of listed.values()) status.textContent = label(row);
}

// ---- The right column and the top bar ---------------------------------------------------------------------------

function panels() {
  const here = state.step;
  $("step").textContent = here ? `Step ${here.index}: ${here.name}` : "No step";
  const why = state.why ?? [];
  $("waits").replaceChildren(...(why.length ? why.map((w) => el("li", {}, plain(w.on), el("small", { textContent: `${w.thread}: ${w.on}${w.rows.length ? ` | ${w.rows.join("; ")}` : ""}` })))
    : [el("li", { textContent: "nothing" })]));
  $("findings").replaceChildren(...state.findings.slice(-50).map((f) => el("li", {},
    el("span", { className: "time", textContent: `${f.t} s` }), `${f.finding}: ${f.text}`, el("small", { textContent: detail(f) }))));
  if (state.findings.length === 0) $("findings").append(el("li", { textContent: "none so far" }));
  $("timeline").replaceChildren(...state.timeline.slice(-100).reverse().map(line));
  $("play").textContent = state.playing ? "Pause" : "Play";
  $("speed").value = state.speed ?? 1;
  $("auto").checked = Boolean(state.auto);
  $("fight").checked = state.fight !== false;
  if (document.activeElement !== $("party")) $("party").value = state.party ?? 1;
  if (document.activeElement !== $("phase")) $("phase").value = here?.index ?? 0;
  $("status").textContent = state.world
    ? `${state.world} | ${state.t} s | ${state.outcome ?? (state.playing ? "running" : "paused")}${state.standIn ? " | stand-in rows, no content export" : ""}`
    : "nothing open";
}

const line = (e) => el("li", {}, el("span", { className: "time", textContent: `${e.t} s` }), e.text);
const detail = (f) => Object.entries(f).filter(([k]) => !["finding", "text", "t"].includes(k))
  .map(([k, v]) => `${k}: ${k === "waits" ? v.map((w) => w.on).join("; ") : [v].flat().join(", ")}`).join(" | ");

// The script's condition in words, for the shapes the mission scripts use most.
function plain(on) {
  return on.split(/ or /).map((part) => part
    .replace(/^(\w+)\.(entered|passed)\(\)$/, "the party to reach $1")
    .replace(/^(.*)\.reached\(\)$/, "the party to arrive ($1)")
    .replace(/^(.*)\.(?:cleared|\w+_cleared)\(\)$/, "the fight to be cleared ($1)")
    .replace(/^(.*)\.is_triggered\(\)$/, "somebody to walk into $1")
    .replace(/^not (.*)\.is_alive\(\)$/, "$1 to fall")
    .replace(/^squad_gone\((.*)\)$/, "squad $1 to be gone")
    .replace(/^squads_dead\((.*)\)$/, "these squads to die: $1")
    .replace(/^(.*)\.alive_count\(\) (?:==|<=) (\d+)$/, "$1 down to $2 alive")
    .replace(/^(.*)\.is_done\(\)$/, "$1 to finish")).join(", or ");
}

// ---- The map ------------------------------------------------------------------------------------------------------

const canvas = $("map");
const ctx = canvas.getContext("2d");
const screen = (p) => [(p[0] - view.x) * view.zoom + canvas.width / 2, canvas.height / 2 - (p[1] - view.y) * view.zoom];
const world = (x, y) => [(x - canvas.width / 2) / view.zoom + view.x, (canvas.height / 2 - y) / view.zoom + view.y];
const slice = () => ($("slice").checked ? Number($("height").value) : null);
const inSlice = (z) => slice() === null || Math.abs(z - slice()) <= 5;
let dots = [];

function heights() {
  let low = Infinity;
  let high = -Infinity;
  for (const mesh of map?.mesh ?? []) {
    for (let i = 2; i < mesh.verts.length; i += 3) {
      low = Math.min(low, mesh.verts[i]);
      high = Math.max(high, mesh.verts[i]);
    }
  }
  return low < high ? [low, high] : [0, 1];
}

// The walk map, shaded by height, drawn once per view.
function meshImage(low, high) {
  const key = [view.x, view.y, view.zoom, canvas.width, canvas.height, slice()].join();
  if (meshLayer?.key === key) return meshLayer.image;
  const image = el("canvas", { width: canvas.width, height: canvas.height });
  const g = image.getContext("2d");
  for (const mesh of map?.mesh ?? []) {
    const v = mesh.verts;
    for (let t = 0; t + 2 < mesh.tris.length; t += 3) {
      const corners = [0, 1, 2].map((k) => 3 * mesh.tris[t + k]);
      const z = (v[corners[0] + 2] + v[corners[1] + 2] + v[corners[2] + 2]) / 3;
      if (!inSlice(z)) continue;
      g.fillStyle = `hsl(215 18% ${18 + (30 * (z - low)) / (high - low)}%)`;
      g.beginPath();
      corners.forEach((c, i) => g[i ? "lineTo" : "moveTo"](...screen([v[c], v[c + 1]])));
      g.fill();
    }
  }
  meshLayer = { key, image };
  return image;
}

function dot(p, colour, key, text, size = 5) {
  const [x, y] = screen(p);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, key === selected ? size + 3 : size, 0, 7);
  ctx.fill();
  if (text) {
    ctx.fillStyle = "#dde1e7";
    ctx.fillText(text, x + size + 3, y + 4);
  }
  if (key) dots.push({ x, y, key });
}

function volume(box) {
  const [cx, cy] = box.c;
  const a = ((box.yaw ?? 0) * Math.PI) / 180;
  const corners = box.poly ?? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [
    cx + i * box.h[0] * Math.cos(a) - j * box.h[1] * Math.sin(a), cy + i * box.h[0] * Math.sin(a) + j * box.h[1] * Math.cos(a)]);
  ctx.beginPath();
  corners.forEach((c, i) => ctx[i ? "lineTo" : "moveTo"](...screen(c)));
  ctx.closePath();
  ctx.stroke();
}

function draw() {
  const box = canvas.getBoundingClientRect();
  if (canvas.width !== Math.round(box.width) || canvas.height !== Math.round(box.height)) {
    canvas.width = Math.round(box.width);
    canvas.height = Math.round(box.height);
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = "11px system-ui, sans-serif";
  dots = [];
  if (map) ctx.drawImage(meshImage(...heights()), 0, 0);
  for (const row of rows) {
    const s = state.rows[row.key];
    const shown = ticked.has(row.key) || row.key === selected;
    const marker = row.kind === "objective" && (s?.s === "active" || s?.s === "incoming") && s.marker;
    const standing = row.kind === "squad" && s && s.s !== "none";
    if (marker) dot(s.marker, "#ffd24a", row.key, "objective", 6);
    if (!shown && !standing) continue;
    const known = map?.rows?.[row.key];
    const area = known?.box ?? map?.rows?.[known?.volume]?.box;
    if (area && inSlice(area.c[2]) && shown) {
      ctx.strokeStyle = row.key === selected ? "#ffffff" : "#6cb2ff";
      volume(area);
    }
    const p = place(row.key);
    if (!p || !inSlice(p[2])) continue;
    if (row.kind === "squad") {
      const colour = !standing ? "#8a919c" : s.s === "dead" ? "#5a3236" : "#e5555f";
      dot(p, colour, row.key, s?.s === "alive" ? `${s.alive}${shown ? ` ${row.name}` : ""}` : shown ? row.name : "");
    } else dot(p, row.kind === "trigger" || row.kind === "monitor" ? "#6cb2ff" : "#7fd18b", row.key, row.key === selected ? row.name : "", 4);
  }
  if (state.player) {
    if (state.player.path?.length) {
      ctx.strokeStyle = "#ffffff55";
      ctx.beginPath();
      [state.player.p, ...state.player.path].forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](...screen(p)));
      ctx.stroke();
    }
    dot(state.player.p, "#ffffff", null, "player", 6);
  }
}

function centre() {
  const p = state.player?.p;
  if (p) [view.x, view.y] = p;
  draw();
}

// The whole walk map in view; without one, the player.
function fit() {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const mesh of map?.mesh ?? []) {
    for (let i = 0; i < mesh.verts.length; i += 3) {
      [x0, x1] = [Math.min(x0, mesh.verts[i]), Math.max(x1, mesh.verts[i])];
      [y0, y1] = [Math.min(y0, mesh.verts[i + 1]), Math.max(y1, mesh.verts[i + 1])];
    }
  }
  if (x0 > x1) return centre();
  const box = canvas.getBoundingClientRect();
  Object.assign(view, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: 0.95 * Math.min(box.width / (x1 - x0 || 1), box.height / (y1 - y0 || 1)) });
  draw();
}

function select(key) {
  selected = key;
  const row = rows.find((r) => r.key === key);
  if (row && !inKind(row, $("kind").value)) $("kind").value = row.kind === "monitor" ? "trigger" : row.kind === "device" ? "door" : row.kind;
  $("search").value = "";
  drawList();
  document.querySelector(`#list li[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: "center" });
  draw();
}

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const before = world(e.offsetX, e.offsetY);
  view.zoom = Math.min(60, Math.max(0.2, view.zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
  const after = world(e.offsetX, e.offsetY);
  view.x += before[0] - after[0];
  view.y += before[1] - after[1];
  draw();
}, { passive: false });

let drag = null;
canvas.addEventListener("pointerdown", (e) => {
  drag = { x: e.offsetX, y: e.offsetY, vx: view.x, vy: view.y, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!drag || (!drag.moved && Math.hypot(e.offsetX - drag.x, e.offsetY - drag.y) < 4)) return;
  drag.moved = true;
  view.x = drag.vx - (e.offsetX - drag.x) / view.zoom;
  view.y = drag.vy + (e.offsetY - drag.y) / view.zoom;
  draw();
});
canvas.addEventListener("pointerup", (e) => {
  const was = drag;
  drag = null;
  if (!was || was.moved || !state.world) return;
  const hit = dots.find((d) => Math.hypot(d.x - e.offsetX, d.y - e.offsetY) <= 8);
  if (hit && !e.shiftKey) return select(hit.key);
  const p = world(e.offsetX, e.offsetY);
  if (slice() !== null) p.push(slice());
  act(e.shiftKey ? "put" : "walk", { p });
});
canvas.addEventListener("keydown", (e) => {
  const step = 40 / view.zoom;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  if (moves[e.key]) {
    view.x += moves[e.key][0];
    view.y += moves[e.key][1];
  } else if (e.key === "+" || e.key === "=") view.zoom *= 1.2;
  else if (e.key === "-") view.zoom /= 1.2;
  else return;
  e.preventDefault();
  draw();
});

// ---- Updates --------------------------------------------------------------------------------------------------------

async function load() {
  const res = await fetch("/api/map");
  map = res.status === 200 ? await res.json() : null;
  rows = await (await fetch("/api/rows")).json();
  ticked.clear();
  selected = null;
  meshLayer = null;
  $("nomap").textContent = map ? "" : "no map file for this world: lists and buttons work, the auto player teleports";
  $("phase").replaceChildren(...state.phases.map((name, i) => el("option", { value: i, textContent: `${i}. ${name}` })));
  const [low, high] = heights();
  Object.assign($("height"), { min: low, max: high, step: 0.5, value: (low + high) / 2 });
  if (state.world) $("world").value = state.world;
  drawList();
  panels();
  fit();
}

let pending = false;
function refresh() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    panels();
    // The consoles list follows what is usable now.
    if ($("kind").value === "console" && rows.filter((r) => inKind(r, "console")).length !== listed.size) drawList();
    refreshLabels();
    draw();
  });
}

new EventSource("/api/events").onmessage = (message) => {
  const event = JSON.parse(message.data);
  if (event.type === "state") {
    const fresh = event.world !== loaded || event.t < (state.t ?? 0);
    state = { rows: {}, phases: [], findings: [], timeline: [], ...event };
    loaded = event.world;
    if (fresh && event.world) load();
    else refresh();
    return;
  }
  if (event.type === "row") {
    if (event.key === "player") {
      if (state.player) state.player.p = event.state.p;
    } else if (event.state) state.rows[event.key] = event.state;
    else delete state.rows[event.key];
  } else if (event.type === "log") state.timeline.push(event);
  else return;
  state.t = event.t;
  refresh();
};

$("open").onclick = () => post("/api/open", { world: $("world").value });
$("play").onclick = () => act(state.playing ? "pause" : "play");
$("speed").onchange = () => act("speed", { x: Number($("speed").value) });
for (const b of document.querySelectorAll("[data-advance]")) b.onclick = () => act("advance", { seconds: Number(b.dataset.advance) });
$("restart").onclick = () => {
  loaded = null;
  act("restart");
};
$("auto").onchange = () => act("auto", { on: $("auto").checked });
$("fight").onchange = () => act("fight", { on: $("fight").checked });
$("party").onchange = () => act("party", { count: Number($("party").value) });
$("wipe").onclick = () => act("wipe");
$("phase").onchange = () => act("phase", { index: Number($("phase").value) });
$("copy").onclick = async () => {
  await navigator.clipboard.writeText(state.findings.map((f) => JSON.stringify({ world: state.world, ...f })).join("\n"));
  $("status").textContent = `${state.findings.length} findings copied`;
};
$("kind").replaceChildren(...Object.entries(KINDS).map(([value, textContent]) => el("option", { value, textContent })));
$("kind").value = "squad";
$("kind").onchange = drawList;
$("search").oninput = drawList;
const tickWhere = (test) => {
  for (const row of rows) if (test(row)) ticked.add(row.key);
  drawList();
  draw();
};
$("nearby").onclick = () => tickWhere((r) => {
  const p = place(r.key);
  return p && state.player && Math.hypot(p[0] - state.player.p[0], p[1] - state.player.p[1]) <= 40;
});
$("thisstep").onclick = () => tickWhere((r) => r.phase === state.step?.name);
$("untick").onclick = () => {
  ticked.clear();
  drawList();
  draw();
};
$("slice").onchange = () => {
  $("height").disabled = !$("slice").checked;
  draw();
};
$("height").oninput = draw;
$("centre").onclick = centre;
new ResizeObserver(draw).observe(canvas);

fetch("/api/worlds").then((r) => r.json()).then((worlds) => {
  $("world").replaceChildren(...worlds.map((w) => el("option", { value: w.world, textContent: `${w.name} (${w.world})${w.map ? "" : ", no map"}` })));
  if (state.world) $("world").value = state.world;
});
