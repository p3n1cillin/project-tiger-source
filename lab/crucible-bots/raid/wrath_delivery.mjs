// SPDX-License-Identifier: GPL-2.0-or-later
import { botKey, botOf } from "./raid_hands.mjs";
import { statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// Match the project sandbox's private map directory. An explicit path
// takes priority, including when it is missing or has become invalid.
export function wrathFarmPath(env=process.env, platform=process.platform) {
    const user = platform==="win32" ? env.LOCALAPPDATA || join(homedir(),"AppData/Local")
        : platform==="darwin" ? join(homedir(),"Library/Application Support")
        : env.XDG_DATA_HOME || join(homedir(),".local/share");
    const data = env.D1_SANDBOX_DATA || join(user,"ProjectTiger/sandbox");
    const file = env.D1_WRATH_FARM || join(env.D1_SANDBOX_MAPS || join(data,"maps"),"raid_promise.farm.json");
    try { if (statSync(file).isFile()) return resolve(file); } catch { /* optional puzzle */ }
}

// Annotate a real delivery only. A nearby runner never creates an incident.
export function solePlayer(players) {
    if (!Array.isArray(players) || players.some(p => typeof p?.key !== "string" || !p.key)) return;
    const humans = players.filter(p => botOf(p.key) === undefined);
    if (humans.length === 1) return humans[0].key;
}

const point = p => Array.isArray(p) && p.length >= 3 && p.slice(0,3).every(Number.isFinite);

export function wrathCompanions(frame, previous, now = Date.now()/1000) {
    if (frame?.world !== "raid_promise" || !Number.isFinite(frame.t) ||
        frame.t <= previous || frame.t > now || now-frame.t > .8) return;
    const keys=[];
    if (frame.named === true) for (let i=1;i<=5;i++) {
        if (point(frame.poses?.[i])) keys.push(botKey(i));
    }
    return {type:"wrath_companions",sample:frame.t,keys};
}

// The client reports a guest going down. The local bot controller
// restores its body without sending a joined player's spawn message.
// Require a gap followed by two distinct fresh observations of the
// named body. Missing files and unnamed frames are not evidence.
export function wrathReturns() {
    const down=new Map();
    let previous=-Infinity;
    return {
        report(msg, now=Date.now()/1000) {
            if (msg.type==="hard_wipe") { down.clear(); return; }
            const i=botOf(msg.key);
            if (!i || i>5) return;
            if (msg.type==="player_died") down.set(i,{since:now,missing:false,back:0});
            if (msg.type==="player_respawned" || msg.type==="player_spawned") down.delete(i);
        },
        tick(frame, now=Date.now()/1000) {
            const events=[];
            if (!down.size || frame?.named!==true || !frame.poses) return events;
            const sample=wrathCompanions(frame,previous,now);
            if (!sample) return events;
            previous=sample.sample;
            for (const [i,record] of down) {
                if (sample.sample<=record.since) continue;
                if (!Object.hasOwn(frame.poses,i)) {
                    record.missing=true;
                    record.back=0;
                } else if (record.missing && sample.keys.includes(botKey(i))) {
                    if (++record.back<2) continue;
                    events.push({type:"player_respawned",key:botKey(i)});
                    down.delete(i);
                } else record.back=0;
            }
            return events;
        }
    };
}
// Send observations, never a landing or an activation. A pose file may be
// read many times between writes. It still represents only one sample.
export function farmPositions(frame, player, previous, now = Date.now()/1000) {
    if (frame?.world !== "raid_promise" || !Number.isFinite(frame.t) ||
        frame.t <= previous || frame.t > now || now-frame.t > 0.8) return;
    const poses = {};
    if (player && !frame.down && point(frame.you)) poses[player] = frame.you.slice(0,3);
    for (let i = 1; i <= 5; i++) {
        const p = frame.poses?.[i];
        if (point(p)) poses[botKey(i)] = p.slice(0,3);
    }
    return {type:"farm_positions", sample:frame.t, poses};
}

export function deliveryAt(msg, frame, objects, now = Date.now() / 1000, player) {
    if (msg.type !== "incident" || (msg.name_hash >>> 0) !== 0x06fbb745 || msg.source_object ||
        frame?.world !== "raid_promise" || !Number.isFinite(frame.t) || !(now >= frame.t && now - frame.t <= 1)) return msg;
    const bot = botOf(msg.key);
    if (!bot && (!player || player !== msg.key || frame.down > 0)) return msg;
    const positions = bot ? [frame.poses?.[bot]] : [frame.you];
    // When the client shares one identity, any of its bots might have
    // delivered. Only credit a station if the candidates agree on it.
    if (!bot && frame.named !== true) positions.push(...Object.values(frame.poses ?? {}));
    if (!positions.every(point)) return msg;
    const hits = ["station[0]", "station[1]", "station[2]"].filter(k => {
        const p = objects?.[k];
        return point(p) && positions.some(q => Math.hypot(q[0]-p[0], q[1]-p[1], q[2]-p[2]) <= 3);
    });
    return hits.length === 1 ? { ...msg, source_object: hits[0] } : msg;
}
