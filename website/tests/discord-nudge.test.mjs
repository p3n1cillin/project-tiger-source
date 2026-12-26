// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {quietNudge,nudgeDue,nudgeText,nudgePrompts,clearNamesCache,runAutomation} from '../worker/discord-automation.mjs';

const id=ms=>String(BigInt(ms-1420070400000)<<22n);
const DAY=86400000,EVENING=Date.UTC(2026,11,5,18,0,0),NOON=Date.UTC(2026,11,5,12,0,0);
const state=(init={})=>{const m=new Map(Object.entries(init));return {m,get:async k=>m.get(k)??null,set:async(k,v)=>void m.set(k,String(v)),
 claim:async(k,v)=>m.has(k)?false:(m.set(k,String(v)),true),
 claimIfOlder:async(k,now,ms)=>(!m.has(k)||Number(m.get(k))<now-ms)?(m.set(k,String(now)),true):false,
 release:async k=>void m.delete(k)};};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status});
function fixture({failPost=false}={}){
 const calls=[];
 const load=async(url,init={})=>{
  const path=new URL(url).pathname.replace('/api/v10',''),method=init.method||'GET';
  calls.push({method,path,body:init.body&&JSON.parse(init.body)});
  if(path.endsWith('/channels'))return json([{id:'10',name:'general',type:0}]);
  if(path.endsWith('/roles'))return json([]);
  if(method==='POST')return failPost?json({},500):json({id:'4242'});
  return json({},404);
 };
 return {calls,load};
}
const live={DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok',DISCORD_AUTOMATION_DRY_RUN:'0'};
beforeEach(()=>clearNamesCache());

test('nudgeDue: only in the evening window, after 3 quiet days, once a week, never after an unanswered nudge',()=>{
 const quiet=id(EVENING-4*DAY),busy=id(EVENING-DAY);
 assert.equal(nudgeDue({lastId:quiet,now:EVENING}),true);
 assert.equal(nudgeDue({lastId:quiet,now:NOON}),false);
 assert.equal(nudgeDue({lastId:busy,now:EVENING}),false);
 assert.equal(nudgeDue({lastId:quiet,lastWasNudge:true,now:EVENING}),false);
 assert.equal(nudgeDue({lastId:quiet,lastNudgeAt:EVENING-3*DAY,now:EVENING}),false);
 assert.equal(nudgeDue({lastId:quiet,lastNudgeAt:EVENING-8*DAY,now:EVENING}),true);
 assert.equal(nudgeDue({lastId:null,now:EVENING}),false);
});

test('nudge text rotates, never pings and stays short',()=>{
 assert.notEqual(nudgeText(0),nudgeText(1));
 assert.equal(nudgeText(nudgePrompts.length),nudgeText(0));
 for(let i=0;i<nudgePrompts.length;i++){assert.ok(nudgeText(i).length<300);assert.ok(!/@(everyone|here)|<@/.test(nudgeText(i)));}
});

test('quietNudge posts once, records state, and does not repeat itself',async()=>{
 const st=state({'last:10':id(EVENING-4*DAY)}),f=fixture();
 const r=await quietNudge(live,{load:f.load,state:st,now:EVENING});
 assert.equal(r.posted,true);
 const post=f.calls.find(c=>c.method==='POST');
 assert.equal(post.path,'/channels/10/messages');assert.deepEqual(post.body.allowed_mentions,{parse:[]});
 assert.equal(st.m.get('nudge:count'),'1');assert.equal(st.m.get('nudge:message'),'4242');assert.equal(st.m.get('last:10'),'4242');
 f.calls.length=0;
 assert.equal((await quietNudge(live,{load:f.load,state:st,now:EVENING+8*DAY})).skipped,'not quiet','an unanswered nudge is not repeated');
 assert.equal((await quietNudge(live,{load:f.load,state:st,now:EVENING+DAY})).skipped,'nudged this week');
 assert.equal(f.calls.filter(c=>c.method==='POST').length,0);
});

test('quietNudge: outside the window it makes no requests; a failed post frees the claim; dry run writes no state',async()=>{
 const f=fixture();
 assert.equal((await quietNudge(live,{load:f.load,state:state({'last:10':id(NOON-4*DAY)}),now:NOON})).skipped,'outside window');
 assert.equal(f.calls.length,0);
 const bad=fixture({failPost:true}),st=state({'last:10':id(EVENING-4*DAY)});
 assert.equal((await quietNudge(live,{load:bad.load,state:st,now:EVENING})).posted,false);
 assert.equal(st.m.has('nudge:at'),false);
 clearNamesCache();
 const dry=state({'last:10':id(EVENING-4*DAY)}),g=fixture();
 const r=await quietNudge({DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok'},{load:g.load,state:dry,now:EVENING});
 assert.equal(r.dry,true);assert.equal(g.calls.filter(c=>c.method==='POST').length,0);
 assert.deepEqual([...dry.m.keys()],['last:10']);
});

test('runAutomation includes the nudge on the five-minute cron',async()=>{
 const st=state({'last:10':id(EVENING-4*DAY)}),f=fixture();
 const out=await runAutomation(live,{cron:'*/5 * * * *'},{load:f.load,state:st,now:EVENING});
 assert.ok('quietNudge' in out);
});
