// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bugId,bugIntake} from '../worker/bug-intake.mjs';
import {triageText} from '../worker/bug-triage.mjs';

test('bugId is stable, 5 characters and from the post id only',()=>{
 assert.equal(bugId('100000000000000003'),bugId('100000000000000003'));
 assert.match(bugId('100000000000000003'),/^B-[0-9A-Z]{5}$/);
 assert.notEqual(bugId('100000000000000003'),bugId('100000000000000004'));
});
test('the triage reply carries the id once',()=>{
 const t=triageText({},[],null,{zip:false,log:false,id:'B-ABCDE'});
 assert.equal(t.split('B-ABCDE').length-1,1);
 assert.ok(!/B-/.test(triageText({},[],null,{zip:false,log:false})));
});
test('bugIntake maps owners to tester ids and skips records without an owner',async()=>{
 const rows=[{key:'triage:1',value:JSON.stringify({id:'B-AAAAA',owner:'100000000000000005',born:2000})},{key:'triage:2',value:JSON.stringify({msg:'x'})},{key:'triage:3',value:JSON.stringify({id:'B-OLD00',owner:'100000000000000005',born:10})}];
 const env={DB:{prepare:sql=>({all:async()=>({results:/FROM automation_state/.test(sql)?rows:[]}),bind:(u)=>({all:async()=>({results:[{tester:'taaaaaaaa'},{tester:'taaaaaaaa'}]})})})}};
 const r=await bugIntake(env,1000);
 assert.deepEqual(r.reports,[{id:'B-AAAAA',at:new Date(2000).toISOString(),testers:['taaaaaaaa']}]);
});
