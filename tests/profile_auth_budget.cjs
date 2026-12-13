const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(process.env.PROFILE_FIXTURE_HTML||'index.html','utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const core=html.slice(html.lastIndexOf('(function(root){',html.indexOf('function createRFParallelTransport')),html.indexOf('window.__rfTransport=createRFParallelTransport'));
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});
const twHost='kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net',aliasHost='reserve-api.youselllikeagod-magazine.ru';
async function run({aliasMode='',authMs=11000,profileMs=5000,bodyMs=0,status=200,denyReserve=true,healthMs=0,reserveMs=profileMs}={}){
 let now=0,id=0,settled=false,result,error;const timers=new Map(),calls=[],storage=new Map();
 const timer=(fn,ms)=>{timers.set(++id,{at:now+ms,fn});return id;};
 const delay=(ms,signal)=>new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(new DOMException('Aborted','AbortError'));
  const abort=()=>{timers.delete(t);reject(new DOMException('Aborted','AbortError'));};
  const t=timer(()=>{signal.removeEventListener('abort',abort);resolve();},ms);
  signal.addEventListener('abort',abort,{once:true});
 });
 const fake=async(url,o)=>{
  const u=new URL(url);calls.push({path:u.pathname,at:now,host:u.host});
  if(u.pathname==='/rf/readiness'){
   assert(!u.searchParams.has('_cp'));
   if(u.host===aliasHost && aliasMode!=='timeout')return json({protocol:aliasMode==='wrongProtocol'?1:2,node:aliasMode==='wrongNode'?'selectel':'timeweb',ready:aliasMode!=='notReady',own_seq:4,peer_seq:4});
   if(healthMs)await delay(healthMs,o.signal);return json({protocol:2,node:u.host==='primary.test'?'selectel':'timeweb',ready:!denyReserve,own_seq:1,peer_seq:1});}
  if(u.pathname==='/auth/pass'){
   await delay(authMs,o.signal);
   return json({passes:{77:'77.'+(Math.floor((1700000000000+now)/1000)+86400*30)+'.synthetic'}});
  }
  assert.equal(u.pathname,'/users/me');assert.equal(u.searchParams.get('bootstrap'),'1');
  assert(u.searchParams.has('_cp'),'the real pass wrapper must attach its credential');
  await delay(u.host==='primary.test'?profileMs:reserveMs,o.signal);
  if(!bodyMs)return json({found:true},status);
  return new Response(new ReadableStream({start(c){delay(bodyMs,o.signal).then(()=>{c.enqueue(new TextEncoder().encode('{"found":true}'));c.close();},e=>c.error(e));}}),{headers:{'content-type':'application/json'}});
 };
 const c={module:{exports:{}},URL,Request,Response,Headers,ReadableStream,AbortController,DOMException,Promise,JSON,
  Date:{now:()=>1700000000000+now},setTimeout:timer,clearTimeout:i=>timers.delete(i),crypto:require('node:crypto').webcrypto,
  API_PROD:'https://primary.test',API_STANDBY:aliasMode?'https://'+twHost:'https://reserve.test',API_URL:'https://primary.test',telegramId:77,
  location:{href:'https://app.test/'},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  document:{hidden:false},navigator:{onLine:true},sessionHeaders:()=>({}),launchIdentity:()=>({}),tgLaunchData:()=>'',showAccessRestricted(){},fetch:fake};
 c.window=c;vm.createContext(c);
 vm.runInContext(slice("let clubPass = '', clubPassId = '';",'/* ══ v464 · ПЕРЕХОД')+slice('function clubPrepareBootstrapRead(','function showAccessRestricted(){')+core+slice('async function apiRequest(','async function diagPingApi')+slice('async function requestProfileBootstrap(','/* ══ НЕУДАЧНОЕ СПИСАНИЕ'),c);
 const transport=c.module.exports.createRFParallelTransport({aliases:['https://'+aliasHost],endpoints:[c.API_PROD,c.API_STANDBY],fetch:c.fetch,beforeRead:c.clubPrepareBootstrapRead});
 c.fetch=transport.request;
 c.requestProfileBootstrap(c.API_PROD+'/users/me?telegram_id=77&bootstrap=1').then(v=>{result=v;settled=true;},e=>{error=e;settled=true;});
 // Virtual wall clock: let the real Response streams/microtasks settle between timers.
 for(let rounds=0;!settled&&rounds<200;rounds++){
  for(let n=0;n<4;n++)await new Promise(setImmediate);
  if(settled)break;
  assert(timers.size,'request hung with no deadline');
  const [key,next]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];timers.delete(key);now=next.at;next.fn();
 }
 assert(settled,'bounded request must settle');return{result,error,calls,now,active:transport.state().active};
}
test('slow cold authorization leaves the profile its full response budget, without retry',async()=>{
 const r=await run();assert.ifError(r.error);assert(r.result.found);assert.equal(r.now,16000);
 assert.equal(r.calls.filter(x=>x.path==='/auth/pass').length,1);
 assert.equal(r.calls.filter(x=>x.path==='/users/me').length,1,'must not discard a valid in-budget profile and retry');
});
test('slow authorization plus slow JSON body also succeeds on the first read',async()=>{
 const r=await run({profileMs:1000,bodyMs:7000});assert.ifError(r.error);assert(r.result.found);assert.equal(r.now,19000);
 assert.equal(r.calls.filter(x=>x.path==='/users/me').length,1);
});
test('real profile outage still ends at the existing read deadline and retries only once',async()=>{
 const r=await run({profileMs:60000});assert.equal(r.error.name,'AbortError');assert.equal(r.now,35000);
 assert.equal(r.calls.filter(x=>x.path==='/users/me').length,2);
 assert.equal(r.calls.filter(x=>x.path==='/auth/pass').length,1);
});
test('authorization refusal returned by the profile remains final',async()=>{
 const r=await run({profileMs:1000,status:403});assert.equal(r.error.status,403);
 assert.equal(r.calls.filter(x=>x.path==='/users/me').length,1);
});
test('profile can still reach a slow verified peer inside the original deadline',async()=>{
 const r=await run({authMs:100,profileMs:60000,reserveMs:500,healthMs:4100,denyReserve:false});
 assert.ifError(r.error);assert(r.result.found);assert(r.now<12100);
 const reads=r.calls.filter(c=>c.path==='/users/me');
 assert.deepEqual(reads.map(c=>c.host),['primary.test','reserve.test']);
 assert.equal(r.calls.filter(c=>c.path==='/rf/readiness').length,2);
 assert(reads[1].at>=8600);
});
test('a late unready peer never receives profile data',async()=>{
 const r=await run({authMs:100,profileMs:60000,healthMs:4100});
 assert.equal(r.error.name,'AbortError');assert.equal(r.now,24100);
 assert(!r.calls.some(c=>c.host==='reserve.test'&&c.path==='/users/me'));
 assert(r.error.profileAttempts.every(trace=>trace.some(f=>f.phase==='readiness_unready')));
});
test('both probes stuck: no extra time, no profile on the unverified node',async()=>{
 const r=await run({authMs:100,profileMs:60000,healthMs:60000});
 assert.equal(r.error.name,'AbortError');assert.equal(r.now,24100);
 assert.equal(r.calls.filter(c=>c.path==='/rf/readiness').length,4);
 assert.equal(r.calls.filter(c=>c.path==='/users/me').length,2);
});
test('fast profile keeps a single request and skips readiness',async()=>{
 const r=await run({authMs:50,profileMs:90});assert.ifError(r.error);
 assert.deepEqual(r.calls.map(c=>c.path),['/auth/pass','/users/me']);
});

test('stalled Timeweb hostname uses the verified club alias for bootstrap only, with the original pass',async()=>{
 const r=await run({authMs:100,profileMs:60000,reserveMs:400,healthMs:60000,aliasMode:'ready'});
 assert.ifError(r.error);assert(r.result.found);assert.equal(r.now,4900);
 assert.deepEqual(r.calls.filter(x=>x.path==='/rf/readiness').map(x=>x.host),[twHost,aliasHost]);
 assert.deepEqual(r.calls.filter(x=>x.path==='/users/me').map(x=>x.host),['primary.test',aliasHost]);
 assert.equal(r.calls.filter(x=>x.path==='/auth/pass').length,1);
 assert.equal(r.active,'selectel');
});
for(const aliasMode of ['wrongNode','notReady','wrongProtocol','timeout']){
 test('no bootstrap disclosure to '+aliasMode+' alias and no extended timeout',async()=>{
  const r=await run({authMs:100,profileMs:60000,reserveMs:400,healthMs:60000,aliasMode});
  assert.equal(r.error.name,'AbortError');assert.equal(r.now,24100);
  assert(!r.calls.some(c=>c.host===aliasHost&&c.path!=='/rf/readiness'));
  assert.equal(r.calls.filter(c=>c.host===aliasHost).length,2);
  assert(r.error.profileAttempts.every(trace=>trace.some(f=>f.phase==='alternate_readiness')));
 });
}
test('a timely negative readiness is final and never probes the alias',async()=>{
 const r=await run({authMs:100,profileMs:60000,healthMs:50,aliasMode:'ready'});
 assert.equal(r.error.name,'AbortError');
 assert(!r.calls.some(c=>c.host===aliasHost));
});
