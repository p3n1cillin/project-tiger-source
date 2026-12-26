// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from '@playwright/test';
const output=new URL((process.env.D1_PERFORMANCE_OUTPUT||'../test-results/performance/') ,import.meta.url);
await mkdir(output,{recursive:true});
const preview=spawn(process.execPath,['scripts/preview.mjs'],{env:{...process.env,PREVIEW_PORT:'8768'},stdio:['ignore','ignore','pipe']});
let ready=false;for(let attempt=0;attempt<40;attempt++){try{if((await fetch('http://127.0.0.1:8768/')).ok){ready=true;break;}}catch{}await delay(250);}
if(!ready){preview.kill();throw new Error('Isolated performance preview could not start');}
const chrome=await launch({...(process.argv.includes('--browser=playwright')?{chromePath:chromium.executablePath()}:{}),// GitHub's Ubuntu runners block Chrome's sandbox, so CI runs without it.
 chromeFlags:['--headless=new','--no-first-run','--disable-extensions',...(process.env.CI?['--no-sandbox','--disable-dev-shm-usage']:[])]});
let failures=0;
try{for(const path of ['/','/progress','/media','/devblogs','/devblogs/visual-journal-0','/emulation','/es']){
 const result=await lighthouse('http://127.0.0.1:8768'+path,{port:chrome.port,output:'json',logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo']});
 const lhr=result.lhr,summary={path,scores:Object.fromEntries(Object.entries(lhr.categories).map(([key,value])=>[key,value.score])),lcp_ms:lhr.audits['largest-contentful-paint'].numericValue,cls:lhr.audits['cumulative-layout-shift'].numericValue,tbt_ms:lhr.audits['total-blocking-time'].numericValue};
 await writeFile(new URL((path==='/'?'home':path.slice(1).replaceAll('/','-'))+'-lighthouse.private.json',output),JSON.stringify(lhr,null,2));console.log(JSON.stringify(summary));
 if(summary.lcp_ms>2500||summary.cls>.1||summary.scores.performance<.9||summary.scores.accessibility<1)failures++;
}}finally{await chrome.kill();preview.kill();}if(failures)process.exitCode=1;
