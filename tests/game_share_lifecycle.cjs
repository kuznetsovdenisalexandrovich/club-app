const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const code=read('game-sharing.js');
const html=read('index.html');
function setup(overrides={}){
  const sends=[],toasts=[];
  const context=vm.createContext({
    API_URL:'https://fixture', t:x=>x, ggGuestKey:()=>'', isMember:true, telegramId:42,
    ggS:{session_id:'one'},quizResult:{code:'first'},isInsideVk:()=>false,showToast:x=>toasts.push(x),
    AbortController,setTimeout,clearTimeout,ggViewEpoch:1,ggBusy:false,...overrides
  });
  vm.runInContext(code+'\n'+html.match(/function ggLeave\(\)\{[^}]*\}/)[0],context);
  context.gameShareAPI=async path=>{
    if(path)sends.push(path);
    else return context.prepare();
  };
  context.prepare=async()=>({id:'first'});
  return {context,sends,toasts};
}
test('the deployed sharing bundle matches the source',()=>assert.ok(html.includes(code.trim())));
test('leaving the AI result cancels a late send without releasing the next round’s lock',async()=>{
  const {context:c,sends}=setup(),a=Promise.withResolvers(),b=Promise.withResolvers();
  let requests=0;
  c.prepare=()=>++requests===1?a.promise:b.promise;
  const first=c.openGameShare('ai');
  c.ggLeave();
  c.ggS={session_id:'two'};
  const second=c.openGameShare('ai');
  a.resolve({id:'one'});await first;
  const duplicate=c.openGameShare('ai');
  b.resolve({id:'two'});await Promise.all([second,duplicate]);
  assert.equal(requests,2);assert.deepEqual(sends,['/two/send']);
});
test('guest double tap makes one offer and a dismissed result cannot fall through to send',async()=>{
  const {context:c,sends}=setup({isMember:false}),gift=Promise.withResolvers();
  let previews=0,prepared=0;
  c.quizShareOffer=async current=>{previews++;await gift.promise;assert(!current());return false};
  c.prepare=async()=>{prepared++;return {id:'stale'}};
  const first=c.openGameShare('gods'),second=c.openGameShare('gods');
  c.cancelGameShare('gods');gift.resolve();
  await Promise.all([first,second]);
  assert.equal(previews,1);assert.equal(prepared,0);assert.deepEqual(sends,[]);
});
test('a change of account, membership, platform or result invalidates a prepared card',async()=>{
  for(const change of [{telegramId:43},{isMember:false},{isInsideVk:()=>true},{quizResult:{code:'second'}}]){
    const {context:c,sends}=setup();
    const flight=c.openGameShare('gods');Object.assign(c,change);
    await flight;assert.deepEqual(sends,[]);
  }
});
test('returning from VK permission after leaving a result never sends',async()=>{
  const {context:c,sends}=setup({isInsideVk:()=>true});
  c.vkAskMessages=async()=>c.ggLeave();
  await c.openGameShare('ai');assert.deepEqual(sends,[]);
});
test('abandoned browser image never opens the share sheet or a toast',async()=>{
  const {context:c,toasts}=setup({telegramId:null});
  let fetched=false,shared=false;
  c.fetch=async()=>({ok:true,blob:async()=>{fetched=true;c.ggLeave();return {size:42}}});
  c.gameShareImage=async()=>{shared=true};
  await c.openGameShare('ai');assert(fetched);assert(!shared);assert.deepEqual(toasts,[]);
});
test('a missing ID gives a short error and permits an explicit retry',async()=>{
  const {context:c,toasts,sends}=setup();
  c.prepare=async()=>({});
  await c.openGameShare('ai');assert.deepEqual(toasts,['resultshare.error']);
  c.prepare=async()=>({id:'retry'});
  await c.openGameShare('ai');assert.deepEqual(sends,['/retry/send']);
});
