const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('nonrf/controller.js','utf8');
const api='https://selectel-api.youselllikeagod-magazine.ru',profile=api+'/users/me?telegram_id=7&bootstrap=1';
const offline=[{node:'selectel',phase:'request'},{node:'selectel',phase:'network'},{node:'timeweb',phase:'readiness'},{node:'timeweb',phase:'readiness_timeout'}];
function setup(){
 let checks=0;
 const c={API_PROD:api,accessRestricted:false,clubPassDenied:null,telegramId:7,savedSessionToken:()=>'',document:{hidden:false},location:{href:api},URL,Headers,Response,DOMException,AbortController,setTimeout,clearTimeout,CLUB_NONRF_CONFIG:{relayOrigin:'https://example.test',publicConfig:'test'},fetch:async()=>{checks++;return Response.json({enabled:false})}};
 c.window=c;vm.createContext(c);vm.runInContext(source,c);
 const run=(url=profile,options={},facts=offline)=>c.ClubNonrf.recover(url,options,Promise.reject(Object.assign(new TypeError('direct'),{rfTrace:facts})));
 return {c,run,checks:()=>checks};
}
test('only dual transport loss can request the authoritative switch, once per launch',async()=>{
 const x=setup();
 for(const phase of ['caller_abort','barrier','readiness_unready','readiness_decode'])
  await assert.rejects(x.run(profile,{},[...offline,{phase}]),/direct/);
 for(const http of [401,403,409,425,429])await assert.rejects(x.run(profile,{},[...offline,{phase:'headers',http}]),/direct/);
 await assert.rejects(x.run(profile,{},offline.slice(0,2)),/direct/);
 assert.equal(x.checks(),0);
 await assert.rejects(x.run(),e=>e.relayFailed===true);
 await assert.rejects(x.run(),/direct/);
 assert.equal(x.checks(),1);assert.equal(x.c.ClubNonrf.active(),false);
});
test('no forwarding of writes, visit, cookie-only auth, cancellation, hidden or foreign user',async()=>{
 const x=setup();
 for(const path of ['/payments/checkouts','/subscription/card-change','/auth/login','/auth/pass','/users/me?telegram_id=7','/auth/me','/users/me?bootstrap=1&telegram_id=8'])
  for(const method of ['GET','POST'])await assert.rejects(x.run(api+path,{method}),/direct/);
 for(const opt of [{method:'POST'},{signal:AbortSignal.abort()},{rfNoRetry:true},{rfPrimaryOnly:true}])await assert.rejects(x.run(profile,opt),/direct/);
 x.c.document.hidden=true;await assert.rejects(x.run(),/direct/);
 x.c.document.hidden=false;x.c.clubPassDenied='7|';await assert.rejects(x.run(),/direct/);
 x.c.clubPassDenied=null;const task=x.run();x.c.telegramId=8;await assert.rejects(task,/direct/);
 assert.equal(x.checks(),0);
});
test('portable web session can switch only after losing both direct routes',async()=>{
 const x=setup();await assert.rejects(x.run(api+'/auth/me',{headers:{'X-Session-Token':'test'}}),e=>e.relayFailed===true);assert.equal(x.checks(),1);
});
const core=fs.readFileSync('rf-parallel.js','utf8').split('\n(function(){')[0];
function transport(fetch){
 const c={module:{exports:{}},URL,Request,Response,Headers,AbortController,DOMException,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout};vm.createContext(c);vm.runInContext(core,c);
 return c.module.exports.createRFParallelTransport({fetch,endpoints:['https://s.test','https://t.test'],hedgeMs:5,blackoutMs:40});
}
test('calendar reads do not stay on a silent primary once Timeweb is ready',async()=>{
 for(const path of ['/schedule?month=2026-12','/schedule/archive?months=3']){
  const calls=[];
  const t=transport(async(url,o)=>{
   calls.push(url);
   if(url.startsWith('https://s.'))return new Promise((_,reject)=>o.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError'))));
   return Response.json(url.endsWith('readiness')?{protocol:2,node:'timeweb',ready:true,own_seq:12,peer_seq:9}:{days:{}});
  });
  const result=await t.request('https://s.test'+path);
  assert.deepEqual(await result.json(),{days:{}});
  assert.deepEqual(calls,['https://s.test'+path,'https://t.test/rf/readiness','https://t.test'+path]);
 }
});
test('blackout timer never runs for checkout and a lost reply does not cause a second checkout',async()=>{
 const writes=[];
 const t=transport(async(url,opt)=>{
  if(url.endsWith('/rf/readiness'))return Response.json({protocol:2,node:'selectel',ready:true,own_seq:30,peer_seq:22});
  if(opt.method==='POST')writes.push(url);
  throw new TypeError('lost');
 });
 await assert.rejects(t.request('https://s.test/payments/checkouts',{method:'POST',body:'{}'}),/lost/);
 assert.deepEqual(writes,['https://s.test/payments/checkouts']);
});
