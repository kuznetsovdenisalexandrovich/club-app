const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../premium.js'),'utf8');
function fixture(){
 const calls=[],handlers=[],returns=[];
 let page='profile',rewards=true;
 const view={classList:{contains:()=>page==='premium'},querySelector:()=>null,querySelectorAll:()=>[button]};
 const button={dataset:{vpGoal:'b'},setAttribute(){},removeAttribute(){},insertAdjacentHTML(_,html){this.error=html},getBoundingClientRect:()=>({top:100,bottom:144})};
 const items=[{key:'a',title:'Первая',cost:100},{key:'b',title:'Вторая',cost:200}];
 const ctx={
  window:{scrollY:90,innerHeight:630,scrollTo(x,y){this.scrollY=y}},
  telegramId:80,API_URL:'/api',switchView(v){page=v},
  closeRewards(){rewards=false},openRewards(...args){returns.push(args)},
  document:{
   getElementById:id=>({'view-premium':view,'view-profile':{classList:{contains:()=>page==='profile'}},
    'rewards-overlay':{classList:{contains:()=>rewards}},'rewards-body':{scrollTop:24}})[id],
   querySelector:q=>q==='.view.active'?{id:'view-'+page}:null,
   addEventListener(type,fn){if(type==='click')handlers.push(fn)}
  },
  data:{items,goal:items[0],points:99},
  read:()=>ctx.data,save:()=>({ok:true}),
  async apiRequest(url,opts){
   calls.push([url,opts.method,opts.body]);
   if(url==='/api/premium/goals')return ctx.read();
   if(url==='/api/premium/goal')return ctx.save();
   throw Error('unexpected request');
  }
 };
 vm.runInNewContext(source,ctx);
 const api=ctx.window.ClubPremium;
 return {api,ctx,view,button,calls,returns,page:()=>page,
  click:()=>handlers[0]({target:{closest:q=>q.startsWith('[data-vp],')?button:null}})};
}
test('goals load independently and Back restores the rewards list even during a slow read',async()=>{
 const f=fixture();let release;
 f.ctx.read=()=>new Promise(r=>release=r);
 const pending=f.api.open('goals');
 assert.match(f.view.innerHTML,/data-vp="back"/);
 assert(f.api.back());assert.equal(f.page(),'profile');assert.equal(f.ctx.window.scrollY,90);
 assert.deepEqual(f.returns,[[24,null,true]]);
 release(f.ctx.data);await pending;
 assert.doesNotMatch(f.view.innerHTML,/Первая/);
 assert.deepEqual(f.calls.map(c=>c[0]),['/api/premium/goals']);
});
test('choosing a goal once keeps scroll and checks the saved key',async()=>{
 const f=fixture();await f.api.open('goals');f.ctx.window.scrollY=520;
 assert.match(f.view.innerHTML,/осталось 1 балл</);
 let release;f.ctx.save=()=>new Promise(r=>release=r);
 const pending=f.click();await f.click();f.ctx.data.goal=f.ctx.data.items[1];release({ok:true});await pending;
 await f.click();assert.equal(f.ctx.window.scrollY,520);
 assert.deepEqual(f.calls.filter(c=>c[1]==='PUT'),[['/api/premium/goal','PUT','{"key":"b"}']]);
 assert.match(f.view.innerHTML,/aria-pressed="true" data-vp-goal="b"/);
});
test('failed or unconfirmed save can be retried without false selection',async()=>{
 for(const reply of [{},{ok:true}]){
  const f=fixture();await f.api.open('goals');f.ctx.save=()=>reply;
  await f.click();assert.match(f.button.error,/Не удалось подтвердить выбор/);
  assert.match(f.view.innerHTML,/aria-pressed="true" data-vp-goal="a"/);
 }
});
test('load failure, empty catalog and changed account are handled separately',async()=>{
 const f=fixture();f.ctx.read=()=>({});await f.api.open('goals');
 assert.match(f.view.innerHTML,/data-vp="reload"/);
 f.ctx.read=()=>({items:[],points:0});await f.api.open('goals');
 assert.match(f.view.innerHTML,/нет доступных целей/);
 f.ctx.telegramId++;assert(f.api.back());assert.equal(f.page(),'portal');assert.deepEqual(f.returns,[]);
});
test('late goal save does not replace another premium screen',async()=>{
 const f=fixture();await f.api.open('goals');let release;
 f.ctx.save=()=>new Promise(r=>release=r);
 const pending=f.click();f.api.back();await f.api.open('offer');
 const before=f.view.innerHTML;f.ctx.data.goal=f.ctx.data.items[1];release({ok:true});await pending;
 assert.equal(f.view.innerHTML,before);
});
