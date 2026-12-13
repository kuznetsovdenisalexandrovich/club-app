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

function promo(mode,signed,reply){
 const events=[];
 const ctx={button:(text,click)=>({text,click}),node:(_tag,text)=>({text,setAttribute(){},
    append(...items){this.items=items;this.btn=items.at(-1)},replaceChildren(...items){this.items=items}}),
    ivIdent:()=>signed,sessionHeaders:()=>({}),API_URL:'/api',
    apiRequest:async (url,options)=>{
      events.push({url,options});if(reply instanceof Error)throw reply;return reply;
    },
    loadProfile(){events.push('reload')},dialog:{close(){events.push('close')}},
    openUrl(url){events.push(url)},openPostPay(){events.push('pay')},startPaymentWatch(){events.push('watch')}
 };
 vm.runInNewContext(source.slice(source.indexOf('  function answerOffer(data,valid)'),source.indexOf('  function subscription(kind,valid,caption)')),ctx);
 const offer={text:'Салют! <b>Текст</b>',button:'А ДАВАЙ!',terms:'1 ₽, затем 990 ₽',mode,revision:'r',platform:'vk'};
 const box=ctx.answerOffer({return_offer:offer,version:'v',id:53},()=>true);
 return {box,events};
}
test('Private return accepts the displayed revision once and only after an explicit signed click',async()=>{
 const {box,events}=promo('restore',{tg_init:'signed'},{reactivated:true,discount_price:1});
 assert.equal(events.length,0);
 assert.equal(box.items[0].text,'Салют! <b>Текст</b>');
 assert.equal(box.btn.text,'А ДАВАЙ!');
 await Promise.all([box.btn.click(),box.btn.click()]);
 assert.equal(events.length,2);
 assert.equal(events[0].url,'/api/personal-answers/53/return');
 assert.equal(events[0].options.rfNoRetry,true);
 assert.deepEqual(JSON.parse(events[0].options.body),{tg_init:'signed',vk_query:'',version:'v',revision:'r',accept_terms:true});
 assert.equal(events[1],'reload');
});
test('An expired member goes directly to the return order, with no ordinary buy route',async()=>{
 const {box,events}=promo('new',{vk_query:'signed'},{payment_url:'https://pay.invalid/order'});
 await box.btn.click();
 assert.deepEqual(events.slice(1),['close','pay','watch','https://pay.invalid/order']);
 assert.equal(JSON.parse(events[0].options.body).vk_query,'signed');
});
test('No fallback purchase after a changed offer, timeout, unsafe URL or unconfirmed discount',async()=>{
 for(const failure of [Object.assign(Error('stale'),{status:409}),Error('timeout'),{payment_url:'javascript:void(0)'},{reactivated:true}]){
   for(const kind of ['new','restore']){
     const {box,events}=promo(kind,{tg_init:'signed'},failure);
     await box.btn.click();await box.btn.click();
     assert.equal(events.length,1);assert.equal(box.items.length,1);
     assert.doesNotMatch(box.items[0].textContent,/снова действует/);
   }
 }
});
test('Regular browser hands billing to the signed application without accepting the offer',async()=>{
 const {box,events}=promo('new',{},{});
 assert.equal(box.btn.text,'Продолжить в ВК');
 await box.btn.click();
 assert.deepEqual(events,['https://vk.ru/app54715238#replyplan_53']);
});
