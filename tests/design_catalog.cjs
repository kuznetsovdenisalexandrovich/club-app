const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
test('Both brightness modes have four local previews for each premium design',()=>{
 for(const key of ['layers','flow','terra'])for(const theme of ['light','dark'])for(let i=0;i<4;i++){
   const jpg=fs.readFileSync(path.join(__dirname,'../designs/v999',key+'-'+theme+'-'+i+'.jpg'));
   assert.equal(jpg.readUInt16BE(0),0xffd8);
   assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9);
 }
});
test('A stale global counter does not invalidate a pending top-up for a design',async()=>{
 const code=html.slice(html.indexOf('async function refreshPurchasedPoints'),html.indexOf('/* ═',html.indexOf('async function refreshPurchasedPoints')));
 const nodes={},node=id=>nodes[id]??={disabled:false,value:'3550',contains:()=>true};
 const ctx={document:{getElementById:node},pointsPurchaseRevision:1,telegramId:11,points:0,pointsOrder:{peer:11},pointsRewardRead:0,rewardsBalanceEpoch:0,
   loadRewardsData:async()=>({points:ctx.balance}),balance:1450,showRewardBalance:n=>ctx.points=n,
   updatePointsPrice(){},rewardsListHtml:()=>'',loadPointsFeed(){},
   AppDesigns:{credited:n=>n>1450,refreshed:n=>ctx.result=n}};
 vm.runInNewContext(code,ctx);
 await ctx.refreshPurchasedPoints();
 assert.equal(ctx.pointsOrder.peer,11);assert.equal(node('donate-amount').value,'3550');
 ctx.balance=5000;await ctx.refreshPurchasedPoints();
 assert.equal(ctx.pointsOrder,null);assert.equal(ctx.result,5000);
});
