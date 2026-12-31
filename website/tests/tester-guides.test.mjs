// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {clearNamesCache} from '../worker/discord-automation.mjs';
import {testerGuides,guideText,helpText,GUIDE_HEAD,GUIDE_MAX,GITHUB_EVERY_MS,zipName} from '../worker/discord-updates.mjs';

const BOT='1564403399628423330',T0=Date.UTC(2026,11,7,12);
const live={DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok',DISCORD_AUTOMATION_DRY_RUN:'1',DISCORD_UPDATES_DRY_RUN:'0'};
const dry={...live,DISCORD_UPDATES_DRY_RUN:'1'};
const state=()=>{const m=new Map();return {m,get:async k=>m.get(k)??null,set:async(k,v)=>void m.set(k,String(v))};};
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s});
const REL={tag_name:'v0.1.5',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.5'};
const DOC='# Help wanted: tester build 0.1.5\n<!-- edit me -->\n\n- Only Orbit and Mission 1.\n\n\n\n- @everyone stays quiet.\n';
function discord({pins={},release=REL,doc=DOC}={}){
 const calls=[];
 const load=async(url,init={})=>{
  const u=new URL(url),method=init.method||'GET',path=u.pathname.replace('/api/v10','');
  calls.push({host:u.host,method,path,body:init.body&&JSON.parse(init.body)});
  if(u.host==='api.github.com')return release?json(release):json({},503);
  if(u.host==='raw.githubusercontent.com')return doc==null?new Response('',{status:404}):new Response(doc);
  if(path.endsWith('/channels'))return json([{id:'31',name:'tester-chat',type:0},{id:'32',name:'contributing',type:0},{id:'33',name:'bug-reports',type:15}]);
  if(path.endsWith('/roles'))return json([]);
  const pm=path.match(/^\/channels\/(\d+)\/pins$/);
  if(pm&&method==='GET')return json(pins[pm[1]]||[]);
  if(method==='POST')return json({id:'900'});
  if(method==='PATCH')return json({id:'x'});
  if(method==='PUT')return new Response(null,{status:204});
  return json({},404);
 };
 return {calls,load,writes:()=>calls.filter(c=>['POST','PATCH','PUT'].includes(c.method)&&c.host==='discord.com')};
}
beforeEach(()=>clearNamesCache());

test('guide text names the newest build and links the channels',()=>{
 const t=guideText(REL,n=>n==='known-issues'?'<#32>':'<#33>');
 assert.ok(t.startsWith(GUIDE_HEAD));assert.ok(t.includes('**0.1.5**'));assert.ok(t.includes('D1Reimagined-tester-0.1.5.zip'));
 assert.ok(t.includes('<#32>')&&t.includes('<#33>'));assert.ok(t.length<1900);
 assert.ok(guideText({tag_name:'v1',html_url:'https://evil.example/x'},n=>'#').includes('/releases/latest'),'only GitHub links');
});

test('help wanted text: comments stripped, blank runs squashed, mentions defused, size and heading checked',()=>{
 const t=helpText(DOC);
 assert.ok(t.startsWith('**Help wanted: tester build 0.1.5**'));assert.ok(!t.includes('edit me'));assert.ok(!/\n{3}/.test(t));
 assert.ok(!t.includes('@everyone'));assert.ok(t.includes('docs/HELP-WANTED.md'));
 assert.equal(helpText('# Something else\n- x'),null);
 assert.equal(helpText('# Help wanted\n'+'- x\n'.repeat(700)),null,'too long is refused, never cut');
 assert.equal(helpText(null),null);
});

test('edits the bot\'s own pinned messages only when the text changed, and not again within 15 minutes',async()=>{
 const st=state();
 const pins={'31':[{id:'501',author:{id:'123',bot:true},content:GUIDE_HEAD+' other bot'},{id:'502',author:{id:BOT,bot:true},content:GUIDE_HEAD+'\nold'}],
  '32':[{id:'601',author:{id:BOT,bot:true},content:'**Help wanted: tester build 0.1.4**\nold'}]};
 const f=discord({pins});
 const r=await testerGuides(live,{load:f.load,state:st,now:T0});
 assert.deepEqual(r,{guide:'edited',help:'edited'});
 const w=f.writes();
 assert.deepEqual(w.map(c=>c.method+' '+c.path),['PATCH /channels/31/messages/502','PATCH /channels/32/messages/601']);
 assert.deepEqual(w[0].body.allowed_mentions,{parse:[]});assert.equal(w[0].body.flags,4);
 assert.equal((await testerGuides(live,{load:f.load,state:st,now:T0+60000})).skipped,'checked recently');
 const g=discord({pins});
 assert.deepEqual(await testerGuides(live,{load:g.load,state:st,now:T0+GITHUB_EVERY_MS}),{guide:'unchanged',help:'unchanged'});
 assert.equal(g.writes().length,0);assert.equal(g.calls.filter(c=>c.path.endsWith('/pins')).length,0,'unchanged text: no Discord calls at all');
});

test('the help wanted page in this repository fits its pin',async()=>{
 const {readFile}=await import('node:fs/promises');
 assert.ok(helpText(await readFile(new URL('../../docs/HELP-WANTED.md',import.meta.url),'utf8')));
});

test('posts and pins a missing guide; a missing or unusable doc leaves the pinned list alone',async()=>{
 const st=state(),f=discord({doc:null});
 const r=await testerGuides(live,{load:f.load,state:st,now:T0});
 assert.equal(r.guide,'posted');assert.equal(r.help,'no source doc');
 assert.deepEqual(f.writes().map(c=>c.method+' '+c.path),['POST /channels/31/messages','PUT /channels/31/pins/900']);
 const g=discord({doc:'# Help wanted\n'+'- x\n'.repeat(700)});
 const r2=await testerGuides(live,{load:g.load,state:state(),now:T0});
 assert.equal(r2.help,'doc not usable');assert.ok(!g.writes().some(c=>c.path.startsWith('/channels/32')));
 const h=discord({release:null});
 assert.equal((await testerGuides(live,{load:h.load,state:state(),now:T0})).guide,'github unavailable');
});

test('dry run writes nothing and remembers nothing, so going live still syncs',async()=>{
 const st=state(),f=discord({pins:{'31':[{id:'502',author:{id:BOT,bot:true},content:GUIDE_HEAD+'\nold'}]}});
 await testerGuides(dry,{load:f.load,state:st,now:T0});
 assert.equal(f.writes().length,0);assert.ok(![...st.m.keys()].some(k=>k.startsWith('guide:')));
});

test('the guide names the zip as published: assets first, then D1Reimagined up to 0.1.14 and ProjectTiger after',()=>{
 assert.equal(zipName({assets:[{name:'ProjectTiger-linux-0.1.15.zip'},{name:'ProjectTiger-tester-0.1.15.zip'}]},'0.1.15'),'ProjectTiger-tester-0.1.15.zip');
 assert.equal(zipName({assets:[{name:'D1Reimagined-tester-0.1.15.zip'},{name:'ProjectTiger-tester-0.1.15.zip'}]},'0.1.15'),'ProjectTiger-tester-0.1.15.zip');
 assert.equal(zipName({},'0.1.14'),'D1Reimagined-tester-0.1.14.zip');
 assert.equal(zipName({},'0.1.15'),'ProjectTiger-tester-0.1.15.zip');
 assert.ok(guideText({tag_name:'v0.1.15',html_url:'https://github.com/x/y/releases/tag/v0.1.15',assets:[{name:'ProjectTiger-tester-0.1.15.zip'}]},n=>'#'+n).includes('ProjectTiger-tester-0.1.15.zip'));
});

test('guide fits Discord for every current release shape (the 0.1.8-0.1.14 text ran over 2000 and froze the pin)',()=>{
 const long=n=>'<#100000000000000001>';
 for(const rel of [{tag_name:'v0.1.14',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.14',assets:[{name:'D1Reimagined-tester-0.1.14.zip'},{name:'D1Reimagined-linux-0.1.14.zip'}]},
  {tag_name:'v0.1.15',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.15',assets:[{name:'ProjectTiger-tester-0.1.15.zip'},{name:'D1Reimagined-tester-0.1.15.zip'},{name:'ProjectTiger-linux-0.1.15.zip'}]},
  {tag_name:'v10.10.10',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v10.10.10'}]){
  const t=guideText(rel,long);assert.ok(t.length<=GUIDE_MAX,`${rel.tag_name}: ${t.length}`);
 }
 const t=guideText({tag_name:'v0.1.14',html_url:'https://github.com/x/y/releases/tag/v0.1.14',assets:[{name:'D1Reimagined-linux-0.1.14.zip'}]},n=>'#'+n);
 assert.match(t,/Linux: `D1Reimagined-linux-0\.1\.14\.zip`/);assert.match(t,/#mission-status/);assert.match(t,/send a report by themselves/);
});
