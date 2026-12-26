// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Known-issue replies in #tester-chat and #general, run from the five-minute automation cron after bugTriage.
// When a tester posts a launcher report id (R-XXXXXXXX) or attaches a report zip, the bot matches it against the same
// SIGNATURES table as #bug-reports and, ONLY when a known issue matches, replies once with that fixed text. No match: no
// reply, one line in #moderation-log. It never quotes the message, a log or a report, and pings only the poster.
// A report id is looked up on the VPS ingest (GET /ingest/v1/summary, signed with REPORTS_HMAC_SECRET over the fixed body
// "summary"), which returns only the launcher's summary lines, never files, contact details or the install id.
// Own switch: live only when DISCORD_CHAT_TRIAGE_DRY_RUN is "0". State advances in dry run too, so going live never replays a backlog.
import {discordApi,guildNames,makeState,snowflakeTime} from './discord-automation.mjs';
import {facts,matchSignatures,readAttachments,LIMITS} from './bug-triage.mjs';
import {sign} from './reports.mjs';

const DAY=86400000;
export const chatEnv=env=>({...env,DISCORD_AUTOMATION_DRY_RUN:String(env.DISCORD_CHAT_TRIAGE_DRY_RUN??'1')});
export const CHANNELS=['tester-chat','general'];
export const HEAD='**Known issue (automatic)**';
const REPORT_ID=/\bR-[0-9A-HJKMNP-TV-Z]{8}\b/g;
const CDN=/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//;

// Report ids (at most 2) and report zips (at most 1) in one message.
export function asks(m){
 const ids=[...new Set(String(m.content||'').match(REPORT_ID)||[])].slice(0,2);
 const zips=(m.attachments||[]).filter(a=>CDN.test(a.url||'')&&/\.zip$/i.test(a.filename||'')&&a.size<=LIMITS.download).slice(0,1);
 return {ids,zips};
}

// The ingest summary as the files facts() reads: the same matching code for a posted zip and a posted id.
export function summaryFiles(j){
 const s=j?.summary||{},files=[];
 const rel=/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(j?.release||'')?j.release:'';
 files.push({name:'report.txt',dir:'',text:`summary:\n  last outcome: ${String(s.outcome||'').slice(0,300)}\n\n${rel?`launcher: Tester release ${rel}\n`:''}`});
 files.push({name:'destiny-launcher-events.log',dir:'launcher',text:'Play pressed\n'+(s.emu_started?'process started: shadPS4.exe\n':'')});
 if(s.refused)files.push({name:'boot-refused.txt',dir:'run',text:String(s.refused).slice(0,300)});
 return files;
}

export async function reportSummary(env,id,load,now){
 const base=String(env.REPORTS_INGEST_URL||''),url=base.replace(/\/reports\/?$/,'/summary');
 if(!env.REPORTS_HMAC_SECRET||url===base)return null;
 const ts=String(Math.floor(now/1000));
 const sig=await sign(env.REPORTS_HMAC_SECRET,ts,id,new TextEncoder().encode('summary'));
 let r;try{r=await load(url,{headers:{'X-D1-Report-Id':id,'X-D1-Timestamp':ts,'X-D1-Signature':sig},signal:AbortSignal.timeout(8000)});}catch{return null;}
 if(!r.ok)return null;
 return r.json().catch(()=>null);
}

export function replyText(f,hits){
 return [HEAD,...hits.map(h=>'• '+(typeof h.text==='function'?h.text(f):h.text)),
  '-# Written by the bot from your report. A developer can still follow up.'].join('\n').slice(0,1990);
}

// State: chat:since = when this job started (older messages are left alone); chat:<message id> = {at, hits}.
export async function chatTriage(env,{load=fetch,state=makeState(env.DB),now=Date.now(),budget=null}={}){
 const tenv=chatEnv(env),left=()=>budget?budget.left:Infinity;
 let since=Number(await state.get('chat:since'));
 if(!since){await state.set('chat:since',now);return {seeded:true};}
 const names=await guildNames(env,load,now),done=[];
 for(const name of CHANNELS){
  const ch=names.channels[name];
  if(!ch||left()<4)continue;
  const got=await discordApi(env,'GET',`/channels/${ch.id}/messages`,{query:{limit:'30'}},load);
  if(!got.ok||!Array.isArray(got.data))continue;
  for(const m of got.data.sort((a,b)=>a.id.localeCompare(b.id))){
   const born=snowflakeTime(m.id);
   if(born<since||now-born>DAY||m.author?.bot)continue;
   const {ids,zips}=asks(m);
   if(!ids.length&&!zips.length)continue;
   const key='chat:'+m.id;
   if(await state.get(key))continue;
   if(left()<8)break;
   await state.set(key,JSON.stringify({at:now,hits:null}));// saved first: a message is looked at once, even if the run is cut off
   let files=[];
   if(zips.length)files=(await readAttachments(zips,load)).files;
   else for(const id of ids){const j=await reportSummary(env,id,load,now);if(j?.summary){files=summaryFiles(j);break;}}
   if(!files.length){done.push({message:m.id,hits:[],unread:true});continue;}
   const f=facts(files,''),hits=matchSignatures(f).filter(h=>!h.staff);
   const link=`https://discord.com/channels/${env.DISCORD_GUILD_ID}/${ch.id}/${m.id}`;
   if(hits.length){
    await discordApi(tenv,'POST',`/channels/${ch.id}/messages`,{body:{content:replyText(f,hits),flags:4,message_reference:{message_id:m.id,fail_if_not_exists:false},
     allowed_mentions:{parse:[],users:m.author?.id?[m.author.id]:[],replied_user:true}},reason:'Known-issue reply'},load);
   }
   const mod=names.channels['moderation-log'];
   if(mod)await discordApi(tenv,'POST',`/channels/${mod.id}/messages`,{body:{content:`Chat triage: ${link} · ${zips.length?'report zip':ids.join(' ')} · ${hits.length?hits.map(h=>'`'+h.id+'`').join(' ')+' (replied)':'no known issue (no reply)'}`,allowed_mentions:{parse:[]}},reason:'Chat triage summary'},load);
   await state.set(key,JSON.stringify({at:now,hits:hits.map(h=>h.id)}));
   if(String(tenv.DISCORD_AUTOMATION_DRY_RUN).trim()!=='0')console.log(JSON.stringify({event:'chat_triage_dry_run',message:m.id,hits:hits.map(h=>h.id)}));
   done.push({message:m.id,hits:hits.map(h=>h.id)});
  }
 }
 return {done};
}
