const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../knowledge-quizzes.js'),'utf8');
const attempt={attempt_id:'try1',index:0,total:2,question:{text:'Выбери',multiple:true,options:['A','B']}};
function setup(){
 const options=[0,1].map(n=>({dataset:{kqOption:String(n)},setAttribute(k,v){this[k]=v},classList:{add(){}}}));
 const answer={remove(){}},feedback={scrollIntoView(){},getBoundingClientRect:()=>({bottom:100,top:40})};
 const bar={setAttribute(){},firstElementChild:{style:{}}};
 const panel={hidden:false,querySelectorAll:()=>options,querySelector:()=>bar};
 const elements={'kq-panel':panel,'kq-answer':answer,'kq-feedback':feedback,'view-games':{classList:{contains:()=>true}}};
 const document={documentElement:{hasAttribute:()=>true,setAttribute(){},removeAttribute(){}},getElementById:id=>elements[id]};
 const ctx={document,window:{addEventListener(){},innerHeight:650},escapeHtml:String,ggToTop(){},showToast:assert.fail};
 vm.createContext(ctx);
 const run=js=>vm.runInContext(js,ctx);
 run(source);
 ctx.gameProgressSync=ctx.kqDots=()=>{};
 ctx.kqSetScreen=mode=>{ctx.mode=mode;run('kqScreen=mode')};
 ctx.kqResultLink=()=>'';
 ctx.attempt=attempt;
 run("kqQuiz={id:'q'};kqStreamKey='messages';kqAttempt=attempt;kqRenderQuestion()");
 return {ctx,run,options,answer,panel};
}
test('leave a question before submission, restore the draft only for that question',()=>{
 const {ctx,run,options,panel}=setup();
 ctx.kqSelect(0);
 let stream;
 ctx.kqStream=key=>{stream=key;ctx.kqLeave()};
 assert.equal(ctx.kqBack(),true);assert.equal(stream,'messages');
 run('kqRenderQuestion()');
 assert.match(panel.innerHTML,/kq-local-back/);
 assert.equal(options[0]['aria-pressed'],'true');
 run("kqAttempt={...attempt,attempt_id:'other'};kqRenderQuestion()");
 assert.equal(run('kqSelected.length'),0);
 assert.equal(run('kqStartLabel(kqQuiz)'),'Начать');
});
test('back remains available during a stalled start and quick re-entry shares the request',async()=>{
 const {ctx,run}=setup();
 let calls=0,resolve;
 ctx.kqAPI=()=>{calls++;return new Promise(r=>resolve=r)};
 ctx.kqStream=()=>{ctx.kqLeave();ctx.kqSetScreen('stream')};
 ctx.kqSetScreen('intro');
 const first=ctx.kqStart();ctx.kqBack();
 assert.equal(run('kqScreen'),'stream');
 ctx.kqSetScreen('intro');
 const again=ctx.kqStart();
 resolve(attempt);await Promise.all([first,again]);
 assert.equal(calls,1);assert.equal(run('kqScreen'),'question');
});
test('uncertain answer can only be retried with the identical selection and index',async()=>{
 const {ctx,run,options,answer}=setup();
 const sent=[];
 ctx.kqAPI=async(url,payload)=>{
   sent.push([url,payload.index,...payload.selected]);
   if(sent.length===1)throw Error('response lost');
   return {attempt_id:'try1',index:1,total:2,feedback:{correct:true,correct_options:[1],explanation:'OK'}};
 };
 ctx.kqSelect(1);await ctx.kqAnswer();
 assert.equal(options[0].disabled,true);assert.equal(answer.disabled,false);
 ctx.kqSelect(0);await ctx.kqAnswer();
 assert.deepEqual(sent,[['/attempt/try1/answer',0,1],['/attempt/try1/answer',0,1]]);
 assert.equal(run('kqScreen'),'feedback');
});
test('back while submitting the last answer preserves the result without starting another attempt',async()=>{
 const {ctx,run}=setup();
 let calls=0,resolve;
 ctx.kqAPI=()=>{calls++;return new Promise(r=>resolve=r)};
 ctx.kqStream=()=>{ctx.kqLeave();ctx.kqSetScreen('stream')};
 ctx.kqSelect(1);
 const pending=ctx.kqAnswer();ctx.kqBack();
 assert.equal(run('kqScreen'),'stream');
 resolve({attempt_id:'try1',index:2,total:2,correct_count:2,finished:true,passed:true,feedback:{correct:true,correct_options:[1],explanation:'OK'}});
 await pending;
 assert.equal(run('kqScreen'),'stream');
 ctx.kqSetScreen('intro');await ctx.kqStart();
 assert.equal(run('kqScreen'),'feedback');
 ctx.kqRenderQuestion();assert.equal(run('kqScreen'),'result');
 assert.equal(calls,1);
 assert.equal(run('kqStartLabel(kqQuiz)'),'Пройти ещё раз');
});
test('a different answer accepted in another window refreshes this quiz instead of looping',async()=>{
 const {ctx}=setup();
 let opened;
 ctx.kqAPI=async()=>{throw Object.assign(Error('conflict'),{status:409})};
 ctx.kqOpen=id=>{opened=id};
 ctx.kqSelect(1);await ctx.kqAnswer();assert.equal(opened,'q');
});
