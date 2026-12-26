// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchTitle,searchSnippet} from '../worker/index.mjs';

test('article titles and descriptions fit search result limits',()=>{
 assert.equal(searchTitle('The first mission reaches the Wall'),'The first mission reaches the Wall — Project Tiger');
 const long='Why the mission stalls at the Wall: new tools and a connection error';
 assert.equal(searchTitle(long),long);
 const short='Equipment shows in the right slots.';
 assert.equal(searchSnippet(short),short);
 assert.equal(searchSnippet('Guardians can now leave the Wall through the fan tunnel and step into the Divide, where Fight Through the Fallen appears. Combat, enemy arrivals and the route beyond its far gate still need work.'),'Guardians can now leave the Wall through the fan tunnel and step into the Divide, where Fight Through the Fallen appears.');
 const clipped=searchSnippet('word '.repeat(60).trim());
 assert.ok(clipped.length<=158&&clipped.endsWith('…')&&!clipped.includes(' …'));
});

test('every built page has a description that fits a search result',async()=>{
 const {readdir,readFile}=await import('node:fs/promises');
 const pages=(await readdir(new URL('../public/',import.meta.url),{recursive:true})).filter(f=>f.endsWith('.html'));
 for(const file of pages){
  const html=await readFile(new URL('../public/'+file.split(String.fromCharCode(92)).join('/'),import.meta.url),'utf8');
  const description=html.match(/name="description" content="([^"]*)"/)?.[1];if(description===undefined)continue;
  const text=description.replace(/&[a-z#0-9]+;/gi,'x');
  assert.ok(text.length<=160,`${file}: description is ${text.length} characters`);
 }
});
