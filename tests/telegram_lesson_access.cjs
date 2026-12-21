const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const section=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const code=section('async function openTgAccess(what,','function openClubChannelTile(')+
  section('let tgAccessWatch = false;', 'let telegramLinkRequest=');
const response=(data,status=200)=>({ok:status===200,status,json:async()=>data});
const state=in_channel=>response({found:true,in_chat:true,in_channel});
function fixture(){
  const nodes={},pending=[],calls=[],events=[],listeners=new Map(),list=[{slug:'a'},{slug:'b'}];
  const node=id=>nodes[id]??={hidden:true,classList:{add(){this.open=true},remove(){this.open=false}}};
  const ctx={API_URL:'https://test',BOT_LINK:'bot',BOT_START_ACCESS:'entry',CHANNEL_JOIN_LINK:'channel',
    telegramId:7,isMember:true,channelJoined:false,hasRealTg:()=>true,t:k=>k,nbWallFake:()=>false,nbWallRelease:async()=>{},
    openUrl:url=>events.push(url),openPaywall:()=>events.push('wall'),openAccessRecovery:()=>events.push('recover'),
    cardList:()=>list,openLectureLink:(i,platform,source)=>events.push([list[i].slug,platform,source]),
    document:{getElementById:node,querySelector:()=>null,querySelectorAll:()=>[],
      addEventListener:(k,fn)=>listeners.set(k,fn),removeEventListener:k=>listeners.delete(k)},
    window:{scrollY:0},requestAnimationFrame:cb=>cb(),AbortController,setTimeout,clearTimeout,showToast:()=>{},
    fetch:(url,opts)=>new Promise(resolve=>{calls.push(opts.body?JSON.parse(opts.body).target:'state');pending.push(resolve)})};
  vm.createContext(ctx);vm.runInContext(code,ctx);
  const answer=r=>pending.shift()(r);
  const enter=async()=>{const p=ctx.openTgAccessGate(0,'library');answer(state(false));await p};
  return {ctx,enter,calls,events,list,answer,listeners,pending,dialog:node('tg-access-overlay').classList,
    fallback:node('tg-access-fallback'),note:node('tg-join-status')};
}
test('channel fallback belongs to the current lesson and cannot point to a chat',async()=>{
  const {ctx,enter,answer,events,dialog,fallback}=fixture();
  const chat=ctx.openTgAccess('chat');answer(response({},502));await chat;
  await enter();assert(dialog.open);assert(fallback.hidden);
  ctx.openTgChannelFallback();assert.deepEqual(events,['bot?start=entry']);
  const link=ctx.grantTgAccessAndJoin();answer(response({},502));await link;
  assert(dialog.open);assert(!fallback.hidden);ctx.openTgChannelFallback();
  assert.deepEqual(events,['bot?start=entry','bot?start=entry','channel']);
  ctx.closeTgAccessGate();assert(fallback.hidden);await enter();assert(fallback.hidden);
});
test('refusal never issues a channel invite or redirects to bot',async()=>{
  for(const status of [401,403,404]){
    const {ctx,enter,answer,events,dialog,fallback}=fixture();
    await enter();const p=ctx.grantTgAccessAndJoin();answer(response({channel:'no'},status));await p;
    ctx.openTgChannelFallback();assert(!dialog.open);assert(fallback.hidden);
    assert.deepEqual(events,[status===403?'wall':'recover']);
  }
});
test('leaving before membership check resolves discards both outcomes',async()=>{
  for(const joined of [false,true])for(const leave of [f=>f.listeners.get('click')(),f=>f.ctx.cancelPendingTgAccess(),f=>f.ctx.telegramId++]){
    const f=fixture(),p=f.ctx.openTgGateForUrl('url');
    leave(f);f.answer(state(joined));await p;
    assert(!f.dialog.open);assert(!f.ctx.channelJoined);assert.deepEqual(f.events,[]);assert(!f.listeners.size);
  }
});
test('a late check cannot open or grant the next selection',async()=>{
  const {ctx,pending,events,dialog}=fixture();
  const a=ctx.openTgGateForUrl('first'),b=ctx.openTgGateForUrl('second');
  pending[1](state(false));await b;pending[0](state(true));await a;
  assert(dialog.open);assert(!ctx.channelJoined);assert.deepEqual(events,[]);
});
test('close during linking or rechecking cancels navigation and ignores double taps',async()=>{
  for(const fn of ['grantTgAccessAndJoin','alreadyHaveTgAccess']){
    const {ctx,enter,calls,events,answer,dialog}=fixture();await enter();
    const p=ctx[fn]();await ctx[fn]();assert.equal(calls.length,2);
    ctx.closeTgAccessGate();answer(response({found:true,in_channel:true,channel:'invite'}));await p;
    assert(!dialog.open);assert(!ctx.channelJoined);assert.deepEqual(events,[]);
  }
});
test('a fresh check after joining follows the selected lesson across reorder, never its replacement',async()=>{
  for(const removed of [false,true]){
    const {ctx,enter,answer,list,events}=fixture();await enter();
    const join=ctx.grantTgAccessAndJoin();answer(response({channel:'invite'}));await join;
    if(removed)list.shift();else list.reverse();
    const p=ctx.alreadyHaveTgAccess();await new Promise(setImmediate);answer(state(true));await p;
    assert.deepEqual(events,removed?['invite']:['invite',['a','tg','library']]);
  }
});
test('invalid answers cannot grant access, confirmation can be retried',async()=>{
  const {ctx,answer,events,note}=fixture();
  const first=ctx.openTgGateForUrl('recording');answer(response({found:true,in_channel:'false'}));await first;
  assert.match(note.textContent,/Не удалось/);
  const retry=ctx.alreadyHaveTgAccess();await new Promise(setImmediate);answer(state(true));await retry;
  assert.deepEqual(events,['recording']);
});
test('direct invitations are deduplicated and invalidated by a later target or navigation',async()=>{
  for(const leave of [true,false]){
    const {ctx,answer,events,calls}=fixture();
    const first=ctx.openTgAccess('chat');await ctx.openTgAccess('chat');assert.deepEqual(calls,['chat']);
    const second=ctx.openTgAccess('channel');if(leave)ctx.cancelPendingTgAccess();
    answer(response({chat:'ignored'}));answer(response({channel:'correct'}));await Promise.all([first,second]);
    assert.deepEqual(events,leave?[]:['correct']);
  }
});
test('the invitation deadline includes reading a stalled response body',async()=>{
  const {ctx,enter,events,fallback}=fixture();await enter();
  let fire,reading,cleared=false;
  const started=new Promise(resolve=>reading=resolve);
  ctx.setTimeout=(fn,ms)=>{assert.equal(ms,15000);fire=fn;return 1};
  ctx.clearTimeout=()=>{cleared=true};
  ctx.fetch=async(_,options)=>({status:200,ok:true,json:()=>new Promise((resolve,reject)=>{
    options.signal.addEventListener('abort',()=>reject(Error('aborted')));reading();
  })});
  const request=ctx.grantTgAccessAndJoin();await started;
  assert.equal(cleared,false);fire();await request;
  assert(cleared);assert(!fallback.hidden);assert.deepEqual(events,['bot?start=entry']);
});
test('switching participants during an invitation cannot open a link or show a fallback',async()=>{
  for(const result of [response({channel:'old-account'}),response({},502)]){
    const {ctx,enter,events,fallback,answer}=fixture();await enter();
    const p=ctx.grantTgAccessAndJoin();ctx.telegramId++;answer(result);await p;
    ctx.openTgChannelFallback();assert(fallback.hidden);assert.deepEqual(events,[]);
  }
});
