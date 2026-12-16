const test=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
const code=html.slice(html.indexOf('let askDenisOwner='),html.indexOf('function placeholderBuildPathStep()'));

function fixture(){
  const nodes={},notices=[],calls=[],events=new Map(),layers=new Set();
  const el=id=>nodes[id]??={
    value:'',textContent:'',classList:{add:k=>layers.add(k),remove:k=>layers.delete(k),contains:k=>layers.has(k)},
    addEventListener:(k,fn)=>events.set(k,fn), removeEventListener:k=>events.delete(k),
    focus(){ctx.document.activeElement=this}
  };
  const ctx=vm.createContext({
    API_URL:'https://test',window:{},document:{getElementById:el},telegramId:42,isMember:true,
    askedDenis:false,checkLevelUp(){},renderLevelCard(){},renderStepsPopup(){},
    showToast:m=>notices.push(m),
    apiRequest:(url,opts,limit)=>new Promise((resolve,reject)=>calls.push({url,opts,limit,resolve,reject}))
  });
  el('ask-denis-popup').parentElement=el('ask-denis-popup-overlay');
  vm.runInContext(code,ctx);
  ctx.openAskDenisPopup();
  const input=el('ask-denis-input');
  return {ctx,calls,notices,input,status:el('ask-denis-status'),button:el('ask-denis-send'),
    type(text){input.value=text;events.get('input')()},open:()=>layers.has('open'),send:()=>ctx.submitAskDenisQuestion()};
}
const ok={status:'ok',id:41};
test('blank input focuses the field and a double press issues a single bounded submission',async()=>{
  const f=fixture();f.type(' ');await f.send();
  assert.equal(f.calls.length,0);assert.equal(f.ctx.document.activeElement,f.input);
  f.type(' Вопрос ');const first=f.send();await f.send();
  assert.equal(f.calls.length,1);assert.equal(f.button.disabled,true);
  const c=f.calls[0];
  assert.equal(c.url,'https://test/questions');assert.equal(c.opts.method,'POST');assert.equal(c.limit,15000);
  assert.deepEqual(JSON.parse(c.opts.body),{telegram_id:42,name:'',text:'Вопрос'});
  c.resolve(ok);await first;
  assert.equal(f.button.disabled,false);assert.equal(f.open(),false);
  assert.equal(f.input.value,'');assert.equal(f.ctx.askedDenis,true);
  assert.deepEqual(f.notices,['Вопрос отправлен']);
});
test('Back preserves draft and late success leaves reopened form and newer input alone',async()=>{
  const f=fixture();f.type('Первый');const pending=f.send();
  f.ctx.closeAskDenisPopup();f.ctx.openAskDenisPopup();
  assert.equal(f.input.value,'Первый');assert.equal(f.button.disabled,true);
  f.type('Другой');f.calls[0].resolve(ok);await pending;
  assert.equal(f.input.value,'Другой');assert.ok(f.open());assert.equal(f.button.disabled,false);
  assert.deepEqual(f.notices,[]);assert.equal(f.status.textContent,'');
});
test('editing even back to the same words keeps the updated draft',async()=>{
  const f=fixture();f.type('Первый');const pending=f.send();
  f.type('');f.type('Первый');f.calls[0].resolve(ok);await pending;
  assert.ok(f.open());assert.equal(f.input.value,'Первый');assert.match(f.status.textContent,/Предыдущий/);
});
test('network failure and incomplete confirmations keep the draft available for deliberate retry',async()=>{
  for(const result of [null,{}, {status:'ok'}, {status:'error',id:1},{status:'ok',id:0}]){
    const f=fixture();f.type('Вопрос');const pending=f.send();
    if(result)f.calls[0].resolve(result);else f.calls[0].reject(new Error('timeout'));
    await pending;assert.equal(f.input.value,'Вопрос');assert.ok(f.open());assert.equal(f.button.disabled,false);
    assert.equal(f.ctx.askedDenis,false);assert.match(f.status.textContent,/подтвердить/);
    const retry=f.send();f.calls[1].resolve(ok);await retry;assert.equal(f.open(),false);
  }
});
test('a late response cannot mark progress or enable submit in a different account',async()=>{
  const f=fixture();f.type('Первый');const first=f.send();
  f.ctx.closeAskDenisPopup();f.ctx.telegramId=51;f.ctx.openAskDenisPopup();
  assert.equal(f.input.value,'');f.type('Второй');const second=f.send();
  f.calls[0].resolve(ok);await first;
  assert.ok(f.open());assert.equal(f.button.disabled,true);assert.equal(f.ctx.askedDenis,false);
  f.calls[1].resolve(ok);await second;assert.equal(f.open(),false);
});
