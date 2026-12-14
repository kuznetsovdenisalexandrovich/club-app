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
