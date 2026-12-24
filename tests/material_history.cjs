const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'material-history.js'),'utf8');
function env(){
 const storage=new Map(),calls=[],timers=[],events={};let now=10000;
 const c={Date:{now:()=>++now},Map,Set,JSON,Number,String,Math,Promise,console,queueMicrotask,
  plPendingSeek:null,telegramId:77,API_URL:'https://api.example',localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
  document:{getElementById:()=>null,addEventListener:(k,v)=>events[k]=v},addEventListener:(k,v)=>events[k]=v,
  setTimeout:f=>(timers.push(f),timers.length),clearTimeout:()=>{},requestAnimationFrame:f=>f(),
  apiRequest:async(url,opts)=>{calls.push({url,opts});return url.includes('/lectures/')?{slug:'lesson',title:'Lesson',has_audio:true}:{items:[]};},
  playOneLecture:l=>calls.push({audio:l.slug,seek:c.plPendingSeek.sec}),showToast:()=>{},lectureRecordingAccess:()=>true,openLectureAsGuest:()=>{},openLectureByPlatform:l=>calls.push({external:l.slug}),openUrl:url=>calls.push({external:url})};
 c.window=c;vm.createContext(c);vm.runInContext(source,c);return {c,h:c.ClubMaterialHistory,storage,calls,timers};
}
test('audio resumes its stored second in existing audio player',async()=>{const {h,calls}=env();h.remember('audio','lesson','Lesson',{position:123});await h.open();assert.deepEqual(calls.at(-1),{audio:'lesson',seek:123});});
test('formats do not overwrite each other and explicit rewind wins',()=>{const {h}=env();h.remember('audio','lesson','Lesson',{position:123});h.remember('insights','lesson','Lesson',{position:450});h.remember('audio','lesson','Lesson',{position:20});assert.equal(h.available().length,2);assert.equal(h.get('audio','lesson').position,20);});
test('completed material disappears without resurrecting on pause',()=>{const {h}=env();h.media('meeting','31','Meeting',{method:'stop',time:500,duration:500});h.media('meeting','31','Meeting',{method:'pause',time:500,duration:500});assert.equal(h.available().length,0);});
test('account switch isolates local histories and pending writes',async()=>{const {h,c,calls}=env();h.remember('audio','lesson','Private');c.telegramId=88;assert.equal(h.available().length,0);await h.flush();assert.equal(calls.length,0);c.telegramId=77;assert.equal(h.available()[0].title,'Private');});
test('network error keeps local history and retries on later action',async()=>{const {h,c}=env();h.remember('audio','lesson','Lesson',{position:90});c.apiRequest=async()=>{throw Error('offline');};await h.flush();assert.equal(h.get('audio','lesson').position,90);let count=0;c.apiRequest=async()=>{count++;return {items:[]}};await h.flush();assert.equal(count,1);});
test('late remote read cannot replace more recent local activity',async()=>{const {h,c}=env();let resolve;c.apiRequest=()=>new Promise(r=>resolve=r);const pending=h.sync();h.remember('audio','lesson','New',{position:80});resolve({items:[{kind:'audio',id:'lesson',title:'Old',at:1,position:200}]});await pending;assert.equal(h.get('audio','lesson').position,80);});
test('scroll position restores and listener is cleaned up',()=>{const {h}=env(),listeners={};h.remember('insights','lesson','Lesson',{position:200});const el={scrollTop:0,scrollHeight:1000,clientHeight:200,addEventListener:(k,v)=>listeners[k]=v,removeEventListener:k=>delete listeners[k]};h.watchScroll('insights','lesson','Lesson',el);assert.equal(el.scrollTop,200);el.scrollTop=450;h.stopScroll(el);assert.equal(h.get('insights','lesson').position,450);assert.equal(Object.keys(listeners).length,0);});
test('unknown URL targets are not persisted',()=>{const {h}=env();h.remember('lecture','https://bad.example','Bad');assert.equal(h.available().length,0);});
test('history bounded to 30 records',()=>{const {h}=env();for(let i=0;i<50;i++)h.remember('audio','lesson'+i,'Lesson');assert.equal(h.available().length,30);});
test('new bundle matches source and legacy media engine remains intact',()=>{const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),marker='<script data-club-bundle="material-history.js">',a=html.indexOf(marker)+marker.length;assert.equal(html.slice(a,html.indexOf('</script>',a)),source);assert(html.includes("rememberLastLecture(lec,'audio')"));assert(html.includes("ClubMaterialHistory?.media('bonus'"));});
test('leaving home or switching accounts prevents a late lecture link or audio start',async()=>{
 for(const kind of ['lecture','audio'])for(const leave of [true,false]){
  const {h,c,calls}=env();
  h.remember(kind,'lesson','Lesson');
  let done;
  c.apiRequest=()=>new Promise(resolve=>{done=resolve});
  const pending=h.open();
  if(leave)h.cancelPending();else c.telegramId=99;
  done({slug:'lesson'});
  await pending;
  assert.deepEqual(calls,[]);
 }
});
test('duplicate taps reuse a single attempt and a new material supersedes the older choice',async()=>{
 const {h,c,calls}=env();
 const requests=[];
 c.apiRequest=()=>new Promise(resolve=>requests.push(resolve));
 h.remember('audio','lesson','A',{position:9});
 const first=h.open();
 await h.open();
 assert.equal(requests.length,1);
 h.remember('lecture','lesson','B');
 const second=h.open();
 assert.equal(requests.length,2);
 requests[0]({slug:'lesson'});
 await first;
 requests[1]({slug:'lesson'});
 await second;
 assert.deepEqual(calls,[{external:'lesson'}]);
});

function magazineEnv(){
 const {h,c,calls}=env(),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const requests=[],notes=[],cards=[];
 Object.assign(c,{
  magazineIssueGeneration:0,appBackLayer:()=>null,track(){},rememberMagazineRead(){},
  magazineIssueByKey:()=>null,openMagazineIssue:key=>cards.push(key),
  showToast:text=>notes.push(text),
  loadMagazine:async()=>{requests.push('shelf');return {issues:[]};},
  apiRequest:url=>{requests.push(url);return c.reply(url);}
 });
 vm.runInContext(html.slice(html.indexOf('async function resumeMagazineIssue('),html.indexOf('function magFitReader(')),c);
 h.remember('magazine','vol01','Выпуск 1',{platform:'pc',position:35});
 return {c,h,calls,requests,notes,cards};
}

test('resume magazine requests one ticket and discards late results after navigation, account change or a new dialog',async()=>{
 for(const mode of ['ok','cancel','login','dialog','layer']){
  const {h,c,requests,calls,notes}=magazineEnv();
  let resolve;
  c.reply=()=>new Promise(r=>resolve=r);
  const started=h.open();
  await h.open();
  if(mode==='cancel')h.cancelPending();
  if(mode==='login')c.telegramId=88;
  if(mode==='dialog')c.magazineIssueGeneration++;
  if(mode==='layer')c.appBackLayer=()=>({id:'another'});
  resolve({url:'https://example.test/reader'});
  await started;
  assert.equal(requests.length,1);
  assert.match(requests[0],/vol01\/ticket\?telegram_id=77&variant=pc&ctx=pwa/);
  assert.deepEqual(calls,mode==='ok'?[{external:'https://example.test/reader'}]:[]);
  assert.deepEqual(notes,[]);
 }
});

test('missing PC edition falls back once in Telegram and preserves separate reading positions',async()=>{
 const {h,c,requests,calls}=magazineEnv();
 c.Telegram={WebApp:{initDataUnsafe:{user:{id:77}}}};
 c.reply=async url=>{
  if(url.includes('variant=pc'))throw {status:404};
  return {url:'https://example.test/mobile'};
 };
 await h.open();
 assert.equal(requests.length,2);
 assert.match(requests[1],/variant=mobile&ctx=tg/);
 assert.deepEqual(calls,[{external:'https://example.test/mobile'}]);
 assert.equal(h.get('magazine','vol01','pc').position,35);
 assert.equal(h.get('magazine','vol01','mobile').position,0);
 assert.equal(h.available().length,1);
 assert.equal(h.available()[0].platform,'mobile');
});

test('403 checks the fresh shelf without switching format and ignores stale access',async()=>{
 for(const mode of ['locked','missing','offline','cancel']){
  const {h,c,requests,calls,cards,notes}=magazineEnv();
  c.reply=async()=>{throw {status:403}};
  c.magazineIssueByKey=()=>mode==='missing'?null:{unlocked:false};
  const load=c.loadMagazine;
  c.loadMagazine=async()=>{
   const fresh=await load();
   if(mode==='cancel')h.cancelPending();
   return mode==='offline'?null:fresh;
  };
  await h.open();
  assert.equal(requests.length,2);
  assert.equal(requests[1],'shelf');
  assert.deepEqual(calls,[]);
  assert.deepEqual(cards,mode==='locked'?['vol01']:[]);
  assert.equal(notes.length,Number(mode==='missing'||mode==='offline'));
 }
});

test('a failed ticket can be retried without an extra shelf request',async()=>{
 const {h,c,calls,requests,notes}=magazineEnv();
 c.reply=async()=>{throw {status:503}};
 await h.open();
 assert.equal(notes.length,1);
 assert.equal(calls.length,0);
 c.reply=async()=>({url:'https://example.test/retry'});
 await h.open();
 assert.equal(requests.length,2);
 assert.deepEqual(calls,[{external:'https://example.test/retry'}]);
});

test('magazine Back restores the home or library position only for the same account',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const remember=html.slice(html.indexOf("  if(name==='magazine' && !document.getElementById('view-magazine')"),html.indexOf("  if(name==='deck-rules')deckFromCards="));
 const back=html.slice(html.indexOf('var magazineReturn = null;'),html.indexOf('function openMagazine('));
 for(const origin of ['library','portal','moved','changed']){
  const log=[],row={scrollLeft:124};
  const ctx=vm.createContext({
   name:'magazine',telegramId:77,window:{scrollY:310,scrollTo:opts=>log.push(opts.top)},
   document:{querySelector:()=>({focus:()=>log.push('focus')}),getElementById:id=>id==='streams-row'?row:{classList:{contains:()=>id===(['portal','moved'].includes(origin)?'view-portal':'view-library')}}},
   switchView:name=>log.push(name)
  });
  vm.runInContext(back+remember,ctx);
  if(origin==='moved'){
    ctx.magazineReturn.fromStreams=true;
    ctx.document.querySelector=q=>{assert.equal(q,'#view-portal .magazine-tile');return {focus:()=>log.push('focus')}};
  }
  row.scrollLeft=0;
  if(origin==='changed')ctx.telegramId=88;
  ctx.magazineBack();
  assert.deepEqual(log,origin==='library'?['library',310]:['portal','moved'].includes(origin)?['portal',310,'focus']:['portal']);
  assert.equal(row.scrollLeft,origin==='library'?124:0);
  assert.equal(ctx.magazineReturn,null);
 }
});

test('continuing a video passes the history guard and ignores repeat taps',async()=>{
 const {h,c}=env();
 let current,release,opens=0;
 c.QuizRecommendations={resume:(slug,guard)=>{
  assert.equal(slug,'lesson');opens++;current=guard;
  return new Promise(resolve=>{release=resolve});
 }};
 h.remember('learning','lesson','Видео',{position:20});
 const first=h.open();
 await h.open();assert.equal(opens,1);assert.equal(current(),true);
 h.cancelPending();assert.equal(current(),false);release();await first;
});

test('collapsing recent lessons before toggle or opening another layer prevents a late launch',async()=>{
 for(const kind of ['lecture','audio','insights'])for(const action of ['collapse','dialog','success']){
  const {h,c,calls,timers}=env(),list={open:true},row={textContent:'Lesson'};
  c.document.getElementById=id=>id==='continue-recent'?list:null;
  let release,layer=null;
  c.appBackLayer=()=>layer;
  const wait=new Promise(resolve=>{release=resolve});
  c.apiRequest=async()=>{await wait;return {slug:'lesson',title:'Lesson',has_audio:true}};
  c.openLectureByKey=async(key,mode,seconds,current)=>{await wait;if(current())calls.push({mode})};
  const task=h.open({kind,id:'lesson',title:'Lesson'},row);
  timers.at(-1)();
  assert.match(row.textContent,/Открываю/);
  if(action==='collapse')list.open=false;
  if(action==='dialog')layer={};
  release();await task;
  assert.equal(row.textContent,'Lesson');
  assert.equal(calls.length,action==='success'?1:0);
  if(kind==='insights'&&action==='success')assert.equal(calls[0].mode,'resume-insights');
 }
});

test('history resumes the exact summary in place, including archived material and late responses',async()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const block=html.slice(html.indexOf('async function openLectureByKey('),html.indexOf('function contentKeyWithoutTail('));
 const lesson={slug:'sales_03',key_insights:[{insight:'Example'}]};
 for(const state of ['current','archive','left','empty']){
  const calls=[],allLectures=[{slug:'sales'}];
  if(state==='current')allLectures.push(lesson);
  const c={allLectures,API_URL:'/api',ensureBotAccess:()=>true,ensureLibrary:async()=>{},
   lectureBySafeKey:key=>allLectures.find(l=>l.slug===key),
   fetch:async url=>({ok:url.endsWith('/lectures/sales_03'),json:async()=>state==='empty'?{...lesson,key_insights:[]}:lesson}),
   openInsightsModal:(i,src)=>calls.push([i,src,allLectures[i].slug]),showToast:()=>calls.push('retry')};
  vm.createContext(c);vm.runInContext(block,c);
  let current=true;
  const task=c.openLectureByKey('sales_03','resume-insights',undefined,()=>current);
  if(state==='left')current=false;
  await task;
  assert.deepEqual(calls,state==='left'?[]:state==='empty'?['retry']:[[1,'history','sales_03']]);
 }
});

function readerElement(){
 const listeners={};
 return {scrollTop:0,scrollHeight:1800,clientHeight:400,
  addEventListener:(k,fn)=>listeners[k]=fn,removeEventListener:k=>delete listeners[k],
  scrollTo(top){this.scrollTop=top;listeners.scroll?.()}};
}
test('Back through an unchanged digest preserves the selected summary and both positions',()=>{
 const {h,timers}=env(),parent=readerElement(),child=readerElement();
 h.watchScroll('digest','monthly','Monthly',parent);
 parent.scrollTo(620);
 h.watchScroll('insights','lesson','Lesson',child);
 child.scrollTo(230);
 h.stopScroll(child);
 const summary=h.get('insights','lesson');
 h.stopScroll(parent);
 assert.equal(h.get('digest','monthly').position,620);
 assert.equal(summary.position,230);
 assert.equal(h.available()[0],summary);
 for(const fn of timers.slice())fn();
 assert.equal(h.available()[0],summary);
});
test('reading the parent again, including a rewind to the top, updates Continue',()=>{
 const {h}=env(),parent=readerElement(),child=readerElement();
 h.remember('digest','monthly','Monthly',{position:620});
 h.watchScroll('digest','monthly','Monthly',parent);
 h.watchScroll('insights','lesson','Lesson',child);h.stopScroll(child);
 parent.scrollTo(0);h.stopScroll(parent);
 assert.equal(h.available()[0].kind,'digest');
 assert.equal(h.available()[0].position,0);
});
test('a late restore cannot move the next reader or erase the saved position on immediate close',()=>{
 const {h,c}=env(),node=readerElement(),frames=[];
 c.requestAnimationFrame=fn=>frames.push(fn);
 h.remember('insights','first','First',{position:420});
 h.watchScroll('insights','first','First',node);
 h.stopScroll(node);
 h.watchScroll('insights','next','Next',node);
 frames.shift()();
 assert.equal(node.scrollTop,0);
 assert.equal(h.get('insights','first').position,420);
});
test('a previous profile scroll cannot write to the new profile or restore into its screen',()=>{
 const {h,c,timers}=env(),node=readerElement();
 h.watchScroll('personal_digest','2026-12-01:2026-12-20','Private',node);
 node.scrollTo(280);c.telegramId=88;
 h.stopScroll(node);
 for(const fn of timers.slice())fn();
 assert.equal(h.available().length,0);
});

test('Continue resolves a fresh lecture through its saved platform and preserves recording restrictions',async()=>{
 for(const access of [true,false]){
  const {h,c}=env(),route=[];
  c.apiRequest=async()=>({slug:'lesson',title:'Lesson',link_vk:'fresh-vk',link:'fresh-tg'});
  c.lectureRecordingAccess=()=>access;
  c.openLectureAsGuest=()=>route.push('guest');
  c.openLectureByPlatform=(l,platform)=>route.push([l.link_vk,platform]);
  h.remember('lecture','lesson','Lesson',{platform:'vk'});
  await h.open();
  assert.deepEqual(route,access?[['fresh-vk','vk']]:['guest']);
 }
});
