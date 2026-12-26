// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
const files=[];
async function walk(directory){for(const entry of await readdir(directory,{withFileTypes:true})){const path=resolve(directory,entry.name);if(entry.isDirectory())await walk(path);else if(/\.(?:mjs|js)$/.test(path))files.push(path);}}
for(const directory of ['scripts','worker','tests','public/assets','browser-tests'])await walk(directory);
let errors=0;for(const path of files){const result=spawnSync(process.execPath,['--check',path],{encoding:'utf8'});if(result.status){errors++;process.stderr.write(result.stderr);}}
console.log(JSON.stringify({source_files:files.length,syntax_errors:errors}));if(errors)process.exitCode=1;
