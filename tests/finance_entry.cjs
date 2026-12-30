const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('async function openFinanceEntry('),html.indexOf('/* Вход по диплинку `startapp=card`'));
function fixture(){
 const nodes=new Map();const make=()=>({style:{},children:[],textContent:'',classList:{s:new Set(),add(x){this.s.add(x)},remove(x){this.s.delete(x)},contains(x){return this.s.has(x)}},replaceChildren(){this.children=[]},append(...x){this.children.push(...x)}});
 const calls=[];
 const c={financeProfile:null,financeEntrySerial:0,telegramId:123,document:{getElementById(id){if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)},createElement:make},hideSplash(){},waitProfile:async()=>{},loadProfile:async()=>{},loadSubStatus:async()=>calls.push('status'),closeSubManage(){c.financeEntrySerial++;nodes.get('sub-manage-overlay').classList.remove('open')},openCardChange:()=>calls.push('card')};
 vm.createContext(c);vm.runInContext(source,c);return {c,calls,nodes};
}
test('slow profile does not become a paywall after four seconds',async()=>{const {c,calls}=fixture();let finish;c.waitProfile=ms=>{assert.equal(ms,55000);return new Promise(r=>finish=r)};const work=c.openFinanceEntry('card');await Promise.resolve();assert.deepEqual(calls,[]);c.financeProfile={id:'123',member:true};finish();await work;assert.deepEqual(calls,['card']);});
test('unconfirmed and missing identity have no payment action',async()=>{for(const id of [null,123]){const {c,calls,nodes}=fixture();c.telegramId=id;await c.openFinanceEntry('card');assert.deepEqual(calls,[]);assert.match(nodes.get('sub-manage-body').children[0].children[0].textContent,/Повторно оплачивать.*не нужно/);}});
test('confirmed guest or paused member goes to server subscription status',async()=>{for(const profile of [{member:false},{member:true,paused:true}]){const {c,calls}=fixture();c.financeProfile={id:'123',...profile};await c.openFinanceEntry('card');assert.deepEqual(calls,['status']);}});
test('different identity cannot reuse a profile',async()=>{const {c,calls}=fixture();c.financeProfile={id:'999',member:true};await c.openFinanceEntry('card');assert.deepEqual(calls,[]);});
test('closed dialog is not reopened by late profile',async()=>{const {c,calls}=fixture();let finish;c.waitProfile=()=>new Promise(r=>finish=r);const work=c.openFinanceEntry('card');c.closeSubManage();c.financeProfile={id:'123',member:true};finish();await work;assert.deepEqual(calls,[]);});
test('explicit retry reads profile once, never writes subscription',async()=>{const {c,calls}=fixture();let reads=0;c.loadProfile=async()=>{reads++;c.financeProfile={id:'123',member:true}};await c.openFinanceEntry('card',true);assert.equal(reads,1);assert.deepEqual(calls,['card']);});
test('subscription link uses server status and does not start card change',async()=>{const {c,calls}=fixture();c.financeProfile={id:'123',member:true};await c.openFinanceEntry('subscription');assert.deepEqual(calls,['status']);});
test('financial URLs bypass generic guest conversion; unrelated URLs stay unchanged',()=>{assert.match(html,/if \(isFinanceEntry\(param\)\)\{openFinanceEntry\(param\);return true;\}/);assert.match(html,/if \(!route.guests && !isMember\)\{ openPaywall\(\); return; \}/);});

const part=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const offer={plan:'card30',first_amount:1,days:30,recurring_amount:990,terms:'30 дней за 1 ₽'};
function cardFixture(grant){
 const {c,nodes}=fixture(),posts=[],opens=[],confirmations=[];
 const overlay=c.document.getElementById('chargefail-overlay'),body=c.document.getElementById('chargefail-body');
 const title={},button={};
 c.document.querySelector=selector=>selector.endsWith('button')?button:title;
 overlay.querySelector=()=>title;
 body.querySelector=()=>body.innerHTML.includes('data-change-card')?button:null;
 body.firstElementChild={};
 Object.assign(c,{URL,financeProfile:{id:'123',member:true},chargeFailInfo:{},API_URL:'https://test.invalid',track(){},t:x=>x,escapeHtml:String,
   confirm:msg=>{confirmations.push(msg);return true},openUrl:url=>opens.push(url),
   apiRequest:async(url,params)=>{posts.push(JSON.parse(params.body));return c.reply},
   reply:{bot_notified:true,payment_url:'https://test.payform.ru/abc',offer:grant},grant});
 vm.runInContext(part('function isCardMonthOffer(','/* Financial entry must')+
   part('function openCardChange(','function openTgBot(){')+
   part('function closeChargeFail(){','function chargeFailGo(')+'\ncardChangeOffer=grant;',c);
 return {c,posts,opens,confirmations,button,body,nodes};
}
test('exact financial targets and old aliases stay separate from unrelated links',()=>{
 const c={};vm.runInNewContext(part('function isFinanceEntry(','let profileReadyResolve'),c);
 for(const key of ['card30','card990','card','karta','subscription'])assert(c.isFinanceEntry(key));
 for(const key of ['card30_extra','cards','c_17','pay','film'])assert(!c.isFinanceEntry(key));
});
test('gift entry requires the exact grant and never offers standard checkout on rejection',async()=>{
 for(const grant of [null,{...offer,days:3},{...offer,first_amount:990},{...offer,plan:'trial'}]){
  const {c,posts,body}=cardFixture(grant);await c.openFinanceEntry('card30');
  assert.match(body.firstElementChild.textContent,/недоступен/);
  assert.doesNotMatch(body.innerHTML,/data-change-card|990/);assert.equal(posts.length,0);
 }
});
test('entry never stops a subscription and confirmation binds the displayed plan',async()=>{
 for(const [target,grant] of [['card990',null],['card30',offer],['card',offer],['karta',null]]){
  const {c,button,posts,opens,confirmations}=cardFixture(grant);
  await c.openFinanceEntry(target);assert.equal(posts.length,0);assert.equal(confirmations.length,0);
  await Promise.all([button.onclick(),button.onclick()]);
  assert.equal(posts.length,1);assert.equal(posts[0].expected_offer,grant?'card30':'');
  assert.equal(opens.length,grant?1:0);assert.match(confirmations[0],grant?/1 ₽ за 30/:/990 ₽/);
 }
});
test('no full price substitution on stale offer, account change, cancellation or late response',async()=>{
 for(const scenario of ['expired','changed','cancel','wrong','closed','error']){
  const {c,posts,button,opens}=cardFixture(offer);await c.openFinanceEntry('card30');
  if(scenario==='expired')vm.runInContext('cardChangeOffer=null',c);
  if(scenario==='changed')c.telegramId=555;
  if(scenario==='cancel')c.confirm=()=>false;
  if(scenario==='wrong')c.reply.offer=null;
  if(scenario==='error')c.apiRequest=async()=>{throw Error('expired')};
  const action=button.onclick();if(scenario==='closed')c.closeChargeFail();await action;
  assert.equal(opens.length,0);assert.equal(posts.length,['wrong','closed'].includes(scenario)?1:0);
  assert(posts.every(row=>row.expected_offer==='card30'));
 }
});
test('strict links do not route guests, paused accounts or unverified identities to a payment',async()=>{
 for(const target of ['card30','card990'])for(const state of [null,{id:'123',member:false},{id:'123',member:true,paused:true}]){
  const {c,posts,body,nodes}=cardFixture(offer);c.financeProfile=state;await c.openFinanceEntry(target);
  if(!state)assert.equal(nodes.get('sub-manage-body').children[0].children.length,2);
  assert(!body.innerHTML?.includes('data-change-card'));assert.equal(posts.length,0);
 }
});
test('web finance entry waits for authentication, resumes once and skips the guest funnel',()=>{
 const pending=part('function isFinanceEntry(','let profileReadyResolve');
 const start=part('function startWebSession(){','function showInstallGuide(){');
 const resume=part('  if(pendingWebFinance && telegramId){','  // Signed Telegram/VK profiles');
 for(const target of ['card30','card990','card','karta','subscription']){
  const calls=[];
  const c={pendingWebFinance:'',telegramId:null,funnelSuppressed:false,appStartParam:()=>target,
   setupInstallEntry:()=>false,loadUrgentNewsForWebEntry(){},proceedToWebLogin:()=>calls.push('session'),openFinanceEntry:key=>calls.push(key)};
  vm.createContext(c);vm.runInContext(pending+start+'\nstartWebSession();'+resume,c);
  assert.deepEqual(calls,['session']);assert.equal(c.funnelSuppressed,true);
  c.telegramId=77;vm.runInContext(resume+resume,c);assert.deepEqual(calls,['session',target]);
 }
});
test('a standard link cannot silently override an existing grant',async()=>{
 const {c,posts,body,title}=cardFixture(offer);await c.openFinanceEntry('card990');
 assert.match(body.firstElementChild.textContent,/персональное предложение/);assert.equal(posts.length,0);
 assert(!body.innerHTML.includes('data-change-card'));
});
test('discount100 enters only the verified member slider, without any charge',async()=>{
 for(const profile of [{member:true},{member:true,paused:true},{member:false},{id:'404',member:true}]){
  const {c,calls}=fixture(); c.financeProfile={id:'123',...profile};
  c.openFreeDiscount=flag=>calls.push(flag);await c.openFinanceEntry('discount100');
  assert.deepEqual(calls,profile.id?[]:profile.member&&!profile.paused?[true]:['status']);
 }
});
test('MAX and VK bot links reach the same exact finance entry',()=>{
 for(const [search,hash,WebApp] of [['','#discount100'],['?WebAppStartParam=discount100',''],['','',{initDataUnsafe:{start_param:'discount100'}}]]){
  const c={location:{search,hash},URLSearchParams,WebApp};c.window=c;
  vm.runInNewContext(part('function appStartParamUnfiltered(','/* Ссылка с кодом результата:')+part('function isFinanceEntry(','let profileReadyResolve'),c);
  assert.equal(c.appStartParamUnfiltered(),'discount100');assert(c.isFinanceEntry('discount100'));assert(!c.isFinanceEntry('discount100extra'));
 }
});
