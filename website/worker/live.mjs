// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Live progress from the lab: short status notes the dev machine marks public, shown on /progress between Dev Blogs.
// A note never moves the verified tracker; it shows a step as working in the lab until a Dev Blog proves it on video.
import {Rejection,readLimited} from './validation.mjs';
import {liveStepIds,stepAliases,pcSteps,experimentalIds} from './mission.mjs';

export const liveStates=['working','testing'];
const keep=30*86400000;
// A step the tracker doesn't know yet is still kept rather than refused, so a note is never lost to a new step name. It shows
// nowhere until mission.mjs maps it (an alias or a step); GET /api/internal/live lists such steps so someone does.
const stepShape=/^[a-z0-9][a-z0-9-]{1,39}$/;
const tracked=step=>stepAliases[step]||step;

export async function liveBody(request,now=Date.now()){
 let value;try{value=JSON.parse(new TextDecoder().decode(await readLimited(request,4096)));}catch{throw new Rejection('invalid_json',400);}
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Rejection('invalid_live',400);
 // Each refusal names the field at fault, so whoever reads the forwarder's log knows what to fix.
 const extra=Object.keys(value).filter(k=>!['step','state','headline','observed_at'].includes(k));
 if(extra.length)throw new Rejection('invalid_live_fields',400);
 const {step,state,observed_at:observed}=value;
 if(typeof step!=='string'||!stepShape.test(step))throw new Rejection('invalid_live_step',400);
 if(!liveStates.includes(state))throw new Rejection('invalid_live_state',400);
 if(typeof value.headline!=='string'||/[<>]|https?:/i.test(value.headline))throw new Rejection('invalid_live_headline',400);
 // A headline that runs long is cut at a word rather than refused.
 let headline=value.headline.trim().replace(/\s+/g,' ');
 if(headline.length>160)headline=headline.slice(0,159).replace(/\s+\S*$/,'')+'…';
 if(headline.length<8)throw new Rejection('invalid_live_headline',400);
 const at=Date.parse(observed);
 if(typeof observed!=='string'||!Number.isFinite(at)||at>now+600000||at<now-keep)throw new Rejection('invalid_live_time',400);
 return {step:tracked(step),state,headline,observed_at:new Date(at).toISOString(),unmapped:!liveStepIds.has(step)};
}

// Each note is stored once (same step, state and time), so the PC can resend safely.
export async function saveLive(env,entry){
 const result=await env.DB.prepare('INSERT OR IGNORE INTO live_progress(step,state,headline,observed_at,received_at) VALUES(?,?,?,?,?)')
  .bind(entry.step,entry.state,entry.headline,entry.observed_at,new Date().toISOString()).run();
 return result.meta?.changes>0;
}

export async function liveEntries(env,now=Date.now()){
 try{
  const {results}=await env.DB.prepare('SELECT step,state,headline,observed_at FROM live_progress WHERE observed_at>=? ORDER BY observed_at DESC LIMIT 20')
   .bind(new Date(now-keep).toISOString()).all();
  // No Dev Blog moves a PC step on, so its newest working note keeps it shown as working after the 30 days.
  const pc=pcSteps.map(s=>s.id).filter(id=>!(results||[]).some(n=>n.step===id&&n.state==='working'));
  const older=pc.length?(await env.DB.prepare('SELECT step,state,headline,MAX(observed_at) AS observed_at FROM live_progress WHERE state=\'working\' AND step IN ('+pc.map(()=>'?').join(',')+') GROUP BY step')
   .bind(...pc).all()).results||[]:[];
  // Aliases apply on reading too, so a note kept under a new step name joins its tracker step once mission.mjs maps it.
  return [...(results||[]),...older].map(n=>({...n,step:tracked(n.step)}));
 }catch{return [];}
}


// The first time a step works in the lab, #dev-updates hears about it (no pings); each step is announced once.
export async function announceLab(env,entry,title,postDiscord){
 if(entry.state!=='working'||!title||experimentalIds.has(entry.step))return false;
 const key='discord:lab:'+entry.step;
 if(await env.DB.prepare('SELECT 1 FROM social_posts WHERE key=?').bind(key).first())return false;
 const sent=await postDiscord({username:'Project Tiger',allowed_mentions:{parse:[]},
  content:'**From the lab: '+title+'**\n'+entry.headline+'\nIt works in a lab run; the video follows in the next Dev Blog.\n<https://d1reimagined.com/progress?ref=discord>'});
 if(!sent.sent)return false;
 await env.DB.prepare('INSERT OR IGNORE INTO social_posts(key,posted_at) VALUES(?,?)').bind(key,new Date().toISOString()).run();
 return true;
}

// Steps with notes in the last 30 days that the tracker doesn't know, for whoever adds the alias.
export async function unmappedSteps(env,now=Date.now()){
 const {results}=await env.DB.prepare('SELECT step,COUNT(*) AS notes,MAX(observed_at) AS latest FROM live_progress WHERE observed_at>=? GROUP BY step')
  .bind(new Date(now-keep).toISOString()).all();
 return (results||[]).filter(r=>!liveStepIds.has(r.step));
}
