const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const html=src('index.html'),mp=src('member-profiles.js');
function block(source,start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  assert(a>=0&&b>a,start);
  return source.slice(a,b);
}

test('native back closes only the top layer and preserves nested profile navigation',()=>{
  let visible='mp-person-view',events=[];
  const profile={id:'mp-overlay',offsetWidth:300,offsetHeight:400,z:20000,querySelector:()=>null};
  const doc={getElementById:id=>id===visible,querySelectorAll:q=>q.includes('#mp-overlay:not([hidden])')?[profile]:[]};
  const ctx=vm.createContext({document:doc,getComputedStyle:el=>({zIndex:el.z}),window:{MemberProfiles:{}},
    overlay:()=>({hidden:false}),directoryReturn:{},editorReturn:{},busy:false,
    close:()=>events.push('close'),returnToEditor:()=>events.push('edit'),returnToDirectory:()=>events.push('results')});
  vm.runInContext(block(mp,'function profileSheetBack()', 'function returnToEditor()')+
    block(html,'function appBackLayer()', 'function appSyncNavigation()'),ctx);
  ctx.window.MemberProfiles.back=ctx.profileSheetBack;
  for(visible of ['mp-person-view','mp-project-title',null])ctx.appBackLayer().dismiss();
  ctx.busy=true;ctx.appBackLayer().dismiss();
  assert.deepEqual(events,['results','edit','close']);
});
test('failed catalog page retries at the same offset and retains prior results',async()=>{
  const results={children:[1],insertAdjacentHTML(){this.children.push(2)}},more={hidden:true};
  const sheet={dataset:{offset:'24',query:''}},calls=[];
  const ctx=vm.createContext({document:{getElementById:id=>({'mp-more':more,'mp-results':results})[id]},
    sheet:()=>sheet,overlay:()=>({hidden:false}),sequence:0,directoryPending:null,isMember:true,
    status(){},theme:()=>'',card:()=>'',api:async url=>{
      calls.push(url);if(calls.length===1)throw Error('offline');return {items:[{}],next_offset:null};
    }});
  vm.runInContext(block(mp,'async function directory(', 'function returnToDirectory()'),ctx);
  await ctx.directory('catalog',true);
  assert.equal(more.textContent,'Повторить');assert(!more.disabled&&!more.hidden);
  assert.equal(results.children.length,1);
  await ctx.directory('catalog',true);
  assert.deepEqual(calls,['/catalog?offset=24&q=','/catalog?offset=24&q=']);
  assert(more.hidden);assert.equal(results.children.length,2);
});
function reports(apiRequest){
  const ctx=vm.createContext({API_URL:'http://localhost',telegramId:1,qaVkId:()=>'',qaPlatform:()=> 'web',qaOn:false,
    qaLinkedItem:null,qaTab:'bug',qaWhoQuery:()=>String(ctx.telegramId),qaShrink:async()=> 'image',
    qaScreen:()=> 'profile',qaAppBuild:()=>'',navigator:{},apiRequest,qaSyncForm(){},qaLog(){},
    qaRender(){},qaClose(){ctx.closed=true},showToast(){},t:x=>x,loadNews(){}});
  vm.runInContext(block(html,'let qaReport=null;', 'let qaAssignedItem')+
    block(html,'function qaDraft()', 'function qaSyncForm(')+
    block(html,'async function qaAddShots(input)', '\n(function(){'),ctx);
  return ctx;
}
test('report stays pending across reopen and draft clears only on ticket receipt',async()=>{
  let resolve,count=0;
  const c=reports(()=>{count++;return new Promise(done=>{resolve=done})});
  const draft=c.qaReportForUser();draft.text='описание';
  const first=c.qaSend();await c.qaSend();assert.equal(count,1);
  resolve({});await first;assert.equal(c.qaDraft(),'описание');assert(!c.closed);
  const retry=c.qaSend();resolve({ok:true,id:77,notified:false});await retry;
  assert.equal(c.qaDraft(),'');assert(c.closed);
});
test('overlapping selections stay within the four screenshot limit',async()=>{
  let count=0;
  const c=reports(async()=>({url:'shot-'+ ++count}));
  const pick=()=>c.qaAddShots({files:[1,2,3],value:'batch'});
  await Promise.all([pick(),pick()]);await pick();
  assert.equal(count,4);assert.equal(c.qaReportForUser().shots.length,4);
});
test('late receipt never closes another account’s report',async()=>{
  let resolve;
  const c=reports(()=>new Promise(done=>{resolve=done}));
  c.qaReportForUser().text='first';const pending=c.qaSend();
  c.telegramId=2;assert.equal(c.qaDraft(),'');c.qaReportForUser().text='second';
  resolve({ok:true,id:17});await pending;
  assert.equal(c.qaDraft(),'second');assert(!c.closed);
});
