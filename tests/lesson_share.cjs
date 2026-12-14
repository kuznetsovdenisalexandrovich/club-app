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
