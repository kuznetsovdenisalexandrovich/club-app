const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const source=fs.readFileSync('knowledge-quizzes.js','utf8');
function context(){const c={window:{addEventListener(){}},escapeHtml:s=>String(s),telegramId:77,quizAnswers:[],QUIZ_QUESTIONS:[1,2],savedQuizResult:()=>({code:'stale'})};vm.createContext(c);vm.runInContext(source,c);return c}
test('completion averages games while accuracy weights only finished questions',()=>{const c=context();const s=c.gameProgressStats([{progress_percent:100,finished:true,correct_count:1,result_total:2},{progress_percent:100,finished:true,correct_count:3,result_total:10},{progress_percent:50,finished:false,correct_count:9,result_total:10}]);assert.equal(s.done,2);assert.equal(s.percent,250/3);assert.equal(s.accuracy,33);assert.equal(c.gameProgressStats([]).accuracy,null)});
test('stream grouping is real, lesson order natural and final comes last',()=>{const c=context();vm.runInContext(`kqCatalog={quizzes:[{id:'final',title:'Итог',lecture_slug:'texting_p01',stream_key:'texting_p01',stream_title:'Переписка'},{id:'10',title:'Десять',lecture_slug:'texting_p01_l10',stream_key:'texting_p01',stream_title:'Переписка'},{id:'2',title:'Два',lecture_slug:'texting_p01_l02',stream_key:'texting_p01',stream_title:'Переписка'},{id:'other',title:'Другой'}]}`,c);assert.equal(c.kqGroups().length,2);assert.equal(c.kqGroups()[0].rows.map(q=>q.id).join(','),'2,10,final')});
test('retry never lowers progress or best accuracy; partial results excluded',()=>{const c=context();c.gameInviteQuiz=()=>false;c.gameProgressSync=()=>{};vm.runInContext(`kqQuiz={progress_percent:100,finished:true,correct_count:8,result_total:10,accuracy_percent:80};kqAttempt={index:1,total:10,finished:false};kqRememberAttempt();`,c);assert.equal(vm.runInContext('kqQuiz.progress_percent',c),100);vm.runInContext(`kqAttempt={index:10,total:10,finished:true,correct_count:2};kqRememberAttempt()`,c);assert.equal(vm.runInContext('kqQuiz.accuracy_percent',c),80)});
test('authenticated god progress ignores a stale shared browser result',()=>{const c=context();assert.equal(c.godProgress(),0);c.quizAnswers=[0];assert.equal(c.godProgress(),50);c.window.clubGodCompleted=true;assert.equal(c.godProgress(),100)});
test('bar clamps input and moves yellow to green with accessible percentage',()=>{const c=context();assert.match(c.gameProgressBar(-1),/aria-valuenow="0"/);assert.match(c.gameProgressBar(100),/--progress-hue:132/);assert.match(c.gameProgressBar(500),/width:100%/)});
test('embedded styles match maintained stylesheet; all inline scripts parse',()=>{const html=fs.readFileSync('index.html','utf8');assert.equal(html.match(/<style data-club-style="games-progress.css">\n([\s\S]*?)<\/style>/)[1],fs.readFileSync('games-progress.css','utf8'));for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(!/type=["'](?:application\/ld\+json|application\/json)/.test(m[1]))new vm.Script(m[2]);}});
test('lesson link appears on intro and result and uses the existing access-checked route',async()=>{const c=context(),panel={innerHTML:''};c.document={documentElement:{removeAttribute(){}},querySelector:()=>({hidden:false})};c.ggToTop=()=>{};c.kqPanel=()=>panel;c.kqSetScreen=()=>{};c.kqRememberAttempt=()=>{};c.gsText=()=>'';c.gameInviteQuiz=()=>false;let opened='';c.openLectureByKey=slug=>{opened=slug};vm.runInContext(`kqCatalog={access:{allowed:true},quizzes:[{id:'one',title:'Квиз',rules:'Правила',lecture_slug:'texting_p01_l01_lecture',question_count:1,pass_percent:80,reward_points:0}]};kqIntro('one')`,c);assert.match(panel.innerHTML,/Посмотреть занятие/);await c.kqWatchLecture();assert.equal(opened,'texting_p01_l01_lecture');vm.runInContext(`kqAttempt={passed:false,correct_count:0,total:1,pass_percent:80,lecture_slug:'texting_p01_l01_lecture'};kqFinish()`,c);assert.match(panel.innerHTML,/onclick="kqWatchLecture\(\)"/);vm.runInContext('kqQuiz={}',c);assert.equal(c.kqLectureButton(),'');});
test('quiz entry distinguishes first visit, partial progress and completed attempts',()=>{
 const c=context();
 assert.equal(c.kqStartLabel({}),'Начать');
 assert.equal(c.kqStartLabel({progress_percent:33}),'Продолжить');
 assert.equal(c.kqStartLabel({finished:true,progress_percent:100}),'Пройти ещё раз');
 assert.equal(c.kqCountLabel(3),'3 вопроса');
 assert.equal(c.kqCountLabel(11),'11 вопросов');
 assert.equal(c.kqCountLabel(21),'21 вопрос');
});
test('failed answer retains selection and retry advances the bar and stream without loading a new catalogue',async()=>{
 const c=context(),btn={},feedback={getBoundingClientRect:()=>({bottom:120})},bar={setAttribute(k,v){this[k]=v},firstElementChild:{style:{}}};
 c.document={getElementById:id=>id==='kq-answer'?btn:feedback};
 c.kqPanel=()=>({querySelectorAll:()=>[],querySelector:()=>bar});
 c.kqSetScreen=()=>{};c.kqCurrent=()=>true;c.gameProgressSync=()=>{};
 vm.runInContext("kqQuiz={};kqStreamKey='messages';kqAttempt={attempt_id:'id',index:1,total:3};kqSelected=[1]",c);
 let requests=0;
 c.kqAPI=async(path,data)=>{
  assert.equal(path,'/attempt/id/answer');assert.equal(data.index,1);assert.deepEqual([...data.selected],[1]);
  if(!requests++)throw Error('offline');
  return {index:2,total:3,feedback:{correct:true,correct_options:[1],explanation:'Да'}};
 };
 await c.kqAnswer();assert.equal(btn.disabled,false);assert.equal(btn.textContent,'Отправить ответ ещё раз');
 btn.remove=()=>{};await c.kqAnswer();assert.equal(bar['aria-valuenow'],2);assert.match(feedback.innerHTML,/Следующий вопрос/);
 let stream;c.kqStream=key=>stream=key;c.kqReturnToStream();assert.equal(stream,'messages');assert.equal(requests,2);
});
