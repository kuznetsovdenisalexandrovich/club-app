const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const html=read('index.html');
const layer=html.slice(html.indexOf('function appBackLayer(){'),html.indexOf('function appSyncNavigation(){'));
function setup(){
 const hits=[],nodes=new Map();
 function el(){
  return {children:[],append(...items){this.children.push(...items);for(const n of items)if(n.id)nodes.set(n.id,n)},
   after(n){this.next=n},setAttribute(){},addEventListener(){},replaceChildren(...args){this.children=args},
   remove(){nodes.delete(this.id)},scrollIntoView(){},focus(){}};
 }
 const doc={body:Object.assign(el(),{style:{overflow:'scroll'}}),createElement:el,getElementById:k=>nodes.get(k),
  addEventListener(){},removeEventListener(){},querySelectorAll:()=>[]};
 const c=vm.createContext({document:doc,isMember:true,isPaused:false,API_URL:'/api',allLectures:[],
  apiRequest:async()=>({state:'library',title:'Встреча',lectures:[{title:'Первая',slug:'one'}]}),
  appSyncNavigation:()=>hits.push(nodes.has('meeting-recording')?'shown':'hidden'),
  openArchiveLecture:(key,l)=>{assert.equal(key,l.slug);hits.push('popup',l.slug)},closeSchedPopup:()=>hits.push('calendar'),openPaywall:()=>hits.push('gate')});
 c.window=c;
 vm.runInContext(read('meeting-recordings.js')+'\n'+layer,c);
 return {c,hits,body:()=>nodes.get('meeting-recording').children[0].children[1]};
}
test('meeting back leaves fullscreen and help before closing the viewer',async()=>{
 const {c,hits}=setup();
 await c.openMeetingRecording(1);
 assert.equal(c.appBackLayer().el.id,'meeting-recording');
 let wide=true;
 c.player={wrapper:{classList:{contains:()=>wide},contains:()=>false},
  removeFullscreen:{close:()=>{wide=false}},panel:{hidden:false},retry:{focus(){}},destroy:()=>hits.push('destroy')};
 vm.runInContext('meetingPlayer=player',c);
 c.appBackLayer().dismiss();assert.equal(wide,false);
 c.appBackLayer().dismiss();assert(c.player.panel.hidden);
 c.appBackLayer().dismiss();assert.equal(c.appBackLayer(),null);
 assert.deepEqual(hits,['shown','destroy','hidden']);
 assert.equal(c.document.body.style.overflow,'scroll');
});
test('a late lesson cannot navigate after leaving or replace a reopened meeting',async()=>{
 const {c,hits,body}=setup();
 await c.openMeetingRecording(1);
 let resolve;
 c.apiRequest=()=>new Promise(r=>resolve=r);
 const pending=body().children[0].onclick();
 c.appBackLayer().dismiss();
 c.apiRequest=async()=>({state:'waiting',title:'Другая встреча'});
 await c.openMeetingRecording(2);
 resolve({slug:'one',title:'Первая',link:'video'});await pending;
 assert.deepEqual(hits,['shown','hidden','shown']);
 assert.equal(c.appBackLayer().el.id,'meeting-recording');
});
test('missing or mismatched item keeps the picker, retry opens only the selected lesson',async()=>{
 const {c,hits,body}=setup();
 await c.openMeetingRecording(1);
 const btn=body().children[0];
 let calls=0;
 c.apiRequest=async url=>{
  assert.equal(url,'/api/lectures/one');
  if(++calls===1)throw Error('offline');
  return {slug:calls===2?'two':'one',title:'Занятие',link:'video'};
 };
 await btn.onclick();assert.equal(btn.next.hidden,false);
 await btn.onclick();assert.equal(btn.textContent,'Первая');
 assert.deepEqual(hits,['shown']);
 await btn.onclick();assert.deepEqual(hits,['shown','hidden','popup','one']);
});
test('cached lessons require no extra request and a guest cannot open a recording',async()=>{
 const {c,hits,body}=setup();
 await c.openMeetingRecording(1);
 c.apiRequest=()=>assert.fail('unnecessary request');
 c.allLectures=[{slug:'one',title:'Занятие',link:'video'}];
 await body().children[0].onclick();assert.deepEqual(hits,['shown','hidden','popup','one']);
 c.isMember=false;await c.openMeetingRecording(1);assert.equal(hits.at(-1),'gate');
});
test('when only a related lecture is cached the requested practice stays visible',()=>{
 const c=vm.createContext({allLectures:[{slug:'parent'}]});
 vm.runInContext(html.slice(html.indexOf('function lectureFamilyOf('),html.indexOf('function renderLibrary(items)')),c);
 const selected={family_kind:'practice',slug:'practice',parent_slug:'parent'};
 assert.equal(c.lectureFamilyOf(selected)[0],selected);
});
test('practice keeps a loading status until the media arrives, and closing cancels display',async()=>{
 const {c,body}=setup();
 let release;
 c.filmEngineReady=async()=>{};
 c.apiRequest=async path=>path.includes('/meetings/')?{state:'recording',title:'Практика'}:new Promise(r=>release=r);
 const wait=c.openMeetingRecording(42);
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(body().children[0].textContent,/Загружаем/);
 c.closeMeetingRecording();release({sources:[]});await wait;
 assert.equal(c.appBackLayer(),null);
});
