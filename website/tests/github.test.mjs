// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {githubFetch} from '../worker/github.mjs';

const recorder=(status=200,body='[]')=>{const seen=[];return {seen,load:async(url,init)=>{seen.push({url,headers:init.headers});return new Response(body,{status});}};};

test('githubFetch: token only to the API and raw hosts, User-Agent always, JSON or text',async()=>{
 const env={GITHUB_TOKEN:' tok '},r=recorder(200,'{"a":1}');
 assert.deepEqual(await githubFetch(env,'/repos/x/y',{load:r.load}),{a:1});
 assert.equal(r.seen[0].url,'https://api.github.com/repos/x/y');
 assert.equal(r.seen[0].headers.Authorization,'Bearer tok');
 assert.match(r.seen[0].headers['User-Agent'],/^ProjectTigerSite/);
 await githubFetch(env,'https://raw.githubusercontent.com/x/y/main/f.tsv',{load:r.load,text:true});
 assert.equal(r.seen[1].headers.Authorization,'Bearer tok');
 assert.equal(await githubFetch(env,'https://github.com/x/y/commits.atom',{load:r.load,text:true}),'{"a":1}');
 assert.equal(r.seen[2].headers.Authorization,undefined,'no token to github.com pages');
 await githubFetch({},'/repos/x/y',{load:r.load});
 assert.equal(r.seen[3].headers.Authorization,undefined,'anonymous without a token');
});

test('githubFetch: a rate limit is logged and returns null, or throws with its status when asked',async()=>{
 const logs=[],orig=console.log;console.log=m=>logs.push(m);
 try{
  assert.equal(await githubFetch({},'/repos/x/y',{load:recorder(429).load}),null);
  await assert.rejects(githubFetch({},'/repos/x/y',{load:recorder(403).load,throws:true}),e=>e.status===403);
  assert.equal(await githubFetch({},'/repos/x/y',{load:async()=>{throw new Error('offline');}}),null);
 }finally{console.log=orig;}
 assert.equal(logs.filter(l=>l.includes('github_rate_limited')).length,2);
});

test('FORGE=gitlab answers GitHub-shaped reads from the GitLab standby',async()=>{
 const {githubFetch,toGitlab}=await import('../worker/github.mjs');
 assert.equal(toGitlab('https://raw.githubusercontent.com/p3n1cillin/d1reimagined-source/main/ps4/status/ROADMAP.md').url,
  'https://git.d1reimagined.com/project-tiger/project-tiger-source/-/raw/main/ps4/status/ROADMAP.md');
 const seen=[],load=async url=>{seen.push(url);return new Response(JSON.stringify([{iid:7,title:'Fix',web_url:'https://git.d1reimagined.com/x/-/merge_requests/7',merged_at:'2026-12-11T00:00:00Z',author:{username:'p'},labels:['server']}]));};
 const pulls=await githubFetch({FORGE:'gitlab'},'/repos/p3n1cillin/d1reimagined-source/pulls?state=closed&per_page=30',{load,cache:null});
 assert.match(seen[0],/^https:\/\/git\.d1reimagined\.com\/api\/v4\/projects\/project-tiger%2Fproject-tiger-source\/merge_requests\?state=merged/);
 assert.deepEqual([pulls[0].number,pulls[0].title,pulls[0].labels[0].name,pulls[0].user.login],[7,'Fix','server','p']);
 assert.equal(await githubFetch({FORGE:'gitlab'},'/search/issues?q=x',{load,cache:null}),null);
});

test('forge answers are cached, so a second read does not ask the forge again',async()=>{
 const {githubFetch}=await import('../worker/github.mjs');
 const store=new Map(),cache={match:async r=>store.get(r.url)?.clone(),put:async(r,res)=>{store.set(r.url,res);}};
 let calls=0;const load=async()=>{calls++;return new Response('{"tag_name":"0.1.14"}');};
 for(let i=0;i<3;i++)assert.equal((await githubFetch({},'/repos/p3n1cillin/d1reimagined-source/releases/latest',{load,cache})).tag_name,'0.1.14');
 assert.equal(calls,1);
});
