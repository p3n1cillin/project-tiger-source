// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Tester releases on R2, behind hard caps that keep the bucket inside Cloudflare's R2 free tier (penicillin, 11 Dec 2026:
// "make sure it never goes over the free tier"). Deterministic, always on, fail closed: when a cap is reached or a counter
// cannot be read or written, the Worker refuses (503) rather than touch R2 uncounted.
//
// Free tier: 10 GB-month storage, 1M Class A (writes, lists) and 10M Class B (reads) a month; egress is free.
// Budgets here, about 70% of each:
//  - reads:   200,000 R2 reads a day (6M a month). Only Cache API misses reach R2 and only those are counted.
//  - storage: 7 GB. An upload that would take the bucket past it is refused; the daily cron keeps the latest 3 releases.
//  - writes:  500,000 Class A operations a month (uploads, lists), counted before each one.
// The bucket has no public access and no r2.dev URL: every read goes through GET /downloads/<tag>/<name> here, and every
// write through the authenticated /api/internal/releases/* endpoints here. Nothing else writes to the bucket.
import {Rejection} from './validation.mjs';

export const READS_PER_DAY=200000;
export const CLASS_A_PER_MONTH=500000;
export const STORAGE_BUDGET=7*1024**3;
export const KEEP_RELEASES=3;
const PART_MAX=95*1024**2; // a Worker request body is at most 100 MB; uploads above this go in parts

const day=(now=Date.now())=>new Date(now).toISOString().slice(0,10);
const month=(now=Date.now())=>new Date(now).toISOString().slice(0,7);
const tagOk=t=>/^v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(t);
const nameOk=n=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/.test(n);
const paused=(why)=>new Response('Downloads are paused for today (free-tier limit). Please try again tomorrow.\n',
 {status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Retry-After':'3600','Cache-Control':'no-store','X-Downloads-Paused':why}});

// One atomic step: add 1 to the counter unless it is already at the cap. Returns true when the operation may go ahead.
// Any database error throws, and every caller treats a throw as "refuse".
export async function take(env,key,cap){
 const row=await env.DB.prepare('INSERT INTO r2_counters(k,n) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET n=n+1 WHERE n<? RETURNING n')
  .bind(key,cap).first();
 return !!row&&Number(row.n)<=cap;
}
async function classA(env,now){if(!await take(env,'classA:'+month(now),CLASS_A_PER_MONTH))throw new Rejection('class_a_budget',503);}

// The release a launcher sees: GitHub's releases JSON shape, so the launcher's parser stays the same.
export async function latest(env,origin){
 const row=await env.DB.prepare("SELECT tag,name,published_at,assets FROM releases WHERE state='live' ORDER BY published_at DESC LIMIT 1").first();
 if(!row)throw new Rejection('not_found',404);
 const assets=JSON.parse(row.assets).flatMap(a=>[a.name,...(a.aliases||[])].map(n=>({name:n,size:a.size,digest:'sha256:'+a.sha256,
  content_type:a.content_type||'application/octet-stream',browser_download_url:`${origin}/downloads/${row.tag}/${n}`})));
 return {tag_name:row.tag,name:row.name||row.tag,published_at:row.published_at,assets};
}

async function assetFor(env,tag,name){
 const row=await env.DB.prepare("SELECT assets FROM releases WHERE tag=? AND state='live'").bind(tag).first();
 return row&&JSON.parse(row.assets).find(a=>a.name===name||(a.aliases||[]).includes(name));
}

// GET /downloads/<tag>/<name>. Cache hit: no R2 operation, nothing counted. Miss: count first (fail closed), then read R2.
export async function download(request,env,ctx,{cache=globalThis.caches?.default,now=Date.now()}={}){
 if(!['GET','HEAD'].includes(request.method))throw new Rejection('method_not_allowed',405);
 const m=new URL(request.url).pathname.match(/^\/downloads\/([^/]+)\/([^/]+)$/);
 if(!m||!tagOk(m[1])||!nameOk(m[2]))throw new Rejection('not_found',404);
 const [,tag,name]=m,key=new Request(new URL(`/downloads/${tag}/${name}`,request.url).toString());
 const hit=cache&&await cache.match(key);
 if(hit)return request.method==='HEAD'?new Response(null,hit):hit;
 let asset;
 try{
  asset=await assetFor(env,tag,name);
  if(!asset)throw new Rejection('not_found',404);
  if(!await take(env,'reads:'+day(now),READS_PER_DAY)){console.log(JSON.stringify({event:'downloads_paused',why:'daily_read_cap'}));return paused('cap');}
 }catch(error){
  if(error instanceof Rejection&&error.status===404)throw error;
  console.log(JSON.stringify({event:'downloads_paused',why:'counter_error',detail:String(error?.message||error).slice(0,120)}));
  return paused('counter');
 }
 const object=await env.RELEASES.get(asset.object);
 if(!object)throw new Rejection('not_found',404);
 const headers={'Content-Type':asset.content_type||'application/octet-stream','Content-Length':String(object.size),
  'Content-Disposition':`attachment; filename="${name}"`,'Cache-Control':'public, max-age=31536000, immutable','ETag':object.httpEtag||''};
 if(cache&&ctx?.waitUntil){const [a,b]=object.body.tee();ctx.waitUntil(cache.put(key,new Response(b,{headers})));return new Response(request.method==='HEAD'?null:a,{headers});}
 return new Response(request.method==='HEAD'?null:object.body,{headers});
}

// Bucket size, page by page. Each page is one Class A operation and is counted first.
export async function bucketBytes(env,now){
 let total=0,cursor,objects=[];
 do{await classA(env,now);const page=await env.RELEASES.list({cursor,limit:1000});for(const o of page.objects){total+=o.size;objects.push(o);}cursor=page.truncated?page.cursor:undefined;}while(cursor);
 return {total,objects};
}

// Upload one release file (the publish script on the server sends it; PUBLISH_TOKEN). The object key is
// <tag>/<sha256>: identical bytes under two names (ProjectTiger-* and the legacy D1Reimagined-*) are stored once.
// Small files: PUT ?sha256=&size=. Large files: POST ?uploads (start) → PUT ?uploadId=&part=N (≤95 MB each) → POST ?uploadId= (finish).
export async function upload(request,env,tag,{now=Date.now()}={}){
 const url=new URL(request.url),sha=url.searchParams.get('sha256')||'',size=Number(url.searchParams.get('size'));
 if(!tagOk(tag)||!/^[0-9a-f]{64}$/.test(sha)||!Number.isSafeInteger(size)||size<=0)throw new Rejection('invalid_upload',400);
 const key=`${tag}/${sha}`,uploadId=url.searchParams.get('uploadId');
 if(request.method==='PUT'&&!uploadId||request.method==='POST'&&url.searchParams.has('uploads')){
  const {total,objects}=await bucketBytes(env,now);
  if(objects.some(o=>o.key===key))return {key,exists:true};
  if(total+size>STORAGE_BUDGET)throw new Rejection('storage_budget',409);
  await classA(env,now);
  if(request.method==='POST'){const mp=await env.RELEASES.createMultipartUpload(key,{httpMetadata:{contentType:'application/octet-stream'}});return {key,uploadId:mp.uploadId};}
  if(size>PART_MAX)throw new Rejection('use_multipart',400);
  if(Number(request.headers.get('content-length'))!==size)throw new Rejection('size_mismatch',400);
  const put=await env.RELEASES.put(key,request.body,{sha256:sha,httpMetadata:{contentType:'application/octet-stream'}});
  return {key,size:put.size};
 }
 if(!uploadId)throw new Rejection('invalid_upload',400);
 const mp=env.RELEASES.resumeMultipartUpload(key,uploadId);
 if(request.method==='PUT'){
  const part=Number(url.searchParams.get('part'));
  if(!Number.isInteger(part)||part<1||part>10000)throw new Rejection('invalid_part',400);
  const length=Number(request.headers.get('content-length'));
  if(!(length>0&&length<=PART_MAX))throw new Rejection('invalid_part',400);
  await classA(env,now);
  return await mp.uploadPart(part,request.body);
 }
 if(request.method==='POST'){
  const parts=await request.json();
  if(!Array.isArray(parts)||!parts.length)throw new Rejection('invalid_parts',400);
  await classA(env,now);
  const done=await mp.complete(parts);
  if(done.size!==size){await env.RELEASES.delete(key);throw new Rejection('size_mismatch',400);}
  return {key,size:done.size};
 }
 if(request.method==='DELETE'){await mp.abort();return {aborted:true};}
 throw new Rejection('method_not_allowed',405);
}

// Make a release live once its files are uploaded. Body: {tag,name,published_at,assets:[{name,aliases?,sha256,size,content_type?}]}.
export async function publish(request,env,{now=Date.now()}={}){
 const r=await request.json();
 if(!tagOk(r?.tag)||!Array.isArray(r.assets)||!r.assets.length)throw new Rejection('invalid_release',400);
 const assets=[];
 for(const a of r.assets){
  const names=[a.name,...(a.aliases||[])];
  if(!names.every(nameOk)||!/^[0-9a-f]{64}$/.test(a.sha256)||!Number.isSafeInteger(a.size))throw new Rejection('invalid_asset',400);
  const object=`${r.tag}/${a.sha256}`,head=await env.RELEASES.head(object); // head is Class B; publishing is rare
  if(!head||head.size!==a.size)throw new Rejection('asset_not_uploaded',409);
  assets.push({name:a.name,aliases:a.aliases||[],sha256:a.sha256,size:a.size,content_type:a.content_type,object});
 }
 const published=r.published_at||new Date(now).toISOString();
 await env.DB.prepare("INSERT INTO releases(tag,name,published_at,assets,state) VALUES(?,?,?,?,'live') ON CONFLICT(tag) DO UPDATE SET name=excluded.name,published_at=excluded.published_at,assets=excluded.assets,state='live'")
  .bind(r.tag,String(r.name||r.tag).slice(0,120),published,JSON.stringify(assets)).run();
 return {tag:r.tag,assets:assets.length};
}

// Daily: keep the newest KEEP_RELEASES live releases and stay under STORAGE_BUDGET; delete every other object.
// Deletes are free on R2; the list pages are counted as Class A.
export async function retention(env,{now=Date.now()}={}){
 const rows=(await env.DB.prepare("SELECT tag,assets FROM releases WHERE state='live' ORDER BY published_at DESC").all()).results||[];
 const {objects}=await bucketBytes(env,now),size=new Map(objects.map(o=>[o.key,o.size]));
 const keep=new Set(),kept=[];let bytes=0;
 for(const row of rows){
  const keys=JSON.parse(row.assets).map(a=>a.object),add=keys.filter(k=>!keep.has(k)).reduce((s,k)=>s+(size.get(k)||0),0);
  if(kept.length>=KEEP_RELEASES||bytes+add>STORAGE_BUDGET)continue;
  kept.push(row.tag);bytes+=add;keys.forEach(k=>keep.add(k));
 }
 const remove=objects.map(o=>o.key).filter(k=>!keep.has(k));
 for(let i=0;i<remove.length;i+=1000)await env.RELEASES.delete(remove.slice(i,i+1000));
 const dropped=rows.map(r=>r.tag).filter(t=>!kept.includes(t));
 for(const t of dropped)await env.DB.prepare("UPDATE releases SET state='removed' WHERE tag=?").bind(t).run();
 await env.DB.prepare("DELETE FROM r2_counters WHERE k LIKE 'reads:%' AND k < ?").bind('reads:'+day(now-40*86400000)).run();
 return {kept,dropped,deleted:remove.length,bytes};
}
