// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {testerFriends,testerPeers,friendsFeed,writePresence,playersOnline,rotation,pruneFriends} from '../worker/friends.mjs';
import {testerAccount} from '../worker/tester-account.mjs';
import {issueKey,SCOUT_ROLE_FALLBACK} from '../worker/tester-keys.mjs';

const stub={type:'ESModule',path:fileURLToPath(new URL('./friends-stub.mjs',import.meta.url)),contents:'export default {fetch(){return new Response("")}}'};
const mf=new Miniflare(convertV4MiniflareOptions({modules:[stub],scriptPath:stub.path,d1Databases:['DB'],compatibilityDate:'2026-10-05'}));
const DB=await mf.getD1Database('DB');
await DB.prepare('CREATE TABLE IF NOT EXISTS rate_limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL)').run();
for(const m of ['0018_tester_keys.sql','0019_tester_key_role_check.sql','0020_tester_key_uses.sql','0022_tester_accounts.sql','0029_site_notice.sql','0031_friends.sql','0032_clans.sql','0036_peers.sql'])
 for(const sql of (await readFile(new URL('../migrations/'+m,import.meta.url),'utf8')).split(';').filter(v=>v.replace(/--.*$/gm,'').trim()))await DB.prepare(sql).run();

const T0=Date.parse('2026-12-20T12:00:00Z');
const env={DB,RELAY_URL:'wss://relay.example.invalid/relay/v1',TESTER_HOSTED_ENABLED:'1',DISCORD_BOT_TOKEN:'bot',DISCORD_GUILD_ID:'100000000000000001',DISCORD_SCOUT_ROLE_ID:SCOUT_ROLE_FALLBACK};
let n=0;const user=()=>'3333333333333'+String(++n).padStart(5,'0');
const scout=async()=>({status:200,ok:true,json:async()=>({roles:[SCOUT_ROLE_FALLBACK]})});
const logs=[];const realLog=console.log;console.log=(...a)=>{logs.push(a.join(' '));};
after(async()=>{console.log=realLog;await mf.dispose();});

const guardian=async(name)=>{
 const {key}=await issueKey(env,user(),T0);
 const r=await testerAccount(new Request('https://d1reimagined.com/api/tester/account',{method:'PUT',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({name,start:'fresh'})}),env,{now:T0,load:scout});
 const body=await r.json();assert.equal(r.status,200);return {key,account:body.account};
};
const call=(g,path,{method='GET',body,now=T0,host='d1reimagined.com'}={})=>testerFriends(
 new Request(`https://${host}/api/friends${path}`,{method,headers:{Authorization:'Bearer '+g.key,...(body!==undefined?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:JSON.stringify(body)}),env,{now,load:scout}).then(async r=>({status:r.status,...(await r.json())}));
const ask=(g,action,name,o)=>call(g,'/'+action,{method:'POST',body:{name},...o});

const ana=await guardian('Ana_F'),bob=await guardian('Bob_F'),cy=await guardian('Cy_F');

test('no account yet: 404 no_account; preview host and wrong method are refused',async()=>{
 const {key}=await issueKey(env,user(),T0);
 assert.deepEqual(await call({key},''),{status:404,error:'no_account'});
 assert.equal((await call(ana,'',{host:'x.workers.dev'})).status,404);
 assert.equal((await call(ana,'/request')).status,405);
});

test('request, then accept: names match ignoring case; the other side sees it as incoming',async()=>{
 assert.deepEqual(await call(ana,''),{status:200,friends:[],incoming:[],outgoing:[]});
 assert.deepEqual(await ask(ana,'request','bOb_f'),{status:200,friends:[],incoming:[],outgoing:['Bob_F']});
 assert.deepEqual(await call(bob,''),{status:200,friends:[],incoming:['Ana_F'],outgoing:[]});
 assert.equal((await ask(ana,'accept','Bob_F')).status,404,'you cannot accept your own request');
 assert.deepEqual(await ask(bob,'accept','Ana_F'),{status:200,friends:[{name:'Ana_F',online:false}],incoming:[],outgoing:[]});
 assert.deepEqual((await call(ana,'')).friends,[{name:'Bob_F',online:false}]);
});

test('unknown name, yourself, bad body',async()=>{
 assert.deepEqual(await ask(ana,'request','Nobody_F'),{status:404,error:'No Guardian by that name'});
 assert.equal((await ask(ana,'request','ana_f')).status,400);
 assert.equal((await call(ana,'/request',{method:'POST',body:{name:'x',extra:1}})).status,400);
 assert.equal((await call(ana,'/request',{method:'POST',body:[1]})).status,400);
});

test('a request to someone who already asked you is an accept; decline and remove delete',async()=>{
 await ask(cy,'request','Ana_F');
 assert.deepEqual((await call(ana,'')).incoming,['Cy_F']);
 const r=await ask(ana,'request','Cy_F');
 assert.deepEqual(r.friends.map(f=>f.name),['Bob_F','Cy_F']);
 assert.deepEqual(await ask(ana,'remove','Cy_F').then(x=>x.friends.map(f=>f.name)),['Bob_F']);
 await ask(cy,'request','Ana_F');
 assert.deepEqual((await ask(ana,'decline','Cy_F')).incoming,[]);
 await ask(cy,'request','Ana_F');
 assert.deepEqual((await ask(cy,'remove','Ana_F')).outgoing,[],'remove also cancels my own request');
});

test('online comes from presence, and only while fresh',async()=>{
 assert.deepEqual(await writePresence(new Request('https://d1reimagined.com/x',{method:'PUT',body:JSON.stringify({accounts:[bob.account]})}),env,T0),{ok:true,online:1});
 assert.deepEqual((await call(ana,'',{now:T0+60000})).friends,[{name:'Bob_F',online:true}]);
 assert.deepEqual((await call(ana,'',{now:T0+200000})).friends,[{name:'Bob_F',online:false}]);
 assert.deepEqual(await (await playersOnline(env,T0+60000)).json(),{online:1,in_activity:null});
 assert.deepEqual(await writePresence(new Request('https://d1reimagined.com/x',{method:'PUT',body:'{"accounts":["nope"]}'}),env,T0),{error:'bad_list'});
});

test('the VPS feed lists accepted pairs by name; accounts that vanish take their links',async()=>{
 assert.deepEqual(await friendsFeed(env),{pairs:[['Ana_F','Bob_F']].map(p=>[ana.account<bob.account?p[0]:p[1],ana.account<bob.account?p[1]:p[0]])});
 await DB.prepare('DELETE FROM tester_accounts WHERE account=?').bind(bob.account).run();
 await pruneFriends(env);
 assert.deepEqual(await friendsFeed(env),{pairs:[]});
});

test('rotation: this week\'s Tuesday 09:00 UTC reset, no invented items',async()=>{
 assert.deepEqual(await rotation(Date.parse('2026-12-20T12:00:00Z')).json(),{week_start:'2026-12-15T09:00:00.000Z',items:[]});
 assert.equal((await rotation(Date.parse('2026-12-15T08:00:00Z')).json()).week_start,'2026-12-08T09:00:00.000Z');
 assert.equal((await rotation(Date.parse('2026-12-15T09:00:00Z')).json()).week_start,'2026-12-15T09:00:00.000Z');
});

test('no key, name or hash is ever logged',()=>{
 assert.ok(logs.some(l=>l.includes('tester_friends')));
 assert.ok(!logs.some(l=>/d1t_|Ana_F|Bob_F|Cy_F/.test(l)));
});

test('peers: only friends and members of a clan by invitation are told where a PC is, and only while it is fresh',async()=>{
 const node=c=>c.repeat(64),peers=(g,body,{method='POST',now=T0}={})=>testerPeers(new Request('https://d1reimagined.com/api/peers',{method,headers:{Authorization:'Bearer '+g.key},...(method==='POST'?{body:JSON.stringify(body)}:{})}),{...env,TESTER_HOSTED_ENABLED:'0'},{now,load:scout}).then(async r=>({status:r.status,...(await r.json())}));
 const [d,e,f,g]=[await guardian('Peer_D'),await guardian('Peer_E'),await guardian('Peer_F'),await guardian('Peer_G')],at=new Date(T0).toISOString();
 await DB.prepare("INSERT INTO clans(id,name,name_lc,tag,open,created_at) VALUES(7,'Seven','seven','SVN',0,?)").bind(at).run();
 for(const [who,clan] of [[d,7],[f,7],[g,1],[e,1]])await DB.prepare("INSERT INTO clan_members(account,clan,role,joined_at) VALUES(?,?,'member',?)").bind(who.account,clan,at).run();
 await ask(d,'request','Peer_E');
 for(const [who,c] of [[d,'d'],[e,'e'],[f,'f'],[g,'0']])assert.equal((await peers(who,{node:node(c)})).status,200);
 assert.deepEqual((await peers(d,{node:node('d')})).peers,[{node:node('f'),rank:1}],'a request not yet accepted is no friend');
 await ask(e,'accept','Peer_D');
 const all=await peers(d,{node:node('d')});
 assert.deepEqual([all.relay_url,all.update,all.peers],[env.RELAY_URL,0,[{node:node('e'),rank:0},{node:node('f'),rank:1}]]);
 assert.deepEqual((await peers(g,{node:node('0')})).peers,[],'an open clan is anybody');
 assert.equal((await peers(d,{node:'x'})).status,400);
 assert.equal((await peers({key:'d1t_'+'0'.repeat(32)},{node:node('d')})).status,401);
 assert.equal((await peers(f,null,{method:'DELETE'})).status,200);
 assert.deepEqual((await peers(d,{node:node('d')})).peers,[{node:node('e'),rank:0}]);
 assert.deepEqual((await peers(d,{node:node('d')},{now:T0+8*86400000})).peers,[]);
});
