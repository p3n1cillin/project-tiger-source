// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clearNamesCache} from '../worker/discord-automation.mjs';
import {parseNotes,releaseOf,noteFiles,savedText,statusText,missionNotes,FORMAT_HELP,LIMITS,looksLikeNotes,oneUniversal,ALL_WORLD} from '../worker/mission-notes.mjs';

// A made-up file in the shape testers post.
const FILE=`MISSION REPORT FOR ONE MISSION (what works, what doesn't)
Everything inside [] below is one mission entry.
This is made-up text for the bot to read.

[The Dark Within (act_cosmo_m1_dome_a):
 What works:
  > The mission starts from the launcher
  > The player can walk around the start area:
  > The first voice line plays.

 What doesn't work:
  > No marker for the next objective
  > The second objective "Open the gate" can be skipped by jumping the wall, after which the game closes, apparently
  > The keypad shows no prompt
  > No voice lines play after the first one on loading.]
`;

test('parseNotes reads the posted format: name, world id, works, doesn\'t work',()=>{
 const [e,...rest]=parseNotes(FILE);
 assert.equal(rest.length,0);
 assert.equal(e.name,'The Dark Within');assert.equal(e.world,'act_cosmo_m1_dome_a');
 assert.deepEqual(e.works,['The mission starts from the launcher','The player can walk around the start area','The first voice line plays.']);
 assert.equal(e.broken.length,4);assert.match(e.broken[1],/^The second objective "Open the gate"/);
 assert.match(e.broken[3],/after the first one on loading\.$/,'the closing ] is not part of the item');
 assert.deepEqual(e.other,[]);
});

test('parseNotes: several blocks, other bullets, CRLF, a missing ], headings with items on the same line, notes',()=>{
 const t='[Shadow Thief (strike_oyster):\r\n What works: enemies at the start\r\n What does not work:\r\n - doors\r\n * ketch teleporter\r\n Notes: tested on 0.1.12\r\n]\r\n[The Dreadnaught (mission_touchdown)\r\n What is working:\r\n • one objective updates\r\n';
 const es=parseNotes(t);
 assert.deepEqual(es.map(e=>e.world),['strike_oyster','mission_touchdown']);
 assert.deepEqual(es[0].works,['enemies at the start']);
 assert.deepEqual(es[0].broken,['doors','ketch teleporter']);
 assert.deepEqual(es[0].other,['tested on 0.1.12']);
 assert.deepEqual(es[1].works,['one objective updates']);
 assert.deepEqual(parseNotes('no blocks here [just text] and (brackets)'),[]);
 assert.deepEqual(parseNotes('[Empty (some_world):\n]'),[],'a block with nothing in it is no entry');
});

test('parseNotes caps entries, items and lengths; control characters are flattened',()=>{
 const many=Array.from({length:LIMITS.entries+5},(_,i)=>`[M${i} (world_${i}):\n What works:\n > ok]`).join('\n');
 assert.equal(parseNotes(many).length,LIMITS.entries);
 const long=`[X (wx_1):\n What works:\n${Array.from({length:40},(_,i)=>' > item '+i).join('\n')}\n > ${'a'.repeat(900)}\u0007]`;
 const [e]=parseNotes(long);
 assert.equal(e.works.length,LIMITS.items);
 const [f]=parseNotes(`[Y (wy_1):\n What works:\n > ${'b'.repeat(900)}\u0007]`);
 assert.equal(f.works[0].length,LIMITS.item);assert.doesNotMatch(f.works[0],/\u0007/);
});

test('releaseOf, noteFiles',()=>{
 assert.equal(releaseOf('launched via the launcher in version 0.1.11'),'0.1.11');
 assert.equal(releaseOf('no version','on 0.1.12 now'),'0.1.12');
 assert.equal(releaseOf('none',''),null);
 const fs=noteFiles({attachments:[{url:'https://evil.test/a.txt',filename:'a.txt',size:5},{url:'https://cdn.discordapp.com/attachments/1/2/n.txt',filename:'n.txt',size:804},
  {url:'https://cdn.discordapp.com/attachments/1/2/big.txt',filename:'big.txt',size:LIMITS.bytes+1},{url:'https://cdn.discordapp.com/attachments/1/2/r.zip',filename:'r.zip',size:5}]});
 assert.deepEqual(fs.map(a=>a.filename),['n.txt','r.zip'],'a .txt under the cap and a .zip; not a foreign host or an oversized .txt');
 assert.equal(noteFiles({attachments:[{url:'https://cdn.discordapp.com/attachments/1/2/z.zip',filename:'z.zip',size:LIMITS.zipBytes+1}]}).length,0);
 const ten=noteFiles({attachments:Array.from({length:12},(_,i)=>({url:'https://cdn.discordapp.com/attachments/1/2/m'+i+'.txt',filename:'m'+i+'.txt',size:9}))});
 assert.equal(ten.length,LIMITS.files);assert.equal(LIMITS.files,10);
});

// A stored (method 0) zip holding the given files, for the zip path.
function storedZip(files){
 const enc=new TextEncoder(),parts=[],central=[];let off=0;
 const u16=n=>[n&255,n>>8&255],u32=n=>[n&255,n>>8&255,n>>16&255,n>>>24&255];
 for(const [name,text] of files){
  const nb=enc.encode(name),data=enc.encode(text);
  const local=[...u32(0x04034b50),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0)];
  central.push([...u32(0x02014b50),...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off),...nb]);
  parts.push(...local,...nb,...data);off+=local.length+nb.length+data.length;
 }
 const cd=central.flat();
 return new Uint8Array([...parts,...cd,...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(cd.length),...u32(off),...u16(0)]);
}

test('savedText and statusText: list, one mission in full, no match, nothing yet',()=>{
 const [e]=parseNotes(FILE);
 assert.match(savedText([e],'0.1.11'),/The Dark Within\*\* \(`act_cosmo_m1_dome_a`\): 3 working, 4 not working/);
 assert.match(statusText([],''),/No mission notes yet/);
 const row=(world,name,at,author='a')=>({world,name,works:JSON.stringify(e.works),broken:JSON.stringify(e.broken),other:'[]',release:'0.1.11',message_url:'https://discord.com/channels/1/2/'+author,posted_at:at});
 const rows=[row('act_cosmo_m1_dome_a','The Dark Within',Date.UTC(2026,11,11)),row('act_cosmo_m1_dome_a','The Dark Within',Date.UTC(2026,11,10),'b'),row('strike_oyster','The Shadow Thief',Date.UTC(2026,11,9))];
 const list=statusText(rows,'');
 assert.match(list,/The Dark Within.*3 working, 4 not · 0\.1\.11 · 2026-12-11 · 2 testers/);
 assert.match(list,/The Shadow Thief/);
 const one=statusText(rows,'dark');
 assert.match(one,/\*\*What works\*\*\n• The mission starts/);assert.match(one,/\*\*What doesn’t work\*\*/);assert.match(one,/2 testers have sent notes/);
 assert.equal(statusText(rows,'STRIKE_OYSTER').startsWith('**The Shadow Thief**'),true);
 assert.match(statusText(rows,'nope'),/No notes for “nope”/);
});

const T0=Date.UTC(2026,11,11,1,10),sf=ms=>String(BigInt(ms-1420070400000)<<22n);
const state=()=>{const m=new Map();return {m,get:async k=>m.get(k)??null,set:async(k,v)=>void m.set(k,String(v))};};
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s});
function db(){
 const rows=new Map(),calls=[];
 return {rows,calls,prepare:sql=>({bind:(...a)=>({sql,a})}),batch:async list=>{for(const {sql,a} of list){calls.push(sql);const k=a[0]+'|'+a[1]+'|'+String(a[2]).toLowerCase(),old=rows.get(k);if(!old||a[8]>=old.posted_at)rows.set(k,{world:a[0],author_id:a[1],name:a[2],works:a[3],broken:a[4],other:a[5],release:a[6],message_url:a[7],posted_at:a[8]});}}};
}
function server(messages,files){
 const calls=[];
 const load=async(url,init={})=>{
  const u=new URL(url),method=init.method||'GET',path=u.pathname.replace('/api/v10','');
  calls.push({host:u.host,method,path,body:init.body&&JSON.parse(init.body)});
  if(u.host==='cdn.discordapp.com')return files[u.pathname]!=null?new Response(files[u.pathname]):new Response('gone',{status:404});
  if(path.endsWith('/channels'))return json([{id:'50',name:'tester-chat',type:0},{id:'40',name:'moderation-log',type:0}]);
  if(path.endsWith('/roles'))return json([]);
  if(method==='GET'&&path==='/channels/50/messages')return json(messages);
  if(method==='POST')return json({id:'bot-'+calls.length});
  return json({});
 };
 return {calls,load};
}
const att=(name,size=100)=>({url:'https://cdn.discordapp.com/attachments/50/9/'+name,filename:name,size});
const env=d=>({DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok',DISCORD_AUTOMATION_DRY_RUN:'1',DISCORD_MISSION_NOTES_DRY_RUN:'0',DB:d});

test('mission notes: first run looks back 12 h, saves entries, replies once without pinging; the format only when mentioned; never twice',async()=>{
 clearNamesCache();
 const msgs=[{id:sf(T0-3*3600000),author:{id:'u1'},content:'<@1564403399628423330> my report on a single mission, when launched via the launcher in version 0.1.11, please confirm if this format works',mentions:[{id:'1564403399628423330'}],attachments:[att('notes.txt',804)]},
  {id:sf(T0-2*3600000),author:{id:'u2'},content:'my log',mentions:[],attachments:[att('log.txt')]},
  {id:sf(T0-3600000),author:{id:'u3'},content:'',mentions:[{id:'1564403399628423330'}],attachments:[att('bad.txt')]},
  {id:sf(T0-13*3600000),author:{id:'u4'},content:'',mentions:[],attachments:[att('old.txt')]},
  {id:sf(T0-600000),author:{id:'b',bot:true},content:'',mentions:[],attachments:[att('notes.txt')]}];
 const srv=server(msgs,{'/attachments/50/9/notes.txt':FILE,'/attachments/50/9/log.txt':'just a log','/attachments/50/9/bad.txt':'What works:\n  > no mission block','/attachments/50/9/old.txt':FILE}),s=state(),d=db();
 await missionNotes(env(d),{load:srv.load,state:s,now:T0});
 const replies=srv.calls.filter(c=>c.method==='POST'&&c.path==='/channels/50/messages');
 assert.equal(replies.length,2,'saved reply + format reply; nothing for a plain log, an old file or a bot');
 assert.match(replies[0].body.content,/Mission notes saved.*0\.1\.11[\s\S]*The Dark Within/);
 assert.deepEqual(replies[0].body.allowed_mentions,{parse:[],users:[],replied_user:false});
 assert.equal(replies[0].body.message_reference.message_id,msgs[0].id);
 assert.equal(replies[1].body.content,FORMAT_HELP);
 assert.equal(d.rows.size,1);
 const r=d.rows.get('act_cosmo_m1_dome_a|u1|the dark within');assert.equal(r.release,'0.1.11');assert.equal(JSON.parse(r.broken).length,4);
 assert.match(r.message_url,new RegExp(msgs[0].id+'$'));
 const mod=srv.calls.filter(c=>c.method==='POST'&&c.path==='/channels/40/messages').map(c=>c.body.content);
 assert.equal(mod.length,3);assert.match(mod[0],/act_cosmo_m1_dome_a.*saved/);assert.match(mod[1],/no entry \(no reply\)/);assert.match(mod[2],/format sent/);
 srv.calls.length=0;await missionNotes(env(d),{load:srv.load,state:s,now:T0+300000});
 assert.equal(srv.calls.filter(c=>c.method==='POST').length,0,'never twice');
});

test('mission notes: a .zip of .txt files (in folders) is read file by file in one post',async()=>{
 clearNamesCache();
 const zip=storedZip([['Missions/Moon.txt','[Chamber of Night (act_moon_m5_strength):\n What works:\n > waypoints\n What doesn\'t work:\n > doors]'],
  ['Missions/Mars.txt','[The Garden Spire (act_mars_m6_ai):\n What works:\n > loads]'],['Missions/readme.md','not read'],['Missions/','']]);
 const msgs=[{id:sf(T0-60000),author:{id:'u1'},content:'all my files, 0.1.18',mentions:[],attachments:[att('Missions.zip',zip.length)]}];
 const srv=server(msgs,{'/attachments/50/9/Missions.zip':zip}),s=state(),d=db();
 await missionNotes(env(d),{load:srv.load,state:s,now:T0});
 assert.equal(d.rows.size,2,'both .txt files saved, the .md skipped');
 const reply=srv.calls.find(c=>c.method==='POST'&&c.path==='/channels/50/messages');
 assert.match(reply.body.content,/Chamber of Night[\s\S]*The Garden Spire/);
});

test('mission notes in dry run post and save nothing but advance',async()=>{
 clearNamesCache();
 const msgs=[{id:sf(T0-60000),author:{id:'u1'},content:'',mentions:[],attachments:[att('notes.txt')]}];
 const srv=server(msgs,{'/attachments/50/9/notes.txt':FILE}),s=state(),d=db();
 await missionNotes({...env(d),DISCORD_MISSION_NOTES_DRY_RUN:'1'},{load:srv.load,state:s,now:T0});
 assert.equal(srv.calls.filter(c=>c.method==='POST').length,0);
 assert.equal(d.rows.size,0);
 assert.match(s.m.get('notes:'+msgs[0].id),/act_cosmo_m1_dome_a/);
});

test('each entry keeps the release named on its own heading line', () => {
  const t = '[A (act_cosmo_m1_dome_a) (Last tested on Tester Version 0.1.11):\n What works:\n  > a\n What doesn\'t work:\n  > b]\n\n[B (mission_turing) (Last tested on version 0.1.13)\n What works:\n  > c]';
  const e = parseNotes(t);
  assert.deepEqual(e.map(x => [x.world, x.release, x.other.length]), [['act_cosmo_m1_dome_a', '0.1.11', 0], ['mission_turing', '0.1.13', 0]]);
  const s = savedText(e, '0.1.11');
  assert.match(s, /\*\*Mission notes saved \(automatic\)\*\*\n/);
  assert.match(s, /`mission_turing`\) · 0\.1\.13:/);
});

test('an "Unsure of placement" heading collects other notes', () => {
  const e = parseNotes('[A (mission_turing):\n What works:\n  > a\n What doesn\'t work:\n  > b\n Unsure of placement:\n  > c]');
  assert.deepEqual([e[0].works, e[0].broken, e[0].other], [['a'], ['b'], ['c']]);
});

test('only files that try the notes format get format help', () => {
  assert.equal(looksLikeNotes('[The Warmind (act_cosmo_m2_dome_c):\n What works\n'), true);
  assert.equal(looksLikeNotes('Some mission\n What doesn\'t work:\n  > x'), true);
  assert.equal(looksLikeNotes('Project Tiger Linux launcher 0.2\nrun folder: x\n--- emulator.log: crashes\n[Lib.Kernel] <Warning> (job #0/4) pthread.cpp:1112'), false);
});

test('parseNotes: an unclosed {Universally non-functional: ...} block becomes the all_missions entry, shown under every mission', async () => {
 const {parseNotes,statusText,ALL_WORLD}=await import('../worker/mission-notes.mjs');
 const t='Anything within {} is a category\n\n{Universally non-functional:\n > There are no waypoints\n > No enemies spawn\n\n[The Dark Within (act_cosmo_m1_dome_a):\n What works:\n  > launches\n What doesn\'t work:\n  > gate]';
 const e=parseNotes(t);
 assert.deepEqual(e.map(x=>x.world),['act_cosmo_m1_dome_a',ALL_WORLD]);
 assert.deepEqual(e[1].broken,['There are no waypoints','No enemies spawn']);
 assert.deepEqual(e[0].broken,['gate']);
 const rows=e.map((x,i)=>({world:x.world,name:x.name,works:JSON.stringify(x.works),broken:JSON.stringify(x.broken),other:'[]',release:null,message_url:'u',posted_at:i}));
 assert.match(statusText(rows,'dark'),/Not working in any mission yet\*\*\n• There are no waypoints/);
});

test('parseNotes: a {} block with its own What works / What doesn\'t work headings keeps both lists', async () => {
 const {parseNotes,statusText,ALL_WORLD}=await import('../worker/mission-notes.mjs');
 const t='{Universally applicable:\n What works:\n  > launches\n What doesn\'t work:\n   > no waypoints\n\n[The Dark Within (act_cosmo_m1_dome_a):\n What doesn\'t work:\n  > gate]';
 const u=parseNotes(t).find(x=>x.world===ALL_WORLD);
 assert.deepEqual([u.works,u.broken],[['launches'],['no waypoints']]);
 const rows=parseNotes(t).map((x,i)=>({world:x.world,name:x.name,works:JSON.stringify(x.works),broken:JSON.stringify(x.broken),other:'[]',release:null,message_url:'u',posted_at:i}));
 assert.match(statusText(rows,'dark'),/Works in every mission so far\*\*\n• launches\n\*\*Not working in any mission yet\*\*\n• no waypoints/);
});

test('mission board: one line per mission by destination, All missions first, ids saved as it goes, stale copies swept', async () => {
 const {boardMessages,missionBoard,ALL_WORLD}=await import('../worker/mission-notes.mjs');
 const row=(world,name,at,works=['w'],broken=['b'],other=[])=>({world,name,works:JSON.stringify(works),broken:JSON.stringify(broken),other:JSON.stringify(other),release:'0.1.14',message_url:'u',posted_at:at});
 const rows=[row('act_cosmo_m1_dome_a','The Dark Within',T0,['w'],['b'],['Playability: finishable']),row(ALL_WORLD,'All missions (x)',T0-1),row('act_cosmo_m1_dome_a','the dark within',T0-5,['Older']),row('nowhere_zz','Mystery',T0-2),
  row('quest_bonzo_dlc_01','Fist of Crota',T0-3),row('mission_darksnow','The Coming War',T0-4)];
 const b=boardMessages(rows),all=b.join('\n');
 assert.match(b[0],/^## All missions\n\*\*All missions \(x\)\*\* · 0\.1\.14 · 2026-12-11\n✅ w\n❌ b\n## Earth\n• \*\*Fist of Crota\*\* \(`quest_bonzo_dlc01`\)/);
 assert.match(all,/• \*\*The Dark Within\*\* \(`act_cosmo_m1_dome_a`\) · 0\.1\.14 · 2026-12-11 · ✅ 1 ❌ 1 · finishable · 2 sources/);
 assert.ok(!all.includes('Older'),'newest entry per mission only (same world, name in any case)');
 assert.match(all,/## Mars\n• \*\*The Coming War\*\* \(`mission_darksnow`\)/);
 assert.match(all,/## Other\n• \*\*Mystery\*\*/);assert.match(b.at(-1),/-# Updated .*\/mission-status mission:<name>/);
 clearNamesCache();
 const calls=[],load=async(url,init={})=>{const u=new URL(url),path=u.pathname.replace('/api/v10',''),method=init.method||'GET';calls.push({method,path});
  if(path.endsWith('/channels'))return json([{id:'70',name:'mission-status',type:0}]);if(path.endsWith('/roles'))return json([]);
  if(method==='GET'&&path.endsWith('/70/messages'))return json([{id:'m1',author:{id:'1564403399628423330'}},{id:'stale',author:{id:'1564403399628423330'}},{id:'human',author:{id:'9'}}]);
  if(method==='PATCH'&&path.endsWith('/m1'))return json({id:'m1'});if(method==='PATCH')return json({},404);if(method==='POST')return json({id:'n'+calls.length});return json({});};
 const s=state();await s.set('notes:board',JSON.stringify(['m1','gone','m3','m4','m5','m6']));
 const r=await missionBoard({...env(db()),DISCORD_MISSION_NOTES_DRY_RUN:'0'},{load,state:s,rows});
 assert.equal(r.messages,b.length);
 assert.equal(calls.filter(c=>c.method!=='GET')[0].method+' '+calls.filter(c=>c.method!=='GET')[0].path.split('/').pop(),'PATCH m1');
 assert.ok(calls.some(c=>c.method==='DELETE'&&c.path.endsWith('/m5')));
 assert.ok(calls.some(c=>c.method==='DELETE'&&c.path.endsWith('/stale')),'a stray board copy of its own is swept');
 assert.ok(!calls.some(c=>c.method==='DELETE'&&(c.path.endsWith('/human')||c.path.endsWith('/m1'))));
 assert.equal(JSON.parse(s.m.get('notes:board'))[0],'m1');
});

test('two missions sharing a world id are kept apart on the board and in /mission-status', async () => {
 const {boardMessages, statusText, missionKey} = await import('../worker/mission-notes.mjs');
 const row = (name, at) => ({world: 'act_moon_m3_lowercitadel', name, works: '["loads"]', broken: '[]', other: '[]', release: '0.1.14', message_url: 'u', posted_at: at});
 const rows = [row("The World's Grave", 1), row('The Sword of Crota', 2)];
 assert.notEqual(missionKey(rows[0]), missionKey(rows[1]));
 const board = boardMessages(rows).join('\n');
 assert.match(board, /The World's Grave/);
 assert.match(board, /The Sword of Crota/);
 const list = statusText(rows, '');
 assert.match(list, /The World's Grave/);
 assert.match(list, /The Sword of Crota/);
 assert.match(statusText(rows, 'world'), /The World's Grave/);
});

test('triage seat: PUT saves blocks as "triage-seat" and rebuilds the board; GET lists rows; dry run and bad input save nothing', async () => {
 const {triageNotes,TRIAGE_AUTHOR}=await import('../worker/mission-notes.mjs');
 const d=db();d.prepare=sql=>({bind:(...a)=>({sql,a}),all:async()=>({results:[...d.rows.values()].sort((x,y)=>y.posted_at-x.posted_at)})});
 clearNamesCache();
 const calls=[],load=async(url,init={})=>{const u=new URL(url),path=u.pathname.replace('/api/v10',''),method=init.method||'GET';calls.push({method,path,body:init.body&&JSON.parse(init.body)});
  if(path.endsWith('/channels'))return json([{id:'70',name:'mission-status',type:0}]);if(path.endsWith('/roles'))return json([]);
  if(method==='POST')return json({id:'n'+calls.length});return json({});};
 const req=(method,body)=>new Request('https://x/api/internal/mission-notes',{method,body:body&&JSON.stringify(body)});
 const text='[Shrine of Oryx (act_moon_m6_reactor):\n What works:\n  > objectives and waypoints up to ASSASSINATE THE BARON\n What doesn\'t work:\n  > doors do not open\n  > no enemies]';
 const live={...env(d),DISCORD_MISSION_NOTES_DRY_RUN:'0'};
 const r=await triageNotes(req('PUT',{text,release:'0.1.17',url:'https://discord.com/channels/1/2/3'}),live,{load,state:state(),now:T0});
 assert.equal(r.ok,true);assert.deepEqual(r.entries,['act_moon_m6_reactor']);
 const row=[...d.rows.values()][0];
 assert.equal(row.author_id,TRIAGE_AUTHOR);assert.equal(row.release,'0.1.17');assert.equal(row.message_url,'https://discord.com/channels/1/2/3');
 assert.deepEqual(JSON.parse(row.broken),['doors do not open','no enemies']);
 const post=calls.find(c=>c.method==='POST'&&c.path==='/channels/70/messages');
 assert.match(post.body.content,/Shrine of Oryx/);assert.deepEqual(post.body.allowed_mentions,{parse:[]});
 const g=await triageNotes(req('GET'),live,{load});
 assert.equal(g.rows.length,1);assert.equal(g.rows[0].name,'Shrine of Oryx');
 const bad=await triageNotes(req('PUT',{text:'no blocks here',url:'https://evil.example'}),live,{load,state:state()});
 assert.deepEqual(bad,{ok:false,error:'no_entries'});
 const d2=db(),dry=await triageNotes(req('PUT',{text}),{...env(d2),DISCORD_MISSION_NOTES_DRY_RUN:'1'},{load,state:state()});
 assert.equal(dry.dry,true);assert.equal(d2.rows.size,0);
 const other=await triageNotes(req('PUT',{text,url:'https://evil.example/x'}),live,{load,state:state(),now:T0+1});
 assert.equal(other.ok,true);assert.equal([...d.rows.values()][0].message_url,'https://d1reimagined.com','only discord/site links are kept');
});

test('triage seat url: d1reimagined.com is matched as a whole host, not a prefix', async () => {
 const {triageNotes}=await import('../worker/mission-notes.mjs');
 const d=db();d.prepare=sql=>({bind:(...a)=>({sql,a}),all:async()=>({results:[...d.rows.values()]})});
 clearNamesCache();
 const load=async(url,init={})=>{const p=new URL(url).pathname;if(p.endsWith('/channels'))return json([]);if(p.endsWith('/roles'))return json([]);return json({});};
 const put=url=>triageNotes(new Request('https://x/api/internal/mission-notes',{method:'PUT',body:JSON.stringify({text:'[Restoration (act_cosmo_m0_5_hangar):\n What works:\n  > x]',url})}),{...env(d),DISCORD_MISSION_NOTES_DRY_RUN:'0'},{load,state:state(),now:T0});
 await put('https://d1reimagined.com.evil.example/x');assert.equal([...d.rows.values()][0].message_url,'https://d1reimagined.com');
 await put('https://d1reimagined.com/missions');assert.equal([...d.rows.values()][0].message_url,'https://d1reimagined.com/missions');
});

test('13 Dec formats: [Name] (world_id), a stray } inside the {} section, and one {} entry per post',()=>{
 const [e]=parseNotes('[The Iron Tomb] (mission_mutt) (last tested on Tester Version 0.1.17 on 2026-12-13)\r\nPlayability: Unplayable\r\n What works:\r\n  > same\r\n What doesn\'t work:\r\n  > immune enemies\r\n]');
 assert.equal(e.name,'The Iron Tomb');assert.equal(e.world,'mission_mutt');assert.equal(e.release,'0.1.17');assert.deepEqual(e.broken,['immune enemies']);
 const [u]=parseNotes('{Universally applicable:\n What works:\n  > a\n What doesn\'t work:\n   > b (expected)}\n   > c\n   > d}');
 assert.equal(u.world,ALL_WORLD);assert.deepEqual(u.broken,['b (expected)','c','d'],'lines after a stray } are kept');
 const both=parseNotes('{Universally applicable:\n What works:\n > old}\n[Strike (strike_x):\n What works:\n > s]');
 assert.deepEqual(both.map(x=>x.world),['strike_x',ALL_WORLD]);assert.deepEqual(both[1].works,['old'],'the {} section stops at the next mission heading');
 const solo={world:ALL_WORLD,name:'All missions (u)',works:['new']},list=[both[1],{world:'m1'},solo,{world:'m2'}];
 assert.deepEqual(oneUniversal(list,solo).map(x=>x.works?.[0]||x.world),['m1','new','m2'],'the dedicated {} file wins');
 assert.deepEqual(oneUniversal([both[1],{world:'m1'}]).length,2);
 assert.equal(parseNotes('see [the docs](https://example.com/x) for more').length,0,'a markdown link is not a mission');
});

// ---- long notes are split into parts, never cut (13 Dec: the Fist of Crota note ended mid-sentence at 2000 characters)
import {splitMessage,statusParts,PART_MAX} from '../worker/mission-notes.mjs';
const rowOf2=(over={})=>({world:'act_moon_m3_fist',name:'Fist of Crota',works:'[]',broken:'[]',other:'[]',release:'0.1.14',message_url:'https://discord.com/channels/1/2/3',posted_at:Date.UTC(2026,11,13),...over});
const bullets=(n,len,tag)=>JSON.stringify(Array.from({length:n},(_,i)=>`${tag}${i} `+'word '.repeat(Math.ceil(len/5)).slice(0,len-8)));
const norm=s=>s.replace(/\s+/g,' ').trim();

test('splitMessage: a short text stays one unnumbered part; the exact limit is one part, one over is two',()=>{
 assert.deepEqual(splitMessage('**T**',[['**A**','• x']]),['**T**\n**A**\n• x']);
 const fill=n=>'x'.repeat(n);
 const exact=1900-'**T**\n'.length;
 assert.equal(splitMessage('**T**',[[fill(exact)]]).length,1);
 assert.equal(splitMessage('**T**',[[fill(exact)]])[0].length,1900);
 const over=splitMessage('**T**',[['**A**','• '+fill(exact-4),'• '+fill(10)]]);
 assert.equal(over.length,2);
 assert.ok(over.every(p=>p.length<=1900));
});

test('splitMessage: 2000+ and 4000+ character notes split on sections then bullets, numbered, nothing lost',()=>{
 for(const [n,min] of [[14,2000],[30,4000]]){
  const blocks=[['**What works**',...Array.from({length:n},(_,i)=>'• works item '+i+' '+'a'.repeat(120))],['**What doesn’t work**',...Array.from({length:n},(_,i)=>'• broken item '+i+' '+'b'.repeat(120))],['**Other notes**','• o'],['-# From a tester\'s notes: <https://x/y>']];
  const original=['**Title** · 2026-12-13',...blocks.flat()].join('\n');
  assert.ok(original.length>min);
  const parts=splitMessage('**Title** · 2026-12-13',blocks);
  assert.ok(parts.length>=2);
  parts.forEach((p,i)=>{assert.ok(p.length<=PART_MAX,'part '+i+' is '+p.length);assert.ok(p.startsWith(`**Title** · 2026-12-13 (${i+1}/${parts.length})\n`));});
  // no bullet is cut: every bullet line of the original appears whole in exactly one part
  const lines=parts.flatMap(p=>p.split('\n').slice(1));
  for(const l of blocks.flat())assert.equal(lines.filter(x=>x===l).length,1,l.slice(0,30));
  // continued sections repeat their heading
  const heads=lines.filter(l=>l.startsWith('**')&&l.includes('(continued)'));
  for(const h of heads)assert.match(h,/^\*\*(What works|What doesn’t work)\*\* \(continued\)$/);
  assert.equal(norm(lines.filter(l=>!l.includes('(continued)')).join(' ')),norm(blocks.flat().join(' ')));
 }
});

test('splitMessage: a section starts a new part when it fits there whole, instead of being broken',()=>{
 const a=['**What works**',...Array.from({length:12},(_,i)=>'• '+i+'a'.repeat(120))];
 const b=['**What doesn’t work**',...Array.from({length:8},(_,i)=>'• '+i+'b'.repeat(120))];
 const parts=splitMessage('**T**',[a,b]);
 assert.equal(parts.length,2);
 assert.ok(parts[0].includes('**What works**')&&!parts[0].includes('doesn’t'));
 assert.ok(parts[1].startsWith('**T** (2/2)\n**What doesn’t work**'));
});

test('splitMessage: one bullet over the limit breaks on word boundaries and loses no words',()=>{
 const words=Array.from({length:1000},(_,i)=>'w'+i);
 const long='• '+words.join(' ');
 assert.ok(long.length>4000);
 const parts=splitMessage('**T**',[['**What works**',long,'• after']]);
 assert.ok(parts.length>=3);
 parts.forEach(p=>assert.ok(p.length<=1900));
 const got=parts.flatMap(p=>p.split('\n').slice(1)).filter(l=>!/\(continued\)$/.test(l)&&l!=='**What works**').join(' ').split(/\s+/).filter(w=>w&&w!=='•');
 assert.deepEqual(got,[...words,'after']);
 // no word is ever cut in two
 for(const w of got)assert.match(w,/^(w\d+|after)$/);
 // a word with no spaces at all is hard-cut but still fits
 const solid=splitMessage('**T**',[['• '+'z'.repeat(5000)]]);
 solid.forEach(p=>assert.ok(p.length<=1900));
 assert.equal(solid.map(p=>p.split('\n').slice(1).join('')).join('').replace('• ','').length,5000);
});

test('splitMessage: more than six parts are capped at six with a notice, all within the limit',()=>{
 const parts=splitMessage('**T**',[['**A**',...Array.from({length:200},(_,i)=>'• '+i+' '+'c'.repeat(200))]]);
 assert.equal(parts.length,6);
 parts.forEach(p=>assert.ok(p.length<=1900));
 assert.match(parts[5],/The rest is cut/);
});

test('statusParts: a mission whose notes are over 2000 characters shows complete across parts, shared block included',()=>{
 const uni={world:ALL_WORLD,name:'All missions (x)',works:bullets(12,150,'U'),broken:bullets(6,150,'N'),other:'[]',release:null,message_url:'u',posted_at:1};
 const one=rowOf2({works:bullets(8,200,'W'),broken:bullets(8,200,'B'),other:bullets(3,200,'O')});
 const rows=[one,uni];
 const full=statusText(rows,'fist');
 assert.ok(full.length>2000);
 const parts=statusParts(rows,'fist');
 assert.ok(parts.length>=2);
 parts.forEach((p,i)=>{assert.ok(p.length<=PART_MAX);assert.ok(p.startsWith(`**Fist of Crota** (\`act_moon_m3_fist\`) · 0.1.14 · 2026-12-13 (${i+1}/${parts.length})\n`));});
 const got=parts.flatMap(p=>p.split('\n').slice(1)).filter(l=>!l.endsWith('(continued)'));
 const want=full.split('\n').slice(1);
 assert.deepEqual(got,want,'every line of the full answer, in order, exactly once');
 assert.ok(got.some(l=>l==='**Works in every mission so far**'));
 assert.ok(got.some(l=>l.startsWith('• U11 ')),'the last shared item is not cut');
 assert.ok(got.some(l=>l.startsWith('-# From a tester')),'the source line is kept');
});

test('statusParts: a short answer and the list stay one message; a very long list is split too',()=>{
 assert.equal(statusParts([rowOf2({works:'["a"]'})],'fist').length,1);
 assert.equal(statusParts([],'').length,1);
 const many=Array.from({length:40},(_,i)=>rowOf2({world:'w_'+i+'_abc',name:'Mission with a fairly long name number '+i,posted_at:i+1}));
 const parts=statusParts(many,'');
 parts.forEach(p=>assert.ok(p.length<=PART_MAX));
 assert.match(parts.join('\n'),/…and 15 more/);
});
