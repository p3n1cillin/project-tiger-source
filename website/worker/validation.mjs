// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {missionStepIds} from './mission.mjs';
export class Rejection extends Error {constructor(code,status=400){super(code);this.code=code;this.status=status;}}
export const kinds=new Set(['devblogs','dev-events','project-status','media','milestones']);
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const allowed=(v,keys)=>{if(!object(v)||Object.keys(v).some(k=>!keys.includes(k)))throw new Rejection('invalid_fields');};
const str=(v,max=200,required=true)=>{if(v===undefined&&!required)return '';if(typeof v!=='string'||v.length>max||(required&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))throw new Rejection('invalid_text');return v.trim();};
const slug=v=>{if(typeof v!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)||v.length>90)throw new Rejection('invalid_slug');return v;};
const list=(v,max,mapper)=>{if(v===undefined)return [];if(!Array.isArray(v)||v.length>max)throw new Rejection('invalid_list');return v.map(mapper);};
const date=v=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)||!Number.isFinite(Date.parse(v))||Date.parse(v)>Date.now()+300000)throw new Rejection('invalid_date');const normalized=new Date(v).toISOString();if(normalized.replace('.000Z','Z')!==v.replace('.000Z','Z'))throw new Rejection('invalid_date');return normalized;};
const image=v=>{if(!v)return '';if(typeof v!=='string'||!/^\/media\/[a-f0-9]{64}\.webp$/.test(v))throw new Rejection('invalid_image');return v;};
export const londonDay=value=>{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));const fields=Object.fromEntries(parts.map(v=>[v.type,v.value]));return `${fields.year}-${fields.month}-${fields.day}`;};
export function privacyCheck(value,extra=''){
 const s=JSON.stringify(value);
 const forbidden=/openai|chatgpt|codex|anthropic|\bclaude\b|\bgemini\b|\bcopilot\b|\bcursor\b|\bllm\b|\bmcp\b|ai[ -]agent|ai[ -](generated|assisted|powered)|localhost|127\.0\.0\.1|192\.168\.|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d|\b[a-z]:[\\/]|\\\\[a-z0-9]|\.env\b|sk-[a-z0-9]{12}|bearer\s+[a-z0-9._-]{12}|https?:\/\/[^\s"]*(?:gmail|github)\.com/i;
 if(forbidden.test(s)||/[\w.+-]+@(?!d1reimagined\.com\b)[\w.-]+\.[a-z]{2,}/i.test(s))throw new Rejection('privacy_rejected');
 for(const word of extra.split('|').filter(Boolean))if(s.toLowerCase().includes(word.toLowerCase()))throw new Rejection('privacy_rejected');
}
export function validate(kind,value,extra=''){
 if(!kinds.has(kind))throw new Rejection('unknown_type',404);
 let result;
 if(kind==='project-status'){
  allowed(value,['id','focus','build','status','milestone','latest_blog','updated']);
  result={id:'current'};for(const k of ['focus','build','status','milestone','latest_blog'])result[k]=str(value[k],160,false);result.updated=value.updated?date(value.updated):'';
 }else if(kind==='devblogs'){
  allowed(value,['id','slug','title','summary','article','published_at','youtube_id','shorts','thumbnail','hero','build','commit','milestone','mission_step','next_poll','category','tags','event_ids','screenshots','before_after','public_title','public_summary','public_screenshots','public_slug','public_article']);
  result={id:slug(value.id),slug:slug(value.slug),title:str(value.title,160),summary:str(value.summary,600),published_at:date(value.published_at),build:str(value.build,80,false),milestone:str(value.milestone,160,false),category:str(value.category,80,false),tags:list(value.tags,12,v=>str(v,50)),event_ids:list(value.event_ids,30,slug),thumbnail:image(value.thumbnail),hero:image(value.hero)};
  if(!Array.isArray(value.article)||!value.article.length)throw new Rejection('article_required');
  result.article=list(value.article,100,v=>{allowed(v,['type','text']);if(!['heading','paragraph','bullet'].includes(v.type))throw new Rejection('invalid_article');return {type:v.type,text:str(v.text,3000)};});
  result.youtube_id=str(value.youtube_id,11,false);if(result.youtube_id&&!/^[A-Za-z0-9_-]{11}$/.test(result.youtube_id))throw new Rejection('invalid_video');
  result.shorts=list(value.shorts,12,v=>{allowed(v,['id','title']);const id=str(v.id,22);if(!/^\d{15,22}$/.test(id))throw new Rejection('invalid_video');return {id,title:str(v.title,160)};});
  result.commit=str(value.commit,40,false);if(result.commit&&!/^[a-f0-9]{7,40}$/.test(result.commit))throw new Rejection('invalid_commit');
  result.mission_step=str(value.mission_step,40,false);if(result.mission_step&&!missionStepIds.has(result.mission_step))throw new Rejection('invalid_mission_step');
  // Up to four short answers for the poll posted when the article's video is released (Discord allows 55 characters each).
  result.next_poll=list(value.next_poll,4,v=>str(v,55));if(result.next_poll.length===1)throw new Rejection('invalid_list');
  result.screenshots=list(value.screenshots,12,v=>{allowed(v,['src','alt']);return {src:image(v.src),alt:str(v.alt,200)};});
  result.before_after=list(value.before_after,6,v=>{allowed(v,['before','after','caption']);return {before:image(v.before),after:image(v.after),caption:str(v.caption,200)};});
  result.public_slug=slug(value.public_slug||'preservation-journal-'+londonDay(result.published_at)+'-'+result.published_at.slice(11,16).replace(':',''));
  result.public_article=list(value.public_article,12,v=>{allowed(v,['type','text']);if(!['heading','paragraph','bullet'].includes(v.type))throw new Rejection('invalid_article');return {type:v.type,text:str(v.text,1200)};});
  result.public_title=str(value.public_title,160,false);result.public_summary=str(value.public_summary,600,false);
  result.public_screenshots=list(value.public_screenshots,6,v=>{allowed(v,['src']);return {src:image(v.src)};});
 }else if(kind==='media'){
  allowed(value,['id','src','title','summary','alt','category']);result={id:slug(value.id),src:image(value.src),title:str(value.title,160),summary:str(value.summary,600,false),alt:str(value.alt,200),category:str(value.category,80,false)};if(!result.src)throw new Rejection('image_required');
 }else{
  allowed(value,['id','slug','title','summary','category','date','build']);result={id:slug(value.id),slug:slug(value.slug||value.id),title:str(value.title,160),summary:str(value.summary,1000),category:str(value.category,80,false),date:date(value.date),build:str(value.build,80,false)};
 }
 privacyCheck(result,extra);return result;
}
export async function readLimited(request,limit){
 if(Number(request.headers.get('content-length'))>limit)throw new Rejection('too_large',413);
 const reader=request.body?.getReader();if(!reader)throw new Rejection('empty_body');let size=0;const chunks=[];
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new Rejection('too_large',413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const part of chunks){bytes.set(part,offset);offset+=part.length;}return bytes;
}
export function cleanWebP(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);const ascii=(p,n)=>String.fromCharCode(...bytes.slice(p,p+n));
 if(bytes.length<20||bytes.length>700000||ascii(0,4)!=='RIFF'||ascii(8,4)!=='WEBP'||view.getUint32(4,true)!==bytes.length-8)throw new Rejection('invalid_media');
 let p=12,frames=0,width=0,height=0;
 while(p<bytes.length){if(p+8>bytes.length)throw new Rejection('invalid_media');const name=ascii(p,4),n=view.getUint32(p+4,true),end=p+8+n;if(end>bytes.length||!['VP8 ','VP8L','VP8X'].includes(name))throw new Rejection('media_metadata_rejected');
  if(name==='VP8X'){if(n!==10||bytes[p+8]!==0)throw new Rejection('media_metadata_rejected');width=1+bytes[p+12]+(bytes[p+13]<<8)+(bytes[p+14]<<16);height=1+bytes[p+15]+(bytes[p+16]<<8)+(bytes[p+17]<<16);}
  if(name==='VP8 '){frames++;if(n<10||ascii(p+11,3)!=='\x9d\x01\x2a')throw new Rejection('invalid_media');width=view.getUint16(p+14,true)&16383;height=view.getUint16(p+16,true)&16383;}
  if(name==='VP8L'){frames++;if(n<5||bytes[p+8]!==47)throw new Rejection('invalid_media');const bits=view.getUint32(p+9,true);width=(bits&16383)+1;height=((bits>>>14)&16383)+1;}
  p=end+(n%2);
 }if(p!==bytes.length||frames!==1||width<1||height<1||width>4096||height>4096)throw new Rejection('invalid_media');return {width,height};
}
