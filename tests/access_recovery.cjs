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

test('only an explicit assistant entry keeps the first web visit in chat instead of starting the default film',async()=>{
 for(const route of ['ai','','film','film_ig_film']){
  const {c,calls}=fixture();
  Object.assign(c,{telegramId:null,appStartParam:()=>route,savedSessionToken:()=>'',freshGuestDebug:false,
    fetch:async()=>({ok:false,status:401}),funnelStage:()=> 'new'});
  await c.proceedToWebLogin();
  assert.deepEqual(calls.filter(x=>['demo','film','start'].includes(x)),[route==='ai'?'demo':'film']);
 }
});
