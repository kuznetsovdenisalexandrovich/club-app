const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function section(start, end) {
  const i=html.indexOf(start), j=html.indexOf(end,i);
  assert(i>=0 && j>i);
  return html.slice(i,j);
}
function reader() {
  const calls=[], elements={}, events=[];
  function element(){
    const classes=new Set();
    return {style:{display:'none'}, isConnected:true, querySelector(){return null},focus(){}, replaceChildren(){this.innerHTML=''},
      addEventListener(){},removeEventListener(){},classList:{add:k=>classes.add(k),contains:k=>classes.has(k),
      remove:(...ks)=>ks.forEach(k=>classes.delete(k)),toggle(){}}};
  }
  const get=id=>elements[id]??=element();
  const c={document:{getElementById:get,querySelector:()=>null,querySelectorAll:()=>[],body:element(),
      documentElement:{setAttribute(){},removeAttribute(){}}},window:{},telegramId:123,API_URL:'',hasNativeTgBack:()=>false,
    hideSplash(){},syncTgBackButton(){},appSyncNavigation(){},appSyncChrome(){},dgsShareBtnShow(){},
    t:key=>key,escapeHtml:String,dgsLinks:()=>'',dgsDayMon:()=>['1','янв'],DEEPLINKS:{},hasRealTg:()=>true,
    jsArg:JSON.stringify,setTimeout(){},track:k=>events.push(k),dgsEmpty:t=>events.push(t),
    apiRequest:url=>new Promise((resolve,reject)=>calls.push({url,resolve,reject}))};
  vm.createContext(c);
  vm.runInContext(section('let dgsMode  =','function dgsImageUrl')+
    section('async function openFeed(){','function feedGo(route)'),c);
  return {c,get,calls,events};
}
test('discard failed feed after Back and old success after reopening',async()=>{
  const {c,get,calls,events}=reader();
  const one=c.openFeed(); c.dgsBack(); calls[0].reject(Error()); await one;
  assert.deepEqual(events,[]);assert(!get('dgs').classList.contains('open'));
  const two=c.openFeed();c.closeDigest();const three=c.openFeed();
  calls[2].resolve({items:[{title:'current'}]});await three;
  calls[1].resolve({items:[{title:'stale'}]});await two;
  assert.match(get('dgs-pages').innerHTML,/current/);assert.deepEqual(events,['feed_open']);
});
test('feed distinguishes empty data from an invalid response and skips dead shortcuts',async()=>{
  const {c,get,calls,events}=reader();
  for(const payload of [{},{items:[]},{items:[{title:'Update',route:'retired'},{slug:'lesson',route:'library'}]}]){
    const p=c.openFeed();calls.at(-1).resolve(payload);await p;
  }
  assert.match(events[0],/не загрузились/);assert.equal(events[1],'feed.empty');
  assert.match(get('dgs-pages').innerHTML,/dgsOpenLecture/);
  assert.doesNotMatch(get('dgs-pages').innerHTML,/feedGo/);
});
test('Back during theme loading keeps the issue open and invalidates the response',async()=>{
  const {c,get,calls,events}=reader();
  vm.runInContext("dgsMode='issue';dgsSlug='dec';dgsOpenLayer()",c);
  const p=c.dgsPdfOpen();c.dgsBack();
  calls[0].resolve({themes:[{key:'a',state:'issue'}]});await p;
  assert.equal(get('dgs-pdf-sheet').style.display,'none');
  assert(get('dgs').classList.contains('open'));assert.deepEqual(events,[]);
  c.dgsBack();assert(!get('dgs').classList.contains('open'));
});
test('PDF success requires confirmed delivery, web uses a second tap',async()=>{
  const {c,calls,events}=reader();
  async function send(payload){
    const btn={dataset:{},isConnected:true};
    const p=c.dgsPdfSend(btn);calls.at(-1).resolve(payload);await p;
    return btn;
  }
  await send({});await send({ok:true,deliver:'link'});assert.deepEqual(events,[]);
  assert.equal((await send({ok:true,deliver:'tg'})).textContent,'digest.pdf_sent');
  c.hasRealTg=()=>false;
  const btn=await send({ok:true,deliver:'link',url:'https://example.test/one'});
  assert.match(calls.at(-1).url,/deliver=link/);
  assert.equal(btn.dataset.pdfUrl,'https://example.test/one');
  c.openUrl=url=>events.push(url);await c.dgsPdfSend(btn);
  assert.deepEqual(events,['digest_pdf_send','digest_pdf_send',btn.dataset.pdfUrl]);
});

test('only the verified digest cover has a public fallback, with one try per image',()=>{
  const c={escapeHtml:s=>s.replaceAll('"','&quot;')};
  vm.runInNewContext(section('function dgsImageUrl','async function openDigestShelf'),c);
  const old='https://api.youselllikeagod-magazine.ru/media/digest-decor/dg2-mv5znehm.jpg';
  for(const other of [old+'?private=yes','https://other.invalid/new.jpg','images/digest/new.jpg','x" alt="y']){
    assert.equal(c.dgsImageAttrs(other),'src="'+c.escapeHtml(other)+'"');
  }
  for(const url of [old,'images/digest/issue-2-cover.jpg']){
    const attrs=c.dgsImageAttrs(url);
    assert.match(attrs,/src="images\/digest\/issue-2-cover.jpg"/);
    assert.match(attrs,/data-dgs-cover="local" onerror="dgsCoverError\(this\)"/);
  }
  const classes=new Set(['dgs-issue-cover']),calls=[];
  const image={dataset:{dgsCover:'local'},style:{},parentElement:{classList:{contains:x=>classes.has(x),add:x=>classes.add(x)}},
    closest:q=>q==='#dgs.open',set src(url){calls.push(url)},remove(){this.removed=true}};
  c.dgsCoverError(image);
  assert.deepEqual(calls,['https://selectel-api.youselllikeagod-magazine.ru/media/digest-decor/dg2-mv5znehm.jpg']);
  assert.ok(classes.has('dgs-art'));assert.equal(image.dataset.dgsCover,'mirror');
  image.onload();assert.equal(image.style.visibility,'');
  c.dgsCoverError(image);assert.equal(calls.length,1);assert.ok(image.removed);
  image.dataset.dgsCover='local'; image.closest=()=>null;
  c.dgsCoverError(image);assert.equal(calls.length,1);
});

function issueReader(){
  const issue={classList:{contains:k=>k==='open'}}, pending=[],opened=[],frames=[],marks=[];
  const scroll={clientHeight:300,scrollTop:0};
  const row={isConnected:true,offsetTop:450,offsetHeight:60,classList:{add:k=>marks.push(k)}};
  const nodes={'dgs':issue,'insights-scroll':scroll,'insights-modal-body':{children:[{},row]},
    'insights-modal-overlay':{classList:{contains:k=>k==='open'}}};
  const c={dgsMode:'issue',isMember:true,telegramId:123,dgsRevision:1,document:{getElementById:id=>nodes[id]},
    appBackLayer:()=>({el:issue}),safeContentKey:String,allLectures:[{slug:'lesson',key_insights:['a','b']}],
    setTimeout(){},clearTimeout(){},requestAnimationFrame:f=>frames.push(f),showToast:msg=>assert.fail(msg),
    openArchiveLecture:key=>opened.push(key),openInsightsModal:(i,src)=>{opened.push([i,src]);return true},
    openLectureByKey:(key,mode,seconds,active,done)=>new Promise(resolve=>{
      assert.equal(mode,'digest');
      pending.push(()=>{if(active())done(c.allLectures[0]);resolve()});
    })};
  vm.createContext(c);
  vm.runInContext(section('let dgsLessonRequest=','function dgsPage('),c);
  return {c,pending,opened,frames,marks,scroll,row};
}

test('A later digest selection wins and its row takes precedence over restored scroll',async()=>{
  const {c,pending,opened,frames,marks,scroll}=issueReader();
  const slow=c.dgsOpenLecture('slow','insights',0);
  const latest=c.dgsOpenLecture('lesson','insights',1);
  pending[1]();await latest;
  pending[0]();await slow;
  assert.deepEqual(opened,[[0,'digest']]);
  scroll.scrollTop=720;
  frames.shift()();
  assert.equal(scroll.scrollTop,330);
  assert.deepEqual(marks,['ins-focus']);
});

test('Pending digest lookups respect reader, account, and top dialog ownership',async()=>{
  for(const leave of [c=>c.dgsRevision++,c=>c.telegramId++,c=>c.appBackLayer=()=>null]){
    const {c,pending,opened}=issueReader();
    const req=c.dgsOpenLecture('lesson');
    leave(c);pending.shift()();await req;
    assert.deepEqual(opened,[]);
  }
});

test('A replaced insight row cannot scroll the next dialog',async()=>{
  const {c,pending,frames,marks,scroll,row,opened}=issueReader();
  const req=c.dgsOpenLecture('lesson','insights',1);
  pending.shift()();await req;
  row.isConnected=false;
  frames.shift()();
  assert.equal(scroll.scrollTop,0);
  assert.deepEqual(marks,[]);
  const card=c.dgsOpenLecture('lesson');
  pending.shift()();await card;
  assert.deepEqual(opened,[[0,'digest'],'lesson']);
});

async function pdfReader(){
  const fixture=reader(),{c,calls}=fixture;
  Object.assign(c,{confirm:()=>true,tf:key=>key,points:200,alert:()=>{}});
  vm.runInContext("dgsMode='issue';dgsSlug='dec';dgsOpenLayer()",c);
  const init=c.dgsPdfOpen();
  calls[0].resolve({themes:[{key:'classic',state:'issue'},{key:'ink',state:'buy',points:100}],chosen:'classic'});
  await init;
  return fixture;
}
function pdfButton(){return {dataset:{},isConnected:true,textContent:'send'};}
test('reopening the same PDF reuses pending delivery and updates the replacement button',async()=>{
  const {c,calls,events}=await pdfReader();
  const first=pdfButton(),next=pdfButton();
  const delivery=c.dgsPdfSend(first);
  c.dgsBack();first.isConnected=false;
  c.document.querySelector=s=>s==='#dgs-pdf-go'?next:null;
  await c.dgsPdfOpen();await c.dgsPdfSend(next);
  assert.equal(calls.length,2);
  calls[1].resolve({ok:true,deliver:'tg'});await delivery;
  assert.equal(next.textContent,'digest.pdf_sent');
  assert.equal(events.filter(x=>x==='digest_pdf_send').length,1);
});
test('a late PDF link cannot replace another issue or account',async()=>{
  for(const change of ["dgsSlug='jan'","telegramId=456"]){
    const {c,calls}=await pdfReader();
    c.hasRealTg=()=>false;
    const first=pdfButton(),next=pdfButton(),delivery=c.dgsPdfSend(first);
    c.dgsBack();first.isConnected=false;
    c.document.querySelector=s=>s==='#dgs-pdf-go'?next:null;
    vm.runInContext(change,c);
    const open=c.dgsPdfOpen();
    calls[2].resolve({themes:[{key:'classic',state:'issue'}]});await open;
    calls[1].resolve({ok:true,deliver:'link',url:'https://example.test/dec'});await delivery;
    assert.equal(next.dataset.pdfUrl,undefined);assert.equal(next.textContent,'send');
  }
});
test('a theme purchase stays single through double tap and reopen, without reopening after Back',async()=>{
  const {c,calls,get}=await pdfReader();
  const purchase=c.dgsPdfBuy('ink',100);
  await c.dgsPdfBuy('ink',100);c.dgsBack();await c.dgsPdfOpen();
  await c.dgsPdfBuy('ink',100);await c.dgsPdfSend(pdfButton());c.dgsBack();
  assert.equal(calls.length,2);assert.equal(calls[1].url,'/digest/themes/buy');
  calls[1].resolve({status:'ok',points_left:100});await purchase;
  assert.equal(c.points,100);assert.equal(get('dgs-pdf-sheet').style.display,'none');
});
test('cancelled or unconfirmed purchases do not count as success, retry is possible',async()=>{
  const {c,calls,events}=await pdfReader();
  c.confirm=()=>false;await c.dgsPdfBuy('ink',100);assert.equal(calls.length,1);
  c.confirm=()=>true;
  const first=c.dgsPdfBuy('ink',100);calls[1].resolve({points_left:0});await first;
  assert.equal(c.points,200);assert(!events.includes('digest_theme_buy'));
  const retry=c.dgsPdfBuy('ink',100);c.telegramId=456;
  calls[2].resolve({status:'ok',points_left:100});await retry;
  assert.equal(c.points,200);assert(!events.includes('digest_theme_buy'));
});

test('feed opens a member lesson in place, keeping the trigger for return',async()=>{
  const {c,pending,opened}=issueReader();
  c.dgsMode='feed';c.innerHeight=640;
  let focus;
  const trigger={isConnected:true,focus:opts=>focus=opts.preventScroll,
    getBoundingClientRect:()=>({top:120,bottom:164}),removeAttribute(){}};
  const first=c.dgsOpenLecture('lesson',null,null,trigger);
  pending.shift()();await first;
  assert.equal(focus,true);assert.deepEqual(opened,['lesson']);
  const next=c.dgsOpenLecture('lesson',null,null,trigger);
  trigger.isConnected=false;
  pending.shift()();await next;
  assert.deepEqual(opened,['lesson']);
});

test('feed ignores delayed lesson after Back, account change or loss of membership',async()=>{
  for(const leave of [c=>c.dgsRevision++,c=>c.telegramId++,c=>c.isMember=false]){
    const {c,pending,opened}=issueReader();
    c.dgsMode='feed';
    const request=c.dgsOpenLecture('lesson');
    leave(c);pending.shift()();await request;
    assert.deepEqual(opened,[]);
  }
});

test('unavailable reader lesson leaves the reader open without announcing a library redirect',async()=>{
  const notices=[];
  const c={ensureBotAccess:()=>true,ensureLibrary:async()=>{},lectureBySafeKey:()=>null,
    API_URL:'',fetch:async()=>({ok:false}),showToast:s=>notices.push(s)};
  vm.createContext(c);
  const fn=section('async function openLectureByKey(', '  // The reader owns its in-place dialogs');
  vm.runInContext(fn+'}',c);
  await c.openLectureByKey('missing','digest',undefined,()=>true);
  assert.match(notices[0],/Попробуй ещё раз/);
  assert.doesNotMatch(notices[0],/библиотек/);
});
