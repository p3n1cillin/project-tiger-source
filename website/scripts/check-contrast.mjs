// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// WCAG 2.2 AA contrast for the design tokens in site.css, dark and light themes. Run: node scripts/check-contrast.mjs
import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('../public/assets/site.css',import.meta.url),'utf8');
const block=start=>{const i=css.indexOf(start),j=css.indexOf('}',i);return Object.fromEntries([...css.slice(i,j).matchAll(/--([a-z0-9-]+):(#[0-9a-f]{3,6})\b/gi)].map(m=>[m[1],m[2]]));};
const dark=block(':root{'),light={...dark,...block('@media(prefers-color-scheme:light){:root{')};
const lum=hex=>{const h=hex.length===4?hex.slice(1).split('').map(c=>c+c).join(''):hex.slice(1);return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05);};
const failures=[],rows=[];
for(const [name,t] of [['dark',dark],['light',light]]){
 for(const bg of ['ink','surface','elevated'])for(const [fg,min] of [['text',4.5],['text-2',4.5],['muted',4.5],['accent',4.5],['accent-2',4.5],['run',4.5],['warning',4.5],['destructive',4.5],['light',4.5]]){
  const r=ratio(t[fg],t[bg]);rows.push(`${name} ${fg} on ${bg}: ${r.toFixed(2)}`);if(r<min)failures.push(`${name} ${fg} on ${bg} ${r.toFixed(2)} < ${min}`);}
 // Primary buttons are solid --text with --on-accent labels.
 {const r=ratio(t['on-accent'],t.text);rows.push(`${name} on-accent on button (text): ${r.toFixed(2)}`);if(r<4.5)failures.push(`${name} on-accent on button ${r.toFixed(2)}`);}
}
console.log(rows.join('\n'));if(failures.length){console.error('FAIL\n'+failures.join('\n'));process.exitCode=1;}else console.log('all pairs pass AA');
