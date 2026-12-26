// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerCounts,parseStatus,readStatus,writeStatus,serveStatus,STATUSES,coverageToTsv,refreshMissionStatus} from '../worker/mission-status.mjs';

function db(){
 let rows=[];
 return {get rows(){return rows;},prepare:sql=>({sql,bind:(...a)=>({sql,a}),all:async()=>({results:[...rows].sort((x,y)=>x.idx-y.idx)})}),
  batch:async list=>{for(const q of list){if(q.sql.startsWith('DELETE'))rows=[];else{const [idx,status,note,updated_at]=q.a;rows.push({idx,status,note,updated_at});}}}};
}
const req=body=>new Request('https://d1reimagined.com/api/internal/mission-status',{method:'PUT',body:JSON.stringify(body)});

test('parseStatus: index, status, note; comments and blanks skipped; bad rows reported',()=>{
 const {rows,errors}=parseStatus('# index\tstatus\tnote\n180\tworks\tChamber of Night, our script, end to end\n\n211\tISSUES\tdoors fixed 12 Dec\n999999\tworks\t\n12\tfine\tx\n13\tcrash\tsee <@1>\n180\tbroken\tdup');
 assert.deepEqual(rows,[{idx:180,status:'works',note:'Chamber of Night, our script, end to end'},{idx:211,status:'issues',note:'doors fixed 12 Dec'}]);
 assert.equal(errors.length,4);
 assert.deepEqual(STATUSES,['works','issues','broken','crash','untested']);
});

test('writeStatus replaces the whole set; readStatus and serveStatus give the launcher JSON; invalid input writes nothing',async()=>{
 const d=db(),env={DB:d};
 assert.deepEqual(await writeStatus(req({tsv:'180\tworks\tend to end\n555\tcrash\tcrashes on load'}),env,{now:Date.UTC(2026,11,12,21),cache:null}),{ok:true,rows:2});
 assert.deepEqual(await writeStatus(req({tsv:'180\tissues\tdoors'}),env,{now:Date.UTC(2026,11,12,22),cache:null}),{ok:true,rows:1});
 const s=await readStatus(env);
 assert.deepEqual(s,{version:1,updated:'2026-12-12T22:00:00.000Z',missions:{'180':{status:'issues',note:'doors',updated:'2026-12-12T22:00:00.000Z'}}});
 const bad=await writeStatus(req({tsv:'180\tnope\tx'}),env,{cache:null});
 assert.equal(bad.ok,false);assert.equal(d.rows.length,1);
 assert.deepEqual(await writeStatus(req({tsv:'# only a comment'}),env,{cache:null}),{ok:false,error:'empty'});
 const res=await serveStatus(new Request('https://d1reimagined.com/api/mission-status'),env,null,{cache:null});
 assert.equal(res.headers.get('cache-control'),'public, max-age=60');
 assert.equal((await res.json()).missions['180'].status,'issues');
 assert.deepEqual(await readStatus({DB:{prepare:()=>({all:async()=>{throw new Error('no table');}})}}),{version:1,updated:null,missions:{}});
});

const COVERAGE='# register\nscope\tid\tname\tkind\tstate\tevidence\nactivity\t180\tChamber of Night\tstory\tworks in game\tlong evidence with notes/path.md and Bungie\nactivity\t211\tSelection\tstory\tpartial\tx\nactivity\t12\tVoG\traid\toffline only\tx\nactivity\t13\tNot listed\tstory\tworks in game\tx\nsystem\t5\tSomething\tsystem\tstub\tx\nactivity\t14\tStubbed\tstory\tstub\tx\nactivity\t15\tGone\tstory\tmissing\tx\n';
const LAUNCHER='# launcher list\n180\tstory\n211\tstory\n12\traid\n14\tstory\n15\tstory\n';
test('coverageToTsv: register state word only, only activities the launcher lists',()=>{
 const tsv=coverageToTsv(COVERAGE,LAUNCHER);
 assert.equal(tsv,'180\tworks\tWorks in game\n211\tissues\tPartial\n12\tuntested\tOffline only\n14\tbroken\tStub\n15\tbroken\tMissing');
 assert.ok(!/bungie|notes\//i.test(tsv));
 assert.equal(parseStatus(tsv).errors.length,0);
});
test('refreshMissionStatus: reads main at its sha once, replaces the rows, then leaves an unchanged head alone; a bad read keeps the old rows',async()=>{
 const d=db(),store=new Map(),state={get:async k=>store.get(k)??null,set:async(k,v)=>{store.set(k,v);}};
 const sha='a'.repeat(40);let calls=0,fail=false;
 const load=async url=>{calls++;
  if(url.includes('/commits'))return Response.json([{sha}]);
  if(fail)return new Response('no',{status:500});
  return new Response(url.endsWith('coverage.tsv')?COVERAGE:LAUNCHER);};
 const env={DB:d};
 assert.deepEqual(await refreshMissionStatus(env,{load,state,now:1}),{ok:true,rows:5,sha:'aaaaaaa'});
 assert.equal(d.rows.length,5);assert.equal(store.get('ms:sha'),sha);
 const before=calls;assert.deepEqual(await refreshMissionStatus(env,{load,state,now:2}),{unchanged:'aaaaaaa'});assert.equal(calls,before+1);
 store.delete('ms:sha');fail=true;
 assert.equal((await refreshMissionStatus(env,{load,state,now:3})).skipped,'files unavailable');assert.equal(d.rows.length,5);
});
test('registerCounts: each activity counts once, however many difficulty rows it has; systems ignored',()=>{
 const cov='scope\tid\tname\tkind\tstate\tevidence\nactivity\t1\tShadow Thief\tstrike\tstub\tx\nactivity\t2\tShadow Thief\tstrike\tworks in game\tx\nactivity\t3\tShadow Thief\tstrike\tpartial\tx\nactivity\t4\tNexus\tstrike\tpartial\tx\nactivity\t5\tNexus\tstrike\tstub\tx\nactivity\t6\tRasputin\tstory\tstub\tx\nsystem\t7\tRasputin\tstory\tworks in game\tx\n';
 const c=registerCounts(cov);
 assert.equal(c.works,1);assert.equal(c.total,3);
 assert.deepEqual(c.kinds.strike,{works:1,partial:1,total:2});assert.deepEqual(c.kinds.story,{works:0,partial:0,total:1});
 assert.deepEqual(registerCounts('').kinds,{});
});
