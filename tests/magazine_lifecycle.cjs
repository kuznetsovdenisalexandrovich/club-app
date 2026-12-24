const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const pick=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
function setup(){let issue={issue_key:'a',saved:false,unlocked:true,title:'A'},button={disabled:false,isConnected:true},overlay={classList:{remove(){},contains(){return true}}},view={id:'view-magazine'},opened=[],toasts=[];
const c={console,AbortController,setTimeout,clearTimeout,savedListOpen:false,magazineDataOwner:'1',magazineLoadFlight:null,savedAccount:()=>'1',renderMagazineDebugToggle(){},API_URL:'https://test',telegramId:1,magazineData:{issues:[issue]},savedOwner:"1",savedRead:null,savedSlugs:new Set(),fetch:async()=>({ok:true,json:async()=>({status:'ok'})}),apiRequest:async()=>({url:'https://test/issue'}),showToast:x=>toasts.push(x),track(){},rememberMagazineRead(){},renderMagazineShelf(){},loadMagazine:async()=>{},openUrl:x=>opened.push(x),document:{querySelector:s=>s==='.view.active'?view:button,querySelectorAll:()=>[button],getElementById:id=>id==='mag-issue-overlay'?overlay:null},window:{}};vm.createContext(c);vm.runInContext("let magazineIssueGeneration=0,magazineOpenKey='a',magazineReadBusy=false;const magazineSaving=new Set();"+pick('async function libraryRequest(', 'function lectureSaveFeedback(')+pick('function magazineIssueByKey(key){','function openMagazineIssue(')+pick('function closeMagazineIssue(){','/* ── Читалка')+pick('async function readMagazineIssue(key, variant){','function magFitReader(){'),c);return {c,issue,button,opened,toasts,run:x=>vm.runInContext(x,c)}}
test('500 saving never changes saved state or reports success',async()=>{let a=setup();a.c.fetch=async()=>({ok:false});await a.c.toggleMagazineSaved('a');assert.equal(a.issue.saved,false);assert.equal(a.button.disabled,false);assert(a.toasts[0].includes('Не получилось'));});
test('one save in flight and closing does not reopen',async()=>{let a=setup(),release,calls=0;a.c.fetch=()=>{calls++;return new Promise(r=>release=r)};const pending=a.c.toggleMagazineSaved('a');await a.c.toggleMagazineSaved('a');a.c.closeMagazineIssue();release({ok:true,json:async()=>({status:'ok'})});await pending;assert.equal(calls,1);assert.equal(a.issue.saved,true);assert.equal(a.run('magazineOpenKey'),'');});
test('reopened same issue button unlocks when save finishes',async()=>{let a=setup(),release;a.c.fetch=()=>new Promise(r=>release=r);const pending=a.c.toggleMagazineSaved('a');a.c.closeMagazineIssue();a.run("magazineIssueGeneration++;magazineOpenKey='a'");release({ok:true,json:async()=>({status:'ok'})});await pending;assert.equal(a.button.disabled,false);assert.equal(a.button.textContent,'Убрать из отложенного');});
test('closed issue does not navigate when ticket arrives',async()=>{let a=setup(),release;a.c.apiRequest=()=>new Promise(r=>release=r);const pending=a.c.readMagazineIssue('a');a.c.closeMagazineIssue();release({url:'https://test/issue'});await pending;assert.deepEqual(a.opened,[]);});
test('failed ticket restores read action and later retry opens',async()=>{let a=setup();a.c.apiRequest=async()=>{throw Error('private')};await a.c.readMagazineIssue('a');assert.equal(a.button.disabled,false);assert.equal(a.run('magazineReadBusy'),false);a.c.apiRequest=async()=>({url:'https://test/issue'});await a.c.readMagazineIssue('a');assert.deepEqual(a.opened,['https://test/issue']);});
test('a late saved list cannot drop a confirmed magazine bookmark',async()=>{
 const {c}=setup();c.savedRead={changes:new Map()};
 await c.toggleMagazineSaved('a');
 assert.equal(c.savedRead.changes.get('magazine:a'),true);
});

test('a late shelf cannot revert a confirmed save or removal',async()=>{
 for(const old of [true,false]){
  const {c,issue,run}=setup();
  issue.saved=old;
  c.document.getElementById=()=>null;
  let finish;
  c.apiRequest=()=>new Promise(resolve=>finish=resolve);
  run(pick('async function loadMagazine(){','/* Тумблер отладки'));
  const load=c.loadMagazine();
  await c.toggleMagazineSaved('a');
  finish({issues:[{issue_key:'a',saved:old}]});
  await load;
  assert.equal(c.magazineIssueByKey('a').saved,!old);
 }
});
test('HTTP success without a save acknowledgement leaves the bookmark unchanged',async()=>{
 const {c,issue,button,toasts}=setup();
 c.fetch=async()=>({ok:true,json:async()=>({status:'error'})});
 await c.toggleMagazineSaved('a');
 assert.equal(issue.saved,false);
 assert.equal(button.disabled,false);
 assert.equal(c.savedSlugs.size,0);
 assert.match(toasts[0],/Не получилось/);
});
test('Watch later lists saved issues without adding them to the lecture playlist',()=>{
 const {c,issue,run}=setup();
 const title={},list={insertAdjacentHTML(where,html){this.innerHTML=html+this.innerHTML}};
 Object.assign(c,{allLectures:[{slug:'lesson'}],savedLoadedAt:1,savedFailed:false,escapeHtml:s=>s,
  renderLibrary:items=>{assert.equal(items.length,1);list.innerHTML='lesson'}});
 c.document.getElementById=id=>id==='saved-title'?title:list;
 c.savedSlugs=new Set(['lesson','magazine:a','magazine:missing']);
 run(pick('function savedMagazineKeys(){','function openSavedList(){'));
 c.renderSavedList();
 assert.match(title.textContent,/\(2\)/);
 assert.match(list.innerHTML,/data-mag-key="a"/);
 assert.doesNotMatch(list.innerHTML,/missing/);
 c.savedSlugs.delete('magazine:a');
 c.renderSavedList();
 assert.match(title.textContent,/\(1\)/);
 assert.equal(list.innerHTML,'lesson');
});
test('errors stay next to their own action, clear independently and never cover the buttons',async()=>{
 const {c,button,issue,toasts}=setup();
 const slot=()=>({textContent:'',offsetHeight:20,getBoundingClientRect:()=>({top:385})});
 const read=slot(),save=slot(),modal={clientHeight:400,scrollTop:0,getBoundingClientRect:()=>({top:10})};
 c.document.getElementById=id=>({'mag-read-feedback':read,'mag-save-feedback':save,'mag-issue-modal':modal})[id];
 c.fetch=async()=>({ok:false});
 c.apiRequest=async()=>{throw Error('offline')};
 await c.toggleMagazineSaved('a');
 assert.match(save.textContent,/Не получилось сохранить/);
 assert.equal(modal.scrollTop,359);
 await c.readMagazineIssue('a');
 assert.match(read.textContent,/не открылся/);
 assert.match(save.textContent,/сохранить/);
 c.fetch=async()=>({ok:true,json:async()=>({status:'ok'})});
 await c.toggleMagazineSaved('a');
 assert.equal(save.textContent,'');
 assert.equal(button.textContent,'Убрать из отложенного');
 assert.equal(issue.saved,true);
 assert.match(read.textContent,/не открылся/);
 assert.deepEqual(toasts,[]);
});
test('a late save failure cannot cover another issue',async()=>{
 const {c,run,toasts}=setup();
 let finish;
 c.fetch=()=>new Promise(resolve=>finish=resolve);
 const request=c.toggleMagazineSaved('a');
 run("magazineOpenKey='b'");
 finish({ok:false});
 await request;
 assert.deepEqual(toasts,[]);
});
test('reading a new issue removes only its badge and preserves the return target',async()=>{
 const {issue,c,opened}=setup();
 issue.is_new=true;
 const lookup=c.document.getElementById,shelf={};
 c.document.getElementById=id=>id==='mag-shelf'?shelf:lookup(id);
 const removed=[];
 c.magazineTrigger=(root,key)=>{assert.equal(root,shelf);assert.equal(key,'a');return {
  classList:{remove:name=>removed.push(name)},
  querySelector:selector=>({remove:()=>removed.push(selector)})
 }};
 let renders=0;
 c.renderMagazineShelf=()=>renders++;
 await c.readMagazineIssue('a');
 assert.equal(renders,0);
 assert.equal(issue.is_new,false);
 assert.deepEqual(removed,['is-new','.mag-new']);
 assert.deepEqual(opened,['https://test/issue']);
});
