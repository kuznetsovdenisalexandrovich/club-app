const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');const source=html.slice(html.indexOf('async function requestProfileBootstrap('),html.indexOf('/* ══ НЕУДАЧНОЕ СПИСАНИЕ'));
function setup(api){const listeners=new Set(),doc={hidden:false,addEventListener:(n,f)=>listeners.add(f),removeEventListener:(n,f)=>listeners.delete(f)};const c={document:doc,apiRequest:api};vm.createContext(c);vm.runInContext(source,c);return{c,listeners,visibility(hidden){doc.hidden=hidden;for(const f of [...listeners])f();}};}
const aborted=()=>Object.assign(new Error('deadline'),{name:'AbortError'});
test('background timeout waits for foreground, then retries the same bootstrap once',async()=>{let reject,calls=[];const s=setup((...args)=>{calls.push(args);return calls.length===1?new Promise((r,j)=>reject=j):Promise.resolve({found:true});});const p=s.c.requestProfileBootstrap('/users/me?bootstrap=1');s.visibility(true);reject(aborted());await new Promise(setImmediate);assert.equal(calls.length,1);s.visibility(false);assert.equal((await p).found,true);assert.equal(calls.length,2);assert.equal(calls[0][0],calls[1][0]);assert.equal(s.listeners.size,0);});
test('return before old timeout still starts a fresh bounded attempt',async()=>{let reject,calls=0;const s=setup(()=>++calls===1?new Promise((r,j)=>reject=j):Promise.resolve({found:true}));const p=s.c.requestProfileBootstrap('/bootstrap');s.visibility(true);s.visibility(false);reject(aborted());await p;assert.equal(calls,2);assert.equal(s.listeners.size,0);});
test('foreground timeout retries once, and a persistent resumed failure is surfaced',async()=>{let calls=0;const s=setup(async()=>{calls++;throw aborted();});await assert.rejects(s.c.requestProfileBootstrap('/bootstrap'));assert.equal(calls,2);s.visibility(true);const p=s.c.requestProfileBootstrap('/bootstrap');await new Promise(setImmediate);s.visibility(false);await assert.rejects(p);assert.equal(calls,4);assert.equal(s.listeners.size,0);});
test('background authorization refusal is never retried',async()=>{let calls=0;const s=setup(async()=>{calls++;throw Object.assign(Error(),{status:403});});s.visibility(true);await assert.rejects(s.c.requestProfileBootstrap('/bootstrap'));assert.equal(calls,1);assert.equal(s.listeners.size,0);});

test('foreground network failure recovers without reload and only retries the same read',async()=>{const calls=[];const s=setup(async(...args)=>{calls.push(args);if(calls.length===1)throw Object.assign(Error('network'),{name:'TypeError'});return {found:true};});assert.equal((await s.c.requestProfileBootstrap('/users/me?telegram_id=77&bootstrap=1')).found,true);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);assert.equal(s.listeners.size,0);});
test('offline failure does not launch a futile retry',async()=>{let calls=0;const s=setup(async()=>{calls++;throw aborted();});s.c.navigator={onLine:false};await assert.rejects(s.c.requestProfileBootstrap('/users/me?bootstrap=1'));assert.equal(calls,1);assert.equal(s.listeners.size,0);});

test('plain WebView Error without an HTTP result retries one read after a short pause',async()=>{
 const calls=[],timers=[];
 const s=setup(async url=>{calls.push(url);if(calls.length===1)throw Error('offline route');return {found:true,is_member:true};});
 s.c.setTimeout=(fn,ms)=>{timers.push(ms);fn()};
 const url='/users/me?telegram_id=7&bootstrap=1';
 assert.equal((await s.c.requestProfileBootstrap(url)).is_member,true);
 assert.deepEqual(calls,[url,url]);assert.deepEqual(timers,[900]);
});
test('failed bootstrap does not retry application failures, access decisions, offline or stale identity',async()=>{
 for(const patch of [{code:'invalid_response'},{status:401},{status:403},{status:502},{rfTrace:[{phase:'headers',http:403}]},{offline:true},{switched:true}]){
  let reads=0;
  const s=setup(async()=>{reads++;throw Object.assign(Error(),patch)});
  s.c.telegramId=7;s.c.navigator={onLine:!patch.offline};
  s.c.setTimeout=fn=>{if(patch.switched)s.c.telegramId=8;fn()};
  await assert.rejects(s.c.requestProfileBootstrap('/users/me?telegram_id=7&bootstrap=1'));
  assert.equal(reads,1,JSON.stringify(patch));
 }
});
test('plain profile failure is bounded when the network stays unavailable',async()=>{
 let reads=0;const s=setup(async()=>{reads++;throw Error()});s.c.setTimeout=fn=>fn();
 await assert.rejects(s.c.requestProfileBootstrap('/users/me?bootstrap=1'));
 assert.equal(reads,2);
});
