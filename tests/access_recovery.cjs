const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const gates=html.slice(html.indexOf('let accessRecoverySerial='),html.indexOf('function openDemoEntryPopup('));
const login=html.slice(html.indexOf('async function proceedToWebLogin('),html.indexOf('let addHomeThemeBefore ='));
const profile=html.slice(html.indexOf('async function loadProfile()'),html.indexOf('/* ══ НЕУДАЧНОЕ СПИСАНИЕ'));
function fixture(){
 const nodes={},calls=[];
 const c={AbortController,setTimeout,clearTimeout,telegramId:77,financeProfile:null,chargeFailInfo:{},cardChangeOffer:null,isMember:false,isPaused:false,appDemoMode:false,window:{scrollTo(){}},API_URL:'https://fixture',
 document:{getElementById:id=>nodes[id]||(nodes[id]={hidden:false,style:{},textContent:'',appendChild(){},classList:{values:new Set(),add(k){this.values.add(k)},remove(k){this.values.delete(k)},contains(k){return this.values.has(k)}}}),createElement:()=>({})},
 currentPlatform:()=> 'tg',track:(...v)=>calls.push(v),openPauseSheet:()=>calls.push('pause'),exitDemoToLogin:()=>calls.push('login'),
 loadProfile:async()=>{},hideSplash:()=>calls.push('splash'),webLinkLogin:async()=>false,savedSessionToken:()=> 'saved',sessionHeaders:()=>({'X-Session-Token':'saved'}),rememberSessionToken:()=>calls.push('remember'),forgetSessionToken:()=>calls.push('forget'),
 isStandaloneWebApp:()=>false,startApp:()=>calls.push('start'),loadAppSettings:async()=>{},funnelSuppressed:false,appStartParam:()=>'',funnelStage:()=> 'done',enterDemoMode:()=>calls.push('demo'),showFunnelScreen:()=>calls.push('film'),renderLoginStage:()=>calls.push('login'),hasVisibleText:()=>false};
 vm.createContext(c);vm.runInContext(gates+login,c);
 return {c,nodes,calls,open:id=>!!nodes[id]?.classList.contains('open')};
}
const settle=()=>new Promise(r=>setImmediate(r));
test('slow member profile cannot open purchase, and a late success confirms access',async()=>{
 const x=fixture();let done;x.c.loadProfile=()=>new Promise(r=>done=r);x.c.openPaywall();
 assert(!x.open('access-recovery-overlay'));assert(!x.open('paywall-overlay'));
 x.c.financeProfile={id:'77',found:true,member:true};x.c.isMember=true;done();await settle();
 assert(!x.open('access-recovery-overlay'));assert(!x.open('paywall-overlay'));
});
test('failed profile keeps an explicit retry and never sells a second subscription',async()=>{
 const x=fixture();x.c.loadProfile=async()=>{throw Error('offline')};x.c.openPaywall();await settle();
 assert(x.open('access-recovery-overlay'));assert(!x.open('paywall-overlay'));
 x.c.loadProfile=async()=>{x.c.financeProfile={id:'77',found:true,member:true};x.c.isMember=true};await x.c.retryAccessRecovery();assert(!x.open('access-recovery-overlay'));
});
test('close or identity change prevents late recovery from reopening anything',async()=>{
 for(const change of [false,true]){const x=fixture();let done;x.c.loadProfile=()=>new Promise(r=>done=r);x.c.openPaywall();if(change)x.c.telegramId=88;else x.c.closeAccessRecovery();x.c.financeProfile={id:'77',found:true,member:false};done();await settle();assert(!x.open('paywall-overlay'));if(!change)assert(!x.open('access-recovery-overlay'));}
});
test('only confirmed guests see purchase; paused members retain the pause flow',async()=>{
 for(const paused of [false,true]){const x=fixture();x.c.loadProfile=async()=>{x.c.financeProfile={id:'77',found:true,member:paused,paused};x.c.isPaused=paused};x.c.openPaywall();await settle();assert.equal(x.open('paywall-overlay'),!paused);assert.equal(x.calls.includes('pause'),paused);}
 const x=fixture();x.c.telegramId=null;x.c.currentPlatform=()=>'';x.c.openPaywall();assert(x.open('paywall-overlay'));assert.equal(x.nodes['paywall-login'].hidden,false);
});
test('server and network session failures preserve token and cannot enter guest funnel',async()=>{
 for(const response of [()=>Promise.reject(Error('offline')),async()=>({ok:false,status:503})]){const x=fixture();x.c.fetch=response;await x.c.proceedToWebLogin();assert(x.open('access-recovery-overlay'));assert(!x.calls.some(v=>['forget','demo','film','start'].includes(v)));}
});
test('session retry resumes membership; expired saved session opens login instead of film',async()=>{
 for(const status of [200,401]){const x=fixture();x.c.fetch=async()=>({ok:status===200,status,json:async()=>({telegram_id:77})});x.c.openAccessRecovery('session',true);await x.c.retryAccessRecovery();assert(!x.open('access-recovery-overlay'));assert(x.calls.includes(status===200?'start':'login'));assert(!x.calls.includes('demo'));assert(!x.calls.includes('film'));assert.equal(x.calls.includes('forget'),status===401);}
});
test('closing a pending session retry cannot reopen its error',async()=>{
 const x=fixture();let done;x.c.fetch=()=>new Promise(r=>done=r);x.c.openAccessRecovery('session',true);const promise=x.c.retryAccessRecovery();await settle();x.c.dismissAccessRecovery();done({ok:false,status:503});await promise;assert(!x.open('access-recovery-overlay'));assert(!x.calls.includes('login'));
});
test('overlapping profile consumers share one request and render errors cannot erase access',async()=>{
 const x=fixture();let done,reads=0;x.c.apiRequest=async()=>{reads++;return new Promise(r=>done=r)};x.c.profileFailureReports=0;x.c.markProfileReady=()=>{};x.c.profileVisitsStarted=new Set(['77']);
 vm.runInContext(profile,x.c);const a=x.c.loadProfile(),b=x.c.loadProfile();assert.equal(reads,1);done({found:true,is_member:true});await Promise.all([a,b]);assert.equal(x.c.isMember,true);assert.equal(x.c.financeProfile.member,true);assert.equal(reads,1);
});
test('stale profile response cannot change a newly selected identity',async()=>{
 const x=fixture();let done;x.c.apiRequest=()=>new Promise(r=>done=r);x.c.profileFailureReports=0;vm.runInContext(profile,x.c);const promise=x.c.loadProfile();x.c.telegramId=88;done({found:true,is_member:true});await promise;assert.equal(x.c.isMember,false);assert.equal(x.c.financeProfile,null);
});
test('a malformed member flag stays unknown instead of becoming a confirmed guest',async()=>{
 const x=fixture();x.c.apiRequest=async()=>({found:true});x.c.profileFailureReports=0;vm.runInContext(profile,x.c);await x.c.loadProfile();assert.equal(x.c.financeProfile,null);assert.equal(x.calls[0][1],'invalid_response');x.c.openPaywall();await settle();assert(!x.open('paywall-overlay'));
});

test('stalled web session has a deadline and preserves member token on timeout',async()=>{
 const x=fixture();let expire,cleared=false;x.c.setTimeout=(fn,ms)=>{assert.equal(ms,15000);expire=fn;return 1};x.c.clearTimeout=()=>cleared=true;
 x.c.fetch=(_url,o)=>new Promise((resolve,reject)=>o.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError'))));
 const pending=x.c.proceedToWebLogin();await settle();expire();await pending;
 assert(cleared);assert(x.open('access-recovery-overlay'));assert(!x.calls.some(v=>['forget','demo','film','start'].includes(v)));
});

test('dismissed connection bar never repeats on later failures in this page',async()=>{
 const x=fixture();x.c.openAccessRecovery('session',true);assert(x.open('access-recovery-overlay'));x.c.dismissAccessRecovery();
 x.c.openAccessRecovery('session',true);assert(!x.open('access-recovery-overlay'));assert(!x.calls.includes('login'));
});
test('connection bar is not a modal and offers only explicit reload',()=>{
 const markup=html.slice(html.indexOf('<div id="access-recovery-overlay">'),html.indexOf('<!-- ⚠️ ПЕЙВОЛ'));
 assert(markup.includes('onclick="location.reload()"'));assert(!markup.includes('aria-modal'));assert(!markup.includes('sched-popup-overlay'));assert(!markup.includes('Войти заново'));
});

test('direct chat, reminder, digest and lesson links keep their destination on first web visit',async()=>{
 const direct=['ai','later','digest','dg_2026-09','dg_2026-09_u12345678','l_practice','la_practice_99','li_practice_99'];
 for(const route of [...direct,'','li_','dg_','film','film_ig_film']){
  const {c,calls}=fixture();
  Object.assign(c,{telegramId:null,appStartParam:()=>route,savedSessionToken:()=>'',freshGuestDebug:false,
    fetch:async()=>({ok:false,status:401}),funnelStage:()=> 'new'});
  await c.proceedToWebLogin();
  assert.deepEqual(calls.filter(x=>['demo','film','start'].includes(x)),[direct.includes(route)?'demo':'film']);
 }
});

function publicEntry(target,opts={}){
 const x=fixture(),{c,calls}=x;
 let current='home';
 Object.assign(c,{
  telegramId:null,appStartParam:()=>target,kqViewEpoch:1,
  savedSessionToken:()=>opts.saved?'saved':'',setupInstallEntry:()=>false,
  currentPlatform:()=>'',loadUrgentNewsForWebEntry(){},isFinanceEntry:()=>false,
  funnelAlreadySeen:()=>true,showInstallGuide:()=>calls.push('install'),
  waitProfile:opts.wait||(()=>Promise.resolve()),switchView:v=>calls.push(v),
  trackRouteOpen(){},rememberEntrySource(){},gameFromUrl:guest=>calls.push(guest?'guest-game':'member-game'),
  kqCategory:kind=>calls.push(kind),kqOpen:id=>calls.push(id),
  fetch:async()=>({ok:false,status:401}),startApp:()=>{
   calls.push('start');
   vm.runInContext(html.slice(html.indexOf('  if(telegramId && pendingWebClub)'),html.indexOf('  const SPLASH_CAP = 1600;')),c);
  }
 });
 c.document.querySelector=()=>current;
 vm.runInContext(html.slice(html.indexOf('function startWebSession(){'),html.indexOf('function showInstallGuide(){')),c);
 return {...x,navigate:()=>{current='profile'}};
}
test('public quiz links own a guest web entry even after a previous visit, without waiting for a profile',async()=>{
 const id='a'.repeat(32);
 for(const target of ['games_quizzes','kq_'+id]){
  const {c,calls}=publicEntry(target,{wait:()=>assert.fail('no guest profile request')});
  c.startWebSession();await settle();
  assert.deepEqual(calls.filter(v=>v!=='forget'),['demo','games',target===('kq_'+id)?id:'quizzes']);
  await c.resumeWebQuiz();assert.equal(calls.filter(v=>v==='games').length,1);
 }
 for(const target of ['kq_invalid','games_quizzes_extra','']){
  const {c,calls}=publicEntry(target);c.startWebSession();await settle();
  assert.deepEqual(calls,['install']);
 }
});
test('failed auth never opens a guest quiz and session recovery resumes the signed-in route once',async()=>{
 const {c,calls}=publicEntry('games_quizzes');
 c.fetch=async()=>{throw Error('offline')};
 c.startWebSession();await settle();
 assert(!calls.includes('demo')&&!calls.includes('games'));
 c.fetch=async()=>({ok:true,status:200,json:async()=>({telegram_id:77})});
 await c.retryAccessRecovery();await settle();await c.resumeWebQuiz();
 assert.equal(calls.filter(v=>v==='quizzes').length,1);assert(!calls.includes('demo'));
});
test('expired session needs login and a slow profile cannot navigate away from another screen',async()=>{
 let release;
 const {c,calls,navigate}=publicEntry('games_quizzes',{saved:true,wait:()=>new Promise(r=>release=r)});
 c.startWebSession();await settle();assert(calls.includes('login'));assert(!calls.includes('demo'));
 c.telegramId=77;c.startApp();navigate();release();await settle();
 assert(!calls.includes('games'));
});
test('dismissing a failed session leaves a reload action only when the page would be blank',()=>{
 for(const behind of ['', 'app-shell','web-login-screen','funnel-screen','web-add-home-screen-screen']){
   const {c,nodes,open}=fixture();
   if(behind)c.document.getElementById(behind).offsetWidth=320;
   c.openAccessRecovery('session',true);c.dismissAccessRecovery();
   assert(!open('access-recovery-overlay'));
   const bar=nodes['access-recovery-overlay'];
   assert.equal(bar.classList.contains('retry-only'),!behind);
   c.closeAccessRecovery();assert(!bar.classList.contains('retry-only'));
 }
});

test('club and game links resolve once after anonymous web auth without starting the default film',async()=>{
 for(const target of ['club','about','g_test','gs_two_parts_u12345678']){
  const {c,calls}=publicEntry(target);
  c.funnelAlreadySeen=()=>false;c.funnelStage=()=> 'first';
  c.startWebSession();await settle();await c.resumeWebClub();
  assert.deepEqual(calls.filter(v=>v!=='forget'),['demo',target.startsWith('g')?'guest-game':'club-info']);
 }
 for(const target of ['','g_','about_more','club_house','games_other']){
  const {c,calls}=publicEntry(target);
  c.funnelAlreadySeen=()=>false;c.funnelStage=()=> 'first';
  c.startWebSession();await settle();
  assert(calls.includes('film'));assert(!calls.includes('guest-game'));
 }
});
test('club links keep expired and unreachable sessions out of demo and resume once after recovery',async()=>{
 for(const target of ['about','g_test']){
  const {c,calls}=publicEntry(target,{saved:true});
  c.startWebSession();await settle();
  assert(calls.includes('login'));assert(!calls.includes('demo'));
  c.telegramId=77;c.startApp();await settle();await c.resumeWebClub();
  assert.equal(calls.filter(v=>v===(target==='about'?'club-info':'member-game')).length,1);
 }
 const {c,calls}=publicEntry('club');
 c.fetch=async()=>{throw Error('offline')};
 c.startWebSession();await settle();
 assert(!calls.includes('demo')&&!calls.includes('club-info'));
 c.fetch=async()=>({ok:true,status:200,json:async()=>({telegram_id:77})});
 await c.retryAccessRecovery();await settle();await c.resumeWebClub();
 assert.equal(calls.filter(v=>v==='club-info').length,1);assert(!calls.includes('demo'));
});
test('a late membership result updates all club actions and a pending identity cannot open checkout',()=>{
 const {c,nodes,calls}=fixture();
 c.document.querySelector=()=>c.document.getElementById('buy');
 c.openAccessPage=()=>calls.push('access');c.openPaywall=()=>calls.push('recovery');
 vm.runInContext(html.slice(html.indexOf('function refreshClubInfoButtons()'),html.indexOf('function funnelBrowse()'))+
   html.slice(html.indexOf('function clubInfoAccess()'),html.indexOf('let clubGameReturn=')),c);
 const hidden=()=>['buy','club-info-browse','club-info-login'].map(k=>nodes[k].hidden);
 c.clubInfoAccess();assert.deepEqual(calls,['recovery']);
 c.financeProfile={id:'77'};c.refreshClubInfoButtons();assert.deepEqual(hidden(),[false,false,false]);
 c.clubInfoAccess();assert.deepEqual(calls,['recovery','access']);
 c.isMember=true;c.clubInfoAccess();assert.deepEqual(hidden(),[true,true,true]);
 assert.deepEqual(calls,['recovery','access']);
});
test('club back restores the original games list and position only for its owner',()=>{
 const {c,calls}=fixture();
 const el=c.document.getElementById;
 c.document.documentElement={dataset:{gamesCategory:'ai'}};
 el('view-games').classList.add('active');el('gg-list-wrap').offsetWidth=320;
 c.window.scrollY=321;c.window.scrollTo=(x,y)=>calls.push(y);
 c.switchView=(...args)=>calls.push(args);
 vm.runInContext(html.slice(html.indexOf('let clubGameReturn='),html.indexOf('/* ── Ожидание оплаты',html.indexOf('let clubGameReturn='))),c);
 c.openGameClubInfo();c.clubInfoBack();
 assert.deepEqual(calls,[['club-info'],['games','ai-list'],321]);
 c.telegramId=78;c.clubInfoBack();assert.deepEqual(calls.at(-1),['portal']);
});
