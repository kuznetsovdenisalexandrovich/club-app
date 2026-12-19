const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('async function submitDonation(){'), html.indexOf('/* ═',html.indexOf('async function refreshPurchasedPoints')));
function setup(peer=7){
 const window={innerHeight:844},nodes={},calls=[],opened=[];
 const el=id=>nodes[id]??={getBoundingClientRect(){return {bottom:0,height:0}},focus(){},reset(){},elements:[]};
 const ctx={window,document:{getElementById:el,querySelectorAll:()=>[]},telegramId:peer,API_URL:'https://test',sessionHeaders:()=>({'X-Session':'test'}),
  apiRequest:async (url,opt)=>{calls.push([url,JSON.parse(opt.body),opt.headers]);return {link:'https://payform.ru/test'}},
  ClubPaymentNavigation:{isPayment:u=>u==='https://payform.ru/test'},openUrl:u=>opened.push(u)};
 vm.runInNewContext(code,ctx);
 const input=el('donate-amount');
 Object.defineProperty(input,'valueAsNumber',{get(){return Number(this.value)},set(n){this.value=String(n)}});
 input.valueAsNumber=245;
 return {ctx,input,calls,opened};
}
test('points payment is one-time, repeated clicks reopen the same order',async()=>{
 const {ctx,input,calls,opened}=setup(-123);
 await Promise.all([ctx.submitDonation(),ctx.submitDonation()]);
 await ctx.submitDonation();
 assert.equal(calls.length,1);assert.equal(opened.length,2);
 assert.deepEqual(calls[0].slice(0,2),['https://test/donate',{telegram_id:-123,amount:245}]);
 assert.equal(calls[0][2]['X-Session'],'test');
 input.valueAsNumber=10;await ctx.submitDonation();assert.equal(calls.length,2);
});
test('guest and invalid amounts do not start checkout',async()=>{
 for(const [id,n] of [[null,100],[7,NaN],[7,9],[7,15.1],[7,2147483648]]){
  const {ctx,input,calls}=setup(id);input.valueAsNumber=n;await ctx.submitDonation();assert.equal(calls.length,0);
 }
});
test('discard late checkout after leaving or switching accounts',async()=>{
 for(const leave of [ctx=>ctx.resetPointsPurchase(),ctx=>ctx.telegramId=8]){
  const {ctx,opened}=setup();const pending=ctx.submitDonation();leave(ctx);await pending;assert.equal(opened.length,0);
 }
});

test('quick amounts change the quote without creating an order and allow manual edits',async()=>{
 const {ctx,input,calls}=setup();
 const options=[...html.matchAll(/<button type="button"[^>]+onclick="selectPointsAmount\((\d+)\)"/g)].map(m=>Number(m[1]));
 assert.deepEqual(options,[1000,5000,10000]);
 for(const n of options){
  ctx.selectPointsAmount(n);
  assert.equal(input.valueAsNumber,n);
  assert.equal(ctx.document.getElementById('donate-btn').textContent,'Оплатить '+n.toLocaleString('ru-RU')+' ₽');
 }
 assert.equal(calls.length,0);
 input.valueAsNumber=351;
 const pending=ctx.submitDonation();ctx.selectPointsAmount(1000);await pending;
 assert.equal(input.valueAsNumber,351);assert.equal(calls[0][1].amount,351);
});

test('a confirmed balance refresh updates all counters and invalidates earlier history only on change',async()=>{
 const {ctx}=setup();
 const events=[];
 Object.assign(ctx,{
  points:100,rewardsBalanceEpoch:2,pointsRewardRead:1,
  loadRewardsData:async()=>({points:110,rewards:[]}),
  showRewardBalance:n=>{ctx.points=n;events.push(['balance',n]);},
  rewardsListHtml:()=>'',loadPointsFeed:()=>events.push(['feed',ctx.rewardsBalanceEpoch])
 });
 await ctx.refreshPurchasedPoints();
 await ctx.refreshPurchasedPoints();
 assert.deepEqual(events,[['balance',110],['feed',3],['balance',110],['feed',3]]);
 assert.equal(ctx.document.getElementById('donate-refresh').disabled,false);
});
