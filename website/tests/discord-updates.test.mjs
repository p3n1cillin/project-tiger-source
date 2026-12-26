// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {clearNamesCache,runAutomation} from '../worker/discord-automation.mjs';
import {updatesEnv,devDigest,digestText,progressPost,lastProgressRow,progressText,releaseAnnounce,releaseMessage,firstParagraph,parsePoll,pollInteraction,weeklyPoll,pollResults,resultText,quietHour,DIGEST_EVERY_MS,GITHUB_EVERY_MS,RELEASE_PING_GAP_MS,ALERT_EVERY_MS,noteRun,pollCommand} from '../worker/discord-updates.mjs';

const HOUR=3600000,DAY=86400000;
const AT=(d,h,m=0)=>Date.UTC(2026,11,d,h,m);
// live: the update jobs' own flag is "0" while the older jobs stay in dry run, as in production.
const live={DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok',DISCORD_AUTOMATION_DRY_RUN:'1',DISCORD_UPDATES_DRY_RUN:'0',DISCORD_UPDATE_ROLE_ID:'1559656506012467221'};
const dry={DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok',DISCORD_UPDATE_ROLE_ID:'1559656506012467221'};
const state=(init={})=>{const m=new Map(Object.entries(init));return {m,get:async k=>m.get(k)??null,set:async(k,v)=>void m.set(k,String(v)),
 claim:async(k,v)=>m.has(k)?false:(m.set(k,String(v)),true),
 claimIfOlder:async(k,now,ms)=>(!m.has(k)||Number(m.get(k))<now-ms)?(m.set(k,String(now)),true):false,
 release:async k=>void m.delete(k)};};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status});
const TSV=rows=>'# comment\ndate\tsource\ta_works\ta_partial\ta_offline\ta_stub\ta_missing\ts_works\ts_partial\ts_offline\ts_stub\ts_missing\n'+rows.join('\n')+'\n';
function fixture({pulls=[],releases=[],tsv=null,message=null,ghStatus=200}={}){
 const calls=[];
 const load=async(url,init={})=>{
  const u=new URL(url),method=init.method||'GET',path=u.pathname.replace('/api/v10','');
  calls.push({host:u.host,method,path,query:u.search,body:init.body&&JSON.parse(init.body)});
  if(u.host==='api.github.com'){if(ghStatus!==200)return json({},ghStatus);return json(path.endsWith('/pulls')?pulls:releases);}
  if(u.host==='raw.githubusercontent.com')return tsv===null?new Response('',{status:404}):new Response(tsv);
  if(path.endsWith('/channels'))return json([{id:'20',name:'dev-updates',type:5},{id:'21',name:'announcements',type:5},{id:'22',name:'polls',type:0},{id:'23',name:'moderation-log',type:0}]);
  if(path.endsWith('/roles'))return json([]);
  if(method==='GET'&&/\/messages\/\d+$/.test(path))return message?json(message):json({},404);
  if(method==='POST')return json({id:'777'});
  return json({},404);
 };
 return {calls,load,posts:()=>calls.filter(c=>c.method==='POST')};
}
beforeEach(()=>clearNamesCache());
const pr=(n,at,t='title '+n)=>({number:n,title:t,merged_at:at});

test('dev digest: seeds without a backlog, batches merges, one post per 4 h, quiet at night',async()=>{
 const st=state(),f=fixture({pulls:[pr(1,'2026-12-05T10:00:00Z'),{number:2,title:'closed unmerged',merged_at:null}]});
 assert.equal((await devDigest(live,{load:f.load,state:st,now:AT(5,12)})).seeded,true);
 assert.equal(f.posts().length,0);
 f.calls.length=0;
 const g=fixture({pulls:[pr(5,'2026-12-05T12:30:00Z','scripts: @everyone <b>'),pr(4,'2026-12-05T12:10:00Z'),pr(1,'2026-12-05T10:00:00Z')]});
 let r=await devDigest(live,{load:g.load,state:st,now:AT(5,12,40)});
 assert.equal(r.posted,true);assert.equal(r.count,2);
 const body=g.posts()[0].body;
 assert.equal(g.posts()[0].path,'/channels/20/messages');assert.deepEqual(body.allowed_mentions,{parse:[]});assert.equal(body.flags,4);
 assert.ok(body.content.indexOf('#4')<body.content.indexOf('#5'),'oldest first');assert.ok(!body.content.includes('@everyone'),'no live ping text');
 const h=fixture({pulls:[pr(6,'2026-12-05T13:00:00Z'),pr(5,'2026-12-05T12:30:00Z')]});
 r=await devDigest(live,{load:h.load,state:st,now:AT(5,13)+GITHUB_EVERY_MS});
 assert.equal(r.skipped,'posted recently');assert.equal(r.pending,1);
 r=await devDigest(live,{load:h.load,state:st,now:AT(5,23)});
 assert.equal(r.skipped,'quiet hours');
 r=await devDigest(live,{load:h.load,state:st,now:AT(6,9)});
 assert.equal(r.posted,true);assert.equal(r.count,1,'#6 only, #5 is never posted twice');
 assert.equal(h.posts().length,1);
});

test('dev digest: GitHub rate limit is retried later; dry run logs the same post and advances the same way',async()=>{
 const st=state({'dev:cursor':'2026-12-05T00:00:00Z'}),f=fixture({ghStatus:403});
 assert.equal((await devDigest(live,{load:f.load,state:st,now:AT(5,12)})).pending,0);
 assert.equal(st.m.has('dev:checked'),false);
 const d=state({'dev:cursor':'2026-12-05T00:00:00Z'}),g=fixture({pulls:[pr(9,'2026-12-05T11:00:00Z')]});
 const r=await devDigest(dry,{load:g.load,state:d,now:AT(5,12)});
 assert.equal(r.posted,true);assert.equal(g.posts().length,0,'dry run sends nothing');assert.equal(d.m.get('dev:pending'),'[]');
 assert.ok(digestText(Array.from({length:20},(_,i)=>({n:i+1,t:'x'}))).includes('…and 5 more'));
 assert.equal(quietHour(AT(5,7)),true);assert.equal(quietHour(AT(5,8)),false);assert.equal(quietHour(AT(5,22)),true);
});

test('progress: parses the newest row, seeds once, posts changes with deltas, stays quiet when unchanged',async()=>{
 const a='2026-12-04\t#493\t3\t26\t305\t206\t113\t3\t25\t12\t9\t5',b='2026-12-05\t#518\t3\t43\t405\t202\t0\t3\t25\t13\t13\t0';
 assert.deepEqual(lastProgressRow(TSV([a,b])).a,{works:3,partial:43,offline:405,stub:202,missing:0});
 assert.equal(lastProgressRow('garbage'),null);
 const st=state();
 assert.equal((await progressPost(live,{load:fixture({tsv:TSV([a])}).load,state:st,now:AT(4,10)})).seeded,true);
 assert.equal((await progressPost(live,{load:fixture({tsv:TSV([a])}).load,state:st,now:AT(4,15)})).skipped,'checked today');
 assert.equal((await progressPost(live,{load:fixture({tsv:TSV([a])}).load,state:st,now:AT(5,8)})).skipped,'outside window');
 const f=fixture({tsv:TSV([a,b])});
 assert.equal((await progressPost(live,{load:f.load,state:st,now:AT(5,10)})).posted,true);
 const text=f.posts()[0].body.content;
 assert.ok(text.includes('partial **43** (+17)')&&text.includes('missing **0** (−113)')&&text.includes('docs/PROGRESS.md')&&text.includes('/pull/518'));
 assert.equal((await progressPost(live,{load:fixture({tsv:TSV([a,b])}).load,state:st,now:AT(6,10)})).skipped,'unchanged');
 assert.ok(progressText(lastProgressRow(TSV([b])),null).includes('works in game **3**'));
});

const rel=(id,tag,extra={})=>({id,tag_name:tag,name:'Name '+tag,html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/'+tag,published_at:`2026-12-0${id}T00:00:00Z`,draft:false,prerelease:false,body:'First line.\n\nSecond.',...extra});
test('releases: seeds existing ones, announces new ones once, marks pre-releases, pings only for version tags',async()=>{
 const st=state();
 assert.equal((await releaseAnnounce(live,{load:fixture({releases:[rel(1,'v0.1.0')]}).load,state:st,now:AT(5,12)})).seeded,1);
 const list=[rel(1,'v0.1.0'),rel(2,'v0.2.0',{prerelease:true,body:'<!-- x -->\n## Title\n\nThe second tester build.\n\nMore.'}),rel(3,'weekly-2026-12-06'),rel(4,'v9',{draft:true}),rel(6,'deps-tiger-trim-82c57cb',{prerelease:true})];
 const f=fixture({releases:list});
 const r=await releaseAnnounce(live,{load:f.load,state:st,now:AT(5,12)+GITHUB_EVERY_MS});
 assert.deepEqual(r.posted,['v0.2.0']);
 const m=f.posts()[0].body;
 assert.equal(f.posts()[0].path,'/channels/21/messages');
 assert.ok(m.content.startsWith('<@&1559656506012467221> <@&1559642597973299200> **New pre-release: Name v0.2.0**'),'update pings and testers');assert.ok(m.content.includes('The second tester build.'));
 assert.deepEqual(m.allowed_mentions,{parse:[],roles:['1559656506012467221','1559642597973299200']});
 assert.equal(f.posts().length,1,'one post, in #announcements only: no copy in #dev-updates');
 const g=fixture({releases:list});
 assert.deepEqual((await releaseAnnounce(live,{load:g.load,state:st,now:AT(5,13)})).posted,0,'weekly and build-input tags skipped and remembered, nothing twice');
 assert.equal(g.posts().length,0);
 const plain=releaseMessage(rel(5,'milestone-x'),'1559656506012467221');
 assert.deepEqual(plain.allowed_mentions,{parse:[]});assert.ok(!plain.content.includes('<@&'));
 assert.equal(firstParagraph('## What changed\n* one\n* two'),'* one\n* two');
 assert.ok(!releaseMessage(rel(6,'v1',{name:'@everyone hi'}),'').content.includes('@everyone'));
});

test('releases: one Tower Broadcast ping per 20 hours, later releases post without a ping',async()=>{
 const st=state(),ping='<@&1559656506012467221>';
 await releaseAnnounce(live,{load:fixture({releases:[]}).load,state:st,now:AT(6,8)});
 const a=fixture({releases:[rel(1,'v0.1.1'),rel(2,'v0.1.2')]});
 assert.deepEqual((await releaseAnnounce(live,{load:a.load,state:st,now:AT(6,18)})).posted,['v0.1.1','v0.1.2']);
 assert.ok(a.posts()[0].body.content.startsWith(ping));
 assert.ok(!a.posts()[1].body.content.includes(ping),'second release in the same run is quiet');
 assert.deepEqual(a.posts()[1].body.allowed_mentions,{parse:[]});
 const b=fixture({releases:[rel(1,'v0.1.1'),rel(2,'v0.1.2'),rel(3,'v0.1.3')]});
 await releaseAnnounce(live,{load:b.load,state:st,now:AT(6,23)});
 assert.ok(!b.posts()[0].body.content.includes(ping),'five hours later still quiet');
 const c=fixture({releases:[rel(1,'v0.1.1'),rel(2,'v0.1.2'),rel(3,'v0.1.3'),rel(4,'v0.1.4')]});
 await releaseAnnounce(live,{load:c.load,state:st,now:AT(6,18)+RELEASE_PING_GAP_MS});
 assert.ok(c.posts()[0].body.content.startsWith(ping),'pings again after the gap');
});

const mod={member:{roles:['1559641952729960468']},application_id:'1',token:'t',channel_id:'99'};
const sub=(name,options=[])=>({...mod,data:{name:'poll',options:[{name,type:1,options}]}});
test('/poll: Vanguard only, validates, previews in dry run, posts a native poll live',async()=>{
 assert.equal(pollCommand.options.map(o=>o.name).join(),'ask,queue-add,queue-list,queue-remove');
 const st=state();
 const no=await pollInteraction({...sub('ask'),member:{roles:['5']}},dry,{state:st});
 assert.ok(no.data.content.includes('Only Vanguard'));assert.equal(no.data.flags,64);
 assert.ok(parsePoll('Q','only one').error);assert.ok(parsePoll('Q','a|A').error);assert.ok(parsePoll('Q','a|'+'x'.repeat(56)).error);
 const ask=[{name:'question',value:'Which planet next?'},{name:'answers',value:'Moon | Venus | Mars'},{name:'hours',value:48}];
 const d=await pollInteraction(sub('ask',ask),dry,{state:st});
 assert.equal(d.data.flags,64);assert.ok(d.data.content.startsWith('Dry run')&&d.data.content.includes('• Venus'));
 const waits=[];
 const l=await pollInteraction(sub('ask',ask),live,{state:st,ctx:{waitUntil:p=>waits.push(p)},load:async()=>json({id:'555',channel_id:'99'})});
 assert.equal(l.type,4);assert.equal(l.data.poll.duration,48);assert.equal(l.data.poll.answers.length,3);assert.deepEqual(l.data.allowed_mentions,{parse:[]});
 await Promise.all(waits);
 assert.equal(JSON.parse(st.m.get('poll:open'))[0].message,'555');
});

test('/poll queue: add, list, remove; weekly poll posts the first entry once on Wednesday evening',async()=>{
 const st=state();
 assert.ok((await pollInteraction(sub('queue-list'),live,{state:st})).data.content.includes('empty'));
 await pollInteraction(sub('queue-add',[{name:'question',value:'Best strike?'},{name:'answers',value:'Devils Lair|Nexus|Winters Run'}]),live,{state:st});
 await pollInteraction(sub('queue-add',[{name:'question',value:'Best raid?'},{name:'answers',value:'VoG|Crota'}]),live,{state:st});
 assert.ok((await pollInteraction(sub('queue-list'),live,{state:st})).data.content.includes('2. **Best raid?**'));
 assert.ok((await pollInteraction(sub('queue-remove',[{name:'number',value:2}]),live,{state:st})).data.content.includes('Removed'));
 assert.equal((await weeklyPoll(live,{load:fixture().load,state:st,now:AT(9,12)})).skipped,'not the weekly slot');// Wed noon
 const f=fixture();
 assert.equal((await weeklyPoll(live,{load:f.load,state:st,now:AT(9,18,5)})).posted,true);
 assert.equal(f.posts()[0].path,'/channels/22/messages');assert.equal(f.posts()[0].body.poll.duration,72);
 assert.equal(JSON.parse(st.m.get('poll:queue')).length,0);
 assert.equal((await weeklyPoll(live,{load:f.load,state:st,now:AT(9,18,30)})).skipped,'queue empty');
 assert.equal((await weeklyPoll(live,{load:f.load,state:state(),now:AT(9,18,30)})).skipped,'queue empty','empty list = nothing posted');
});

test('poll results: one line once the count is final, ties and no votes handled',async()=>{
 const poll={answers:[{answer_id:1,poll_media:{text:'Moon'}},{answer_id:2,poll_media:{text:'Venus'}}],results:{is_finalized:true,answer_counts:[{id:1,count:3},{id:2,count:1}]}};
 assert.ok(resultText('Next?',poll).includes('**Moon** won with 3 of 4 votes (75%)'));
 assert.ok(resultText('Next?',{...poll,results:{is_finalized:true,answer_counts:[{id:1,count:2},{id:2,count:2}]}}).includes('A tie between **Moon** and **Venus**'));
 assert.ok(resultText('Next?',{...poll,results:{is_finalized:true,answer_counts:[]}}).includes('No votes'));
 const st=state({'poll:open':JSON.stringify([{channel:'99',message:'555',question:'Next?',ends:AT(5,12)}])});
 const early=fixture({message:{poll:{...poll,results:{is_finalized:false}}}});
 assert.equal((await pollResults(live,{load:early.load,state:st,now:AT(5,11)})).open,1);
 assert.equal((await pollResults(live,{load:early.load,state:st,now:AT(5,13)})).summarised,0,'not final yet');
 const f=fixture({message:{poll}});
 assert.equal((await pollResults(live,{load:f.load,state:st,now:AT(5,13)})).summarised,1);
 assert.equal(f.posts()[0].path,'/channels/99/messages');assert.equal(f.posts()[0].body.message_reference.message_id,'555');
 assert.equal((await pollResults(live,{load:f.load,state:st,now:AT(5,14)})).open,0);assert.equal(f.posts().length,1);
});

test('the update jobs follow DISCORD_UPDATES_DRY_RUN only, never the older jobs\' flag',async()=>{
 const cases=[[{DISCORD_AUTOMATION_DRY_RUN:'0'},0],[{DISCORD_AUTOMATION_DRY_RUN:'0',DISCORD_UPDATES_DRY_RUN:'1'},0],[{DISCORD_AUTOMATION_DRY_RUN:'1',DISCORD_UPDATES_DRY_RUN:'0'},1],[{DISCORD_UPDATES_DRY_RUN:'0'},1]];
 for(const [flags,posts] of cases){
  clearNamesCache();
  const f=fixture({pulls:[pr(9,'2026-12-05T11:00:00Z')]});
  await devDigest({DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok',...flags},{load:f.load,state:state({'dev:cursor':'2026-12-05T00:00:00Z'}),now:AT(5,12)});
  assert.equal(f.posts().length,posts,JSON.stringify(flags));
 }
 assert.equal(updatesEnv({DISCORD_AUTOMATION_DRY_RUN:'0'}).DISCORD_AUTOMATION_DRY_RUN,'1','unset means dry run');
 const d=await pollInteraction(sub('ask',[{name:'question',value:'Q?'},{name:'answers',value:'a|b'}]),{DISCORD_AUTOMATION_DRY_RUN:'0'},{state:state()});
 assert.ok(d.data.content.startsWith('Dry run'),'/poll previews unless the update flag is 0');
});

test('failure alert: one line in #moderation-log after 3 failed runs, then quiet for 6 hours, cleared by a good run',async()=>{
 const st=state(),f=fixture(),bad={calls:1,status:503};
 assert.deepEqual(await noteRun(live,'releaseAnnounce',bad,{load:f.load,state:st,now:AT(6,12)}),{failed:1});
 await noteRun(live,'releaseAnnounce',{calls:0},{load:f.load,state:st,now:AT(6,12)});
 assert.equal(JSON.parse(st.m.get('fail:releaseAnnounce')).n,1,'a run with no requests leaves the streak');
 await noteRun(live,'releaseAnnounce',bad,{load:f.load,state:st,now:AT(6,12)});
 const r=await noteRun(live,'releaseAnnounce',bad,{load:f.load,state:st,now:AT(6,12)});
 assert.deepEqual(r,{failed:3,alerted:true});
 assert.equal(f.posts().length,1);
 assert.equal(f.posts()[0].path,'/channels/23/messages');
 assert.equal(f.posts()[0].body.content,'Automation problem: `releaseAnnounce` has failed 3 runs in a row (HTTP 503).');
 assert.equal((await noteRun(live,'devDigest',{calls:2,threw:true},{load:f.load,state:{...st},now:AT(6,13)})).failed,1);
 for(const n of [1,2])await noteRun(live,'devDigest',{calls:1,threw:true},{load:f.load,state:st,now:AT(6,13)});
 assert.equal(f.posts().length,1,'second job inside 6 h: no second alert');
 await noteRun(live,'devDigest',{calls:1,threw:true},{load:f.load,state:st,now:AT(6,12,1)+ALERT_EVERY_MS});
 assert.ok(f.posts()[1].body.content.includes('`devDigest`')&&f.posts()[1].body.content.endsWith('(HTTP error).'));
 assert.deepEqual(await noteRun(live,'releaseAnnounce',{calls:1},{load:f.load,state:st,now:AT(6,20)}),{ok:true});
 assert.equal(st.m.has('fail:releaseAnnounce'),false);
});

test('failure alert: runAutomation counts GitHub errors per update job, ignores Discord 404s and the budget',async()=>{
 const st=state({'rel:seen':'[]','dev:cursor':'2026-12-06T00:00:00Z'}),f=fixture({ghStatus:500});
 for(let i=0;i<3;i++)await runAutomation(live,{cron:'*/5 * * * *'},{load:f.load,state:st,now:AT(6,12)+i*GITHUB_EVERY_MS});
 assert.equal(JSON.parse(st.m.get('fail:releaseAnnounce')).status,500);
 const alerts=f.posts().filter(p=>p.path==='/channels/23/messages');
 assert.equal(alerts.length,1);
 assert.ok(!st.m.has('fail:pollResults'),'Discord 404s do not count');
 assert.ok(!st.m.has('fail:channelHelper'),'older jobs are not watched');
});
