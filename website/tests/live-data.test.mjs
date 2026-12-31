// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {roadmapState,progressRow,activityStates,releaseInfo,mergedPulls,refreshLiveData,readLiveData,fillLive,homeLine,recentActivity,shortState,milestoneTally,roadmapLedger} from '../worker/live-data.mjs';

// Pinned copies of the source repository's files as they were on 6 December 2026.
const roadmapDoc=await readFile(new URL('./fixtures/live/ROADMAP-2026-12-06.md.txt',import.meta.url),'utf8');
const historyDoc=await readFile(new URL('./fixtures/live/progress-history-2026-12-06.tsv',import.meta.url),'utf8');
const logged=async fn=>{const lines=[],log=console.log;console.log=l=>lines.push(String(l));try{return {value:await fn(),lines};}finally{console.log=log;}};
const parseFailures=lines=>lines.map(l=>{try{return JSON.parse(l);}catch{return {};}}).filter(e=>e.event==='live_data_parse_failed').map(e=>e.field);

test('roadmapState reads Where we are with the doc’s own state words and date',()=>{
 const r=roadmapState(roadmapDoc);
 assert.equal(r.updated,'6 December 2026');
 assert.equal(r.notPlayable,true);
 assert.equal(r.milestones.length,10);
 assert.deepEqual(r.milestones.map(m=>m.n),[1,2,3,4,5,6,7,8,9,10]);
 assert.deepEqual([1,2,3,7,8,9,10].map(n=>r.milestones[n-1].state),['Done, in game.','Mostly done, in game.','Partial, in game.','Partial.','Partial.','Not started in game.','Started: tester build 0.1.4 is published']);
 assert.equal(r.milestones[0].name,'Boot to orbit and the Tower');
 assert.equal(r.milestones[5].name,'A player that plays');
 assert.equal(r.milestones[5].note,'lab bot for unattended runs and testing');
 assert.ok(r.milestones[3].state.startsWith('Endings in game; story missions whole in game with the synthetic lab assist (nobody played them)'));
 for(const m of r.milestones)assert.ok(!/[*`<>]|\]\(/.test(m.state+m.name),'markdown and HTML are stripped');
});

test('roadmapState drops the section and logs the field on any mismatch',async()=>{
 const cases=[
  [roadmapDoc.replace('Updated 6 December 2026.','Updated recently.'),'roadmap.updated'],
  [roadmapDoc.replace('## Where we are','## Status'),'roadmap.where_we_are'],
  [roadmapDoc.replace('| Milestone | State | What is left |','| Milestone | Status | Left |'),'roadmap.header'],
  [roadmapDoc.replace('| **Partial, in game.** Both halves','| Partial, in game. Both halves'),'roadmap.row3.state'],
  [roadmapDoc.replace('**3. A Guardian Rises, start to finish**','**4. A Guardian Rises, start to finish**'),'roadmap.row3.milestone'],
 ];
 for(const [doc,field] of cases){const {value,lines}=await logged(()=>roadmapState(doc));assert.equal(value,null,field);assert.deepEqual(parseFailures(lines),[field]);}
});

test('progressRow reads the latest register row in the file’s own state words',async()=>{
 const p=progressRow(historyDoc);
 assert.deepEqual(p,{date:'2026-12-06',source:'#543',activities:{works:4,partial:65,offline:432,stub:152,missing:0},systems:{works:3,partial:25,offline:13,stub:13,missing:0}});
 for(const [doc,field] of [[historyDoc.replace('a_works\t','a_ok\t'),'progress.columns'],[historyDoc.replace(/\t152\t/,'\tn/a\t'),'progress.counts'],[historyDoc.replace('works (works in game)','works (in game)'),'progress.state_words'],[historyDoc.replace('2026-12-06\t#543','6 Dec\t#543'),'progress.date']]){
  const {value,lines}=await logged(()=>progressRow(doc));assert.equal(value,null,field);assert.deepEqual(parseFailures(lines),[field]);
 }
});

test('the files in this repository today can be read: roadmap, history and register',async()=>{
 const doc=p=>readFile(new URL('../../'+p,import.meta.url),'utf8');
 const r=roadmapState(await doc('ps4/status/ROADMAP.md'));assert.equal(r.milestones.length,10);assert.ok(r.next.length>3&&r.notPlayable);
 assert.match(r.milestones[3].state,/^\d+ of \d+ story missions and \d+ of \d+ quests work in game/);
 const p=progressRow(await doc('ps4/status/progress-history.tsv'));assert.ok(p.activities.works>0);
 const g=activityStates(await doc('ps4/status/coverage.tsv'));assert.ok(g.find(x=>x.label==='Raids').states.length);
});

test('activityStates: each activity once with its best state; an unknown state is refused',async()=>{
 const tsv='scope\tid\tname\tkind\tstate\nactivity\t1\tB\traid\tstub\nactivity\t2\tB\traid\tpartial\nactivity\t3\tA <i>\traid\tpartial\nsystem\tx\tY\traid\tstub';
 assert.deepEqual(activityStates(tsv),[{label:'Raids',states:[{state:'partial',names:['A <i>','B']}]}]);
 assert.ok(fillLive('<div data-live-activities></div>',{activities:activityStates(tsv)}).includes('<strong>Partial (2):</strong> A &lt;i&gt;, B'));
 assert.equal((await logged(()=>activityStates(tsv.replace('stub','odd')))).value,null);
});

test('releases and pull requests: only checked fields, merged only, at most five, titles escaped when shown',async()=>{
 assert.deepEqual(releaseInfo({tag_name:'v0.1.4',published_at:'2026-12-06T20:00:00Z',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.4',body:'never used'}),{version:'0.1.4',published_at:'2026-12-06T20:00:00Z',url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.4'});
 assert.equal((await logged(()=>releaseInfo({tag_name:'v0.1.4',published_at:'2026-12-06T20:00:00Z',html_url:'https://evil.example/x'}))).value,null);
 const pr=(n,merged,title=`Change ${n}`)=>({number:n,title,merged_at:merged,html_url:`https://github.com/p3n1cillin/project-tiger-source/pull/${n}`,body:'secret body text'});
 const pulls=mergedPulls([pr(1,null),pr(2,'2026-12-01T10:00:00Z'),pr(3,'2026-12-06T10:00:00Z','<script>alert(1)</script> & co'),pr(4,'2026-12-02T10:00:00Z'),pr(5,'2026-12-03T10:00:00Z'),pr(6,'2026-12-04T10:00:00Z'),pr(7,'2026-12-05T10:00:00Z')]);
 assert.deepEqual(pulls.map(p=>p.number),[3,7,6,5,4]);
 assert.ok(pulls.every(p=>!('body' in p)));
 const html=recentActivity({pulls},{slug:'tower-day',title:'The Tower, at last',published_at:'2026-12-05T18:00:00Z'});
 assert.equal((html.match(/<li>/g)||[]).length,5);
 assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; co')&&!html.includes('<script>'));
 assert.ok(html.includes('<a href="/devblogs/tower-day">The Tower, at last</a>'),'the latest Dev Blog is always listed');
 assert.ok(html.includes('<time datetime="2026-12-06">6 Dec 2026</time>'));
 assert.ok(!html.includes('secret body text'));
});

// A tiny automation_state: just the statements live-data.mjs runs.
function fakeDb(){
 const rows=new Map(),writes=[];
 const db={rows,writes,prepare(sql){let args=[];const st={bind:(...a)=>{args=a;return st;},
  run:async()=>{writes.push(sql);
   if(sql.includes("'live:checked'")){const [value,stamp,cutoff]=args,cur=rows.get('live:checked');if(cur&&cur.updated_at>cutoff)return {meta:{changes:0}};rows.set('live:checked',{value,updated_at:stamp});return {meta:{changes:1}};}
   if(sql.startsWith('INSERT')){rows.set(args[0],{value:args[1],updated_at:args[2]});return {meta:{changes:1}};}
   if(sql.startsWith('DELETE')){rows.delete(args[0]);return {meta:{changes:1}};}
   throw new Error('unexpected '+sql);},
  all:async()=>({results:[...rows].filter(([k])=>k.startsWith('live:')&&k!=='live:checked').map(([key,r])=>({key,value:r.value}))})};return st;}};
 return db;
}

test('the cron refreshes at most every 15 minutes; a mismatch clears the section, a failed fetch keeps the last good copy',async()=>{
 const db=fakeDb(),env={DB:db},t0=Date.parse('2026-12-07T09:00:00Z');
 const docs={roadmap:roadmapDoc,progress:historyDoc,activities:'activity\t1\tA\traid\tstub',release:{tag_name:'v0.1.4',published_at:'2026-12-06T20:00:00Z',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.4'},pulls:[]};
 assert.deepEqual(await refreshLiveData(env,{now:t0,load:async k=>docs[k]}),{roadmap:'ok',progress:'ok',activities:'ok',release:'ok',pulls:'ok'});
 assert.deepEqual(await refreshLiveData(env,{now:t0+5*60000,load:async()=>{throw new Error('should not fetch');}}),{skipped:'fresh'});
 const {value}=await logged(()=>refreshLiveData(env,{now:t0+16*60000,load:async k=>{if(k==='progress')throw new Error('rate limited');return k==='roadmap'?roadmapDoc.replace('## Where we are','## Elsewhere'):docs[k];}}));
 assert.deepEqual(value,{roadmap:'parse_failed',progress:'fetch_failed',activities:'ok',release:'ok',pulls:'ok'});
 const data=await readLiveData(env);
 assert.equal(data.roadmap,undefined,'a mismatched document is not shown');
 assert.equal(data.progress.date,'2026-12-06','a failed fetch keeps the last good copy, with its date');
});

test('page views only read; slots fall back to neutral text, and the home line is never a stale claim',async()=>{
 const home=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const progress=await readFile(new URL('../public/progress/index.html',import.meta.url),'utf8');
 assert.ok(!home.includes('Most of the game does not run yet'));
 const db=fakeDb();await readLiveData({DB:db});assert.deepEqual(db.writes,[]);
 const bare=fillLive(home,{},null);
 assert.ok(bare.includes('<span data-live-line>See <a href="/progress">dated progress</a>.</span>'));
 assert.ok(bare.includes('Tester builds on GitHub'));
 assert.ok(!bare.includes('<table>'));
 const data={roadmap:roadmapState(roadmapDoc),progress:progressRow(historyDoc),release:releaseInfo({tag_name:'v0.1.4',published_at:'2026-12-06T20:00:00Z',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.4'}),pulls:[]};
 const full=fillLive(home,data,{slug:'tower-day',title:'The Tower, at last',published_at:'2026-12-05T18:00:00Z'});
 assert.ok(full.includes('Roadmap, updated 6 December 2026: 1 of 10 milestones done, 1 mostly done, 7 under way, 1 not started. <a href="/roadmap">What is left</a>.'),'the hero counts the same roadmap the roadmap page and #roadmap show');
 assert.ok(full.includes('id="home-roadmap"')&&full.includes('#roadmap channel pins'),'home shows the short ledger');
 assert.ok(homeLine({progress:data.progress}).startsWith('Status register, 6 December 2026, activities: 4 works in game, 65 partial, 432 offline only, 152 stub.'),'no roadmap: the register line');
 assert.ok(full.includes('>Tester build 0.1.4</a>, published 6 December 2026'));
 assert.ok(full.includes('updated 6 December 2026: the same roadmap')&&full.includes('<td>Done, in game.</td>'));
 assert.ok(full.includes('“The complete game is not playable yet.”'));
 const page=fillLive(progress,data,null);
 assert.ok(page.includes('id="register"')&&page.includes('<td>432</td>'));
 assert.equal(homeLine({}),'See <a href="/progress">dated progress</a>.');
});

test('shortState, milestoneTally and the short ledger',()=>{
 assert.equal(shortState('Done, in game.',90),'Done, in game.');
 assert.equal(shortState('Endings in game; story missions whole in game with the synthetic lab assist (nobody played them): eighteen by 5 December, and more.',90),'Endings in game; story missions whole in game with the synthetic lab assist','too long for the colon cut: asides in brackets go, then the colon cut');
 assert.equal(shortState('Endings in game; whole with the lab assist (nobody played them): eighteen by 5 December, and then a great deal more.',90),'Endings in game; whole with the lab assist (nobody played them)','an early colon keeps the asides');
 assert.ok(shortState('word '.repeat(40),60).length<=61);
 const r={milestones:[{state:'Done, in game.'},{state:'Mostly done, in game.'},{state:'Partial.'},{state:'Started: build 1'},{state:'Not started in game.'}]};
 assert.deepEqual(milestoneTally(r),{done:1,mostly:1,under:2,none:1});
 const html=roadmapLedger({roadmap:{updated:'1 January 2027',notPlayable:true,milestones:[{n:4,name:'Story <missions>',state:'A '.repeat(80)+'(x)'}]}},{short:true});
 assert.ok(html.includes('Story &lt;missions&gt;'),'escaped');assert.ok(!html.includes('(x)'));assert.match(html,/the same roadmap the <a href="\/roadmap">roadmap page<\/a>/);
});
