// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {blueskyRecord,mastodonStatus,shortPost,milestones,celebrate} from '../worker/social.mjs';

test('Bluesky hashtags point at the right bytes, even after non-ASCII text, and posts stay within the limits',()=>{
 const post={...shortPost({id:'S_6oGoRlgcY',title:'Into the Divide — the Fallen arrive'}),summary:'x'.repeat(400)};
 const record=blueskyRecord(post);
 assert.ok([...record.text].length<=300);
 const bytes=new TextEncoder().encode(record.text);
 for(const facet of record.facets)assert.equal(new TextDecoder().decode(bytes.slice(facet.index.byteStart,facet.index.byteEnd)),'#'+facet.features[0].tag);
 assert.equal(record.embed.external.uri,'https://youtube.com/shorts/S_6oGoRlgcY');
 const status=mastodonStatus(post);
 assert.ok([...status].length<=500);assert.ok(status.includes('https://youtube.com/shorts/S_6oGoRlgcY'));assert.ok(status.endsWith('#Shorts'));
});

async function site(t,bindings){
 const calls=[];
 const secret=randomBytes(32).toString('hex'),modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret,...bindings},
  outboundService:async request=>{
   const url=new URL(request.url);calls.push({url:url.origin+url.pathname,body:request.method==='POST'&&request.headers.get('content-type')==='application/json'?await request.json():null,auth:request.headers.get('authorization')});
   if(url.pathname.endsWith('createSession'))return Response.json({accessJwt:'jwt',did:'did:plc:test'});
   if(url.hostname==='i.ytimg.com')return new Response(new Uint8Array([255,216,255]),{headers:{'Content-Type':'image/jpeg'}});
   if(url.pathname.endsWith('uploadBlob'))return Response.json({blob:{$type:'blob',ref:{$link:'bafy'},mimeType:'image/jpeg',size:3}});
   return Response.json({});
  },serviceBindings:{ASSETS:async()=>new Response('',{status:404})}}));t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
 const send=(value,key)=>mf.dispatchFetch('https://d1reimagined.com/api/internal/devblogs',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(value)});
 return {calls,send};
}
const body={id:'social-update',slug:'social-update',title:'Into the Divide',summary:'The Fallen arrive in the Divide.',article:[{type:'paragraph',text:'Technical detail.'}],published_at:new Date().toISOString()};

test('a new Dev Blog and its video are shared once to each connected network',async t=>{
 const {calls,send}=await site(t,{BLUESKY_HANDLE:'d1reimagined.bsky.social',BLUESKY_APP_PASSWORD:'app-pass',MASTODON_INSTANCE:'https://mastodon.example',MASTODON_TOKEN:'token'});
 assert.equal((await send(body,'social-article-key-1')).status,201);
 const posts=calls.filter(c=>c.url.endsWith('createRecord')),toots=calls.filter(c=>c.url.endsWith('/api/v1/statuses'));
 assert.equal(posts.length,1);assert.equal(toots.length,1);
 assert.ok(posts[0].body.record.text.startsWith('New Dev Blog: Into the Divide'));assert.match(posts[0].body.record.embed.external.uri,/^https:\/\/d1reimagined\.com\/devblogs\/preservation-journal-[\d-]+$/);
 assert.equal(posts[0].auth,'Bearer jwt');assert.equal(toots[0].auth,'Bearer token');assert.ok(toots[0].body.status.includes(posts[0].body.record.embed.external.uri));
 assert.equal((await send({...body,summary:'Edited.'},'social-edit-key-12345')).status,201);
 assert.equal(calls.filter(c=>c.url.endsWith('createRecord')).length,1,'an edit is not news');
 assert.equal((await send({...body,youtube_id:'abcdefghijk'},'social-video-key-1234')).status,201);
 const video=calls.filter(c=>c.url.endsWith('createRecord')).at(-1).body.record;
 assert.ok(video.text.startsWith('New video: Into the Divide'));assert.equal(video.embed.external.uri,'https://youtu.be/abcdefghijk');assert.equal(video.embed.external.thumb.ref.$link,'bafy');
 assert.equal(calls.filter(c=>c.url.endsWith('/api/v1/statuses')).length,2);
});

test('nothing is sent to a network until its secrets are set',async t=>{
 const {calls,send}=await site(t,{});
 assert.equal((await send(body,'social-quiet-key-123')).status,201);
 assert.deepEqual(calls,[]);
});

test('milestones post once, only the highest step reached, and retry when Discord fails',async()=>{
 const keys=new Set();
 const db={prepare:sql=>({bind:(...v)=>({first:async()=>keys.has(v[0])?{1:1}:null,run:async()=>{keys.add(v[0]);},key:v[0]})}),batch:async list=>{for(const s of list)keys.add(s.key);}};
 const env={DB:db},posts=[];let ok=false;
 const discord=async payload=>{posts.push(payload);return {sent:ok};};
 const growth={videos:[{id:'AAAAAAAAAAA',title:'The starter rifle',short:true,views:2600},{id:'BBBBBBBBBBB',title:'Dev Blog #4',short:false,views:29}],subscribers:63};
 assert.deepEqual(milestones(growth).map(m=>m.post.key),['milestone:video:AAAAAAAAAAA:2500']);
 assert.equal(await celebrate(env,growth,discord),0);assert.equal(keys.size,0,'a failed post is tried again next hour');
 ok=true;assert.equal(await celebrate(env,growth,discord),1);
 assert.ok(posts.at(-1).content.includes('2,500 views'));assert.ok(posts.at(-1).content.includes('https://youtube.com/shorts/AAAAAAAAAAA'));assert.deepEqual(posts.at(-1).allowed_mentions,{parse:[]});
 assert.ok(keys.has('milestone:video:AAAAAAAAAAA:1000'),'lower steps are marked too, so they never post later');
 assert.equal(await celebrate(env,growth,discord),0);
 assert.equal(await celebrate(env,{...growth,subscribers:101},discord),1);assert.ok(posts.at(-1).content.includes('100 subscribers'));
});
