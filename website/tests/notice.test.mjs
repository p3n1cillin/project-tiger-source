// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {check,read,serve,write,DEFAULT} from '../worker/notice.mjs';

async function db(){
 const d=new DatabaseSync(':memory:');d.exec(await readFile(new URL('../migrations/0029_site_notice.sql',import.meta.url),'utf8'));
 return {prepare(sql){let args=[];const st={bind:(...a)=>{args=a;return st;},first:async()=>d.prepare(sql).get(...args)??null,run:async()=>{d.prepare(sql).run(...args);return {success:true};}};return st;}};
}
const put=b=>new Request('https://d1reimagined.com/api/internal/notice',{method:'PUT',body:typeof b==='string'?b:JSON.stringify(b),headers:{'Content-Type':'application/json'}});
const T0=1_800_000_000;

test('no notice is the empty document', async()=>{
 assert.deepEqual(await read({DB:await db()}),{version:1});
 assert.deepEqual(DEFAULT,{version:1});
});

test('set then get, trimmed, with the contract headers', async()=>{
 const env={DB:await db()};
 assert.deepEqual(await write(put({version:1,start:T0,message:'  Servers restart soon  '}),env),{version:1,start:T0,message:'Servers restart soon'});
 const r=await serve(new Request('https://d1reimagined.com/api/notice'),env,{now:T0*1000});
 assert.equal(r.status,200);
 assert.equal(r.headers.get('Content-Type'),'application/json');
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 const text=await r.text();
 assert.ok(text.length<=4096);
 assert.deepEqual(JSON.parse(text),{version:1,start:T0,message:'Servers restart soon'});
});

test('a timed notice stops 300 s after start', async()=>{
 const env={DB:await db()};
 await write(put({version:1,start:T0,message:'Maintenance'}),env);
 assert.equal((await read(env,{now:(T0-3600)*1000})).message,'Maintenance');
 assert.equal((await read(env,{now:(T0+299)*1000})).message,'Maintenance');
 assert.deepEqual(await read(env,{now:(T0+300)*1000}),{version:1});
 assert.deepEqual(await read(env,{now:(T0+86400)*1000}),{version:1});
});

test('start 0 never expires', async()=>{
 const env={DB:await db()};
 await write(put({version:1,start:0,message:'Open ended'}),env);
 assert.deepEqual(await read(env,{now:(T0*10)*1000}),{version:1,start:0,message:'Open ended'});
});

test('clear by empty document and by DELETE', async()=>{
 const env={DB:await db()};
 await write(put({version:1,start:0,message:'x'}),env);
 assert.deepEqual(await write(put({version:1}),env),{version:1});
 assert.deepEqual(await read(env),{version:1});
 await write(put({version:1,start:0,message:'x'}),env);
 assert.deepEqual(await write(new Request('https://d1reimagined.com/api/internal/notice',{method:'DELETE'}),env),{version:1});
 assert.deepEqual(await read(env),{version:1});
});

test('invalid writes are rejected and change nothing', async()=>{
 const env={DB:await db()};
 await write(put({version:1,start:0,message:'keep'}),env);
 const bad=[
  {version:1,start:0,message:'a'.repeat(201)},
  {version:1,start:0,message:'é'.repeat(101)},
  {version:1,start:0,message:'two\nlines'},{version:1,start:0,message:'cr\rhere'},{version:1,start:0,message:'tab\there'},
  {version:1,start:0,message:'nul'+String.fromCharCode(0)},{version:1,start:0,message:'c1'+String.fromCharCode(0x85)},
  {version:1,start:0,message:'sep'+String.fromCharCode(0x2028)+'x'},{version:1,start:0,message:'sep'+String.fromCharCode(0x2029)+'x'},{version:1,start:0,message:'del'+String.fromCharCode(0x7f)},
  {version:1,start:0,message:'   '},{version:1,start:0,message:''},
  {version:1,start:-1,message:'x'},{version:1,start:1.5,message:'x'},{version:1,start:'5',message:'x'},{version:1,start:null,message:'x'},
  {version:1,start:1e300,message:'x'},{version:1,message:'x'},{version:1,start:0},
  {version:1,start:0,message:5},{version:1,start:0,message:['x']},{version:2,start:0,message:'x'},{version:'1',start:0,message:'x'},
  {version:1,start:0,message:'x',extra:1},[],null,'text',
 ];
 for(const b of bad)await assert.rejects(write(put(b),env),undefined,JSON.stringify(b));
 await assert.rejects(write(put('{not json'),env));
 await assert.rejects(write(put(JSON.stringify({version:1,start:0,message:'x',pad:'y'.repeat(5000)})),env));
 assert.equal((await read(env)).message,'keep');
 assert.equal(check({version:1,start:0,message:'a'.repeat(200)}).message.length,200);
 assert.equal(check({version:1,start:0,message:'é'.repeat(100)}).message.length,100);
});

test('a broken table serves the empty notice with 200, never an error', async()=>{
 const logs=[],log=console.log;console.log=m=>logs.push(m);
 try{
  const env={DB:{prepare(){return {first:async()=>{throw new Error('D1 down');}};}}};
  const r=await serve(new Request('https://d1reimagined.com/api/notice'),env);
  assert.equal(r.status,200);
  assert.deepEqual(await r.json(),{version:1});
 }finally{console.log=log;}
 assert.ok(logs.some(l=>String(l).includes('notice_read_failed')));
 const garbage={DB:{prepare(){return {first:async()=>({body:'not json'})};}}};
 assert.deepEqual(await read(garbage),{version:1});
});

test('routes: public GET, authenticated browserless writes only', async t=>{
 const secret=randomBytes(32).toString('hex');
 const modules=await Promise.all(['index','validation','discovery','mail','audience','mission','discord-bot','discord-automation','discord-updates','bug-triage','chat-triage','mission-notes','github','live-data','reports','tester-keys','tester-relay','tester-account','tester-link','web-session','companion','guardians','fireteams','patrol-events','friends','clans','source-docs','fleet-status','known-github','bug-intake','referrals','growth','social','live','releases','client-knobs','notice','mission-status','completions','status-embeds'].map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
 const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{RELEASES_TOKEN:secret},serviceBindings:{ASSETS:async()=>new Response('<html></html>',{headers:{'Content-Type':'text/html'}})}}));
 t.after(()=>mf.dispose());
 const d=await mf.getD1Database('DB');
 for(const sql of (await readFile(new URL('../migrations/0029_site_notice.sql',import.meta.url),'utf8')).split(';').filter(s=>s.trim()))await d.prepare(sql).run();
 const url='https://d1reimagined.com/api/internal/notice',auth={Authorization:'Bearer '+secret,'Content-Type':'application/json'};
 const body=JSON.stringify({version:1,start:0,message:'Maintenance tonight'});
 let r=await mf.dispatchFetch('https://d1reimagined.com/api/notice');
 assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.match(r.headers.get('Content-Type'),/^application\/json/);assert.deepEqual(await r.json(),{version:1});
 assert.equal((await mf.dispatchFetch(url,{method:'PUT',body,headers:{'Content-Type':'application/json'}})).status,401);
 assert.equal((await mf.dispatchFetch(url,{method:'PUT',body,headers:{...auth,Authorization:'Bearer wrong'}})).status,401);
 assert.equal((await mf.dispatchFetch(url,{method:'PUT',body,headers:{...auth,Origin:'https://d1reimagined.com'}})).status,403);
 assert.equal((await mf.dispatchFetch(url,{method:'POST',body,headers:auth})).status,405);
 assert.equal((await mf.dispatchFetch(url,{method:'PUT',body:JSON.stringify({version:1,start:-1,message:'x'}),headers:auth})).status,400);
 r=await mf.dispatchFetch('https://d1reimagined.com/api/notice');assert.deepEqual(await r.json(),{version:1});
 r=await mf.dispatchFetch(url,{method:'PUT',body,headers:auth});assert.equal(r.status,200);assert.deepEqual(await r.json(),{version:1,start:0,message:'Maintenance tonight'});
 r=await mf.dispatchFetch('https://d1reimagined.com/api/notice');assert.deepEqual(await r.json(),{version:1,start:0,message:'Maintenance tonight'});
 assert.equal((await mf.dispatchFetch(url,{method:'DELETE',headers:{'Content-Type':'application/json'}})).status,401);
 r=await mf.dispatchFetch(url,{method:'DELETE',headers:auth});assert.deepEqual(await r.json(),{version:1});
 r=await mf.dispatchFetch('https://d1reimagined.com/api/notice');assert.deepEqual(await r.json(),{version:1});
});
