// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The project's own status documents, from the public source repo's main branch: ps4/status/ROADMAP.md, docs/STATUS.md and
// ps4/status/TODO.md. GitHub is the single source of truth; the site endpoints and the Discord embeds are copies of it.
//   GET /api/roadmap | /api/status | /api/todo -> {source:{repo,path,sha,committed_at,fetched_at},title,updated,sections:[{heading,level,text,items:[]}]}
//        503 {"error":"not_ready"} until the first refresh. Public, cached 60 s.
// refreshSourceDocs (every five minutes, from the roadmap job) asks the forge for main's sha, and only when it changed reads the
// three files at that sha, parses and stores them (automation_state src:*). A failed read keeps the last good copy and tries again.
// Only public text goes out: link targets are dropped, "Bungie" becomes "the original developer" as in the rest of the Discord copy,
// and any item the site's privacy check (validation.mjs, plus PUBLIC_DENY_TERMS) rejects is left out.
import {githubFetch} from './github.mjs';
import {SOURCE_REPO,roadmapState,nextSteps,shortState,ROADMAP_URL} from './live-data.mjs';
import {makeState} from './discord-automation.mjs';
import {privacyCheck} from './validation.mjs';

export const DOCS={roadmap:'ps4/status/ROADMAP.md',status:'docs/STATUS.md',todo:'ps4/status/TODO.md'};
export const STATUS_URL=`https://github.com/${SOURCE_REPO}/blob/main/${DOCS.status}`;
const CLIP=300,MAX_SECTIONS=80,MAX_ITEMS=40;
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const plain=s=>String(s).replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/<[^>]+>/g,' ').replace(/[`*]/g,'').replace(/\s+/g,' ').trim();
export const studio=s=>String(s).replace(/\bBungie's\b/gi,"the original game's").replace(/\bBungie\b/gi,'the original developer');
const clip=(s,n)=>s.length<=n?s:s.slice(0,n-1).replace(/\s+\S*$/,'')+'…';
export const longDate=iso=>{const [y,m,d]=String(iso).slice(0,10).split('-').map(Number);return `${d} ${MONTHS[m-1]} ${y}`;};
export const footerText=(sha,iso)=>`From GitHub main @${String(sha).slice(0,7)}, ${longDate(iso)}`;

// A string that passes the privacy check, else ''.
const safeText=(s,extra)=>{const t=clip(studio(plain(s)),CLIP);if(!t)return '';try{privacyCheck(t,extra);return t;}catch{return '';}};

export function parseDoc(md,extra=''){
 const lines=String(md).replace(/\r\n?/g,'\n').split('\n');
 const sections=[];let title='',cur=null,item=null,code=false,paraOpen=false;
 const flush=()=>{if(item&&cur&&cur.items.length<MAX_ITEMS){const t=safeText(item.join(' '),extra);if(t)cur.items.push(t);}item=null;};
 const head=lines.slice(0,12).join(' '),dm=head.match(new RegExp(`(\\d{1,2} (?:${MONTHS.join('|')}) \\d{4})`));
 lines.forEach((line,i)=>{
  if(/^```/.test(line)){code=!code;flush();return;}
  if(code)return;
  let m;
  if((m=line.match(/^# (.+)$/))){if(!title)title=safeText(m[1],extra);return;}
  if((m=line.match(/^(#{2,3})\s+(.+)$/))){flush();paraOpen=false;if(sections.length<MAX_SECTIONS){cur={heading:safeText(m[2],extra),level:m[1].length,text:'',items:[]};sections.push(cur);}else cur=null;return;}
  if(!cur)return;
  if((m=line.match(/^\|(.+)\|\s*$/))){
   flush();paraOpen=false;
   if(/^\|[\s:|-]+\|$/.test(line)||/^\|[\s:|-]+\|$/.test(lines[i+1]||''))return;// separator row, and the header row above it
   const t=safeText(m[1].split('|').map(plain).filter(Boolean).join(' · '),extra);if(t&&cur.items.length<MAX_ITEMS)cur.items.push(t);return;
  }
  if((m=line.match(/^\s{0,3}(?:[-*]|\d{1,3}\.)\s+(.*)$/))){flush();paraOpen=false;item=[m[1]];return;}
  if(!line.trim()){flush();if(cur.text)paraOpen=false;return;}
  if(item&&/^\s{2,}\S/.test(line)){item.push(line.trim());return;}
  flush();
  if(!cur.text||paraOpen){const t=safeText(line,extra);if(t){cur.text=clip((cur.text?cur.text+' ':'')+t,600);paraOpen=true;}}
 });
 flush();
 return {title,updated:dm?dm[1]:'',sections};
}

// ---- refresh
export async function refreshSourceDocs(env,{load=fetch,now=Date.now(),state=makeState(env.DB)}={}){
 let head;
 try{head=await githubFetch(env,`/repos/${SOURCE_REPO}/commits?per_page=1`,{load,throws:true,cache:null});}catch{return {skipped:'forge unavailable'};}
 const sha=Array.isArray(head)?head[0]?.sha:null;
 if(!/^[0-9a-f]{40}$/.test(sha||''))return {skipped:'no sha'};
 if(await state.get('src:sha')===sha)return {unchanged:sha.slice(0,7)};
 const committed=head[0].commit?.committer?.date||head[0].commit?.author?.date||new Date(now).toISOString();
 const texts={};
 try{for(const [k,p] of Object.entries(DOCS))texts[k]=await githubFetch(env,`https://raw.githubusercontent.com/${SOURCE_REPO}/${sha}/${p}`,{load,text:true,throws:true,cache:null,timeout:10000});}
 catch{return {skipped:'files unavailable'};}
 const out={sha:sha.slice(0,7)},fetched=new Date(now).toISOString();
 for(const [k,md] of Object.entries(texts)){
  const doc=parseDoc(md,env.PUBLIC_DENY_TERMS||'');
  if(!doc.sections.length){console.log(JSON.stringify({event:'source_doc_parse_failed',doc:k}));out[k]='parse_failed';continue;}
  await state.set('src:'+k,JSON.stringify({source:{repo:SOURCE_REPO,path:DOCS[k],sha,committed_at:committed,fetched_at:fetched},...doc}));
  if(k==='roadmap')await state.set('src:roadmap:md',md);
  out[k]='ok';
 }
 await state.set('src:sha',sha);
 return out;
}

export async function readDoc(env,name,state=makeState(env.DB)){
 try{const v=await state.get('src:'+name);return v?JSON.parse(v):null;}catch{return null;}
}

export async function serveDoc(env,name){
 const doc=DOCS[name]?await readDoc(env,name):null;
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':doc?'public, max-age=60':'no-store','Access-Control-Allow-Origin':'*'};
 return new Response(JSON.stringify(doc||{error:'not_ready'}),{status:doc?200:503,headers});
}

// ---- Discord embeds (edited in place; the footer names the commit)
const clipEmbed=(lines,max)=>{let out='';for(const l of lines){if((out?out.length+1:0)+l.length>max)break;out+=(out?'\n':'')+l;}return out;};
export function roadmapEmbed(md,meta){
 const r=roadmapState(md);if(!r?.milestones?.length)return null;
 for(const n of [150,110,80,55]){
  const lines=r.milestones.map(m=>`\`${String(m.n).padStart(2,'0')}\` **${plain(studio(m.name))}**: ${plain(studio(shortState(m.state,n)))}`);
  const head=`-# Every milestone is worked on in parallel.${r.notPlayable?' The complete game is not playable yet.':''} No release date.\n`;
  const description=head+lines.join('\n');
  if(description.length>4000&&n>55)continue;
  const next=(nextSteps(md)||[]).map(s=>`${s.n}. ${plain(studio(s.title)).replace(/^./,c=>c.toUpperCase())}`);
  const embed={title:'Roadmap',url:ROADMAP_URL,color:0xE8B34A,description:clip(description,4000),
   fields:next.length?[{name:'Next, in order',value:clipEmbed(next,1000)}]:[],footer:{text:footerText(meta.sha,meta.committed_at)}};
  return embed;
 }
 return null;
}
export function statusEmbed(doc){
 if(!doc?.source)return null;
 const sec=doc.sections.find(s=>/^what works today/i.test(s.heading))||doc.sections[0];
 if(!sec)return null;
 const lines=[sec.text,...sec.items.map(i=>'• '+i)].filter(Boolean);
 const description=clipEmbed(lines,3900);
 if(!description)return null;
 return {title:'Status: '+(sec.heading||doc.title),url:STATUS_URL,color:0x4A90E8,description,footer:{text:footerText(doc.source.sha,doc.source.committed_at)}};
}
