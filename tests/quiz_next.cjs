const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('knowledge-quizzes.js','utf8');

function fixture(cached=false){
 const next={id:'two',title:'Второй квиз',question_count:3,progress_percent:0};
 const catalog={access:{allowed:true},quizzes:cached?[next]:[]};
 const notice={set textContent(text){if(text)notes.push(text)}};
 const button={parentElement:{querySelector:()=>notice},textContent:'Следующий квиз',disabled:false,isConnected:true};
 const opened=[],notes=[];
 const ctx={window:{addEventListener(){}},catalog,next,escapeHtml:String,jsArg:JSON.stringify,showToast:t=>notes.push(t)};
 vm.createContext(ctx);
 const run=code=>vm.runInContext(code,ctx);
 run(source);
 run("kqScreen='result';kqCatalog=catalog;kqAttempt={next_quiz_id:'two'}");
 ctx.kqCurrent=epoch=>epoch===run('kqViewEpoch');
 ctx.kqIntro=id=>opened.push(id);
 return {ctx,button,notes,opened,next,catalog,run};
}

test('next quiz reuses the loaded lesson and its unsubmitted choice, with no fabricated progress',async()=>{
 const {ctx,button,opened,next,run}=fixture(true);
 let calls=0;ctx.kqAPI=()=>{calls++};
 assert.match(ctx.kqLessonMarkup(next,1),/Не начато/);
 run('kqDrafts.set(next,{selected:[1]})');
 await ctx.kqNextQuiz(button);
 assert.deepEqual(opened,['two']);assert.equal(calls,0);
 assert.match(ctx.kqLessonMarkup(next,1),/Продолжить/);
 assert.equal(ctx.gameProgressStats([next]).percent,0);
 assert.equal(ctx.kqStartLabel(next),'Продолжить');
 assert.equal(run('kqDrafts.get(kqCatalog.quizzes[0]).selected[0]'),1);
});
test('a failed refresh leaves the score intact and can be retried for a newly published quiz',async()=>{
 const {ctx,button,opened,notes,next,catalog,run}=fixture();
 ctx.kqAPI=async()=>{throw Error('offline')};
 await ctx.kqNextQuiz(button);
 assert.equal(run('kqScreen'),'result');assert.equal(button.textContent,'Следующий квиз');assert.equal(button.disabled,false);
 assert.equal(notes.length,1);assert.deepEqual(opened,[]);
 ctx.kqAPI=async()=>({access:{allowed:true},quizzes:[next]});
 await ctx.kqNextQuiz(button);
 assert.deepEqual(opened,['two']);assert.equal(catalog.quizzes[0],next);
});
test('access refusal and missing target keep the current result',async()=>{
 const {ctx,button,opened,notes,next,catalog}=fixture();
 for(const allowed of [true,false]){
  ctx.kqAPI=async()=>({access:{allowed},quizzes:allowed?[]:[next]});
  await ctx.kqNextQuiz(button);
  assert.equal(button.disabled,false);
 }
 assert.equal(notes.length,2);assert.deepEqual(opened,[]);assert.deepEqual(catalog.quizzes,[]);
});
test('a double tap requests the missing quiz once and Back or opening the lesson wins the race',async()=>{
 for(const exit of ['kqViewEpoch++','kqLectureDialog={open:true}',"kqScreen='question'"]){
  const {ctx,button,opened,notes,next,catalog,run}=fixture();
  let resolve,calls=0;
  ctx.kqAPI=()=>{calls++;return new Promise(r=>resolve=r)};
  const first=ctx.kqNextQuiz(button),second=ctx.kqNextQuiz(button);
  assert.equal(calls,1);run(exit);
  resolve({access:{allowed:true},quizzes:[next]});
  await Promise.all([first,second]);
  assert.deepEqual(opened,[]);assert.deepEqual(notes,[]);assert.deepEqual(catalog.quizzes,[]);
 }
});
