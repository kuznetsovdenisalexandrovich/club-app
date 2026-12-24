const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../premium.js','utf8');
function checkout(){
 let page='portal',listener,focus='',markup='',post;
 const controls={};
 const el=q=>controls[q]??={checked:false,disabled:false,dataset:{},getBoundingClientRect:()=>({top:240,bottom:275}),focus(){focus=q}};
 const view={classList:{contains:()=>page==='premium'},get innerHTML(){return markup},set innerHTML(s){markup=s;controls['vp-consent']=undefined}};
 const calls=[],session=new Map();
 const ctx={window:{scrollY:0,scrollTo(x,y){this.scrollY=y},scrollBy(x,y){this.scrollY+=y}},document:{
  getElementById:id=>id==='view-premium'?view:id==='view-profile'?null:el(id),
  querySelector:q=>el(q),querySelectorAll:()=>[],addEventListener(k,f){if(k==='click'&&!listener)listener=f}
 },telegramId:123,API_URL:'/api',sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)},crypto:{randomUUID:()=>String(calls.length)+'-fixture-id'},
 switchView(name){page=name},innerHeight:900,
 async apiRequest(url,opt){
  if(url.endsWith('/buy')){calls.push(JSON.parse(opt.body));return post()}
  return {config:{year_rubles:10000,year_points:25000,forever_rubles:25000,forever_points:62500,gift_points:5000,revision:1},profile:{active:false},mastermind:{}};
 }};
 vm.runInNewContext(source,ctx);
 const api=ctx.window.ClubPremium;
 return {api,ctx,view,calls,focus:()=>focus,page:()=>page,reply:f=>post=f,consent:()=>el('vp-consent'),
 click:(vp,vpPlan)=>listener({target:{closest:q=>q.startsWith('[data-vp],')?{dataset:{vp,vpPlan}}:null}})};
}
test('Checkout goes back to the exact offer and restores the trigger without a purchase',async()=>{
 for(const origin of ['offer','info']){
  const f=checkout();await f.api.open(origin);f.ctx.window.scrollY=644;
  await f.click('checkout');assert.match(f.view.innerHTML,/data-vp="back"/);
  assert(f.api.back());assert.equal(f.page(),'premium');assert.equal(f.ctx.window.scrollY,644);
  assert.match(f.focus(),/checkout/);assert.match(f.view.innerHTML,/Выбрать премиум/);
  assert(f.api.back());assert.equal(f.page(),'portal');assert.equal(f.calls.length,0);
 }
});
test('Switching payment terms keeps the action in view and never carries consent to a new amount',async()=>{
 const f=checkout();await f.api.open();await f.click('checkout');f.ctx.window.scrollY=312;
 await f.click('buy');assert.equal(f.calls.length,0);
 f.consent().checked=true;f.consent().onchange();assert.equal(f.ctx.document.getElementById('vp-status').textContent,'');
 await f.click(null,'year');assert(f.consent().checked);
 await f.click(null,'forever');assert(!f.consent().checked);assert.match(f.view.innerHTML,/data-vp-plan="forever" aria-pressed="true"/);
 assert.match(f.view.innerHTML,/Перейти к оплате · 25\s000 ₽/);
 f.consent().checked=true;await f.click('currency');assert(!f.consent().checked);
 assert.match(f.focus(),/currency/);assert.match(f.view.innerHTML,/Купить за 62\s500 баллов/);
 assert.equal(f.calls.length,0);
});
test('An in-flight payment locks terms but cannot reopen checkout after Back',async()=>{
 const f=checkout();await f.api.open();await f.click('checkout');f.consent().checked=true;
 let finish;f.reply(()=>new Promise(r=>finish=r));
 const pending=f.click('buy');await f.click(null,'forever');await f.click('currency');await f.click('buy');
 assert.match(f.view.innerHTML,/data-vp-plan="year" aria-pressed="true"/);
 assert.equal(f.calls.length,1);assert(f.consent().disabled);assert(f.api.back());
 finish({status:'pending',order_id:'sample'});await pending;
 assert.match(f.view.innerHTML,/Выбрать премиум/);assert.doesNotMatch(f.view.innerHTML,/Проверяем оплату/);
});
test('Pending returns one level and preserves the request ID for a deliberate retry',async()=>{
 const f=checkout();await f.api.open();await f.click('checkout');
 f.reply(()=>({status:'pending',order_id:'sample'}));f.consent().checked=true;
 f.ctx.window.scrollY=417;await f.click('buy');assert.match(f.view.innerHTML,/Проверяем оплату/);
 assert(f.api.back());assert.equal(f.ctx.window.scrollY,417);assert(!f.consent().checked);assert.equal(f.calls.length,1);
 f.consent().checked=true;await f.click('buy');assert.equal(f.calls[1].request_id,f.calls[0].request_id);
});
