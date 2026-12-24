const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
function section(from, to) {
  const start = html.indexOf(from), end = html.indexOf(to, start + 1);
  assert(start >= 0 && end > start);
  return html.slice(start, end);
}
function fixture() {
  const storage = new Map(), manual = [], copied = [], notices = [];
  const picker = {style:{}, classList:{add(){},remove(){}}};
  const page = {};
  const c = vm.createContext({
    BOT_LINK:'https://t.me/club', APP_URL:'https://club.test/', telegramId:99,
    document:{
      body:{appendChild(){}}, querySelector:()=>page, getElementById:id=>id==='share-where-overlay'?picker:null,
      createElement:()=>({style:{},select(){},remove(){}}),execCommand:()=>false
    },
    localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v)},
    navigator:{clipboard:{writeText:async text=>copied.push(text)}}, track(){},
    showToast:msg=>notices.push(msg),ivManualCopy:text=>manual.push(text),
    isInsideVk:()=>false,isInsideMax:()=>false,isInsideTelegram:()=>false
  });
  c.window=c;
  vm.runInContext(section('const VK_APP_LINK ','function botLinkForPlatform()') +
    section('async function copyInviteText(', '// Stream covers:') +
    section('async function ivCopy(', 'async function ivOpen('), c);
  return {c, storage, manual, copied, notices};
}
test('cancel does not copy, remember a new destination or suppress the next choice', async()=>{
  const {c,storage,copied,manual}=fixture();
  c.navigator.share=async()=>{throw Object.assign(Error(),{name:'AbortError'})};
  c.shareWithChoice('Идеи','li_a');
  await c.shareWherePick('tg');
  assert.equal(storage.size+copied.length+manual.length,0);
  c.navigator.share=async()=>{};
  c.shareWithChoice('Идеи','li_a');
  await c.shareWherePick('vk');
  assert.equal(storage.get('club_app_share_where'),'vk');
});
test('failed Telegram bridge and denied clipboard give one manual link without a false success',async()=>{
  const {c,manual,notices}=fixture();
  c.isInsideTelegram=()=>true;
  c.Telegram={WebApp:{openTelegramLink(){throw Error('offline')}}};
  c.navigator.share=async()=>{throw Object.assign(Error(),{name:'NotAllowedError'})};
  c.navigator.clipboard.writeText=async()=>{throw Error('denied')};
  const url='https://t.me/club/app?startapp=li_a_99';
  assert.equal(await c.shareSomething('Идеи',url),false);
  assert.deepEqual(manual,['Идеи '+url]);
  assert.deepEqual(notices,[]);
  c.document.execCommand=()=>true;
  assert.equal(await c.shareSomething('Идеи',url),true);
  assert.deepEqual(notices,['Скопировано']);
  assert.equal(manual.length,1);
});
test('a late rejection cannot open a copy dialog after navigating away',async()=>{
  const {c,manual,notices}=fixture();
  let reject;
  c.navigator.clipboard.writeText=()=>new Promise((_,no)=>{reject=no});
  const pending=c.shareSomething('Идеи','https://club.test/');
  c.document.querySelector=()=>null;
  reject(Error('denied'));
  assert.equal(await pending,false);
  assert.deepEqual([manual,notices],[[],[]]);
});
test('a player or ideas modal can share its own lesson while the catalog is empty',async()=>{
  const {c,copied,storage}=fixture();storage.set('club_app_share_where','tg');
  const lec={slug:'practice',title:'Тема',has_audio:true,key_insights:[{}]};
  Object.assign(c,{allLectures:[],plQueue:[lec],plIndex:0,t:()=>'{название}',safeContentKey:x=>x});
  vm.runInContext(section('function shareLecture(', 'let savedListOpen')+
    section('function plShareCurrent()', 'function plCloseFull()'),c);
  c.plShareCurrent();await new Promise(r=>setImmediate(r));
  c.shareLecture(lec.slug,'insights',lec);
  assert.deepEqual(copied,['Тема https://t.me/club/app?startapp=la_practice_99','Тема https://t.me/club/app?startapp=li_practice_99']);
});
test('links target the exact practice after sorting, including guest preview and delayed exit',async()=>{
  for (const member of [false,true]) for (const mode of ['audio','insights']){
    const lesson={slug:'practice',has_audio:true,key_insights:[{}]},calls=[];
    const c=vm.createContext({
      ensureBotAccess:()=>true,ensureLibrary:async()=>{},lectureBySafeKey:()=>lesson,
      lectureRecordingAccess:()=>member,showSingleLecture:l=>{c.libraryTargetLecture=l},
      libraryCardItems:[{slug:'theory'},lesson],document:{getElementById:()=>({classList:{contains:()=>true}})},
      setTimeout:fn=>{c.pending=fn},playLecture:(i,src)=>calls.push(['audio',i,src]),
      openInsightsModal:(i,src)=>calls.push(['insights',i,src])
    });
    vm.runInContext(section('async function openLectureByKey(', 'function contentKeyWithoutTail('),c);
    await c.openLectureByKey(lesson.slug,mode);
    c.pending();
    assert.deepEqual(calls,[[mode,1,'library']]);
    await c.openLectureByKey(lesson.slug,mode);
    c.libraryTargetLecture=null;
    c.pending();
    assert.equal(calls.length,1);
  }
});

test('archive fallback keeps the lesson number after a referral or post marker was removed',async()=>{
  for (const [payload,slug] of [['sales_03_999999','sales_03'],['lesson_12_u12345678','lesson_12'],
      ['meeting_p01_p7','meeting_p01'],['practice_09_-3456','practice_09']]){
    const requests=[],opened=[];
    const c=vm.createContext({
      API_URL:'https://fixture',allLectures:[],ensureBotAccess:()=>true,ensureLibrary:async()=>{},
      lectureBySafeKey:()=>null,lectureRecordingAccess:()=>true,showSingleLecture:l=>opened.push(l.slug),
      fetch:async url=>{
        requests.push(url);
        if(url.includes('/gpt/'))return {ok:false};
        return {ok:true,json:async()=>({slug:url.split('/').pop()})};
      }
    });
    vm.runInContext(section('async function openLectureByKey(', 'function contentFromUrl('),c);
    await c.openLectureByKey(c.contentKeyWithoutTail(payload),'');
    assert.equal(requests.at(-1),'https://fixture/lectures/'+slug);
    assert.deepEqual(opened,[slug]);
  }
});

test('an archive address resolved by the server is already a complete slug',async()=>{
  const c=vm.createContext({
    API_URL:'https://fixture',allLectures:[],ensureBotAccess:()=>true,ensureLibrary:async()=>{},
    lectureBySafeKey:()=>null,lectureRecordingAccess:()=>true,showSingleLecture:l=>{c.opened=l.slug},
    fetch:async url=>({ok:true,json:async()=>({slug:url.includes('/gpt/')?'practice_12':url.split('/').pop()})})
  });
  vm.runInContext(section('async function openLectureByKey(', 'function contentFromUrl('),c);
  await c.openLectureByKey('short-address','');
  assert.equal(c.opened,'practice_12');
});

test('only an automatic summary restores its own current lesson after the overlay closes',()=>{
  let positioned=0,frame,blocked=false;
  const cancelled=[];
  const entry={slug:'practice_03'},overlay={classList:{remove(){}}};
  const button={dataset:entry,closest:()=>({scrollIntoView:()=>positioned++})};
  const c=vm.createContext({
    document:{getElementById:id=>({
      'view-library':{classList:{contains:()=>true}},
      'lib-list':{querySelectorAll:()=>[button]},
      'insights-modal-overlay':overlay
    })[id]},window:{},libraryTargetLecture:entry,nurtureOfferCollapsed(){},
    cancelPendingTgAccess(){cancelled.push('tg')},cancelPendingVkGate(){cancelled.push('vk')},
    appBackLayer:()=>blocked,requestAnimationFrame:fn=>{frame=fn}
  });
  vm.runInContext(section('function positionSingleLecture(', '\n}')+'\n}'+
    section('function closeInsightsModal()', 'function openPdfLockNotice('),c);
  c.closeInsightsModal();
  assert.deepEqual(cancelled,['tg','vk']);
  assert.equal(frame,undefined);
  overlay.entryLesson=entry;c.closeInsightsModal();frame();
  assert.equal(positioned,1);
  assert.equal(overlay.entryLesson,null);
  overlay.entryLesson=entry;c.closeInsightsModal();blocked=true;frame();
  blocked=false;
  overlay.entryLesson=entry;c.closeInsightsModal();c.libraryTargetLecture=null;frame();
  assert.equal(positioned,1);
});

test('late stream tiles cannot override scrolling away from a direct lesson',async()=>{
  for (const action of ['stay','scroll','leave','dialog']){
    const entry={slug:'practice_03'};
    let jumps=0,resolve;
    const target={dataset:entry,closest:()=>({scrollIntoView:()=>jumps++})};
    const c=vm.createContext({
      streamsLoading:new Promise(r=>resolve=r),savedListOpen:false,screenRefreshedAt:{},
      document:{getElementById:id=>({
        'view-library':{classList:{contains:()=>true}},
        'lib-list':{querySelectorAll:()=>[target]}
      })[id]},window:{scrollY:50},appBackLayer:()=>action==='dialog',switchView(){}
    });
    vm.runInContext(section('function showSingleLecture(', 'function positionSingleLecture(')+
      section('function positionSingleLecture(', '\n}')+'\n}',c);
    c.showSingleLecture(entry);
    assert.equal(jumps,1);
    if(action==='scroll')c.window.scrollY=250;
    if(action==='leave')c.libraryTargetLecture=null;
    resolve();
    await c.streamsLoading;
    assert.equal(jumps,action==='stay'?2:1,action);
  }
});

test('late share fallback is bound to the exact reader visit, account and top dialog',async()=>{
  for(const change of ['next issue','PDF picker','another account','same issue']){
    const {c,manual,notices}=fixture();
    const reader={id:'dgs',classList:{flags:new Set(),contains(k){return this.flags.has(k)},add(k){this.flags.add(k)}}};
    c.appBackLayer=()=>({el:reader});
    c.dgsRevision=7;
    c.document.activeElement={isConnected:true};
    let reject,attempts=0;
    c.document.execCommand=()=>{attempts++;return false};
    c.navigator.clipboard.writeText=()=>new Promise((_,no)=>{reject=no});
    const pending=c.shareSomething('Выпуск','https://club.test/?startapp=dg_first');
    if(change==='next issue')c.dgsRevision++;
    if(change==='another account')c.telegramId++;
    if(change==='PDF picker')reader.classList.add('pdf-open');
    reject(Error('denied'));
    assert.equal(await pending,false);
    const expected=change==='same issue'?1:0;
    assert.equal(attempts,expected,change);
    assert.equal(manual.length,expected,change);
    assert.equal(notices.length,0);
  }
});
test('late share success does not save a platform for another reader visit',async()=>{
  const {c,storage}=fixture();
  const reader={id:'dgs',classList:{contains:()=>false}};
  c.appBackLayer=()=>({el:reader});c.dgsRevision=5;
  let resolve;
  c.navigator.share=()=>new Promise(done=>{resolve=done});
  c.shareWithChoice('Выпуск','dg_first');
  const sent=c.shareWherePick('tg');
  c.dgsRevision++;resolve();await sent;
  assert.equal(storage.size,0);
});
