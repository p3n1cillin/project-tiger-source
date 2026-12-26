// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanFleet,fleetLines,writeFleet,readFleet} from '../worker/fleet-status.mjs';
import {commandReply} from '../worker/discord-bot.mjs';

const good={live:{sha:'4cf0d9c01e4c35eedde3b64dc07eff98e36d836f',subject:'host: public instances drop empties (#1265)',since:'2026-12-21T00:19:37Z'},
 sets:[{kind:'shared',players:3,release:'e869fe0',old:true},{kind:'solo',players:1,release:'4cf0d9c'}],
 changes:[{sha:'4cf0d9c',subject:'host: public instances drop empties (#1265)',at:'2026-12-21T00:19:37Z'},{sha:'b103c55',subject:'free text with no PR number',at:'2026-12-21T00:00:00Z'}]};

test('cleanFleet keeps counts and release ids and drops anything free-form',()=>{
 const c=cleanFleet({...good,sets:[{...good.sets[0],tester:'tx1',host:'10.0.0.1'},good.sets[1]]});
 assert.deepEqual(c.sets[0],{kind:'shared',players:3,release:'e869fe0',old:true});
 assert.equal(c.live.sha,'4cf0d9c');
 assert.equal(c.changes.length,1);
 assert.ok(!JSON.stringify(c).includes('tx1')&&!JSON.stringify(c).includes('10.0.0.1'));
});
test('cleanFleet refuses a bad set',()=>{
 assert.equal(cleanFleet(null),null);
 assert.equal(cleanFleet({sets:[{kind:'tester',players:1,release:'abc1234'}]}),null);
 assert.equal(cleanFleet({sets:[{kind:'solo',players:-1,release:'abc1234'}]}),null);
 assert.equal(cleanFleet({sets:[{kind:'solo',players:1,release:'not a sha'}]}),null);
});
test('fleetLines: empty with no data, plain words with data',()=>{
 assert.deepEqual(fleetLines(null),[]);
 const l=fleetLines({...cleanFleet(good),at:'x'});
 assert.match(l[0],/shared server: 3 playing/);assert.match(l[0],/1 solo session\b/);assert.match(l[0],/previous version/);
 assert.match(l[1],/Live now:\*\* host: public instances/);
 assert.match(l[2],/Recent server changes/);
});
function db(){const m=new Map();return {m,prepare:sql=>({bind:(...a)=>({first:async()=>m.has(a[0])?{value:m.get(a[0])}:null,run:async()=>{if(/INSERT/.test(sql))m.set(a[0],a[1]);return {meta:{changes:1}};}})})};}
test('writeFleet stores and readFleet expires after ten minutes',async()=>{
 const env={DB:db()};
 const req=b=>new Request('https://x/api/internal/fleet',{method:'PUT',body:JSON.stringify(b)});
 assert.deepEqual(await writeFleet(req(good),env,1e12),{ok:true,sets:2});
 assert.equal((await readFleet(env,1e12+1000)).sets.length,2);
 assert.equal(await readFleet(env,1e12+11*60000),null);
 assert.deepEqual(await writeFleet(req({sets:[{kind:'x'}]}),env),{error:'bad_status'});
});
test('/status adds the server lines',()=>{
 const d=commandReply('status',[],[],{fleet:['**Our servers:** idle']}).data;
 assert.match(d.content,/Our servers/);
});
