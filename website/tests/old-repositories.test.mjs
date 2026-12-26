// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

// The emulator and the site moved into project-tiger-source; their old repositories go away.
test('no page, script or worker names a retired repository',()=>{
 const root=fileURLToPath(new URL('..',import.meta.url));
 const found=['public','scripts','worker'].flatMap(dir=>readdirSync(join(root,dir),{recursive:true,withFileTypes:true}))
  .filter(e=>e.isFile()).map(e=>join(e.parentPath,e.name))
  .filter(path=>/(project-tiger|d1reimagined)-(shadps4|website)/.test(readFileSync(path,'latin1')));
 assert.deepEqual(found,[]);
});
