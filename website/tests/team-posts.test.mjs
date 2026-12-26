// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activeBugPosts,clearNamesCache} from '../worker/discord-automation.mjs';

const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
const env={DISCORD_BOT_TOKEN:'t',DISCORD_GUILD_ID:'1558817182551646220'};
const world=me=>async url=>{
 const path=new URL(url).pathname.replace('/api/v10','');
 if(path.endsWith('/channels'))return json([{id:'111111111111111111',name:'bug-reports',type:15,available_tags:[]}]);
 if(path.endsWith('/roles'))return json([]);
 if(path==='/users/@me')return me?json({id:me}):json({},500);
 if(path.endsWith('/threads/active'))return json({threads:[
  {id:'1',parent_id:'111111111111111111',owner_id:'700'},
  {id:'2',parent_id:'111111111111111111',owner_id:'42'},
  {id:'3',parent_id:'999',owner_id:'700'}]});
 return json({},404);
};

test('a bug post the bot itself opened is marked as the team\'s, a tester\'s is not',async()=>{
 clearNamesCache();
 const {threads}=await activeBugPosts(env,world('700'));
 assert.deepEqual(threads.map(t=>[t.id,!!t.team]),[['1',true],['2',false]]);
});

test('when the bot cannot learn its own id no post is marked',async()=>{
 clearNamesCache();
 const {threads}=await activeBugPosts(env,world(null));
 assert.deepEqual(threads.map(t=>!!t.team),[false,false]);
});
