// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roadmapState,roadmapPlan,clipText,fillLive} from '../worker/live-data.mjs';

const doc=`# Roadmap

Updated 13 December 2026. Keep it current.

**The complete game is not playable yet.**

## Where we are

| Milestone | State | What is left |
|---|---|---|
| **1. Boot to orbit** | **Done, in game.** Runs base1. | Persistence of a created character across restarts is unverified. |
| **2. Story missions** | **Endings in game; whole with the lab assist (nobody played them): eighteen by 5 December, then fifteen more on 6 December with every world scripted and run.** | <ul><li>The class quests need a class flag.</li></ul> |

## Next, in order

1. **Every scripted mission in game.** Retry Chamber of Night, then run the
   eleven worlds scripted in #529.
2. **Bungie's architecture as the spec.** Live captures replayed as conformance tests.

## Later
`;

test('the roadmap keeps each milestone’s state, what is left, and the next steps in order',()=>{
 const r=roadmapState(doc);
 assert.equal(r.updated,'13 December 2026');assert.equal(r.notPlayable,true);
 assert.deepEqual(r.milestones.map(m=>m.left),['Persistence of a created character across restarts is unverified.','The class quests need a class flag.']);
 assert.deepEqual(r.next.map(n=>[n.n,n.title]),[[1,'Every scripted mission in game'],[2,"Bungie's architecture as the spec"]]);
 assert.equal(r.next[0].text,'Retry Chamber of Night, then run the eleven worlds scripted in #529.');
 assert.deepEqual(roadmapState(doc.replace(/## Next, in order[\s\S]*/,'')).next,[],'no Next section, no list');
});

test('clipText cuts at a sentence end when one fits, else at a word',()=>{
 assert.equal(clipText('One two three four. Five six seven eight.',30),'One two three four.');
 assert.equal(clipText('alpha beta gamma delta epsilon',16),'alpha beta…');
 assert.equal(clipText('short',10),'short');
});

test('the roadmap page shows every milestone with what is left and the next steps, escaped',()=>{
 const r=roadmapState(doc.replace('Boot to orbit','Boot & "orbit"'));
 const html=roadmapPlan({roadmap:r});
 assert.ok(html.includes('<th scope="col">What is left</th>'));assert.ok(html.includes('updated 13 December 2026'));
 assert.ok(html.includes('Boot &amp; &quot;orbit&quot;'));
 assert.ok(html.includes('<h2 id="next">Next, in order</h2>'));assert.equal((html.match(/<li>/g)||[]).length,2);
 assert.equal(roadmapPlan({}),'');
 const filled=fillLive('<div data-live-plan><p class="caption">fallback</p></div>',{roadmap:r});
 assert.ok(filled.includes('id="roadmap-plan"')&&!filled.includes('fallback'));
 assert.ok(fillLive('<div data-live-plan><p class="caption">x</p></div>',{}).includes('The roadmap is on <a'));
});
