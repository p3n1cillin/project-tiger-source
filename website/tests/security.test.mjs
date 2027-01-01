// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {validate,cleanWebP,readLimited} from '../worker/validation.mjs';
import {receive} from '../worker/mail.mjs';
import {SITE} from '../scripts/site-config.mjs';
import {links} from '../worker/discovery.mjs';
import {devBlogAnnouncement,milestoneAnnouncement,weeklyDigest,discordWebhook,webhookUrl} from '../worker/audience.mjs';
import {missionTracker,missionTeaser,missionSteps,countsLine,kindsLine} from '../worker/mission.mjs';
import {visitSource} from '../worker/referrals.mjs';
const sample=()=>({id:'restoration-journal',slug:'restoration-journal',title:'Restoration journal',summary:'Technical progress from the project.',published_at:'2026-10-05T12:00:00Z',article:[{type:'paragraph',text:'Development notes.'}],tags:['Restoration'],youtube_id:'abcdefghijk'});
test('reject private paths, email, internal addresses and unknown payload fields',()=>{
 for(const summary of ['C:\\Users\\%USERNAME%\\private','contact@example.test','http://192.168.1.1/share'])assert.throws(()=>validate('devblogs',{...sample(),summary}));
 assert.throws(()=>validate('devblogs',{...sample(),nas_path:'private'}));
 assert.throws(()=>validate('devblogs',{...sample(),thumbnail:'https://example.test/image.jpg'}));
 assert.throws(()=>validate('devblogs',{...sample(),article:[{type:'html',text:'unsafe'}]}));
 assert.equal(validate('devblogs',sample()).title,'Restoration journal');
 assert.throws(()=>validate('devblogs',{...sample(),published_at:'2026-02-30T12:00:00Z'}));
 assert.throws(()=>validate('member-files',{id:'patch',title:'Patch',summary:'Retired kind',filename:'a.txt',content:'x',owned_project_work:true}));
});
test('enforce streaming body limits without trusting the content-length header',async()=>{
 await assert.rejects(readLimited(new Request('https://example.test/',{method:'POST',body:'x'.repeat(120)}),100));
});
test('accept clean image and reject metadata, malformed chunks and excessive dimensions',async()=>{
 const bytes=new Uint8Array(await readFile(new URL('./fixtures/synthetic-1920.webp',import.meta.url)));assert.equal(cleanWebP(bytes).width,1920);
 const corrupted=bytes.slice();corrupted[12]=69;corrupted[13]=88;corrupted[14]=73;corrupted[15]=70;assert.throws(()=>cleanWebP(corrupted));assert.throws(()=>cleanWebP(new Uint8Array([1,2,3])));
});
test('real database: auth, atomic idempotency, privacy, safe rendering, media and rate limits',async t=>{
 const secret=randomBytes(32).toString('hex');
 const mf=new Miniflare(convertV4MiniflareOptions({modules:[...await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})))],scriptPath:fileURLToPath(new URL('../worker/index.mjs',import.meta.url)),compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret},serviceBindings:{ASSETS:async request=>{const path=new URL(request.url).pathname;return new Response(await readFile(new URL(['/progress/index.html'].includes(path)?'../public/progress/index.html':'../public/404.html',import.meta.url),'utf8'),{status:['/progress/index.html'].includes(path)?200:404,headers:{'Content-Type':'text/html'}});}}}));
 t.after(()=>mf.dispose());const db=await mf.getD1Database('DB');const schema=(await readFile(new URL('../migrations/0001_content.sql',import.meta.url),'utf8'))+(await readFile(new URL('../migrations/0002_mail.sql',import.meta.url),'utf8'))+(await readFile(new URL('../migrations/0006_daily_editions.sql',import.meta.url),'utf8'))+(await readFile(new URL('../migrations/0008_public_aliases.sql',import.meta.url),'utf8'))+(await readFile(new URL('../migrations/0010_referrals.sql',import.meta.url),'utf8'));for(const sql of schema.split(';').filter(s=>s.trim()))await db.prepare(sql).run();
 const send=(kind,body,key=randomBytes(12).toString('hex'),extra={})=>mf.dispatchFetch('https://d1reimagined.com/api/internal/'+kind,{method:'POST',headers:{'Authorization':'Bearer '+secret,'Content-Type':'application/json','Idempotency-Key':key,...extra},body:JSON.stringify(body)});
 await t.test('unconfigured or wrong credentials never write',async()=>{const res=await send('devblogs',sample(),undefined,{Authorization:'Bearer invalid'});assert.equal(res.status,401);assert.ok(res.headers.get('Content-Security-Policy').includes("frame-ancestors 'none'"));assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM records').first()).n,0);});
 await t.test('browser-origin writes are rejected',async()=>assert.equal((await send('devblogs',sample(),undefined,{Origin:'https://d1reimagined.com'})).status,403));
 await t.test('retired member-file uploads are refused',async()=>assert.equal((await send('member-files',{id:'patch',title:'Patch',summary:'Retired',filename:'a.txt',content:'x',owned_project_work:true})).status,404));
 await t.test('safe exact retries and concurrent retries create one record',async()=>{const key=randomBytes(12).toString('hex');const responses=await Promise.all([send('devblogs',sample(),key),send('devblogs',sample(),key)]);assert.ok(responses.every(r=>[200,201].includes(r.status)));assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM records').first()).n,1);assert.equal((await send('devblogs',{...sample(),title:'Changed title'},key)).status,409);});
 await t.test('privacy and unknown fields fail closed',async()=>{assert.equal((await send('devblogs',{...sample(),summary:'contact@example.test'})).status,400);assert.equal((await send('devblogs',{...sample(),source_path:'private'})).status,400);});
 await t.test('Dev Blog records are still accepted, and their retired pages lead to progress',async()=>{const body={...sample(),article:[{type:'paragraph',text:'Development notes.'},{type:'paragraph',text:'<script>alert(1)</script>'}]};assert.equal((await send('devblogs',body)).status,201);const old=await mf.dispatchFetch('https://d1reimagined.com/devblogs/preservation-journal-2026-10-05-1200',{redirect:'manual'});assert.equal(old.status,301);assert.equal(old.headers.get('Location'),'/progress');const content=await (await mf.dispatchFetch('https://d1reimagined.com/api/public/content')).json();assert.deepEqual(Object.keys(content).sort(),['dev-events','devblogs','media','milestones','status']);assert.equal(content.devblogs[0].article.length,2);assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/debug')).status,404);});
 await t.test('retired membership routes redirect to public pages or disappear',async()=>{
  for(const [path,target] of [['/members','/progress'],['/members/devblogs','/progress'],['/members/owner','/progress'],['/members/devblogs/restoration-journal','/progress'],['/devblogs','/progress'],['/devblogs/restoration-journal','/progress'],['/media','/progress'],['/feed.xml','/progress'],['/latest','/progress'],['/sign-in','/community'],['/request-membership','/community']]){const response=await mf.dispatchFetch('https://d1reimagined.com'+path,{redirect:'manual'});assert.equal(response.status,301,path);assert.equal(response.headers.get('Location'),target,path);}
  for(const path of ['/members/api/content','/members/api/invitations','/members/media/'+'a'.repeat(64)+'.webp','/members/files/patch','/api/auth/login','/api/requests','/api/requests/challenge','/api/internal/invitations'])assert.equal((await mf.dispatchFetch('https://d1reimagined.com'+path)).status,[ '/api/internal/invitations'].includes(path)?401:404,path);
  for(const [path,target] of [['/discord',SITE.discordShortLink],['/github',SITE.repoUrl],['/youtube',SITE.youtubeUrl]]){const response=await mf.dispatchFetch('https://d1reimagined.com'+path,{redirect:'manual'});assert.equal(response.status,302,path);assert.equal(response.headers.get('Location'),target,path);}
  assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/discord-announce',{method:'POST',body:'{"slug":"x"}'})).status,401);
  assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/discord-announce',{method:'POST',headers:{Authorization:'Bearer '+secret},body:'{"slug":"preservation-journal-2026-10-05-1200"}'})).status,409);
  assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/discord-announce',{method:'POST',headers:{Authorization:'Bearer '+secret},body:'{"slug":"missing"}'})).status,404);
  assert.ok([404,405].includes((await mf.dispatchFetch('https://d1reimagined.com/api/auth/login',{method:'POST',headers:{Origin:'https://d1reimagined.com','Content-Type':'application/json'},body:'{}'})).status));
  const technical=await mf.dispatchFetch('https://d1reimagined.com/devblogs/restoration-journal',{redirect:'manual'});assert.equal(technical.status,301);assert.equal(technical.headers.get('Location'),'/progress');
 });
 await t.test('the retired archive search leads to progress',async()=>{
  const r=await mf.dispatchFetch('https://d1reimagined.com/devblogs?q=restoration',{redirect:'manual'});assert.equal(r.status,301);assert.equal(r.headers.get('Location'),'/progress');
 });
 await t.test('clean media round trip, metadata rejection and missing image references',async()=>{const bytes=await readFile(new URL('./fixtures/synthetic-1920.webp',import.meta.url));const upload=await mf.dispatchFetch('https://d1reimagined.com/api/internal/media-upload',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'image/webp','Idempotency-Key':randomBytes(12).toString('hex')},body:bytes});assert.equal(upload.status,201);const {src}=await upload.json();const get=await mf.dispatchFetch('https://d1reimagined.com'+src);assert.equal(get.status,404);assert.equal((await send('devblogs',{...sample(),screenshots:[{src,alt:'Inspected view'}]})).status,201);const publicImage=await mf.dispatchFetch('https://d1reimagined.com'+src);assert.equal(publicImage.headers.get('content-type'),'image/webp');assert.equal((await publicImage.arrayBuffer()).byteLength,bytes.length);assert.equal((await send('devblogs',{...sample(),hero:'/media/'+'a'.repeat(64)+'.webp'})).status,400);});
 await t.test('dynamic discovery uses confirmed records and escapes structured data',async()=>{
 const xml=await (await mf.dispatchFetch('https://d1reimagined.com/sitemap.xml')).text();assert.match(xml,/<loc>https:\/\/d1reimagined\.com\/<\/loc><lastmod>[^<]+<\/lastmod>/);assert.ok(xml.includes('<loc>https://d1reimagined.com/about</loc></url>'));assert.ok(!xml.includes('/devblogs'));assert.ok(!xml.includes('/media'));assert.ok(xml.includes('<loc>https://d1reimagined.com/roadmap</loc>'));assert.ok(!xml.includes('/members'));assert.ok(!xml.includes('request-membership'));
 for(const path of ['/feed.xml','/devblogs','/devblogs/preservation-journal-2026-10-05-1200']){const r=await mf.dispatchFetch('https://d1reimagined.com'+path,{redirect:'manual'});assert.equal(r.status,301,path);assert.equal(r.headers.get('Location'),'/progress',path);}
 assert.equal((await mf.dispatchFetch('http://d1reimagined.com/project',{redirect:'manual'})).status,301);
 assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/mail')).status,401);
 });
 await t.test('quarantine encrypts full MIME and rejects over-limit mail',async()=>{
 const key=randomBytes(32),source='Subject: Private test\r\n\r\nSecret message',raw=new TextEncoder().encode(source);let rejection='';
 const message={from:'sender@example.test',to:'contact@d1reimagined.com',rawSize:raw.length,raw:new ReadableStream({start(c){c.enqueue(raw);c.close();}}),setReject:r=>{rejection=r;}};
 await receive(message,{DB:db,MAIL_KEY:key.toString('base64')});assert.equal(rejection,'');
 const row=await db.prepare('SELECT * FROM quarantine').first();assert.ok(!row.ciphertext.includes('Secret message'));
 const cipher=await crypto.subtle.importKey('raw',key,{name:'AES-GCM'},false,['decrypt']);
 const decoded=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(row.iv,'base64'),additionalData:new TextEncoder().encode(row.id)},cipher,Buffer.from(row.ciphertext,'base64'))));
 assert.equal(Buffer.from(decoded.raw,'base64').toString(),source);
 await receive({...message,rawSize:512001},{DB:db,MAIL_KEY:key.toString('base64')});assert.ok(rejection.includes('exceeds'));
 });
 await t.test('curated public aliases stay canonical in the data, and their old pages lead to progress',async()=>{
  const copy={...sample(),public_slug:'character-journey',public_title:'The character journey',public_summary:'Selected public observations.',public_article:[{type:'heading',text:'A new observation'},{type:'paragraph',text:'Preservation work continues.'}]};
  assert.equal((await send('devblogs',copy)).status,201);
  const data=await (await mf.dispatchFetch('https://d1reimagined.com/api/public/content')).json();assert.equal(data.devblogs[0].id,'character-journey');
  await assert.rejects(db.prepare('INSERT INTO records(kind,id,slug,payload,updated_at) VALUES(?,?,?,?,?)').bind('devblogs','ambiguous','ambiguous',JSON.stringify({...copy,id:'ambiguous',slug:'ambiguous'}),'2026-10-06').run());
  const old=await mf.dispatchFetch('https://d1reimagined.com/devblogs/character-journey',{redirect:'manual'});assert.equal(old.status,301);assert.equal(old.headers.get('Location'),'/progress');
 });
 await t.test('preview hosts are noindex and never count visits',async()=>{
  const total=async()=>(await db.prepare('SELECT COALESCE(SUM(hits),0) AS n FROM referral_daily').first()).n;
  await new Promise(r=>setTimeout(r,200));await db.prepare('DELETE FROM referral_daily').run();
  const preview=await mf.dispatchFetch('https://foundation-d1reimagined.example-0000.workers.dev/progress?ref=youtube',{headers:{'User-Agent':'Mozilla/5.0'}});
  assert.equal(preview.status,200);assert.equal(preview.headers.get('x-robots-tag'),'noindex, nofollow');
  assert.ok(preview.headers.get('content-security-policy'),'security headers kept');
  const moved=await mf.dispatchFetch('https://foundation-d1reimagined.example-0000.workers.dev/discord?ref=github',{redirect:'manual'});
  assert.equal(moved.status,302);assert.equal(moved.headers.get('x-robots-tag'),'noindex, nofollow');
  await new Promise(r=>setTimeout(r,300));assert.equal(await total(),0);
  const live=await mf.dispatchFetch('https://d1reimagined.com/progress',{headers:{'User-Agent':'Mozilla/5.0'}});
  assert.equal(live.headers.get('x-robots-tag'),null,'production pages stay indexable');
 });
 await t.test('page views are counted by source with no visitor identifiers, readable only with the publish token',async()=>{
  const browser={'User-Agent':'Mozilla/5.0'},total=async()=>(await db.prepare('SELECT COALESCE(SUM(hits),0) AS n FROM referral_daily').first()).n;
  await new Promise(r=>setTimeout(r,200));await db.prepare('DELETE FROM referral_daily').run();
  await mf.dispatchFetch('https://d1reimagined.com/progress?ref=YouTube',{headers:browser});
  await mf.dispatchFetch('https://d1reimagined.com/progress',{headers:{...browser,Referer:'https://www.reddit.com/r/DestinyTheGame/'}});
  await mf.dispatchFetch('https://d1reimagined.com/progress',{headers:{...browser,Referer:'https://d1reimagined.com/'}});
  await mf.dispatchFetch('https://d1reimagined.com/progress?ref=youtube',{headers:{'User-Agent':'Mozilla/5.0 (compatible; Googlebot/2.1)'}});
  await mf.dispatchFetch('https://d1reimagined.com/assets/site.css?ref=youtube',{headers:browser});
  await mf.dispatchFetch('https://d1reimagined.com/discord?ref=github',{headers:browser,redirect:'manual'});
  for(let i=0;i<50&&await total()<3;i++)await new Promise(r=>setTimeout(r,20));
  assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/referrals')).status,401);
  assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/referrals',{headers:{Authorization:'Bearer '+secret,Origin:'https://d1reimagined.com'}})).status,403);
  const report=await (await mf.dispatchFetch('https://d1reimagined.com/api/internal/referrals?days=7',{headers:{Authorization:'Bearer '+secret}})).json();
  assert.deepEqual(Object.fromEntries(report.sources.map(s=>[s.source,s.hits])),{youtube:1,reddit:1,github:1});
  assert.equal(report.total,3);assert.ok(report.pages.some(p=>p.source==='github'&&p.path==='/discord'));
  assert.deepEqual((await db.prepare('PRAGMA table_info(referral_daily)').all()).results.map(c=>c.name),['day','source','path','hits']);
 });
 await t.test('rate limit enforces a bound on authorised writes',async()=>{
  // The limiter buckets by clock minute: start the burst early in a minute so it cannot straddle a reset.
  const into=Date.now()%60000;if(into>40000)await new Promise(r=>setTimeout(r,60000-into+50));
  await db.prepare('DELETE FROM rate_limits').run();for(let i=0;i<30;i++)assert.equal((await send('project-status',{status:'In development'})).status,201);assert.equal((await send('project-status',{status:'In development'})).status,429);});
});

test('worker community links match the site configuration',()=>{assert.equal(links.discord,SITE.discordInvite);assert.equal(links.discordShortLink,SITE.discordShortLink);assert.equal(links.youtube,SITE.youtubeUrl);assert.equal(links.youtubeSubscribe,SITE.youtubeSubscribe);assert.equal(links.github,SITE.repoUrl);});

test('Dev Blog Discord announcement carries public fields only and cannot ping',()=>{
 const message=devBlogAnnouncement({id:'internal-id',public_slug:'first-light',public_title:'First light',public_summary:'A public summary. '.repeat(30),published_at:'2026-10-13T19:00:00Z',thumbnail:'/media/'+'a'.repeat(64)+'.webp',build:'01.23',private_note:'never shown'},'https://d1reimagined.com');
 assert.deepEqual(message.allowed_mentions,{parse:[]});
 const [embed]=message.embeds;assert.equal(embed.title,'First light');assert.equal(embed.url,'https://d1reimagined.com/devblogs/first-light?ref=discord');
 assert.ok(embed.description.startsWith('A public summary.'));assert.ok(embed.description.includes('[Read the full update →](https://d1reimagined.com/devblogs/first-light?ref=discord)'));assert.equal(embed.image.url,'https://d1reimagined.com/media/'+'a'.repeat(64)+'.webp');assert.deepEqual(embed.fields,[{name:'Build',value:'01.23',inline:true}]);
 assert.ok(!JSON.stringify(message).includes('never shown'));assert.ok(!JSON.stringify(message).includes('internal-id'));
 assert.ok(discordWebhook.test('https://discord.com/api/webhooks/123/abc_DEF-1'));
 assert.equal(webhookUrl('  https://discord.com/api/webhooks/123/abc'+String.fromCharCode(13,10)),'https://discord.com/api/webhooks/123/abc');assert.ok(discordWebhook.test('https://ptb.discord.com/api/webhooks/1/a'));
 for(const bad of ['','http://discord.com/api/webhooks/1/a','https://evil.com/?https://discord.com/api/webhooks/1/a','https://example.com/api/webhooks/1/a','https://discord.com/api/webhooks/1/a?wait=true'])assert.ok(!discordWebhook.test(bad),bad);
});

test('Dev Blog Discord announcement links the video when there is one',()=>{
 const [embed]=devBlogAnnouncement({id:'v',public_slug:'v',public_title:'With video',public_summary:'S',published_at:'2026-10-13T19:00:00Z',youtube_id:'abcdefghijk'},'https://d1reimagined.com').embeds;
 assert.deepEqual(embed.fields,[{name:'Video',value:'https://youtu.be/abcdefghijk'}]);
});

test('Dev Blog cards list highlights and link the commit; milestones ping only the Tower Broadcast role',()=>{
 const record={id:'m',public_slug:'breach',public_title:'The Breach',public_summary:'The Breach lights up.',published_at:'2026-10-26T19:00:00Z',commit:'abcdef1234567890',milestone:'The Breach is lit',article:[{type:'paragraph',text:'Intro.'},{type:'bullet',text:'The barrier opens.'},{type:'bullet',text:'The rifle drops.'}]};
 const [card]=devBlogAnnouncement(record,'https://d1reimagined.com').embeds;
 assert.ok(card.description.includes('**Highlights**\n• The barrier opens.\n• The rifle drops.'));
 assert.deepEqual(card.fields,[{name:'Commit',value:'[abcdef1234](https://github.com/p3n1cillin/project-tiger-source/commit/abcdef1234567890)',inline:true}]);
 assert.equal(card.author.name,'Milestone · Dev Blog');
 const message=milestoneAnnouncement(record,'https://d1reimagined.com','1559656506012467221');
 assert.ok(message.content.startsWith('<@&1559656506012467221> **New milestone: The Breach is lit**'));
 assert.deepEqual(message.allowed_mentions,{parse:[],roles:['1559656506012467221']});
 assert.deepEqual(milestoneAnnouncement(record,'https://d1reimagined.com','bad').allowed_mentions,{parse:[],roles:[]});
 assert.equal(milestoneAnnouncement({...record,milestone:''},'https://d1reimagined.com','1559656506012467221'),null);
});

test('Sunday digest lists the week, links only GitHub issues, never pings and skips quiet weeks',()=>{
 const now=new Date('2026-11-01T18:00:00Z'),origin='https://d1reimagined.com';
 const blogs=[{slug:'old',title:'Old',published_at:'2026-10-20T19:00:00Z',milestone:''},{slug:'breach',title:'The Breach',published_at:'2026-10-26T19:00:00Z',milestone:'Into the Breach'}];
 const issues=[{title:'Map [the] mission',url:'https://github.com/p3n1cillin/project-tiger-source/issues/1'},{title:'Elsewhere',url:'https://evil.example/1'}];
 const message=weeklyDigest({blogs,commits:12,issues,now,origin});const text=message.embeds[0].description;
 assert.deepEqual(message.allowed_mentions,{parse:[]});assert.equal(message.content,undefined);
 assert.ok(text.includes('• [The Breach](https://d1reimagined.com/devblogs/breach?ref=discord) · milestone'));assert.ok(!text.includes('/devblogs/old'));
 assert.ok(text.includes('12 commits to the source this week'));
 assert.ok(text.includes('• [Map the mission](https://github.com/p3n1cillin/project-tiger-source/issues/1)'));assert.ok(!text.includes('evil.example'));
 assert.ok(text.includes('<#1558817183587631247>'));
 assert.ok(weeklyDigest({blogs:[],commits:3,issues:[],now,origin}).embeds[0].description.includes('[How to help](https://d1reimagined.com/collaborate)'));
 assert.ok(weeklyDigest({blogs:[],commits:20,commitsMore:true,issues:[],now,origin}).embeds[0].description.includes('20+ commits'));
 assert.ok(weeklyDigest({blogs:[],commits:1,issues:[],issuesKnown:false,now,origin}).embeds[0].description.includes('1 commit to the source')&&weeklyDigest({blogs:[],commits:1,issues:[],issuesKnown:false,now,origin}).embeds[0].description.includes('/labels/good%20first%20issue'));
 assert.equal(weeklyDigest({blogs:blogs.slice(0,1),commits:0,issues,now,origin}),null);
});

const C={works:32,total:653,kinds:{story:{works:2,partial:10,total:158},strike:{works:1,partial:5,total:215}}};
test('mission_step on a Dev Blog is still validated',()=>{
 assert.equal(missionSteps.length,9);
 assert.equal(validate('devblogs',{...sample(),mission_step:'grab-the-rifle'}).mission_step,'grab-the-rifle');
 assert.equal(validate('devblogs',sample()).mission_step,'');
 assert.throws(()=>validate('devblogs',{...sample(),mission_step:'<script>'}),/invalid_mission_step/);
});
test('the /progress tracker and the homepage teaser quote the register counts, with no hand-kept steps',()=>{
 const tracker=missionTracker(C);
 assert.ok(tracker.startsWith('<section class="mission-tracker" data-mission')&&tracker.endsWith('</ol></section>'));
 assert.ok(tracker.includes('<strong>32 of 653 activities work in game</strong>')&&tracker.includes('2 of 158 work in game')&&tracker.includes('10 partly work.'));
 assert.ok(!/steps run|The Tower|Fight through the Wall/.test(tracker));
 const teaser=missionTeaser(C);
 assert.ok(teaser.startsWith('<a class="mission-teaser" data-mission-teaser href="/progress">')&&teaser.includes('<strong>32 of 653 activities work in game</strong>'));
 assert.ok(teaser.includes('Story 2 of 158 · Strikes 1 of 215')&&!/steps|Tower/.test(teaser));
 assert.equal(countsLine(null),'');assert.equal(kindsLine(null),'');
 assert.ok(missionTeaser(null).includes('Progress is on the progress page'));
});
test('visit sources come from ?ref tags or the referring site, never from moving within the site',()=>{
 const page=query=>new URL('https://d1reimagined.com/'+query);
 assert.equal(visitSource(page('?ref=YouTube'),'https://reddit.com/'),'youtube');
 assert.equal(visitSource(page('?utm_source=news<letter>'),null),'newsletter');
 assert.equal(visitSource(page(''),'https://m.youtube.com/watch?v=x'),'youtube');
 assert.equal(visitSource(page(''),'https://www.google.co.uk/'),'google');
 assert.equal(visitSource(page(''),'https://example.org/post?id=1'),'example.org');
 assert.equal(visitSource(page(''),'https://d1reimagined.com/progress'),null);
 assert.equal(visitSource(page(''),null),'direct');
 assert.equal(visitSource(page('?ref=youtube/contact-us'),null),'youtube','a tag counts by its first part');
 assert.equal(visitSource(page('?ref=youtube_about'),null),'youtube');
 assert.equal(visitSource(page('?utm_source=chatgpt.com'),null),'chatgpt','a site name as a tag is named like a referrer');
 assert.equal(visitSource(page('?utm_source=www.example.org'),null),'example.org');
 assert.equal(visitSource(page(''),'https://gemini.google.com/app'),'gemini');
 assert.equal(visitSource(page(''),'http://172.67.135.73/'),'other','a bare IP address is not a source');
 assert.equal(visitSource(page('?ref=172.67.135.73'),null),'other');
});

test('video announcement and digest videos link YouTube and never ping',async()=>{
 const {videoAnnouncement,weeklyDigest}=await import('../worker/audience.mjs');
 const news=videoAnnouncement({id:'x',public_slug:'into-the-divide',public_title:'Into the Divide',public_summary:'S.',published_at:'2026-10-27T20:00:00Z',youtube_id:'cxjuiDij7ng',article:[{type:'paragraph',text:'A.'}]},'https://d1reimagined.com');
 assert.deepEqual(news.allowed_mentions,{parse:[]});assert.ok(news.content.includes('https://youtu.be/cxjuiDij7ng'));assert.ok(news.content.includes('/devblogs/into-the-divide?ref=discord'));
 assert.equal(videoAnnouncement({id:'x',public_slug:'a',public_title:'A',published_at:'2026-10-27T20:00:00Z',article:[]},'https://d1reimagined.com'),null);
 const now=new Date('2026-11-01T18:00:00Z');
 const digest=weeklyDigest({blogs:[],commits:0,issues:[],videos:[{id:'EXXw9ZeVv5Y',title:'Stepping into the Divide',published:'2026-10-27T21:43:12Z',short:true},{id:'ecP62cK2ei0',title:'Old video',published:'2026-10-06T07:03:49Z',short:false}],now,origin:'https://d1reimagined.com'});
 const text=digest.embeds[0].description;
 assert.ok(text.includes('**Videos**'));assert.ok(text.includes('[Stepping into the Divide](https://youtu.be/EXXw9ZeVv5Y) · Short'));assert.ok(!text.includes('Old video'));
 assert.equal(weeklyDigest({blogs:[],commits:0,issues:[],videos:[],now,origin:'https://d1reimagined.com'}),null);
});
