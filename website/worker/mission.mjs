// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// "A Guardian Rises" in mission order, for the /progress tracker. Source: notes/a-guardian-rises-timeline.md in the source repository.
export const missionSteps=[
 {id:'revival',title:'The Ghost revives you',detail:'The opening cinematic in the Cosmodrome.'},
 {id:'enter-the-wall',title:'Enter the Wall',detail:'Take refuge inside the ancient wall.'},
 {id:'find-a-weapon',title:'Find a weapon',detail:'Through the Breach, in the dark.'},
 {id:'grab-the-rifle',title:'Grab the rifle',detail:'The lights come on and the starter rifle drops.'},
 {id:'fight-through-the-wall',title:'Fight through the Wall',detail:'First contact with the Fallen in the corridors.'},
 {id:'fight-through-the-fallen',title:'Fight through the Fallen',detail:'Out into the Divide, and the first level-up.'},
 {id:'find-the-ship',title:'Find the ship',detail:'Across the Cosmodrome to the hangar.'},
 {id:'clear-out-the-fallen',title:'Clear out the Fallen',detail:'The hangar fight.'},
 {id:'mission-complete',title:'Mission complete',detail:'The ship and the closing cinematic.'}
];
// The next chapter: what follows the first mission, in the order the project expects to restore it.
export const towerSteps=[
 {id:'tower-arrival',title:'Arrive in the Tower',detail:'Continue after the mission and land in Tower North.'},
 {id:'tower-cinematic',title:'The story cinematic',detail:'The original scene between the mission and the Tower.'},
 {id:'tower-walk',title:'Walk the Tower',detail:'Move freely through Tower North.'},
 {id:'tower-vendors',title:'Meet the vendors',detail:'The Tower’s characters and vendors answer.'},
 {id:'orbit',title:'Reach orbit',detail:'Take the jumpship to orbit and the Director.'}
];
// Playing on PC: things the PS4 never had. They don't follow the story, so each stands on its own and only lab notes move them.
export const pcSteps=[
// An experimental step is a long way from done however its lab notes read, so it never shows as working, never headlines
// the lab feed and is never announced. 60 fps: busy scenes run at 34–38 fps, held back by shadPS4's cost per draw (issue #112).
 {id:'60fps',title:'60 fps (experimental)',experimental:true,detail:'Experimental and a long way off. The 60 fps setting works in the menus, but busy gameplay scenes run at about 34–38 fps, held back by the emulator’s cost per draw.'},
 {id:'pc-mouse',title:'Mouse',detail:'Turn the camera and use the menus with a PC mouse.'},
 {id:'pc-keyboard',title:'Keyboard',detail:'Move and play with a PC keyboard.'}
];
const journey=[...missionSteps,...towerSteps];
export const missionStepIds=new Set(journey.map(s=>s.id));
const pcIds=new Set(pcSteps.map(s=>s.id));
export const experimentalIds=new Set(pcSteps.filter(s=>s.experimental).map(s=>s.id));
// Lab notes may name a step more finely than the tracker does; those count towards the tracker step that holds them.
export const stepAliases={'tower-stay':'tower-walk','breach-fallen':'fight-through-the-wall','vendor-refunds':'tower-vendors'};
export const liveStepIds=new Set([...missionStepIds,...pcIds,...Object.keys(stepAliases)]);
// The confirmed position before Dev Blogs carried mission_step. A Dev Blog whose mission_step is further along moves the tracker on.
const baseline={step:'grab-the-rifle',evidence:{'enter-the-wall':'preservation-journal-2026-10-15-1906','find-a-weapon':'preservation-journal-2026-10-26-2011','grab-the-rifle':'preservation-journal-2026-10-26-2011'}};
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function missionState(blogs,live=[]){
 const position=id=>journey.findIndex(s=>s.id===id);
 let reached=position(baseline.step);const evidence={...baseline.evidence};
 for(const b of [...blogs].sort((x,y)=>x.published_at.localeCompare(y.published_at))){
  const at=position(b.mission_step||'');if(at<0)continue;
  // A Dev Blog that moves the tracker past several steps is where each of them was first shown running.
  for(let i=reached+1;i<=at;i++)evidence[journey[i].id]??=b.slug;
  reached=Math.max(reached,at);evidence[b.mission_step]??=b.slug;
 }
 // Lab notes show steps working beyond the verified position, until a Dev Blog shows them on video. The lab doesn't always
 // go in order (a scene can be skipped while later steps work), so each note speaks only for its own step.
 const lab={},tests={};
 for(const n of [...live].sort((x,y)=>x.observed_at.localeCompare(y.observed_at))){
  const at=position(n.step);if(at<=reached)continue;
  if(n.state==='working')lab[at]??=n;
  else if(n.state==='testing'&&Date.parse(n.observed_at)>Date.now()-2*86400000)tests[at]=n;
 }
 // The first step not yet running anywhere is the one in progress; a step being tested says so, wherever it is.
 let open=reached+1;while(lab[open])open++;
 const state=i=>i<=reached?'running':lab[i]?'lab':i===open||tests[i]?'current':'upcoming';
 return {reached,lab,tests,open,evidence,state};
}
export const labTime=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
// The newest recent lab note (notes arrive newest first) about a step the Dev Blogs haven't shown yet. Once a Dev Blog
// reaches that step the note is old news, so it stops showing everywhere: here, the bot, llms.txt and the README badge.
// The daily Dev Blog reports the lab's work, so a note from before the latest Dev Blog is old news too, even when that Dev Blog
// didn't set mission_step (a vendor purchase in the Tower) or couldn't (PC steps have none). The tracker's step states are unaffected.
export function labNote(blogs,live,days=7){
 const {reached}=missionState(blogs),lastBlog=Math.max(0,...blogs.map(b=>Date.parse(b.published_at)||0));
 return live.find(n=>Date.parse(n.observed_at)>Math.max(Date.now()-days*86400000,lastBlog)&&(pcIds.has(n.step)&&!experimentalIds.has(n.step)||journey.findIndex(s=>s.id===n.step)>reached))||null;
}
// The progress claims come from the register on main (worker/mission-status.mjs registerCounts); nothing about them is kept by hand here.
export const countsLine=c=>c?`${c.works} of ${c.total} activities work in game`:'';
const KIND_LABELS=[['story','Story'],['strike','Strikes'],['raid','Raids'],['crucible','Crucible'],['quest','Quests']];
// "Story 3 work · 12 partial of 158", per kind, for the kinds players ask about.
export const kindsLine=c=>c?KIND_LABELS.filter(([k])=>c.kinds?.[k]).map(([k,n])=>`${n} ${c.kinds[k].works} of ${c.kinds[k].total}`).join(' · '):'';
const stageText={
 en:c=>c?countsLine(c)+' in the restored game.':'See the progress page for what works in the game today.',
 es:c=>c?`${c.works} de ${c.total} actividades funcionan en el juego restaurado.`:'La página de progreso muestra qué funciona hoy en el juego.',
 'pt-BR':c=>c?`${c.works} de ${c.total} atividades funcionam no jogo restaurado.`:'A página de progresso mostra o que funciona hoje no jogo.',
 de:c=>c?`${c.works} von ${c.total} Aktivitäten funktionieren im wiederhergestellten Spiel.`:'Die Fortschrittsseite zeigt, was heute im Spiel funktioniert.',
 fr:c=>c?`${c.works} activités sur ${c.total} fonctionnent dans le jeu restauré.`:'La page de progression montre ce qui fonctionne aujourd’hui dans le jeu.'
};
export const stageLine=(c,lang='en')=>(stageText[lang]||stageText.en)(c);
export const stageSpan=(c,lang='en')=>'<span data-stage="'+lang+'">'+escape(stageLine(c,lang))+'</span>';
export const fillStage=(html,c)=>html.replace(/<span data-stage="([A-Za-z-]+)">[^<]*<\/span>/g,(_,lang)=>stageSpan(c,lang));

export function missionTeaser(c,live=[],blogs=[]){
 const note=labNote(blogs,live,7);
 const lab=note?'<span class="mission-live"><span class="live-dot" aria-hidden="true"></span>Live from the lab, '+escape(labTime(note.observed_at))+': '+escape(note.headline)+'</span>':'';
 const head=c?'<span class="eyebrow">In game</span><strong>'+escape(countsLine(c))+'</strong>':'<span class="eyebrow">In game</span><strong>Progress is on the progress page</strong>';
 return '<a class="mission-teaser" data-mission-teaser href="/progress">'+head+(c&&kindsLine(c)?'<span class="mission-next">'+escape(kindsLine(c))+'</span>':'')+lab+'<span class="link-arrow">Follow the restoration</span></a>';
}
export function missionTracker(c,live=[],blogs=[]){
 const latest=labNote(blogs,live,30);
 const feed=latest?'<p class="lab-latest"><span class="live-dot" aria-hidden="true"></span><strong>Live from the lab</strong> · '+escape(labTime(latest.observed_at))+': '+escape(latest.headline)+'</p>':'';
 const rows=c?KIND_LABELS.filter(([k])=>c.kinds?.[k]).map(([k,n])=>'<li class="mission-step"><span class="step-state">'+escape(n)+'</span><h3>'+c.kinds[k].works+' of '+c.kinds[k].total+' work in game</h3><p>'+c.kinds[k].partial+' partly work.</p></li>').join(''):'';
 return '<section class="mission-tracker" data-mission aria-labelledby="mission-heading"><div class="mission-head"><span class="eyebrow">In game</span><h2 id="mission-heading">What works in game</h2><p>'+(c?'<strong>'+escape(countsLine(c))+'</strong>, counted from the project\'s public register on GitHub.':'The count is on its way.')+'</p></div>'+feed+'<ol class="mission-steps">'+rows+'</ol></section>';
}
export function aheadOfVideo(blogs,step){
 if(pcIds.has(step))return stepTitle(step);
 const at=journey.findIndex(s=>s.id===step);
 return at>missionState(blogs).reached?journey[at].title:null;
}
export const stepTitle=id=>[...journey,...pcSteps].find(s=>s.id===id)?.title||id;
