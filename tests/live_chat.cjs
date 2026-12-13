const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const chunk=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const poll=chunk('async function pollLiveChat(){','/* ══ ОКОШКО ПОВЕРХ ЭФИРА');
const send=chunk('let liveDraftOwner=','/* Плеер иногда падает');
function env(){let calls=[],rows=[],els={};const ctx={console,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,CHAT_POLL_MS:4000,API_URL:'https://example.test',telegramId:1,isMember:true,sessionHeaders:()=>({}),renderLiveVipQuestions(){},t:x=>x,tf:x=>x,document:{getElementById:id=>els[id]??=({style:{},value:'test',textContent:'',checked:false})},fetch:(u,o)=>new Promise((resolve,reject)=>calls.push({u,o,resolve,reject})),renderChatMessages:(items,replace)=>{if(replace)rows=[];rows.push(...items.map(x=>x.id));}};vm.createContext(ctx);vm.runInContext('let chatLastId=10,chatSending=false,chatGeneration=0,chatRequest=null,chatSessionId=0,chatMessages=new Map(),chatTimer=null;'+poll+send,ctx);return {ctx,calls,els,rows:()=>rows,answer:(i,data)=>calls[i].resolve({ok:true,json:async()=>data})};}
const snapshot=ids=>({found:true,session_id:1,chat_open:true,messages:ids.map(id=>({id})),last_id:ids.at(-1)});
test('slow poll cannot overlap or rewind ordering',async()=>{const e=env(),a=e.ctx.pollLiveChat();await e.ctx.pollLiveChat();assert.equal(e.calls.length,1);e.answer(0,snapshot([11,12]));await a;assert.deepEqual(e.rows(),[11,12]);assert.equal(vm.runInContext('chatLastId',e.ctx),12);});
test('own confirmed message appears before next poll; stale GET cannot overwrite it',async()=>{const e=env(),a=e.ctx.pollLiveChat(),b=e.ctx.sendLiveChat();e.answer(1,{ok:true,message:{id:13}});await b;assert.deepEqual(e.rows(),[13]);e.answer(0,snapshot([11]));await a;assert.deepEqual(e.rows(),[13]);e.answer(2,snapshot([11,12,13]));await new Promise(setImmediate);assert.deepEqual(e.rows(),[11,12,13]);});
test('closed screen ignores a late response',async()=>{const e=env(),a=e.ctx.pollLiveChat();e.ctx.stopLiveChat();e.answer(0,snapshot([15]));await a;assert.deepEqual(e.rows(),[]);});
test('network failure keeps history and displays reconnection',async()=>{const e=env(),a=e.ctx.pollLiveChat();e.answer(0,snapshot([1]));await a;const b=e.ctx.pollLiveChat();e.calls[1].reject(new TypeError('offline'));await b;assert.deepEqual(e.rows(),[1]);assert.match(e.els['live-chat-note'].textContent,/переподключается/);});
test('failed send restores text and does not invent a message',async()=>{const e=env(),a=e.ctx.sendLiveChat();e.answer(0,{ok:false,error:'Подожди'});await a;assert.deepEqual(e.rows(),[]);assert.equal(e.els['live-chat-input'].value,'test');});
test('server snapshot removes deleted messages',async()=>{const e=env(),a=e.ctx.pollLiveChat();e.answer(0,snapshot([1,2]));await a;const b=e.ctx.pollLiveChat();e.answer(1,snapshot([2]));await b;assert.deepEqual(e.rows(),[2]);});

test('double submit does not resend and a poll preserves the refusal',async()=>{
  const e=env(), send=e.ctx.sendLiveChat();
  assert.equal(e.els['live-chat-input'].readOnly,true);
  await e.ctx.sendLiveChat();
  assert.equal(e.calls.length,1);
  e.answer(0,{ok:false,error:'Подожди'});
  await send;
  assert.equal(e.els['live-chat-input'].readOnly,false);
  const poll=e.ctx.pollLiveChat();
  e.answer(1,snapshot([1]));
  await poll;
  assert.equal(e.els['live-chat-note'].textContent,'Подожди');
});
test('lost acknowledgement keeps draft and question mode without automatic retry',async()=>{
  const e=env();
  e.ctx.document.getElementById('live-question-mode').checked=true;
  const send=e.ctx.sendLiveChat();
  e.calls[0].reject(new TypeError('offline'));
  await send;
  assert.equal(e.calls.length,1);
  assert.equal(e.els['live-chat-input'].value,'test');
  assert.equal(e.els['live-question-mode'].checked,true);
  assert.equal(e.els['live-chat-send'].disabled,false);
  assert.match(e.els['live-chat-note'].textContent,/сохранён/);
});
test('late send in previous room cannot change the next draft',async()=>{
  const e=env(),send=e.ctx.sendLiveChat();
  e.ctx.liveChatOwner(2);
  assert.equal(e.els['live-chat-input'].value,'');
  e.els['live-chat-input'].value='новый';
  e.answer(0,{ok:true,message:{id:5}});
  await send;
  assert.equal(e.els['live-chat-input'].value,'новый');
  assert.deepEqual(e.rows(),[]);
  assert.equal(e.calls.length,1);
});
test('closing the chat during send does not restart polling',async()=>{
  const e=env(),send=e.ctx.sendLiveChat();
  e.ctx.stopLiveChat();
  e.answer(0,{ok:true,message:{id:5}});
  await send;
  assert.equal(e.calls.length,1);
  assert.equal(e.els['live-chat-input'].value,'');
});
test('end of a live session hides stale compose controls',async()=>{
  const e=env(),poll=e.ctx.pollLiveChat();
  e.answer(0,{found:false});
  await poll;
  assert.equal(e.els['live-chat-form'].style.display,'none');
  assert.equal(e.els['live-question-label'].hidden,true);
  assert.equal(e.els['live-chat-paywall'].style.display,'none');
});
test('resuming a stopped broadcast restores the frame exactly once',()=>{
  let src='',loads=0;
  const frame={getAttribute:()=>src,removeAttribute:()=>{src=''},set src(v){src=v;loads++}};
  const badge={classList:{toggle(){}}},video={style:{}};
  const ctx={liveNow:{started:true},liveNoPicture:()=>false,livePlayPageUrl:()=>'https://example.test/1',
    document:{getElementById:id=>({'live-full-video':video,'live-full-frame':frame,'live-full-badge':badge}[id]||{})},
    t:key=>key,frameLoaderHide(){},frameLoader(){},closeClubVideoFullscreen(){}};
  vm.runInNewContext(chunk('function syncLiveFullMedia(){','function expandLiveFull(){'),ctx);
  ctx.syncLiveFullMedia();
  ctx.liveNow.video_stopped=true;
  ctx.syncLiveFullMedia();
  assert.equal(src,'');
  assert.equal(video.style.display,'none');
  ctx.liveNow.video_stopped=false;
  ctx.syncLiveFullMedia();
  ctx.syncLiveFullMedia();
  assert.equal(loads,2);
  assert.equal(src,'https://example.test/1');
  assert.equal(video.style.display,'');
  assert.equal(badge.textContent,'live.badge.on');
});

test('a fast public broadcast must not offer membership to a pending or paid viewer',async()=>{
  let resolve;
  const elements={'live-join-feed':{style:{}},'live-join-full':{style:{}},'live-chat-paywall':{style:{}}};
  const ctx={isMember:false,telegramId:1,profileReadyResolve:true,profileReady:new Promise(r=>resolve=r),
    liveNow:{found:true,is_live:true,free_open:true},document:{getElementById:id=>elements[id]},t:key=>key};
  vm.runInNewContext(chunk('let liveRenderedRole =','function renderLiveBlock(){'),ctx);
  ctx.renderLiveBlock=ctx.syncLiveJoinButtons;
  ctx.syncLiveJoinButtons();
  assert.equal(elements['live-join-feed'].style.display,'none');
  ctx.isMember=true;
  ctx.profileReadyResolve=null;
  resolve();
  await ctx.profileReady;
  assert.equal(elements['live-join-feed'].style.display,'none');
  assert.equal(elements['live-join-full'].style.display,'none');
  assert.equal(elements['live-chat-paywall'].style.display,'none');
  ctx.isMember=false;
  ctx.refreshLiveAccess();
  assert.equal(elements['live-join-feed'].style.display,'');
});
test('failed deep link is retryable, closing it invalidates a late retry',async()=>{
  const els={}, origin={}, layers=new Set();
  const el=id=>els[id]??={style:{display:'none'},classList:layers};
  let resolve;
  const ctx={API_URL:"https://example.test",sessionHeaders:()=>({}),document:{querySelector:()=>origin,getElementById:el},t:k=>k,liveEntryShareShow(){},
    apiRequest:async()=>{throw new Error('offline')},waitProfile:async()=>{},showLiveUpcoming(){throw new Error('stale')}};
  vm.createContext(ctx);
  vm.runInContext(chunk('let liveEntryEpoch=','function closeLiveEntryPopup(){'),ctx);
  await ctx.openLiveEntry();
  assert(layers.has('open'));
  assert.equal(el('live-entry-retry').style.display,'');
  ctx.apiRequest=()=>new Promise(r=>resolve=r);
  const retry=ctx.openLiveEntry();
  assert(el('live-entry-retry').disabled);
  vm.runInContext('++liveEntryEpoch',ctx);
  layers.clear();
  resolve({state:'upcoming'});
  await retry;
  assert(!layers.has('open'));
});
test('reopening a reminder keeps the correct event and blocks a duplicate submission',async()=>{
  let resolve,calls=0;
  const btn={style:{}};
  const ctx={telegramId:5,API_URL:'https://example.test',sessionHeaders:()=>({}),t:k=>k,
    document:{getElementById:()=>btn},apiRequest:()=>{calls++;return new Promise(r=>resolve=r)}};
  vm.createContext(ctx);
  vm.runInContext(chunk('let liveUpcoming = null','function liveWhenLabel')+
    chunk('async function liveRemindMe(){','/* Гость по публичной')+"liveUpcoming={event_key:'a'}",ctx);
  const send=ctx.liveRemindMe();
  await ctx.liveRemindMe();
  assert.equal(calls,1);
  assert(btn.disabled);
  vm.runInContext("liveUpcoming={event_key:'b'}",ctx);
  resolve({ok:true});
  await send;
  assert.equal(btn.disabled,false);
  vm.runInContext("liveUpcoming={event_key:'a'};syncLiveReminder()",ctx);
  assert.equal(btn.textContent,'live.soon.remind_set');
});

test('hiding the feed player releases the iframe and forgets its previous URL',()=>{
  let src='https://example.test/1',hidden=false;
  const frame={hasAttribute:key=>key==='src'&&!!src,removeAttribute:()=>{src=''}};
  const ctx={document:{getElementById:()=>frame},liveIframeSrc:src,frameLoaderHide:f=>{hidden=f===frame}};
  vm.runInNewContext(chunk('function stopLivePreview(){','function dismissLive(){'),ctx);
  ctx.stopLivePreview();
  assert.equal(src,'');
  assert.equal(ctx.liveIframeSrc,'');
  assert(hidden);
});
