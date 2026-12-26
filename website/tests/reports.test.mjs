// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {handleReport,reportId,noticeText,checkMeta,pruneReportUploads} from '../worker/reports.mjs';

const SECRET='s'.repeat(64),URL_='https://reports-ingest.example/ingest/v1/reports';
const META={schema:1,kind:'crash',launcher_version:'0.1.5',release:'0.1.5',emulator_rev:'45029954',os:'Windows 11 23H2',cpu:'Ryzen 5 5600',gpu:'RTX 3060',ram_gb:16,activity:'A Guardian Rises',
 occurred_at:'2026-12-07T10:00:00Z',install_id:'7c9e6679-7425-40de-944b-e07fc1f90ae7',description:'Crashed at the hangar @everyone\nsecond line with C:\\Users\\<user>',contact:'someone#1234',relay_session:null};

function fakeDb(){
 const counts=new Map(),uploads=new Map();
 const first=async(sql,a)=>{if(/FROM report_uploads/.test(sql)){const r=uploads.get(a[0]);return r&&r.created_at>=a[1]?{report_id:r.report_id}:null;}return null;};
 const run=async(sql,a)=>{if(/INSERT INTO report_uploads/.test(sql))uploads.set(a[0],{report_id:a[1],created_at:a[2]});
  else if(/DELETE FROM report_uploads/.test(sql))for(const [k,v] of uploads)if(v.created_at<a[0])uploads.delete(k);return {success:true};};
 return {counts,uploads,prepare(sql){let args=[];const st={bind:(...a)=>{args=a;return st;},sql:()=>sql,args:()=>args,first:()=>first(sql,args),run:()=>run(sql,args)};return st;},
  async batch(sts){return sts.map(st=>{const b=st.args()[0];counts.set(b,(counts.get(b)||0)+1);return {results:[{count:counts.get(b)}]};});}};
}
function setup({status=201,throws=false}={}){
 const calls=[],posts=[];
 const load=async(url,init={})=>{
  calls.push({url:String(url),init});
  if(String(url)===URL_){if(throws)throw new Error('down');return new Response('{}',{status});}
  if(String(url).endsWith('/channels')&&(!init.method||init.method==='GET'))return Response.json([{id:'900000000000000001',name:'mod-chat',type:0},{id:'900000000000000002',name:'general',type:0}]);
  if(String(url).endsWith('/roles'))return Response.json([]);
  if(String(url).includes('/channels/900000000000000001/messages')){posts.push(JSON.parse(init.body));return Response.json({id:'1'});}
  return new Response('{}',{status:404});
 };
 const env={DB:fakeDb(),REPORTS_ENABLED:'1',REPORTS_INGEST_URL:URL_,REPORTS_HMAC_SECRET:SECRET,DISCORD_BOT_TOKEN:'bot',DISCORD_GUILD_ID:'100000000000000001',DISCORD_UPDATES_DRY_RUN:'0'};
 return {env,calls,posts,load};
}
const form=(meta=META,files=[['shad_log.txt.gz','application/gzip',new Uint8Array([31,139,8,0,1,2,3])]])=>{
 const f=new FormData();f.append('meta',new Blob([JSON.stringify(meta)],{type:'application/json'}));
 for(const [name,type,data] of files)f.append('file',new File([data],name,{type}));return f;
};
const send=async (s,body=form(),{host='d1reimagined.com',method='POST',headers={},now=Date.parse('2026-12-07T12:00:00Z')}={})=>{
 const req=new Request(`https://${host}/api/reports`,{method,body:method==='POST'?body:undefined,headers:{'CF-Connecting-IP':'203.0.113.9',...headers}});
 // Node's FormData encoder may stream: give the route a fixed Content-Length like a real client.
 const buf=method==='POST'?await req.arrayBuffer():null;
 const fixed=new Request(req.url,{method,body:buf,headers:{...Object.fromEntries(req.headers),...(buf?{'content-length':String(buf.byteLength)}:{})}});
 const res=await handleReport(fixed,s.env,null,{now,load:s.load});
 return {res,body:await res.json(),sent:buf};
};

test('report ids are R- and 8 Crockford base32 characters',()=>{
 assert.equal(reportId(new Uint8Array([0,0,0,0,0])),'R-00000000');
 assert.equal(reportId(new Uint8Array([255,255,255,255,255])),'R-ZZZZZZZZ');
 for(let i=0;i<50;i++)assert.match(reportId(),/^R-[0-9A-HJKMNP-TV-Z]{8}$/);
});

test('a valid report is forwarded byte for byte, signed, and staff get a notice without contents, contact or install_id',async()=>{
 const s=setup(),{res,body,sent}=await send(s);
 assert.equal(res.status,201);assert.match(body.id,/^R-[0-9A-HJKMNP-TV-Z]{8}$/);
 const fwd=s.calls.find(c=>c.url===URL_),h=fwd.init.headers;
 assert.deepEqual(new Uint8Array(fwd.init.body),new Uint8Array(sent),'body unchanged');
 assert.equal(h['X-D1-Report-Id'],body.id);assert.equal(h['X-D1-Timestamp'],String(Date.parse('2026-12-07T12:00:00Z')/1000));
 const want=createHmac('sha256',SECRET).update(Buffer.concat([Buffer.from(`${h['X-D1-Timestamp']}.${body.id}.`),Buffer.from(sent)])).digest('hex');
 assert.equal(h['X-D1-Signature'],want);
 assert.equal(s.posts.length,1);const notice=s.posts[0];
 assert.deepEqual(notice.allowed_mentions,{parse:[]});
 assert.ok(notice.content.includes(body.id)&&notice.content.includes('crash')&&notice.content.includes('shad\\_log.txt.gz'));
 assert.ok(!notice.content.includes('someone#1234')&&!notice.content.includes(META.install_id)&&!notice.content.includes('second line'));
 assert.ok(notice.content.includes('@\u200beveryone'),'mentions are neutralised');
});

test('hosts, methods, origins and the open switch',async()=>{
 assert.equal((await send(setup(),form(),{host:'live-data-d1reimagined.example-0000.workers.dev'})).res.status,404);
 assert.equal((await send(setup(),null,{method:'GET'})).res.status,405);
 assert.equal((await send(setup(),form(),{headers:{Origin:'https://evil.example'}})).res.status,403);
 const closed=setup();delete closed.env.REPORTS_ENABLED;
 const r=await send(closed);assert.equal(r.res.status,503);assert.equal(r.body.error,'reports_not_open');
 assert.equal(closed.calls.length,0,'nothing is forwarded while closed');
 const noUrl=setup();delete noUrl.env.REPORTS_INGEST_URL;assert.equal((await send(noUrl)).body.error,'reports_not_open','the VPS address is a secret; missing means closed');
});

test('schema, files and size are checked before anything is forwarded',async()=>{
 const cases=[
  [{...META,install_id:'not-a-uuid'},'meta.install_id'],[{...META,description:'x'.repeat(4001)},'meta.description'],
  [{...META,kind:'other'},'meta.kind'],[{...META,extra:1},'meta.extra'],[{...META,schema:2},'meta.schema'],
  [{...META,relay_session:'../x'},'meta.relay_session'],[(({os,...m})=>m)(META),'meta.os'],
 ];
 for(const [meta,field] of cases){const s=setup(),{res,body}=await send(s,form(meta));assert.equal(res.status,400,field);assert.ok(body.error.includes(field),body.error);assert.equal(s.calls.length,0);}
 assert.equal(checkMeta({...META,relay_session:'sess-42'}),null);
 assert.equal(checkMeta({...META,tester:'tbbbbbbbb'}),null);assert.equal(checkMeta({...META,tester:null}),null);
 assert.match(checkMeta({...META,tester:'Alex'}),/meta\.tester/);assert.match(checkMeta({...META,tester:'t'+'a'.repeat(20)}),/meta\.tester/);
 // The launcher sends "" and 0 when it cannot tell, and limits typed text by code points.
 assert.equal(checkMeta({...META,release:'',emulator_rev:'',os:'',cpu:'',gpu:'',ram_gb:0}),null);
 assert.ok(checkMeta({...META,launcher_version:''}).includes('meta.launcher_version'));
 assert.ok(checkMeta({...META,ram_gb:-1}).includes('meta.ram_gb'));
 assert.equal(checkMeta({...META,description:'😀'.repeat(4000),contact:'😀'.repeat(200)}),null,'4000 emoji are 4000 code points');
 assert.ok(checkMeta({...META,description:'😀'.repeat(4001)}).includes('meta.description'));
 assert.equal(checkMeta((({relay_session,...m})=>m)(META)),null,'relay_session is optional');
 const nine=Array.from({length:9},(_,i)=>[`f${i}.gz`,'application/gzip',new Uint8Array([1])]);
 assert.equal((await send(setup(),form(META,nine))).res.status,400);
 assert.equal((await send(setup(),form(META,[['notes.txt','text/plain',new Uint8Array([1])]]))).res.status,400);
 assert.equal((await send(setup(),form(META,[['bug-report.zip','application/zip',new Uint8Array([80,75,3,4])]]))).res.status,201,'one redacted zip is fine');
 const big=new Uint8Array(13*1024*1024);
 assert.equal((await send(setup(),form(META,[['a.gz','application/gzip',big],['b.gz','application/gzip',big]]))).res.status,413);
 const two=new FormData();two.append('meta',JSON.stringify(META));two.append('meta',JSON.stringify(META));
 assert.equal((await send(setup(),two)).res.status,400);
});

test('ten an hour per install and per IP, then 429',async()=>{
 const s=setup();
 for(let i=0;i<10;i++)assert.equal((await send(s)).res.status,201);
 const r=await send(s);assert.equal(r.res.status,429);assert.equal(r.res.headers.get('retry-after'),'3600');
 const other=await send(s,form({...META,install_id:'1c9e6679-7425-40de-944b-e07fc1f90ae7'}));assert.equal(other.res.status,429,'same IP');
 assert.ok([...s.env.DB.counts.keys()].every(k=>!k.includes('203.0.113.9')),'IP addresses are hashed');
 assert.equal((await send(s,form(),{now:Date.parse('2026-12-07T13:00:01Z')})).res.status,201,'next hour');
});

test('a down or refusing backend is a 503 the launcher retries, with no staff notice',async()=>{
 for(const opts of [{status:500},{status:401},{throws:true}]){const s=setup(opts),{res,body}=await send(s);assert.equal(res.status,503);assert.equal(body.error,'backend_unavailable');assert.equal(s.posts.length,0);}
});

test('notice text neutralises markdown and is short',()=>{
 const t=noticeText('R-ABCDEFGH',{...META,release:'**0.1.5**',description:'\n\n'+'a'.repeat(500)},[{name:'x_y.gz',size:2048}]);
 assert.ok(t.includes('\\*\\*0.1.5\\*\\*'));assert.ok(t.length<900);assert.ok(t.includes('x\\_y.gz (2 KB)'));
});

test('upload_uid: a retry of a stored report gets the first id back and is not forwarded, counted or noticed again',async()=>{
 const s=setup(),uid='3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b',meta={...META,upload_uid:uid},now=Date.parse('2026-12-07T12:00:00Z');
 const a=await send(s,form(meta),{now});assert.equal(a.res.status,201);
 const forwards=()=>s.calls.filter(c=>c.url===URL_).length;
 assert.equal(forwards(),1);assert.equal(s.posts.length,1);
 const b=await send(s,form(meta),{now:now+3600000});
 assert.equal(b.res.status,201);assert.deepEqual(b.body,{id:a.body.id});
 assert.equal(forwards(),1,'not forwarded again');assert.equal(s.posts.length,1,'no second staff notice');
 assert.equal([...s.env.DB.counts.values()].reduce((x,y)=>Math.max(x,y),0),1,'not counted against the hourly limit');
 const c=await send(s,form({...META}),{now:now+3600000});
 assert.notEqual(c.body.id,a.body.id,'no uid (older launchers): stored as a new report');assert.equal(forwards(),2);
 const d=await send(s,form(meta),{now:now+8*86400000});
 assert.equal(d.res.status,201);assert.notEqual(d.body.id,a.body.id,'after 7 days the uid is new again');assert.equal(forwards(),3);
 await pruneReportUploads(s.env,now+20*86400000);assert.equal(s.env.DB.uploads.size,0);
});

test('upload_uid: a failed forward records nothing, so the retry is stored',async()=>{
 const s=setup({status:500}),uid='0a1b2c3d-4e5f-4a6b-9c7d-8e9f0a1b2c3d',meta={...META,upload_uid:uid};
 const a=await send(s,form(meta));assert.equal(a.res.status,503);assert.equal(s.env.DB.uploads.size,0);
});

test('upload_uid must be a lower-case UUID v4',()=>{
 assert.equal(checkMeta({...META,upload_uid:'3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b'}),null);
 for(const bad of ['3F2B8C1E-9A4D-4E6F-8B2A-1C3D5E7F9A0B','3f2b8c1e-9a4d-1e6f-8b2a-1c3d5e7f9a0b','x',null,42])
  assert.match(checkMeta({...META,upload_uid:bad}),/upload_uid is invalid/);
});
