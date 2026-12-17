const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../rf-parallel.js'),'utf8').split('\n(function(){')[0];
function setup(steps, submit = async()=>Response.json({status:'ok'})) {
  const calls = [], writes = [];
  const c = {module:{exports:{}},URL,Request,Response,Headers,AbortController,DOMException,Date,crypto:require('node:crypto').webcrypto,
    setTimeout:(fn,ms)=>setTimeout(fn,ms>=500 && ms<=2500 ? 1 : ms),clearTimeout};
  vm.runInNewContext(source,c);
  const primary='https://primary.test', reserve='https://reserve.test';
  const client=c.module.exports.createRFParallelTransport({
    endpoints:[primary,reserve],storage:{getItem:()=>JSON.stringify({active:1,returnBarrier:18})},
    timeoutMs:40,
    fetch:async(url,params)=>{
      calls.push(url);
      if(url===primary+'/rf/readiness'){
        const seq=steps.shift();
        if(seq==='offline')throw new Error('offline');
        return Response.json({protocol:2,node:'selectel',ready:true,peer_seq:seq,own_seq:12});
      }
      writes.push({url,params});return submit(params);
    }
  });
  const run=(opts={})=>client.request(primary+'/subscription/card-change',{
    method:'POST',body:JSON.stringify({telegram_id:1,expected_offer:'card30'}),...opts});
  return {run,calls,writes};
}
test('card30 waits out short replication lag before making one primary request',async()=>{
  const {run,calls,writes}=setup([17,'offline',18]);
  assert.equal((await run()).status,200);
  assert.equal(calls.length,4);assert.equal(writes.length,1);
  const {url,params}=writes[0];
  assert.equal(url,'https://primary.test/subscription/card-change');
  assert.equal(params.headers.get('x-rf-min-timeweb'),'18');
  assert.equal(JSON.parse(params.body).expected_offer,'card30');
});
test('lagging owner never receives a write and UI can distinguish unsent from ambiguous',async()=>{
  const {run,calls,writes}=setup([17,17,17,17]);
  await assert.rejects(run(),e=>e.cardNotSent==='sync');
  assert.equal(calls.length,4);assert.equal(writes.length,0);
});
test('Back or changed account during readiness prevents submission',async()=>{
  const {run,calls,writes}=setup([18]);
  let current=true;
  const task=run({rfCardCurrent:()=>current});
  current=false;
  await assert.rejects(task,{name:'AbortError'});
  assert.equal(calls.length,1);assert.equal(writes.length,0);
});
test('no automatic replay after a rejected, interrupted or ambiguous card change',async()=>{
  for(const status of [0,401,409,425,502]){
    const {run,writes}=setup([18],async()=>{if(!status)throw new TypeError('offline');return Response.json({},{status})});
    if(!status)await assert.rejects(run(),e=>e.name==='TypeError'&&!e.cardNotSent);
    else assert.equal((await run()).status,status);
    assert.equal(writes.length,1);
  }
});
test('missing health response after dispatch does not cancel a slow accepted change',async()=>{
  const {run,calls}=setup([18,'offline'],async({signal})=>{
    await new Promise(resolve=>setTimeout(resolve,85));
    assert(!signal.aborted);return Response.json({ok:true});
  });
  assert.equal((await run()).status,200);
  assert.equal(calls.length,2);
});

const owner='https://selectel-api.youselllikeagod-magazine.ru';
const alternate='https://api.youselllikeagod-magazine.ru';
const other='https://standby.test';
const change='/subscription/card-change';
function cardRoute(probe, submit, aliases=[alternate]){
  const calls=[],writes=[];
  const c={module:{exports:{}},URL,Request,Response,Headers,AbortController,DOMException,Date,crypto:require('node:crypto').webcrypto,
    setTimeout:(f,n)=>setTimeout(f,[500,1300,2500].includes(n)?1:n),clearTimeout};
  vm.runInNewContext(source,c);
  const api=c.module.exports.createRFParallelTransport({
    endpoints:[owner,other],aliases,timeoutMs:25,storage:{getItem:()=>JSON.stringify({active:1,returnBarrier:18})},
    fetch:async(url,params)=>{
      if(url.endsWith('/rf/readiness')){
        calls.push(url);assert(!params.headers&&!params.body&&!params.method);
        return probe(new URL(url).origin,params.signal);
      }
      writes.push({url,params});return submit(params);
    }
  });
  const run=(opts={})=>api.request(other+change,{method:'POST',body:JSON.stringify({telegram_id:1,expected_offer:'card30'}),...opts});
  return {run,calls,writes};
}
const ready=(node='selectel',seq=18)=>Response.json({node,peer_seq:seq,own_seq:12,protocol:2,ready:true});
const offline=()=>{throw new TypeError('network')};
test('card30 falls back only before submission, to the verified owner with original barrier and key',async()=>{
  for(const kind of ['network','timeout']){
    const t=cardRoute((base,signal)=>base===alternate?ready():kind==='network'?offline():
      new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('timeout','AbortError')))),()=>Response.json({}));
    await t.run({headers:{'Idempotency-Key':'single'}});
    assert.equal(t.calls.length,2);assert.equal(t.writes.length,1);
    const {url,params}=t.writes[0];
    assert.equal(url,alternate+change);
    assert.equal(params.headers.get('x-rf-min-timeweb'),'18');
    assert.equal(params.headers.get('Idempotency-Key'),'single');
    assert.equal(params.redirect,'error');
    assert.equal(JSON.parse(params.body).expected_offer,'card30');
  }
});
test('wrong node, lag, blocked network, explicit refusal or missing pin never authorizes a write',async()=>{
  for(const [probe,aliases] of [
    [b=>b===owner?offline():ready('timeweb')],[b=>b===owner?offline():ready('selectel',17)],
    [offline],[b=>b===owner?Response.json({},{status:503}):ready()],
    [b=>b===owner?ready('selectel',17):ready()],[b=>b===owner?offline():ready(),['https://unexpected.test']]
  ]){
    const t=cardRoute(probe,()=>Response.json({}),aliases);
    await assert.rejects(t.run(),e=>e.cardNotSent&&e.cardProbes.split(',').length===4&&!e.cardProbes.includes('https'));
    assert.equal(t.writes.length,0);
  }
});
test('a late alias readiness cannot outlive Back, and a lost POST is never retried',async()=>{
  let current=true;
  const cancelled=cardRoute(b=>{if(b===owner)return offline();current=false;return ready()},()=>Response.json({}));
  await assert.rejects(cancelled.run({rfCardCurrent:()=>current}),{name:'AbortError'});
  assert.equal(cancelled.writes.length,0);
  const lost=cardRoute(b=>b===owner?offline():ready(),offline);
  await assert.rejects(lost.run(),e=>e.name==='TypeError'&&!e.cardNotSent);
  assert.equal(lost.writes.length,1);
});
