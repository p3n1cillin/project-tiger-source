// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {checkKnown,knownMessages,markdownHtml,missionHtml,knownHtml,embedHeaders,RESIZE,publicMission} from '../worker/status-embeds.mjs';
import {boardRows,ALL_WORLD} from '../worker/mission-notes.mjs';

test('known issues: the document is checked, split for Discord under 2,000 a message, with a site link', () => {
 assert.equal(checkKnown('# Known issues: 0.1.18\n- a'),null);
 assert.match(checkKnown('Known issues'),/first line/);
 assert.equal(checkKnown('# Known issues\n@everyone'),'no mentions');
 const md='# Known issues: 0.1.18\n'+Array.from({length:6},(_,i)=>`## Section ${i}\n`+'- '+'x'.repeat(500)+'\n- '+'y'.repeat(400)).join('\n');
 const m=knownMessages(md,Date.UTC(2026,11,13,18));
 assert.ok(m.length>1&&m.every(x=>x.length<=1990));
 assert.match(m[1],/^## Section/,'splits before a heading');
 assert.match(m.at(-1),/-# Updated 2026-12-13 18:00 UTC$/);
 assert.ok(!knownMessages('# Known issues\nping @val',0)[0].includes('@val'),'mentions defused');
});

test('embed markdown: escaped text, https links only', () => {
 const h=markdownHtml('# Known issues\n## Crashes\n- **Venus** `eboot` <script>x</script> [docs](https://example.com) [bad](javascript:alert(1)) <https://d1reimagined.com>\n-# small');
 assert.match(h,/<h2>Known issues<\/h2><h3>Crashes<\/h3><ul><li><strong>Venus<\/strong> <code>eboot<\/code> &lt;script&gt;/);
 assert.match(h,/<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">docs<\/a>/);
 assert.ok(!h.includes('href="javascript'));
 assert.match(h,/<p class="small">small<\/p>$/);
});

test('mission embed: one card per mission by destination, from the board rows', () => {
 const row=(world,name,at,other=[])=>({world,name,works:'["loads"]',broken:'["<b>doors</b>"]',other:JSON.stringify(other),release:'0.1.17',message_url:'u',posted_at:at});
 const data=boardRows([row('quest_bonzo_dlc_01','Fist of Crota',2,['Playability: finishable']),row(ALL_WORLD,'All missions',1),row('mission_darksnow','The Coming War',3)]);
 assert.deepEqual(data.groups.map(g=>g.destination),['All missions','Earth','Mars']);
 const pub=data.groups.map(g=>({...g,missions:g.missions.map(publicMission)}));
 const h=missionHtml({updated:new Date(3).toISOString(),groups:pub});
 assert.match(h,/<h2>Earth<\/h2><details><summary><span class="counts">✓ 1 · ✗ 1<\/span><span class="name">Fist of Crota<\/span> <code>quest_bonzo_dlc01<\/code><span class="play">finishable · 0\.1\.17/);
 assert.ok(h.includes('&lt;b&gt;doors&lt;/b&gt;')&&!h.includes('<b>doors'));
 assert.match(knownHtml(null),/Not published yet/);
});

test('embed headers: framable anywhere, but only its own style and resize script run', async () => {
 const h=await embedHeaders();
 assert.match(h['Content-Security-Policy'],/frame-ancestors \*/);
 assert.match(h['Content-Security-Policy'],/script-src 'sha256-[A-Za-z0-9+/=]{44}'/);
 assert.ok(!/unsafe-inline/.test(h['Content-Security-Policy']));
 assert.match(RESIZE,/d1-embed-height/);
});

test('public mission data never carries who wrote a note or where', () => {
 const row={world:'mission_pug',name:'King of the Mountain',works:'["loads"]',broken:'[]',other:'["tester-a, 12 Dec; our servers","Playability: Unplayable"]',release:'0.1.17',message_url:'https://discord.com/channels/1/2/3',posted_at:5,author_id:'100000000000000006'};
 const m=publicMission(boardRows([row]).groups[0].missions[0]);
 assert.deepEqual(Object.keys(m).sort(),['at','broken','name','playability','release','works','world']);
 assert.equal(m.playability,'Unplayable');
 const all=JSON.stringify(m)+missionHtml({updated:null,groups:[{destination:'Earth',missions:[m]}]});
 for(const x of ['tester-a','discord.com','100000000000000006'])assert.ok(!all.includes(x),x);
});
