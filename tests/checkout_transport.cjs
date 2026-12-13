global.window={__rfTransport:true};
const assert=require('node:assert/strict'),{test}=require('node:test');const {createRFParallelTransport}=require(process.env.TRANSPORT||'../rf-parallel.js');
const endpoints=['https://a.test','https://b.test'];const response=(n=200,d={ok:true})=>new Response(JSON.stringify(d),{status:n,headers:{'Content-Type':'application/json'}});
function pending(signal,ms=60){return new Promise((resolve,reject)=>{let timer;const abort=()=>{clearTimeout(timer);reject(new DOMException('Aborted','AbortError'))};signal.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve(response())},ms)})}
function config(fetch,extra={}){return createRFParallelTransport({endpoints,fetch,timeoutMs:10,checkoutTimeoutMs:160,storage:{getItem(){return null}},...extra})}
for(const path of ['/payments/checkouts','/nurture/offers/checkout','/payments/checkouts/'+'a'.repeat(24)+'/resume'])test('slow authenticated checkout ignores unavailable readiness '+path,async()=>{let probes=0,writes=0;const api=config((url,o)=>{if(url.endsWith('/readiness')){probes++;return Promise.reject(Error('blocked'))}writes++;return pending(o.signal)});const r=await api.request(endpoints[0]+path,{method:'POST',headers:{'Idempotency-Key':'test-checkout-1'},body:'{}'});assert.equal(r.status,200);assert.equal(probes,path==='/payments/checkouts'?2:0);assert.equal(writes,1)});
test('hard deadline cancels once, never replays ambiguous checkout',async()=>{let calls=0;const api=config((url,o)=>{if(url.endsWith('/readiness'))return Promise.resolve(response(200,{protocol:2,node:url.includes('a.test')?'selectel':'timeweb',ready:true,own_seq:0,peer_seq:0}));calls++;return pending(o.signal,200)},{checkoutTimeoutMs:25});await assert.rejects(api.request(endpoints[0]+'/payments/checkouts',{method:'POST',headers:{'Idempotency-Key':'test-checkout-1'},body:'{}'}),{name:'AbortError'});assert.equal(calls,1)});
test('caller cancellation still wins',async()=>{let calls=0;const api=config((url,o)=>{calls++;return pending(o.signal,200)}),controller=new AbortController();const task=api.request(endpoints[0]+'/payments/checkouts',{method:'POST',headers:{'Idempotency-Key':'test-checkout-1'},body:'{}',signal:controller.signal});setTimeout(()=>controller.abort(),5);await assert.rejects(task,{name:'AbortError'});assert.equal(calls,1)});
test('confirmed pre-execution 425 retains safe reserve retry and original body/key',async()=>{let sent=[];const api=config(async(url,o)=>{if(url.endsWith('/readiness'))return response(200,{protocol:2,node:url.includes('a.test')?'selectel':'timeweb',ready:true,own_seq:0,peer_seq:0});sent.push({url,key:o.headers.get('Idempotency-Key'),body:o.body});return response(sent.length===1?425:200)});assert.equal((await api.request(endpoints[0]+'/payments/checkouts',{method:'POST',headers:{'Idempotency-Key':'test-checkout-1'},body:'same'})).status,200);assert.equal(sent.length,2);assert.equal(sent[0].key,sent[1].key);assert.equal(sent[0].body,sent[1].body)});
test('provider 502 is not replayed',async()=>{let calls=0;const api=config(async(url)=>{if(url.endsWith('/readiness'))return response(200,{protocol:2,node:url.includes('a.test')?'selectel':'timeweb',ready:true,own_seq:0,peer_seq:0});calls++;return response(502)});assert.equal((await api.request(endpoints[0]+'/payments/checkouts',{method:'POST',headers:{'Idempotency-Key':'test-checkout-1'}})).status,502);assert.equal(calls,1)});

const cfgPath='/payments/config';
const providers={version:1,regular:'server',campaign:'salebot',portal_enabled:false};
const readyTw={protocol:2,node:'timeweb',ready:true,own_seq:9,peer_seq:9};
test('payment settings on a healthy origin need one read and no probes',async()=>{
 const calls=[],api=config(async url=>{calls.push(url);return response(200,providers)});
 assert.deepEqual(await (await api.request(endpoints[0]+cfgPath)).json(),providers);
 assert.deepEqual(calls,[endpoints[0]+cfgPath]);
});
for(const fault of ['slow','broken JSON','server error','network'])test('payment settings recover via ready reserve on '+fault,async()=>{
 const calls=[],api=config(async (url,o)=>{
   calls.push([(o.method||'GET'),url]);
   if(url===endpoints[1]+'/rf/readiness')return response(200,readyTw);
   if(url===endpoints[1]+cfgPath)return response(200,providers);
   if(fault==='slow')return pending(o.signal,2000);
   if(fault==='broken JSON')return new Response('<html>');
   if(fault==='server error')return response(500);
   throw TypeError('network');
 },{hedgeMs:10});
 assert.deepEqual(await (await api.request(endpoints[0]+cfgPath)).json(),providers);
 assert.deepEqual(calls,[['GET',endpoints[0]+cfgPath],['GET',endpoints[1]+'/rf/readiness'],['GET',endpoints[1]+cfgPath]]);
});
test('payment settings never mask an explicit refusal',async()=>{
 let count=0;const api=config(async()=>{count++;return response(403)});
 assert.equal((await api.request(endpoints[0]+cfgPath)).status,403);assert.equal(count,1);
});
const tw='https://kuznetsovdenisalexandrovich-club-backend-3c7e.twc1.net';
const alt='https://reserve-api.youselllikeagod-magazine.ru';
for(const state of ['offline','not ready','wrong node'])test('payment settings verify alternate and respect readiness: '+state,async()=>{
 const calls=[],api=config(async(url,o)=>{
   calls.push(url);
   if(url===tw+'/rf/readiness'&&state==='not ready')return response(200,{...readyTw,ready:false});
   if(url===alt+'/rf/readiness')return response(200,{...readyTw,node:state==='offline'?'timeweb':'selectel'});
   if(url===alt+cfgPath)return response(200,providers);
   throw TypeError('network');
 },{endpoints:[endpoints[0],tw],aliases:[alt]});
 const task=api.request(endpoints[0]+cfgPath);
 if(state==='offline'){
   assert.deepEqual(await (await task).json(),providers);
   assert.equal(api.state().active,'selectel');
 }else await assert.rejects(task);
 assert.deepEqual(calls,[endpoints[0]+cfgPath,tw+'/rf/readiness',...(state!=='not ready'?[alt+'/rf/readiness']:[]),...(state==='offline'?[alt+cfgPath]:[])]);
});
