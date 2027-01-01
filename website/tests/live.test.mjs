// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
const C={works:32,total:653,kinds:{story:{works:2,partial:10,total:158},strike:{works:1,partial:5,total:215}}};
import {missionTracker,missionTeaser,labNote,labTime} from '../worker/mission.mjs';

async function worker(t,outbound=async()=>new Response('',{status:404})){
 const publish=randomBytes(32).toString('hex'),live=randomBytes(32).toString('hex');
 const modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:publish,LIVE_TOKEN:live,DISCORD_DEVBLOG_WEBHOOK:'https://discord.com/api/webhooks/100000000000000001/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'},outboundService:outbound,serviceBindings:{ASSETS:async()=>new Response('',{status:404})}}));t.after(()=>mf.dispose());
 const db=await mf.getD1Database('DB');
 for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
 const post=(body,token=live,headers={})=>mf.dispatchFetch('https://d1reimagined.com/api/internal/live',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 const unmapped=(token=live)=>mf.dispatchFetch('https://d1reimagined.com/api/internal/live',{headers:{Authorization:'Bearer '+token}});
 return {db,post,publish,unmapped,get:p=>mf.dispatchFetch('https://d1reimagined.com'+p)};
}

test('lab notes need a token, are validated and are stored once',async t=>{
 const {db,post,publish}=await worker(t);
 const note={step:'tower-cinematic',state:'testing',headline:'Serving the story scene between the mission and the Tower',observed_at:new Date(Date.now()-60000).toISOString()};
 assert.equal((await post(note,'wrong')).status,401);
 assert.equal((await post(note,undefined,{Origin:'https://evil.example'})).status,403);
 for(const [bad,error] of [[{...note,step:'Not a step!'},'invalid_live_step'],[{...note,state:'done'},'invalid_live_state'],[{...note,headline:'<b>hi</b> there'},'invalid_live_headline'],[{...note,headline:'see https://x.example'},'invalid_live_headline'],[{...note,observed_at:'2020-01-01T00:00:00Z'},'invalid_live_time'],[{...note,extra:1},'invalid_live_fields']]){
  const reply=await post(bad);
  assert.equal(reply.status,400,JSON.stringify(bad));
  assert.equal((await reply.json()).error,error,'the refusal names the field at fault');
 }
 const first=await (await post(note)).json();assert.equal(first.saved,true);
 assert.equal((await (await post(note,publish)).json()).saved,false,'the same note twice is stored once, with either token');
 assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM live_progress').first()).n,1);
});

test('lab notes show the newest lab news on the tracker and teaser, and old or already-reported notes drop out',()=>{
 const now=Date.now(),at=m=>new Date(now-m*60000).toISOString();
 const blogs=[{slug:'tower',published_at:at(600),mission_step:'tower-arrival'}];
 const live=[
  {step:'tower-vendors',state:'testing',headline:'Talking to the Tower vendors',observed_at:at(5)},
  {step:'tower-walk',state:'working',headline:'The Guardian walks through Tower North',observed_at:at(30)},
 ];
 const tracker=missionTracker(C,live,blogs);
 assert.ok(tracker.includes('<strong>32 of 653 activities work in game</strong>'),'the count is the register\'s, lab notes do not move it');
 assert.ok(tracker.includes('Live from the lab</strong>')&&tracker.includes('Talking to the Tower vendors'));
 assert.ok(missionTeaser(C,live,blogs).includes('Live from the lab,'));
 const stale=[{...live[1],observed_at:new Date(now-40*86400000).toISOString()}];
 assert.ok(!missionTracker(C,stale,blogs).includes('Live from the lab'),'old notes stop showing');
 const covered=[{step:'tower-arrival',state:'working',headline:'The Guardian arrives in Tower North',observed_at:at(700)}];
 assert.ok(!missionTracker(C,covered,blogs).includes('Live from the lab')&&!missionTeaser(C,covered,blogs).includes('Live from the lab'),'a note a Dev Blog has since shown on video is old news');
});

test('the bot, llms.txt and the badge drop a lab note once a Dev Blog shows its step',async()=>{
 const {commandReply}=await import('../worker/discord-bot.mjs');
 const {llmsText}=await import('../worker/discovery.mjs');
 const blogs=[{slug:'tower',title:'Tower',summary:'s',published_at:new Date().toISOString(),mission_step:'tower-arrival'}];
 const note={step:'tower-arrival',state:'working',headline:'The Guardian arrives in Tower North',observed_at:new Date(Date.now()-3600000).toISOString()};
 assert.ok(!commandReply('status',[],blogs,{live:[note]}).data.content.includes('Live from the lab'));
 assert.ok(!llmsText(blogs,[note]).includes('Latest from the lab'));
});

test('the first time a step works in the lab, #dev-updates hears about it once',async t=>{
 const posts=[];
 const {post}=await worker(t,async request=>{posts.push(await request.json());return new Response(null,{status:204});});
 const at=m=>new Date(Date.now()-m*60000).toISOString();
 const walk={step:'tower-walk',state:'working',headline:'The Guardian walks through Tower North',observed_at:at(10)};
 assert.equal((await (await post(walk)).json()).announced,true);
 assert.equal((await (await post({...walk,observed_at:at(5),headline:'The Guardian walks the Tower again'})).json()).announced,false,'a step is announced once');
 assert.equal((await (await post({step:'tower-vendors',state:'testing',headline:'Trying the Tower vendors',observed_at:at(2)})).json()).announced,false,'testing notes are not announced');
 assert.equal(posts.length,1);
 assert.deepEqual(posts[0].allowed_mentions,{parse:[]});
 assert.ok(posts[0].content.startsWith('**From the lab: Walk the Tower**')&&posts[0].content.includes('progress?ref=discord'));
});

test('the bot, llms.txt and the README badge carry the newest lab note',async t=>{
 const {commandReply}=await import('../worker/discord-bot.mjs');
 const {llmsText}=await import('../worker/discovery.mjs');
 const note={step:'tower-walk',state:'working',headline:'The Guardian walks through Tower North',observed_at:new Date(Date.now()-3600000).toISOString()};
 assert.ok(commandReply('status',[],[],{live:[note]}).data.content.includes('**Live from the lab** ('));
 assert.ok(!commandReply('status',[],[]).data.content.includes('Live from the lab'));
 assert.ok(llmsText([],[note]).includes('Latest from the lab (')&&llmsText([],[note]).includes('not yet shown in a Dev Blog video'));
 const {post,get}=await worker(t);
 assert.equal((await (await get('/badge/lab.json')).json()).message,'quiet this week');
 await post(note);
 const badge=await (await get('/badge/lab.json')).json();
 assert.deepEqual({label:badge.label,message:badge.message},{label:'from the lab',message:'works: Walk the Tower'});
});

test('PC improvements and finer Tower notes are accepted, and /progress shows them in their own section',async t=>{
 const at=m=>new Date(Date.now()-m*60000).toISOString();
 const posts=[];
 const {db,post,get}=await worker(t,async request=>{posts.push(await request.json());return new Response(null,{status:204});});
 const mouse={step:'pc-mouse',state:'working',headline:'PC mouse: the mouse now moves the menu cursor and turns the camera in a match',observed_at:at(20)};
 const stay={step:'tower-stay',state:'working',headline:'Guardians now stay in Tower North for as long as they play',observed_at:at(10)};
 assert.deepEqual(await (await post(mouse)).json(),{ok:true,saved:true,announced:true});
 assert.equal((await post(stay)).status,200);
 assert.equal((await db.prepare("SELECT step FROM live_progress WHERE headline LIKE 'Guardians now stay%'").first()).step,'tower-walk','tower-stay counts towards Walk the Tower');
 for(const [step,holds] of [['breach-fallen','fight-through-the-wall'],['vendor-refunds','tower-vendors']]){
  assert.equal((await post({step,state:'testing',headline:`Lab note about ${step}`,observed_at:at(8)})).status,200,step);
  assert.equal((await db.prepare('SELECT step FROM live_progress WHERE headline=?').bind(`Lab note about ${step}`).first()).step,holds,`${step} counts towards ${holds}`);
 }
 assert.ok(posts[0].content.startsWith('**From the lab: Mouse**'));
 // 60 fps is a long way off (busy scenes at 34–38 fps), so even a working note never counts it, headlines it or announces it.
 const fps={step:'60fps',state:'working',headline:'The game clock reached 60 ticks per second in the menu',observed_at:at(4)};
 assert.equal(labNote([],[fps]),null);
 const before=posts.length;
 assert.equal((await post(fps)).status,200);
 assert.equal(posts.length,before,'an experimental step is never announced');
 await db.prepare('INSERT INTO live_progress(step,state,headline,observed_at,received_at) VALUES(?,?,?,?,?)').bind('pc-keyboard','working','PC keyboard walks the Guardian',new Date(Date.now()-40*86400000).toISOString(),at(1)).run();
 const {liveEntries}=await import('../worker/live.mjs');
 const live=await liveEntries({DB:db});
 assert.ok(live.some(n=>n.step==='pc-keyboard'),'a PC step stays working after 30 days');
});

test('a note for a step the tracker does not know yet is kept, shows nowhere, and is listed until mission.mjs maps it',async t=>{
 const at=m=>new Date(Date.now()-m*60000).toISOString();
 const posts=[];
 const {db,post,unmapped}=await worker(t,async request=>{posts.push(await request.json());return new Response(null,{status:204});});
 const note={step:'pc-gamepad',state:'working',headline:'A PC gamepad now drives the Guardian through the Tower',observed_at:at(5)};
 assert.deepEqual(await (await post(note)).json(),{ok:true,saved:true,announced:false,unmapped:'pc-gamepad'});
 assert.equal(posts.length,0,'an unmapped step is never announced');
 assert.equal((await db.prepare('SELECT step FROM live_progress').first()).step,'pc-gamepad','kept under its own name');
 const {liveEntries}=await import('../worker/live.mjs');
 assert.ok(!missionTracker(C,await liveEntries({DB:db}),[]).includes('A PC gamepad'),'it shows nowhere');
 assert.equal((await unmapped('wrong')).status,401);
 assert.deepEqual((await (await unmapped()).json()).unmapped.map(r=>[r.step,r.notes]),[['pc-gamepad',1]]);
 const long={step:'tower-walk',state:'testing',headline:'Walking '+'and walking '.repeat(20)+'through Tower North',observed_at:at(2)};
 assert.equal((await post(long)).status,200,'a long headline is cut, not refused');
 const kept=(await db.prepare("SELECT headline FROM live_progress WHERE step='tower-walk'").first()).headline;
 assert.ok(kept.length<=160&&kept.endsWith('…')&&!kept.endsWith(' …'));
});

test('a lab note stops being the latest lab news once a newer Dev Blog has reported it',async()=>{
 const {labNote}=await import('../worker/mission.mjs');
 const at=h=>new Date(Date.now()-h*3600000).toISOString();
 const keys={step:'pc-keyboard',state:'working',headline:'PC keyboard walks the Guardian',observed_at:at(30)};
 assert.equal(labNote([],[keys]),keys,'with no Dev Blog since, it is the news');
 assert.equal(labNote([{slug:'older',published_at:at(40)}],[keys]),keys,'an older Dev Blog does not cover it');
 assert.equal(labNote([{slug:'newer',published_at:at(20)}],[keys]),null,'a Dev Blog published after it has reported it');
 const vendors={step:'tower-vendors',state:'working',headline:'Buying works end to end',observed_at:at(30)};
 assert.equal(labNote([{slug:'newer',published_at:at(20)}],[vendors]),null,'the same for a Tower step the Dev Blog did not mark');
 assert.equal(labNote([{slug:'older',published_at:at(40)}],[vendors]),vendors);
});

test('status sentences on the language pages, /emulation and the bot quote the register counts, so no copy goes stale',async()=>{
 const {fillStage}=await import('../worker/mission.mjs');
 const {commandReply}=await import('../worker/discord-bot.mjs');
 const de=await readFile(new URL('../public/de/index.html',import.meta.url),'utf8');
 const emulation=await readFile(new URL('../public/emulation/index.html',import.meta.url),'utf8');
 assert.ok(fillStage(de,C).includes('<span data-stage="de">32 von 653 Aktivitäten funktionieren im wiederhergestellten Spiel.'));
 assert.ok(fillStage(emulation,C).includes('32 of 653 activities work in game in the restored game.')&&!fillStage(emulation,C).includes('is being restored step by step'));
 assert.ok(fillStage(emulation,null).includes('See the progress page for what works in the game today.'));
 const faq=counts=>commandReply('faq',[{name:'topic',value:'playable'}],[],{counts}).data.content;
 assert.ok(faq(C).startsWith('Partly, and only for testers so far. 32 of 653 activities work in game in the restored game. See where it stands today'));
});
