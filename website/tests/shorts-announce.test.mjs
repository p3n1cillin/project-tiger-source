// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {announceShorts} from '../worker/index.mjs';

const entry=(id,title,published,short=true)=>`<entry><title>${title}${short?' #Shorts':''}</title><link rel="alternate" href="https://www.youtube.com/${short?'shorts/':'watch?v='}${id}"/><published>${published}</published></entry>`;
function fakeDb(){
 const rows=new Map();
 return {rows,prepare:sql=>({all:async()=>({results:[...rows.keys()].map(id=>({id}))}),bind:(...v)=>({run:async()=>{if(sql.startsWith('INSERT'))rows.set(v[0],v[1]);}})})};
}

test('new Shorts are posted once, old ones never, and the first run only records',async t=>{
 const posts=[],realFetch=globalThis.fetch;t.after(()=>{globalThis.fetch=realFetch;});
 let reply=204;globalThis.fetch=async(url,init)=>{posts.push(JSON.parse(init.body));return new Response(null,{status:reply});};
 const now=Date.now(),iso=h=>new Date(now-h*3600000).toISOString();
 let feed=entry('AAAAAAAAAAA','Old Short',iso(200))+entry('BBBBBBBBBBB','Long video',iso(5),false);
 const env={DB:fakeDb(),YOUTUBE_CHANNEL_ID:'UCSuHHWNMChwSPCUmfiLrNSA',DISCORD_DEVBLOG_WEBHOOK:'https://discord.com/api/webhooks/1/x'};
 const load=async()=>new Response('<feed>'+feed+'</feed>');
 assert.equal(await announceShorts(env,load),0);assert.equal(posts.length,0);assert.ok(env.DB.rows.has('AAAAAAAAAAA'));
 feed=entry('CCCCCCCCCCC','Holding the Ghost',iso(1))+feed;
 reply=500;assert.equal(await announceShorts(env,load),0);assert.ok(!env.DB.rows.has('CCCCCCCCCCC'));
 reply=204;assert.equal(await announceShorts(env,load),1);
 assert.equal(await announceShorts(env,load),0);
 const last=posts.at(-1);assert.deepEqual(last.allowed_mentions,{parse:[]});assert.ok(last.content.includes('https://youtube.com/shorts/CCCCCCCCCCC'));assert.ok(!last.content.includes('#Shorts'));
 assert.ok(!posts.some(p=>p.content.includes('AAAAAAAAAAA')||p.content.includes('BBBBBBBBBBB')));
});
