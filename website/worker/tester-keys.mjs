// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Keys for our servers (the hosted test servers on the VPS).
//  - /tester-key (any member; open testing since 22 Dec): issues a new key, shown once and only to the person (ephemeral), and revokes their
//    previous key. At most 3 keys a day per person.
//  - /revoke-tester-key user:<member> (staff: Manage Server): revokes every key that person holds.
//  - GET /api/internal/tester-keys (Bearer TESTER_KEYS_TOKEN): the active keys in the relay's keys.json format,
//    {"keys":[{"key_sha256","tester"[,"account","name","start"]}]} (the account fields when the tester has one).
//    The VPS pulls it every minute.
// Only the SHA-256 of a key is stored. tester is a random project id, stable per person, so the relay and its logs never
// see a Discord id. Revoked rows are deleted 30 days after revocation (pruneTesterKeys, daily cron).
export const SCOUT_ROLE_FALLBACK='1559642597973299200';
const ALPHABET='0123456789ABCDEFGHJKMNPQRSTVWXYZ',DAY=86400000,DAILY_LIMIT=3,EPHEMERAL=64;
const hex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
export const sha256=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const base32=bytes=>{let bits=0,val=0,out='';for(const b of bytes){val=(val<<8)|b;bits+=8;while(bits>=5){out+=ALPHABET[(val>>>(bits-5))&31];bits-=5;}}if(bits)out+=ALPHABET[(val<<(5-bits))&31];return out;};
export const newKey=()=>'d1t_'+base32(crypto.getRandomValues(new Uint8Array(20)));// 160 bits
const newTesterId=()=>'t'+base32(crypto.getRandomValues(new Uint8Array(5))).toLowerCase();

export const testerKeyCommands=[
 {name:'tester-key',description:'Get a test server key. It replaces your previous key.',dm_permission:false},
 {name:'revoke-tester-key',description:'Staff: revoke a tester’s hosted-server keys',dm_permission:false,default_member_permissions:'32',
  options:[{type:6,name:'user',description:'The tester whose keys to revoke',required:true}]},
 {name:'tester-info',description:'Staff: who holds a tester id, or which tester id a member has',dm_permission:false,default_member_permissions:'32',
  options:[{type:3,name:'tester',description:'Tester id from the dashboard or a report (t…)',required:false,max_length:16},
           {type:6,name:'user',description:'A member, to find their tester id',required:false},
           {type:3,name:'at',description:'UTC time Play was pressed, e.g. 2026-12-07 19:59 (from a report or the dashboard)',required:false,max_length:25}]},
];

// Staff lookup: tester id <-> Discord member, from the key table only (sessions and reports stay on the VPS dashboard).
export async function testersAt(env,at){
 const m=/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(at||'');
 if(!m)return 'Give the time as `2026-12-07 19:59` (UTC).';
 const t=Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]||'00'}Z`);if(!t)return 'That time could not be read.';
 const {results=[]}=await env.DB.prepare('SELECT u.tester,u.at,k.discord_user FROM tester_key_uses u LEFT JOIN (SELECT DISTINCT tester,discord_user FROM tester_keys) k ON k.tester=u.tester WHERE u.at BETWEEN ? AND ? ORDER BY u.at').bind(new Date(t-180000).toISOString(),new Date(t+180000).toISOString()).all();
 if(!results.length)return `Nobody pressed Play with a key between ${new Date(t-180000).toISOString().slice(11,16)} and ${new Date(t+180000).toISOString().slice(11,16)} UTC.`;
 return [`Play pressed with a key within 3 minutes of ${m[1]} ${m[2]}:${m[3]} UTC:`,
  ...results.slice(0,15).map(r=>`- ${r.at.slice(11,19)}: \`${r.tester}\` ${/^\d{17,20}$/.test(r.discord_user||'')?`<@${r.discord_user}>`:'(lab key)'}`)].join('\n');
}

export async function testerInfo(env,{tester,user}){
 if(tester&&!/^t[0-9a-z]{8}$/.test(tester))return 'That is not a tester id (it looks like `t` and 8 letters or digits).';
 const {results=[]}=tester
  ?await env.DB.prepare('SELECT tester,discord_user,issued_at,revoked_at,role_ok_at FROM tester_keys WHERE tester=? ORDER BY issued_at DESC').bind(tester).all()
  :await env.DB.prepare('SELECT tester,discord_user,issued_at,revoked_at,role_ok_at FROM tester_keys WHERE discord_user=? ORDER BY issued_at DESC').bind(user).all();
 if(!results.length)return tester?`No key with tester id \`${tester}\`. Revoked keys are deleted after 30 days.`:`<@${user}> has never had a key.`;
 const who=/^\d{17,20}$/.test(results[0].discord_user)?`<@${results[0].discord_user}> (id ${results[0].discord_user})`:`\`${results[0].discord_user}\` (not a Discord member: a lab key)`;
 const day=t=>t?t.slice(0,16).replace('T',' ')+' UTC':'-';
 return [`Tester id \`${results[0].tester}\` belongs to ${who}.`,
  ...results.slice(0,5).map(r=>`- key made ${day(r.issued_at)}: ${r.revoked_at?'revoked '+day(r.revoked_at):'**active**'}; Scout role last confirmed ${day(r.role_ok_at)}`),
  ...await lastUses(env,results[0].tester),
  'Sessions and reports for this tester id are on the VPS dashboard.'].join('\n');
}

async function lastUses(env,tester){
 const {results=[]}=await env.DB.prepare('SELECT at FROM tester_key_uses WHERE tester=? ORDER BY at DESC LIMIT 5').bind(tester).all();
 return results.length?[`Last Play presses (UTC): ${results.map(r=>r.at.slice(0,16).replace('T',' ')).join(', ')}`]:['No Play presses recorded yet.'];
}

const say=(content)=>({type:4,data:{content,flags:EPHEMERAL,allowed_mentions:{parse:[]}}});

export async function issueKey(env,discordUser,now=Date.now()){
 const rows=(await env.DB.prepare('SELECT tester,issued_at FROM tester_keys WHERE discord_user=? ORDER BY issued_at DESC').bind(discordUser).all()).results||[];
 if(rows.filter(r=>Date.parse(r.issued_at)>now-DAY).length>=DAILY_LIMIT)return {limited:true};
 const tester=rows[0]?.tester||newTesterId(),key=newKey(),at=new Date(now).toISOString();
 await env.DB.batch([
  env.DB.prepare('UPDATE tester_keys SET revoked_at=? WHERE discord_user=? AND revoked_at IS NULL').bind(at,discordUser),
  // The interaction comes from a server member, so the key starts with a confirmed membership (role_ok_at).
  env.DB.prepare('INSERT INTO tester_keys(key_sha256,tester,discord_user,issued_at,role_ok_at) VALUES(?,?,?,?,?)').bind(await sha256(key),tester,discordUser,at,at),
 ]);
 return {key,tester};
}

export async function revokeKeys(env,discordUser,now=Date.now()){
 const r=await env.DB.prepare('UPDATE tester_keys SET revoked_at=? WHERE discord_user=? AND revoked_at IS NULL').bind(new Date(now).toISOString(),discordUser).run();
 return r?.meta?.changes||0;
}

export async function testerKeyInteraction(interaction,env,{now=Date.now()}={}){
 const user=interaction.member?.user?.id;
 // Commands are registered for every server the app is in; "Manage Server" elsewhere says nothing about ours.
 if(!env.DISCORD_GUILD_ID||interaction.guild_id!==env.DISCORD_GUILD_ID||!/^\d{17,20}$/.test(user||''))return say('Use this in the Project Tiger server.');
 if(interaction.data?.name==='revoke-tester-key'){
  // Discord hides the command from members without Manage Server; the permission is checked again here.
  if(!(BigInt(interaction.member?.permissions||'0')&32n))return say('Only staff can revoke keys.');
  const target=interaction.data?.options?.find(o=>o.name==='user')?.value;
  if(!/^\d{17,20}$/.test(target||''))return say('Choose a member.');
  const n=await revokeKeys(env,target,now);
  return say(n?`Revoked ${n} key${n===1?'':'s'} for <@${target}>. The VPS drops them within about a minute.`:`<@${target}> has no active key.`);
 }
 if(interaction.data?.name==='tester-info'){
  // Hidden from members without Manage Server by Discord, and checked again here.
  if(!(BigInt(interaction.member?.permissions||'0')&32n))return say('Only staff can look up testers.');
  const opt=n=>interaction.data?.options?.find(o=>o.name===n)?.value;
  const tester=String(opt('tester')||'').trim().toLowerCase(),target=opt('user'),at=String(opt('at')||'').trim();
  if(at&&!tester&&!target)return say(await testersAt(env,at));
  if(!tester&&!/^\d{17,20}$/.test(target||''))return say('Give a tester id, choose a member, or give a time.');
  return say(await testerInfo(env,tester?{tester}:{user:target}));
 }
 const issued=await issueKey(env,user,now);
 if(issued.limited)return say('You have had 3 keys in the last 24 hours. Try again tomorrow, or ask staff if something is wrong.');
 return say([`Your key for our servers:`,'```',issued.key,'```',
  'Open Destiny.exe and press **Paste** in Setup (Settings, Servers, if you already set it up). This is the only time it is shown, and it replaces any key you had before.',
  'Your key is linked to your Discord account, so we can see when you play on our servers and help you when something goes wrong.',
  'Keep it to yourself. If it leaks, run /tester-key again to get a new one.'].join('\n'));
}

// The relay's keys.json, active keys only.
export async function keysFeed(env){
 // With the tester's account (worker/tester-account.mjs) when there is one: the relay passes account, name and start to
 // the server set (D1R_ACCOUNT, D1R_NPID, D1R_START) and keys the player store by account.
 const {results=[]}=await env.DB.prepare('SELECT k.key_sha256,k.tester,a.account,a.name,a.start FROM tester_keys k LEFT JOIN tester_accounts a ON a.tester=k.tester WHERE k.revoked_at IS NULL ORDER BY k.issued_at').all();
 return {keys:results.filter(r=>/^[0-9a-f]{64}$/.test(r.key_sha256)).map(r=>({key_sha256:r.key_sha256,tester:r.tester,
  ...(r.account&&/^a[0-9a-f]{12}$/.test(r.account)&&/^[A-Za-z0-9_-]{3,16}$/.test(r.name||'')?{account:r.account,name:r.name,start:r.start==='fresh'||r.start==='geared'?r.start:null}:{})}))};
}

export const pruneTesterKeys=async(env,now=Date.now())=>{
 await env.DB.prepare('DELETE FROM tester_key_uses WHERE at < ?').bind(new Date(now-30*DAY).toISOString()).run().catch(()=>{});
 return env.DB.prepare('DELETE FROM tester_keys WHERE revoked_at IS NOT NULL AND revoked_at < ?').bind(new Date(now-30*DAY).toISOString()).run();
};
