const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const html=fs.readFileSync('index.html','utf8');
const start=html.indexOf('function schedEventActionsHtml('),end=html.indexOf('async function openScheduleLiveRecording(',start);assert(start>0&&end>start);
function render(member,event){const ctx={isMember:member,isPaused:false};vm.createContext(ctx);vm.runInContext(html.slice(start,end),ctx);return ctx.schedEventActionsHtml(event,0,'2026-11-19');}
test('two independent recordings keep their own destinations',()=>{const value=render(true,{id:29,replay_state:'recording',live_record_id:23});assert(value.includes('openMeetingRecording(29)'));assert(value.includes('openScheduleLiveRecording(23)'));assert(value.includes('Запись практики'));assert(value.includes('Запись эфира'));});
test('Kinescope-only day has no fake Telemost recording',()=>{const value=render(true,{id:29,live_record_id:23});assert(value.includes('openScheduleLiveRecording(23)'));assert(!value.includes('openMeetingRecording'));});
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
