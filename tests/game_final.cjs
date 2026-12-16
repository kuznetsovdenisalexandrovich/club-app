const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function ggAfterFinal('),html.indexOf('function ggQuitAsk('));

function setup(){
 const button={setAttribute(){},removeAttribute(){}},started=[],blocked=[];
 const c={
  ggViewEpoch:1,ggS:{game_key:'first',finished:true},ggCurrent:epoch=>c.ggViewEpoch===epoch,
  appBackLayer:()=>null,document:{querySelector:()=>button},
  ggLoad:async()=>true,ggFind:()=>({locked:false}),
  ggStart:async key=>started.push(key),ggTap:key=>blocked.push(key),showToast(){}
 };
 vm.runInNewContext(source,c);
 return {c,button,started,blocked};
}

test('back or switching game cancels the pending next step, double tap makes only one request',async()=>{
 for(const exit of ['back','switch','stay']){
  const {c,button,started}=setup();
  let resolve,count=0;
  c.ggLoad=()=>new Promise(r=>{count++;resolve=r});
  const first=c.ggNext('next');
  await c.ggNext('next');
  assert.equal(count,1);assert(button.disabled);
  if(exit==='back')c.ggViewEpoch++;
  if(exit==='switch')c.ggS={game_key:'another'};
  resolve(true);
  await first;
  assert.deepEqual(started,exit==='stay'?['next']:[]);
  assert.equal(button.disabled,false);
 }
});
test('failed refresh never uses stale permissions, locked game keeps its own gate',async()=>{
 const {c,button,started,blocked}=setup();
 c.ggLoad=async()=>false;
 await c.ggNext('next');assert.equal(button.disabled,false);
 c.ggLoad=async()=>true;c.ggFind=()=>({locked:true});
 await c.ggNext('next');
 assert.deepEqual(started,[]);assert.deepEqual(blocked,['next']);
});
test('unconfirmed restart preserves the result, game key and retry action',async()=>{
 const {c,button,started}=setup();
 await c.ggRetry();await c.ggRetry();
 assert.deepEqual(started,['first','first']);assert.equal(button.disabled,false);
});
