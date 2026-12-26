// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Where visitors find the project. Each page view adds one to a daily count for its source and landing page; no cookies,
// IP addresses, user agents or visitor identifiers are stored. A link can name its source with ?ref=youtube (or utm_source).
const named=[
 [/^gemini\.google\.com$/,'gemini'],[/(^|\.)(chatgpt|openai)\.com$/,'chatgpt'],[/(^|\.)perplexity\.ai$/,'perplexity'],[/(^|\.)claude\.ai$/,'claude'],
 [/(^|\.)youtube\.com$|^youtu\.be$/,'youtube'],[/(^|\.)github\.com$/,'github'],[/(^|\.)discord(app)?\.com$|^discord\.gg$/,'discord'],
 [/(^|\.)reddit\.com$/,'reddit'],[/(^|\.)google\.[a-z.]+$/,'google'],[/(^|\.)bing\.com$/,'bing'],[/(^|\.)duckduckgo\.com$/,'duckduckgo'],
 [/^t\.co$|(^|\.)(twitter|x)\.com$/,'x'],[/(^|\.)bsky\.app$/,'bluesky'],[/(^|\.)facebook\.com$/,'facebook'],[/(^|\.)tiktok\.com$/,'tiktok']
];
const robots=/bot|crawl|spider|slurp|preview|fetch|curl|wget|python|java\/|go-http|headless|lighthouse|monitor|undici|node-fetch|axios|^node$/i;
const redirects=['/discord','/github','/youtube'];

// A site's short name, or 'other' for bare IP addresses and anything that isn't a plain host name.
function siteName(host){
 host=host.toLowerCase().replace(/^www\./,'');
 const match=named.find(([pattern])=>pattern.test(host));
 return match?match[1]:/^[a-z0-9.-]{1,64}$/.test(host)&&!/^[\d.]+$/.test(host)?host:'other';
}

export function visitSource(url,referrer){
 // A tag that is a site name (utm_source=chatgpt.com) is named like a referrer; any other tag counts by its first part,
 // so ?ref=youtube/about and ?ref=youtube_about are both youtube.
 const raw=(url.searchParams.get('ref')||url.searchParams.get('utm_source')||'').toLowerCase().trim();
 if(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(raw))return siteName(raw);
 const tagged=raw.split(/[/_.:@|]/).find(Boolean)?.replace(/[^a-z0-9-]/g,'').slice(0,32);
 if(tagged)return tagged;
 let host;try{host=new URL(referrer).hostname;}catch{return 'direct';}
 if(host.replace(/^www\./,'')===url.hostname.replace(/^www\./,''))return null;// moving between pages of the site is not a new arrival
 return siteName(host);
}

export function countable(request,status,contentType){
 if(request.method!=='GET'||robots.test(request.headers.get('user-agent')||'bot')||request.headers.get('sec-purpose')?.includes('prefetch'))return false;
 const path=new URL(request.url).pathname;
 return status===302?redirects.includes(path):status===200&&(contentType||'').startsWith('text/html');
}

export async function countVisit(request,env,response){
 try{
  if(!countable(request,response.status,response.headers.get('content-type')))return;
  const url=new URL(request.url),source=visitSource(url,request.headers.get('referer'));if(!source)return;
  await env.DB.prepare('INSERT INTO referral_daily(day,source,path,hits) VALUES(?,?,?,1) ON CONFLICT(day,source,path) DO UPDATE SET hits=hits+1')
   .bind(new Date().toISOString().slice(0,10),source,url.pathname.slice(0,120)).run();
 }catch{}// counting must never affect the page
}

export async function referralReport(env,days){
 const since=new Date(Date.now()-(days-1)*86400000).toISOString().slice(0,10);
 const query=sql=>env.DB.prepare(sql).bind(since).all().then(r=>r.results);
 const [sources,pages,daily]=await Promise.all([
  query('SELECT source,SUM(hits) AS hits FROM referral_daily WHERE day>=? GROUP BY source ORDER BY hits DESC'),
  query('SELECT source,path,SUM(hits) AS hits FROM referral_daily WHERE day>=? GROUP BY source,path ORDER BY hits DESC LIMIT 50'),
  query('SELECT day,SUM(hits) AS hits FROM referral_daily WHERE day>=? GROUP BY day ORDER BY day')
 ]);
 return {since,days,total:sources.reduce((sum,row)=>sum+row.hits,0),sources,pages,daily};
}
