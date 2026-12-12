const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('async function submitDonation(){'), html.indexOf('/* ═',html.indexOf('async function refreshPurchasedPoints')));
function setup(peer=7){
 const window={innerHeight:844},nodes={},calls=[],opened=[];
 const el=id=>nodes[id]??={getBoundingClientRect(){return {bottom:0,height:0}},focus(){},reset(){},elements:[]};
 const ctx={window,document:{getElementById:el},telegramId:peer,API_URL:'https://test',sessionHeaders:()=>({'X-Session':'test'}),
  apiRequest:async (url,opt)=>{calls.push([url,JSON.parse(opt.body),opt.headers]);return {link:'https://payform.ru/test'}},
  ClubPaymentNavigation:{isPayment:u=>u==='https://payform.ru/test'},openUrl:u=>opened.push(u)};
 vm.runInNewContext(code,ctx);
 const input=el('donate-amount');input.valueAsNumber=245;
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
