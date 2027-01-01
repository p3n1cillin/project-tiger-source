// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';

test('llms.txt and the sitemap describe the project, and old Dev Blog links lead to progress',async t=>{
 const secret=randomBytes(32).toString('hex'),modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret},serviceBindings:{ASSETS:async()=>new Response('',{status:404})}}));t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
 const body={id:'divide',slug:'divide',title:'Into the Divide & beyond',summary:'The Fallen arrive in the Divide.',article:[{type:'paragraph',text:'Detail.'}],published_at:new Date().toISOString(),youtube_id:'cxjuiDij7ng',mission_step:'fight-through-the-fallen'};
 assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/devblogs',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json','Idempotency-Key':'ai-discovery-key-123'},body:JSON.stringify(body)})).status,201);
 const llms=await mf.dispatchFetch('https://d1reimagined.com/llms.txt');
 assert.equal(llms.status,200);assert.match(llms.headers.get('content-type'),/^text\/plain/);
 const text=await llms.text();
 assert.ok(text.startsWith('# Project Tiger\n\n> '));assert.match(text,/Current progress: (\d+ of \d+ activities work in game|see the progress page)/);
 assert.ok(!text.includes('/devblogs')&&!text.includes('feed.xml'));assert.ok(text.includes('/roadmap'));
 assert.ok(text.includes('Not affiliated with or endorsed by Bungie'));
 const sitemap=await (await mf.dispatchFetch('https://d1reimagined.com/sitemap.xml')).text();
 assert.ok(sitemap.includes('xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"'));
 assert.ok(!sitemap.includes('/devblogs')&&!sitemap.includes('<video:video>'));
 const latest=await mf.dispatchFetch('https://d1reimagined.com/latest?ref=github',{redirect:'manual'});
 assert.equal(latest.status,301);assert.equal(latest.headers.get('location'),'/progress');
 const picture=await mf.dispatchFetch('https://d1reimagined.com/latest/thumbnail',{redirect:'manual'});
 assert.equal(picture.status,302);assert.equal(picture.headers.get('location'),'https://d1reimagined.com/assets/project-tiger-mark-1024.png','no picture yet: the logo');
 const mission=await (await mf.dispatchFetch('https://d1reimagined.com/badge/mission.json')).json();
 assert.equal(mission.schemaVersion,1);assert.match(mission.message,/^(\d+ of \d+ activities|updating)$/);assert.equal(mission.label,'In game');
 assert.equal(mission.message,'updating','no register counts stored yet');
 await db.prepare("INSERT INTO automation_state(key,value,updated_at) VALUES('ms:counts',?,?)").bind(JSON.stringify({works:32,total:653}),'x').run();
 const m2=await (await mf.dispatchFetch('https://d1reimagined.com/badge/mission.json?x=1')).json();
 assert.equal(m2.message,'32 of 653 activities');assert.equal(m2.color,'3fb950');
 const badge=await (await mf.dispatchFetch('https://d1reimagined.com/badge/latest.json')).json();
 assert.equal((await (await mf.dispatchFetch('https://d1reimagined.com/badge/youtube.json')).json()).message,'subscribe','no growth record yet');
 await db.prepare("INSERT INTO growth_daily(day,youtube_subscribers,discord_members,updated_at) VALUES('2026-10-29',63,28,'x')").run();
 assert.equal((await (await mf.dispatchFetch('https://d1reimagined.com/badge/youtube.json')).json()).message,'63 subscribers');assert.equal((await (await mf.dispatchFetch('https://d1reimagined.com/badge/discord.json')).json()).message,'28 members');
 assert.match(badge.message,/^\d{1,2} [A-Z][a-z]{2,3} 20\d\d$/);
});

test('FAQ structured data matches the questions on the homepage and the emulation page',async()=>{
 for(const page of ['../public/index.html','../public/emulation/index.html']){
  const html=await readFile(new URL(page,import.meta.url),'utf8');
  const block=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1])).find(d=>d['@type']==='FAQPage');
  assert.ok(block,page+' has FAQPage data');
  const questions=[...html.matchAll(/<details><summary><h3>([\s\S]*?)<\/h3>/g)].map(m=>m[1].replace(/&#39;|&rsquo;/g,"'"));
  assert.deepEqual(block.mainEntity.map(q=>q.name.replace(/’/g,"'")),questions.map(q=>q.replace(/’/g,"'")));
  for(const q of block.mainEntity)assert.ok(q.acceptedAnswer.text.length>20&&!q.acceptedAnswer.text.includes('<'));
 }
});

test('each language page declares its language and links every other version, and the homepage links back',async()=>{
 const {languages}=await import('../scripts/localized.mjs');
 const home=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 for(const l of languages){
  const html=await readFile(new URL(`../public${l.path}/index.html`,import.meta.url),'utf8');
  assert.ok(html.startsWith(`<!doctype html><html lang="${l.code}">`));
  assert.ok(html.includes(`<link rel="canonical" href="https://d1reimagined.com${l.path}">`));
  for(const o of languages)assert.ok(html.includes(`hreflang="${o.code}" href="https://d1reimagined.com${o.path}"`),l.code+' links '+o.code);
  assert.ok(html.includes('hreflang="x-default" href="https://d1reimagined.com/"'));
  assert.ok(home.includes(`hreflang="${l.code}" href="https://d1reimagined.com${l.path}"`));
  assert.ok(html.includes('sub_confirmation=1')&&html.includes('Bungie'),'subscribe link and the non-affiliation statement');
  assert.ok(!/\{(youtube|discord|github)\}/.test(html),'every placeholder filled');
 }
});

test('feed items carry the picture, topics and video link',async()=>{
 const {discovery}=await import('../worker/discovery.mjs');
 const blog={payload:JSON.stringify({id:'v',slug:'v',title:'Into the Divide',summary:'The Fallen arrive.',article:[{type:'paragraph',text:'Text.'}],youtube_id:'cxjuiDij7ng',thumbnail:'/media/'+'b'.repeat(64)+'.webp',tags:['Cosmodrome'],published_at:'2026-10-27T18:57:00Z'}),updated_at:'2026-10-27T18:57:00Z'};
 const env={DB:{prepare:()=>({all:async()=>({results:[blog]})})}};
 const xml=await (await discovery(new Request('https://d1reimagined.com/feed.xml'),env)).text();
 assert.ok(xml.includes('xmlns:media="http://search.yahoo.com/mrss/"'));
 assert.ok(xml.includes(`<media:thumbnail url="https://d1reimagined.com/media/${'b'.repeat(64)}.webp"/>`));
 assert.ok(xml.includes('<category>Cosmodrome</category>'));
 assert.ok(xml.includes('The Fallen arrive. Watch the video: https://youtu.be/cxjuiDij7ng'));
});


test('the press kit shows the newest milestone and downloadable press images',async()=>{
 const {pressLatest}=await import('../worker/discovery.mjs');
 const shot=n=>({src:`/media/devblogs/a/${n}.webp`,alt:'Shot '+n});
 const items=[
  {slug:'newest',title:'Routine update',published_at:'2026-10-30T20:00:00Z',screenshots:[shot(1)]},
  {slug:'milestone',title:'The first mission plays to the end',milestone:'A Guardian Rises plays to its end for the first time',youtube_id:'AbCdEfGhIjK',published_at:'2026-10-29T21:30:00Z',screenshots:[2,3,4,5,6,7].map(shot)},
 ];
 const html=pressLatest(items);
 assert.ok(html.includes('<strong>A Guardian Rises plays to its end for the first time</strong>'));
 assert.ok(html.includes('href="/devblogs/milestone"')&&html.includes('watch?v=AbCdEfGhIjK'));
 assert.equal((html.match(/ download>Download<\/a>/g)||[]).length,6);
 assert.ok(html.includes('/media/devblogs/a/1.webp')&&!html.includes('/media/devblogs/a/7.webp'));
 assert.equal(pressLatest([]),'');
});
