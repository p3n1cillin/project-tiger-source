// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Growth numbers for the owner's dashboard, one row per UTC day in growth_daily (migration 0012). The Worker records the
// public counts itself every hour, so the dashboard keeps up even when the publisher PC is off; the PC adds what needs its
// sign-ins (YouTube views and subscribers, GitHub traffic). A source that fails is left out, and a blank never replaces a number.
import {Rejection,readLimited} from './validation.mjs';
import {channelFeed} from './discovery.mjs';
import {publicData,blogRecords} from './audience.mjs';
import {readRegisterCounts} from './mission-status.mjs';
import {referralReport} from './referrals.mjs';
import {githubFetch,GITHUB_OWNER} from './github.mjs';

export const growthFields=['youtube_subscribers','youtube_videos','youtube_views','youtube_short_views','discord_members','discord_online',
 'github_stars','github_forks','github_open_issues','github_views_14d','github_visitors_14d','devblogs','mission_steps_running','site_visits_14d'];
const channels=['website','github'];
const userAgent='ProjectTigerSite (https://d1reimagined.com, 1.0)';
const count=value=>Number.isSafeInteger(value)&&value>=0&&value<=1e9;

export async function saveGrowth(env,day,values,sources=[],videos=[]){
 const fields=growthFields.filter(f=>count(values[f]));
 const statements=[env.DB.prepare(`INSERT INTO growth_daily(day,${[...fields,'updated_at'].join(',')}) VALUES(?${',?'.repeat(fields.length+1)})
  ON CONFLICT(day) DO UPDATE SET ${[...fields.map(f=>`${f}=excluded.${f}`),'updated_at=excluded.updated_at'].join(',')}`)
  .bind(day,...fields.map(f=>values[f]),new Date().toISOString())];
 // A channel's sources are replaced as a set, so a source that drops out of the 14 days drops out of the day too.
 for(const channel of channels.filter(c=>sources.some(s=>s.channel===c))){
  statements.push(env.DB.prepare('DELETE FROM growth_sources WHERE day=? AND channel=?').bind(day,channel));
  for(const s of sources.filter(s=>s.channel===channel))statements.push(env.DB.prepare('INSERT INTO growth_sources(day,channel,source,visits_14d,unique_14d) VALUES(?,?,?,?,?)')
   .bind(day,channel,s.source,s.visits_14d,count(s.unique_14d)?s.unique_14d:null));
 }
 for(const v of videos)statements.push(env.DB.prepare(`INSERT INTO growth_videos(day,id,title,short,published,views,likes,comments) VALUES(?,?,?,?,?,?,?,?)
  ON CONFLICT(day,id) DO UPDATE SET title=excluded.title,short=excluded.short,published=excluded.published,views=excluded.views,likes=COALESCE(excluded.likes,likes),comments=COALESCE(excluded.comments,comments)`)
  .bind(day,v.id,v.title,v.short?1:0,v.published||null,v.views,count(v.likes)?v.likes:null,count(v.comments)?v.comments:null));
 await env.DB.batch(statements);
 return fields.length;
}

const getJson=async(load,url,headers={})=>{const r=await load(url,{headers:{'User-Agent':userAgent,Accept:'application/json',...headers},signal:AbortSignal.timeout(5000)});if(!r.ok)throw new Error(String(r.status));return r.json();};

export async function recordGrowth(env,load=fetch,now=new Date(),retryDelay=4000){
 const values={},sources=[],gh=url=>githubFetch(env,url,{load,throws:true});
 const parts={
  // Discord often refuses Cloudflare's shared addresses for a moment, so a refusal is retried once through the other invite.
  discord:async()=>{
   let i;try{i=await getJson(load,'https://discord.com/api/v10/invites/Mdh9vEhyFG?with_counts=true');}
   catch{await new Promise(r=>setTimeout(r,1500));i=await getJson(load,'https://discord.com/api/v10/invites/SktgRbWvDd?with_counts=true');}
   values.discord_members=i.approximate_member_count;values.discord_online=i.approximate_presence_count;
  },
  repo:async()=>{const r=await gh('/repos/'+GITHUB_OWNER+'/project-tiger-source');values.github_stars=r.stargazers_count;values.github_forks=r.forks_count;},
  issues:async()=>{values.github_open_issues=(await gh('/search/issues?q=repo:'+GITHUB_OWNER+'/project-tiger-source+type:issue+state:open&per_page=1')).total_count;},
  site:async()=>{values.devblogs=(await publicData(env)).devblogs.length;values.mission_steps_running=(await readRegisterCounts(env))?.works??null;},
  visits:async()=>{const report=await referralReport(env,14);values.site_visits_14d=report.total;sources.push(...report.sources.map(s=>({channel:'website',source:s.source,visits_14d:s.hits})));},
  // The public feed carries each upload's view count. It lists the newest 15, so totals are only taken while it holds them all.
  videos:async()=>{
   const feed=(await channelFeed(env,load)).filter(v=>Number.isSafeInteger(v.views));if(!feed.length)return;
   videos.push(...feed.map(v=>({id:v.id,title:v.title,short:v.short,published:v.published?new Date(v.published).toISOString():null,views:v.views})));
   if(feed.length<15){values.youtube_videos=feed.length;values.youtube_views=feed.reduce((n,v)=>n+v.views,0);values.youtube_short_views=feed.filter(v=>v.short).reduce((n,v)=>n+v.views,0);}
  },
  subscribers:async()=>{
   const r=await load('https://www.youtube.com/channel/'+env.YOUTUBE_CHANNEL_ID,{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'en-GB',Cookie:'SOCS=CAI'},signal:AbortSignal.timeout(5000)});
   const found=r.ok&&(await r.text()).match(/"([\d.,]+)([KM]?) subscribers"/);if(!found)throw new Error('not_found');
   values.youtube_subscribers=Math.round(Number(found[1].replace(/,/g,''))*({K:1e3,M:1e6}[found[2]]||1));
  }
 };
 const failed=[],videos=[];
 // On 30 October at 00:00 Discord, GitHub and the YouTube feed all failed together for a moment, leaving the new
 // day's row half empty for an hour; a source that fails gets one more try a few seconds later.
 const attempt=async([name,part])=>{try{await part();}catch{await new Promise(r=>setTimeout(r,retryDelay));try{await part();}catch{failed.push(name);}}};
 await Promise.all(Object.entries(parts).map(attempt));
 const saved=await saveGrowth(env,now.toISOString().slice(0,10),values,sources,videos);
 console.log(JSON.stringify({event:'growth_recorded',saved,failed}));
 return {saved,failed,videos,subscribers:values.youtube_subscribers};
}

// The PC's snapshot: {day, values: {field: count}, sources: [{channel, source, visits_14d, unique_14d}],
// videos: [{id, title, short, published, views, likes, comments}]} (public uploads only).
export async function growthBody(request){
 let body;try{body=JSON.parse(new TextDecoder().decode(await readLimited(request,64000)));}catch{throw new Rejection('invalid_json');}
 const {day,values={},sources=[],videos=[]}=body||{};
 if(typeof day!=='string'||!/^20\d\d-[01]\d-[0-3]\d$/.test(day))throw new Rejection('invalid_day');
 if(typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(k=>!growthFields.includes(k)))throw new Rejection('invalid_values');
 if(Object.values(values).some(v=>v!==null&&!count(v)))throw new Rejection('invalid_values');
 if(!Array.isArray(sources)||sources.length>200||sources.some(s=>!channels.includes(s?.channel)||typeof s.source!=='string'||!/^[\w.:-]{1,64}$/.test(s.source)||!count(s.visits_14d)||(s.unique_14d!=null&&!count(s.unique_14d))))
  throw new Rejection('invalid_sources');
 if(!Array.isArray(videos)||videos.length>500||videos.some(v=>typeof v?.id!=='string'||!/^[\w-]{11}$/.test(v.id)||typeof v.title!=='string'||!v.title.trim()||v.title.length>200||
  typeof v.short!=='boolean'||(v.published!=null&&(typeof v.published!=='string'||!/^20\d\d-[01]\d-[0-3]\dT[\d:.]+Z$/.test(v.published)))||!count(v.views)||(v.likes!=null&&!count(v.likes))||(v.comments!=null&&!count(v.comments))))
  throw new Rejection('invalid_videos');
 return {day,values,sources,videos};
}

// The video that gained the most views over the 7 days to the latest snapshot: a video with no snapshot from a week ago
// counts only if it was published inside the week (its views are then all this week's). Null when nothing gained.
export async function topGainer(env){
 try{
  const {results}=await env.DB.prepare(`SELECT v.id,v.title,v.short,v.published,v.views,v.day,
   (SELECT o.views FROM growth_videos o WHERE o.id=v.id AND o.day<=date(v.day,'-7 days') ORDER BY o.day DESC LIMIT 1) AS base
   FROM growth_videos v WHERE v.day=(SELECT MAX(day) FROM growth_videos)`).all();
  const week=r=>new Date(Date.parse(r.day+'T00:00:00Z')-7*86400000).toISOString();
  const gains=results.map(r=>({id:r.id,title:r.title,short:!!r.short,gained:r.base!=null?r.views-r.base:r.published&&r.published>=week(r)?r.views:null})).filter(r=>r.gained>0);
  return gains.sort((a,b)=>b.gained-a.gained)[0]||null;
 }catch{return null;}
}
