// SPDX-License-Identifier: GPL-2.0-or-later
// Who of you and the bots carries a thing, and who used one. The raid's scripts ask it ("who took this Relic": only he may put it down), and none of the
// bots has a console of his own that would report what he uses. So:
// - a thing the client reports taken is that bot's who was sent for it and stands at it (bot-poses.json "fetch"), unless you stand nearer; the
//   scripts know a bot by the key the lab gives him, 0xCB0B00000000000N (its bytes in the order they go over the wire)
// - what a bot used (he stood before it and held the button: bot-poses.json "uses") is reported as his console would: an interaction with no name
import { existsSync, readFileSync } from "node:fs";

const REACH = 12;                                                      // m from the place a thing lies at (a bot takes it in a leap and is on)
export const botKey = (i) => `${Number(i).toString(16).padStart(2, "0")}00000000000bcb`;
export const botOf = (key) => (/^[0-9a-f]{2}0{10}0bcb$/.test(String(key)) ? Number.parseInt(String(key).slice(0, 2), 16) : undefined);
const far = (a, b) => (a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : Infinity);

export function makeHands({ note = () => {}, since = Date.now() / 1000 } = {}) {
    const names = new Map(), owner = new Map(), drops = new Map(), carriers = new Map(), parts = new Map();                       // "bundle:index" -> the object's name; -> the bot that has it
    let places = {}, world, said = since;                             // (uses older than this session are nobody's)
    return {
        load(name, exportFile, placesFile) {
            names.clear(); owner.clear(); world = name; places = {};
            if (!existsSync(exportFile) || !existsSync(placesFile)) return;
            places = JSON.parse(readFileSync(placesFile, "utf8")).objects ?? {};
            for (const b of JSON.parse(readFileSync(exportFile, "utf8")).bundles ?? []) for (const r of b.rows ?? []) {
                const at = `${b.bundle >>> 0}:${r.typeIndex}`;
                if (r.typeId === 4) names.set(at, r.name);
            }
        },
        // What the scripts take away or make anew is in nobody's hands (the client says nothing of it then).
        rows(msg) {
            for (const c of msg.changes ?? []) {
                const at = c.item && `${c.item.bundle >>> 0}:${c.item.typeIndex}`;
                if (c.kind === "object" && at && !c.state?.present) owner.delete(at);
                if (c.kind === "object" && at) {
                    if (world === "raid_promise" && /^o_carry_object_[abc]_hard$/.test(names.get(at))) {
                        const inc = c.state?.incarnation ?? 1;
                        if (c.state?.present === false || inc <= 0 || (parts.has(at) && parts.get(at) !== inc)) {
                            owner.delete(at);
                            drops.delete(at);
                            carriers.delete(at);
                        }
                        parts.set(at, inc);
                        continue;
                    }
                    if (!c.state?.present) owner.delete(at);
                }
            }
        },
        resetRelay() {
            if (world === "raid_promise") { owner.clear(); drops.clear(); parts.clear(); carriers.clear(); }
        },
        // A dead bot can disappear from the pose file before the client
        // reports the release. Keep the latest observation while held.
        // Only an actual release can turn it into a recovery destination.
        observeRelay(frame, now=Date.now()/1000) {
            if (world !== "raid_promise" || frame?.world !== world || frame.named !== true ||
                !Number.isFinite(frame.t) || frame.t > now || now-frame.t > .8) return;
            for (const [at,bot] of owner) {
                if (!parts.has(at) || !bot || bot > 5) continue;
                const p = frame.poses?.[bot];
                if (Array.isArray(p) && p.length>=3 && p.slice(0,3).every(Number.isFinite)
                        && frame.t > (carriers.get(at)?.t ?? -Infinity))
                    carriers.set(at,{bot,t:frame.t,pos:p.slice(0,3)});
            }
        },
        relay() {
            if (world !== "raid_promise") return {};
            const rig_drops = {}, rig_local = [];
            for (const [at, pos] of drops) if (!owner.has(at)) rig_drops[names.get(at)] = pos;
            for (const [at, bot] of owner) if (bot === 0) rig_local.push(names.get(at));
            return { rig_drops, rig_local };
        },
        // The client's report about a thing in somebody's hands: whose key goes on with it.
        held(msg, poses, now=Date.now()/1000) {
            const at = `${msg.bundle >>> 0}:${msg.type_index}`, name = names.get(at);
            const part = world === "raid_promise" && /^o_carry_object_[abc]_hard$/.test(name);
            if (!msg.held) {
                if (part && owner.has(at)) {
                    const recent = carriers.get(at);
                    const fresh = poses?.world === world && (poses.t === undefined ||
                        (Number.isFinite(poses.t) && poses.t <= now && now-poses.t <= .8
                         && (!recent || poses.t >= recent.t)));
                    const position = !fresh ? undefined :
                        owner.get(at) === 0 ? poses.you : poses.poses?.[owner.get(at)];
                    const fallback = recent && recent.bot === owner.get(at) &&
                        now >= recent.t && now-recent.t <= .8 && poses?.world === world &&
                        poses.named === true && Number.isFinite(poses.t) && poses.t > recent.t &&
                        poses.t <= now && poses.poses && !Object.hasOwn(poses.poses,recent.bot);
                    drops.delete(at);
                    if (Array.isArray(position) && position.length >= 3 && position.slice(0, 3).every(Number.isFinite))
                        drops.set(at, position.slice(0, 3));
                    else if (fallback) drops.set(at,recent.pos);
                }
                carriers.delete(at);
                owner.delete(at);
                return msg;
            }
            if (part && botOf(msg.key)) {
                if (owner.get(at) !== botOf(msg.key)) carriers.delete(at);
                owner.set(at, botOf(msg.key));
                return msg;
            }
            if (!name || !poses || (poses.world && poses.world !== world)) return msg;
            let bot = owner.get(at);
            if (part && bot === 0) return msg;
            if (bot === undefined) {
                const spot = drops.get(at) ?? places[name];
                const sent = Object.entries(poses.fetch ?? {}).filter(([, n]) => n === name).map(([i]) => [far(poses.poses?.[i], spot), i]).sort((a, b) => a[0] - b[0])[0];
                // Track the local carrier without changing their key. A distant
                // multiplayer pickup cannot be assigned to the local Guardian.
                if (part && poses.world === world && far(poses.you, spot) <= REACH &&
                    (!sent || far(poses.you, spot) <= sent[0])) {
                    owner.set(at, 0);
                    return msg;
                }
                if (!sent || (spot && (sent[0] > REACH || far(poses.you, spot) < sent[0]))) return msg;
                owner.set(at, bot = sent[1]);
                note(`# hands: ${name} is bot ${bot}'s`);
            }
            return { ...msg, key: botKey(bot) };
        },
        // Once a tick: what the bots used since the last one.
        uses(poses) {
            if (!poses || (poses.world && poses.world !== world)) return [];
            const now = (poses.uses ?? []).filter(([t]) => t > said);
            if (now.length) said = Math.max(...now.map(([t]) => t));
            return now.map(([, bot, name]) => { note(`# hands: bot ${bot} uses ${name}`); return { type: "interaction", names: [], key: botKey(bot) }; });
        },
    };
}
