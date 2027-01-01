// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Signing in to the website with Discord, for the players' pages (worker/companion.mjs).
//   GET  /api/web/signin?to=clans   -> 302 to Discord (scope identify), with the state in a cookie of this browser
//   GET  /api/tester/link/callback  <- Discord: the one address registered there, which the launcher's sign-in uses too
//                                      (tester-link.mjs). A state that starts with "web." is ours.
//   POST /api/web/signout           the form on those pages
// The state must be in the address and in the browser's cookie alike, so a link from someone else signs nobody in. A
// session lasts 24 hours; the table has only the SHA-256 of its token. Every form carries a token made from the
// session's, and is taken from our own origin only. Nothing here logs a token, an IP or a Discord id.
import {sha256} from './tester-keys.mjs';
import {overLimit,scoutRole} from './tester-relay.mjs';
import {accountOfMember} from './tester-account.mjs';
import {ORIGIN,b64url,callback,discordUser,enabled,page} from './tester-link.mjs';
import {readLimited} from './validation.mjs';

const LIFE=86400,SIGNIN_LIFE=600,SESSION='__Host-pt_session',STATE='__Host-pt_signin';
const STATE_RE=/^web\.(clans|guardian|fireteams)\.[A-Za-z0-9_-]{43}$/,TOKEN_RE=/^[A-Za-z0-9_-]{43}$/;
const note=outcome=>console.log(JSON.stringify({event:'web_session',outcome}));
const cookieOf=(request,name)=>(request.headers.get('cookie')||'').split(/;\s*/).find(c=>c.startsWith(name+'='))?.slice(name.length+1)||'';
const setCookie=(name,value,age)=>`${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const go=(to,cookies=[])=>new Response(null,{status:303,headers:[['Location',to],['Cache-Control','no-store'],...cookies.map(c=>['Set-Cookie',c])]});
const withCookie=(response,cookie)=>{response.headers.append('Set-Cookie',cookie);return response;};
export const isWebState=state=>STATE_RE.test(state||'');

/** Who is signed in: {token (hashed), csrf, me: their Guardian {account,name} or null}, or null. */
export async function webSession(request,env,now=Date.now()){
 const token=cookieOf(request,SESSION);
 if(!TOKEN_RE.test(token)||!enabled(env))return null;
 const hash=await sha256(token),row=await env.DB.prepare('SELECT discord_user FROM web_sessions WHERE token_sha256=? AND expires_at>?').bind(hash,new Date(now).toISOString()).first();
 return row&&{token:hash,csrf:await sha256('csrf|'+token),me:await accountOfMember(env,row.discord_user)};
}

/** The fields of a form this session's own page sent, or null for anything else. */
export async function webForm(request,session){
 if(request.headers.get('origin')!==ORIGIN)return null;
 const form=new URLSearchParams(new TextDecoder().decode(await readLimited(request,4096)));
 return await sha256(form.get('csrf')||'')===await sha256(session.csrf)?form:null;
}

const again=(status,title,text)=>withCookie(page(status,title,`<p>${text}</p><p><a class="button" href="/clans">Back to the site</a></p>`),setCookie(STATE,'',0));
const limited=(request,env,now)=>overLimit(env,request.headers.get('cf-connecting-ip')||'unknown','',now,{bucket:'wsi',perIp:60}).catch(()=>0);

async function signIn(url,request,env,now){
 if(await limited(request,env,now)){note('rate_limited');return again(429,'Too many sign-ins','Too many sign-ins from here. Try again in an hour.');}
 if(!enabled(env))return again(503,'Sign-in is switched off','Signing in is switched off for now. Try again later.');
 const state=`web.${url.searchParams.get('to')}.${b64url(32)}`;
 if(!isWebState(state))return again(404,'Not here','There is no such page to sign in to.');
 const q=new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,response_type:'code',scope:'identify',redirect_uri:callback(),state,prompt:'none'});
 return go('https://discord.com/oauth2/authorize?'+q,[setCookie(STATE,state,SIGNIN_LIFE)]);
}

export async function webCallback(request,env,{now=Date.now(),load=fetch}={}){
 const url=new URL(request.url),state=url.searchParams.get('state'),code=url.searchParams.get('code')||'';
 if(!isWebState(state)||cookieOf(request,STATE)!==state)return again(400,'This sign-in has expired','Press Sign in with Discord again, in the same browser.');
 if(!/^[A-Za-z0-9]{10,64}$/.test(code)){note('cancelled');return again(400,'Sign-in cancelled','You are not signed in. Nothing was changed.');}
 if(await limited(request,env,now)||!enabled(env))return again(503,'Sign-in is not possible right now','Try again later.');
 const user=await discordUser(env,code,load);
 if(!user){note('discord_failed');return again(502,'Discord didn’t answer','Try again in a minute.');}
 const role=await scoutRole(env,user,load);
 if(role==='missing'){note('role_missing');return again(403,'You’re not in the Discord server','Signing in is for members of the Project Tiger Discord. Join it, then sign in again.');}
 if(role!=='ok'){note('role_unchecked');return again(503,'We couldn’t check your membership','Try again in a few minutes.');}
 const token=b64url(32);
 await env.DB.prepare('INSERT INTO web_sessions(token_sha256,discord_user,expires_at) VALUES(?,?,?)').bind(await sha256(token),user,new Date(now+LIFE*1000).toISOString()).run();
 note('signed_in');
 return go('/'+state.match(STATE_RE)[1],[setCookie(SESSION,token,LIFE),setCookie(STATE,'',0)]);
}

async function signOut(request,env,now){
 const session=await webSession(request,env,now);
 if(session){
  if(!await webForm(request,session))return page(403,'Not allowed','<p>Go back to the site and try again.</p>');
  await env.DB.prepare('DELETE FROM web_sessions WHERE token_sha256=?').bind(session.token).run();
  note('signed_out');
 }
 return go('/clans?done=signout',[setCookie(SESSION,'',0)]);
}

/** /api/web/*, on the real site only. */
export async function webSignIn(request,env,{now=Date.now()}={}){
 const url=new URL(request.url),signin=url.pathname==='/api/web/signin';
 if(url.hostname!=='d1reimagined.com'||!signin&&url.pathname!=='/api/web/signout')return page(404,'Not here','<p>There is nothing here.</p>');
 if(request.method!==(signin?'GET':'POST'))return page(405,'Not here','<p>Go back to the site and try again.</p>');
 return signin?signIn(url,request,env,now):signOut(request,env,now);
}

export const pruneWebSessions=(env,now=Date.now())=>env.DB.prepare('DELETE FROM web_sessions WHERE expires_at<=?').bind(new Date(now).toISOString()).run();
