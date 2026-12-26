// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Tester crash, log and bug reports: POST https://d1reimagined.com/api/reports (multipart/form-data).
// Contract (pinned with the launcher):
//  - part "meta" (application/json): schema 1, see META below;
//  - parts "file" (repeatable): application/gzip or application/zip, at most 8 files and 25 MB in total.
//  - meta.upload_uid (0.1.12 on, optional): UUID v4 made once when the launcher queues the report, kept across retries;
//    a repeat within 7 days answers 201 with the first report's id and is not stored again.
//  Responses: 201 {"id":"R-XXXXXXXX"}, 400 {"error"}, 413, 429 (per IP and per install_id, 10 an hour), 503 (backend down
//  or reports not open; the launcher keeps the report and retries later).
// The Worker validates, gives the report an id, and forwards the body unchanged to the report ingest on the VPS
// (REPORTS_INGEST_URL, a Worker secret), signed with X-D1-Signature = hex HMAC-SHA256(REPORTS_HMAC_SECRET, ts + "." + id + "." + body).
// After the VPS accepts it, a short notice goes to the staff #mod-chat channel: never file contents, the contact
// field or install_id. Nothing about a report is logged beyond its id, kind and outcome.
import {discordApi,guildNames,guildId} from './discord-automation.mjs';
import {updatesEnv} from './discord-updates.mjs';

export const MAX_FILES=8,MAX_FILE_BYTES=25*1024*1024,MAX_BODY=MAX_FILE_BYTES+512*1024,HOURLY_LIMIT=10;
const KINDS=new Set(['crash','log','bug']);
const FILE_TYPES=new Set(['application/gzip','application/x-gzip','application/zip','application/x-zip-compressed']);
const CROCKFORD='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
// Lengths count Unicode code points, as the launcher truncates them (an emoji is one, not two UTF-16 units).
const str=(max,{nullable=false,min=0}={})=>v=>(nullable&&v===null)||(typeof v==='string'&&[...v].length>=min&&[...v].length<=max);
const META={
 schema:v=>v===1,
 kind:v=>KINDS.has(v),
 // "" and ram_gb 0 mean the launcher could not tell (a dev build, a failed hardware query).
 launcher_version:str(64,{min:1}),release:str(32),emulator_rev:str(64),
 os:str(200),cpu:str(200),gpu:str(200),
 ram_gb:v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=4096,
 activity:str(200,{nullable:true}),
 occurred_at:v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/.test(v)&&!Number.isNaN(Date.parse(v)),
 install_id:v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v),
 description:str(4000),
 contact:str(200,{nullable:true}),
};
// tester: the tester id the address answer gave the launcher (from 0.1.7), so staff can tell who sent a report.
const OPTIONAL={relay_session:v=>v===null||(typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v)),
 tester:v=>v===null||(typeof v==='string'&&/^t[0-9a-z]{8}$/.test(v)),
 upload_uid:v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v)};

const json=(status,obj,headers={})=>new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}});
const fail=(status,error,headers)=>json(status,{error},headers);
const hex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
const sha256=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));

export function reportId(bytes=crypto.getRandomValues(new Uint8Array(5))){
 let bits=0n;for(const b of bytes)bits=(bits<<8n)|BigInt(b);
 let out='';for(let i=7;i>=0;i--)out+=CROCKFORD[Number((bits>>BigInt(i*5))&31n)];
 return 'R-'+out;
}

export function checkMeta(meta){
 if(!meta||typeof meta!=='object'||Array.isArray(meta))return 'meta must be a JSON object';
 for(const [k,ok] of Object.entries(META))if(!(k in meta)||!ok(meta[k]))return `meta.${k} is missing or invalid`;
 for(const k of Object.keys(meta))if(!(k in META)&&!(k in OPTIONAL))return `meta.${k} is not part of schema 1`;
 for(const [k,ok] of Object.entries(OPTIONAL))if(k in meta&&!ok(meta[k]))return `meta.${k} is invalid`;
 return null;
}

export async function sign(secret,ts,id,body){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const prefix=new TextEncoder().encode(`${ts}.${id}.`),msg=new Uint8Array(prefix.length+body.byteLength);
 msg.set(prefix);msg.set(new Uint8Array(body),prefix.length);
 return hex(await crypto.subtle.sign('HMAC',key,msg));
}

// One bucket per hour; rows are cleared by the daily cron. Stores a hash of the IP, never the address.
async function overLimit(env,ip,installId,now){
 const hour=Math.floor(now/3600000),buckets=[`rep:${hour}:ip:${(await sha256('d1-reports|'+ip)).slice(0,24)}`,`rep:${hour}:in:${installId.toLowerCase()}`];
 const counts=await env.DB.batch(buckets.map(b=>env.DB.prepare('INSERT INTO rate_limits(bucket,count) VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(b)));
 return counts.some(r=>(r.results?.[0]?.count||0)>HOURLY_LIMIT);
}
// Repeat uploads (meta.upload_uid): the id a uid was stored as. Recorded only after the VPS has stored the report, so a
// failed forward never answers a later retry with an id that does not exist (two near-simultaneous sends can still
// both be stored; the dashboard merges those as the same run). A missing table or a D1 error means no repeat check.
export const UPLOAD_UID_MS=7*86400000;
async function firstUpload(env,uid,now){
 const row=await env.DB.prepare('SELECT report_id FROM report_uploads WHERE uid=? AND created_at>=?').bind(uid,now-UPLOAD_UID_MS).first();
 return row?.report_id||null;
}
const recordUpload=(env,uid,id,now)=>env.DB.prepare('INSERT INTO report_uploads(uid,report_id,created_at) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET report_id=excluded.report_id,created_at=excluded.created_at').bind(uid,id,now).run();
export const pruneReportUploads=(env,now=Date.now())=>env.DB.prepare('DELETE FROM report_uploads WHERE created_at < ?').bind(now-UPLOAD_UID_MS).run();
export const pruneReportLimits=(env,now=Date.now())=>env.DB.prepare("DELETE FROM rate_limits WHERE bucket LIKE 'rep:%' AND bucket < ?").bind(`rep:${Math.floor(now/3600000)-48}`).run();

const clip=(s,n)=>{const c=[...String(s??'').replace(/[\u0000-\u001f\u007f]+/g,' ').trim()];return c.length>n?c.slice(0,n-1).join('')+'…':c.join('');};
// Discord markdown and mentions are neutralised; allowed_mentions is empty as well.
const quiet=s=>s.replace(/([\\`*_~|>#[\]])/g,'\\$1').replace(/@/g,'@\u200b');
export function noticeText(id,meta,files){
 const first=clip(String(meta.description||'').split(/\r?\n/).find(l=>l.trim())||'(no description)',200);
 const list=files.map(f=>`${clip(f.name,60)} (${Math.max(1,Math.round(f.size/1024))} KB)`).join(', ')||'none';
 return [`**New tester report ${id}**: ${meta.kind}, release ${quiet(clip(meta.release,32))||'unknown'}${meta.activity?`, activity ${quiet(clip(meta.activity,80))}`:''}`,
  `${quiet(clip(meta.os,80))||'OS unknown'} · ${quiet(clip(meta.gpu,80))||'GPU unknown'}`,`> ${quiet(first)}`,`Files: ${quiet(list)}${meta.relay_session?' · hosted session: server logs attached when found':''}`,
  '-# Open it on the staff page on the VPS. Logs can hold personal data: do not repost them publicly.'].join('\n');
}

export async function notifyStaff(env,id,meta,files,load=fetch){
 if(!env.DISCORD_BOT_TOKEN||!guildId(env))return {skipped:'no bot'};
 const channel=(await guildNames(env,load)).channels['mod-chat'];
 if(!channel)return {skipped:'no mod-chat channel'};
 return discordApi(updatesEnv(env),'POST',`/channels/${channel.id}/messages`,{body:{content:noticeText(id,meta,files),allowed_mentions:{parse:[]}},reason:'Tester report notice'},load);
}

export async function handleReport(request,env,ctx,{now=Date.now(),load=fetch}={}){
 if(new URL(request.url).hostname!=='d1reimagined.com')return fail(404,'not_found');// preview hosts never collect
 if(request.method!=='POST')return fail(405,'method_not_allowed',{Allow:'POST'});
 if(request.headers.get('origin'))return fail(403,'browser_submission_forbidden');// the launcher only, never a web page
 if(env.REPORTS_ENABLED!=='1'||!env.REPORTS_INGEST_URL||!env.REPORTS_HMAC_SECRET)return fail(503,'reports_not_open',{'Retry-After':'3600'});
 const type=request.headers.get('content-type')||'';
 if(!/^multipart\/form-data;\s*boundary=/i.test(type))return fail(400,'expected multipart/form-data');
 const declared=Number(request.headers.get('content-length')||0);
 if(declared>MAX_BODY)return fail(413,'too_large');
 const body=await request.arrayBuffer();
 if(body.byteLength>MAX_BODY)return fail(413,'too_large');
 let form;
 try{form=await new Request('https://parse.invalid/',{method:'POST',headers:{'content-type':type},body}).formData();}catch{return fail(400,'unreadable multipart body');}
 let meta=null,metaParts=0;const files=[];
 for(const [name,value] of form.entries()){
  if(name==='meta'){metaParts++;try{meta=JSON.parse(typeof value==='string'?value:await value.text());}catch{return fail(400,'meta is not JSON');}}
  else if(name==='file'){if(typeof value==='string')return fail(400,'file parts must be files');files.push(value);}
  else return fail(400,`unexpected part ${String(name).slice(0,40)}`);
 }
 if(metaParts!==1)return fail(400,'exactly one meta part is required');
 const problem=checkMeta(meta);if(problem)return fail(400,problem);
 if(files.length>MAX_FILES)return fail(400,`at most ${MAX_FILES} files`);
 let total=0;
 for(const f of files){
  if(!FILE_TYPES.has((f.type||'').toLowerCase())||!/\.(gz|zip)$/i.test(f.name||''))return fail(400,'files must be .gz or .zip (application/gzip or application/zip)');
  if(!f.size)return fail(400,'empty file');
  total+=f.size;
 }
 if(total>MAX_FILE_BYTES)return fail(413,'too_large');
 if(meta.upload_uid){// a retry of a report already stored: same answer, not stored or counted again
  const first=await firstUpload(env,meta.upload_uid,now).catch(()=>null);
  if(first){console.log(JSON.stringify({event:'report_repeat',id:first}));return json(201,{id:first});}
 }
 if(await overLimit(env,request.headers.get('cf-connecting-ip')||'unknown',meta.install_id,now).catch(()=>false))return fail(429,'rate_limited',{'Retry-After':'3600'});
 const id=reportId(),ts=String(Math.floor(now/1000));
 let forwarded;
 try{
  forwarded=await load(env.REPORTS_INGEST_URL,{method:'POST',body,signal:AbortSignal.timeout(25000),
   headers:{'Content-Type':type,'X-D1-Report-Id':id,'X-D1-Timestamp':ts,'X-D1-Signature':await sign(env.REPORTS_HMAC_SECRET,ts,id,body)}});
 }catch{forwarded=null;}
 if(forwarded?.status!==201){
  console.log(JSON.stringify({event:'report_forward_failed',id,status:forwarded?.status||0}));
  return fail(503,'backend_unavailable',{'Retry-After':'600'});
 }
 if(meta.upload_uid)await recordUpload(env,meta.upload_uid,id,now).catch(()=>{});
 console.log(JSON.stringify({event:'report_accepted',id,kind:meta.kind,files:files.length}));
 const notice=notifyStaff(env,id,meta,files.map(f=>({name:f.name,size:f.size})),load).catch(()=>null);
 if(ctx?.waitUntil)ctx.waitUntil(notice);else await notice;
 return json(201,{id});
}
