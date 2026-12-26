// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Maintenance notice (15 Dec 2026): {"version":1} or {"version":1,"start":<unix seconds UTC, 0 = no time>,"message":"..."}
// served at GET /api/notice, never cached. A notice with start > 0 stops being served 5 minutes after start; start 0 is
// served until cleared. Any storage error serves the empty notice (the launcher never sees an error).
import {Rejection,readLimited} from './validation.mjs';

export const DEFAULT={version:1};
export const TTL_SECONDS=300;
const CONTROL=/[\x00-\x1f\x7f-\x9f]/,SEPARATORS=[String.fromCharCode(0x2028),String.fromCharCode(0x2029)];

export function check(body){
 if(!body||typeof body!=='object'||Array.isArray(body))throw new Rejection('notice_not_an_object',400);
 if(Object.keys(body).some(k=>!['version','start','message'].includes(k)))throw new Rejection('notice_fields',400);
 if(body.version!==1)throw new Rejection('notice_version',400);
 if(body.start===undefined&&body.message===undefined)return {version:1};
 if(typeof body.start!=='number'||!Number.isSafeInteger(body.start)||body.start<0)throw new Rejection('notice_start',400);
 if(typeof body.message!=='string')throw new Rejection('notice_message',400);
 const message=body.message.trim();
 if(!message||new TextEncoder().encode(message).length>200||CONTROL.test(message)||SEPARATORS.some(c=>message.includes(c)))throw new Rejection('notice_message',400);
 return {version:1,start:body.start,message};
}

export async function read(env,{now=Date.now()}={}){
 try{
  const row=await env.DB.prepare('SELECT body FROM site_notice WHERE id=1').first();
  if(!row)return DEFAULT;
  const n=check(JSON.parse(row.body));
  if(n.start>0&&Math.floor(now/1000)>=n.start+TTL_SECONDS)return DEFAULT;
  return n;
 }catch(e){console.log(JSON.stringify({event:'notice_read_failed',error:String(e).slice(0,200)}));return DEFAULT;}
}

export async function serve(request,env,{now=Date.now()}={}){
 return new Response(request.method==='HEAD'?null:JSON.stringify(await read(env,{now})),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}

export async function write(request,env,{now=Date.now()}={}){
 if(request.method==='DELETE'){await env.DB.prepare('DELETE FROM site_notice WHERE id=1').run();return DEFAULT;}
 let body;
 try{body=JSON.parse(new TextDecoder().decode(await readLimited(request,4096)));}catch(e){if(e instanceof Rejection)throw e;throw new Rejection('notice_json',400);}
 const clean=check(body);
 if(clean.message===undefined){await env.DB.prepare('DELETE FROM site_notice WHERE id=1').run();return clean;}
 await env.DB.prepare('INSERT INTO site_notice(id,body,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at')
  .bind(JSON.stringify(clean),new Date(now).toISOString()).run();
 return clean;
}
