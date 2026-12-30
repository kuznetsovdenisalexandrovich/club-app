const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const code = html.slice(html.indexOf('var accessPageEpoch=0;'), html.indexOf('async function payFallbackLinks()'));

function fixture() {
  const calls = [], timers = new Set();
  const el = {classList:{toggle(){}},innerHTML:'', insertAdjacentHTML(where, s) {this.innerHTML += s;}};
  let view, resolve;
  const pending = new Promise(r=>resolve=r);
  const c = {
    window:{publicFilmEntry:()=>true}, appStartParam:()=>'ig_film', isFinanceEntry:()=>false,
    telegramId:7, financeProfile:null, isPaused:false, isMember:false,
    loadProfile:{pending:new Map([['7',pending]])}, ensureBotAccess:()=>true,
    rememberPurchaseReturn(){}, preparePurchasePage(){}, openPauseSheet(){calls.push('pause');},
    switchView(name){view=name;calls.push(name);},
    track:(event,ref)=>calls.push([event,ref]),
    paymentProviderConfig:async()=>{calls.push('config');return {regular:'server'};},
    renderServerPaymentChoices(){el.innerHTML='plans';calls.push('plans');},
    filmAccessUnavailable:()=>'retry', paymentContactLink:()=>'help',
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);},
    document:{getElementById(id){return id==='view-access'?{classList:{contains:()=>view==='access'}}:el;}}
  };
  vm.runInNewContext(code,c);
  return {c,el,calls,timers,resolve};
}
test('film access waits on the existing read, including a late guest after help appears',async()=>{
  const {c,el,calls,timers,resolve}=fixture();
  const page=c.openAccessPage();
  assert.match(el.innerHTML,/Проверяем подписку/);
  assert.deepEqual(calls,['access',['access_open','film_profile_pending']]);
  for(const fire of timers)fire();
  assert.match(el.innerHTML,/help/);
  c.financeProfile={id:'7',found:false};
  resolve();await page;
  assert.equal(el.innerHTML,'plans');
  assert.equal(timers.size,0);
  assert.deepEqual(calls.slice(2),['config','plans']);
});
for(const outcome of ['failed','other profile','member','paused','leave','reopen','switch identity']){
  test('film access does not sell on '+outcome,async()=>{
    const {c,el,calls,timers,resolve}=fixture();
    const page=c.openAccessPage();
    if(outcome!=='failed')c.financeProfile={id:outcome==='other profile'?'9':'7'};
    if(outcome==='member')c.isMember=true;
    if(outcome==='paused')c.isPaused=true;
    if(outcome==='leave')c.switchView('portal');
    if(outcome==='reopen')c.accessPageEpoch++;
    if(outcome==='switch identity')c.telegramId=8;
    resolve();await page;
    assert.equal(timers.size,0);
    assert(!calls.includes('config'));
    if(outcome==='failed'||outcome==='other profile')assert.equal(el.innerHTML,'retry');
    if(outcome==='member')assert.equal(calls.at(-1),'portal');
    if(outcome==='paused')assert.equal(calls.at(-1),'pause');
    if(['leave','reopen','switch identity'].includes(outcome))assert.equal(calls.length,outcome==='leave'?3:2);
  });
}
test('a confirmed profile and a completed failure never wait for another read',async()=>{
  const {c,el,calls}=fixture();
  c.loadProfile.pending.clear();
  await c.openAccessPage();
  assert.equal(el.innerHTML,'retry');
  c.financeProfile={id:'7'};
  await c.openAccessPage();
  assert.equal(el.innerHTML,'plans');
  assert.equal(calls.filter(v=>v==='plans').length,1);
});
