// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {cleanWebP} from '../worker/validation.mjs';
// The owner's names stay out of git: set PUBLISHER_OWNER_TERMS (|-separated) to scan for them.
const ownerTerms=process.env.PUBLISHER_OWNER_TERMS?new RegExp(process.env.PUBLISHER_OWNER_TERMS,'i'):null;
const root=fileURLToPath(new URL('../public/',import.meta.url)),files=[];
async function walk(folder){for(const entry of await readdir(folder,{withFileTypes:true})){const path=resolve(folder,entry.name);if(entry.isDirectory())await walk(path);else files.push(path);}}
await walk(root);const errors=[],titles=new Set(),descriptions=new Set();
const dynamic=new Set(['/feed.xml','/sitemap.xml']);// Dev Blog articles (/devblogs/<slug>) are rendered by the Worker too
async function link(value,source){if(!value.startsWith('/')||value.startsWith('//'))return;const path=value.split(/[?#]/)[0];if(dynamic.has(path)||/^\/devblogs\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path))return;const file=resolve(root,'.'+path);try{const entry=await stat(file);if(entry.isDirectory())await stat(resolve(file,'index.html'));}catch{errors.push({file:source.slice(root.length),issue:'missing_local_link',path});}}
for(const file of files){
 if(file.endsWith('.webp')){try{cleanWebP(await readFile(file));}catch{errors.push({file:file.slice(root.length),issue:'invalid_or_metadata_image'});}}
 if(!/\.(?:html|js|css|json|txt|xml)$/.test(file))continue;const text=await readFile(file,'utf8');
 if(ownerTerms&&ownerTerms.test(text))errors.push({file:file.slice(root.length),issue:'owner_identity'});
 // The privacy policy names the AI provider that processes tester data (decided 11 Dec 2026); no other page may.
 const named=file.endsWith('privacy.html')?text.replace(/\bAnthropic\b|https:\/\/www\.anthropic\.com\/legal\/privacy/g,''):text;
 if(/openai|chatgpt|anthropic|\bcodex\b|\bclaude\b|\bgemini\b|\bcopilot\b|\bllm\b|\bmcp\b|ai[ -](?:agent|generated|assisted|powered)|192\.168\.|BLES01857|RPCS3|BEGIN (?:RSA |EC )?PRIVATE KEY|sk-[a-zA-Z0-9]{20}/i.test(named))errors.push({file:file.slice(root.length),issue:'publication_reference'});
 // Membership was retired: no page may link to or describe member-only access.
 if(/href="\/(?:members|sign-in|request-membership)\b|member[- ]only|invitation-only|member access|request membership/i.test(text))errors.push({file:file.slice(root.length),issue:'retired_membership_reference'});
 if(file.endsWith('.html')){
  for(const [kind,regex,set] of [['title',/<title>([^<]+)<\/title>/,titles],['description',/name="description" content="([^"]+)"/,descriptions]]){const value=text.match(regex)?.[1];if(!value||set.has(value))errors.push({file:file.slice(root.length),issue:'missing_or_duplicate_'+kind});set.add(value);}
  if(!/<html lang="(?:en|es|pt-BR|de|fr)">/.test(text)||!/<main id="main">/.test(text))errors.push({file:file.slice(root.length),issue:'missing_semantics'});
  for(const match of text.matchAll(/(?:href|src|action)="([^"]+)"/g))await link(match[1],file);
  for(const match of text.matchAll(/srcset="([^"]+)"/g))for(const candidate of match[1].split(','))await link(candidate.trim().split(/\s+/)[0],file);
 }
 if(file.endsWith('.css'))for(const match of text.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g))await link(match[1],file);
}
if(files.some(file=>/\.(?:map|sql|sqlite3|zip|bak)$/.test(file)))errors.push({issue:'unexpected_deployment_file'});
const allowed=new Set(['index.html','404.html','503.html','privacy.html','terms.html','robots.txt','favicon.ico','apple-touch-icon.png','_headers','_redirects']);
for(const file of files){const relative=file.slice(root.length).replaceAll('\\','/');if(!allowed.has(relative)&&!relative.startsWith('assets/')&&!relative.startsWith('.well-known/')&&!/^[a-z-]+\/index\.html$/.test(relative))errors.push({file:relative,issue:'unexpected_public_file'});}
console.log(JSON.stringify({files:files.length,errors}));if(errors.length)process.exitCode=1;
