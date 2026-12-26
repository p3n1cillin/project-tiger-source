// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Bug intake ids: the bot's one "First look" reply in #bug-reports carries "Report id: B-XXXXX" (from the post's id), and the VPS
// asks which tester keys belong to the poster so it can link the id to that tester's hosted session logs.
//   GET /api/internal/bug-intake?since=<ms> (Bearer TESTER_KEYS_TOKEN) -> {"reports":[{"id":"B-XXXXX","at":"ISO","testers":["t…"]}]}
// Private: tester ids never go to Discord or a public route. A poster with no key gets "testers":[].
export const bugId=threadId=>'B-'+(BigInt(threadId)%60466176n).toString(36).toUpperCase().padStart(5,'0');

export async function bugIntake(env,since=0){
 const {results=[]}=await env.DB.prepare("SELECT key,value FROM automation_state WHERE key GLOB 'triage:[0-9]*' ORDER BY updated_at DESC LIMIT 200").all();
 const out=[];
 for(const r of results){
  let v;try{v=JSON.parse(r.value);}catch{continue;}
  if(!v?.id||!v.owner||!/^\d{17,20}$/.test(String(v.owner))||!(Number(v.born)>=since))continue;
  const k=await env.DB.prepare('SELECT tester FROM tester_keys WHERE discord_user=? AND revoked_at IS NULL').bind(String(v.owner)).all();
  out.push({id:v.id,at:new Date(Number(v.born)).toISOString(),testers:[...new Set((k.results||[]).map(x=>x.tester))]});
 }
 return {reports:out.sort((a,b)=>a.at<b.at?-1:1)};
}
