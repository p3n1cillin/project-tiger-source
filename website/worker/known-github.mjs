// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// The #known-issues board, built from open GitHub issues labelled "tester-visible" (title and link only, never the body).
// Runs inside the 5-minute sourceBoards job and goes through writeKnown, so it keeps its unchanged check, its dry-run switch
// and its one-message-per-section edit-in-place. No issues labelled (or GitHub unreachable) = the current board is left alone.
import {githubFetch} from './github.mjs';
import {writeKnown} from './status-embeds.mjs';
import {SOURCE_REPO} from './live-data.mjs';

export const LABEL='tester-visible',MAX_ISSUES=60;
const title=t=>String(t??'').replace(/[\r\n]+/g,' ').replace(/[\[\]()<>`*_~|@#]/g,c=>c==='@'?'@​':'').replace(/\s+/g,' ').trim().slice(0,140);

export function knownMarkdown(issues,repo=SOURCE_REPO){
 const rows=(Array.isArray(issues)?issues:[]).filter(i=>i&&!i.pull_request&&Number.isInteger(i.number)&&i.state!=='closed'&&title(i.title)).sort((a,b)=>a.number-b.number).slice(0,MAX_ISSUES);
 if(!rows.length)return null;
 return ['# Known issues','',`These are known and being worked on. Not listed? Tell us in #bug-reports.`,'','## Open',
  ...rows.map(i=>`- [${title(i.title)}](https://github.com/${repo}/issues/${i.number}) (#${i.number})`),'',`-# From GitHub issues labelled ${LABEL}`].join('\n');
}

export async function refreshKnown(env,{load=fetch,cache=null,write=writeKnown}={}){
 const issues=await githubFetch(env,`/repos/${SOURCE_REPO}/issues?labels=${LABEL}&state=open&per_page=100`,{load,cache});
 const md=knownMarkdown(issues);
 if(!md)return {skipped:'no labelled issues'};
 return write(new Request('https://d1reimagined.com/known',{method:'PUT',body:JSON.stringify({markdown:md})}),env,{load});
}
