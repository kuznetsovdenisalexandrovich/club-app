const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
function launch(tg,localStorage){
 const field={parentElement:{}};
 const ctx={window:{Telegram:{WebApp:tg}},document:{getElementById:()=>field},localStorage};
 vm.runInNewContext(html.slice(html.indexOf('let fullscreenPreference;'),html.indexOf('let tgLateDone')),ctx);
 ctx.applyFullscreenPreference(tg);ctx.syncTelegramFullscreen();return {ctx,field};
}
test('fullscreen is opt-out and never overrides web or legacy sessions',()=>{
 let n=0,value;
 const tg={initData:'test',isVersionAtLeast:v=>v==='8.0',requestFullscreen(){n++;this.isFullscreen=true},exitFullscreen(){n--;this.isFullscreen=false}};
 const store={getItem:()=>value,setItem:(k,v)=>value=v};
 for(const stub of [{...tg,initData:''},{...tg,isVersionAtLeast:()=>false},null])assert(launch(stub,store).field.parentElement.hidden);
 assert.equal(n,0);
 const {ctx,field}=launch(tg,store);
 assert(field.checked&&!field.parentElement.hidden);assert.equal(n,1);
 ctx.changeTelegramFullscreen(false);assert.equal(n,0);
 assert.equal(launch(tg,store).field.checked,false);assert.equal(n,0);
 ctx.changeTelegramFullscreen(true);assert.equal(n,1);
 launch(tg,store);assert.equal(n,1);
});
test('blocked storage and failing host do not stop launch',()=>{
 const fail=()=>{throw Error('unsupported')};
 const {ctx}=launch({initData:'test',isVersionAtLeast:()=>true,requestFullscreen:fail,exitFullscreen:fail},{getItem:fail,setItem:fail});
 ctx.changeTelegramFullscreen(false);assert.equal(ctx.wantsTelegramFullscreen(),false);
});
