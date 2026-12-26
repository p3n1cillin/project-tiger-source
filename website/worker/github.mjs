// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The one place the Worker reads the code forge. Only this module reads GITHUB_TOKEN (a read-only, fine-grained token for public
// repositories, optional) and sets the User-Agent. A failure returns null (or throws with {throws:true}); callers retry later.
//
// FORGE (wrangler var) picks the forge every read goes to: 'github' (primary, the default) or 'gitlab' (the project's GitLab
// at git.d1reimagined.com, a hot standby). Callers keep asking in GitHub's terms (paths and JSON shapes); with FORGE=gitlab
// this module asks GitLab and answers in GitHub's shape.
//
// Reads are kept light: every answer is cached at the edge
// (15 minutes; repository stats an hour) and a cached answer is served without asking the forge again.
import {latest as releaseLatest} from './releases.mjs';

export const GITHUB_OWNER='p3n1cillin';
export const GITLAB='https://git.d1reimagined.com';
const userAgent='ProjectTigerSite (https://d1reimagined.com, 1.0)';
// The token goes only to the API and raw hosts, never to github.com pages such as the commits Atom feed.
const tokenHosts=new Set(['api.github.com','raw.githubusercontent.com']);
// GitHub repository name (old or new) -> GitLab project path.
const GITLAB_PROJECT={'d1reimagined-source':'project-tiger/project-tiger-source','project-tiger-source':'project-tiger/project-tiger-source',
 'd1reimagined-shadps4':'project-tiger/project-tiger-shadps4','project-tiger-shadps4':'project-tiger/project-tiger-shadps4'};

export const forge=env=>String(env?.FORGE||'github').toLowerCase()==='gitlab'?'gitlab':'github';
const ttl=url=>/\/repos\/[^/]+\/[^/?]+$|\/search\//.test(url)?3600:900;

async function cached(key,seconds,produce,cache){
 const request=new Request('https://forge-cache.invalid/'+encodeURIComponent(key));
 const hit=cache&&await cache.match(request).catch(()=>null);
 if(hit)return await hit.text();
 const body=await produce();
 if(cache&&body!==null)await cache.put(request,new Response(body,{headers:{'Cache-Control':`max-age=${seconds}`}})).catch(()=>{});
 return body;
}

async function get(load,url,headers,timeout,host){
 const r=await load(url,{headers,signal:AbortSignal.timeout(timeout)});
 if(!r.ok){
  console.log(JSON.stringify({event:r.status===403||r.status===429?'github_rate_limited':'github_fetch_failed',status:r.status,host}));
  throw Object.assign(new Error(String(r.status)),{status:r.status});
 }
 return await r.text();
}

// GitHub request -> GitLab request plus a function that reshapes GitLab's answer into GitHub's. null: GitLab has no equivalent.
export function toGitlab(url){
 const u=new URL(url);let m;
 if(u.host==='raw.githubusercontent.com'&&(m=u.pathname.match(/^\/[^/]+\/([^/]+)\/([^/]+)\/(.+)$/))&&GITLAB_PROJECT[m[1]])
  return {url:`${GITLAB}/${GITLAB_PROJECT[m[1]]}/-/raw/${m[2]}/${m[3]}`,text:true};
 if(u.host==='github.com'&&(m=u.pathname.match(/^\/[^/]+\/([^/]+)\/commits\.atom$/))&&GITLAB_PROJECT[m[1]])
  return {url:`${GITLAB}/${GITLAB_PROJECT[m[1]]}/-/commits/main?format=atom`,text:true};
 if(u.host!=='api.github.com'||!(m=u.pathname.match(/^\/repos\/[^/]+\/([^/]+)(\/.*)?$/))||!GITLAB_PROJECT[m[1]])return null;
 const api=`${GITLAB}/api/v4/projects/${encodeURIComponent(GITLAB_PROJECT[m[1]])}`,rest=m[2]||'',q=u.searchParams,web=`${GITLAB}/${GITLAB_PROJECT[m[1]]}`;
 const per=Math.min(Number(q.get('per_page'))||20,100);
 if(rest==='/releases/latest'||rest==='/releases')return {release:rest==='/releases'?'list':'latest',web};
 if(rest==='/pulls')return {url:`${api}/merge_requests?state=merged&order_by=updated_at&sort=desc&per_page=${per}`,
  shape:list=>list.map(x=>({number:x.iid,title:x.title,html_url:x.web_url,merged_at:x.merged_at,updated_at:x.updated_at,state:'closed',
   user:{login:x.author?.username},labels:(x.labels||[]).map(name=>({name})),body:x.description||''}))};
 if(rest==='/issues')return {url:`${api}/issues?state=opened&per_page=${per}`+(q.get('labels')?`&labels=${encodeURIComponent(q.get('labels'))}`:''),
  shape:list=>list.map(x=>({number:x.iid,title:x.title,html_url:x.web_url,created_at:x.created_at,updated_at:x.updated_at,state:'open',
   user:{login:x.author?.username},labels:(x.labels||[]).map(name=>({name})),body:x.description||''}))};
 if(rest==='/commits')return {url:`${api}/repository/commits?ref_name=main&per_page=${per}`+(q.get('since')?`&since=${encodeURIComponent(q.get('since'))}`:''),
  shape:list=>list.map(x=>({sha:x.id,html_url:x.web_url,commit:{message:x.message,author:{name:x.author_name,date:x.authored_date}}}))};
 if(rest==='')return {url:api,shape:x=>({stargazers_count:x.star_count,forks_count:x.forks_count,html_url:x.web_url})};
 return null;
}

// target: an api.github.com path ('/repos/…', '/search/…') or a full https URL on api.github.com,
// raw.githubusercontent.com or github.com. Returns parsed JSON, or text with {text:true}.
export async function githubFetch(env,target,{load=fetch,text=false,timeout=5000,throws=false,cache=globalThis.caches?.default}={}){
 const url=/^https:\/\//.test(target)?target:'https://api.github.com'+target,host=new URL(url).host;
 try{
  if(forge(env)==='gitlab'){
   const g=toGitlab(url);
   if(!g)throw Object.assign(new Error('not on gitlab'),{status:404});
   if(g.release){const r=await releaseLatest(env,'https://d1reimagined.com');r.html_url=`${g.web}/-/tags/${r.tag_name}`;return g.release==='list'?[r]:r;}
   const body=await cached('gitlab '+g.url,ttl(url),()=>get(load,g.url,{'User-Agent':userAgent},timeout,'gitlab'),cache);
   if(text||g.text)return body;
   return g.shape?g.shape(JSON.parse(body)):JSON.parse(body);
  }
  const headers={'User-Agent':userAgent,...(host==='api.github.com'?{Accept:'application/vnd.github+json'}:{}),
   ...(env?.GITHUB_TOKEN&&tokenHosts.has(host)?{Authorization:'Bearer '+String(env.GITHUB_TOKEN).trim()}:{})};
  const body=await cached(url,ttl(url),()=>get(load,url,headers,timeout,host),cache);
  return text?body:JSON.parse(body);
 }catch(error){if(throws)throw error;return null;}
}
