// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notesTsv,serveNotesTsv,NOTES_HEADER,ALL_WORLD} from '../worker/mission-notes.mjs';
const row=(world,name,works,broken,release,at)=>({world,name,works:JSON.stringify(works),broken:JSON.stringify(broken),other:'[]',release,message_url:'https://discord.com/x',posted_at:at});
const D=Date.UTC(2026,11,19,6,36);
test('one counts-only row per mission, newest note wins, no text, All missions left out',()=>{
 const t=notesTsv([row('cosmo_portal_2','Rasputin',['a','b'],['c'],'v0.1.33',D-1000),row('cosmo_portal_2','Rasputin',['x'],[],'0.1.30',D-99999),row(ALL_WORLD,'Everything',['secret words'],[],'0.1.33',D)]);
 assert.equal(t,NOTES_HEADER+'\ncosmo_portal_2\t0.1.33\t2026-12-19\t2\t1\n');
 assert.ok(!/secret|Rasputin|http/.test(t));
 assert.equal(notesTsv([]),NOTES_HEADER+'\n');
});
test('served as tsv for one hour',async()=>{
 const env={DB:{prepare:()=>({all:async()=>({results:[row('cosmo_portal_2','R',['a'],[],'0.1.33',D)]})})}};
 const r=await serveNotesTsv(new Request('https://d1reimagined.com/api/mission-notes.tsv'),env,null,{cache:null});
 assert.equal(r.headers.get('cache-control'),'public, max-age=3600');assert.match(await r.text(),/^world\tbuild\tdate\tpassed\tfailed\ncosmo_portal_2\t0\.1\.33\t2026-12-19\t1\t0\n$/);
});
