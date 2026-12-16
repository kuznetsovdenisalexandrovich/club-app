const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('knowledge-quizzes.js','utf8');
function context(){
 const ctx={window:{addEventListener(){},HTMLDialogElement:true},isMember:true,tourActive:false,
  ensureBotAccess:()=>true,API_URL:'',AbortController,allLectures:[],
  document:{documentElement:{removeAttribute(){}},body:{append(el){ctx.dialog=el}},createElement(tag){
   return {tag,children:[],get childElementCount(){return this.children.length},append(el){this.children.push(el)},
    replaceChildren(){this.children=[]},setAttribute(){},querySelector(){return {}},remove(){},
    showModal(){this.open=true},close(){this.open=false;this.onclose()},lastElementChild:tag==='dialog'?ctx.document.createElement('div'):null};
  }}};
 vm.createContext(ctx);vm.runInContext(source,ctx);ctx.kqCurrent=()=>true;
 vm.runInContext("kqQuiz={lecture_slug:'first'};kqScreen='intro'",ctx);
 return ctx;
}
test('member opens a cached quiz lesson without loading the library and keeps the selected source',async()=>{
 const c=context();c.allLectures=[{slug:'other'},{slug:'first',title:'Title',link:'link'}];
 let clicked;c.openLectureLink=(index,platform,source)=>{clicked=[index,platform,source]};
 await c.kqWatchLecture();
 c.dialog.lastElementChild.children[0].children[0].onclick();
 assert.deepEqual(clicked,[0,'tg','quiz-lesson']);assert.equal(c.dialog.open,false);
 assert.equal(vm.runInContext('kqLectureItems[0].slug',c),'first');
});
test('result uses the attempted lesson, explicit next lesson wins, late response is ignored',async()=>{
 const c=context();let finish,signal;
 vm.runInContext("kqScreen='result';kqAttempt={lecture_slug:'attempt'}",c);
 c.apiRequest=(url,opts)=>{assert.equal(url,'/lectures/attempt');signal=opts.signal;return new Promise(r=>finish=r)};
 const first=c.kqWatchLecture();c.kqLeave();assert(signal.aborted);
 c.apiRequest=async url=>{assert.equal(url,'/lectures/next');return {slug:'next',title:'Next',link:'next-link'}};
 await c.kqWatchLecture('next');finish({slug:'attempt',title:'Old',link:'old-link'});await first;
 assert.equal(vm.runInContext('kqLectureItems[0].slug',c),'next');
});
test('guest retains the existing preview path',async()=>{
 const c=context();c.isMember=false;let key;c.openLectureByKey=k=>key=k;
 await c.kqWatchLecture();assert.equal(key,'first');assert(!c.dialog);
});
test('AI game keeps its own session guard and opens the exact audio even at zero',async()=>{
 const c=context(),played=[];
 c.kqCurrent=()=>false;
 c.plHasAudio=l=>l.has_audio;
 c.allLectures=[{slug:'game',title:'Game',has_audio:true}];
 await c.kqWatchLecture('game',{seconds:0,current:()=>true,play:l=>played.push(l.slug)});
 assert.deepEqual(played,['game']);assert.equal(c.dialog.open,false);
});
test('leaving a game while audio is loading never starts playback afterwards',async()=>{
 const c=context();
 let resolve,here=true,played=0;
 c.apiRequest=()=>new Promise(r=>resolve=r);
 c.plHasAudio=l=>l.has_audio;
 const pending=c.kqWatchLecture('game',{seconds:15,current:()=>here,play:()=>played++});
 here=false;c.kqLeave();
 resolve({slug:'game',title:'Game',has_audio:true});await pending;
 assert.equal(played,0);assert.equal(c.dialog.open,false);
});
