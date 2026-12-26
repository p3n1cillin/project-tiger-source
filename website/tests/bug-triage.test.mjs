// SPDX-FileCopyrightText: Copyright 2026 Project Tiger contributors
// SPDX-License-Identifier: GPL-2.0-or-later
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';
import {clearNamesCache} from '../worker/discord-automation.mjs';
import {SIGNATURES,zipTexts,facts,matchSignatures,triageText,bugTriage,wanted,LIMITS} from '../worker/bug-triage.mjs';

// A minimal zip writer (deflate or store), enough for the reader under test.
function zip(entries){
 const locals=[],central=[];let off=0;
 for(const {name,data,store=false,lie} of entries){
  const raw=Buffer.from(data),body=store?raw:deflateRawSync(raw),n=Buffer.from(name);
  const lh=Buffer.alloc(30);lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(store?0:8,8);lh.writeUInt32LE(body.length,18);lh.writeUInt32LE(lie??raw.length,22);lh.writeUInt16LE(n.length,26);
  const ch=Buffer.alloc(46);ch.writeUInt32LE(0x02014b50,0);ch.writeUInt16LE(store?0:8,10);ch.writeUInt32LE(body.length,20);ch.writeUInt32LE(lie??raw.length,24);ch.writeUInt16LE(n.length,28);ch.writeUInt32LE(off,42);
  locals.push(lh,n,body);central.push(ch,n);off+=30+n.length+body.length;
 }
 const cd=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(off,16);
 return new Uint8Array(Buffer.concat([...locals,cd,e]));
}
const REPORT=`Project Tiger bug report\n\nlauncher: Tester release 0.1.4\n\nsetup checks (9 of 11 passed):\n  ok   pwsh: PowerShell\n  FAIL manifest: missing\n  FAIL evil_<@123>: x\n  warn network: hosts\n`;
const SHAD='[Render.Vulkan] <Info> (shadPS4:Main) vk_instance.cpp:696 CollectDeviceParameters: GPU_Model: AMD Radeon RX 9060 XT\n[Tty] networking:sku_manager: failed to validate signature\nUnhandled Exception (the guest\'s own fatal-error ud2: it ended itself)\n';

test('zip reader: high-signal entries only, skips previous-* and noisy logs, small files before emulator log',async()=>{
 const z=zip([{name:'report.txt',data:REPORT},{name:'../../run/launcher.log',data:'ok',store:true},{name:'run/responder.log',data:'noisy'},{name:'run/activity-host.log',data:'noisy'},{name:'previous-1/emulator.log',data:'old'},{name:'game.bin',data:'x'}]);
 const files=await zipTexts(z);
 assert.deepEqual(files.map(f=>f.name),['report.txt','launcher.log']);
 assert.equal(files[0].text,REPORT);
 // a big log that lies about its size keeps only its head and tail, so a line at the very end still counts
 const big='GPU_Model: RTX 4070 SUPER\n'+'a'.repeat(3*LIMITS.keep)+'\nthe guest\'s own fatal-error ud2';
 const [b]=await zipTexts(zip([{name:'run/emulator.log',data:big,lie:10}]));
 assert.ok(b.text.startsWith('GPU_Model:')&&b.text.endsWith('fatal-error ud2')&&b.text.length<=2*LIMITS.keep+4);
 // read order: report, then small high-signal logs/receipts, then emulator log last; previous-* ignored
 const order=await zipTexts(zip([{name:'previous-1/report.txt',data:'old'},{name:'run/shad_log.txt',data:'s'},{name:'run/launcher.log',data:'l'},{name:'run/emulator-exit.log',data:'e'},{name:'run/receipt.json',data:'{}'},{name:'report.txt',data:'r'}]));
 assert.deepEqual(order.map(f=>(f.dir?f.dir+'/':'')+f.name),['report.txt','run/emulator-exit.log','run/receipt.json','run/launcher.log','run/shad_log.txt']);
 assert.deepEqual(await zipTexts(new Uint8Array([1,2,3])),[]);
 assert.deepEqual(await zipTexts(new Uint8Array(64)),[]);
});

test('facts keep only checked values; specific signature hides the generic one',()=>{
 const f=facts([{name:'report.txt',text:REPORT},{name:'attached.txt',text:SHAD}]);
 assert.equal(f.release,'0.1.4');
 assert.deepEqual(f.checks,{passed:9,total:11});
 assert.deepEqual(f.failed,['manifest'],'warn is not a failure');
 assert.equal(f.gpu,'AMD Radeon RX 9060 XT');
 assert.deepEqual(matchSignatures(f).map(s=>s.id),['sku-signature','setup-failed']);
 assert.equal(facts([{name:'x.log',text:'GPU_Model: <@&1> evil `code`'}]).gpu,null);
 assert.equal(facts([{name:'report.txt',text:'launcher: Tester release 1.0.0-<@1>'}]).release,null);
 const onlyUd2=facts([{name:'a.txt',text:"the guest's own fatal-error ud2"}]);
 assert.deepEqual(matchSignatures(onlyUd2).map(s=>s.id),['guest-fatal']);
 // an earlier run's crash in previous-*/ never describes this one
 const prevOnly=facts([{name:'report.txt',dir:'',text:'launcher: Tester release 0.1.6'},{name:'shad_log.txt',dir:'previous-1',text:SHAD}]);
 assert.deepEqual(matchSignatures(prevOnly),[]);assert.equal(prevOnly.gpu,null);assert.equal(prevOnly.emuLog,false);
 const od=facts([{name:'report.txt',text:'ok   emulator: %ONEDRIVE%\\Desktop\\x'}],'it says No shadPS4 window');
 assert.deepEqual(matchSignatures(od).map(s=>s.id),['no-window-onedrive']);
 assert.match(matchSignatures(od)[0].text,/Try moving/);
});

test('reply text: fixed text and checked values only, newer release noted, ask for zip when nothing attached',()=>{
 const f=facts([{name:'report.txt',text:REPORT+'\nNoShad <@999> @everyone'}],'@everyone my secret path C:\\Users\\%USERNAME%');
 const text=triageText(f,matchSignatures(f),{version:'0.1.5',url:'https://example.test/latest'},{zip:true,log:true});
 assert.match(text,/release 0\.1\.4 · setup checks 9 of 11 passed/);
 assert.match(text,/newest tester release is 0\.1\.5/);
 assert.doesNotMatch(text,/@everyone|<@999>|USERNAME|evil/);
 assert.match(triageText(facts([]),[],null,{zip:false,log:false}),/Save bug report/);
 const unread=triageText(facts([]),[],null,{zip:false,log:false,unread:1});
 assert.match(unread,/too big or damaged/);assert.doesNotMatch(unread,/Save bug report/);
 assert.ok(text.length<=1990);
});

test('wanted: only the newest zip',()=>{
 const a=(id,filename)=>({id,filename,size:10,url:`https://cdn.discordapp.com/attachments/1/${id}/${filename}`});
 assert.deepEqual(wanted([{author:{id:'op'},attachments:[a('9','new.zip'),a('8','shad_log.txt')]},{author:{id:'op'},attachments:[a('1','old.zip')]}],'op').map(x=>x.id),['9','8']);
});

test('wanted: only the poster\'s zip/txt/log from the Discord CDN, zips first, capped',()=>{
 const a=(id,filename,size=10,url=`https://cdn.discordapp.com/attachments/1/${id}/${filename}`)=>({id,filename,size,url});
 const msgs=[{author:{id:'op'},attachments:[a('1','shad_log.txt'),a('2','r.zip'),a('3','pic.png'),a('4','x.log',LIMITS.download+1),a('5','e.txt',1,'https://evil.test/e.txt')]},{author:{id:'other'},attachments:[a('6','their.zip')]}];
 assert.deepEqual(wanted(msgs,'op').map(x=>x.id),['2','1','4']);
});

const BOT='1564403399628423330',T0=Date.UTC(2026,11,7,15);
const sf=ms=>String(BigInt(ms-1420070400000)<<22n);
const state=()=>{const m=new Map();return {m,get:async k=>m.get(k)??null,set:async(k,v)=>void m.set(k,String(v))};};
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s});
function server({messages,threadExtra={}}){
 const calls=[],thread={id:sf(T0-10*60000),parent_id:'33',owner_id:'op',applied_tags:['t-launcher'],last_message_id:'m1',...threadExtra};
 const load=async(url,init={})=>{
  const u=new URL(url),method=init.method||'GET',path=u.pathname.replace('/api/v10','');
  calls.push({host:u.host,method,path,body:init.body&&JSON.parse(init.body)});
  if(u.host==='api.github.com')return json({tag_name:'v0.1.5'});
  if(u.host==='cdn.discordapp.com'){assert.equal(init.redirect,'manual');/* 'error' throws in the Workers runtime */return new Response(u.pathname.includes('broken')?'not a zip':zip([{name:'report.txt',data:REPORT},{name:'run/shad_log.txt',data:SHAD}]));}
  if(path.endsWith('/channels'))return json([{id:'33',name:'bug-reports',type:15,available_tags:[{id:'t-launcher',name:'Launcher'},{id:'t-crash',name:'Crash'},{id:'t-setup',name:'Setup'},{id:'t-needs',name:'Needs info'}]},{id:'40',name:'moderation-log',type:0}]);
  if(path.endsWith('/roles'))return json([]);
  if(path.endsWith('/threads/active'))return json({threads:[thread]});
  if(method==='GET'&&path===`/channels/${thread.id}/messages`)return json(messages());
  if(method==='POST')return json({id:'bot-'+calls.length});
  return json({});
 };
 return {calls,load,thread};
}
const env={DISCORD_GUILD_ID:'1558817182551646220',DISCORD_BOT_TOKEN:'tok',DISCORD_AUTOMATION_DRY_RUN:'1',DISCORD_TRIAGE_DRY_RUN:'0'};

test('live flow: seeds first, replies once with no pings, tags, logs to moderation-log, then edits when a zip arrives',async()=>{
 clearNamesCache();
 let msgs=[{id:'m1',author:{id:'op'},content:'it crashed',attachments:[]}];
 const s=state(),srv=server({messages:()=>msgs});
 assert.deepEqual(await bugTriage(env,{load:srv.load,state:s,now:T0-HOUR()}),{seeded:true});
 await bugTriage(env,{load:srv.load,state:s,now:T0});
 const posts=srv.calls.filter(c=>c.method==='POST');
 assert.equal(posts.length,2);
 assert.deepEqual(posts[0].body.allowed_mentions,{parse:[]});
 assert.match(posts[0].body.content,/Save bug report/);
 assert.equal(posts[1].path,'/channels/40/messages');
 const tag=srv.calls.find(c=>c.method==='PATCH'&&c.path===`/channels/${srv.thread.id}`);
 assert.deepEqual(tag.body.applied_tags,['t-launcher','t-needs']);
 // nothing new: no work
 const before=srv.calls.length;await bugTriage(env,{load:srv.load,state:s,now:T0+300000});
 assert.equal(srv.calls.filter(c=>c.method!=='GET').length,srv.calls.slice(0,before).filter(c=>c.method!=='GET').length);
 // the poster attaches the report: the same reply is edited, Needs info goes, Crash and Setup come
 msgs=[{id:'m2',author:{id:'op'},content:'',attachments:[{id:'a1',filename:'D1Reimagined-report.zip',size:500,url:'https://cdn.discordapp.com/attachments/1/2/D1Reimagined-report.zip'}]},...msgs];
 srv.thread.last_message_id='m2';srv.thread.applied_tags=['t-launcher','t-needs'];
 srv.calls.length=0;await bugTriage(env,{load:srv.load,state:s,now:T0+600000});
 const edit=srv.calls.find(c=>c.method==='PATCH'&&c.path.includes('/messages/'));
 assert.ok(edit,'edited the first reply');
 assert.match(edit.body.content,/sku_config\.txt/);
 assert.doesNotMatch(edit.body.content,/closed itself after a fatal error/,'specific hides generic');
 assert.equal(srv.calls.filter(c=>c.method==='POST').length,0);
 const tags=srv.calls.find(c=>c.method==='PATCH'&&c.path===`/channels/${srv.thread.id}`).body.applied_tags;
 assert.deepEqual(tags.sort(),['t-crash','t-launcher','t-setup']);
});
function HOUR(){return 3600000;}

test('dry run writes nothing and old posts are left alone',async()=>{
 clearNamesCache();
 const s=state();s.m.set('triage:since',String(T0));// post is older than the start
 const srv=server({messages:()=>[]});
 assert.deepEqual((await bugTriage(env,{load:srv.load,state:s,now:T0+60000})).done,[]);
 const s2=state();s2.m.set('triage:since',String(T0-HOUR()));
 const srv2=server({messages:()=>[{id:'m1',author:{id:'op'},content:'x',attachments:[]}]});
 const logs=[],orig=console.log;console.log=x=>logs.push(x);
 try{await bugTriage({...env,DISCORD_TRIAGE_DRY_RUN:'1'},{load:srv2.load,state:s2,now:T0});}finally{console.log=orig;}
 assert.equal(srv2.calls.filter(c=>c.method!=='GET').length,0);
 assert.ok(logs.some(l=>String(l).includes('discord_automation_dry_run')));
});

test('an unreadable report is not asked for again; an earlier bot reply is edited, never duplicated',async()=>{
 clearNamesCache();
 const s=state();s.m.set('triage:since',String(T0-HOUR()));
 const srv=server({messages:()=>[{id:'b1',author:{id:'bot',bot:true},content:'**First look (automatic)**\nold'},{id:'m1',author:{id:'op'},content:'',attachments:[{id:'z',filename:'r.zip',size:100,url:'https://cdn.discordapp.com/attachments/1/2/broken.zip'},{id:'y',filename:'huge.zip',size:30<<20,url:'https://cdn.discordapp.com/attachments/1/3/huge.zip'}]}]});
 await bugTriage(env,{load:srv.load,state:s,now:T0});
 assert.equal(srv.calls.filter(c=>c.method==='POST').length,0,'no new reply and no second mod-log line');
 const edit=srv.calls.find(c=>c.method==='PATCH'&&c.path.endsWith('/messages/b1'));
 assert.match(edit.body.content,/too big or damaged/);
 const tags=srv.calls.find(c=>c.method==='PATCH'&&c.path===`/channels/${srv.thread.id}`);
 assert.ok(!tags||!tags.body.applied_tags.includes('t-needs'));
});

test('one budget for the whole zip: inflated bytes are capped across entries',async()=>{
 const big='a'.repeat(LIMITS.scan+1024);
 const entries=[
  {name:'report.txt',data:'launcher: Tester release 0.1.8\n'},
  {name:'run/emulator-exit.log',data:'exited x pid=1 after=1s code=0 hex=0x00000000 window=yes\n'},
  {name:'run/launcher.log',data:big},
  {name:'run/emulator.log',data:big},
  {name:'run/shad_log.txt',data:big},
 ];
 const files=await zipTexts(zip(entries));
 assert.ok(files.some(f=>f.name==='report.txt'));
 assert.ok(files.some(f=>f.name==='emulator-exit.log'));
 assert.ok(files.length<entries.length,`read ${files.length} of ${entries.length} entries`);
});

test('a post that keeps cutting the run off is read at most 3 times, then reported unreadable without downloading',async()=>{
 clearNamesCache();
 const s=state();s.m.set('triage:since',String(T0-HOUR()));
 const srv=server({messages:()=>[{id:'m1',author:{id:'op'},content:'',attachments:[{id:'z',filename:'r.zip',size:100,url:'https://cdn.discordapp.com/attachments/1/2/r.zip'}]}]});
 s.m.set('triage:'+srv.thread.id,JSON.stringify({tries:3}));
 await bugTriage(env,{load:srv.load,state:s,now:T0});
 assert.equal(srv.calls.filter(c=>c.host==='cdn.discordapp.com').length,0);
 assert.match(srv.calls.find(c=>c.method==='POST').body.content,/too big or damaged/);
 assert.equal(JSON.parse(s.m.get('triage:'+srv.thread.id)).tries,0);
 // the marker is written before reading
 const s2=state();s2.m.set('triage:since',String(T0-HOUR()));
 const seen=[];const load=async(u,i)=>{if(String(u).includes('cdn.discordapp.com'))seen.push(s2.m.get('triage:'+srv.thread.id));return srv.load(u,i);};
 await bugTriage(env,{load,state:s2,now:T0});
 assert.equal(JSON.parse(seen[0]).tries,1);
});

test('network setup exit codes from the poster\'s words or logs; only the digit is used',()=>{
 const hit=(post,text='')=>matchSignatures(facts(text?[{name:'x.log',text}]:[],post));
 const a=hit('The launcher said i got error code 3 during server setup. where can i go?');
 assert.deepEqual(a.map(s=>s.id),['net-setup-code']);
 const msg=a[0].text(facts([],'error code 3 during server setup'));
 assert.match(msg,/code 3: one step failed/);assert.match(msg,/two red lines/);
 const one=hit('','The network setup ended with exit code 1')[0].text(facts([{name:'x.log',text:'The network setup ended with exit code 1'}]));
 assert.match(one,/administrator, or PowerShell could not start/);assert.match(one,/screenshot of the setup window/);assert.doesNotMatch(one,/red lines/);
 assert.deepEqual(hit('exit code 7 during network setup'),[]);
 assert.deepEqual(hit('error code 3 in the game'),[]);
});

test('setup codes 2 and 4 never ask for red lines; the poster\'s code beats an old one in a log',()=>{
 for(const n of [2,4]){
  const f=facts([],`The network setup ended with exit code ${n}`),t=matchSignatures(f)[0].text(f);
  assert.match(t,/screenshot of the setup window/);assert.doesNotMatch(t,/red lines/);
 }
 assert.match(matchSignatures(facts([],'exit code 2 network setup'))[0].text(facts([],'exit code 2 network setup')),/Restart your PC first/);
 const f=facts([{name:'old.log',text:'The network setup ended with exit code 1'}],'i got error code 3 during server setup');
 assert.match(matchSignatures(f)[0].text(f),/code 3: one step failed/);
});

test('weasel: each end word gets its own line from the latest session only; general weasel otherwise',()=>{
 const ev=t=>[{name:'destiny-launcher-events.log',dir:'launcher',text:t}];
 for(const w of ['staff-ended','replaced','key-refused','servers-full','ended']){
  const hits=matchSignatures(facts(ev(`17:00 Play pressed\n17:03 the servers ended the session: ${w}`),'weasel'));
  assert.deepEqual(hits.map(s=>s.id),['session-ended-'+w],w);
  assert.match(hits[0].text,/weasel/);assert.doesNotMatch(hits[0].text,/hosted/);
 }
 assert.equal(SIGNATURES.find(s=>s.id==='session-ended-key-refused').staff,true);
 // an old staff end before a newer Play pressed explains nothing
 assert.deepEqual(matchSignatures(facts(ev('16:00 Play pressed\n16:05 the servers ended the session: staff-ended\n17:00 Play pressed\n17:01 window closed'))),[]);
 // no Play pressed line: the whole file counts
 assert.deepEqual(matchSignatures(facts(ev('the servers ended the session: replaced'))).map(s=>s.id),['session-ended-replaced']);
 assert.deepEqual(matchSignatures(facts([],'Error code WEASEL after a while')).map(s=>s.id),['weasel']);
 assert.deepEqual(matchSignatures(facts([],'weaselly words')).map(s=>s.id),[]);
 assert.match(matchSignatures(facts([],'weasel'))[0].text,/our servers/);
});

test('0.1.6: emulator-exit line 2, boot-refused, sku_config setup row, setup log, known issues',()=>{
 const ex=l2=>[{name:'emulator-exit.log',dir:'run',text:'started 2026-12-07T17:00:00Z pid=42\n'+(l2||'')}];
 const id=f=>matchSignatures(f).map(s=>s.id);
 const d=facts(ex('exited 2026-12-07T17:00:06Z pid=42 after=6s code=-1073741795 hex=0xC000001D window=yes meaning=illegal instruction'));
 assert.deepEqual(id(d),['emulator-exit-1d']);assert.match(matchSignatures(d)[0].text(d),/6 s after the start \(code 0xC000001D\)/);
 const late=facts(ex('exited 2026-12-07T17:30:00Z pid=42 after=1800s code=-1073741795 hex=0xC000001D window=yes meaning=-'));
 const lt=matchSignatures(late)[0].text(late);assert.match(lt,/1800 s after the start/);assert.doesNotMatch(lt,/sku_config/);
 const o=facts(ex('exited 2026-12-07T17:00:06Z pid=42 after=60s code=-1073741819 hex=0xc0000005 window=no meaning=<@1> evil'));
 assert.deepEqual(id(o),['emulator-exit']);const t=matchSignatures(o)[0].text(o);
 assert.match(t,/0xC0000005 before the game window opened/);assert.doesNotMatch(t,/evil|<@/);
 assert.deepEqual(id(facts(ex())),[],'no line 2 after a normal close is not a crash');
 assert.deepEqual(id(facts(ex('exited 2026-12-07T17:00:06Z pid=42 after=60s code=0 hex=0x00000000 window=yes meaning=-'))),[]);
 assert.deepEqual(id(facts(ex('exited x pid=42 after=6s code=? hex=? window=no meaning=-'))),[]);
 assert.deepEqual(id(facts([{name:'boot-refused.txt',dir:'run',text:"The game's emulator ended before ..."}])),['boot-refused']);
 // the sku_config setup warning (and the in-game line) hide the exit rows
 const sku=facts([{name:'report.txt',dir:'',text:'setup checks (11 of 12 passed):\n  warn sku_config: changed\n'},...ex('exited x pid=1 after=6s code=1 hex=0xC000001D window=yes meaning=-')]);
 assert.deepEqual(id(sku),['sku-signature']);
 assert.deepEqual(id(facts([{name:'report.txt',dir:'',text:'  ok   sku_config: fine\n'}])),[]);
 // setup code 3 with the setup log attached: no ask for the red lines
 const net=facts([{name:'d1-lab-net.log',dir:'setup',text:'x'}],'error code 3 during network setup');
 const nt=matchSignatures(net)[0].text(net);assert.match(nt,/includes the setup log/);assert.doesNotMatch(nt,/red lines/);
 assert.deepEqual(id(facts([],'the game crashed in the room with the big fans')),['known-fan-corridor']);
 assert.deepEqual(id(facts([],'Every patrol from the Director loads the Moon')),['known-moon-map']);
 assert.deepEqual(id(facts([],'I am a big fan of this project')),[]);
});

test('0.1.6: boot-refused busy ports — only the listed ports, only the numbers',()=>{
 const br=t=>facts([{name:'boot-refused.txt',dir:'run',text:t}]);
 const id=f=>matchSignatures(f).map(s=>s.id);
 const one=br('Refusing: server ports already in use: 127.0.0.1:8080\r\n');
 assert.deepEqual(id(one),['ports-busy']);const t=matchSignatures(one)[0].text(one);
 assert.match(t,/using port 8080, so/);assert.match(t,/that port number/);assert.doesNotMatch(t,/127\.0\.0\.1/);
 const many=br('Refusing: server ports already in use: 0.0.0.0:80 [::]:443 127.0.0.1:80');
 assert.match(matchSignatures(many)[0].text(many),/ports 80, 443, so/);
 assert.deepEqual(id(br('Refusing: server ports already in use: 127.0.0.1:9999')),[]);
 const tail=br('Refusing: server ports already in use: 127.0.0.1:4110 127.0.0.1:31315 (<@1> evil.exe) Close it.');
 assert.deepEqual(id(tail),['ports-busy']);const tt=matchSignatures(tail)[0].text(tail);assert.match(tt,/ports 4110, 31315, so/);assert.doesNotMatch(tt,/evil|<@/);
 assert.deepEqual(id(br('Refusing: server ports already in use: 127.0.0.1:8080 127.0.0.1:9999 (x)')),[]);
 assert.deepEqual(id(br('Refusing: server ports already in use: (x) 127.0.0.1:8080')),[]);
 assert.deepEqual(id(br('Refusing: something else')),[]);
});
