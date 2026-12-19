const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('function schedEventActionsHtml('),end=html.indexOf('async function openScheduleLiveRecording(',start);assert(start>0&&end>start);
function render(member,event){const ctx={isMember:member,isPaused:false};vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);return ctx.schedEventActionsHtml(event,0,'2026-11-19');}
test('two independent recordings keep their own destinations',()=>{const value=render(true,{id:29,replay_state:'recording',live_record_id:23});assert(value.includes('openMeetingRecording(29)'));assert(value.includes('openScheduleLiveRecording(23,this)'));assert(value.includes('Запись практики'));assert(value.includes('Запись эфира'));});
test('Kinescope-only day has no fake Telemost recording',()=>{const value=render(true,{id:29,live_record_id:23});assert(value.includes('openScheduleLiveRecording(23,this)'));assert(!value.includes('openMeetingRecording'));});
test('free user retains purchase gate',()=>{const value=render(false,{id:29,replay_state:'recording',live_record_id:23});assert(value.includes('openPaywall()'));assert(!value.includes('openScheduleLiveRecording'));});
test('dismissed day ignores late Kinescope responses',async()=>{
 const pending=[],opened=[],ctx={telegramId:1,isMember:true,API_URL:'/api',AbortController,
  apiRequest:url=>new Promise(r=>pending.push(r)),openUrl:u=>opened.push(u),
  document:{querySelector:()=>({classList:{contains:()=>true}})}};
 vm.createContext(ctx);vm.runInContext(html.slice(end,html.indexOf('function schedRemind(',end)),ctx);
 const late=ctx.openScheduleLiveRecording(1);ctx.cancelScheduleLive();
 pending.shift()({url:'old'});await late;assert.deepEqual(opened,[]);
 const fresh=ctx.openScheduleLiveRecording(2);pending.shift()({url:'new'});await fresh;assert.deepEqual(opened,['new']);
});
test('live replay has one pending request, restores the action and reports an unusable response',async()=>{
 const jobs=[],opened=[],status={textContent:'',scrollIntoView(){}},view={classList:{contains:()=>true}};
 const button={textContent:'Запись эфира',closest:()=>({querySelector:()=>status}),
   setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]}};
 const ctx={isMember:true,telegramId:1,API_URL:'/api',AbortController,document:{querySelector:()=>view},
   apiRequest:(url,{signal})=>new Promise((resolve,reject)=>jobs.push({url,signal,resolve,reject})),openUrl:u=>opened.push(u)};
 vm.createContext(ctx);vm.runInContext(html.slice(end,html.indexOf('function schedRemind(',end)),ctx);
 const start=()=>ctx.openScheduleLiveRecording(2,button);
 const first=start();await start();assert.equal(jobs.length,1);assert.equal(button['aria-busy'],'true');
 jobs.shift().resolve({});await first;assert.match(status.textContent,/ещё раз/);
 assert.equal(button.textContent,'Запись эфира');assert(!button['aria-busy']);
 const second=start();assert.equal(status.textContent,'');
 jobs.shift().reject(Object.assign(new Error(),{status:404}));await second;assert.match(status.textContent,/недоступна/);
 const late=start();ctx.cancelScheduleLive();const stale=jobs.shift();assert(stale.signal.aborted);
 const fresh=start();stale.resolve({url:'stale'});await late;assert.equal(button['aria-busy'],'true');
 jobs.shift().resolve({url:'fresh'});await fresh;assert.deepEqual(opened,['fresh']);
 const switched=start();ctx.telegramId=2;jobs.shift().resolve({url:'wrong user'});await switched;
 assert.deepEqual(opened,['fresh']);assert.equal(button.textContent,'Запись эфира');
});
