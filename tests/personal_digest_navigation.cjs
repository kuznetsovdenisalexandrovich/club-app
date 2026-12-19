const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../personal-digest.js'),'utf8');
function reader(){
 const calls=[],events=[];
 let resolve;
 const edition=new Promise(r=>resolve=r);
 const ctx={window:{addEventListener(){}},navigator:{},matchMedia:()=>({matches:false}),API_URL:'https://test',URLSearchParams,
  document:{getElementById:()=>null},dgsMode:'',dgsLoading(){},dgsPdfBtn(){},dgsShareBtnShow(){},
  apiRequest:url=>{calls.push(url);return url.includes('feature-open')?Promise.resolve():edition},
  dgsEmpty:()=>events.push('reopened'),showToast:t=>events.push(t),sessionHeaders:()=>({})};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {ctx,calls,events,resolve};
}
test('discard an edition that arrives after closing the digest',async()=>{
 const f=reader(),pending=f.ctx.openPersonalDigest();
 f.ctx.destroyPersonalDigest();f.resolve({start:'2026-10',pages:[]});await pending;
 assert.equal(vm.runInContext('pdEdition',f.ctx),null);assert.deepEqual(f.events,[]);
});
test('closing during level lookup prevents a late personal digest request',async()=>{
 const f=reader();f.ctx.kqDigestAccess=async()=>true;
 const pending=f.ctx.openPersonalDigest();f.ctx.destroyPersonalDigest();await pending;
 assert.deepEqual(f.calls,[]);
});
test('HTML and truncated downloads never produce a PDF link',async()=>{
 const f=reader();vm.runInContext("pdEdition={start:'2026-09',end:'2026-11'}",f.ctx);
 let links=0;f.ctx.URL={createObjectURL(){links++}};
 for(const body of ['<html>Unavailable</html>','%PDF-1.4 truncated']){
  f.ctx.fetchWithTimeout=async()=>({ok:true,response:{ok:true,blob:async()=>new Blob([body])}});
  await f.ctx.pdDownload();assert.match(f.events.at(-1),/Не удалось/);
 }
 assert.equal(links,0);
});
test('closing during a PDF export prevents stale downloads and success notices',async()=>{
 const f=reader();let finish,links=0;
 vm.runInContext("pdEdition={start:'2026-09',end:'2026-11'}",f.ctx);
 f.ctx.URL={createObjectURL(){links++}};
 f.ctx.fetchWithTimeout=()=>new Promise(resolve=>{finish=resolve});
 const pending=f.ctx.pdDownload();f.ctx.destroyPersonalDigest();
 finish({ok:true,response:{ok:true,blob:async()=>new Blob(['%PDF-1.4\n%%EOF'])}});
 await pending;assert.equal(links,0);assert.deepEqual(f.events,['Готовим PDF…']);
});
test('a level lock stops loading before content and analytics',async()=>{
 const f=reader();f.ctx.kqDigestAccess=async()=>false;
 await f.ctx.openPersonalDigest();assert.deepEqual(f.calls,[]);
});
const quizzes=require('node:fs').readFileSync(require('node:path').join(__dirname,'../knowledge-quizzes.js'),'utf8');
const app=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function waitingForLevel(allowed){
 const f=reader(),lock={classList:{add(){f.events.push('locked')}}};
 f.ctx.document.getElementById=id=>id.startsWith('insights-lock-')?lock:null;
 f.ctx.telegramId=1;f.ctx.dgsRevision=0;
 f.ctx.kqRefreshLocks=async()=>({personal_digest:{allowed,required_level:3}});
 vm.runInContext(quizzes.match(/async function kqDigestAccess\([^\n]+/)[0],f.ctx);
 return f;
}
test('navigation while checking the level cancels both the reader and the lock in the shipped app',async()=>{
 assert.ok(app.includes(source)&&app.includes(quizzes));
 assert.match(app,/function switchView\(name, preserveGame\)[^]{0,300}cancelPendingDigest\(\)/);
 for(const allowed of [true,false]){
  for(const leave of [c=>c.cancelPendingDigest(),c=>c.telegramId++,c=>c.dgsRevision++,c=>c.appBackLayer=()=>({el:{}})]){
   const f=waitingForLevel(allowed),opening=f.ctx.openPersonalDigest();
   leave(f.ctx);await opening;
   assert.deepEqual(f.calls,[]);assert.deepEqual(f.events,[]);
  }
 }
});
test('a current denial still explains the lock without requesting content',async()=>{
 const f=waitingForLevel(false);await f.ctx.openPersonalDigest();
 assert.deepEqual(f.events,['locked']);assert.deepEqual(f.calls,[]);
});
test('a late offer cannot reopen the reader or redirect a later close',async()=>{
 const f=reader();f.ctx.window.pdReturnToWinback=true;
 const opening=f.ctx.openPersonalDigestOffer();
 f.ctx.cancelPendingDigest();f.resolve({token:'test'});await opening;
 assert.equal(f.calls.length,1);assert.equal(f.ctx.window.pdReturnToWinback,false);
});
test('a cancelled period change keeps the original edition in place',async()=>{
 const f=waitingForLevel(true);
 vm.runInContext("pdEdition={start:'2026-09'}",f.ctx);
 const opening=f.ctx.openPersonalDigest('2026-10','2026-11');
 f.ctx.cancelPendingDigest();await opening;
 assert.equal(vm.runInContext('pdEdition.start',f.ctx),'2026-09');assert.deepEqual(f.calls,[]);
});
test('an edition arriving after the reader was replaced cannot repaint it',async()=>{
 const f=reader();let active=true;
 f.ctx.dgsLoading=()=>()=>active;
 const pending=f.ctx.openPersonalDigest();active=false;
 f.resolve({start:'2026-10',pages:[]});await pending;
 assert.equal(vm.runInContext('pdEdition',f.ctx),null);assert.deepEqual(f.events,[]);
});

function featureReader(){
 const f=reader(),link={firstChild:{textContent:'Посмотреть'},nextElementSibling:{hidden:true},
   hasAttribute(k){return k in this},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}};
 const doc={querySelector:q=>q.startsWith('[data-action')?link:null,
   querySelectorAll:()=>[{pause(){f.events.push('pause')}}]};
 const item={id:42,kind:'feature',video_url:'example.mp4'};
 Object.assign(f.ctx,{frame:{contentDocument:doc,remove(){}},telegramId:7,storiesFeed:[],
   fetchStoryFeed:()=>f.ctx.apiRequest('/stories'),storyOpen:(id,story,opener)=>{
    f.events.push({id,story,opener});
   }});
 vm.runInContext('pdFrame=frame',f.ctx);
 return {...f,item,link,open:()=>f.ctx.pdOpenFeature(item,1)};
}
test('feature reuses a matching clip, pauses digest audio and retains the reader',async()=>{
 const f=featureReader();
 f.ctx.storiesFeed=[{...f.item,id:41},f.item];
 await f.open();
 assert.deepEqual(f.calls,[]);
 assert.deepEqual(f.events,['pause',{id:42,story:f.item,opener:f.link}]);
 assert.equal(vm.runInContext('pdFrame',f.ctx),f.ctx.frame);
});
test('late feature cannot open after closing, changing accounts or choosing another action',async()=>{
 for(const leave of [c=>c.destroyPersonalDigest(),c=>c.telegramId++,c=>c.cancelPendingDigest()]){
  const f=featureReader(),pending=f.open();
  await f.open();
  assert.deepEqual(f.calls,['/stories']);
  leave(f.ctx);f.resolve([f.item]);await pending;
  assert.deepEqual(f.events,[]);
  assert.equal(f.link.hasAttribute('aria-busy'),false);
 }
});
test('failed story feed can retry, missing clip never launches a different video',async()=>{
 const f=featureReader();
 f.ctx.fetchStoryFeed=async()=>{throw new Error('offline')};
 await f.open();
 assert.match(f.link.firstChild.textContent,/ещё раз/);
 assert.equal(f.link.nextElementSibling.hidden,false);
 f.ctx.fetchStoryFeed=async()=>[{...f.item,id:100}];
 await f.open();
 assert.equal(f.link.hidden,true);
 assert.match(f.link.nextElementSibling.textContent,/больше нет/);
 assert.deepEqual(f.events,[]);
});
