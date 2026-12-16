const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code = html.slice(html.indexOf('const IVASK_EVERY_MS'),html.indexOf('/* ══ v457'));
const state = {link:'test',is_member:true,reward_points:2000};
const wave = {id:123,points:2000,ends_at:new Date(Date.now()+3600000).toISOString(),ends_msk:'17.12 14:30'};
function fixture(){
  const nodes={}, events=new Map(),storage=new Map(),requests=[],opens=[];
  const get=id=>nodes[id]??={style:{},classList:new Set(),querySelector:()=>({focus(){}})};
  get('ivask-overlay').classList.remove=key=>get('ivask-overlay').classList.delete(key);
  let timer;
  const c={API_URL:'',telegramId:123,isMember:true,isPaused:false,Date,track(){},t:x=>x,ivVars:(_,v)=>String(v['баллы']),
    appBackLayer:()=>null,ivOpen:data=>opens.push(data),
    ivApi:async path=>{requests.push(path);return state},
    document:{getElementById:get,querySelector:q=>q==='.view.active'?get('home'):null,
      addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:k=>events.delete(k)},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    setTimeout(fn,ms){assert.equal(ms,1200);timer=fn;return 1},clearTimeout(){timer=null}};
  vm.createContext(c);vm.runInContext(code,c);
  return {c,storage,events,requests,opens,get,fire:()=>timer?.(),visible:()=>get('ivask-overlay').classList.has('open')};
}
test('the prompt uses the member reward and immediately opens the same invitation',async()=>{
  const f=fixture();
  f.c.apiRequest=async()=>({active:false,points:1000});await f.c.ivWaveLoad();
  f.c.ivAskSoon('level');f.c.ivAskSoon('game');
  assert.equal(f.requests.length,0);await f.fire();
  assert.ok(f.visible());assert.equal(f.get('ivask-text').textContent,'2000');
  f.c.ivAskGo();assert.deepEqual(f.opens,[state]);assert.ok(!f.visible());
  f.c.ivAskSoon('game');await f.fire();
  assert.deepEqual(f.requests,['/invite/state']);assert.equal(f.events.size,0);
});
test('navigation, typing or another dialog cancels the invitation without marking it seen',async()=>{
  for(const stop of [f=>f.events.get('click')(), f=>f.events.get('keydown')(), f=>f.c.isMember=false,
    f=>f.c.isPaused=true, f=>f.c.telegramId++, f=>f.c.appBackLayer=()=>({}),f=>f.c.document.hidden=true,
    f=>f.c.document.querySelector=()=>({}), f=>f.storage.set('iv_opened_at',String(Date.now()))]){
    const f=fixture();f.c.ivAskSoon('lecture');stop(f);await f.fire();
    assert.ok(!f.visible());assert.ok(!f.storage.has('ivask_at'));assert.equal(f.events.size,0);assert.equal(f.requests.length,0);
  }
});
test('no guesses on failure, invalid state, stale offers or a late response after interaction',async()=>{
  for(const data of [null,{}, {...state,reward_points:null},{...state,is_member:false},
    {...state,wave:{...wave,ends_at:'2020-01-01'}},state]){
    const f=fixture();f.c.ivApi=async()=>{if(!data)throw Error('offline');if(data===state)f.events.get('pointerdown')();return data};
    f.c.ivAskSoon('level');await f.fire();
    assert.ok(!f.visible());assert.equal(f.events.size,0);assert.ok(!f.storage.has('ivask_at'));
  }
});
test('a new wave respects the 30 day exclusion and is offered only once',async()=>{
  const f=fixture();f.c.API_URL='';f.c.apiRequest=async()=>({active:true,wave});
  f.c.ivApi=async()=>({...state,wave});await f.c.ivWaveLoad();
  f.storage.set('ivask_at',String(Date.now()));f.storage.set('iv_opened_at',String(Date.now()));
  f.c.ivAskSoon('game');await f.fire();assert.ok(!f.visible());
  f.storage.delete('iv_opened_at');f.c.ivAskSoon('game');await f.fire();assert.ok(f.visible());
  f.c.ivAskClose();f.c.ivAskSoon('game');await f.fire();assert.ok(!f.visible());
  assert.equal(f.storage.get('ivask_wave'),'123');
});
test('the invitation cannot carry a link across accounts, a stale link is reloaded',async()=>{
  for(const change of [true,false]){
    const f=fixture();f.c.ivAskSoon('game');await f.fire();
    if(change)f.c.telegramId++;else vm.runInContext('ivAskOffer.at-=31000',f.c);
    f.c.ivAskGo();assert.deepEqual(f.opens,change?[]:[null]);assert.ok(!f.visible());
  }
});
