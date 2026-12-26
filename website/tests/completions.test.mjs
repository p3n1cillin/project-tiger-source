// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkCompletions,writeCompletions,serveCompletions,HEADER} from '../worker/completions.mjs';
const good=HEADER+'\n642\tvenus_portal_2,venus_portal_3\t12\t3\t2026-12-14\t2026-12-21\n';
const mk=()=>{const m=new Map();return {get:async k=>m.get(k)??null,set:async(k,v)=>{m.set(k,v);}};};
test('only counts in the fixed columns are accepted',()=>{
 assert.equal(checkCompletions(good),good);
 for(const bad of ['','x\n1','activity\tworld\truns_started\tcompletions\tfirst_date\tlast_date\n642\tw\t1\t1\t2026-12-14\t2026-12-21\tplayer7\n',HEADER+'\n642\tw\tmany\t1\t2026-12-14\t2026-12-21\n',HEADER+'\n'])assert.throws(()=>checkCompletions(bad));
});
test('written once, served as tsv with 1 h cache; 503 before the first write',async()=>{
 const state=mk(),req=new Request('https://d1reimagined.com/api/internal/completions',{method:'PUT',body:JSON.stringify({tsv:good})});
 assert.equal((await serveCompletions(new Request('https://d1reimagined.com/api/completions.tsv'),{},null,{state,cache:null})).status,503);
 assert.deepEqual(await writeCompletions(req,{},{state,cache:null}),{ok:true,rows:1});
 const r=await serveCompletions(new Request('https://d1reimagined.com/api/completions.tsv'),{},null,{state,cache:null});
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'public, max-age=3600');assert.equal(await r.text(),good);
});
