const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../premium.js'),'utf8');
function fixture(){
 const handlers={},calls=[],fields=['business','question','availability'].map(name=>({
  name,value:'Ответ',setAttribute(){},removeAttribute(){},focus(){this.focused=true},
  scrollIntoView(){},setCustomValidity(){},reportValidity(){}
 }));
 const button={scrollIntoView(){}},status={};
 const form={id:'vp-consult',querySelectorAll:()=>fields,querySelector:q=>q==='button'?button:status};
 fields.forEach(f=>f.form=form);
 let active='profile';
 const view={classList:{contains:()=>active==='premium'}};
 const ctx={window:{scrollTo(){},scrollY:90},telegramId:123,API_URL:'/api',
  FormData:class{[Symbol.iterator](){return fields.map(f=>[f.name,f.value])[Symbol.iterator]()}},
  document:{
   getElementById:id=>({'view-premium':view,'vp-consult':form,'view-profile':{classList:{contains:()=>active==='profile'}}})[id],
   querySelector(){return null},addEventListener(type,fn){(handlers[type]??=[]).push(fn)}
  },
  switchView(v){active=v},
  async apiRequest(url,opts){
   if(url.endsWith('/state'))return {config:{},profile:{active:true},mastermind:{}};
   calls.push(JSON.parse(opts.body));return ctx.post();
  },post:()=>({ok:true})
 };
 vm.runInNewContext(source,ctx);
 const api=ctx.window.ClubPremium;
 const click=name=>handlers.click[0]({target:{closest:q=>q.startsWith('[data-vp],')?{dataset:{vp:name}}:null}});
 const submit=()=>handlers.submit[0]({target:form,preventDefault(){}});
 return {api,ctx,view,fields,button,status,calls,click,submit,active:()=>active,
  async open(){await api.open();await click('consult')},
  input(value){fields[0].value=value;handlers.input[0]({target:fields[0]})}};
}
test('consultation returns one level and preserves escaped answers for the same member',async()=>{
 const f=fixture();await f.open();f.input('"><secret>');
 assert.equal(f.api.back(),true);assert.match(f.view.innerHTML,/Личная консультация/);
 await f.click('consult');assert.match(f.view.innerHTML,/&quot;&gt;&lt;secret&gt;/);
 assert(f.api.back());assert(f.api.back());assert.equal(f.active(),'profile');
 f.ctx.telegramId++;await f.open();assert.doesNotMatch(f.view.innerHTML,/secret/);
});
test('pending submission is single and cannot take over a previous screen',async()=>{
 const f=fixture();await f.open();
 let release;f.ctx.post=()=>new Promise(r=>release=r);
 const pending=f.submit();await f.submit();assert.equal(f.calls.length,1);assert(f.button.disabled);
 f.api.back();const previous=f.view.innerHTML;
 release({ok:true});await pending;assert.equal(f.view.innerHTML,previous);
 await f.click('consult');assert.match(f.view.innerHTML,/Заявка отправлена/);
 assert.doesNotMatch(f.view.innerHTML,/Отправить заявку/);
 await f.click('consult-edit');assert.match(f.view.innerHTML,/Ответ/);
});
test('invalid input, incomplete reply and offline retry preserve answers',async()=>{
 const f=fixture();await f.open();f.input('  х ');
 await f.submit();assert.equal(f.calls.length,0);assert(f.fields[0].focused);
 f.input('Студия');
 for(const reply of [()=>({}),()=>{throw Error('offline')}]){
  f.ctx.post=reply;await f.submit();assert(!f.button.disabled);
  assert.match(f.status.textContent,/Не удалось подтвердить/);
 }
 f.ctx.post=()=>({ok:true});await f.submit();
 assert.equal(f.calls.length,3);assert.equal(f.calls[2].business,'Студия');
 assert.match(f.view.innerHTML,/Заявка отправлена/);
});
test('consultation entered after purchase returns to welcome screen',async()=>{
 const f=fixture();await f.api.open('success');await f.click('consult');
 assert(f.api.back());assert.match(f.view.innerHTML,/Добро пожаловать/);
});
