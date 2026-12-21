const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function fixture(active=false,fail=false){
 const calls=[],view={innerHTML:'',classList:{contains:()=>true}};
 const state={profile:{active,entitled:active},config:{cards:3,activity_multiplier:1.5},mastermind:{required:false}};
 const ctx={window:{scrollTo(){}},document:{querySelector:()=>null,getElementById:id=>id==='view-premium'?view:null,addEventListener(){}},API_URL:'https://test',sessionHeaders:()=>({}),switchView(){},isMember:true,console,
 apiRequest:async(url,opt)=>{calls.push([url,opt.method]);if(url.endsWith('/interest')&&fail)throw Error('offline');return url.endsWith('/goals')?{items:[],points:0,goal:null}:state;}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../premium.js'),'utf8'),ctx);
 return {api:ctx.window.ClubPremium,calls,view};
}
const settle=()=>new Promise(r=>setImmediate(r));
test('opening offer records once without blocking rendering',async()=>{
 const f=fixture();await f.api.open();await settle();await f.api.open();await settle();
 assert.equal(f.calls.filter(x=>x[0].endsWith('/interest')).length,1);
 assert.equal(f.calls.find(x=>x[0].endsWith('/interest'))[1],'POST');
});
test('background membership checks and unrelated screens are not interest',async()=>{
 const f=fixture();await f.api.refreshMastermind();await f.api.open('goals');assert.match(f.view.innerHTML,/нет доступных целей/);await f.api.open('notifications');await settle();
 assert.equal(f.calls.filter(x=>x[0].endsWith('/interest')).length,0);
});
test('existing premium does not announce interest',async()=>{
 const f=fixture(true);await f.api.open();await settle();assert.equal(f.calls.filter(x=>x[0].endsWith('/interest')).length,0);
});
test('failed notice does not break offer and later opening can retry',async()=>{
 const f=fixture(false,true);await f.api.open();await settle();await f.api.open();await settle();
 assert.equal(f.calls.filter(x=>x[0].endsWith('/interest')).length,2);
});

test('profile premium links describe benefits without offering a second purchase',async()=>{
 for(const active of [false,true]){
  const f=fixture(active);await f.api.open('info');
  assert.match(f.view.innerHTML,/Оформление и ссылки/);
  assert.equal(f.view.innerHTML.includes('data-vp="checkout"'),!active);
  assert(!f.calls.some(([url])=>url.includes('/orders')));
 }
});

test('premium links on both member pages target a single benefits section',async()=>{
 for(const active of [false,true]){
  const f=fixture(active);
  await f.api.open('offer');
  assert.equal(f.view.innerHTML.match(/id="vp-benefits"/g)?.length,1);
  assert.match(f.view.innerHTML,/data-vp-info>VIP · ПРЕМИУМ<\/a>/);
  assert.match(f.view.innerHTML,/data-vp-info>премиум<\/a>/);
 }
});
test('checkout links are separate from the purchase action and consent starts unchecked',async()=>{
 const f=fixture();await f.api.open('checkout');
 assert.match(f.view.innerHTML,/<input id="vp-consent" type="checkbox"><span>[^<]+<a [^>]+data-vp-info>премиум<\/a>/);
 assert.doesNotMatch(f.view.innerHTML,/<button[^>]*data-vp="buy"[^>]*>[^<]*<a/);
 assert(!f.calls.some(([url])=>url.endsWith('/buy')));
});
test('journal and archive are direct actions only for active premium',async()=>{
 for(const active of [false,true]){
  const f=fixture(active);
  await f.api.open();
  const html=f.view.innerHTML;
  assert.equal(html.includes('data-vp="journal"'),active);
  assert.equal(html.includes('data-vp="archive"'),active);
  if(!active)assert.match(html,/архивные лекции доступны сразу/);
 }
});
