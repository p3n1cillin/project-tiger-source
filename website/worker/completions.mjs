// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// GET /api/completions.tsv: counts only, per activity and world, since 14 Dec 2026 (cumulative), public, edge-cached 1 h.
// PUT /api/internal/completions {tsv}: written once a day by the VPS timer (RELEASES_TOKEN). Nothing per player is accepted or stored.
import {Rejection} from './validation.mjs';
import {makeState} from './discord-automation.mjs';
export const HEADER='activity\tworld\truns_started\tcompletions\tfirst_date\tlast_date';
const ROW=/^[A-Za-z0-9_.-]{1,64}\t[A-Za-z0-9_.,-]{1,200}\t\d{1,7}\t\d{1,7}\t\d{4}-\d{2}-\d{2}\t\d{4}-\d{2}-\d{2}$/;
export function checkCompletions(tsv){
 const lines=String(tsv||'').replace(/\r\n?/g,'\n').split('\n').filter(l=>l.trim());
 if(lines[0]!==HEADER)throw new Rejection('completions_header',400);
 const rows=lines.slice(1);
 if(!rows.length||rows.length>1000||rows.some(r=>!ROW.test(r)))throw new Rejection('completions_rows',400);
 return [HEADER,...rows].join('\n')+'\n';
}
export async function writeCompletions(request,env,{state=makeState(env.DB),cache=globalThis.caches?.default}={}){
 let body;try{body=await request.json();}catch{throw new Rejection('json',400);}
 const tsv=checkCompletions(body?.tsv);
 await state.set('completions:tsv',tsv);
 if(cache)try{await cache.delete(new Request(new URL('/api/completions.tsv',request.url).toString()));}catch{}
 return {ok:true,rows:tsv.split('\n').length-2};
}
export async function serveCompletions(request,env,ctx,{state=makeState(env.DB),cache=globalThis.caches?.default}={}){
 const key=new Request(new URL('/api/completions.tsv',request.url).toString());
 if(cache){const hit=await cache.match(key);if(hit)return hit;}
 let tsv=null;try{tsv=await state.get('completions:tsv');}catch{}
 const res=new Response(tsv||HEADER+'\n',{status:tsv?200:503,headers:{'content-type':'text/tab-separated-values; charset=utf-8','cache-control':tsv?'public, max-age=3600':'no-store','access-control-allow-origin':'*'}});
 if(tsv&&cache&&ctx?.waitUntil)ctx.waitUntil(cache.put(key,res.clone()));
 return res;
}
