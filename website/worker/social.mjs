// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Shares each new Dev Blog, video and Short beyond Discord: Bluesky (BLUESKY_HANDLE + BLUESKY_APP_PASSWORD secrets) and
// Mastodon (MASTODON_INSTANCE + MASTODON_TOKEN secrets). A network without its secrets is skipped, so nothing is sent until
// the owner connects it. Each item goes to each network once (social_posts, migration 0014), and a failure is only logged:
// it never fails a publish.
import {publicBlog} from './audience.mjs';

const origin='https://d1reimagined.com';
const userAgent='ProjectTigerSite (https://d1reimagined.com, 1.0)';
const tags=['Destiny','Destiny1','GamePreservation'];
const clip=(text,max)=>{const chars=[...text];return chars.length<=max?text:chars.slice(0,max-1).join('').trimEnd()+'…';};

// What a post says: a headline, a short summary, the link and its preview image.
export function devBlogPost(record,{video=false}={}){
 const b=publicBlog(record),url=origin+'/devblogs/'+b.slug;
 const youtube=/^[\w-]{11}$/.test(b.youtube_id||'')?b.youtube_id:null;
 return {key:(video?'video:':'devblog:')+b.slug,headline:video?`New video: ${b.title}`:`New Dev Blog: ${b.title}`,summary:b.summary,
  url:video&&youtube?'https://youtu.be/'+youtube:url,title:b.title,
  image:youtube?`https://i.ytimg.com/vi/${youtube}/hqdefault.jpg`:b.thumbnail?origin+b.thumbnail:null};
}
export function shortPost(short){
 return {key:'short:'+short.id,headline:`New Short: ${short.title}`,summary:'The original Destiny, restored and running again. More on the site and the channel.',
  url:'https://youtube.com/shorts/'+short.id,title:short.title,image:`https://i.ytimg.com/vi/${short.id}/hqdefault.jpg`,tags:[...tags,'Shorts']};
}

// Bluesky text is at most 300 characters; hashtags and the link card are added as rich-text facets and an embed.
export function blueskyRecord(post,now=new Date()){
 const tagLine=(post.tags||tags).map(t=>'#'+t).join(' ');
 const text=clip(`${post.headline}\n\n${post.summary}`,300-tagLine.length-2)+'\n\n'+tagLine;
 const bytes=new TextEncoder(),facets=[];
 for(const t of post.tags||tags){
  const at=text.lastIndexOf('#'+t);const start=bytes.encode(text.slice(0,at)).length;
  facets.push({index:{byteStart:start,byteEnd:start+bytes.encode('#'+t).length},features:[{$type:'app.bsky.richtext.facet#tag',tag:t}]});
 }
 return {$type:'app.bsky.feed.post',text,createdAt:now.toISOString(),langs:['en'],facets,
  embed:{$type:'app.bsky.embed.external',external:{uri:post.url,title:clip(post.title,300),description:clip(post.summary,300)}}};
}
export function mastodonStatus(post){
 const tagLine=(post.tags||tags).map(t=>'#'+t).join(' ');
 return clip(`${post.headline}\n\n${post.summary}`,500-post.url.length-tagLine.length-4)+`\n\n${post.url}\n\n${tagLine}`;
}

async function bluesky(env,post,load){
 const service=(env.BLUESKY_SERVICE||'https://bsky.social').replace(/\/$/,'');
 const call=async(path,init)=>{const r=await load(service+'/xrpc/'+path,{...init,signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error('bluesky_'+r.status);return r.json();};
 const session=await call('com.atproto.server.createSession',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifier:env.BLUESKY_HANDLE.trim(),password:env.BLUESKY_APP_PASSWORD.trim()})});
 const auth={Authorization:'Bearer '+session.accessJwt},record=blueskyRecord(post);
 if(post.image){try{// the preview image is optional: a post without one is still worth sending
  const image=await load(post.image,{headers:{'User-Agent':userAgent},signal:AbortSignal.timeout(5000)});
  const type=image.headers.get('content-type')||'';const data=image.ok&&/^image\/(jpeg|png|webp)$/.test(type)?await image.arrayBuffer():null;
  if(data&&data.byteLength<950000)record.embed.external.thumb=(await call('com.atproto.repo.uploadBlob',{method:'POST',headers:{...auth,'Content-Type':type},body:data})).blob;
 }catch{}}
 await call('com.atproto.repo.createRecord',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({repo:session.did,collection:'app.bsky.feed.post',record})});
}
async function mastodon(env,post,load){
 const instance=env.MASTODON_INSTANCE.trim().replace(/\/$/,'');if(!/^https:\/\/[a-z0-9.-]+$/i.test(instance))throw new Error('mastodon_instance');
 const r=await load(instance+'/api/v1/statuses',{method:'POST',signal:AbortSignal.timeout(8000),
  headers:{Authorization:'Bearer '+env.MASTODON_TOKEN.trim(),'Content-Type':'application/json','Idempotency-Key':post.key},
  body:JSON.stringify({status:mastodonStatus(post),visibility:'public',language:'en'})});
 if(!r.ok)throw new Error('mastodon_'+r.status);
}

export const networks={
 bluesky:{ready:env=>!!(env.BLUESKY_HANDLE&&env.BLUESKY_APP_PASSWORD),send:bluesky},
 mastodon:{ready:env=>!!(env.MASTODON_INSTANCE&&env.MASTODON_TOKEN),send:mastodon}
};

export async function share(env,post,load=fetch){
 const sent=[];
 for(const [name,network] of Object.entries(networks)){
  if(!network.ready(env))continue;
  const key=name+':'+post.key;
  if(await env.DB.prepare('SELECT 1 FROM social_posts WHERE key=?').bind(key).first())continue;
  try{await network.send(env,post,load);}catch(error){console.log(JSON.stringify({event:'social_failed',network:name,detail:String(error?.message||'error').slice(0,60)}));continue;}
  await env.DB.prepare('INSERT OR IGNORE INTO social_posts(key,posted_at) VALUES(?,?)').bind(key,new Date().toISOString()).run();
  sent.push(name);
 }
 if(sent.length)console.log(JSON.stringify({event:'social_shared',networks:sent}));
 return sent;
}

// Milestones: a video passing 1,000 views (then 2,500, 5,000 …) or the channel passing 100 subscribers (then 250, 500 …)
// gets one thank-you post in #dev-updates and on the connected networks. Only the highest threshold reached is posted, so a
// video that jumps past several, or a first run, makes one post, never a burst. A failed Discord post is retried next hour.
const viewSteps=[1e3,2.5e3,5e3,1e4,2.5e4,5e4,1e5,2.5e5,5e5,1e6],subscriberSteps=[100,250,500,1e3,2.5e3,5e3,1e4,2.5e4,5e4,1e5];
const thousands=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
export function milestones({videos=[],subscribers}){
 const found=[];
 for(const v of videos){
  const reached=viewSteps.filter(s=>v.views>=s);if(!reached.length)continue;const step=reached.at(-1);
  const url=v.short?'https://youtube.com/shorts/'+v.id:'https://youtu.be/'+v.id;
  found.push({keys:reached.map(s=>`milestone:video:${v.id}:${s}`),discord:`**🎉 “${v.title}” just passed ${thousands(step)} views.** Thank you for watching and sharing!\n${url}`,
   post:{key:`milestone:video:${v.id}:${step}`,headline:`“${v.title}” just passed ${thousands(step)} views. Thank you!`,summary:'The original Destiny, restored and running again, one step at a time.',url,title:v.title,image:`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`}});
 }
 const reached=subscriberSteps.filter(s=>subscribers>=s);
 if(reached.length){const step=reached.at(-1);found.push({keys:reached.map(s=>`milestone:subscribers:${s}`),
  discord:`**🎉 The YouTube channel just passed ${thousands(step)} subscribers.** Thank you, Guardians!\nhttps://www.youtube.com/@d1reimagined`,
  post:{key:`milestone:subscribers:${step}`,headline:`Project Tiger just passed ${thousands(step)} YouTube subscribers. Thank you!`,summary:'Follow the restoration of the original Destiny, from the first mission onwards.',url:'https://www.youtube.com/@d1reimagined',title:'Project Tiger on YouTube',image:null}});}
 return found;
}
export async function celebrate(env,growth,postDiscord,load=fetch){
 let posted=0;
 for(const m of milestones(growth)){
  if(await env.DB.prepare('SELECT 1 FROM social_posts WHERE key=?').bind(m.post.key).first())continue;
  const sent=await postDiscord({username:'Project Tiger',allowed_mentions:{parse:[]},content:m.discord});
  if(!sent.sent)continue;
  await env.DB.batch(m.keys.map(key=>env.DB.prepare('INSERT OR IGNORE INTO social_posts(key,posted_at) VALUES(?,?)').bind(key,new Date().toISOString())));
  await share(env,m.post,load);posted++;
 }
 return posted;
}
