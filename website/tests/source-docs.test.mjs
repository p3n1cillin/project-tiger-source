// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDoc,refreshSourceDocs,serveDoc,roadmapEmbed,statusEmbed,footerText,studio} from '../worker/source-docs.mjs';
import {sourceBoards} from '../worker/discord-updates.mjs';

const ROADMAP=`# Roadmap: from here to the whole game

Updated 20 December 2026. See [STATUS](../../docs/STATUS.md).

## Where we are

| Milestone | State | What is left |
|---|---|---|
| **1. Boot to orbit** | **Done, in game.** Orbit loads. | Nothing |
| **2. Story missions** | **Partial, in game: Bungie's scripts mostly.** More. | Most of them |

## Next, in order

1. **Strike playlists.** Pick one strike.
2. **Shared Guardian.** One save.
`;
const STATUS=`# Contributor checkpoint - 20 December 2026

## What works today (20 December 2026)

For testers, in plain words:

- Orbit and the Tower load.
- Strikes work with three players.

## Where the PS4 route stands

Later.
`;
const TODO='# TODO\n\n## Now\n\n- one thing\n- email me at a@gmail.com\n';
const SHA='a'.repeat(40);
const files={ROADMAP,STATUS,TODO};
const mkLoad=(sha=SHA,fail=false)=>async url=>{
 const u=String(url);
 if(u.includes('/commits'))return new Response(JSON.stringify([{sha,commit:{committer:{date:'2026-12-20T21:00:00Z'}}}]),{status:200});
 if(fail)return new Response('no',{status:500});
 const k=u.includes('ROADMAP')?'ROADMAP':u.includes('STATUS')?'STATUS':'TODO';
 return new Response(files[k],{status:200});
};
const memState=()=>{const m=new Map();return {get:async k=>m.has(k)?m.get(k):null,set:async(k,v)=>{m.set(k,String(v));},m};};
const env={DB:null,PUBLIC_DENY_TERMS:''};

test('parseDoc: title, date, sections, table rows as items, bullets, privacy and studio rules',()=>{
 const r=parseDoc(ROADMAP);
 assert.equal(r.title,'Roadmap: from here to the whole game');assert.equal(r.updated,'20 December 2026');
 assert.deepEqual(r.sections.map(s=>s.heading),['Where we are','Next, in order']);
 assert.deepEqual(r.sections[0].items,['1. Boot to orbit · Done, in game. Orbit loads. · Nothing',"2. Story missions · Partial, in game: the original game's scripts mostly. More. · Most of them"]);
 assert.deepEqual(r.sections[1].items,['Strike playlists. Pick one strike.','Shared Guardian. One save.']);
 const t=parseDoc(TODO);assert.deepEqual(t.sections[0].items,['one thing'],'an item with an email address is left out');
 assert.equal(studio("Bungie's"),"the original game's");
});

test('refresh stores the docs with the sha, skips an unchanged sha, keeps the old copy when files fail',async()=>{
 const state=memState();
 const a=await refreshSourceDocs(env,{load:mkLoad(),state,now:Date.UTC(2026,11,20,21,5)});
 assert.deepEqual(a,{sha:'aaaaaaa',roadmap:'ok',status:'ok',todo:'ok'});
 assert.deepEqual(await refreshSourceDocs(env,{load:mkLoad(),state}),{unchanged:'aaaaaaa'});
 const SHA2='b'.repeat(40);
 assert.deepEqual(await refreshSourceDocs(env,{load:mkLoad(SHA2,true),state}),{skipped:'files unavailable'});
 assert.equal(await state.get('src:sha'),SHA,'the sha only moves when all three files were read');
 const doc=JSON.parse(await state.get('src:status'));
 assert.equal(doc.source.sha,SHA);assert.equal(doc.source.path,'docs/STATUS.md');assert.equal(doc.source.committed_at,'2026-12-20T21:00:00Z');
});

test('endpoint: 503 not_ready, then the document with its source',async()=>{
 const empty={DB:{prepare:()=>({bind:()=>({first:async()=>null})})}};
 const r0=await serveDoc(empty,'status');assert.equal(r0.status,503);assert.deepEqual(await r0.json(),{error:'not_ready'});
 assert.equal((await serveDoc(empty,'nope')).status,503);
});

test('embeds: roadmap and status carry the commit in the footer and fit Discord limits',async()=>{
 const state=memState();await refreshSourceDocs(env,{load:mkLoad(),state,now:0});
 const meta=JSON.parse(await state.get('src:roadmap')).source;
 const rm=roadmapEmbed(ROADMAP,meta);
 assert.equal(rm.title,'Roadmap');assert.equal(rm.footer.text,'From GitHub main @aaaaaaa, 20 December 2026');
 assert.ok(rm.description.includes('**Boot to orbit**: Done, in game'));
 assert.ok(!/Bungie/.test(JSON.stringify(rm)));assert.ok(rm.description.length<=4096);
 assert.deepEqual(rm.fields.map(f=>f.name),['Next, in order']);
 const st=statusEmbed(JSON.parse(await state.get('src:status')));
 assert.match(st.title,/^Status: What works today/);assert.match(st.description,/Orbit and the Tower load/);
 assert.equal(st.footer.text,footerText(SHA,'2026-12-20T21:00:00Z'));
});

test('sourceBoards edits the two messages in place once per sha, with no pings',async()=>{
 const state=memState(),calls=[];
 const e={DB:null,DISCORD_BOT_TOKEN:'t',DISCORD_GUILD_ID:'100000000000000001',DISCORD_UPDATES_DRY_RUN:'0',DISCORD_APPLICATION_ID:'1564403399628423330'};
 const bot={id:'1564403399628423330'};
 const rmMsg={id:'111111111111111111',type:0,author:bot,content:'**Roadmap** · from GitHub, updated 13 December 2026',embeds:[]},blank={id:'222222222222222222',type:6,author:bot,content:'',embeds:[]};
 const load=async(url,init={})=>{
  const u=String(url),m=init.method||'GET';
  if(u.includes('api.github.com')||u.includes('raw.githubusercontent'))return mkLoad()(url);
  if(u.includes('/guilds/')&&u.endsWith('/channels'))return new Response(JSON.stringify([{id:'333333333333333333',name:'roadmap',type:0}]),{status:200});
  if(m==='GET'&&u.includes('/messages?'))return new Response(JSON.stringify([blank,rmMsg]),{status:200});
  if(m==='PATCH'||m==='POST'&&u.endsWith('/messages')){calls.push([m==='POST'?'new':u.split('/').pop(),JSON.parse(init.body)]);return new Response('{"id":"444444444444444444"}',{status:200});}
  return new Response('[]',{status:200});
 };
 const run=()=>sourceBoards(e,{load,state,now:Date.UTC(2026,11,20,21,5)});
 const a=await run();
 assert.equal(a.roadmap,'edited');assert.equal(a.status,'posted','the blank system notice is not adopted: one new post');
 assert.deepEqual(calls.map(c=>c[0]).sort(),['111111111111111111','new']);
 for(const [,b] of calls){assert.deepEqual(b.allowed_mentions,{parse:[]});assert.equal(b.content,'');assert.equal(b.embeds.length,1);assert.equal(b.flags,0);}
 calls.length=0;
 const b=await run();assert.equal(b.roadmap,'unchanged');assert.equal(b.status,'unchanged');assert.equal(calls.length,0,'nothing is edited again while the sha is the same');
});

test('the roadmap parser accepts "Updated: <date>" with a colon and no full stop, as well as the old line',async()=>{
 const {roadmapState}=await import('../worker/live-data.mjs');
 for(const line of ['Updated 20 December 2026.','Updated: 20 December 2026.','Updated: 20 December 2026'])
  assert.equal(roadmapState(ROADMAP.replace(/^Updated 20 December 2026\./m,line))?.updated,'20 December 2026',line);
});
