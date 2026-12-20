const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../premium.js'),'utf8');
function fixture(){
 const requests=[],handlers=[],buttons=[];
 let active='portal';
 const view={classList:{contains:()=>active==='premium'},querySelectorAll:()=>buttons};
 const ctx={window:{scrollTo(){}},telegramId:42,API_URL:'/api',sessionHeaders:()=>({}),
  document:{querySelector:()=>null,getElementById:id=>id==='view-premium'?view:null,
   addEventListener(type,fn){if(type==='click')handlers.push(fn)}},
  switchView(v){active=v},setTimeout(){},
  apiRequest(url,opt){requests.push([url,opt.method,JSON.parse(opt.body)]);return ctx.reply()},
  reply:()=>({ok:true,enabled:false})};
 vm.runInNewContext(src,ctx);
 const api=ctx.window.ClubPremium;
 return {api,ctx,view,requests,active:()=>active,open:()=>api.open('notifications'),
  async choose(name){
   await handlers[0]({target:{closest:q=>q.startsWith('[data-vp],')?{dataset:{vp:name}}:null}});
   await new Promise(resolve=>setImmediate(resolve));
  }};
}
test('bot hint route works without premium data or a preference write on entry',async()=>{
 const f=fixture();await f.open();
 assert.equal(f.requests.length,0);
 assert.match(f.view.innerHTML,/data-vp="back"/);
 assert.match(f.view.innerHTML,/data-vp="unsubscribe"/);
 assert.match(f.view.innerHTML,/data-vp="subscribe"/);
 assert(f.api.back());assert.equal(f.active(),'portal');
 assert(!f.api.back());
});
test('only an exact acknowledgement updates the hint preference and offers the inverse',async()=>{
 const f=fixture();await f.open();
 for(const reply of [undefined,{}, {ok:false,enabled:false},{ok:true,enabled:true},{ok:true,enabled:0}]){
  f.ctx.reply=()=>reply;await f.choose('unsubscribe');
  assert.match(f.view.innerHTML,/Не удалось подтвердить/);
 }
 f.ctx.reply=()=>({ok:true,enabled:false});await f.choose('unsubscribe');
 assert.deepEqual(f.requests.at(-1),['/api/introduction/notifications','POST',{enabled:false}]);
 assert.match(f.view.innerHTML,/Подсказки отключены/);assert.doesNotMatch(f.view.innerHTML,/data-vp="unsubscribe"/);
 f.ctx.reply=()=>({ok:true,enabled:true});await f.choose('subscribe');
 assert.deepEqual(f.requests.at(-1)[2],{enabled:true});
 assert.doesNotMatch(f.view.innerHTML,/data-vp="subscribe"/);
});
test('one request survives back, no navigation on completion, choices stay with their owner',async()=>{
 const f=fixture();await f.open();
 let release;f.ctx.reply=()=>new Promise(resolve=>release=resolve);
 await f.choose('unsubscribe');await f.choose('subscribe');
 assert.equal(f.requests.length,1);assert(f.api.back());
 release({ok:true,enabled:false});await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.active(),'portal');await f.open();
 assert.match(f.view.innerHTML,/Подсказки отключены/);
 f.ctx.telegramId=77;await f.open();
 assert.doesNotMatch(f.view.innerHTML,/Подсказки отключены/);
});
