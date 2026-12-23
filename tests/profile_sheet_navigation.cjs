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
    qaLinkedItem:null,qaTab:'bug',qaWhoQuery:()=>String(ctx.telegramId),qaShrink:async f=>({data:'image'+f,preview:'local'+f}),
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
  const c=reports(async()=>({url:'/media/shot-'+ ++count}));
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
test('report includes only confirmed, retained URLs after partial screenshot failure',async()=>{
  const sent=[];
  const c=reports(async(url,opts)=>{
    const b=JSON.parse(opts.body);
    if(url.endsWith('/upload'))return {url:b.data==='image2'?'bad':'/media/'+b.data};
    sent.push(b);return {ok:true,id:17};
  });
  const r=c.qaReportForUser();r.text='описание';
  await c.qaAddShots({files:[1,2,3],value:'batch'});
  assert.match(r.note,/№2/);
  assert.equal(r.shots[1].preview,'local3');
  c.qaDropShot(0);
  assert.match(r.note,/№2/);
  await c.qaSend();
  assert.deepEqual(sent[0].shots,['/media/image3']);
  assert(!JSON.stringify(sent).includes('local3'));
  assert.equal(r.shots.length,0);
});
test('switching accounts discards a late upload and stops the batch',async()=>{
  let resolve,count=0;
  const c=reports(()=>{count++;return new Promise(done=>{resolve=done})});
  const old=c.qaReportForUser();
  const pending=c.qaAddShots({files:[1,2],value:'batch'});
  await new Promise(setImmediate);
  c.telegramId=2;const fresh=c.qaReportForUser();
  resolve({url:'/media/first'});await pending;
  assert.equal(count,1);
  assert.equal(old.shots.length,0);
  assert.equal(fresh.shots.length,0);
  assert(!old.uploading);
});

function pendingDirectory(){
 const list={children:['first'],insertAdjacentHTML(_,html){this.children.push(html)}};
 const more={},feedback={},panel={dataset:{offset:'24',query:'дизайн'}},requests=[];
 const elements={'mp-results':list,'mp-more':more,'mp-status':feedback};
 const ctx=vm.createContext({
  document:{getElementById:id=>elements[id]},sheet:()=>panel,overlay:()=>({hidden:false}),
  sequence:0,directoryPending:null,isMember:true,directoryCard:p=>p.name,
  api:url=>new Promise((resolve,reject)=>requests.push({url,resolve,reject}))
 });
 vm.runInContext(block(mp,'async function directory(', 'function returnToDirectory()'),ctx);
 return {ctx,list,more,feedback,panel,requests,elements};
}
test('opening a profile during pagination keeps the list request and its feedback independent',async()=>{
 const {ctx,list,more,feedback,requests,panel,elements}=pendingDirectory();
 const pending=ctx.directory('people',true);
 ctx.sequence++; // opening the nested profile replaces the visible status
 elements['mp-status']={textContent:'profile'};
 await ctx.directory('people',true);
 assert.equal(requests.length,1);
 assert.equal(requests[0].url,'/people?offset=24&q='+encodeURIComponent('дизайн'));
 assert(more.disabled);
 requests[0].resolve({items:[{name:'second'}],next_offset:48});
 await pending;
 assert.deepEqual(list.children,['first','second']);
 assert.equal(panel.dataset.offset,'48');
 assert.equal(feedback.textContent,'');
 assert.equal(elements['mp-status'].textContent,'profile');
 assert(!more.disabled&&!more.hidden);
});
test('a late error stays in the list and can be retried after visiting a profile',async()=>{
 const {ctx,list,more,feedback,requests,elements}=pendingDirectory();
 const pending=ctx.directory('people',true);
 ctx.sequence++;
 elements['mp-status']={textContent:'profile'};
 requests[0].reject(Error('offline'));
 await pending;
 assert.equal(elements['mp-status'].textContent,'profile');
 assert.match(feedback.textContent,/Не удалось/);
 assert.equal(more.textContent,'Повторить');
 assert(!more.disabled);
 elements['mp-status']=feedback;
 const retry=ctx.directory('people',true);
 assert.equal(requests[0].url,requests[1].url);
 requests[1].resolve({items:[{name:'second'}],next_offset:null});
 await retry;
 assert.equal(feedback.textContent,'');
 assert.deepEqual(list.children,['first','second']);
 assert(more.hidden);
});
test('a superseded page cannot append to the next search or unlock its button',async()=>{
 const {ctx,list,more,requests,panel,elements}=pendingDirectory();
 const old=ctx.directory('people',true);
 panel.dataset.offset='0';
 elements['mp-search']={value:'новый запрос'};
 const next=ctx.directory('people',true);
 requests[0].resolve({items:[{name:'stale'}],next_offset:48});
 await old;
 assert(more.disabled);
 assert.equal(panel.dataset.offset,'0');
 requests[1].resolve({items:[{name:'current'}],next_offset:null});
 await next;
 assert.deepEqual(list.children,['first','current']);
 assert(!more.disabled);
});

test('only a confirmed, numbered ticket clears the report and shows its number',async()=>{
  for(const receipt of [{ok:true,id:0},{ok:true,id:-2},{ok:'false',id:1},{ok:true,id:'invalid'},{ok:true,id:123,notified:false}]){
    const c=reports(async()=>receipt);
    const notes=[];c.showToast=text=>notes.push(text);
    c.qaReportForUser().text='Описание';
    await c.qaSend();
    if(receipt.id===123){
      assert.equal(c.qaDraft(),'');
      assert.match(notes[0],/№123/);
    }else{
      assert.equal(c.qaDraft(),'Описание');
      assert.equal(notes.length,0);
      assert.match(c.qaReportForUser().note,/не подтверждена/);
    }
  }
});
