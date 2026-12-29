const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
test('Both brightness modes have four local previews for each premium design',()=>{
 for(const key of ['layers','flow','terra','mono','cassette','haze'])for(const theme of ['light','dark'])for(let i=0;i<4;i++){
   const jpg=fs.readFileSync(path.join(__dirname,'../designs',key==='haze'?'v1030':key==='cassette'?'v1002':key==='mono'?'v1001':'v999',key+'-'+theme+'-'+i+'.jpg'));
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
test('The level list reflects current design rules without changing detached rows or depending on the catalog',async()=>{
 const code=html.slice(html.indexOf('async function levelLabels('),html.indexOf(' return {levelLabels,open:designOpen'));
 const ctx={API_URL:'',names:{terra:'Терра',mono:'Моно'},make:(tag,cls,label)=>label,
   apiRequest:async()=>({items:[{key:'mono',level:9},{key:'terra',level:10},{key:'missing',level:9}]})};
 vm.runInNewContext(code,ctx);
 const seen=[],row={isConnected:true,append:text=>seen.push(text)};
 await ctx.levelLabels([row,row,{...row,isConnected:false}],[{level:9},{level:10},{level:9}]);
 assert.deepEqual(seen,['Оформление «Моно»','Оформление «Терра»']);
 ctx.apiRequest=async()=>{throw Error('offline')};
 await ctx.levelLabels([row],[{level:9}]);
 assert.equal(seen.length,2);
});
