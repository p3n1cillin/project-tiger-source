// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';

// wrangler appends its own INSERT INTO d1_migrations to each file's SQL, so a last statement without ";" breaks the
// apply in production (7 Dec 2026, migration 0019) while the tests' own splitter still accepts it.
test('every migration ends its last statement with ";"',async()=>{
 const dir=new URL('../migrations/',import.meta.url);
 const files=(await readdir(dir)).filter(f=>f.endsWith('.sql'));
 assert.ok(files.length>=19);
 for(const f of files){
  const sql=(await readFile(new URL(f,dir),'utf8')).replace(/--[^\n]*/g,'').trim();
  assert.ok(sql.endsWith(';'),`${f} must end with ";"`);
 }
});
