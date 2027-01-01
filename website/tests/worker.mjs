// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The whole worker and its database, for tests that run it in Miniflare: a new module or migration is there by itself.
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const folder=async(name,ending)=>Promise.all((await readdir(new URL(`../${name}/`,import.meta.url))).filter(n=>n.endsWith(ending)).sort().map(async n=>{const url=new URL(`../${name}/${n}`,import.meta.url);return {path:fileURLToPath(url),contents:await readFile(url,'utf8')};}));

/** Every module of the worker, its entry (index.mjs) first. */
export async function workerModules(){
 const all=(await folder('worker','.mjs')).map(m=>({type:'ESModule',...m}));
 const entry=m=>m.path.endsWith('/worker/index.mjs')||m.path.endsWith('\\worker\\index.mjs');
 return [...all.filter(entry),...all.filter(m=>!entry(m))];
}
/** The statements of every migration, in order. A semicolon in a comment is none that ends a statement. */
export async function migrations(){
 return (await folder('migrations','.sql')).flatMap(m=>m.contents.replace(/^\s*--.*$/gm,'').split(';')).map(s=>s.trim()).filter(Boolean);
}
