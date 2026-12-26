// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Navigation, dialogs, galleries and scroll reveals enhance server-rendered pages. Nothing is fetched.
document.documentElement.classList.add('js');
/** @param {string} selector @returns {Element[]} */
const elements=selector=>Array.from(document.querySelectorAll(selector));
/** @type {HTMLElement | null} */
let dialogOpener=null;
const opened=()=>document.body.classList.toggle('modal-open',!!document.querySelector('dialog[open]'));
for(const opener of elements('[data-open]')){
 const dialog=document.getElementById(opener.getAttribute('data-open')||'');
 if(!(dialog instanceof HTMLDialogElement))continue;
 opener.addEventListener('click',event=>{event.preventDefault();dialogOpener=opener instanceof HTMLElement?opener:null;dialog.showModal();opener.setAttribute('aria-expanded','true');opened();});
 dialog.addEventListener('close',()=>opener.setAttribute('aria-expanded','false'));
}
for(const dialog of elements('dialog')){
 if(!(dialog instanceof HTMLDialogElement))continue;
 dialog.querySelector('.close-dialog')?.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{opened();dialogOpener?.focus({preventScroll:true});});
 dialog.addEventListener('keydown',event=>{if(event.key!=='Tab')return;
  const controls=Array.from(dialog.querySelectorAll('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')).filter(element=>element instanceof HTMLElement&&element.getClientRects().length);
  if(!controls.length)return;const active=document.activeElement,index=active?controls.indexOf(active):-1,next=controls[(index+(event.shiftKey?-1:1)+controls.length)%controls.length];
  if(next instanceof HTMLElement){event.preventDefault();next.focus();}
 });
 dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
}
const header=document.querySelector('.site-header');
const updateHeader=()=>header?.classList.toggle('scrolled',window.scrollY>8);
window.addEventListener('scroll',updateHeader,{passive:true});updateHeader();
// Scroll reveal: content is visible without script; with script it fades in once as it enters the viewport.
const reveals=elements('.reveal');
if(reveals.length&&typeof IntersectionObserver==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('in');observer.unobserve(entry.target);}},{rootMargin:'0px 0px 12% 0px',threshold:0});
 for(const element of reveals)observer.observe(element);
}else for(const element of reveals)element.classList.add('in');
const gallery=document.getElementById('gallery-dialog');
const galleryLinks=elements('[data-gallery]');
let galleryItems=galleryLinks;
let galleryIndex=0;
function showImage(){
 const item=galleryItems[galleryIndex],image=gallery?.querySelector('[data-gallery-image]'),caption=gallery?.querySelector('[data-gallery-caption]'),count=gallery?.querySelector('[data-gallery-count]');
 if(!(item instanceof HTMLAnchorElement)||!(image instanceof HTMLImageElement)||!caption||!count)return;
 image.src=item.href;image.alt=item.querySelector('img')?.alt||'Project image';caption.textContent=item.getAttribute('data-caption')||image.alt;count.textContent=`${galleryIndex+1} / ${galleryItems.length}`;
}
/** @param {number} direction */
function moveImage(direction){galleryIndex=(galleryIndex+direction+galleryItems.length)%galleryItems.length;showImage();}
if(gallery instanceof HTMLDialogElement&&galleryLinks.length){
 galleryLinks.forEach(item=>item.addEventListener('click',event=>{event.preventDefault();const collection=item.closest('.art-gallery');galleryItems=collection?Array.from(collection.querySelectorAll('[data-gallery]')):galleryLinks;galleryIndex=galleryItems.indexOf(item);dialogOpener=item instanceof HTMLElement?item:null;showImage();gallery.showModal();opened();gallery.querySelector('button')?.focus();}));
 gallery.querySelector('[data-gallery-prev]')?.addEventListener('click',()=>moveImage(-1));
 gallery.querySelector('[data-gallery-next]')?.addEventListener('click',()=>moveImage(1));
 gallery.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();moveImage(event.key==='ArrowLeft'?-1:1);}});
}
for(const button of elements('[data-youtube]'))button.addEventListener('click',()=>{
 const id=button.getAttribute('data-youtube')||'';if(!/^[A-Za-z0-9_-]{11}$/.test(id))return;
 const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id;frame.title='Development video';frame.allow='encrypted-media; picture-in-picture';frame.allowFullscreen=true;frame.tabIndex=0;button.parentElement?.replaceChildren(frame);frame.focus({preventScroll:true});
});
// Opt-in local measurements are neither transmitted nor persisted.
// Share: the device's share sheet where there is one, otherwise copy the link. Hidden until it can do either.
for(const button of elements('[data-share]')){
 if(!(button instanceof HTMLButtonElement)||!(navigator.share||navigator.clipboard))continue;
 const label=button.textContent||'';button.hidden=false;
 button.addEventListener('click',async()=>{
  const url=location.origin+location.pathname;
  try{
   if(navigator.share)await navigator.share({title:button.dataset.shareTitle||document.title,url});
   else{await navigator.clipboard.writeText(url);button.textContent='Link copied';setTimeout(()=>{button.textContent=label;},2000);}
  }catch{}
 });
}
if(new URLSearchParams(location.search).get('measure')==='1'&&typeof PerformanceObserver==='function'){
 const root=document.documentElement;root.dataset.labCls='0';root.dataset.labInteraction='0';let shift=0,maxInteraction=0;
 for(const type of ['largest-contentful-paint','layout-shift','event'])try{
  new PerformanceObserver(list=>{for(const entry of list.getEntries()){
   if(type==='largest-contentful-paint')root.dataset.labLcp=String(Math.round(entry.startTime));
   if(type==='layout-shift'&&'hadRecentInput' in entry&&!entry.hadRecentInput&&'value' in entry){shift+=Number(entry.value);root.dataset.labCls=shift.toFixed(4);}
   if(type==='event'&&'interactionId' in entry&&entry.interactionId){maxInteraction=Math.max(maxInteraction,entry.duration);root.dataset.labInteraction=String(Math.round(maxInteraction));}
  }}).observe({type,buffered:true,...(type==='event'?{durationThreshold:16}:{})});
 }catch{}
}
