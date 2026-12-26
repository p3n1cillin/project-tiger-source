// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {testerKeyInteraction,keysFeed,pruneTesterKeys,sha256,SCOUT_ROLE_FALLBACK} from '../worker/tester-keys.mjs';

const stub={type:'ESModule',path:fileURLToPath(new URL('./tester-keys-stub.mjs',import.meta.url)),contents:'export default {fetch(){return new Response("")}}'};
const mf=new Miniflare(convertV4MiniflareOptions({modules:[stub],scriptPath:stub.path,d1Databases:['DB'],compatibilityDate:'2026-10-05'}));
const DB=await mf.getD1Database('DB');
for(const m of ['0018_tester_keys.sql','0019_tester_key_role_check.sql','0020_tester_key_uses.sql','0022_tester_accounts.sql'])for(const sql of (await readFile(new URL('../migrations/'+m,import.meta.url),'utf8')).split(';').filter(v=>v.replace(/--.*$/gm,'').trim()))await DB.prepare(sql).run();
const HOME='100000000000000001',env={DB,DISCORD_GUILD_ID:HOME};
const ALICE='111111111111111111',BOB='222222222222222222',T0=Date.parse('2026-12-07T12:00:00Z');
const ask=(user,{roles=[SCOUT_ROLE_FALLBACK],name='tester-key',permissions='0',options}={},now=T0)=>testerKeyInteraction({guild_id:HOME,member:{user:{id:user},roles,permissions},data:{name,options}},env,{now});
const keyOf=reply=>reply.data.content.match(/d1t_[0-9A-HJKMNP-TV-Z]{32}/)?.[0];

test('a Scout gets a key shown once and only to them; only its hash is stored and fed to the VPS',async()=>{
 const r=await ask(ALICE);
 assert.ok(r.data.content.includes('Open Destiny.exe and press **Paste** in Setup (Settings, Servers, if you already set it up).')); assert.equal(r.data.flags,64);assert.deepEqual(r.data.allowed_mentions,{parse:[]});
 const key=keyOf(r);assert.ok(key,'a d1t_ key with 160 bits');
 const rows=(await DB.prepare('SELECT * FROM tester_keys').all()).results;
 assert.equal(rows.length,1);assert.equal(rows[0].key_sha256,await sha256(key));
 assert.ok(!JSON.stringify(rows).includes(key),'the key itself is never stored');
 const feed=await keysFeed(env);
 assert.deepEqual(feed,{keys:[{key_sha256:await sha256(key),tester:rows[0].tester}]});
 assert.match(rows[0].tester,/^t[0-9a-hjkmnp-tv-z]{8}$/);assert.ok(!JSON.stringify(feed).includes(ALICE),'no Discord id reaches the VPS');
});

test('a new key replaces the old one, keeps the tester id, and three a day is the limit',async()=>{
 const before=(await keysFeed(env)).keys;
 const second=keyOf(await ask(ALICE,{},T0+60000));
 const after=(await keysFeed(env)).keys;
 assert.equal(after.length,1);assert.equal(after[0].key_sha256,await sha256(second));assert.equal(after[0].tester,before[0].tester);
 keyOf(await ask(ALICE,{},T0+120000));
 const limited=await ask(ALICE,{},T0+180000);
 assert.ok(!keyOf(limited)&&limited.data.content.includes('3 keys in the last 24 hours'));
 assert.ok(keyOf(await ask(ALICE,{},T0+86400000+1000)),'a day later it works again');
});

test('a member with no role gets a key; staff revoke; outside a server nothing happens',async()=>{
 assert.ok(keyOf(await ask(BOB,{roles:[]})),'open testing: no role needed');
 assert.ok(!keyOf(await testerKeyInteraction({member:{user:{id:BOB},roles:[SCOUT_ROLE_FALLBACK]},data:{name:'tester-key'}},env)),'DMs refused');
 const elsewhere={guild_id:'100000000000000002',member:{user:{id:BOB},roles:[SCOUT_ROLE_FALLBACK],permissions:'32'}};
 for(const name of ['tester-key','tester-info','revoke-tester-key'])
  assert.match((await testerKeyInteraction({...elsewhere,data:{name,options:[{name:'user',value:ALICE}]}},env)).data.content,/^Use this in the Project Tiger server/,name+' in another server');
 keyOf(await ask(BOB));
 assert.equal((await keysFeed(env)).keys.length,2);
 const denied=await ask(ALICE,{name:'revoke-tester-key',options:[{name:'user',value:BOB}]});
 assert.ok(denied.data.content.includes('Only staff'));
 const done=await ask(ALICE,{name:'revoke-tester-key',permissions:String(32|8),options:[{name:'user',value:BOB}]});
 assert.ok(done.data.content.includes('Revoked 1 key'));assert.deepEqual(done.data.allowed_mentions,{parse:[]});
 assert.equal((await keysFeed(env)).keys.length,1,'revoked keys leave the feed at once');
 assert.ok((await ask(ALICE,{name:'revoke-tester-key',permissions:'32',options:[{name:'user',value:BOB}]})).data.content.includes('no active key'));
});

test('staff /tester-info: tester id <-> member, server-side permission check, only the caller sees it',async()=>{
 const CAROL='333333333333333333';
 const k=await ask(CAROL);assert.match(k.data.content,/linked to your Discord account/);
 const t=(await DB.prepare('SELECT tester FROM tester_keys WHERE discord_user=?').bind(CAROL).first()).tester;
 const denied=await ask(BOB,{name:'tester-info',options:[{name:'tester',value:t}]});
 assert.equal(denied.data.content,'Only staff can look up testers.');
 const byId=await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'tester',value:t.toUpperCase()}]});
 assert.match(byId.data.content,new RegExp(`Tester id \`${t}\` belongs to <@${CAROL}>`));assert.match(byId.data.content,/\*\*active\*\*/);
 assert.equal(byId.data.flags,64);assert.deepEqual(byId.data.allowed_mentions,{parse:[]});
 const byUser=await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'user',value:CAROL}]});
 assert.match(byUser.data.content,new RegExp(t));
 assert.match((await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'tester',value:'x; drop'}]})).data.content,/not a tester id/);
 assert.match((await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'tester',value:'tzzzzzzzz'}]})).data.content,/No key with tester id/);
 assert.match((await ask(BOB,{name:'tester-info',permissions:'32'})).data.content,/Give a tester id/);
 await DB.prepare('INSERT INTO tester_key_uses(tester,at) VALUES(?,?)').bind(t,'2026-12-07T19:59:49.223Z').run();
 const at=await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'at',value:'2026-12-07 20:00'}]});
 assert.match(at.data.content,new RegExp(`19:59:49: \`${t}\` <@${CAROL}>`));assert.equal(at.data.flags,64);
 assert.match((await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'at',value:'2026-12-07 21:00'}]})).data.content,/Nobody pressed Play/);
 assert.match((await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'at',value:'yesterday'}]})).data.content,/Give the time/);
 assert.match((await ask(BOB,{name:'tester-info',permissions:'32',options:[{name:'tester',value:t}]})).data.content,/Last Play presses \(UTC\): 2026-12-07 19:59/);
 assert.equal((await ask(ALICE,{name:'tester-info',options:[{name:'at',value:'2026-12-07 20:00'}]})).data.content,'Only staff can look up testers.');
 await DB.prepare('DELETE FROM tester_key_uses').run();
 await DB.prepare('DELETE FROM tester_keys WHERE discord_user=?').bind(CAROL).run();
});

test('revoked keys are deleted 30 days after revocation',async()=>{
 const count=async()=>(await DB.prepare('SELECT COUNT(*) AS n FROM tester_keys WHERE revoked_at IS NOT NULL').first()).n;
 const n=await count();assert.ok(n>0);
 await pruneTesterKeys(env,T0+10*86400000);assert.equal(await count(),n,'not yet');
 await pruneTesterKeys(env,T0+40*86400000);assert.equal(await count(),0);
 assert.equal((await keysFeed(env)).keys.length,1,'active keys stay');
 await mf.dispose();
});
