const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code=source.slice(source.indexOf('  function subscription(kind,valid,caption)'),source.indexOf('  async function openOne(row)'));
function setup(error=false){
 const events=[];
 const ctx={button:(text,click)=>({text,click,remove(){events.push('remove')}}),
  node:()=>({setAttribute(){},append(h,b){this.hint=h;this.btn=b}}),telegramId:12,
  sessionHeaders:()=>({}),API_URL:'/api',apiRequest:async (url,options)=>{
   events.push({url,options});if(error)throw Error('network');
  },loadProfile(){events.push('reload')},dialog:{close(){events.push('close')}},
  openBuyRoute(show){events.push(['buy',show])}};
 vm.runInNewContext(code,ctx);
 return {render:ctx.subscription,events};
}
test('An answer link alone never changes renewal, even on a repeated tap',async()=>{
 const {render,events}=setup();
 const box=render('restore',()=>true,'Моя подпись');
 assert.equal(box.btn.text,'Моя подпись');
 assert.equal(events.length,0);
 await Promise.all([box.btn.click(),box.btn.click()]);
 assert.equal(events.length,3);
 assert.equal(events[0].url,'/api/subscription/reactivate');
 const {method,rfNoRetry,body}=events[0].options;
 assert.equal(method,'POST');assert.equal(rfNoRetry,true);assert.deepEqual(JSON.parse(body),{telegram_id:12});
 assert.equal(events[2],'reload');
});
test('Expired access opens the tariff selector and an old dialog does nothing',async()=>{
 const {render,events}=setup();
 await render('restore',()=>false).btn.click();
 await render('new',()=>true).btn.click();
 assert.deepEqual(events,['close',['buy',true]]);
});
test('An uncertain result does not trigger a retry or claim success',async()=>{
 const {render,events}=setup(true);
 const box=render('restore',()=>true);
 await box.btn.click();await box.btn.click();
 assert.equal(events.length,2);
 assert.match(box.hint.textContent,/Проверь статус/);
});
