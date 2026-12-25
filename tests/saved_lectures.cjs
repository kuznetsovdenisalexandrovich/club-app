const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
function section(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert(i > 0 && j > i);
  return html.slice(i, j);
}
const ok = (payload={status:'ok'}) => ({ok:true, json:async()=>payload});
function fixture(){
  const savedSlugs = new Set(), progress = [], notices = [], calls = [];
  let timeout;
  const c = {
    savedSlugs, telegramId:7, API_URL:'https://fixture', AbortController,
    setTimeout:cb=>(timeout=cb,1), clearTimeout(){},
    document:{querySelector:()=>null, querySelectorAll:()=>[]},
    renderPersonalPlanSection(){}, showToast:text=>notices.push(text),
    showOnbTip(){}, onbDone:key=>progress.push(key), tourAdvanceOn:key=>progress.push(key),
    request:async()=>ok(),
    fetch:(url,opts)=>{
      calls.push(opts.method || 'GET');
      return c.request(url,opts);
    }
  };
  vm.createContext(c);
  vm.runInContext(section('let savedListOpen =','async function openStream(key)'),c);
  c.lectureSaveFeedback=(slug,msg)=>{if(msg) notices.push(msg);};
  return {c,progress,notices,calls,expire:()=>timeout()};
}

test('rejected, malformed and aborted saves do not advance introduction or remove a saved lecture', async()=>{
  const {c,progress,notices,expire} = fixture();
  for(const response of [{ok:false,status:503},ok({status:'failed'})]){
    c.request=async()=>response;
    await c.toggleSaved('a');
    assert.equal(c.savedSlugs.size,0);
  }
  c.request=(_,opts)=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('timeout'))));
  const pending=c.toggleSaved('a');
  expire(); await pending;
  assert.equal(notices.length,3);
  assert.deepEqual(progress,[]);
  c.request=async()=>ok();
  await c.toggleSaved('a');
  assert.deepEqual(progress,['lib','lecture_saved']);
  c.request=async()=>({ok:false,status:500});
  await c.toggleSaved('a');
  assert(c.savedSlugs.has('a'));
  c.request=async()=>ok();
  await c.toggleSaved('a');
  assert(!c.savedSlugs.has('a'));
  assert.deepEqual(progress,['lib','lecture_saved']);
});

test('one read and one write per slug in flight, late read merges both additions and deletions', async()=>{
  const {c,calls}=fixture();
  let resolveRead,resolveWrite;
  c.request=async()=>ok(['old']);
  await c.loadSavedSlugs();
  c.request=(_,opts)=>opts.method==='POST' ? new Promise(r=>resolveWrite=r)
    : opts.method==='DELETE' ? ok() : new Promise(r=>resolveRead=r);
  const a=c.loadSavedSlugs();
  assert.equal(c.loadSavedSlugs(),a);
  const b=c.toggleSaved('new');
  await c.toggleSaved('new');
  assert(!c.savedSlugs.has('new'));
  await c.toggleSaved('old');
  resolveWrite(ok()); await b;
  resolveRead(ok(['old','magazine:1'])); await a;
  assert.deepEqual([...c.savedSlugs].sort(),['magazine:1','new']);
  assert.deepEqual(calls,['GET','GET','POST','DELETE']);
  c.request=async()=>ok({error:'not a list'});
  assert.equal(await c.loadSavedSlugs(),false);
  assert(c.savedSlugs.has('new'));
});

test('switching accounts discards earlier reads and write confirmations', async()=>{
  const {c,progress}=fixture();
  let finishWrite,finishRead;
  c.request=(_,opts)=>new Promise(r=>{if(opts.method)finishWrite=r;else finishRead=r;});
  const read=c.loadSavedSlugs(), write=c.toggleSaved('a');
  c.telegramId=8;
  c.request=async()=>ok(['b']);
  await c.loadSavedSlugs();
  finishRead(ok(['old']));finishWrite(ok());
  await Promise.all([read,write]);
  assert.deepEqual([...c.savedSlugs],['b']);
  assert.deepEqual(progress,[]);
});

test('stream, filtered library, saved cards and AI resolve the same index independently',()=>{
  const c={streamCardItems:['stream'],libraryCardItems:['library'],savedCardItems:['saved'],renderedItems:['ai']};
  vm.runInNewContext(section('function cardList(src)', 'let savedSlugs ='),c);
  for(const src of ['stream','library','saved']) assert.equal(c.cardList(src)[0],src);
  assert.equal(c.cardList('lib')[0],'ai');
  assert.match(section('async function openStream(key)','function listSignature'),/lecCardHtml\(l, i, 'stream'/);
  assert.match(section('function renderLibrary(items)', 'function rememberLastLecture'),/lecCardHtml\(l, i, 'library'/);
});

test('Watch later returns to the original tile, filters and expanded lessons even after retry',()=>{
  let top=103,scroll=0,focused=false,restored=null,reset=0;
  const tile={getBoundingClientRect:()=>({top}),focus:()=>{focused=true}};
  const topics={open:true},list={classList:{add(){},remove(){}}};
  const banner={style:{},querySelector:()=>({focus(){}}),scrollIntoView(){top=-200}};
  const rows={opened:new Set(['sales_1']),last:'sales_1'};
  const c={
    document:{getElementById:id=>id==='lib-list'?list:banner,querySelector:q=>q.includes('watch-later')?tile:topics},
    window:{scrollBy:o=>scroll+=o.top},telegramId:7,savedAccount:()=>String(c.telegramId),
    savedListOpen:false,savedReturn:null,clearTimeout(){},savedTipTimer:null,libraryTargetLecture:null,savedMagazineKeys:()=>[],
    savedLoadedAt:1,savedFailed:false,allLectures:[{slug:'sales_1'}],catalogueRowState:()=>rows,
    allTags:['диалог'],activeTagFilter:'диалог',libraryCategory:'',libraryChips(){},renderSavedList:()=>false,
    renderTagFilter(){},refreshCatalogueRows:r=>{restored=r},returnToCatalogue:()=>reset++
  };
  vm.runInNewContext(section('function openSavedList(){','let streamLoadVersion='),c);
  c.openSavedList();
  c.openSavedList();
  c.closeSavedList();
  assert.equal(scroll,-303);
  assert(focused && topics.open && !topics.hidden);
  assert.equal(c.activeTagFilter,'диалог');
  assert.equal(restored,rows);
  assert.equal(c.savedReturn,null);
  c.openSavedList();
  c.telegramId=8;
  c.closeSavedList();
  assert.equal(reset,1);
});

test('late bookmarks finish positioning once and respect scrolling away or a new dialog',()=>{
  const back={},button={},banner={offsetHeight:64,querySelector:()=>button,scrollIntoView(){moves++}};
  let moves=0,layer=null;
  const list={};
  const c={savedListOpen:true,savedReturn:back,savedSlugs:new Set(['a']),allLectures:[{slug:'a'}],
    savedLoadedAt:1,savedFailed:false,magazineData:null,window:{scrollY:95},appBackLayer:()=>layer,
    document:{activeElement:button,getElementById:id=>id==='saved-banner'?banner:list},renderLibrary(){}};
  vm.runInNewContext(section('function savedMagazineKeys(){','function openSavedList(){'),c);
  back.pendingY=60;
  c.renderSavedList();
  layer={};
  back.pendingY=95;
  c.renderSavedList();
  assert.equal(moves,0);
  layer=null;
  back.pendingY=95;
  c.renderSavedList();
  c.renderSavedList();
  assert.equal(moves,1);
});

test('opening Watch later cancels its own pending or visible hint, leaving player guidance alone',()=>{
  let timer=0,hidden=0;
  const tip={dataset:{tip:'onb.tip_listen'},classList:{remove(){hidden++}}};
  const c={localStorage:{getItem(){},setItem(){}},onbActive:false,window:{},
    document:{getElementById:()=>tip},setTimeout:()=>++timer,clearTimeout:id=>{if(id===timer)timer=0}};
  vm.createContext(c);
  vm.runInContext('let savedTipTimer;'+section('function onbTipSeen(key){','function onbSeenSet('),c);
  const enter=section('function openSavedList(){','  const owner=savedAccount();')+'}openSavedList()';
  c.showOnbTip('onb.tip_saved');
  assert.equal(timer,1);
  vm.runInContext(enter,c);
  assert.equal(timer,0);
  assert.equal(hidden,0);
  tip.dataset.tip='onb.tip_saved';
  vm.runInContext(enter,c);
  assert.equal(hidden,1);
});
test('a relocated Watch later tile opens the visible list and returns home at the same offset',()=>{
  let view='portal',scroll=850;
  const tile={closest:q=>q==='#view-portal.active' && view==='portal',getBoundingClientRect:()=>({top:1000-scroll}),focus(){assert.equal(view,'portal')}};
  const topics={},list={classList:{add(){},remove(){}}};
  const banner={style:{},querySelector:()=>({focus(){assert.equal(view,'library')}}),scrollIntoView(){scroll=250}};
  const c={document:{getElementById:id=>id==='lib-list'?list:banner,querySelector:q=>q.includes('watch-later')?tile:topics},
    window:{scrollBy:o=>scroll+=o.top},telegramId:7,savedAccount:()=>'7',switchView:name=>{view=name;scroll=0},
    savedListOpen:false,savedReturn:null,clearTimeout(){},savedTipTimer:null,libraryTargetLecture:null,savedMagazineKeys:()=>[],
    savedLoadedAt:1,savedFailed:false,allLectures:[{}],catalogueRowState:()=>({}),activeTagFilter:null,libraryChips(){},
    renderSavedList:()=>false,renderTagFilter(){},refreshCatalogueRows(){}};
  vm.runInNewContext(section('function openSavedList(){','let streamLoadVersion='),c);
  c.openSavedList();
  assert.equal(view,'library');
  c.openSavedList(); // retry keeps the original return target
  c.closeSavedList();
  assert.equal(view,'portal');
  assert.equal(scroll,850);
});

test('closing the player dismisses only its own tip, including during fade-out',()=>{
  let hidden=0,removed=0;
  const tip={dataset:{tip:'onb.tip_saved'},classList:{remove(){hidden++}}};
  const mini={offsetWidth:160,classList:{contains:()=>false}};
  const c={document:{getElementById:id=>id==='mini-player'?mini:id==='onb-tip'?tip:null,documentElement:{hasAttribute:()=>false}},
    window:{},localStorage:{getItem(){},setItem(){},removeItem(){removed++}},
    onbActive:false,plEl:id=>id==='onb-tip'?tip:null,plAudio:null,
    nurtureOfferCollapsed(){},plCloseVideoOptions(){},plCloseFull(){},setTimeout:fn=>fn(),clearTimeout(){}};
  vm.createContext(c);
  vm.runInContext(section('function onbTipSeen(key){','function onbSeenSet('),c);
  c.document.body={classList:{remove(){}}};
  vm.runInContext(section('function plClose(){','function plOpenFull(){'),c);
  c.plClose();assert.equal(hidden,0);
  tip.dataset.tip='onb.tip_listen';
  c.plClose();assert.equal(hidden,1);
  c.showOnbTip('onb.tip_listen','#mini-player',900);
  assert.equal(removed,1);
});
