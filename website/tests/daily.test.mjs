// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {londonDay} from '../worker/validation.mjs';

test('daily boundaries follow UK daylight saving time',()=>{
 assert.equal(londonDay('2026-10-06T23:30:00Z'),'2026-10-07');
 assert.equal(londonDay('2026-12-06T23:30:00Z'),'2026-12-06');
});
test('concurrent daily releases are atomic; retries and existing article updates remain safe',async t=>{
 const secret=randomBytes(32).toString('hex'),modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret},serviceBindings:{ASSETS:async()=>new Response('<html><head></head><body><main id="main"></main></body></html>',{headers:{'Content-Type':'text/html'}})}}));t.after(()=>mf.dispose());const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
 const sample=id=>({id,slug:id,title:'Development report '+id,summary:'Technical context for '+id+'.',article:[{type:'paragraph',text:'Technical detail.'}],published_at:new Date().toISOString()});
 const send=(body,key)=>mf.dispatchFetch('https://d1reimagined.com/api/internal/devblogs',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(body)});
 const bodies=[sample('first-update'),sample('second-update')],keys=['daily-first-key-12345','daily-second-key-12345'];
 const replies=await Promise.all(bodies.map((body,i)=>send(body,keys[i])));
 assert.deepEqual(replies.map(r=>r.status).sort(),[201,429]);const winner=replies.findIndex(r=>r.status===201),loser=1-winner;
 assert.equal((await replies[loser].json()).error,'daily_update_limit');
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM records').first()).n,1);
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM deliveries').first()).n,1);
 assert.equal((await send(bodies[winner],keys[winner])).status,200);
 const updated={...bodies[winner],youtube_id:'abcdefghijk'};
 assert.equal((await send(updated,'daily-video-attachment-key')).status,201);
 const publicData=await (await mf.dispatchFetch('https://d1reimagined.com/api/public/content')).json();
 assert.equal(publicData.devblogs.length,1);
 assert.equal(publicData.devblogs[0].youtube_id,'abcdefghijk');
 assert.equal(publicData.devblogs[0].title,'Development report '+bodies[winner].id);
 assert.equal((await send({...bodies[loser],published_at:'2020-01-01T00:00:00.000Z'},'backdated-bypass-key-123')).status,429);
});
test('a new Dev Blog is pinged to IndexNow once, and the key file is served',async t=>{
 const secret=randomBytes(32).toString('hex'),key='0123456789abcdef0123456789abcdef',pings=[],modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret,INDEXNOW_KEY:key},outboundService:async request=>{pings.push({url:request.url,body:await request.json()});return new Response(null,{status:202});},serviceBindings:{ASSETS:async()=>new Response('',{status:404})}}));t.after(()=>mf.dispose());const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
 const body={id:'indexed-update',slug:'indexed-update',title:'Development report',summary:'Technical context.',article:[{type:'paragraph',text:'Technical detail.'}],published_at:new Date().toISOString()};
 const send=(value,idempotency)=>mf.dispatchFetch('https://d1reimagined.com/api/internal/devblogs',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json','Idempotency-Key':idempotency},body:JSON.stringify(value)});
 assert.equal((await send(body,'indexnow-first-key-123')).status,201);
 assert.equal((await send({...body,youtube_id:'abcdefghijk'},'indexnow-video-key-123')).status,201);
 assert.equal(pings.length,1);assert.equal(pings[0].url,'https://api.indexnow.org/indexnow');
 assert.equal(pings[0].body.key,key);assert.equal(pings[0].body.keyLocation,'https://d1reimagined.com/'+key+'.txt');
 assert.match(pings[0].body.urlList[0],/^https:\/\/d1reimagined\.com\/devblogs\/preservation-journal-\d{4}-\d{2}-\d{2}-\d{4}$/);
 assert.ok((await (await mf.dispatchFetch('https://d1reimagined.com/api/public/content')).json()).devblogs.some(b=>pings[0].body.urlList[0].endsWith('/devblogs/'+b.slug)));
 const file=await mf.dispatchFetch('https://d1reimagined.com/'+key+'.txt');assert.equal(file.status,200);assert.equal(await file.text(),key);
});
test('the video release opens one next-episode poll in #polls, never pinging',async t=>{
 const secret=randomBytes(32).toString('hex'),posts=[],modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const hook='https://discord.com/api/webhooks/100000000000000001/test-token',updates='https://discord.com/api/webhooks/100000000000000002/updates-token';
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret,DISCORD_POLLS_WEBHOOK:hook,DISCORD_DEVBLOG_WEBHOOK:updates},outboundService:async request=>{posts.push({url:request.url,body:await request.json()});return new Response(null,{status:204});},serviceBindings:{ASSETS:async()=>new Response('',{status:404})}}));t.after(()=>mf.dispose());const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
 const body={id:'poll-update',slug:'poll-update',title:'Into the Divide',summary:'Technical context.',article:[{type:'paragraph',text:'Technical detail.'}],published_at:new Date().toISOString(),next_poll:['The first full Fallen fight','Reaching Find the Ship']};
 const send=(value,idempotency)=>mf.dispatchFetch('https://d1reimagined.com/api/internal/devblogs',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json','Idempotency-Key':idempotency},body:JSON.stringify(value)});
 assert.equal((await send(body,'poll-article-key-1234')).status,201);assert.deepEqual(posts.map(p=>p.url),[updates]);posts.length=0;
 assert.equal((await send({...body,youtube_id:'abcdefghijk'},'poll-video-key-12345')).status,201);
 assert.equal((await send({...body,youtube_id:'abcdefghijk',summary:'Edited.'},'poll-edit-key-123456')).status,201);
 assert.deepEqual(posts.map(p=>p.url),[updates,hook]);assert.ok(posts[0].body.content.startsWith('**New video: Into the Divide**'));
 const {poll,allowed_mentions,content}=posts[1].body;
 assert.deepEqual(allowed_mentions,{parse:[]});assert.ok(content.includes('(<https://youtu.be/abcdefghijk>)'),'the video is linked without an embed');assert.ok(!/(^|[^<])https:\/\//.test(content),'no link in #polls unfurls into a Dev Blog announcement');assert.equal(posts[1].body.avatar_url,'https://d1reimagined.com/apple-touch-icon.png');
 assert.deepEqual(poll.answers.map(a=>a.poll_media.text),body.next_poll);assert.equal(poll.duration,168);
 assert.equal((await send({...body,id:'bad',slug:'bad',next_poll:['x'.repeat(56),'ok']},'poll-bad-key-1234567')).status,400);
});
