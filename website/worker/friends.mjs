// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Friends list for the launcher, and the home-screen info (players online, this week's rotation).
//   GET  /api/friends -> {"friends":[{"name","online"}],"incoming":["name"],"outgoing":["name"]}
//   POST /api/friends/request|accept|decline|remove  body {"name"} -> 200 the same shape, or 4xx {"error":"text"}
//   Auth as /api/tester/account (Bearer tester key, rate limit, pause, Scout role). The tester needs an account (404 no_account).
//   Names match ignoring case. A request to someone who already asked you is an accept.
//   GET  /api/internal/friends (Bearer TESTER_KEYS_TOKEN) -> {"pairs":[["NameA","NameB"],..]} accepted pairs, for the VPS's friends.tsv.
//   PUT  /api/internal/presence (same token) {"accounts":["a…"]} -> the accounts with a live set right now (replaces the last list).
//   GET  /api/players-online -> {"online":N,"in_activity":null}; GET /api/rotation -> {"week_start","items":[]} (public, cached).
//   POST /api/peers {"node":"64 hex"} -> {"relay_url","update","peers":[{"node","rank"}]}: a launcher says where its PC is found, and hears where
//   the PCs of those it plays with are (rank 0 a friend, 1 the same clan by invitation: an open clan is anybody). DELETE takes the row out.
//   "update": the announced update's start (unix seconds, 0 none). docs/players-pcs-take-over.md.
import {authorizeTester} from './tester-relay.mjs';
import {read as readNotice} from './notice.mjs';

const MAX_LINKS=100,FRESH_MS=150000,PER_KEY_HOUR=240,PER_IP_HOUR=600;
const answer=(status,body,headers={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}});
const pair=(x,y)=>x<y?[x,y]:[y,x];

async function names(env,accounts){
 if(!accounts.length)return new Map();
 const {results=[]}=await env.DB.prepare(`SELECT account,name FROM tester_accounts WHERE account IN (${accounts.map(()=>'?').join(',')})`).bind(...accounts).all();
 return new Map(results.map(r=>[r.account,r.name]));
}

export async function friendState(env,me,now=Date.now()){
 const {results=[]}=await env.DB.prepare('SELECT a,b,status,requester FROM friend_links WHERE a=? OR b=?').bind(me,me).all();
 const other=r=>r.a===me?r.b:r.a,nm=await names(env,results.map(other));
 const live=new Set(((await env.DB.prepare('SELECT account FROM presence WHERE seen_at>?').bind(new Date(now-FRESH_MS).toISOString()).all()).results||[]).map(r=>r.account));
 const by=(f)=>results.filter(f).map(r=>[nm.get(other(r)),other(r)]).filter(x=>x[0]).sort((p,q)=>p[0].toLowerCase()<q[0].toLowerCase()?-1:1);
 return {friends:by(r=>r.status==='accepted').map(([name,a])=>({name,online:live.has(a)})),
  incoming:by(r=>r.status==='pending'&&r.requester!==me).map(x=>x[0]),outgoing:by(r=>r.status==='pending'&&r.requester===me).map(x=>x[0])};
}

export async function testerFriends(request,env,{now=Date.now(),load=fetch}={}){
 const url=new URL(request.url);
 if(url.hostname!=='d1reimagined.com')return answer(404,{error:'not_found'});// preview hosts never answer
 const action=url.pathname.slice('/api/friends'.length).replace(/^\//,'');
 const post=['request','accept','decline','remove'].includes(action);
 if(action&&!post)return answer(404,{error:'not_found'});
 if(request.method!==(post?'POST':'GET'))return answer(405,{error:'method_not_allowed'},{Allow:post?'POST':'GET'});
 const {row,note,response}=await authorizeTester(request,env,{now,load,bucket:'tfr',event:'tester_friends',perKey:PER_KEY_HOUR,perIp:PER_IP_HOUR,
  paused:()=>env.TESTER_HOSTED_ENABLED!=='1',tooMany:'Too many tries. Wait a few minutes and try again.'});
 if(response)return response;
 const mine=await env.DB.prepare('SELECT account FROM tester_accounts WHERE tester=?').bind(row.tester).first();
 if(!mine){note('no_account');return answer(404,{error:'no_account'});}
 const me=mine.account;
 if(!post){note('ok');return answer(200,await friendState(env,me,now));}
 const text=await request.text().catch(()=>'');
 let body;try{body=text.length<=1024?JSON.parse(text):null;}catch{body=null;}
 if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.name!=='string'||Object.keys(body).some(k=>k!=='name')){note('rejected');return answer(400,{error:'That request was not understood.'});}
 const target=await env.DB.prepare('SELECT account FROM tester_accounts WHERE name_lc=?').bind(body.name.trim().toLowerCase()).first();
 if(!target){note('unknown');return answer(404,{error:'No Guardian by that name'});}
 if(target.account===me){note('rejected');return answer(400,{error:'That is you.'});}
 const [a,b]=pair(me,target.account);
 const link=await env.DB.prepare('SELECT status,requester FROM friend_links WHERE a=? AND b=?').bind(a,b).first();
 const incoming=link?.status==='pending'&&link.requester!==me;
 if(action==='request'||action==='accept'){
  if(action==='accept'&&!link){note('rejected');return answer(404,{error:'No request from that Guardian'});}
  if(!link){
   const n=await env.DB.prepare('SELECT COUNT(*) c FROM friend_links WHERE a=? OR b=?').bind(me,me).first();
   if((n?.c||0)>=MAX_LINKS){note('full');return answer(400,{error:'Your friends list is full.'});}
   await env.DB.prepare('INSERT INTO friend_links(a,b,status,requester,created_at) VALUES(?,?,?,?,?) ON CONFLICT(a,b) DO NOTHING').bind(a,b,'pending',me,new Date(now).toISOString()).run();
  }else if(incoming)await env.DB.prepare("UPDATE friend_links SET status='accepted' WHERE a=? AND b=?").bind(a,b).run();
  else if(action==='accept'){note('rejected');return answer(404,{error:'No request from that Guardian'});}
 }else await env.DB.prepare('DELETE FROM friend_links WHERE a=? AND b=?').bind(a,b).run();// decline and remove: also cancels my own request
 note(action);return answer(200,await friendState(env,me,now));
}

const PEER_DAYS=7,PEERS_MOST=40;
export async function testerPeers(request,env,{now=Date.now(),load=fetch}={}){
 if(new URL(request.url).hostname!=='d1reimagined.com')return answer(404,{error:'not_found'});
 if(request.method!=='POST'&&request.method!=='DELETE')return answer(405,{error:'method_not_allowed'},{Allow:'POST, DELETE'});
 // it answers while hosted play is paused too
 const {row,note,response}=await authorizeTester(request,env,{now,load,bucket:'tpe',event:'tester_peers',perKey:150,perIp:600,paused:()=>!env.RELAY_URL});
 if(response)return response;
 const mine=await env.DB.prepare('SELECT account FROM tester_accounts WHERE tester=?').bind(row.tester).first();
 if(!mine){note('no_account');return answer(404,{error:'no_account'});}
 const me=mine.account;
 if(request.method==='DELETE'){await env.DB.prepare('DELETE FROM peers WHERE account=?').bind(me).run();note('off');return answer(200,{ok:true});}
 const text=await request.text().catch(()=>'');
 let node;try{node=text.length<=256?JSON.parse(text)?.node:null;}catch{node=null;}
 if(typeof node!=='string'||!/^[0-9a-f]{64}$/.test(node)){note('rejected');return answer(400,{error:'That request was not understood.'});}
 await env.DB.prepare('INSERT INTO peers(account,node,seen_at) VALUES(?,?,?) ON CONFLICT(account) DO UPDATE SET node=excluded.node,seen_at=excluded.seen_at').bind(me,node,new Date(now).toISOString()).run();
 const {results=[]}=await env.DB.prepare(`SELECT p.node,MIN(t.rank) rank FROM (
   SELECT CASE WHEN a=?1 THEN b ELSE a END account,0 rank FROM friend_links WHERE (a=?1 OR b=?1) AND status='accepted'
   UNION ALL SELECT o.account,1 FROM clan_members m JOIN clans c ON c.id=m.clan AND c.open=0 JOIN clan_members o ON o.clan=m.clan WHERE m.account=?1
  ) t JOIN peers p ON p.account=t.account WHERE p.account<>?1 AND p.seen_at>?2 GROUP BY p.account ORDER BY rank,p.seen_at DESC LIMIT ?3`)
  .bind(me,new Date(now-PEER_DAYS*86400000).toISOString(),PEERS_MOST).all();
 note('ok');return answer(200,{relay_url:env.RELAY_URL,update:(await readNotice(env,{now})).start||0,peers:results});
}

// The VPS's friends.tsv: accepted pairs by Guardian name.
export async function friendsFeed(env){
 const {results=[]}=await env.DB.prepare("SELECT x.name na,y.name nb FROM friend_links l JOIN tester_accounts x ON x.account=l.a JOIN tester_accounts y ON y.account=l.b WHERE l.status='accepted' ORDER BY l.a,l.b").all();
 return {pairs:results.map(r=>[r.na,r.nb])};
}

export async function writePresence(request,env,now=Date.now()){
 let body;try{body=JSON.parse(new TextDecoder().decode(await request.arrayBuffer()).slice(0,60000));}catch{body=null;}
 const list=body&&Array.isArray(body.accounts)?body.accounts:null;
 if(!list||list.length>500||!list.every(x=>typeof x==='string'&&/^a[0-9a-f]{12}$/.test(x)))return {error:'bad_list'};
 const at=new Date(now).toISOString();
 await env.DB.batch([env.DB.prepare('DELETE FROM presence'),...[...new Set(list)].map(x=>env.DB.prepare('INSERT INTO presence(account,seen_at) VALUES(?,?)').bind(x,at))]);
 return {ok:true,online:new Set(list).size};
}

export async function playersOnline(env,now=Date.now()){
 const r=await env.DB.prepare('SELECT COUNT(*) c FROM presence WHERE seen_at>?').bind(new Date(now-FRESH_MS).toISOString()).first();
 // in_activity: the servers do not report it yet, so null (never a guess).
 return answer(200,{online:r?.c||0,in_activity:null},{'Cache-Control':'public, max-age=30'});
}

// The weekly reset is Tuesday 09:00 UTC. Items stay empty until our servers report what they serve this week.
export function rotation(now=Date.now()){
 const d=new Date(now),back=((d.getUTCDay()+5)%7),start=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-back,9);
 return answer(200,{week_start:new Date(start>now?start-7*86400000:start).toISOString(),items:[]},{'Cache-Control':'public, max-age=300'});
}

// Links and presence of accounts that no longer exist go with them (daily cron).
export const pruneFriends=env=>env.DB.batch([
 env.DB.prepare('DELETE FROM friend_links WHERE a NOT IN (SELECT account FROM tester_accounts) OR b NOT IN (SELECT account FROM tester_accounts)'),
 env.DB.prepare('DELETE FROM presence WHERE account NOT IN (SELECT account FROM tester_accounts)')]);
