// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {download,latest,upload,publish,retention,take,READS_PER_DAY,STORAGE_BUDGET} from '../worker/releases.mjs';

// A D1 stand-in on node's SQLite, running the real migration SQL.
async function db({failing=false}={}){
 const d=new DatabaseSync(':memory:');d.exec(await readFile(new URL('../migrations/0024_releases.sql',import.meta.url),'utf8'));
 return {prepare(sql){let args=[];const st={bind:(...a)=>{args=a;return st;},
  first:async()=>{if(failing)throw new Error('D1 down');return d.prepare(sql).get(...args)??null;},
  run:async()=>{if(failing)throw new Error('D1 down');d.prepare(sql).run(...args);return {success:true};},
  all:async()=>{if(failing)throw new Error('D1 down');return {results:d.prepare(sql).all(...args)};}};return st;},raw:d};
}
// An R2 stand-in that counts the operations the Worker makes.
function r2(){
 const objects=new Map(),ops={get:0,put:0,list:0,head:0,delete:0};
 return {objects,ops,
  async get(k){ops.get++;const o=objects.get(k);return o?{size:o.length,httpEtag:'"e"',body:new Blob([o]).stream()}:null;},
  async head(k){ops.head++;const o=objects.get(k);return o?{size:o.length}:null;},
  async put(k,body){ops.put++;const b=new Uint8Array(await new Response(body).arrayBuffer());objects.set(k,b);return {size:b.length};},
  async list(){ops.list++;return {objects:[...objects].map(([key,v])=>({key,size:v.length})),truncated:false};},
  async delete(keys){ops.delete++;for(const k of [].concat(keys))objects.delete(k);}};
}
function memoryCache(){const m=new Map();return {m,async match(r){const x=m.get(r.url);return x?x.clone():undefined;},async put(r,res){m.set(r.url,new Response(await res.arrayBuffer(),res));}};}
const ctx=()=>{const w=[];return {w,waitUntil:p=>w.push(p),done:()=>Promise.all(w)};};
const sha='a'.repeat(64),get=p=>new Request('https://d1reimagined.com'+p);

async function seeded(opts){
 const env={DB:await db(opts),RELEASES:r2()};
 env.RELEASES.objects.set(`0.1.15/${sha}`,new Uint8Array([1,2,3]));
 if(!opts?.failing)await env.DB.prepare("INSERT INTO releases(tag,name,published_at,assets,state) VALUES(?,?,?,?,'live')").bind('0.1.15','0.1.15','2026-12-11T12:00:00Z',
  JSON.stringify([{name:'ProjectTiger-tester-0.1.15.zip',aliases:['D1Reimagined-tester-0.1.15.zip'],sha256:sha,size:3,object:`0.1.15/${sha}`}])).run();
 return env;
}

test('latest is GitHub-shaped and names both zip names on one object',async()=>{
 const env=await seeded(),r=await latest(env,'https://d1reimagined.com');
 assert.equal(r.tag_name,'0.1.15');
 assert.deepEqual(r.assets.map(a=>a.name),['ProjectTiger-tester-0.1.15.zip','D1Reimagined-tester-0.1.15.zip']);
 assert.equal(r.assets[1].browser_download_url,'https://d1reimagined.com/downloads/0.1.15/D1Reimagined-tester-0.1.15.zip');
 assert.equal(r.assets[0].digest,'sha256:'+sha);assert.equal(env.RELEASES.ops.get,0);
});

test('a download counts one R2 read; the cached copy counts nothing',async()=>{
 const env=await seeded(),cache=memoryCache(),c=ctx();
 const a=await download(get('/downloads/0.1.15/ProjectTiger-tester-0.1.15.zip'),env,c,{cache});await c.done();
 assert.equal(a.status,200);assert.deepEqual([...new Uint8Array(await a.arrayBuffer())],[1,2,3]);
 const b=await download(get('/downloads/0.1.15/ProjectTiger-tester-0.1.15.zip'),env,ctx(),{cache});
 assert.equal(b.status,200);assert.equal(env.RELEASES.ops.get,1);
 assert.equal((await env.DB.prepare('SELECT n FROM r2_counters WHERE k LIKE ?').bind('reads:%').first()).n,1);
});

test('at the daily read cap downloads pause (503) and R2 is not touched',async()=>{
 const env=await seeded(),now=Date.parse('2026-12-11T12:00:00Z');
 env.DB.raw.prepare('INSERT INTO r2_counters(k,n) VALUES(?,?)').run('reads:2026-12-11',READS_PER_DAY);
 const r=await download(get('/downloads/0.1.15/ProjectTiger-tester-0.1.15.zip'),env,ctx(),{cache:memoryCache(),now});
 assert.equal(r.status,503);assert.equal(r.headers.get('X-Downloads-Paused'),'cap');assert.equal(env.RELEASES.ops.get,0);
 assert.equal(env.DB.raw.prepare('SELECT n FROM r2_counters WHERE k=?').get('reads:2026-12-11').n,READS_PER_DAY);
});

test('a counter that cannot be read or written pauses downloads (fail closed)',async()=>{
 const env=await seeded({failing:true});
 const r=await download(get('/downloads/0.1.15/ProjectTiger-tester-0.1.15.zip'),env,ctx(),{cache:memoryCache()});
 assert.equal(r.status,503);assert.equal(r.headers.get('X-Downloads-Paused'),'counter');assert.equal(env.RELEASES.ops.get,0);
});

test('the counter is atomic at the cap',async()=>{
 const env={DB:await db()};
 for(let i=0;i<3;i++)assert.equal(await take(env,'k',3),true);
 assert.equal(await take(env,'k',3),false);
});

test('an upload that would pass the storage budget is refused before any write',async()=>{
 const env=await seeded(),size=STORAGE_BUDGET;
 const req=new Request(`https://d1reimagined.com/api/internal/releases/upload/0.1.16?sha256=${'b'.repeat(64)}&size=${size}&uploads`,{method:'POST'});
 await assert.rejects(upload(req,env,'0.1.16'),e=>e.code==='storage_budget'&&e.status===409);
 assert.equal(env.RELEASES.ops.put,0);
});

test('publish needs the uploaded object, with its size',async()=>{
 const env=await seeded(),body=t=>new Request('https://x/',{method:'POST',body:JSON.stringify({tag:'0.1.16',assets:[{name:'ProjectTiger-tester-0.1.16.zip',sha256:'c'.repeat(64),size:t}]})});
 await assert.rejects(publish(body(3),env),e=>e.code==='asset_not_uploaded');
 env.RELEASES.objects.set(`0.1.16/${'c'.repeat(64)}`,new Uint8Array(3));
 assert.deepEqual(await publish(body(3),env,{now:Date.parse('2026-12-12T00:00:00Z')}),{tag:'0.1.16',assets:1});
 assert.equal((await latest(env,'https://d1reimagined.com')).tag_name,'0.1.16');
});

test('retention keeps the latest 3 releases and deletes the rest',async()=>{
 const env={DB:await db(),RELEASES:r2()};
 for(let i=1;i<=5;i++){const s=String(i).repeat(64),tag=`0.1.${i}`;env.RELEASES.objects.set(`${tag}/${s}`,new Uint8Array(10));
  await env.DB.prepare("INSERT INTO releases(tag,name,published_at,assets,state) VALUES(?,?,?,?,'live')").bind(tag,tag,`2026-12-0${i}T00:00:00Z`,JSON.stringify([{name:`ProjectTiger-tester-${tag}.zip`,sha256:s,size:10,object:`${tag}/${s}`}])).run();}
 env.RELEASES.objects.set('stray/object',new Uint8Array(1));
 const r=await retention(env);
 assert.deepEqual(r.kept,['0.1.5','0.1.4','0.1.3']);assert.deepEqual(r.dropped,['0.1.2','0.1.1']);
 assert.deepEqual([...env.RELEASES.objects.keys()].sort(),['0.1.3/'+'3'.repeat(64),'0.1.4/'+'4'.repeat(64),'0.1.5/'+'5'.repeat(64)]);
 assert.equal((await latest(env,'https://d1reimagined.com')).tag_name,'0.1.5');
});

test('unknown files and bad paths are 404, never an R2 read',async()=>{
 const env=await seeded();
 for(const p of ['/downloads/0.1.15/other.zip','/downloads/../x','/downloads/0.1.15/a/b'])
  await assert.rejects(download(get(p),env,ctx(),{cache:memoryCache()}),e=>e.status===404);
 assert.equal(env.RELEASES.ops.get,0);
});
