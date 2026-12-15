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

test('late completion updates the matching stream and total in place after two Back actions',async()=>{
 const {ctx,run,panel}=setup();
 const bar={},stats={},summary={};
 const tile={dataset:{streamKey:'messages'},querySelector:s=>s==='.game-edge-progress'?bar:stats};
 const other={dataset:{streamKey:'other'},querySelector:assert.fail};
 const options=panel.querySelectorAll();
 panel.querySelectorAll=s=>s==='.kq-stream-tile'?[other,tile]:options;
 panel.querySelector=()=>summary;
 run("kqQuiz.stream_key='messages';kqCatalog={quizzes:[kqQuiz,{stream_key:'other',finished:false,progress_percent:0}]}");
 let finish;
 ctx.kqAPI=()=>new Promise(r=>finish=r);
 ctx.kqSelect(1);
 const pending=ctx.kqAnswer();
 ctx.kqLeave();ctx.kqSetScreen('stream');
 ctx.kqLeave();ctx.kqSetScreen('list');
 const list=panel.innerHTML;
 finish({index:2,total:2,finished:true,correct_count:1,feedback:{correct:true,correct_options:[1]}});
 await pending;
 assert.equal(run('kqScreen'),'list');assert.equal(panel.innerHTML,list);
 assert.match(bar.outerHTML,/aria-valuenow="100"/);
 assert.equal(stats.textContent,'Пройдено 1 из 1\nВерно 50%');
 assert.equal(summary.textContent,'Пройдено 1 из 2 · Верно 50%');
});
test('restoring quiz rows preserves focus and position within Telegram and tab bar bounds',()=>{
 const {ctx}=setup();
 ctx.getComputedStyle=()=>({getPropertyValue:()=>'78px'});
 ctx.document.getElementById=id=>id==='tabbar'?{offsetHeight:98,getBoundingClientRect:()=>({top:500})}:null;
 let top=1200,focused=0;
 ctx.window.scrollBy=(_,dy)=>{top-=dy};
 const row={focus:options=>{assert.equal(options.preventScroll,true);focused++},getBoundingClientRect:()=>({top,height:180})};
 ctx.kqRestoreRow(row,200);assert.equal(top,200);
 ctx.kqRestoreRow(row,405);assert.equal(top,308);
 ctx.kqRestoreRow(row,21);assert.equal(top,90);
 assert.equal(focused,3);
});

function returningViewer(){
 const f=setup();
 f.ctx.telegramId=77;
 f.reload=(row={})=>{f.ctx.kqUseCatalog({access:{allowed:true},quizzes:[{id:'q',question_count:2,lecture_slug:'messages_1',...row}]});f.run('kqQuiz=kqCatalog.quizzes[0]')};
 f.reload();
 return f;
}
test('Games re-entry keeps choices for the same attempt, even after an intermediate catalogue refresh',async()=>{
 const {ctx,run,reload,options}=returningViewer();
 ctx.kqSelect(0);ctx.kqSelect(1);ctx.kqLeave();
 reload();reload({title:'Новое название'});
 assert.equal(run('kqQuiz.title'),'Новое название');
 assert.equal(run('kqLessonStatus(kqQuiz,0)'),'Продолжить');
 ctx.kqAPI=async()=>attempt;await ctx.kqStart();
 assert(options.every(o=>o['aria-pressed']==='true'));
 ctx.kqLeave();reload();
 ctx.kqAPI=async()=>({...attempt,question:{...attempt.question,options:['B','A']}});
 await ctx.kqStart();assert.equal(run('kqSelected.length'),0);
});
test('a replaced lesson, different account or new guest session cannot inherit the selection',()=>{
 for(const change of ['account','token','slug','count','version']){
  const {ctx,reload,run}=returningViewer();
  ctx.kqSelect(1);
  if(change==='account')ctx.telegramId=78;
  if(change==='token')run("kqGuestToken='renewed'");
  reload(({slug:{lecture_slug:'another'},count:{question_count:1},version:{published_version:2}})[change]);
  assert.equal(run('kqStartLabel(kqQuiz)'),'Начать',change);
 }
});
test('last answer in flight reattaches after full catalogue reload without starting another attempt',async()=>{
 const {ctx,reload,run}=returningViewer();
 let finish,calls=0;
 ctx.kqAPI=()=>{calls++;return new Promise(resolve=>finish=resolve)};
 ctx.kqSelect(0);const request=ctx.kqAnswer();
 ctx.kqLeave();ctx.kqSetScreen('list');reload();
 ctx.kqSetScreen('intro');await ctx.kqStart();
 assert.equal(run('kqScreen'),'question');
 finish({attempt_id:'try1',index:2,total:2,finished:true,correct_count:2,feedback:{correct:true,correct_options:[0]}});
 await request;
 assert.equal(run('kqScreen'),'feedback');
 ctx.kqLeave();reload({progress_percent:0,finished:false});
 assert.equal(run('kqQuiz.progress_percent'),100);
 assert.equal(run('kqStartLabel(kqQuiz)'),'Посмотреть разбор');
 await ctx.kqStart();ctx.kqRenderQuestion();
 assert.equal(run('kqScreen'),'result');assert.equal(calls,1);
});
test('missing confirmation survives Games re-entry and repeats only the same submitted choice',async()=>{
 const {ctx,reload,run}=returningViewer(),sent=[];
 ctx.kqAPI=async(path,payload)=>{sent.push([path,payload]);throw Error('offline')};
 ctx.kqSelect(1);await ctx.kqAnswer();ctx.kqLeave();
 reload();await ctx.kqStart();ctx.kqSelect(0);await ctx.kqAnswer();
 assert.equal(sent.length,2);
 assert.equal(JSON.stringify(sent[0]),JSON.stringify(sent[1]));
 assert.equal(sent[1][0],'/attempt/try1/answer');
 assert.equal(run('kqSelected.join()'),'1');
});
test('the deployed quiz player uses this source',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.equal(html.match(/<script data-club-bundle="knowledge-quizzes.js">([\s\S]*?)<\/script>/)[1].trim(),source.trim());
});
test('a fast answer keeps its feedback in view through both delayed scroll corrections',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const code=html.slice(html.indexOf('function ggToTop('),html.indexOf('function ggShow('));
 const pending=[],hits=[];
 const ctx={kqScreen:'question',kqViewEpoch:4,window:{scrollTo:()=>hits.push('window')},
  document:{documentElement:{hasAttribute:name=>name==='data-kq-playing'},getElementById:()=>({scrollTo:()=>hits.push('panel')})},
  requestAnimationFrame:fn=>pending.push(fn),setTimeout:fn=>pending.push(fn)};
 ctx.window.requestAnimationFrame=ctx.requestAnimationFrame;
 vm.runInNewContext(code,ctx);
 ctx.ggToTop(4);
 assert.deepEqual(hits,['panel','window']);
 ctx.kqScreen='feedback';
 pending.splice(0).forEach(fn=>fn());
 assert.deepEqual(hits,['panel','window']);
 ctx.kqScreen='question';
 ctx.ggToTop(4);
 pending.splice(0).forEach(fn=>fn());
 assert.equal(hits.length,8);
});
test('feedback keeps Telegram bottom safe area when populated',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(html,/#gg-root #kq-panel :is\(#kq-feedback,#kq-answer\)\{[^}]*scroll-margin-bottom:[^}]*--tg-safe-area-inset-bottom/);
 assert.doesNotMatch(html,/^#gg-root #kq-panel #kq-feedback:not\(:empty\)\{[^}]*scroll-margin-bottom:\s*\d+px/m);
});
