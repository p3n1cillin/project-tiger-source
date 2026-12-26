// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicBlog} from '../worker/audience.mjs';
test('public article carries the full published record now that the project is open',()=>{
 const b={id:'renderer-investigation',slug:'renderer-investigation',published_at:'2026-10-06T12:00:00Z',title:'Renderer investigation',summary:'Technical summary of the renderer checkpoint.',build:'01.24',commit:'deadbeef1234',youtube_id:'abcdefghijk',thumbnail:'/media/'+'a'.repeat(64)+'.webp',article:[{type:'paragraph',text:'Technical detail'}],screenshots:[{src:'/media/'+'b'.repeat(64)+'.webp',alt:'Mission view'}],public_screenshots:[{src:'/media/'+'c'.repeat(64)+'.webp'}],tags:['Rendering']};
 const p=publicBlog(b);
 assert.equal(p.title,'Renderer investigation');assert.equal(p.summary,b.summary);assert.equal(p.article[0].text,'Technical detail');
 assert.equal(p.youtube_id,'abcdefghijk');assert.equal(p.build,'01.24');assert.equal(p.commit,'deadbeef1234');assert.deepEqual(p.tags,['Rendering']);
 assert.equal(p.thumbnail,b.thumbnail);assert.equal(p.screenshots.length,2);assert.equal(p.screenshots[0].alt,'Mission view');
});
test('curated public slugs stay canonical so links shared earlier keep working',()=>{
 const b={id:'private-renderer-investigation',slug:'private-renderer-investigation',published_at:'2026-10-06T12:00:00Z',article:[]};
 assert.equal(publicBlog(b).slug,'private-renderer-investigation');
 const curated=publicBlog({...b,public_slug:'character-journey',public_title:'The character journey',public_article:[{type:'paragraph',text:'Selected public observations.'}]});
 assert.equal(curated.slug,'character-journey');assert.equal(curated.id,'character-journey');
 assert.equal(curated.title,'The character journey');assert.equal(curated.article[0].text,'Selected public observations.');
});
