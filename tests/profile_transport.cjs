const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const core=html.slice(html.lastIndexOf('(function(root){',html.indexOf('function createRFParallelTransport')),html.indexOf('window.__rfTransport=createRFParallelTransport'));
const json=d=>new Response(JSON.stringify(d),{headers:{'content-type':'application/json'}});
const pending=signal=>new Promise((res,rej)=>signal.addEventListener('abort',()=>rej(new DOMException('Aborted','AbortError')),{once:true}));
function env(fetch,extra={}){const c={module:{exports:{}},URL,Request,Response,Headers,AbortController,DOMException,Date,setTimeout:(fn,ms)=>setTimeout(fn,ms/100),clearTimeout};vm.createContext(c);vm.runInContext(core,c);return c.module.exports.createRFParallelTransport({endpoints:['https://primary.test','https://reserve.test'],fetch,...extra});}
test('bootstrap allows ready reserve enough time after a slow readiness check',async(ctx)=>{
  // Drive the same scaled timers without competing with browser or CI work.
  ctx.mock.timers.enable({apis:['setTimeout']});
  let primaryCancelled=false;
  const t=env(async(url,o)=>{
    if(url.endsWith('/rf/readiness')){
      await new Promise(r=>setTimeout(r,25));
      return json({protocol:2,ready:true,node:'timeweb',own_seq:1,peer_seq:1});
    }
    if(url.includes('primary')){
      o.signal.addEventListener('abort',()=>primaryCancelled=true);
      return pending(o.signal);
    }
    await new Promise(r=>setTimeout(r,55));
    if(o.signal.aborted)throw new DOMException('Aborted','AbortError');
    return json({found:true});
  });
  const result=t.request('https://primary.test/users/me?bootstrap=1').then(r=>r.json());
  const outcome=result.catch(error=>error);
  // Flush fetch and response body promises between ticks. A 7s deadline
  // would abort at tick 70, before the reserve can return at tick 89.
  for(let i=0;i<120;i++){
    await new Promise(resolve=>setImmediate(resolve));
    ctx.mock.timers.tick(1);
  }
  const value=await outcome;
  if(value instanceof Error)throw value;
  assert.equal(value.found,true);
  assert(primaryCancelled);
  assert.equal(t.state().active,'timeweb');
});
test('failed bootstrap retains bounded node and phase evidence, never identity or query',async()=>{const t=env(async(url,o)=>{if(url.endsWith('/rf/readiness'))return json({protocol:2,ready:false,node:'timeweb',own_seq:1,peer_seq:1});return pending(o.signal);});
 await assert.rejects(t.request('https://primary.test/users/me?bootstrap=1&telegram_id=PRIVATE&_cp=SECRET'),e=>{assert.equal(e.name,'AbortError');assert(e.rfTrace.some(f=>f.node==='timeweb'&&f.phase==='readiness_failed'));assert(e.rfTrace.some(f=>f.phase==='deadline'));assert(e.rfTrace.length<=12);assert(!JSON.stringify(e.rfTrace).includes('SECRET'));assert(!JSON.stringify(e.rfTrace).includes('PRIVATE'));return true;});});
test('stalled response body is distinguished from missing response headers',async()=>{const t=env(async(url,o)=>{if(url.endsWith('/rf/readiness'))return json({protocol:2,ready:false,node:'timeweb',own_seq:1,peer_seq:1});return new Response(new ReadableStream({start(c){o.signal.addEventListener('abort',()=>c.error(new DOMException('Aborted','AbortError')));}}));});
 await assert.rejects(t.request('https://primary.test/users/me?bootstrap=1'),e=>{assert(e.rfTrace.some(f=>f.phase==='headers'&&f.http===200));assert(!e.rfTrace.some(f=>f.phase==='body'));return true;});});
test('inline and external RF transport stay identical',()=>{const s=fs.readFileSync('rf-parallel.js','utf8');assert(html.includes(s.slice(0,s.indexOf('\n(function(){')).trim()));});
test('profile alert sanitizes all phase facts',()=>{const c={};vm.createContext(c);vm.runInContext(html.slice(html.indexOf('function profileTransportDetails('),html.indexOf('// One bounded retry')),c);const detail=c.profileTransportDetails({profileAttempts:[[{node:'selectel',phase:'headers',ms:5,http:200,url:'SECRET'},{node:'private',phase:'request'},{node:'timeweb',phase:'SECRET'}]]});assert(detail.includes('headers'));assert(!detail.includes('SECRET'));assert(!detail.includes('private'));});

test('return restoration is sent only once to verified primary, never reserve',async()=>{const calls=[];const t=env(async(url,o)=>{calls.push(url);if(url.endsWith('/rf/readiness'))return json({protocol:2,ready:true,node:'selectel',own_seq:1,peer_seq:1});throw new Error('lost response')});await assert.rejects(t.request('https://primary.test/nurture/offers/restore',{method:'POST',headers:{'Idempotency-Key':'return-test'},body:'{}'}));assert.equal(calls.filter(u=>u.includes('/nurture/offers/restore')).length,1);assert(!calls.some(u=>u.includes('reserve.test')));});

for(const [reason,response] of [
 ['readiness_http',()=>new Response('',{status:502})],
 ['readiness_decode',()=>new Response('<html>bad proxy</html>')],
 ['readiness_network',()=>{throw new TypeError('secret URL')}],
 ['readiness_unready',()=>json({ready:false})]
])test('reserve readiness retains '+reason+' without issuing unsafe fallback',async()=>{
 let reads=0;const t=env(async(url,o)=>{if(url.endsWith('/rf/readiness'))return response();reads++;return pending(o.signal)});
 await assert.rejects(t.request('https://primary.test/users/me?bootstrap=1'),e=>{assert(e.rfTrace.some(f=>f.phase===reason));assert(!JSON.stringify(e.rfTrace).includes('secret'));return true;});assert.equal(reads,1);
});

test('saved web session uses ready reserve while primary auth response is stalled',async()=>{
 const calls=[];const t=env(async(url,o)=>{calls.push(url);if(url.endsWith('/rf/readiness'))return json({protocol:2,ready:true,node:'timeweb',own_seq:4,peer_seq:4});if(url.includes('primary'))return pending(o.signal);assert.equal(new Headers(o.headers).get('X-Session-Token'),'fixture');return json({telegram_id:77});},{requestTimeoutMs:12000});
 const result=await t.request('https://primary.test/auth/me',{headers:{'X-Session-Token':'fixture'}});
 assert.equal((await result.json()).telegram_id,77);assert(calls.filter(u=>u.includes('primary')).length===1,'Do not poll primary health before using reserve');
});
test('cookie-only session never races against a reserve without that cookie',async()=>{
 const calls=[];const t=env(async(url)=>{calls.push(url);return json({telegram_id:77})});
 assert.equal((await(await t.request('https://primary.test/auth/me')).json()).telegram_id,77);assert.equal(calls.length,1);
});

test('both failed session routes reject without manufacturing a guest or refreshing a session',async()=>{
 const calls=[];const t=env(async(url,o)=>{calls.push(url);if(url.endsWith('/rf/readiness'))return json({protocol:2,ready:true,node:'timeweb',own_seq:4,peer_seq:4});return pending(o.signal)});
 await assert.rejects(t.request('https://primary.test/auth/me',{headers:{'X-Session-Token':'fixture'}}),e=>e.name==='AbortError');assert.equal(calls.filter(u=>u.endsWith('/auth/me')).length,2);
});
test('a stalled lecture URL can use a ready replica with portable auth, cancelling the old request',async()=>{
 const calls=[];let first;
 const t=env(async(url,o)=>{
  calls.push(url);
  if(url.endsWith('/rf/readiness'))return json({protocol:2,ready:true,node:'timeweb',own_seq:3,peer_seq:3});
  if(url.includes('primary')){first=o.signal;return pending(first);}
  return json({full:true,url:'signed-audio'});
 },{portableAudioAuth:()=>true});
 const path='/lectures/intro/audio?telegram_id=77';
 const result=await t.request('https://primary.test'+path);
 assert.equal((await result.json()).url,'signed-audio');
 assert.deepEqual(calls,['https://primary.test'+path,'https://reserve.test/rf/readiness','https://reserve.test'+path]);
 assert(first.aborted);
});
test('a quick play or an explicit access decision does not start a second request',async()=>{
 for(const status of [200,402,403,404]){
  const calls=[];
  const t=env(async url=>{calls.push(url);return new Response('{}',{status});},{portableAudioAuth:()=>true});
  const result=await t.request('https://primary.test/lectures/intro/audio');
  assert.equal(result.status,status);assert.equal(calls.length,1);
 }
});
test('no speculative audio read on cookie-only sessions',async()=>{
 const calls=[];
 const t=env(async(url,o)=>{calls.push(url);return pending(o.signal);},{portableAudioAuth:()=>false,timeoutMs:10000});
 const c=new AbortController();
 const task=t.request('https://primary.test/lectures/sample/audio',{signal:c.signal});
 await new Promise(resolve=>setTimeout(resolve,22));c.abort();
 await assert.rejects(task,{name:'AbortError'});
 assert.deepEqual(calls,['https://primary.test/lectures/sample/audio']);
});
