const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function setup(apiRequest){
 const els={},getElementById=id=>els[id]??={style:{},classList:{add(){this.open=true},remove(){this.open=false}},toggleAttribute(k,v){this[k]=v}};
 const c={apiRequest,API_URL:'',promoCode:'trial30-1r',actionIdent:()=>({}),ggGuestKey:()=>'',saleTimerUse(){},track(){},t:x=>x,window:{ClubNonrf:{close(){c.closed=true}}},document:{getElementById},promoGo(){c.checkout=true},openBuyRoute(){c.normal=true}};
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
