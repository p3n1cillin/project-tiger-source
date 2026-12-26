// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {knownMarkdown,refreshKnown} from '../worker/known-github.mjs';
import {checkKnown} from '../worker/status-embeds.mjs';

const issues=[{number:1237,title:'Rahool engrams (@everyone) never `drop`',state:'open'},{number:1169,title:'Black screen on strike playlists\nsecond line',state:'open'},{number:5,title:'a PR',pull_request:{},state:'open'},{number:9,title:'closed one',state:'closed'}];
test('knownMarkdown lists labelled issues by number, skips PRs and closed, and passes the board check',()=>{
 const md=knownMarkdown(issues,'o/r');
 assert.match(md,/^# Known issues/);
 assert.ok(md.indexOf('#1169')<md.indexOf('#1237'));
 assert.ok(!md.includes('a PR')&&!md.includes('closed one')&&!md.includes('`'));
 assert.equal(checkKnown(md),null);
 assert.ok(!/@everyone/.test(md));
 assert.match(md,/https:\/\/github\.com\/o\/r\/issues\/1169/);
});
test('no labelled issues leaves the board alone',async()=>{
 assert.equal(knownMarkdown([]),null);
 const r=await refreshKnown({},{load:async()=>new Response('[]'),write:()=>{throw new Error('must not write');}});
 assert.deepEqual(r,{skipped:'no labelled issues'});
});
test('refresh writes the document it built',async()=>{
 let body;
 const r=await refreshKnown({},{load:async()=>new Response(JSON.stringify(issues)),write:async(req)=>{body=await req.json();return {ok:true};}});
 assert.deepEqual(r,{ok:true});assert.match(body.markdown,/1237/);
});
