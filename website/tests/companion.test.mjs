// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The players' pages through the whole Worker: sign-in, sessions, forms, and who sees what.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import worker from '../worker/index.mjs';
import {testerAccount} from '../worker/tester-account.mjs';
import {issueKey,revokeKeys} from '../worker/tester-keys.mjs';
import {pruneWebSessions} from '../worker/web-session.mjs';
import {zoneOf} from '../worker/companion.mjs';
import {eventsFrom} from '../worker/patrol-events.mjs';
import {moment,times,pruneFireteams} from '../worker/fireteams.mjs';
import {pruneGuardians} from '../worker/guardians.mjs';

const stub={type:'ESModule',path:fileURLToPath(new URL('./companion-stub.mjs',import.meta.url)),contents:'export default {fetch(){return new Response("")}}'};
const mf=new Miniflare(convertV4MiniflareOptions({modules:[stub],scriptPath:stub.path,d1Databases:['DB'],compatibilityDate:'2026-10-05'}));
const DB=await mf.getD1Database('DB');
for(const m of (await readdir(new URL('../migrations/',import.meta.url))).sort())
 for(const sql of (await readFile(new URL('../migrations/'+m,import.meta.url),'utf8')).split(';').filter(v=>v.replace(/--.*$/gm,'').trim()))await DB.prepare(sql).run();

const ORIGIN='https://d1reimagined.com';
const ASSETS={async fetch(request){const path=new URL(request.url).pathname;try{return new Response(await readFile(new URL('../public'+path,import.meta.url)),{headers:{'Content-Type':'text/html'}});}catch{return new Response('not found',{status:404});}}};
const env={DB,ASSETS,TESTER_HOSTED_ENABLED:'1',DISCORD_BOT_TOKEN:'bot',DISCORD_GUILD_ID:'100000000000000001',DISCORD_CLIENT_ID:'555',DISCORD_CLIENT_SECRET:'shh'};
// Discord: the code "good<user>" signs in as that user; who is in `left` is not in the server.
const left=new Set(),realFetch=globalThis.fetch,realLog=console.log,logged=[];
globalThis.fetch=async(url,init={})=>{
 if(!String(url).startsWith('https://discord.com/'))return realFetch(url,init);
 if(String(url).endsWith('/oauth2/token')){assert.equal(init.body.get('redirect_uri'),ORIGIN+'/api/tester/link/callback');const c=init.body.get('code');return c.startsWith('good')?Response.json({access_token:'at'+c.slice(4)}):new Response('{}',{status:400});}
 if(String(url).endsWith('/users/@me'))return Response.json({id:init.headers.Authorization.slice(9)});
 return left.has(String(url).split('/members/')[1])?new Response('{"code":10007}',{status:404}):Response.json({roles:[]});
};
console.log=line=>logged.push(String(line));
after(async()=>{globalThis.fetch=realFetch;console.log=realLog;await mf.dispose();});

let n=0;
const call=(path,{method='GET',cookie='',origin,body,host='d1reimagined.com'}={})=>worker.fetch(new Request(`https://${host}${path}`,{method,redirect:'manual',body:body&&new URLSearchParams(body),
 headers:{'CF-Connecting-IP':'198.51.100.'+(++n%250),...(cookie?{Cookie:cookie}:{}),...(origin?{Origin:origin}:{})}}),env,{waitUntil(){}});
const cookies=r=>Object.fromEntries(r.headers.getSetCookie().map(c=>[c.split('=')[0],c]));
const value=c=>c.split(';')[0];
const begin=async()=>{const r=await call('/api/web/signin?to=clans');return {r,state:new URL(r.headers.get('location')).searchParams.get('state'),cookie:value(cookies(r)['__Host-pt_signin'])};};
const finish=(user,{state,cookie})=>call(`/api/tester/link/callback?code=good${user}&state=${state}`,{cookie});
const user=()=>'5555555555555'+String(++n).padStart(5,'0');
async function player(name){
 const id=user();
 if(name){const {key}=await issueKey(env,id);assert.equal((await testerAccount(new Request(ORIGIN+'/api/tester/account',{method:'PUT',headers:{Authorization:'Bearer '+key},body:JSON.stringify({name,start:'fresh'})}),env)).status,200);}
 const r=await finish(id,await begin());assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/clans');
 const cookie=value(cookies(r)['__Host-pt_session']);
 const page=async(path='/clans')=>(await call(path,{cookie})).text();
 const csrf=(await page()).match(/name="csrf" value="([0-9a-f]{64})"/)[1];
 return {id,cookie,csrf,page,post:(body,path='/clans',extra={})=>call(path,{method:'POST',cookie,origin:ORIGIN,body:{csrf,...body},...extra})};
}
const refused=async r=>({status:r.status,text:(await r.text()).match(/role="alert">([^<]*)</)?.[1]});

test('sign-in: our own state in a cookie of this browser, Discord’s one address, and only hashes kept',async()=>{
 const b=await begin(),to=new URL(b.r.headers.get('location'));
 assert.equal(b.r.status,303);assert.equal(to.origin+to.pathname,'https://discord.com/oauth2/authorize');
 assert.deepEqual([to.searchParams.get('scope'),to.searchParams.get('redirect_uri')],['identify',ORIGIN+'/api/tester/link/callback']);
 const id=user(),r=await finish(id,b),set=cookies(r);
 assert.match(set['__Host-pt_session'],/^__Host-pt_session=[A-Za-z0-9_-]{43}; Path=\/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax$/);
 assert.match(set['__Host-pt_signin'],/Max-Age=0/);
 const row=await DB.prepare('SELECT * FROM web_sessions WHERE discord_user=?').bind(id).first();
 assert.match(row.token_sha256,/^[0-9a-f]{64}$/);assert.ok(!JSON.stringify(row).includes(value(set['__Host-pt_session']).split('=')[1]));
 assert.ok(!logged.join().includes(id));
});

test('sign-in: a link from someone else, a cancelled one and somebody outside the server get nowhere',async()=>{
 const mine=await begin(),other=await begin();
 for(const cookie of ['',other.cookie])assert.equal((await finish(user(),{state:mine.state,cookie})).status,400);
 assert.equal((await call(`/api/tester/link/callback?error=access_denied&state=${mine.state}`,{cookie:mine.cookie})).status,400);
 const gone=user();left.add(gone);const r=await finish(gone,await begin());
 assert.equal(r.status,403);assert.equal(cookies(r)['__Host-pt_session'],undefined);
 assert.equal((await call('/api/web/signin?to=//evil.example')).status,404);
 assert.equal((await call('/api/web/signin?to=clans',{host:'x.workers.dev'})).status,404);
 assert.equal((await call('/api/tester/link/callback?state=whatever&code=x')).status,410,'the launcher’s sign-in still answers its own');
});

test('clans: made, joined, closed, invited, put out and left from the page',async()=>{
 const ana=await player('Ana_W'),bob=await player('Bob_W');
 assert.match(await ana.page(),/You are in no clan/);
 const made=await ana.post({action:'create',name:"Ana's & Co",tag:'ANA'});
 assert.deepEqual([made.status,made.headers.get('location')],[303,'/clans?done=create']);
 assert.match(await ana.page('/clans?done=create'),/role="status">Your clan is there/);
 assert.match(await ana.page(),/<h2>Ana&#39;s &amp; Co \[ANA\]<\/h2>/);
 assert.deepEqual(await refused(await ana.post({action:'create',name:'Two',tag:'T'})),{status:400,text:'You are in Ana&#39;s &amp; Co. Leave it first.'});
 assert.equal((await ana.post({action:'close'})).status,303);
 assert.equal((await refused(await bob.post({action:'join',name:"Ana's & Co"}))).status,400);
 assert.equal((await ana.post({action:'invite',name:'bob_w'})).status,303);
 assert.match(await bob.page(),/Your invitations/);
 assert.equal((await bob.post({action:'join',name:"Ana's & Co"})).status,303);
 assert.ok((await bob.page()).includes('Ana_W'));assert.ok(!(await bob.page()).includes('value="kick"'));
 assert.equal((await ana.post({action:'kick',name:'Bob_W'})).status,303);
 assert.match(await bob.page(),/You are in no clan/);
 assert.equal((await refused(await ana.post({action:'rename',name:'x'}))).status,400);
 // Signed out: the clan, and nobody's name.
 const open=await (await call('/clans')).text();
 assert.ok(open.includes('Ana&#39;s &amp; Co')&&open.includes('Sign in with Discord')&&!open.includes('Ana_W')&&!open.includes('<form'));
});

test('what a player typed is text, never markup',async()=>{
 const p=await player('Typer_W'),r=await p.post({action:'join',name:'<script>alert(1)</script>'});
 assert.equal(r.status,400);assert.ok(!(await r.text()).includes('<script>alert'));
 await DB.prepare("INSERT INTO clans(name,name_lc,tag,open,created_at) VALUES('<b>x','<b>x','<i>',1,'2027-01-01')").run();
 const page=await p.page();assert.ok(page.includes('&lt;b&gt;x')&&!page.includes('<b>x')&&!page.includes('<i>'));
});

test('a form is taken from our own page and its own session only',async()=>{
 const a=await player('Form_A'),b=await player('Form_B'),body={action:'create',name:'Forged',tag:'F'};
 assert.equal((await a.post(body,'/clans',{origin:'https://evil.example'})).status,403);
 assert.equal((await a.post(body,'/clans',{origin:undefined})).status,403);
 assert.equal((await a.post({...body,csrf:b.csrf})).status,403);
 assert.equal((await a.post(body,'/clans',{cookie:''})).status,401);
 assert.equal((await a.post(body,'/clans',{host:'x.workers.dev'})).status,405);
 assert.equal((await a.post({...body,name:'x'.repeat(5000)})).status,413);
 assert.equal((await call('/week',{method:'POST',origin:ORIGIN,body})).status,405);
 assert.equal(await DB.prepare("SELECT 1 FROM clans WHERE name='Forged'").first(),null);
});

test('no Guardian, a revoked key, signing out and the end of the day',async()=>{
 const none=await player();
 assert.match(await none.page(),/no Guardian on our servers yet/);
 assert.equal((await refused(await none.post({action:'create',name:'Nobody',tag:'N'}))).status,403);
 const p=await player('Gone_W');assert.ok((await p.page()).includes('Gone_W'));
 await revokeKeys(env,p.id);assert.ok(!(await p.page()).includes('Gone_W'));
 assert.equal((await call('/api/web/signout',{method:'POST',cookie:p.cookie,origin:ORIGIN,body:{csrf:'x'}})).status,403);
 const out=await p.post({},'/api/web/signout');
 assert.equal(out.status,303);assert.match(cookies(out)['__Host-pt_session'],/Max-Age=0/);
 assert.match(await p.page(),/Sign in with Discord/);
 const late=await player('Late_W');
 await DB.prepare('UPDATE web_sessions SET expires_at=? WHERE discord_user=?').bind('2020-01-01T00:00:00.000Z',late.id).run();
 assert.match(await late.page(),/Sign in with Discord/);
 await pruneWebSessions(env);
 assert.equal(await DB.prepare('SELECT 1 FROM web_sessions WHERE discord_user=?').bind(late.id).first(),null);
});

test('the week: its dates and the events the servers have, in the visitor’s time',async()=>{
 const r=await call('/week'),html=await r.text();
 assert.equal(r.status,200);assert.ok(r.headers.get('content-security-policy'));
 assert.match(html,/This week’s rotation<\/h2><p>From <time datetime="[^"]+T09:00:00.000Z">Tuesday/);
 const next=eventsFrom(Math.floor(Date.now()/1000)+60,3600).find(e=>e.at*1000>Date.now()+60000);
 assert.ok(html.includes(`<time datetime="${new Date(next.at*1000).toISOString()}">`));
 assert.deepEqual([{cf:{timezone:'Europe/Oslo'}},{cf:{timezone:'Not/AZone'}},{}].map(zoneOf),['Europe/Oslo','UTC','UTC']);
});

test('the patrol events are the launcher’s own (run npm run build when this fails)',async()=>{
 const from=new URL('../../tools/launcher/ui/src/events/',import.meta.url),sample=JSON.parse(await readFile(new URL('sample.json',from),'utf8'));
 assert.deepEqual(eventsFrom(sample.from,sample.seconds).filter(e=>e.at>=sample.from).map(e=>[e.at,e.area,e.kind]),sample.events);
 const built=await readFile(new URL('../worker/patrol-events.mjs',import.meta.url),'utf8');
 assert.ok(built.includes(`const table = ${JSON.stringify(JSON.parse(await readFile(new URL('table.json',from),'utf8')))};`));
});

const accountOf=async name=>(await DB.prepare('SELECT account FROM tester_accounts WHERE name=?').bind(name).first()).account;
const GUARDIAN={class:'Titan',level:34,light:300,gear:[['Helmet','Made <b>up</b>']],factions:[['Vanguard',3]],quests:['A quest'],bounties:[],finished:[['Strike','Dust Palace',4]]};
const FEED='f'.repeat(40),feed=(guardians,token=FEED,extra={})=>worker.fetch(new Request(ORIGIN+'/api/internal/guardians',{method:'PUT',headers:{Authorization:'Bearer '+token,...extra},body:JSON.stringify({guardians})}),{...env,TESTER_KEYS_TOKEN:FEED},{waitUntil(){}});

test('My Guardian: from the servers’ feed only, seen by its owner only, gone with the save, the account or 90 days',async()=>{
 const gil=await player('Gil'),hal=await player('Hal'),account=await accountOf('Gil');
 assert.match(await gil.page('/guardian'),/Nothing of your Guardian has arrived/);
 assert.equal((await feed({[account]:[GUARDIAN]},'w'.repeat(40))).status,401);assert.equal((await feed({[account]:[GUARDIAN]},FEED,{Origin:ORIGIN})).status,403);
 for(const bad of [{},{nobody:[GUARDIAN]},{[account]:[{...GUARDIAN,more:1}]},{[account]:[{...GUARDIAN,level:'34'}]},{[account]:[{...GUARDIAN,class:'King'}]},{[account]:[{...GUARDIAN,quests:['x'.repeat(81)]}]},{[account]:Array(4).fill(GUARDIAN)}])assert.equal((await feed(bad)).status,400,JSON.stringify(bad).slice(0,80));
 assert.deepEqual(await (await feed({[account]:[GUARDIAN],affffffffffff:[GUARDIAN]})).json(),{ok:true,changed:1});
 const r=await call('/guardian',{cookie:gil.cookie}),html=await r.text();
 assert.equal(r.headers.get('x-robots-tag'),'noindex');assert.match(r.headers.get('cache-control'),/no-store/);
 assert.match(html,/Level 34, Light 300/);assert.match(html,/Made &lt;b&gt;up&lt;\/b&gt;/);assert.match(html,/Dust Palace/);
 assert.doesNotMatch(await hal.page('/guardian'),/Dust Palace/);assert.doesNotMatch(await (await call('/guardian')).text(),/Dust Palace|Gil/);
 await pruneGuardians(env,Date.now()+89*86400000);assert.match(await gil.page('/guardian'),/Dust Palace/);
 await pruneGuardians(env,Date.now()+91*86400000);assert.match(await gil.page('/guardian'),/Nothing of your Guardian/);
 await feed({[account]:[GUARDIAN]});await feed({[account]:[]});assert.match(await gil.page('/guardian'),/Nothing of your Guardian/);
});

test('fireteams: one post each, joined until full, left, taken down and over by itself',async()=>{
 const [ida,jon,kim,lee]=[await player('Ida'),await player('Jon'),await player('Kim'),await player('Lee')],path='/fireteams';
 const post={action:'post',activity:'Vault <i>now</i>',note:'',wanted:'1',starts:'now',zone:'Europe/London'};
 for(const [change,said] of [[{activity:'x'},/3 to 40/],[{note:'x'.repeat(141)},/140/],[{wanted:'6'},/1 to 5/],[{zone:'Nowhere/Land'},/time zone/],[{starts:'at',at:'soon'},/day and the time/],[{starts:'at',at:'2020-01-01T10:00'},/week ahead/],[{starts:'later'},/Choose when/]]){const r=await refused(await ida.post({...post,...change},path));assert.equal(r.status,400);assert.match(r.text,said);}
 assert.equal((await ida.post(post,path)).status,303);
 assert.match((await refused(await ida.post(post,path))).text,/open post already/);
 const {id}=await DB.prepare('SELECT id FROM fireteams').first();
 assert.match((await refused(await ida.post({action:'join',id},path))).text,/full or over/);
 assert.equal((await jon.post({action:'join',id},path)).status,303);
 assert.match((await refused(await kim.post({action:'join',id},path))).text,/full or over/);
 const html=await kim.page(path);assert.match(html,/Vault &lt;i&gt;now/);assert.match(html,/1 of 1: Jon/);
 const guest=await (await call(path)).text(),stranger=await (await player()).page(path);
 for(const page of [guest,stranger])assert.doesNotMatch(page,/Ida|Jon|Vault/);
 assert.equal((await jon.post({action:'leave',id},path)).status,303);assert.equal((await kim.post({action:'join',id},path)).status,303);
 // Nobody takes down a post of somebody else: it is always one's own.
 await kim.post({action:'close',id},path);assert.match(await lee.page(path),/Ida/);
 await pruneFireteams(env,Date.now()+3600000);assert.match(await lee.page(path),/Ida/);
 await pruneFireteams(env,Date.now()+2*3600000+1000);
 assert.deepEqual([await DB.prepare('SELECT COUNT(*) n FROM fireteams').first('n'),await DB.prepare('SELECT COUNT(*) n FROM fireteam_members').first('n')],[0,0]);
 for(let i=0;i<6;i++){await lee.post(post,path);await lee.post({action:'close'},path);}
 assert.match((await refused(await lee.post(post,path))).text,/enough posts/);
});

test('fireteams: times are the player’s own, over a change of the clocks too',()=>{
 const iso=ms=>new Date(ms).toISOString(),now=Date.parse('2027-03-27T20:30:00Z');
 assert.equal(iso(moment('2027-03-27T12:00','Europe/London')),'2027-03-27T12:00:00.000Z');
 assert.equal(iso(moment('2027-03-28T12:00','Europe/London')),'2027-03-28T11:00:00.000Z');
 assert.equal(iso(moment('2027-03-28T12:00','Asia/Kolkata')),'2027-03-28T06:30:00.000Z');
 assert.equal(iso(times('tonight','','America/New_York',now).starts_at),'2027-03-27T23:00:00.000Z');
 assert.equal(iso(times('tonight','','Europe/London',now).starts_at),iso(now));
 assert.ok(Number.isNaN(moment('2027-13-01T10:00','UTC')));
});
