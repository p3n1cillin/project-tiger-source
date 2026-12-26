// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
// Isolated browser-test preview. This server is never part of deployment.
import {createServer} from 'node:http';
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const origin='https://d1reimagined.com',port=Number(process.env.PREVIEW_PORT||8767),secret=randomBytes(32).toString('hex');
const modules=await Promise.all((await readdir(new URL('../worker/',import.meta.url))).filter(n=>n.endsWith('.mjs')&&n!=='redirect.mjs').map(n=>n.slice(0,-4)).sort((a,b)=>(a!=='index')-(b!=='index')||a.localeCompare(b)).map(async name=>({type:'ESModule',path:fileURLToPath(new URL('../worker/'+name+'.mjs',import.meta.url)),contents:await readFile(new URL('../worker/'+name+'.mjs',import.meta.url),'utf8')})));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.woff2':'font/woff2'};
const mf=new Miniflare(convertV4MiniflareOptions({modules,scriptPath:modules[0].path,compatibilityDate:'2026-10-05',d1Databases:['DB'],bindings:{PUBLISH_TOKEN:secret},serviceBindings:{ASSETS:async request=>{
 const pathname=decodeURIComponent(new URL(request.url).pathname);const path=resolve(root,'.'+pathname);
 if(!path.startsWith(root))return new Response('Not found',{status:404});
 try{return new Response(await readFile(path),{headers:{'Content-Type':mime[extname(path)]||'application/octet-stream'}});}catch{return new Response(await readFile(resolve(root,'404.html')),{status:404,headers:{'Content-Type':'text/html; charset=utf-8'}});}
}}}));
const db=await mf.getD1Database('DB');
for(const name of (await readdir(new URL('../migrations/',import.meta.url))).filter(n=>n.endsWith('.sql')).sort())for(const sql of (await readFile(new URL('../migrations/'+name,import.meta.url),'utf8')).split(';').filter(v=>v.trim()))await db.prepare(sql).run();
// Representative fixtures exercise the journal layout, escaping and media routes. They are not project evidence.
const bytes=await readFile(new URL('../tests/fixtures/synthetic-1920.webp',import.meta.url)),hash=createHash('sha256').update(bytes).digest('hex'),image='/media/'+hash+'.webp';
await db.prepare('INSERT INTO media(hash,bytes,width,height,created_at) VALUES(?,?,?,?,?)').bind(hash,[...bytes],640,363,new Date().toISOString()).run();
const fixtures=[['Preserving the character journey','Local preview fixture: a character selection checkpoint with an inspected screenshot and a development video.'],['A closer look at the original world','Local preview fixture: an outdoor rendering comparison. It is not a published progress report.']];
for(const [index,[title,summary]] of fixtures.entries()){
 const id='visual-fixture-'+index,payload={id,slug:id,title,summary,published_at:'2026-10-0'+(6-index)+'T12:00:00Z',build:'01.2'+index,category:'Local QA fixture',tags:['Fixture','Rendering'],public_slug:'visual-journal-'+index,article:[{type:'heading',text:'Opening mission checkpoint'},{type:'paragraph',text:'This local preview exercises the journal layout. Fixture text only; it is not a published progress report.'},{type:'bullet',text:'Repeatable character selection in the fixture scene'},{type:'bullet',text:'Known limitation: no mission completion is claimed'}],screenshots:[{src:image,alt:'Local preview fixture screenshot'}],before_after:[],youtube_id:'abcdefghijk',thumbnail:image};
 await db.prepare('INSERT INTO records(kind,id,slug,payload,updated_at) VALUES(?,?,?,?,?)').bind('devblogs',id,id,JSON.stringify(payload),payload.published_at).run();
}
// Live status as the cron would store it, from the pinned copies of the source repository's files (6 December 2026).
{const {roadmapState,progressRow,releaseInfo,mergedPulls}=await import('../worker/live-data.mjs'),at=new Date().toISOString(),fx=n=>readFile(new URL('../tests/fixtures/live/'+n,import.meta.url),'utf8');
 const live={roadmap:roadmapState(await fx('ROADMAP-2026-12-06.md.txt')),progress:progressRow(await fx('progress-history-2026-12-06.tsv')),
  release:releaseInfo({tag_name:'v0.1.4',published_at:'2026-12-06T20:00:00Z',html_url:'https://github.com/p3n1cillin/project-tiger-source/releases/tag/v0.1.4'}),
  pulls:mergedPulls([{number:552,title:'Local preview fixture: a merged pull request',merged_at:'2026-12-06T21:00:00Z',html_url:'https://github.com/p3n1cillin/project-tiger-source/pull/552'}])};
 for(const [k,v] of Object.entries(live))await db.prepare('INSERT INTO automation_state(key,value,updated_at) VALUES(?,?,?)').bind('live:'+k,JSON.stringify(v),at).run();}
const server=createServer(async(req,res)=>{try{
 const buffers=[];for await(const chunk of req)buffers.push(chunk);
 const headers=new Headers();for(const [name,value] of Object.entries(req.headers))if(value)headers.set(name,Array.isArray(value)?value.join(','):value);
 // Mirror the deployment origin only inside this loopback-only test server.
 if(headers.get('origin')===`http://127.0.0.1:${port}`)headers.set('origin',origin);
 headers.set('CF-Connecting-IP','192.0.2.77');headers.delete('host');
 const response=await mf.dispatchFetch(origin+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(buffers),redirect:'manual'});
 res.statusCode=response.status;for(const [name,value] of response.headers)res.setHeader(name,name.toLowerCase()==='content-security-policy'?value.replace('; upgrade-insecure-requests',''):value);res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Local preview failed');}});
server.listen(port,'127.0.0.1',()=>console.log('Isolated preview ready on http://127.0.0.1:'+port));
async function stop(){server.close();await mf.dispose();process.exit(0);}process.on('SIGINT',stop);process.on('SIGTERM',stop);
