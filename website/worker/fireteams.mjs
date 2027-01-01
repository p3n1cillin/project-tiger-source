// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Players looking for others, for /fireteams (companion.mjs). One open post per Guardian; it ends by itself: a "now" or a
// timed one 2 hours after its start, a "tonight" one 5 hours after 19:00 in the player's own time zone. Names and texts are
// shown to signed-in players with a Guardian only.
import {sha256} from './tester-keys.mjs';
import {overLimit} from './tester-relay.mjs';

const HOUR=3600000,AHEAD=7*24*HOUR,POSTS_HOUR=6,POSTS_IP_HOUR=60;
export const MOST_WANTED=5,ACTIVITY_MAX=40,NOTE_MAX=140;
// One line of plain text: no control, invisible or direction-changing characters.
const line=v=>String(v||'').normalize('NFC').replace(/[\p{C}\s]+/gu,' ').trim();

/** What a clock in `zone` shows at `ms`, as the UTC time that would show the same. */
function wall(ms,zone){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(ms).map(x=>[x.type,Number(x.value)]));
 return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
}
/** The moment a clock in `zone` shows `local` (YYYY-MM-DDTHH:MM), or NaN. */
export function moment(local,zone){
 const want=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)?Date.parse(local+'Z'):NaN;
 if(Number.isNaN(want))return NaN;
 let at=want;for(let i=0;i<2;i++)at+=want-wall(at,zone);// twice: the first step may cross a change of the clocks
 return at;
}
/** {starts_at,ends_at} in ms, or what is wrong. */
export function times(starts,local,zone,now){
 try{new Intl.DateTimeFormat('en-GB',{timeZone:zone||'?'});}catch{return 'That time zone is not known. Write it like Europe/London.';}
 if(starts==='now')return {starts_at:now,ends_at:now+2*HOUR};
 if(starts==='tonight'){const at=Math.max(now,moment(new Date(wall(now,zone)).toISOString().slice(0,10)+'T19:00',zone));return {starts_at:at,ends_at:at+5*HOUR};}
 if(starts!=='at')return 'Choose when.';
 const at=moment(local,zone);
 if(Number.isNaN(at))return 'Choose the day and the time.';
 if(at<now-HOUR/4||at>now+AHEAD)return 'Choose a time from now to a week ahead.';
 return {starts_at:at,ends_at:at+2*HOUR};
}

export async function fireteams(env,me,now=Date.now()){
 const at=new Date(now).toISOString();
 const posts=(await env.DB.prepare('SELECT f.*,a.name FROM fireteams f JOIN tester_accounts a ON a.account=f.account WHERE f.ends_at>? ORDER BY f.starts_at,f.id LIMIT 50').bind(at).all()).results||[];
 const members=(await env.DB.prepare('SELECT m.fireteam,m.account,a.name FROM fireteam_members m JOIN fireteams f ON f.id=m.fireteam JOIN tester_accounts a ON a.account=m.account WHERE f.ends_at>? ORDER BY m.joined_at').bind(at).all()).results||[];
 return posts.map(p=>{const who=members.filter(m=>m.fireteam===p.id);
  return {id:p.id,name:p.name,activity:p.activity,note:p.note,wanted:p.wanted,starts:p.starts,starts_at:p.starts_at,ends_at:p.ends_at,mine:p.account===me,joined:who.some(m=>m.account===me),members:who.map(m=>m.name)};});
}

/** Do what the form says for account `me`. Returns what went wrong, for the player to read, or nothing. */
export async function fireteamAction(env,me,fields,{now=Date.now(),ip='unknown'}={}){
 const at=new Date(now).toISOString(),action=fields.get('action'),id=Number(fields.get('id'));
 if(action==='post'){
  const activity=line(fields.get('activity')),note=line(fields.get('note')),wanted=Number(fields.get('wanted'));
  if(activity.length<3||activity.length>ACTIVITY_MAX)return `Say what you want to play, in 3 to ${ACTIVITY_MAX} characters.`;
  if(note.length>NOTE_MAX)return `A note has at most ${NOTE_MAX} characters.`;
  if(!Number.isInteger(wanted)||wanted<1||wanted>MOST_WANTED)return `You can look for 1 to ${MOST_WANTED} players.`;
  const when=times(fields.get('starts'),fields.get('at')||'',line(fields.get('zone')),now);
  if(typeof when==='string')return when;
  if(await overLimit(env,ip,await sha256('fireteam|'+me),now,{bucket:'wft',perKey:POSTS_HOUR,perIp:POSTS_IP_HOUR}).catch(()=>0))return 'That is enough posts for now. Try again in an hour.';
  const [,,made]=await env.DB.batch([
   env.DB.prepare('DELETE FROM fireteam_members WHERE fireteam IN (SELECT id FROM fireteams WHERE account=? AND ends_at<=?)').bind(me,at),
   env.DB.prepare('DELETE FROM fireteams WHERE account=? AND ends_at<=?').bind(me,at),
   env.DB.prepare('INSERT INTO fireteams(account,activity,note,wanted,starts,starts_at,ends_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(account) DO NOTHING').bind(me,activity,note,wanted,fields.get('starts'),new Date(when.starts_at).toISOString(),new Date(when.ends_at).toISOString())]);
  return made.meta.changes?undefined:'You have an open post already. Take it down first.';
 }
 if(action==='close'){
  await env.DB.batch([env.DB.prepare('DELETE FROM fireteam_members WHERE fireteam IN (SELECT id FROM fireteams WHERE account=?)').bind(me),env.DB.prepare('DELETE FROM fireteams WHERE account=?').bind(me)]);
  return;
 }
 if(!Number.isSafeInteger(id)||!['join','leave'].includes(action))return 'That request was not understood.';
 if(action==='leave'){await env.DB.prepare('DELETE FROM fireteam_members WHERE fireteam=? AND account=?').bind(id,me).run();return;}
 const r=await env.DB.prepare('INSERT INTO fireteam_members(fireteam,account,joined_at) SELECT ?1,?2,?3 WHERE EXISTS(SELECT 1 FROM fireteams WHERE id=?1 AND account<>?2 AND ends_at>?3 AND wanted>(SELECT COUNT(*) FROM fireteam_members WHERE fireteam=?1)) ON CONFLICT DO NOTHING').bind(id,me,at).run();
 if(!r.meta.changes)return 'That post is full or over.';
}

// Ended posts, and those of accounts that no longer exist (daily cron).
export const pruneFireteams=(env,now=Date.now())=>env.DB.batch([
 env.DB.prepare('DELETE FROM fireteams WHERE ends_at<=? OR account NOT IN (SELECT account FROM tester_accounts)').bind(new Date(now).toISOString()),
 env.DB.prepare('DELETE FROM fireteam_members WHERE fireteam NOT IN (SELECT id FROM fireteams) OR account NOT IN (SELECT account FROM tester_accounts)')]);
