// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {check,read,serve,write,DEFAULT} from '../worker/client-knobs.mjs';

async function db(){
 const d=new DatabaseSync(':memory:');d.exec(await readFile(new URL('../migrations/0026_client_knobs.sql',import.meta.url),'utf8'));
 return {prepare(sql){let args=[];const st={bind:(...a)=>{args=a;return st;},first:async()=>d.prepare(sql).get(...args)??null,run:async()=>{d.prepare(sql).run(...args);return {success:true};}};return st;}};
}
function memoryCache(){const m=new Map();return {m,async match(r){const x=m.get(r.url);return x?x.clone():undefined;},async put(r,res){m.set(r.url,new Response(await res.arrayBuffer(),res));}};}
const ctx=()=>{const w=[];return {waitUntil:p=>w.push(p),done:()=>Promise.all(w)};};
const put=b=>new Request('https://d1reimagined.com/api/internal/client-knobs',{method:'PUT',body:JSON.stringify(b),headers:{'Content-Type':'application/json'}});

test('the migration starts with an empty env', async()=>{
 assert.deepEqual(await read({DB:await db()}),DEFAULT);
});

test('only plain D1_* knobs pass', ()=>{
 assert.deepEqual(check({version:1,env:{D1_GROUND_CAST_INLINE:'1',D1_B:'on'}}),{version:1,env:{D1_B:'on',D1_GROUND_CAST_INLINE:'1'}});
 for(const env of [{X:'1'},{D1_LAUNCHER_URL:'1'},{D1_X:'https://evil'},{D1_X:'C:\\Users\\%USERNAME%'},{D1_X:'/etc/x'},{D1_X:'a b'},{D1_X:1},{d1_x:'1'}])
  assert.throws(()=>check({version:1,env}),undefined,JSON.stringify(env));
 assert.throws(()=>check({version:2,env:{}}));
 assert.throws(()=>check({version:1,env:[]}));
});

test('a write is served at the next read, through a 60 s edge cache', async()=>{
 const env={DB:await db()},cache=memoryCache();
 assert.deepEqual(await write(put({version:1,env:{D1_GROUND_CAST_INLINE:'1'}}),env),{version:1,env:{D1_GROUND_CAST_INLINE:'1'}});
 const c=ctx();const r=await serve(new Request('https://d1reimagined.com/api/client-knobs'),env,c,{cache});await c.done();
 assert.equal(r.headers.get('Cache-Control'),'public, max-age=60');
 assert.deepEqual(await r.json(),{version:1,env:{D1_GROUND_CAST_INLINE:'1'}});
 assert.equal(cache.m.size,1);
 await assert.rejects(write(put({version:1,env:{D1_X:'http://x'}}),env));
 assert.deepEqual(await read(env),{version:1,env:{D1_GROUND_CAST_INLINE:'1'}});
});

test('a broken table serves the empty env, never an error', async()=>{
 const env={DB:{prepare(){return {first:async()=>{throw new Error('D1 down');}};}}};
 assert.deepEqual(await read(env),DEFAULT);
});
