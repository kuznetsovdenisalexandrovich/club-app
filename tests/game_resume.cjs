const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function section(start,end){
  const pos=html.indexOf(start),stop=html.indexOf(end,pos);
  assert(pos>=0&&stop>pos);
  return html.slice(pos,stop);
}
const item={kind:'game',id:'test:a1',title:'Тренировка'};
const saved={game_key:'test',session_id:'a1'};
const live={session_id:'a1',status:'live',turns:[{client:'Хочу узнать цену'}]};
function fixture(answer=live,game={key:'test'}){
  const events=[];
  const c={telegramId:123,profileReadyResolve:null,API_URL:'/api',ggLoadSerial:0,
    ggReadList:async()=>({games:[game]}),
    ggFetch:async url=>{
      events.push(url);
      return {ok:true,json:async()=>answer};
    },
    ggSaved:()=>saved,GG_LIVE_KEY:'live',localStorage:{removeItem:k=>events.push(k)},
    window:{ClubMaterialHistory:{remember:(kind,id,title,o)=>events.push([id,o.completed])}},
    showToast:text=>events.push(text),ggApplyList:()=>events.push('list'),
    switchView:view=>events.push(view),kqCategory:kind=>events.push(kind),
    ggResume:(s,d)=>events.push([s.session_id,d.status]),ggTap:k=>events.push('locked:'+k),
    ClubIgnoreGame:{open:o=>events.push(o.resumeId)}};
  vm.runInNewContext(section('async function ggReadResume(', 'function ggResume(')+
    section('async function ggContinueHistory(','/* Спрашиваем,'),c);
  return {c,events,open:(current=()=>true)=>c.ggContinueHistory(item,current)};
}
test('resume keeps history, storage and view on HTTP errors, timeouts or invalid snapshots',async()=>{
  for(const response of [{ok:false,status:503},{ok:false,status:404},null,
    {ok:true,json:async()=>{throw SyntaxError()}},...[
      {},{session_id:'a1',status:'pending'},{...live,turns:null},{session_id:'a2',status:'won'}
    ].map(value=>({ok:true,json:async()=>value}))]){
    const {c,events,open}=fixture();
    c.ggFetch=async()=>{if(!response)throw Error('timeout');return response};
    await assert.rejects(open());
    assert.deepEqual(events,[]);
  }
});
test('resume opens only the chosen session after a valid snapshot',async()=>{
  const {events,open}=fixture();
  await open();
  assert.deepEqual(events,['/api/games/session/a1','games','ai','list',['a1','live']]);
});
test('only a matching final status completes the saved game and leaves a newer one alone',async()=>{
  for(const status of ['won','lost','aborted'])for(const newer of [false,true]){
    const {c,events,open}=fixture({session_id:'a1',status});
    if(newer)c.ggSaved=()=>({...saved,session_id:'a2'});
    await open();
    assert.deepEqual(events,['/api/games/session/a1',...(newer?[]:['live']),['test:a1',true],'Эта партия завершена']);
  }
});
test('a late response cannot reopen the game or mark it finished after leaving',async()=>{
  for(const status of ['won','live']){
    const {events,open}=fixture({...live,status});
    let checks=0;
    await open(()=>++checks<=2);
    assert.deepEqual(events,['/api/games/session/a1']);
  }
});
test('locked game and separate ignore trainer use existing routes without reading an AI session',async()=>{
  const locked=fixture(null,{key:'test',locked:true});
  await locked.open();
  assert.deepEqual(locked.events,['games','ai','list','locked:test']);
  const ignore=fixture(null,{key:'ignore'});
  await ignore.c.ggContinueHistory({...item,id:'ignore:a2'},()=>true);
  assert.deepEqual(ignore.events,['games','ai','list','a2']);
});
test('a game left before the first turn reopens with its task and client line, without duplicating them after a reply',()=>{
 const nodes=new Map(),lines=[];
 const c={document:{getElementById:id=>{
   if(!nodes.has(id))nodes.set(id,{dataset:{},style:{}});
   return nodes.get(id);
 }},ggFind:()=>({intro:'Где посмотреть условия?'}),isMember:true,
 ggTurnLabel(){},ggScale(){},ggShow(){},ggInputChanged(){},ggRemember(){},ggScrollDown(){},
 ggFirstMoveHint:()=>lines.push('task'),ggMsg:text=>lines.push(text)};
 vm.runInNewContext(section('function ggResume(', 'async function ggContinueHistory('),c);
 c.ggResume(saved,{turns:[]});
 assert.deepEqual(lines,['task','Где посмотреть условия?']);
 const input=nodes.get('gg-input');
 input.value='черновик';
 lines.length=0;
 c.ggResume(saved,live);
 assert.deepEqual(lines,['Хочу узнать цену']);
 assert.equal(input.value,'черновик');
 c.ggResume({...saved,session_id:'another'},live);
 assert.equal(input.value,'');
});
function deepLink(){
 let ready,timeout;
 const calls=[];
 const c={confirmedGameGuest:()=>false,ggViewEpoch:1,profileReady:new Promise(r=>ready=r),startupBotAccess:Promise.resolve(),
   setTimeout:fn=>{timeout=fn},botAccessNeeded:()=>!c.member&&!c.granted,
   ensureBotAccess:next=>{
     if(!c.botAccessNeeded())return true;
     calls.push('gate');c.botAccessNext=next;return false;
   },
   botAccessClose:()=>{calls.push('close');c.botAccessNext=null},
   document:{getElementById:()=>({style:{display:'block'}})},
   switchView:name=>calls.push(name),kqCategory:()=>{},waitProfile:async()=>{},
   ggCurrent:e=>e===c.ggViewEpoch,ggLoad:async offer=>{calls.push(offer);return true},
   ggFind:key=>({key}),ggRulesFor:g=>calls.push(g.key)};
 vm.runInNewContext(section('async function ggOpenTo(', 'function gameFromUrl('),c);
 return {c,calls,ready,timeout:()=>timeout()};
}
test('a Telegram game link waits for existing startup reads before asking for access',async()=>{
 for(const field of ['member','granted','denied','left']){
   const {c,calls,ready}=deepLink();
   const pending=c.ggOpenTo('test','rules');
   assert.deepEqual(calls,[]);
   if(field==='left')c.ggViewEpoch++;
   c[field]=true;ready();await pending;
   assert.deepEqual(calls,field==='denied'?['gate']:field==='left'?[]:['games',false,'test']);
 }
});
test('late proof can resume only its own still-open Telegram access prompt',async()=>{
 for(const dismissed of [true,false]){
   const {c,calls,ready,timeout}=deepLink();
   const pending=c.ggOpenTo('test','rules');
   timeout();await pending;
   assert.deepEqual(calls,['gate']);
   if(dismissed)c.botAccessNext=null;
   c.member=true;ready();await new Promise(r=>setImmediate(r));
   assert.deepEqual(calls,dismissed?['gate']:['gate','close','games',false,'test']);
 }
});
test('invitation retry opens the original game only once after a failed list',async()=>{
 const button={},events=[];
 let read=0;
 const c={ggLoadSerial:0,ggLoadedOnce:false,telegramId:null,ggViewEpoch:1,
  ggCurrent:e=>e===c.ggViewEpoch,botAccessNeeded:()=>false,ensureBotAccess:()=>true,
  confirmedGameGuest:()=>true,waitProfile:assert.fail,document:{getElementById:()=>({style:{display:'block'},querySelector:()=>button})},
  switchView(){},kqCategory(){},ggReadList:async()=>{if(!read++)throw Error('offline');return {games:[]}},
  ggApplyList(){},ggFind:key=>({key}),ggRulesFor:g=>events.push(g.key)};
 vm.runInNewContext(section('async function ggLoad(','function ggRenderList(')+section('async function ggOpenTo(','function gameFromUrl('),c);
 await c.ggOpenTo('first','rules');
 button.onclick();button.onclick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(events,['first']);assert.equal(read,2);
});
test('leaving during invitation lookup cannot reopen the game or replace the invite',async()=>{
 let accept;
 const c={telegramId:15,ggViewEpoch:2,isInsideVk:()=>false,API_URL:'/api',waitProfile:async()=>{},apiRequest:()=>new Promise(r=>accept=r),showToast:assert.fail};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../game-sharing.js'),'utf8'),c);
 const pending=c.openGameInvitation('token');await new Promise(r=>setImmediate(r));
 c.ggViewEpoch++;accept({kind:'ai',id:'token',game_key:'first'});await pending;
 assert.equal(c.gameInviteToken('first'),'');
});
