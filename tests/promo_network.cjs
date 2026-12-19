const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function setup(apiRequest){
 const els={},getElementById=id=>els[id]??={style:{},classList:{add(){this.open=true},remove(){this.open=false}},toggleAttribute(k,v){this[k]=v}};
 const c={apiRequest,telegramId:7,API_URL:'',promoCode:'trial30-1r',actionIdent:()=>({}),ggGuestKey:()=>'',saleTimerUse(){},track(){},t:x=>x,window:{ClubNonrf:{close(){c.closed=true}}},document:{getElementById},promoGo(){c.checkout=true},openBuyRoute(){c.normal=true}};
 vm.runInNewContext(slice('let promoRevision=', '/* ══ v492')+slice('async function promoOpen()', 'function promoRequestId()'),c);
 return Object.assign(c,{button:getElementById('promo-t1r-btn'),box:getElementById('promo-t1r-overlay')});
}
test('interrupted claim retries same offer, never starts ordinary purchase', async()=>{
 const calls=[],c=setup(async url=>{calls.push(url);if(calls.length===1)throw TypeError();return {ok:true,button:'1 ₽'}});
 await c.promoOpen();assert.equal(c.button.textContent,'Повторить');assert.ok(!c.closed);
 await c.button.onclick();assert.deepEqual(calls,Array(2).fill('/promo/trial30-1r/claim'));
 assert.ok(c.closed && c.box['data-confirmed']);assert.equal(c.button.textContent,'1 ₽');assert.ok(!c.checkout&&!c.normal);
});
test('confirmed business rules keep the regular path',async()=>{
 for(const reason of ['closed','used']){
  const c=setup(async()=>({ok:false,reason}));await c.promoOpen();assert.equal(c.button.textContent,'promo.c.to_pay');assert.ok(!c.normal);c.button.onclick();assert.ok(c.normal);
 }
});
test('closing a retry cancels a late result',async()=>{
 let resolve;const c=setup(()=>new Promise(r=>resolve=r));const p=c.promoOpen();c.closePromoTester();resolve({ok:true});await p;assert.equal(c.box.classList.open,false);assert.ok(!c.closed);
});
test('a late claim belongs to the account that requested it',async()=>{
 const c=setup(async()=>({ok:true,button:'1 ₽'}));
 const pending=c.promoOpen();c.telegramId=8;await pending;
 assert.ok(!c.closed && !c.box.classList.open);
});
test('tester offer reads the response body and can recover from a failed request',async()=>{
 const c=setup();
 vm.runInContext(slice('async function promoTesterOpen()', 'let promoRevision='),c);
 c.fetch=async()=>({ok:false});
 await c.promoTesterOpen();
 assert.equal(c.button.textContent,'Повторить');
 c.fetch=async()=>({ok:true,json:async()=>({ok:true,body:'Тестовый доступ',btn:'Открыть'})});
 await c.button.onclick();
 assert.equal(c.document.getElementById('promo-t1r-body').textContent,'Тестовый доступ');
 assert.equal(c.button.textContent,'Открыть');
 assert.equal(c.button.disabled,false);
});
test('closing the offer while the payment link loads cancels navigation',async()=>{
 const c=setup();
 let complete;
 const pending=new Promise(resolve=>{complete=resolve});
 Object.assign(c,{promoServerOnly:true,promoServerLink:()=>pending,openUrl(){c.opened=true},fetch(){throw Error('unexpected intent')}});
 const start=html.indexOf('async function promoGo()');
 vm.runInContext(html.slice(start,html.indexOf('\n}',start)+2),c);
 const payment=c.promoGo();c.closePromoTester();
 complete({link:'https://example.test/'});await payment;
 assert.ok(!c.opened);
});
