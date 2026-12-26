// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Public projection of published records. The project is open source: every published field is public.
// Curated public slugs remain canonical so links shared before membership was retired keep working.
import {londonDay} from './validation.mjs';
import {countsLine,kindsLine} from './mission.mjs';
export function publicBlog(b){
 const slug=b.public_slug||b.slug||b.id;
 const screenshots=(b.screenshots||[]).map(v=>({src:v.src,alt:v.alt||b.title||'Development screenshot'}));
 for(const v of b.public_screenshots||[])if(!screenshots.some(s=>s.src===v.src))screenshots.push({src:v.src,alt:(b.title||b.public_title||'Development update')+' — development screenshot'});
 const article=(b.article&&b.article.length?b.article:b.public_article)||[];
 return {id:slug,slug,title:b.title||b.public_title||'Development update',summary:b.summary||b.public_summary||'',published_at:b.published_at,modified_at:b.modified_at||b.published_at,article,thumbnail:b.thumbnail||b.hero||screenshots[0]?.src||'',hero:b.hero||'',screenshots,before_after:b.before_after||[],youtube_id:b.youtube_id||'',build:b.build||'',commit:b.commit||'',category:b.category||'',milestone:b.milestone||'',mission_step:b.mission_step||'',tags:b.tags||[]};
}
// Discord announcement for a newly published Dev Blog: public fields only, and no pings.
export const discordWebhook=/^https:\/\/(?:(?:ptb|canary)\.)?(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/;
// Secrets pasted into a terminal often carry a trailing newline or spaces; trim before checking.
export const webhookUrl=value=>{const url=String(value||'').trim();return discordWebhook.test(url)?url:'';};
const repository='https://github.com/p3n1cillin/project-tiger-source';
const clip=(text,limit)=>text.length>limit?text.slice(0,limit-1).trimEnd()+'…':text;
export function devBlogAnnouncement(record,origin){
 const b=publicBlog(record),url=origin+'/devblogs/'+b.slug+'?ref=discord';// the Discord app sends no referrer, so links say where they came from
 const highlights=b.article.filter(v=>v.type==='bullet').slice(0,5).map(v=>'• '+clip(v.text.replace(/^[•\-\s]+/,''),160));
 const description=clip(b.summary,500)+(highlights.length?'\n\n**Highlights**\n'+highlights.join('\n'):'')+`\n\n[Read the full update →](${url})`;
 const fields=[...(b.build?[{name:'Build',value:clip(b.build,80),inline:true}]:[]),...(/^[0-9a-f]{7,40}$/i.test(b.commit)?[{name:'Commit',value:`[${b.commit.slice(0,10)}](${repository}/commit/${b.commit})`,inline:true}]:[]),...(/^[A-Za-z0-9_-]{11}$/.test(b.youtube_id)?[{name:'Video',value:'https://youtu.be/'+b.youtube_id}]:[])];
 return {username:'Project Tiger',allowed_mentions:{parse:[]},embeds:[{author:{name:b.milestone?'Milestone · Dev Blog':'Dev Blog'},title:clip(b.title,256),url,description,color:b.milestone?0xefc979:0x5b8cff,...(b.thumbnail?{image:{url:origin+b.thumbnail}}:{}),...(fields.length?{fields}:{}),footer:{text:'Project Tiger · open-source Destiny 1 preservation'},timestamp:b.published_at}]};
}
// A Dev Blog marked as a milestone is also announced in #announcements; it may ping only the Tower Broadcast role.
export function milestoneAnnouncement(record,origin,roleId){
 const b=publicBlog(record);if(!b.milestone)return null;
 const role=/^\d{17,20}$/.test(String(roleId||''))?String(roleId):'';
 return {username:'Project Tiger',content:clip(`${role?`<@&${role}> `:''}**New milestone: ${b.milestone}**\n${b.summary}`,1900),allowed_mentions:{parse:[],roles:role?[role]:[]},embeds:devBlogAnnouncement(record,origin).embeds};
}
// #polls, when an article's video comes out: what should the next Dev Blog show first? Runs a week; never pings.
export function videoPoll(record,origin){
 const b=publicBlog(record),answers=Array.isArray(record.next_poll)?record.next_poll:[];
 if(!b.youtube_id||answers.length<2)return null;
 // The #polls webhook was made in Discord without an avatar, so the post brings the project mark itself.
 // The Dev Blog itself is announced in #dev-updates; here it is only context for the vote, so its links don't embed.
 return {username:'Project Tiger',avatar_url:origin+'/apple-touch-icon.png',content:clip(`Vote on the next Dev Blog. Catch up on the latest first: [${b.title}](<${origin}/devblogs/${b.slug}?ref=discord>) · [video](<https://youtu.be/${b.youtube_id}>)`,1900),allowed_mentions:{parse:[]},
  poll:{question:{text:'What should the next Dev Blog show first?'},answers:answers.map(text=>({poll_media:{text}})),duration:168,allow_multiselect:false}};
}
// Sunday digest for #announcements: the week's Dev Blogs, commit count, open help-wanted tasks and one question. Never pings.
const generalChannel='1558817183587631247';
const prompts=['What was your first raid, and who did you run it with?','Which Destiny 1 location should we show next?','What do you remember most about the Cosmodrome?','Which original weapon would you most like to see working again?','What did Year One feel like to you?','Which strike from Destiny 1 do you miss most?'];
// #dev-updates, when an article's video comes out. Discord turns the youtu.be link into a playable preview.
export function videoAnnouncement(record,origin){
 const b=publicBlog(record);if(!b.youtube_id)return null;
 return {username:'Project Tiger',allowed_mentions:{parse:[]},content:clip(`**New video: ${b.title}**\nhttps://youtu.be/${b.youtube_id}\nFull report: <${origin}/devblogs/${b.slug}?ref=discord>`,1900)};
}
// top: the video that gained the most views this week ({id,title,short,gained}); mission: {running,total,next}.
export function weeklyDigest({blogs,commits,commitsMore=false,issues,issuesKnown=true,videos=[],top=null,mission=null,now,origin}){
 const since=new Date(now.getTime()-7*86400000).toISOString();
 const week=blogs.filter(b=>b.published_at>=since).sort((a,b)=>a.published_at.localeCompare(b.published_at));
 const watched=videos.filter(v=>v.published>=since&&/^[A-Za-z0-9_-]{11}$/.test(v.id)).sort((a,b)=>a.published.localeCompare(b.published));
 if(!week.length&&!commits&&!watched.length)return null;
 const sections=[];
 if(week.length)sections.push('**Dev Blogs**\n'+week.slice(-7).map(b=>`• [${clip(b.title,90)}](${origin}/devblogs/${b.slug}?ref=discord)${b.milestone?' · milestone':''}`).join('\n'));
 if(watched.length)sections.push('**Videos**\n'+watched.slice(-6).map(v=>`• [${clip(v.title.replace(/[[\]]/g,''),90)}](https://youtu.be/${v.id})${v.short?' · Short':''}`).join('\n'));
 if(top&&/^[A-Za-z0-9_-]{11}$/.test(top.id)&&top.gained>0)sections.push(`**Most watched this week**\n• [${clip(String(top.title).replace(/[[\]]/g,''),90)}](${top.short?'https://youtube.com/shorts/':'https://youtu.be/'}${top.id}) · +${String(top.gained).replace(/\B(?=(\d{3})+(?!\d))/g,',')} views. Sharing it helps more Guardians find the project.`);
 if(mission)sections.push(`**In game**\n${countsLine(mission)}${kindsLine(mission)?` (${kindsLine(mission)})`:''}. [What works, step by step](${origin}/progress?ref=discord)`);
 if(commits)sections.push(`**Code**\n${commits}${commitsMore?'+':''} commit${commits===1&&!commitsMore?'':'s'} to the source this week. [See them on GitHub](${repository}/commits)`);
 sections.push('**Help wanted**\n'+(issues.length?issues.filter(i=>/^https:\/\/github\.com\//.test(i.url)).slice(0,5).map(i=>`• [${clip(i.title.replace(/[[\]]/g,''),90)}](${i.url})`).join('\n')+`\nNo game files needed. [How to help](${origin}/collaborate)`:!issuesKnown?`Tasks that need no game files are labelled [good first issue on GitHub](${repository}/labels/good%20first%20issue). [How to help](${origin}/collaborate)`:`Testing, documentation, research and code are all welcome. [How to help](${origin}/collaborate)`));
 sections.push(`**Over to you**\n${prompts[Math.floor(now.getTime()/(7*86400000))%prompts.length]} Tell us in <#${generalChannel}>.`);
 return {username:'Project Tiger',allowed_mentions:{parse:[]},embeds:[{title:'This week in Project Tiger',url:origin+'/devblogs?ref=discord',description:clip(sections.join('\n\n'),4000),color:0x5b8cff,footer:{text:'Project Tiger · open-source Destiny 1 preservation'},timestamp:now.toISOString()}]};
}
export async function rawRecords(env){const {results}=await env.DB.prepare('SELECT kind,payload,updated_at FROM records ORDER BY updated_at DESC LIMIT 200').all();return results.map(r=>({kind:r.kind,value:{...JSON.parse(r.payload),modified_at:r.updated_at}}));}
export async function blogRecords(env){const {results}=await env.DB.prepare("SELECT payload,updated_at FROM records WHERE kind='devblogs' ORDER BY json_extract(payload,'$.published_at') DESC LIMIT 200").all();return results.map(r=>{const raw=JSON.parse(r.payload);return {raw,updated_at:r.updated_at,blog:publicBlog({...raw,modified_at:r.updated_at})};});}
const timeline=records=>records.map(r=>r.value).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
export async function publicData(env){
 const records=await rawRecords(env),devblogs=records.filter(r=>r.kind==='devblogs').map(r=>publicBlog(r.value)).sort((a,b)=>b.published_at.localeCompare(a.published_at));
 const current=records.find(r=>r.kind==='project-status')?.value||{};
 return {status:{focus:current.focus||'Destiny 1 on PC',status:current.status||'In development',latest_blog:devblogs[0]?.title||'Coming later',updated:devblogs[0]?londonDay(devblogs[0].published_at):'Not yet public'},devblogs,'dev-events':timeline(records.filter(r=>r.kind==='dev-events')),milestones:timeline(records.filter(r=>r.kind==='milestones')),media:records.filter(r=>r.kind==='media').map(r=>r.value)};
}
export async function publicImage(env,path){
 for(const {value} of await rawRecords(env)){
  const paths=[value.thumbnail,value.hero,value.src,...(value.screenshots||[]).map(v=>v.src),...(value.public_screenshots||[]).map(v=>v.src),...(value.before_after||[]).flatMap(v=>[v.before,v.after])];
  if(paths.includes(path))return true;
 }
 return false;
}
