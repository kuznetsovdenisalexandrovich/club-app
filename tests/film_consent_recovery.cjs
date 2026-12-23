const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../legal-center.js','utf8');
const ok={data:true,data_declined:false,version:'2026-11-15-v1',can_receive:false,ads:false,mailing:false};
function fixture({platform='tg',direct=true,online=true}={}){
 const calls=[],writes=[],shown=[],played=[];
 const launch=id=>'user='+encodeURIComponent(JSON.stringify({id}))+'&start_param=film';
 const ctx={
  window:null,APP_TEXTS:{},Telegram:{WebApp:{initData:platform==='tg'?launch(7):''}},
  isInsideVk:()=>platform==='vk',vkLaunchQuery:()=>'vk_user_id=7',tgLaunchData:()=>'',
  location:{search:''},URLSearchParams,AbortController,DOMException,navigator:{onLine:online},
  addEventListener(){},setInterval(){},setTimeout,clearTimeout,crypto:{randomUUID:()=> 'example'},
  localStorage:{getItem(){return null},setItem(k){writes.push(k)},removeItem(){}},
  filmBrowseDeferred:()=>direct,apiRequest:(url,opts,limit)=>new Promise((resolve,reject)=>{
    calls.push({payload:JSON.parse(opts.body),limit,resolve,reject});
  }),shown,played
 };
 ctx.window=ctx;
 vm.runInNewContext(source.replace(/}\)\(\);\s*$/,`
   legalShowModal=()=>{modal={};shown.push(1)};
   window.start=()=>ensureClubFilmConsent(()=>played.push(1));
   window.clearChoice=filmClearChoice;
   window.cancel=()=>legalClose(false);
 })();`),ctx);
 return {ctx,calls,writes,shown,played,change:()=>{ctx.Telegram.WebApp.initData=launch(8)}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
for(const platform of ['tg','vk'])test(platform+' recovers only current data permission, without mailing or local writes',async()=>{
 const x=fixture({platform});await tick();assert.equal(x.calls.length,1);
 const first=x.calls[0];
 assert.deepEqual(Object.keys(first.payload).sort(),['launch','platform']);
 assert.equal(first.payload.platform,platform);assert(first.limit<=2000);
 assert.equal(x.ctx.start(),false);assert.equal(x.ctx.start(),false);
 first.resolve(ok);await tick();
 assert.equal(x.played.length,1);assert.equal(x.ctx.start(),true);
 assert.equal(x.shown.length,0);assert.equal(x.calls.length,1);assert.equal(x.writes.length,0);
 x.ctx.clearChoice();assert.equal(x.ctx.start(),false);await tick();assert.equal(x.calls.length,2);
 x.calls[1].resolve({...ok,data:false,data_declined:true});await tick();assert.equal(x.shown.length,1);
});
test('unknown, stale, declined and mailing-only states still require an explicit choice',async()=>{
 for(const data of [{},null,{...ok,version:'old'},{...ok,data_declined:true},{...ok,data:false,can_receive:true},{...ok,data:'true'}]){
  const x=fixture();x.ctx.start();await tick();x.calls[0].resolve(data);await tick();
  assert.equal(x.shown.length,1);assert.equal(x.played.length,0);assert.equal(x.writes.length,0);
 }
});
test('no account read on unsigned web, offline or unrelated launch',async()=>{
 for(const opts of [{platform:'web'},{online:false},{direct:false}]){
  const x=fixture(opts);await tick();assert.equal(x.calls.length,0);
  if(opts.direct!==false){x.ctx.start();assert.equal(x.shown.length,1)}
 }
});
test('late response cannot resume after switching accounts, revoking or leaving',async()=>{
 for(const act of [x=>x.change(),x=>x.ctx.clearChoice(),x=>x.ctx.cancel()]){
  const x=fixture();x.ctx.start();await tick();act(x);x.calls[0].resolve(ok);await tick();
  assert.equal(x.shown.length,0);assert.equal(x.played.length,0);assert.equal(x.writes.length,0);
 }
});
test('on lookup failure show local prompt and do not write',async()=>{
 const x=fixture();x.ctx.start();await tick();x.calls[0].reject(Error('offline'));await tick();
 assert.equal(x.shown.length,1);assert.equal(x.played.length,0);assert.equal(x.writes.length,0);
});
