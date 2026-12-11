const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const src=fs.readFileSync(require('path').join(__dirname,'../rf-parallel.js'),'utf8');
const core=src.slice(src.indexOf('(function(root){'),src.indexOf(';',src.indexOf('})(typeof globalThis'))+1);
function setup(mode){
 const calls=[];let creates=0;
 const c={module:{exports:{}},URL,Request,Response,Headers,AbortController,DOMException,setTimeout,clearTimeout,Date,crypto:require('crypto').webcrypto};vm.createContext(c);vm.runInContext(core,c);
 const fetch=async(url,o)=>{
  calls.push({url,o});const primary=url.includes('primary');
  if(url.endsWith('/rf/readiness')){
   if(mode==='dead'&&primary||mode==='bothdead')throw TypeError('offline');
   if(mode==='slow'&&primary)return new Promise((_,reject)=>o.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError'))));
   return Response.json({protocol:2,node:primary?'selectel':'timeweb',ready:true,own_seq:20,peer_seq:mode==='barrier'?0:20,checkout_lookup:1});
  }
  if(url.endsWith('/lookup'))return Response.json({status:'pending',checkout_id:'same',payment_url:'https://test.payform.ru/same'},{status:mode==='missing'?404:200});
  creates++;if(['lost','missing'].includes(mode))throw TypeError('lost response');
  return Response.json({status:'pending'},{status:201});
 };
 const storage={getItem:()=>mode==='barrier'?JSON.stringify({active:0,returnBarrier:10}):null,setItem:()=>{}};
 const t=c.module.exports.createRFParallelTransport({endpoints:['https://primary.test','https://reserve.test'],fetch,storage,timeoutMs:40,hedgeMs:5});
 return {calls,t,creates:()=>creates,run:signal=>t.request('https://primary.test/payments/checkouts',{method:'POST',headers:{'Idempotency-Key':'app-same-request'},body:JSON.stringify({request_id:'app-same-request',plan:'trial',source:'app',tg_init:'signed'}),signal})};
}
for(const mode of ['dead','slow','barrier'])test(mode+': only ready reserve receives the write',async()=>{const s=setup(mode);assert.equal((await s.run()).status,201);const writes=s.calls.filter(c=>c.url.endsWith('/checkouts'));assert.equal(writes.length,1);assert(writes[0].url.includes('reserve'));assert.equal(writes[0].o.headers.get('Idempotency-Key'),'app-same-request');assert.equal(s.t.state().active,'timeweb');});
test('healthy primary: one probe and one write',async()=>{const s=setup('ok');assert.equal((await s.run()).status,201);assert.equal(s.calls.length,2);assert.equal(s.creates(),1);});
test('blocked health paths do not disable working checkout',async()=>{const s=setup('bothdead');assert.equal((await s.run()).status,201);assert.equal(s.creates(),1);});
test('lost response: read same persisted order without provider replay',async()=>{const s=setup('lost');const r=await s.run();assert.equal((await r.json()).checkout_id,'same');assert.equal(s.creates(),1);const read=s.calls.find(c=>c.url.endsWith('/lookup'));assert(read.url.includes('reserve'));assert.equal(read.o.headers.has('Idempotency-Key'),false);assert.equal(JSON.parse(read.o.body).request_id,'app-same-request');});
test('unreplicated or missing order: never creates another',async()=>{const s=setup('missing');await assert.rejects(s.run());assert.equal(s.creates(),1);});
test('cancelled caller: no probes or writes',async()=>{const s=setup('ok'),a=new AbortController();a.abort();await assert.rejects(s.run(a.signal),e=>e.name==='AbortError');assert.equal(s.calls.length,0);});
