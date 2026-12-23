const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('fs').readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
function slice(start,end){
  const i=source.indexOf(start),j=source.indexOf(end,i);
  assert(i>=0&&j>i);
  return source.slice(i,j);
}
function app(){
  const card={style:{},classList:{add(){}},childElementCount:0};
  const header={style:{},classList:{add(){}}};
  const button={disabled:false},reply={remove(){card.innerHTML=''}};
  const c={URL,API_URL:'https://test',telegramId:123,isMember:true,
    qaVkId:()=>'',liteRemindDue:()=>false,hasVisibleText:Boolean,t:()=>'',DEEPLINKS:{profile:{}},
    document:{getElementById:id=>({'news-card':card,'news-header':header,'sup-reply-42':reply})[id],
      querySelector:()=>button,addEventListener(){}},
    card,header,button,apiRequest:async path=>path.includes('/support/my')?[{id:42,reply:'Личный ответ',replied_at:'1'}]:{}};
  vm.createContext(c);
  vm.runInContext(slice('function escapeHtml(s){','\n}')+'\n}'+slice('let supportReplies =','function notificationSaveMessage'),c);
  return c;
}
test('reply links retain query strings and balanced parentheses and escape markup once',()=>{
  const c=app();
  const out=c.supportLinkify('<b>текст</b> (https://example.test/a(1)?v=2&key=3).');
  assert.match(out,/&lt;b&gt;текст&lt;\/b&gt;/);
  assert(out.includes('href="https://example.test/a(1)?v=2&amp;key=3"'));
  assert(out.endsWith('</a>).'));
  assert(!out.includes('onclick'));
  assert.equal(c.supportRoute('https://t.me/other_bot/app?startapp=games'),'');
  assert.equal(c.supportRoute('https://t.me/youselllikeagod_bot/app?x=3&startapp=games'),'games');
  assert.equal(c.supportRoute('https://t.me/youselllikeagod_bot/app?startapp=profile'),'profile');
});
test('failed read can be retried, double click sends once, a late snapshot cannot revive a read reply',async()=>{
  const c=app();
  await c.loadNews();
  await c.markSupportReplySeen(42);
  assert.match(c.card.innerHTML,/Личный ответ/);
  assert(!c.button.disabled);
  let deliver,posts=0;
  c.apiRequest=async path=>{
    if(path.includes('/support/my'))return new Promise(resolve=>deliver=resolve);
    if(path.endsWith('/seen')){posts++;return {status:'ok'}}
    return {};
  };
  const inflight=c.loadNews();
  await Promise.all([c.markSupportReplySeen(42),c.markSupportReplySeen(42)]);
  deliver([{id:42,reply:'Личный ответ',replied_at:'1'}]);
  await inflight;
  assert.equal(posts,1);
  assert.equal(c.card.style.display,'none');
  assert.equal(c.header.style.display,'none');
  const next=c.loadNews();
  deliver([{id:42,reply:'Новый ответ',replied_at:'2'}]);
  await next;
  assert.match(c.card.innerHTML,/Новый ответ/);
  c.telegramId=null;
  await c.loadNews();
  assert.equal(c.card.innerHTML,'');
});
test('restoring web identity during guest portal load fetches personal news without duplicating portal jobs',async()=>{
  const c=app();
  c.telegramId=null;
  let finish,starts=0;
  const reads=[],request=c.apiRequest;
  c.apiRequest=async path=>{reads.push(path);return request(path)};
  c.startLiveWatch=()=>starts++;
  c.loadContinueWidget=()=>new Promise(resolve=>finish=resolve);
  for(const name of ['loadWidgetMonth','loadRaffle','loadSavedSlugs','loadCards','loadDigestBlock','loadStories'])c[name]=()=>{};
  vm.runInContext(slice('let portalDataPending=','// Populate the real app'),c);
  const first=c.loadPortalData();
  c.telegramId=123;
  assert.equal(c.loadPortalData(),first);
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(c.card.innerHTML,/Личный ответ/);
  assert.equal(starts,1);
  assert.equal(reads.filter(r=>r.endsWith('/news/latest')).length,1);
  assert.equal(reads.filter(r=>r.endsWith('/news/urgent')).length,1);
  finish();await first;
});
test('hide only common news across redraws and reload, leaving personal and urgent entries intact',async()=>{
 const store=new Map();
 const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 function fixture(){
  const c=app();
  c.localStorage=storage;
  c.card.querySelector=()=>c.card.innerHTML.includes('news-hide')?c.button:null;
  c.button.closest=()=>({remove(){}});
  c.header.querySelector=()=>null;
  c.apiRequest=async p=>p.endsWith('/news/latest')?{common_text:c.text||'Объявление'}:
    p.endsWith('/news/urgent')?{text:'Срочное'}:p.includes('/support/my')?[{id:42,reply:'Личное',replied_at:'1'}]:{};
  return c;
 }
 const c=fixture();
 await c.loadNews();
 assert.match(c.card.innerHTML,/Скрыть новость/);
 c.button.onclick();
 for(const a of [c,fixture()]){
  await a.loadNews();
  assert.doesNotMatch(a.card.innerHTML,/Объявление|news-hide/);
  assert.match(a.card.innerHTML,/Срочное/);
  assert.match(a.card.innerHTML,/Личное/);
  assert.equal(a.header.style.display,'flex');
 }
 c.telegramId=456;
 await c.loadNews();assert.match(c.card.innerHTML,/Объявление/);
 c.telegramId=123;c.text='Новая публикация';
 await c.loadNews();assert.match(c.card.innerHTML,/Новая публикация/);
});

test('Home news links to the feed and notification shortcuts live in schedule and profile',()=>{
  const header=slice('id="news-header"', 'id="news-card"');
  assert.match(header,/<a [^>]*href="#dgs"[^>]*openFeed\(\)[^>]*>Все обновления<\/a>/);
  assert.doesNotMatch(header,/<button|openNotificationsSection/);
  assert.doesNotMatch(slice('id="news-header"', 'id="view-profile"'),/onclick="openNotificationsSection\(\)"/);
  assert.match(slice('id="view-profile"', 'id="view-schedule"'),/onclick="openNotificationsSection\(\)">Уведомления/);
  assert.match(slice('id="view-schedule"', 'id="notif-section"'),/onclick="openNotificationsSection\(\)">Настроить уведомления/);
});

test('hiding the only news removes its heading and a later publication can reuse the same text', async()=>{
 const c=app();c.queueMicrotask=queueMicrotask;
 c.card.querySelector=()=>c.card.innerHTML.includes('news-hide')?c.button:null;
 c.button.closest=()=>({remove(){}});
 let id=18;
 c.apiRequest=async path=>path.endsWith('/news/latest')?{news_id:id,common_text:'Анонс'}:{};
 vm.runInContext('homeMarks().ready=true',c);
 await c.loadNews();c.button.onclick();assert.equal(c.header.style.display,'none');
 await c.loadNews();assert.equal(c.header.style.display,'none');
 id++;await c.loadNews();assert.equal(c.header.style.display,'flex');
});
test('a direct digest visit before shelf data is scoped to the current account and issue',()=>{
 const c=app();c.queueMicrotask=queueMicrotask;c.document.querySelectorAll=()=>[];
 vm.runInContext("let digestLatest=null;"+slice('function dgSeenKey()', 'async function ensureDigestLatest()'),c);
 vm.runInContext("dgMarkSeen('dec');digestLatest={slug:'dec'};applyHomeMarks({})",c);
 assert.equal(c.dgIsNew(),false);
 vm.runInContext("digestLatest={slug:'jan'};dgMarkSeen('dec')",c);
 assert.equal(c.dgIsNew(),true);
 vm.runInContext("telegramId=456;digestLatest={slug:'dec'};applyHomeMarks({})",c);
 assert.equal(c.dgIsNew(),true);
 vm.runInContext("applyHomeMarks({home_seen:['digest:dec']})",c);
 assert.equal(c.dgIsNew(),false);
});

test('Help from a reply keeps paged support open only for the same viewer and Back',()=>{
  for(const mode of ['back','destination','new viewer']){
    const events=[];
    const support={inert:false,classList:{contains:()=>true}};
    const link={closest:s=>s==='#support-popup-overlay.open'?support:null,focus:()=>events.push('link')};
    let open=false;
    const overlay={classList:{add(){open=true},remove(){open=false},contains:()=>open}};
    const ctx={
      telegramId:7,supportHistoryOwner:'7',hdOpenSecs:new Set(),hdHistory:[],hdVisit:0,
      document:{
        activeElement:link,
        getElementById:id=>id==='hd-overlay'?overlay:{replaceChildren(){},focus(){}},
        querySelector:s=>s==='#ai-popup-overlay.open'?null:{setAttribute(){}},querySelectorAll:()=>[]
      },
      closeClubVideoFullscreen(){},helpDocsLoad(){},helpDocsSetSideOpen(){},helpDocsSyncThemeIcon(){},
      helpDocsPauseVideos(){},helpDocsToggleSide(){},howtoBack:()=>false,
      closeSupportPopup:navigate=>events.push(navigate?'navigate':'close')
    };
    vm.runInNewContext(slice('let hdOrigin = null;', 'function helpDocsNavigate(')+
      slice('function openHelpDocs(', 'function helpDocsSyncThemeIcon('),ctx);
    ctx.openHelpDocs();
    assert.ok(open && support.inert);
    if(mode==='new viewer')ctx.telegramId=8;
    ctx.closeHelpDocs(mode!=='destination');
    assert.ok(!open && !support.inert);
    assert.deepEqual(events,[mode==='back'?'link':'navigate']);
  }
});
