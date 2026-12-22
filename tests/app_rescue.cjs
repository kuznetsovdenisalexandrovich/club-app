const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const first=html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
function setup({signed=true,fetchFailure=false,hidden=false,vk=false,legacy=false,reply=null,diagReply=null,storage=null,ackReply=null,ackToken=false}={}){
 const timers=new Map(),events={},docEvents={},calls=[],nodes=[],diagCalls=[],ackCalls=[];let id=0;
 const create=tag=>({tag,style:{},children:[],textContent:'',setAttribute(){},appendChild(n){this.children.push(n);return n;},remove(){this.removed=true;}});
 const root=create('html'),body=create('body');
 const d={body,documentElement:root,hidden:hidden,createElement:tag=>{const n=create(tag);nodes.push(n);return n;},addEventListener:(e,f)=>docEvents[e]=f};
 const w={location:{hash:signed?'#tgWebAppData='+encodeURIComponent('auth_date=1&user=%7B%22id%22%3A123%7D&start_param=film'):'',search:'?startapp=film',reload(){}},
  crypto:{randomUUID:()=> '12345678-abcd-1234-abcd-123456789abc'},
  fetch:async(url,opts)=>{if(url.endsWith('/app-rescue-ack')){ackCalls.push({url,opts,data:JSON.parse(opts.body)});return ackReply?ackReply():{ok:true,json:async()=>({status:'recorded'})};}if(url.endsWith('/health')||url==='https://kuznetsovdenisalexandrovich-club-bot-9e57.twc1.net/')return {ok:true,json:async()=>({service:'club-bot',role:'main',db_ok:true})};if(fetchFailure)throw Error('offline');const data=JSON.parse(opts.body);if(url.endsWith('/diagnostics')){diagCalls.push(data);return diagReply?diagReply(data):{ok:true,json:async()=>({status:'recorded',stored:data.records.length,discarded:0})};}calls.push(data);if(reply)return reply(data);if(legacy&&('stage_ms' in data||data.marks.includes('html')))return {ok:false,status:422};return {ok:true,json:async()=>({ack_token:ackToken?'a'.repeat(40)+'.'+'b'.repeat(64):'',status:data.event==='failed'?'sent':'boot',kind:'video',bot_url:'https://t.me/youselllikeagod_bot?start=apprescue_abcdefghijklmnopqrstuvwx'})};},
  addEventListener:(e,f)=>events[e]=f};
 if(storage)w.localStorage=storage;
 if(vk){w.location.hash='#film';w.location.search='?vk_user_id=123&sign=synthetic&vk_ref=other';}
 Object.assign(w,{window:w,document:d,URL,AbortController,URLSearchParams,Promise,Math,location:w.location,setTimeout:(f,ms)=>{timers.set(++id,{f,ms});return id;},clearTimeout:id=>timers.delete(id)});
 vm.createContext(w);vm.runInContext(first,w);
 return {w,d,calls,diagCalls,ackCalls,nodes,timers,events,docEvents,async deadline(){const t=[...timers.values()].find(t=>t.ms===35000);assert(t);t.f();await flush();}};
}
async function flush(){for(let i=0;i<40;i++)await Promise.resolve();}
test('rescue is inline and runs before dependencies',()=>{assert.match(first,/APP_RESCUE_V1/);assert(html.indexOf('APP_RESCUE_V1')<html.indexOf('/* Inline critical card defaults;'));});
test('blank page without SDK or main code raises independent banner and requests delivery',async()=>{
 const s=setup();await s.deadline();assert(s.calls.some(x=>x.event==='failed'));assert(s.nodes.some(x=>x.id==='club-app-rescue'));
 assert(s.nodes.some(x=>x.textContent==='Видео уже отправлено в бота.'));assert(s.nodes.some(x=>x.textContent==='Перезагрузить'));
});
test('successful settings profile and render cancel both watchdogs',async()=>{
 const s=setup();['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();
 assert(s.calls.some(x=>x.event==='ready'));assert(![...s.timers.values()].some(x=>x.ms===35000));assert(!s.nodes.some(x=>x.id==='club-app-rescue'));
});
test('one successful request does not hide a broken shell',async()=>{const s=setup();s.w.ClubAppRescue.mark('settings');await s.deadline();assert(s.nodes.some(x=>x.id==='club-app-rescue'));});
test('offline state never claims delivery or support notification',async()=>{const s=setup({fetchFailure:true});await s.deadline();assert(!s.nodes.some(x=>x.textContent.includes('уже отправлено')));assert(s.nodes.some(x=>x.textContent.includes('Сервис сейчас не отвечает')));});
test('unsigned browser still has retry and bot but never invents a recipient',async()=>{const s=setup({signed:false});await s.deadline();assert.equal(s.calls.length,0);assert(s.nodes.some(x=>x.textContent==='Перейти в бота'));});
test('changed material gets a fresh attempt and preserves target',async()=>{const s=setup();await flush();s.w.ClubAppRescue.target('ig_new_video');s.w.ClubAppRescue.fail('content_error');await flush();const call=s.calls.find(x=>x.event==='failed');assert.equal(call.target,'ig_new_video');assert.notEqual(call.attempt,s.calls[0].attempt);});
test('backgrounding cancels silence timer',async()=>{const s=setup();s.d.hidden=true;s.docEvents.visibilitychange();await flush();assert(s.calls.some(x=>x.event==='closed'));assert(![...s.timers.values()].some(x=>x.ms===35000));});

test('healthy guest login is not a failure',async()=>{const s=setup();['settings','guest','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();assert(s.calls.some(x=>x.event==='ready'));assert(![...s.timers.values()].some(x=>x.ms===35000));});

test('visible permission gate cancels startup watchdog without demanding API data',async()=>{const s=setup();s.w.ClubAppRescue.mark('gate');await flush();assert(s.calls.some(x=>x.event==='ready'));assert(![...s.timers.values()].some(x=>x.ms===35000));});
test('actual video frame proves useful content loaded',async()=>{const s=setup();s.w.ClubAppRescue.mark('content');await flush();assert(s.calls.some(x=>x.event==='ready'));assert(![...s.timers.values()].some(x=>x.ms===35000));});
test('initially hidden page never arms server or client watchdog',async()=>{const s=setup({hidden:true});await flush();assert.equal(s.calls.length,0);assert(![...s.timers.values()].some(x=>x.ms===35000));});
test('failure includes observed startup stages',async()=>{const s=setup();s.w.ClubAppRescue.mark('rendered');await s.deadline();assert(s.calls.find(x=>x.event==='failed').marks.includes('rendered'));});
test('player diagnostics retain signed identity independently of delivery ownership',()=>{assert(!html.includes("ClubAppRescue.accepted?'':ivIdent()"));assert(html.includes('()=>ivIdent().tg_init,()=>!!(window.ClubAppRescue'));});
test('late useful startup removes emergency UI and stops polling',async()=>{
 const s=setup();await s.deadline();const panel=s.nodes.find(n=>n.id==='club-app-rescue');assert(panel&&!panel.removed);
 ['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();assert(panel.removed);assert(s.calls.some(x=>x.event==='ready'));
});
test('profile refresh cannot dismiss content failure; actual frame can',async()=>{
 const s=setup();['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));s.w.ClubAppRescue.fail('content_error');await flush();
 const panel=s.nodes.find(n=>n.id==='club-app-rescue');s.w.ClubAppRescue.mark('profile');assert(!panel.removed);s.w.ClubAppRescue.mark('content');await flush();assert(panel.removed);
});
test('player distinguishes failed source with remaining fallback from final failure',()=>{
 const calls=[],reports=[];const ctx={window:{clubPlayerDiagnostics:()=>event=>reports.push(event),ClubAppRescue:{}},ClubAppRescue:{mark:x=>calls.push('mark:'+x),fail:x=>calls.push('fail:'+x)},API_URL:'',APP_BUILD:'v586',ivIdent:()=>({tg_init:'signed'})};
 const start=html.indexOf('function filmDiagnostics('),end=html.indexOf('// Failure reporting',start);vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);
 const recovering=ctx.filmDiagnostics('film',()=>true);recovering({event:'manifest_error'});assert.equal(calls.length,0);assert.equal(reports.length,1);
 const final=ctx.filmDiagnostics('bonus');final({event:'unavailable'});assert(calls.includes('fail:content_error'));final({event:'recovered'});assert(calls.includes('mark:content'));
});

test('VK startup preserves material and offers local bot without Telegram identity',async()=>{
 const s=setup({vk:true});await s.deadline();assert(s.calls.length>0);assert(s.calls.every(x=>x.platform==='vk'&&x.launch.includes('vk_user_id=123')));assert(s.calls.every(x=>x.target==='film'));
 const link=s.nodes.find(n=>n.textContent==='Перейти в бота');assert(link.href.startsWith('https://vk.me/club232119632'));
});

test('partial startup sends bounded stages without premature ready',async()=>{
 const s=setup();s.w.ClubAppRescue.mark('sdk');s.w.ClubAppRescue.mark('main');const progress=[...s.timers.values()].find(t=>t.ms===1000);assert(progress);progress.f();await flush();const partial=s.calls.find(c=>c.event==='status');assert(partial);assert(partial.marks.includes('html'));assert(partial.marks.includes('sdk'));assert(partial.stage_ms.main>=0);assert(!s.calls.some(c=>c.event==='ready'));
 ['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();assert(s.calls.some(c=>c.event==='ready'));
});
test('JS error is evidence without declaring useful screen failure',async()=>{
 const s=setup();s.events.error();[...s.timers.values()].find(t=>t.ms===1000).f();await flush();assert(s.calls.some(c=>c.event==='status'&&c.marks.includes('scriptError')));assert(!s.calls.some(c=>c.event==='failed'));
});

test('server rollback preserves rescue by retrying old schema once with the same identity and sequence',async()=>{
 const s=setup({legacy:true});await flush();assert.equal(s.calls.length,2);assert.equal(s.calls[0].seq,s.calls[1].seq);assert.equal(s.calls[0].launch,s.calls[1].launch);assert(!('stage_ms' in s.calls[1]));assert(!s.calls[1].marks.includes('html'));await s.deadline();assert(s.calls.some(c=>c.event==='failed'));assert(s.calls.slice(1).every(c=>!('stage_ms' in c)));
});

test('ready retries transient rejection with identical packet and then stops',async()=>{
 let rejected=true;
 const s=setup({reply:data=>data.event==='ready'&&rejected?{ok:false,status:503}:{ok:true,status:200,json:async()=>({status:data.event})}});
 ['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();
 const retry=[...s.timers.values()].find(t=>t.ms===1250);assert(retry,'A transiently lost ready must be retried');rejected=false;retry.f();await flush();
 const packets=s.calls.filter(x=>x.event==='ready');assert.equal(packets.length,2);assert.deepEqual(packets[0],packets[1]);assert(![...s.timers.values()].some(t=>t.ms===3000));
});
test('terminal retries are bounded and cannot revive an older page state',async()=>{
 const s=setup({reply:data=>data.event==='ready'?{ok:false,status:503}:{ok:true,status:200,json:async()=>({status:data.event})}});
 ['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();
 const first=[...s.timers.values()].find(t=>t.ms===1250);assert(first);first.f();await flush();const last=[...s.timers.values()].find(t=>t.ms===3000);assert(last);last.f();await flush();assert.equal(s.calls.filter(x=>x.event==='ready').length,3);
 const stale=setup({reply:data=>data.event==='ready'?{ok:false,status:503}:{ok:true,status:200,json:async()=>({status:data.event})}});
 ['settings','profile','rendered'].forEach(x=>stale.w.ClubAppRescue.mark(x));await flush();const pending=[...stale.timers.values()].find(t=>t.ms===1250);assert(pending);stale.events.pagehide();await flush();pending.f();await flush();assert.equal(stale.calls.filter(x=>x.event==='ready').length,1);
});
test('authorization failures and material-delivery requests are never automatically retried',async()=>{
 const s=setup({reply:()=>({ok:false,status:401})});['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();assert(![...s.timers.values()].some(t=>t.ms===1250));
 const f=setup({reply:()=>({ok:false,status:503})});await f.deadline();assert.equal(f.calls.filter(x=>x.event==='failed').length,1);assert(![...f.timers.values()].some(t=>t.ms===1250));
});

test('network loss retries closed and later stage marks cannot mutate a ready retry',async()=>{
 let reject=true;
 const s=setup({reply:data=>{if(data.event==='closed'&&reject)throw Error('network lost');return {ok:true,status:200,json:async()=>({status:data.event})};}});
 s.events.pagehide();await flush();const retry=[...s.timers.values()].find(t=>t.ms===1250);assert(retry);reject=false;retry.f();await flush();
 const closed=s.calls.filter(x=>x.event==='closed');assert.equal(closed.length,2);assert.deepEqual(closed[0],closed[1]);
 const r=setup({reply:data=>data.event==='ready'?{ok:false,status:503}:{ok:true,status:200,json:async()=>({status:data.event})}});
 r.w.ClubAppRescue.mark('gate');await flush();const pending=[...r.timers.values()].find(t=>t.ms===1250);assert(pending);r.w.ClubAppRescue.mark('profile');pending.f();await flush();const ready=r.calls.filter(x=>x.event==='ready');assert.deepEqual(ready[0],ready[1]);assert(!('profile' in ready[1].stage_ms));
});
test('switching target discards old ready retry',async()=>{
 const s=setup({reply:data=>data.event==='ready'?{ok:false,status:503}:{ok:true,status:200,json:async()=>({status:data.event})}});
 s.w.ClubAppRescue.mark('gate');await flush();const old=s.calls.find(x=>x.event==='ready');const pending=[...s.timers.values()].find(t=>t.ms===1250);assert(pending);
 s.w.ClubAppRescue.target('meeting_31');await flush();pending.f();await flush();assert.equal(s.calls.filter(x=>x.event==='ready'&&x.attempt===old.attempt).length,1);assert(s.calls.some(x=>x.event==='ready'&&x.target==='meeting_31'));
});

function memoryStorage(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
function fireTimer(s,ms){const entry=[...s.timers].find(([id,t])=>t.ms===ms);assert(entry,'timer '+ms);s.timers.delete(entry[0]);entry[1].f();}
const diagKey='club_rescue_transport_v1';
test('transport captures only bounded facts, reports503 then success without replaying delivery',async()=>{
 const storage=memoryStorage();let rejected=true;
 const s=setup({storage,reply:data=>data.event==='ready'&&rejected?{ok:false,status:503,headers:{get:()=> 'maintenance_busy'}}:{ok:true,status:200,json:async()=>({status:data.event})}});
 s.w.ClubAppRescue.mark('gate');await flush();
 let records=JSON.parse(storage.getItem(diagKey));assert.equal(records[0].http,503);assert.equal(records[0].reason,'maintenance_busy');assert(!JSON.stringify(records).includes('auth_date'));assert(!JSON.stringify(records).includes('launch'));
 rejected=false;fireTimer(s,1250);await flush();fireTimer(s,250);await flush();assert.equal(s.diagCalls.length,1);assert.deepEqual(s.diagCalls[0].records.map(r=>r.http),[503,200]);assert.equal(storage.getItem(diagKey),null);assert(!s.calls.some(r=>r.event==='failed'));
});
test('network failure survives reload; failed telemetry stays queued without loops',async()=>{
 const storage=memoryStorage();const s=setup({storage,reply:data=>{if(data.event==='ready')throw Error('SECRET NETWORK DETAIL');return {ok:true,status:200,json:async()=>({status:data.event})};}});
 s.w.ClubAppRescue.mark('gate');await flush();assert.equal(JSON.parse(storage.getItem(diagKey))[0].outcome,'network');assert(!storage.getItem(diagKey).includes('SECRET'));
 const next=setup({storage,diagReply:()=>({ok:false,status:503})});await flush();fireTimer(next,250);await flush();assert.equal(next.diagCalls.length,1);assert(storage.getItem(diagKey));assert(![...next.timers.values()].some(t=>t.ms===250));
 const recovered=setup({storage});await flush();fireTimer(recovered,250);await flush();assert.equal(recovered.diagCalls[0].records.length,1);assert.equal(storage.getItem(diagKey),null);
});
test('storage failures do not prevent ready; queue is capped and expired evidence is dropped',async()=>{
 const broken={getItem(){throw Error('denied')},setItem(){throw Error('quota')},removeItem(){throw Error('denied')}};const s=setup({storage:broken});s.w.ClubAppRescue.mark('gate');await flush();assert(s.calls.some(r=>r.event==='ready'));
 const storage=memoryStorage(),many=setup({storage});for(let i=0;i<20;i++){many.events.pagehide();await flush();}const records=JSON.parse(storage.getItem(diagKey));assert.equal(records.length,12);
 storage.setItem(diagKey,JSON.stringify([{...records[0],at:Date.now()-86400001,secret:'untrusted'}, {...records[1],secret:'untrusted'}]));const clean=setup({storage});await flush();fireTimer(clean,250);await flush();assert.equal(clean.diagCalls[0].records.length,1);assert(!JSON.stringify(clean.diagCalls[0]).includes('untrusted'));
});

test('first frame after ready reaches server exactly once without rearming rescue',async()=>{
 const s=setup();['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();
 const before=s.calls.length;s.w.ClubAppRescue.mark('content');await flush();s.w.ClubAppRescue.mark('content');await flush();
 assert.equal(s.calls.length,before+1);assert.equal(s.calls.at(-1).event,'ready');assert(s.calls.at(-1).marks.includes('content'));
 assert(![...s.timers.values()].some(t=>t.ms===35000));assert(!s.calls.some(c=>c.event==='failed'));
});

test('content snapshot retains terminal retry after a lost shell-ready',async()=>{
 let reject=true;const s=setup({reply:data=>data.event==='ready'&&reject?{ok:false,status:503}:{ok:true,status:200,json:async()=>({status:data.event})}});
 ['settings','profile','rendered'].forEach(x=>s.w.ClubAppRescue.mark(x));await flush();
 s.w.ClubAppRescue.mark('content');await flush();reject=false;
 for(const t of [...s.timers.values()].filter(t=>t.ms===1250))t.f();await flush();
 assert.equal(s.calls.at(-1).event,'ready');assert(s.calls.at(-1).marks.includes('content'));
});

const ackCapability='a'.repeat(40)+'.'+'b'.repeat(64);
function tokenReply(data){return {ok:true,status:200,json:async()=>({status:data.event,ack_token:ackCapability})};}
test('lost ready uses independent opaque route, never forwards launch or delivery',async()=>{
 const s=setup({reply:d=>{if(d.event==='ready')throw Error('blocked');return tokenReply(d);}});await flush();
 s.w.ClubAppRescue.mark('gate');await flush();assert.equal(s.ackCalls.length,1);
 assert.deepEqual(Object.keys(s.ackCalls[0].data).sort(),['event','seq','token']);
 assert.equal(s.ackCalls[0].data.event,'ready');assert.equal(s.ackCalls[0].opts.credentials,'omit');
 assert.equal(s.ackCalls[0].opts.keepalive,true);assert.match(s.ackCalls[0].opts.headers['Content-Type'],/^text\/plain/);
 assert(!JSON.stringify(s.ackCalls).includes('auth_date'));
 fireTimer(s,1250);await flush();assert.equal(s.ackCalls.length,1);
});
test('healthy ready adds no relay request; closed uses both before WebView disappears',async()=>{
 const s=setup({ackToken:true});await flush();s.w.ClubAppRescue.mark('gate');await flush();
 assert.equal(s.ackCalls.length,0);s.events.pagehide();assert.equal(s.ackCalls.length,1);await flush();
 assert(s.calls.some(d=>d.event==='closed'));assert.equal(s.ackCalls[0].data.event,'closed');
});
test('slow main ready is hedged without waiting for its eight second timeout',async()=>{
 const s=setup({reply:d=>d.event==='ready'?new Promise(()=>{}):tokenReply(d)});await flush();
 s.w.ClubAppRescue.mark('gate');fireTimer(s,1500);await flush();assert.equal(s.ackCalls.length,1);
});
test('late boot receipt releases pending closed, but never a superseded target',async()=>{
 let resolve;const s=setup({reply:d=>d.event==='boot'?new Promise(r=>resolve=()=>r(tokenReply(d))):new Promise(()=>{})});
 await flush();s.events.pagehide();assert.equal(s.ackCalls.length,0);resolve();await flush();assert.equal(s.ackCalls.length,1);
 const t=setup({ackToken:true});await flush();t.w.ClubAppRescue.target('meeting_123');t.events.pagehide();
 assert.equal(t.ackCalls.length,1);await flush();assert.equal(t.ackCalls.length,2);
});
test('no token, unsigned, failed and authorization rejection never use relay',async()=>{
 const s=setup({reply:d=>d.event==='ready'?{ok:false,status:401}:tokenReply(d)});await flush();s.w.ClubAppRescue.mark('gate');await flush();assert.equal(s.ackCalls.length,0);
 const f=setup({ackToken:true});await flush();await f.deadline();assert.equal(f.ackCalls.length,0);
 const u=setup({signed:false,ackToken:true});u.events.pagehide();await flush();assert.equal(u.ackCalls.length,0);
});
test('relay unavailable cannot create a loop or claim a film send',async()=>{
 const s=setup({ackToken:true,ackReply:()=>{throw Error('relay offline')}});await flush();
 for(let i=0;i<20;i++){s.events.pagehide();await flush();}
 assert.equal(s.ackCalls.length,8);assert(!s.nodes.some(n=>n.textContent.includes('уже отправлено')));
});
test('reading the installation guide ends startup without claiming a profile or delivery',async()=>{
 const s=setup({signed:false}),els={};
 const el=id=>els[id]??={style:{},textContent:''};
 s.d.getElementById=el;
 s.d.documentElement.dataset={theme:'light'};
 Object.assign(s.w,{navigator:{userAgent:'iPhone Safari'},ClubTheme:{hold(){}},iosSafariDevice:()=>true,safariRelease:()=>[27,0],
  needsAndroidChrome:()=>false,isIosSafari:()=>true,renderSafariSteps:e=>{e.textContent='Safari'},hideSplash:()=>s.w.ClubAppRescue.mark('rendered')});
 const guide=html.slice(html.indexOf('function showInstallGuide(){')).split('\n}')[0]+'\n}';
 vm.runInContext(guide+';showInstallGuide()',s.w);
 assert.equal(el('web-add-home-screen-screen').style.display,'flex');
 assert.equal(el('web-add-home-screen-steps').style.display,'block');
 for(const hidden of [true,false]){
  s.d.hidden=hidden;s.docEvents.visibilitychange();
 }
 await flush();
 assert(![...s.timers.values()].some(t=>t.ms===35000));
 assert(!s.calls.some(c=>c.event==='failed'));
});
test('home film and reload identify the film for rescue after consent, preserving campaign links',async()=>{
 const code=html.slice(html.indexOf('function startFunnelFilm(){'),html.indexOf('function startBoomstreamFilm('));
 for(const initial of ['', 'film_ig_film']){
  const s=setup();
  const rescue=s.w.ClubAppRescue;
  rescue.target(initial);
  let allowed=false;
  Object.assign(s.w,{appSettings:{film_delivery_native:false},ensureClubFilmConsent:()=>allowed,startBoomstreamFilm:()=>{}});
  vm.runInContext(code,s.w);
  s.w.startFunnelFilm();
  assert.equal(s.w.__leadMaterialBoot.code,initial);
  allowed=true;
  s.w.startFunnelFilm();
  const attempt=s.w.__leadMaterialBoot.attempt;
  s.w.startFunnelFilm();
  assert.equal(s.w.__leadMaterialBoot.attempt,attempt);
  await flush();
  rescue.fail('content_error');
  await flush();
  const failure=s.calls.find(x=>x.event==='failed');
  assert.equal(failure.target,initial||'film');
 }
});
test('the startup watchdog ignores an injected extension without hiding a real failure',async()=>{
 for(const app of [false,true]){
  const s=setup();s.w.ClubAppRescue.mark('sdk');
  s.events.unhandledrejection({reason:{stack:'Error: connection\n    at connect (chrome-extension://fixture/inpage.js:9:1)'}});
  if(app)s.events.error({filename:'index.html',error:{stack:'Error: app\n at start (index.html:1:2)'}});
  [...s.timers.values()].find(t=>t.ms===1000).f();await flush();
  const status=s.calls.find(c=>c.event==='status');assert(status);
  assert.equal(status.marks.includes('scriptError'),app);
  await s.deadline();assert(s.calls.some(c=>c.event==='failed'));
 }
});

test('the bootstrap, theme and embedded SDK do not require optional chaining or optional catch binding',()=>{
 const theme=html.match(/<script id="club-theme-controller">([\s\S]*?)<\/script>/)[1];
 const boom=html.match(/<script data-club-bundle="boomstream-sdk.js">([\s\S]*?)<\/script>/)[1];
 for(const src of [first,theme,boom]){
  assert.doesNotMatch(src,/\?\.|\?\?|catch\s*\{/);
 }
 assert(!first.includes('...options')&&!first.includes('...ticket'));
});
