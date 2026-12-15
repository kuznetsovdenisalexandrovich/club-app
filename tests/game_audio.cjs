const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const part=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const lesson={slug:'texting_p01_l07_lecture',has_audio:true};
function setup(){
 const calls=[];
 const ctx={document:{},plAudio:{duration:1800},isMember:true,tourActive:false,kqQuiz:{lecture_slug:lesson.slug},
  escapeHtml:s=>s.replaceAll('<','&lt;'),kqViewEpoch:17,kqScreen:'feedback',kqCurrent:epoch=>epoch===ctx.kqViewEpoch,
  plTrack:{lec:{slug:'other'}},plPreview:{},plPendingSeek:null,ensureBotAccess:()=>true,
  kqLectureItems:[],allLectures:[lesson],playLecture:(i,source)=>calls.push([source,ctx.kqLectureItems[i].slug,ctx.plPendingSeek.sec]),
  plOpenFull:()=>calls.push('open'),plJumpToMark:s=>calls.push(s),kqWatchLecture:key=>calls.push(['lesson',key]),showToast:assert.fail,API_URL:''};
 vm.runInNewContext(html.match(/function plHasAudio.*/)[0]+'\n'+part('function ggTimecodeSeconds(','function ggOpenMaterial(')+
   part('function plMarksOf(','function plFmt(')+part('function kqExplanation(','function kqFeedback('),ctx);
 return {ctx,calls,button:{isConnected:true,setAttribute(){},removeAttribute(){}}};
}
test('player prioritizes chapters, handles close marks and respects edited chapters and duration',()=>{
 const {ctx}=setup();
 const l={...lesson,timecodes:['18:00','10:47','10:43','10:05','13:17','31:00','6:92'].map(time=>({time,label:'Тема '+time})),
   key_insights:[{timecode:'10:00',insight:'Текст '.repeat(60)}]};
 const times=()=>Array.from(ctx.plMarksOf(l),m=>m.t);
 assert.deepEqual(times(),[605,643,647,797,1080]);
 l.timecodes.push({time:'14:30',label:'Новая глава'});
 assert.deepEqual(times(),[605,643,647,797,870,1080]);
 l.timecodes=[];
 assert.deepEqual(times(),[]);
 l.personalFragments=true;
 assert.equal(ctx.plMarksOf(l)[0].text,l.key_insights[0].insight.trim());
});
test('quiz splits only verified trailing references, preserving text and guest access',()=>{
 const {ctx}=setup();
 const raw='<b>Текст. Фрагмент занятия: 0:59–1:45; 6:31–7:32.';
 const out=ctx.kqExplanation(raw);
 assert.match(out,/^&lt;b>Текст\./);
 assert.match(out,/kqPlayMoment\(this,59\)/);
 assert.match(out,/kqPlayMoment\(this,391\)/);
 for(const value of ['Фрагмент занятия: 0:99–3:00.','Фрагмент занятия: 1:15–0:12.','Встреча в 17:00.'])assert.equal(ctx.kqExplanation(value),value);
 ctx.isMember=false;
 assert.doesNotMatch(ctx.kqExplanation(raw),/<button/);
});
test('fragment switches to the quiz lesson, reuses only the matching player',async()=>{
 const {ctx,calls,button}=setup();
 await ctx.kqPlayMoment(button,59);
 ctx.plTrack.lec=lesson;
 await ctx.kqPlayMoment(button,391);
 assert.deepEqual(calls,[['quiz-lesson',lesson.slug,59],'open',391,'open']);
});
test('late lookup cannot replace audio after next question, back or membership loss',async()=>{
 for(const exit of [c=>c.kqViewEpoch++,c=>c.kqScreen='question',c=>c.isMember=false]){
  const {ctx,calls,button}=setup();
  ctx.allLectures=[];ctx.apiRequest=async()=>lesson;
  const result=ctx.kqPlayMoment(button,59);
  exit(ctx);await result;
  assert.deepEqual(calls,[]);
 }
});
test('no audio or expired recording access keeps original lecture route',async()=>{
 for(const data of [{...lesson,has_audio:false},{...lesson,recording_access:false}]){
  const {ctx,calls,button}=setup();ctx.allLectures=[];ctx.apiRequest=async()=>data;
  await ctx.kqPlayMoment(button,59);
  assert.deepEqual(calls,[['lesson',lesson.slug]]);
 }
});
test('returning to a quiz row scrolls the reading area clear of the movable player',()=>{
 const games={clientHeight:380,scrollHeight:900,scrollTop:0,getBoundingClientRect:()=>({top:218,bottom:598})};
 const ctx={document:{getElementById:id=>id==='view-games'?games:null},innerHeight:850,
  getComputedStyle:()=>({getPropertyValue:()=>78}),window:{scrollBy:assert.fail}};
 vm.runInNewContext(part('function kqRestoreRow(','function kqRestoreLesson('),ctx);
 const row={focus(){},getBoundingClientRect:()=>({top:510,height:120})};
 ctx.kqRestoreRow(row,150);
 assert.equal(games.scrollTop,276);
});

test('ticks only use real, readable chapter positions; the list keeps close chapters',()=>{
 const {ctx}=setup();
 const times=[0,5,50,299,300,301,302,490,930,1111,1640,1799,1800];
 const marks=ctx.plMarksOf({timecodes:times.map(t=>({time:String(t),label:'Глава'}))});
 assert.equal(marks.length,times.length-1);
 for(const width of [115,260,480]){
   const ticks=Array.from(ctx.plTickTimes(marks,1800,width));
   assert.ok(ticks.length>=(width===115?3:5));
   ticks.forEach((v,i)=>{
     assert.ok(times.includes(v)&&v>0&&v<1800);
     if(i)assert.ok((v-ticks[i-1])/1800*width>=14);
   });
 }
 assert.equal(ctx.plTickTimes(marks,NaN,300).length,0);
 assert.equal(ctx.plTickTimes(marks,1800,0).length,0);
 ctx.allLectures=[{slug:'known',timecodes:[{time:'1:20',label:'Цена'}]}];
 assert.equal(ctx.plMarksOf({slug:'known'})[0].text,'Цена');
 assert.equal(ctx.plMarksOf({slug:'known',personalFragments:true,key_insights:[{timecode:'0:00',insight:'Фрагмент'}]})[0].text,'Фрагмент');
});
