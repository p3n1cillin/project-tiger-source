// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// A player's own Guardians, for /guardian (companion.mjs).
//   PUT /api/internal/guardians (Bearer TESTER_KEYS_TOKEN) {"guardians":{"a…":[{"class","level","light","gear":[[slot,name]],
//       "factions":[[name,rank]],"quests":[name],"bounties":[name],"finished":[["Raid"|"Strike",name,count]]}]}}
//   from the VPS (ps4/hosting/d1-guardians-sync), only accounts whose save changed, at most 20 a call, one playing first.
//   An empty list takes the account's row away. An account the site does not have is passed over.
// Only its owner sees a row, and nothing of it is logged.
import {readLimited} from './validation.mjs';
import {ACCOUNT_RE} from './tester-account.mjs';

const BODY_MAX=400000,ACCOUNTS=20,GUARDIANS=3,ROWS=40,DAY=86400000;
const CLASSES=new Set(['','Titan','Hunter','Warlock']),KINDS=new Set(['Raid','Strike']);
const name=v=>typeof v==='string'&&v.length>0&&v.length<=80&&!/\p{Cc}/u.test(v),count=v=>Number.isInteger(v)&&v>=0&&v<=1e9;
const list=(v,...kinds)=>Array.isArray(v)&&v.length<=ROWS&&v.every(row=>kinds.length===1?kinds[0](row):Array.isArray(row)&&row.length===kinds.length&&kinds.every((ok,i)=>ok(row[i])));
const SHAPE={class:v=>CLASSES.has(v),level:count,light:v=>v===null||count(v),gear:v=>list(v,name,name),factions:v=>list(v,name,count),quests:v=>list(v,name),bounties:v=>list(v,name),finished:v=>list(v,k=>KINDS.has(k),name,count)};
const KEYS=Object.keys(SHAPE);
const valid=g=>!!g&&typeof g==='object'&&Object.keys(g).length===KEYS.length&&KEYS.every(k=>Object.hasOwn(g,k)&&SHAPE[k](g[k]));

export async function writeGuardians(request,env,now=Date.now()){
 let sent;try{sent=Object.entries(JSON.parse(new TextDecoder().decode(await readLimited(request,BODY_MAX))).guardians);}catch(error){if(error?.status===413)throw error;return {error:'bad_list'};}
 if(!sent.length||sent.length>ACCOUNTS||!sent.every(([a,gs])=>ACCOUNT_RE.test(a)&&Array.isArray(gs)&&gs.length<=GUARDIANS&&gs.every(valid)))return {error:'bad_list'};
 const at=new Date(now).toISOString();
 const done=await env.DB.batch(sent.map(([a,gs])=>gs.length
  ?env.DB.prepare('INSERT INTO guardians(account,payload,updated_at) SELECT ?1,?2,?3 WHERE EXISTS(SELECT 1 FROM tester_accounts WHERE account=?1) ON CONFLICT(account) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').bind(a,JSON.stringify(gs),at)
  :env.DB.prepare('DELETE FROM guardians WHERE account=?').bind(a)));
 return {ok:true,changed:done.reduce((n,r)=>n+r.meta.changes,0)};
}

export async function guardiansOf(env,account){
 const row=await env.DB.prepare('SELECT payload,updated_at FROM guardians WHERE account=?').bind(account).first();
 return row&&{guardians:JSON.parse(row.payload),updated_at:row.updated_at};
}

// Hosted saves go 90 days after the last play (ps4/hosting/d1-retention), so what is shown of them does too.
export const pruneGuardians=(env,now=Date.now())=>env.DB.prepare('DELETE FROM guardians WHERE updated_at<? OR account NOT IN (SELECT account FROM tester_accounts)').bind(new Date(now-90*DAY).toISOString()).run();
