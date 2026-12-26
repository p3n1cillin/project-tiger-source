// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {readLimited,Rejection} from './validation.mjs';
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const base64=b=>{let s='';for(const v of new Uint8Array(b))s+=String.fromCharCode(v);return btoa(s);};
export async function receive(message,env){
 if(message.to.toLowerCase()!=='contact@d1reimagined.com'){message.setReject('Unknown project mailbox');return;}
 if(!env.MAIL_KEY){message.setReject('Mailbox temporarily unavailable');return;}
 if(message.rawSize>512000){message.setReject('Message exceeds 500 KB; send a concise enquiry without attachments');return;}
 const now=new Date().toISOString(),cutoff=new Date(Date.now()-30*86400000).toISOString();
 await env.DB.prepare('DELETE FROM quarantine WHERE created_at < ?').bind(cutoff).run();
 const {n}=await env.DB.prepare('SELECT COUNT(*) AS n FROM quarantine').first();
 if(n>=100){message.setReject('Mailbox temporarily full; please try later');return;}
 let raw;try{raw=await readLimited({headers:new Headers(),body:message.raw},512000);}catch{message.setReject('Message too large');return;}
 const payload=JSON.stringify({from:message.from,to:message.to,raw:base64(raw)}),id=crypto.randomUUID(),iv=crypto.getRandomValues(new Uint8Array(12));
 const key=await crypto.subtle.importKey('raw',bytes(env.MAIL_KEY),{name:'AES-GCM'},false,['encrypt']);
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(id)},key,new TextEncoder().encode(payload));
 // The queue contains encrypted messages only. No message contents are logged.
 const saved=await env.DB.prepare('INSERT INTO quarantine(id,created_at,iv,ciphertext) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM quarantine)<100').bind(id,now,base64(iv),base64(ciphertext)).run();
 if(!saved.meta.changes)message.setReject('Mailbox temporarily full; please try later');
}
export async function queue(request,env){
 if(request.method!=='GET'||request.headers.has('origin'))throw new Rejection('method_not_allowed',405);
 const before=new Date(Date.now()-30*86400000).toISOString();
 const {results}=await env.DB.prepare('SELECT id,created_at,iv,ciphertext FROM quarantine WHERE created_at >= ? ORDER BY created_at DESC LIMIT 100').bind(before).all();
 return {messages:results};
}
