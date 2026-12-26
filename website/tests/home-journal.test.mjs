// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {discovery} from '../worker/discovery.mjs';

const shortsFeed='<feed><entry><title>Fighting the Fallen in Dock 13 #Shorts</title><link rel="alternate" href="https://www.youtube.com/shorts/Dock13aaaaa"/><published>2026-11-03T14:00:00+00:00</published></entry>'+
 '<entry><title>Into the Divide</title><link rel="alternate" href="https://www.youtube.com/watch?v=cxjuiDij7ng"/><published>2026-10-27T21:38:48+00:00</published></entry>'+
 '<entry><title>The starter rifle meets the first Fallen #Shorts</title><link rel="alternate" href="https://www.youtube.com/shorts/gnYyxiNb3Jk"/><published>2026-10-20T14:00:00+00:00</published></entry></feed>';
async function withFeed(feed,run){
 const original=globalThis.fetch;
 globalThis.fetch=async()=>new Response(feed);
 try{return await run();}finally{globalThis.fetch=original;}
}

test('the README badge and /latest/short follow the newest Short, and fall back to the channel',async()=>{
 const env={YOUTUBE_CHANNEL_ID:'UCSuHHWNMChwSPCUmfiLrNSA',DB:{prepare:()=>({all:async()=>({results:[]}),first:async()=>null})}};
 const get=(path,feed)=>withFeed(feed,()=>discovery(new Request('https://d1reimagined.com'+path),env));
 const badge=await (await get('/badge/short.json',shortsFeed)).json();
 assert.equal(badge.label,'newest Short');assert.equal(badge.message,'Fighting the Fallen in Dock 13');
 assert.equal((await get('/latest/short',shortsFeed)).headers.get('Location'),'https://www.youtube.com/shorts/Dock13aaaaa');
 assert.equal((await (await get('/badge/short.json','')).json()).message,'on YouTube');
 assert.match((await get('/latest/short','')).headers.get('Location'),/youtube\.com\/@d1reimagined\/shorts$/);
});
