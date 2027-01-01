// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';

async function worker(t,outbound){
 const secret=randomBytes(32).toString('hex'),modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret,YOUTUBE_CHANNEL_ID:'UCSuHHWNMChwSPCUmfiLrNSA'},outboundService:outbound,serviceBindings:{ASSETS:async()=>new Response('',{status:404})}}));t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
 const post=(body,headers={})=>mf.dispatchFetch('https://d1reimagined.com/api/internal/growth',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 return {mf,db,post};
}

test('the PC snapshot is stored, a blank never replaces a number, and sources are replaced per channel',async t=>{
 const {db,post}=await worker(t,async()=>new Response('',{status:404}));
 assert.equal((await post({day:'2026-10-29',values:{youtube_views:1323,discord_members:28},sources:[{channel:'github',source:'Google',visits_14d:12,unique_14d:12},{channel:'github',source:'old.example',visits_14d:1}]})).status,200);
 assert.equal((await post({day:'2026-10-29',values:{youtube_views:null,discord_members:29},sources:[{channel:'github',source:'Google',visits_14d:13,unique_14d:13}]})).status,200);
 const row=await db.prepare('SELECT youtube_views,discord_members FROM growth_daily WHERE day=?').bind('2026-10-29').first();
 assert.deepEqual({...row},{youtube_views:1323,discord_members:29});
 const sources=(await db.prepare('SELECT source,visits_14d FROM growth_sources').all()).results;
 assert.deepEqual(sources.map(s=>({...s})),[{source:'Google',visits_14d:13}]);
});

test('per-video views are stored per day and updated in place',async t=>{
 const {db,post}=await worker(t,async()=>new Response('',{status:404}));
 const video={id:'S_6oGoRlgcY',title:'Holding the Ghost #Shorts',short:true,published:'2026-10-28T21:00:00Z',views:40,likes:3,comments:null};
 assert.equal((await post({day:'2026-10-29',values:{},videos:[video]})).status,200);
 assert.equal((await post({day:'2026-10-29',values:{},videos:[{...video,views:52}]})).status,200);
 const rows=(await db.prepare('SELECT id,short,views,likes,comments FROM growth_videos').all()).results;
 assert.deepEqual(rows.map(r=>({...r})),[{id:'S_6oGoRlgcY',short:1,views:52,likes:3,comments:null}]);
});

test('growth writes need the publish token, no browser origin, and valid fields',async t=>{
 const {mf,post}=await worker(t,async()=>new Response('',{status:404}));
 assert.equal((await mf.dispatchFetch('https://d1reimagined.com/api/internal/growth',{method:'POST',body:'{}'})).status,401);
 assert.equal((await post({day:'2026-10-29',values:{}},{Origin:'https://d1reimagined.com'})).status,403);
 assert.equal((await post({day:'29/10/2026',values:{}})).status,400);
 assert.equal((await post({day:'2026-10-29',values:{password:1}})).status,400);
 assert.equal((await post({day:'2026-10-29',values:{discord_members:-1}})).status,400);
 assert.equal((await post({day:'2026-10-29',values:{},sources:[{channel:'reddit',source:'x',visits_14d:1}]})).status,400);
 assert.equal((await post({day:'2026-10-29',values:{},sources:[{channel:'github',source:'<script>',visits_14d:1}]})).status,400);
 assert.equal((await post({day:'2026-10-29',videos:[{id:'short',title:'A',short:true,views:1}]})).status,400);
 assert.equal((await post({day:'2026-10-29',videos:[{id:'S_6oGoRlgcY',title:'A',short:'yes',views:1}]})).status,400);
});

test('the hourly run records the public counts by itself and keeps going when a source fails',async t=>{
 const outbound=async request=>{
  const url=new URL(request.url);
  if(url.pathname.endsWith('/Mdh9vEhyFG'))return new Response('rate limited',{status:429});
  if(url.hostname==='discord.com')return Response.json({approximate_member_count:30,approximate_presence_count:7});
  if(url.pathname==='/repos/p3n1cillin/project-tiger-source')return Response.json({stargazers_count:3,forks_count:1});
  if(url.pathname==='/search/issues')return new Response('rate limited',{status:403});
  if(url.pathname.startsWith('/channel/'))return new Response('<script>var d={"text":"1.2K subscribers"}</script>');
  if(url.hostname==='www.youtube.com')return new Response('<feed><entry><link rel="alternate" href="https://www.youtube.com/shorts/AAAAAAAAAAA"/><published>2026-10-01T00:00:00Z</published><title>A #Shorts</title><media:statistics views="40"/></entry>'+
   '<entry><link rel="alternate" href="https://www.youtube.com/watch?v=BBBBBBBBBBB"/><published>2026-10-02T00:00:00Z</published><title>Dev Blog</title><media:statistics views="9"/></entry></feed>');
  return new Response('',{status:404});
 };
 const {mf,db,post}=await worker(t,outbound);
 const day=new Date().toISOString().slice(0,10);
 await post({day,values:{github_open_issues:4,youtube_views:1323,github_views_14d:270}});
 await db.prepare("INSERT INTO referral_daily(day,source,path,hits) VALUES(?,'google','/',5),(?,'direct','/',2)").bind(day,day).run();
 await (await mf.getWorker()).scheduled({cron:'*/30 * * * *',scheduledTime:new Date(Math.floor(Date.now()/3600000)*3600000)});
 const row=await db.prepare('SELECT * FROM growth_daily WHERE day=?').bind(day).first();
 assert.equal(row.discord_members,30);assert.equal(row.github_stars,3);assert.equal(row.youtube_videos,2);assert.equal(row.youtube_subscribers,1200);
 assert.equal(row.site_visits_14d,7);assert.equal(row.devblogs,0);
 assert.equal(row.github_open_issues,4,'a failed source keeps the number already recorded');assert.equal(row.github_views_14d,270,'the Worker never touches GitHub traffic');
 assert.equal(row.youtube_views,49,'the feed holds every upload, so its views are the total');assert.equal(row.youtube_short_views,40);
 const videos=(await db.prepare('SELECT id,title,short,views FROM growth_videos ORDER BY views DESC').all()).results;
 assert.deepEqual(videos.map(v=>({...v})),[{id:'AAAAAAAAAAA',title:'A',short:1,views:40},{id:'BBBBBBBBBBB',title:'Dev Blog',short:0,views:9}]);
 const web=(await db.prepare("SELECT source,visits_14d FROM growth_sources WHERE channel='website' ORDER BY visits_14d DESC").all()).results;
 assert.deepEqual(web.map(s=>({...s})),[{source:'google',visits_14d:5},{source:'direct',visits_14d:2}]);
});

test('a source that fails for a moment is tried once more in the same run',async t=>{
 const {db}=await worker(t,async()=>new Response('',{status:404}));
 const {recordGrowth}=await import('../worker/growth.mjs');
 let repoCalls=0;
 const load=async url=>{
  if(String(url).endsWith('/repos/p3n1cillin/project-tiger-source'))return ++repoCalls===1?new Response('busy',{status:503}):Response.json({stargazers_count:5,forks_count:2});
  return new Response('',{status:404});
 };
 const result=await recordGrowth({DB:db,YOUTUBE_CHANNEL_ID:'x'},load,new Date('2026-10-30T00:00:00Z'),5);
 assert.equal(repoCalls,2);assert.ok(!result.failed.includes('repo'));
 assert.equal((await db.prepare("SELECT github_stars FROM growth_daily WHERE day='2026-10-30'").first()).github_stars,5);
});

test('the weekly digest names the video that gained most this week and the mission progress',async t=>{
 const {db}=await worker(t,async()=>new Response('',{status:404}));
 const {topGainer}=await import('../worker/growth.mjs');
 const {weeklyDigest}=await import('../worker/audience.mjs');
 const env={DB:db};
 assert.equal(await topGainer(env),null,'no snapshots yet');
 const add=(day,id,views,published,short=1)=>db.prepare('INSERT INTO growth_videos(day,id,title,short,published,views) VALUES(?,?,?,?,?,?)').bind(day,id,'Video '+id,short,published,views).run();
 await add('2026-10-22','AAAAAAAAAAA',1000,'2026-10-01T00:00:00Z');await add('2026-10-29','AAAAAAAAAAA',1080,'2026-10-01T00:00:00Z');
 await add('2026-10-29','BBBBBBBBBBB',161,'2026-10-28T16:00:00Z');
 await add('2026-10-29','CCCCCCCCCCC',900,'2026-09-01T00:00:00Z',0);
 assert.deepEqual(await topGainer(env),{id:'BBBBBBBBBBB',title:'Video BBBBBBBBBBB',short:true,gained:161},'a new upload counts all its views; an old one with no week-old snapshot is left out');
 const text=weeklyDigest({blogs:[],commits:2,issues:[],top:{id:'BBBBBBBBBBB',title:'Holding [the] Ghost',short:true,gained:1161},mission:{works:32,total:653,kinds:{story:{works:2,partial:10,total:158},strike:{works:1,partial:5,total:215}}},now:new Date('2026-11-01T18:00:00Z'),origin:'https://d1reimagined.com'}).embeds[0].description;
 assert.ok(text.includes('**Most watched this week**\n• [Holding the Ghost](https://youtube.com/shorts/BBBBBBBBBBB) · +1,161 views'));
 assert.ok(text.includes('**In game**\n32 of 653 activities work in game (Story 2 of 158 · Strikes 1 of 215). [What works, step by step](https://d1reimagined.com/progress?ref=discord)'));
 assert.ok(!weeklyDigest({blogs:[],commits:2,issues:[],now:new Date('2026-11-01T18:00:00Z'),origin:'https://d1reimagined.com'}).embeds[0].description.includes('In game'),'no counts, no claim');
});
