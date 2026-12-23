const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const src=name=>fs.readFileSync(require('node:path').join(__dirname,'..',name),'utf8');
const primary='https://selectel-api.youselllikeagod-magazine.ru';
const standby='https://kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net';
const alias='https://reserve-api.youselllikeagod-magazine.ru';
const profile=primary+'/users/me?bootstrap=1&telegram_id=7&_cp=fixture';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
const block=signal=>new Promise((resolve,reject)=>{
  const abort=()=>reject(new DOMException('Aborted','AbortError'));
  if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
});
const ready={ready:true,protocol:2,node:'timeweb',own_seq:12,peer_seq:9};
function fixture(ctx,fetch){
  ctx.mock.timers.enable({apis:['setTimeout']});
  const c={module:{exports:{}},URL,Request,Response,Headers,AbortController,DOMException,fetch,setTimeout,clearTimeout};
  c.window=c;vm.createContext(c);
  vm.runInContext(src('rf-parallel.js').split('\n(function(){')[0],c);
  vm.runInContext(src('player-diagnostics.js'),c);
  const transport=c.module.exports.createRFParallelTransport({fetch,endpoints:[primary,standby],aliases:[alias],
    storage:{getItem:()=>JSON.stringify({active:1,returnBarrier:10}),setItem(){}}});
  return {transport,film:c.clubPublicFilmManifest};
}
async function advance(ctx,ms){
  for(let n=0;n<=ms;n+=100){
    for(let i=0;i<2;i++)await new Promise(setImmediate);
    ctx.mock.timers.tick(100);
  }
  await new Promise(setImmediate);
}
test('saved Timeweb route and Selectel probe stall, verified alias recovers bootstrap within the same budget',async ctx=>{
  const calls=[];
  const {transport}=fixture(ctx,async(url,o)=>{
    calls.push({url,o});
    if(url===alias+'/rf/readiness')return json(ready);
    if(url.startsWith(alias))return json({found:true});
    return block(o.signal);
  });
  const result=transport.request(profile).then(r=>r.json()).catch(e=>e);
  await advance(ctx,4000);
  assert.deepEqual(calls.map(x=>x.url),[profile.replace(primary,standby),primary+'/rf/readiness',alias+'/rf/readiness',profile.replace(primary,alias)]);
  assert.equal((await result).found,true);assert(calls[0].o.signal.aborted);
  assert.equal(transport.state().active,'timeweb');assert.equal(transport.state().returnBarrier,10);
});
for(const patch of [{ready:false},{node:'selectel'},{protocol:1},{own_seq:9}])test('no bootstrap disclosure to invalid alias '+JSON.stringify(patch),async ctx=>{
  const calls=[];
  const {transport}=fixture(ctx,async(url,o)=>{
    calls.push(url);if(url===alias+'/rf/readiness')return json({...ready,...patch});
    if(url===primary+'/rf/readiness')return json({...ready,node:'selectel',peer_seq:9});
    throw new TypeError('network');
  });
  const result=transport.request(profile).catch(e=>e);await advance(ctx,12500);
  assert.ok(await result instanceof Error);
  assert.ok(calls.includes(alias+'/rf/readiness'));assert(!calls.includes(profile.replace(primary,alias)));assert(!calls.includes(profile));
});
for(const status of [200,401,403])test('saved route terminal '+status+' response stops every backup',async ctx=>{
  const calls=[];const {transport}=fixture(ctx,async url=>{calls.push(url);return json({},status)});
  assert.equal((await transport.request(profile)).status,status);
  await advance(ctx,4000);assert.equal(calls.length,1);
});
test('public film keeps exact edition and omits credentials on delayed alias after both default routes stall',async ctx=>{
  const calls=[];const {film}=fixture(ctx,async(url,o)=>{
    calls.push({url,o});if(url.startsWith(alias))return json({sources:[{url:'demo'}]});
    return block(o.signal);
  });
  const path='/media/film?direct_capable=1&edition=3';
  const result=film(primary+path).catch(e=>e);
  await advance(ctx,500);assert.equal(calls.length,2);
  await advance(ctx,3000);assert.equal(calls.length,3);assert.equal(calls[2].url,alias+path);
  assert(calls.every(({o})=>o.credentials==='omit'&&!o.headers));assert.equal((await result).status,200);
  assert(calls[0].o.signal.aborted&&calls[1].o.signal.aborted);
});
test('public film cancellation never retries via the alias and remains AbortError',async ctx=>{
  let count=0;const {film}=fixture(ctx,async(url,o)=>{count++;return block(o.signal)});
  const ctrl=new AbortController(),result=film(primary+'/media/film',ctrl.signal).catch(e=>e);
  ctrl.abort();await advance(ctx,12500);assert.equal(count,2);assert.equal((await result).name,'AbortError');
});
test('catalog falls back immediately after both network failures and has no access to paid content',async ctx=>{
  let count=0;
  const {film}=fixture(ctx,async(url,o)=>{
    count++;
    if(url.startsWith(alias))return json({sources:[{}]});
    throw new TypeError('network');
  });
  assert.equal((await film(primary+'/media/film')).status,200);
  assert.equal(count,3);
  await assert.rejects(film(primary+'/media/bonus/abc/123'));
  await advance(ctx,12500);assert.equal(count,3);
});
for(const kind of ['bootstrap','film'])test(kind+' does not restart the deadline on alias fallback',async ctx=>{
  const calls=[];
  const {transport,film}=fixture(ctx,async(url,o)=>{
    calls.push({url,o});
    if(url===alias+'/rf/readiness')return json(ready);
    return block(o.signal);
  });
  let result;
  const pending=(kind==='bootstrap'?transport.request(profile):film(primary+'/media/film')).catch(e=>{result=e});
  await advance(ctx,11600);assert.equal(result,undefined);
  await advance(ctx,400);assert.equal(result?.name,'AbortError');
  await pending;
  assert(calls.some(x=>x.url.startsWith(alias)&&!x.url.endsWith('readiness')));
  assert(calls.every(x=>x.o.signal.aborted));
});

for (const patch of [null,{ready:false},{node:'selectel'},{protocol:1},{own_seq:9}]) {
 test('primary-first bootstrap after fast network failures checks alias readiness and freshness '+JSON.stringify(patch),async()=>{
  const calls=[];
  const c={module:{exports:{}},URL,Request,Response,Headers,AbortController,DOMException,setTimeout,clearTimeout};
  c.window=c;vm.createContext(c);vm.runInContext(src('rf-parallel.js').split('\n(function(){')[0],c);
  const transport=c.module.exports.createRFParallelTransport({
   endpoints:[primary,standby],aliases:[alias],
   storage:{getItem:()=>JSON.stringify({active:0,returnBarrier:10}),setItem(){}},
   fetch:async(url,o)=>{
    calls.push(url);
    if(url===alias+'/rf/readiness')return json({...ready,...patch});
    if(url.startsWith(alias))return json({found:true,is_member:true});
    throw Error('unreachable');
   }
  });
  const expected=[profile,standby+'/rf/readiness',alias+'/rf/readiness'];
  if(patch)await assert.rejects(transport.request(profile),/unreachable/);
  else{
   const result=await transport.request(profile);
   assert.equal((await result.json()).is_member,true);
   expected.push(profile.replace(primary,alias));
  }
  assert.deepEqual(calls,expected);
  assert.equal(transport.state().active,'selectel');
 });
}
