// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Remote client knobs (penicillin, 12 Dec 2026): {"version":1,"env":{"D1_X":"1",...}} served at GET /api/client-knobs.
// The launcher fetches it once per game start and applies only D1_* keys (never D1_LAUNCHER_*), the tester's own
// settings winning. Values are short plain tokens: no paths, URLs, keys or spaces, so a knob can switch client code
// that already ships but never point it somewhere. Edge-cached 60 s, so at most one D1 read per minute per location.
import {Rejection,readLimited} from './validation.mjs';

export const DEFAULT={version:1,env:{}};
const KEY=/^D1_[A-Z0-9_]{1,60}$/,VALUE=/^[A-Za-z0-9._,+-]{0,64}$/;

export function check(body){
 if(!body||typeof body!=='object'||Array.isArray(body))throw new Rejection('knobs_not_an_object',400);
 if(body.version!==1)throw new Rejection('knobs_version',400);
 const env=body.env;
 if(!env||typeof env!=='object'||Array.isArray(env))throw new Rejection('knobs_env',400);
 const keys=Object.keys(env);
 if(keys.length>64)throw new Rejection('knobs_too_many',400);
 const out={};
 for(const k of keys.sort()){
  const v=env[k];
  if(!KEY.test(k)||k.startsWith('D1_LAUNCHER_'))throw new Rejection('knobs_key',400);
  if(typeof v!=='string'||!VALUE.test(v))throw new Rejection('knobs_value',400);
  out[k]=v;
 }
 return {version:1,env:out};
}

export async function read(env){
 try{
  const row=await env.DB.prepare('SELECT body FROM client_knobs WHERE id=1').first();
  return row?check(JSON.parse(row.body)):DEFAULT;
 }catch(e){console.log(JSON.stringify({event:'client_knobs_read_failed',error:String(e).slice(0,200)}));return DEFAULT;}
}

export async function serve(request,env,ctx,{cache=globalThis.caches?.default}={}){
 const key=new Request(new URL('/api/client-knobs',request.url).toString());
 const hit=cache&&await cache.match(key);
 if(hit)return hit;
 const res=new Response(JSON.stringify(await read(env)),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=60'}});
 if(cache)ctx.waitUntil(cache.put(key,res.clone()));
 return res;
}

export async function write(request,env,{now=Date.now()}={}){
 let body;
 try{body=JSON.parse(new TextDecoder().decode(await readLimited(request,16384)));}catch(e){if(e instanceof Rejection)throw e;throw new Rejection('knobs_json',400);}
 const clean=check(body);
 await env.DB.prepare('INSERT INTO client_knobs(id,body,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,updated_at=excluded.updated_at')
  .bind(JSON.stringify(clean),new Date(now).toISOString()).run();
 return clean;
}
