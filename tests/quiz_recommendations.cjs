const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../quiz-recommendations.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
function env(member=true,request){
 const calls=[],players=[],hosts={},listeners={},audio={src:'',pause(){this.paused=true},removeAttribute(){this.src=''},load(){},addEventListener(k,f){this[k]=f}};
 const c={isMember:member,telegramId:member?77:null,API_URL:'https://api.invalid',QUIZ_RESULTS:{LTFS:{god:'Афина'}},safeContentKey:x=>x,filmEngineReady:async()=>{},t:x=>x,filmDiagnostics:()=>()=>{},rememberLastLecture:()=>{},renderPersonalPlanBody:()=>{},renderQuizResult:()=>{c.fallback++},fallback:0,document:{getElementById:id=>hosts[id]||=( {innerHTML:'',textContent:'',querySelector:()=>audio}),addEventListener:(k,f)=>listeners[k]=f},ClubFilmPlayer:class{constructor(slot,options){this.options=options;players.push(this)}destroy(){this.destroyed=true}},apiRequest:async(url,options)=>{calls.push({url,options});if(request)return request(url,options);if(url.endsWith('/quiz/LTFS'))return {code:'LTFS',reason:'Под твой стиль',lecture:{slug:'lesson',title:'Урок'},video_ready:true};if(url.includes('/media/'))return {sources:[{url:'https://media.invalid/short.mp4'}]};if(url.endsWith('/recommendations'))return {items:[{slug:'lesson',lecture:{title:'Урок'},reasons:['Вопрос','Игра']}]};return {saved:true}},console};
 c.window=c;vm.createContext(c);vm.runInContext(code,c);return {c,q:c.QuizRecommendations,calls,players,hosts,audio,listeners};
}
test('shared guest keeps existing game-to-film route without recommendation requests',async()=>{const e=env(false);assert.equal(e.q.show({code:'LTFS'},'shared'),false);await tick();assert.equal(e.calls.length,0)});
test('post-film guest immediately receives one player; repeated render preserves active media',async()=>{const e=env(false);e.q.show({code:'LTFS'},'post_film');await tick();assert.equal(e.players.length,1);e.q.show({code:'LTFS'},'post_film');await tick();assert.equal(e.players.length,1);assert.equal(e.players[0].destroyed,undefined);assert(!e.calls.some(x=>x.options?.method==='POST'));e.players[0].options.onEvent({method:'stop'});assert.match(e.hosts['quiz-inner'].innerHTML,/data-learning="join"/);assert.match(e.hosts['quiz-inner'].innerHTML,/Хочу ещё контента/);assert.equal(e.players[0].destroyed,undefined);assert.match(e.hosts['learning-note'].textContent,/Фрагмент закончился/)});
test('closing while recommendation request is pending cannot reopen player',async()=>{let release;const e=env(false,()=>new Promise(r=>release=r));e.q.show({code:'LTFS'},'post_film');e.q.dispose();release({code:'LTFS',lecture:{slug:'lesson'},video_ready:true});await tick();assert.equal(e.players.length,0)});
test('account switch while request is pending cannot save another participant recommendation',async()=>{let release;const e=env(true,()=>new Promise(r=>release=r));e.q.show({code:'LTFS'},'member');e.c.telegramId=88;release({code:'LTFS',lecture:{slug:'lesson'},video_ready:true});await tick();assert.equal(e.players.length,0);assert.equal(e.calls.length,1)});
test('member recommendation waits for original quiz save and is visible on map',async()=>{const e=env();let release;e.c.quizSavePending=new Promise(r=>release=r);e.q.show({code:'LTFS'},'member');await tick();assert(!e.calls.some(x=>x.options?.method==='POST'));release();await tick();await tick();assert.equal(e.calls.filter(x=>x.options?.method==='POST').length,1);assert.equal(e.q.planItems()[0].slug,'lesson');assert.equal(e.q.planItems()[0].reasons.join(' · '),'Вопрос · Игра');e.c.telegramId=88;assert.equal(e.q.planItems().length,0);e.q.dispose();assert.equal(e.players[0].destroyed,true)});
test('failed original quiz save does not create a new recommendation or interrupt video',async()=>{const e=env();e.c.quizSavePending=Promise.reject(Error('offline'));e.c.quizSavePending.catch(()=>{});e.q.show({code:'LTFS'},'member');await tick();assert.equal(e.calls.filter(x=>x.options?.method==='POST').length,0);assert.equal(e.players.length,1);assert.match(e.hosts['learning-note'].textContent,/пока не удалось/)});
test('failed lookup falls back once without a recursive retry loop',async()=>{const e=env(false,async()=>{throw Error('offline')});e.q.show({code:'LTFS'},'post_film');await tick();assert.equal(e.c.fallback,1);assert.equal(e.q.show({code:'LTFS'},'post_film'),false);assert.equal(e.calls.length,1)});
test('bundle uses the tested canonical implementation',()=>{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');const start=html.indexOf('>',html.indexOf('data-club-bundle="quiz-recommendations.js"'))+1;assert.equal(html.slice(start,html.indexOf('</script>',start)).trim(),code.trim())});
test('more content preserves library outside experiment and advances only active experiment',()=>{const e=env(false);let closed=0,view='',next=0,active=false;e.c.closeQuiz=()=>{closed++;active=false};e.c.switchView=v=>view=v;e.c.GuestExperiment={active:()=>active,next:()=>next++};const click=()=>e.listeners.click({target:{closest:()=>({dataset:{learning:'more'}})}});click();assert.equal(view,'library');assert.equal(closed,1);assert.equal(next,0);active=true;click();assert.equal(closed,1);assert.equal(next,1)});
test('preparing result offer preserves outcome, does not open player and saves member map',async()=>{const e=env();e.hosts['quiz-inner']={innerHTML:'Original god and shadow'};e.q.prepare({code:'LTFS'},'member');await tick();await tick();assert.equal(e.players.length,0);assert.equal(e.hosts['quiz-inner'].innerHTML,'Original god and shadow');assert.match(e.hosts['quiz-learning-offer'].innerHTML,/Смотреть занятие/);assert.equal(e.calls.filter(x=>x.options?.method==='POST').length,1);assert(e.q.planItems()[0].reasons.includes('Вопрос'));e.q.prepare({code:'LTFS'},'member');await tick();assert.equal(e.calls.filter(x=>x.options?.method==='POST').length,1)});
test('closed result cannot receive a late offer or write recommendations',async()=>{let release;const e=env(true,()=>new Promise(r=>release=r));e.q.prepare({code:'LTFS'},'member');e.q.dispose();release({code:'LTFS',lecture:{title:'Late'}});await tick();assert.equal(e.players.length,0);assert(!e.hosts['quiz-learning-offer']);assert.equal(e.calls.length,1)});
test('guest locked lecture immediately invokes paywall without scroll or lecture replacement',()=>{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');const body=html.match(/function openLectureAsGuest\(l\)\{([\s\S]*?)\n\}/)[1];let count=0;vm.runInNewContext('function openLectureAsGuest(l){'+body+'}\nopenLectureAsGuest({slug:"one"});openLectureAsGuest(null);',{openPaywall:()=>count++});assert.equal(count,2);assert(!body.includes('scroll'));assert(!body.includes('showSingleLecture'));assert(html.includes('if(window.QuizRecommendations?.isOpen())return;'));assert(html.includes('Твоя теневая сторона'))});

test('incomplete offer before the shadow card mounts is never cached, and retry keeps the result',async()=>{
  let reads=0;
  const e=env(false,async()=>[{}, {lecture:{title:'Без адреса'}}, {lecture:{slug:'lesson',title:'Практика'}}][reads++]);
  const result={code:'LTFS'},get=e.c.document.getElementById;
  e.c.document.getElementById=id=>id==='quiz-learning-offer'?null:get(id);
  e.q.prepare(result,'post_film');await tick();
  e.c.document.getElementById=get;
  e.q.prepare(result,'post_film');await tick();
  assert.match(e.hosts['quiz-learning-offer'].innerHTML,/prepare-retry/);
  assert.equal(reads,1);
  e.c.quizResult=result;e.c.quizEntryContext='post_film';
  await e.listeners.click({target:{closest:()=>({dataset:{learning:'prepare-retry'}})}});
  await tick();
  assert.match(e.hosts['quiz-learning-offer'].innerHTML,/prepare-retry/);
  await e.listeners.click({target:{closest:()=>({dataset:{learning:'prepare-retry'}})}});
  await tick();
  assert.match(e.hosts['quiz-learning-offer'].innerHTML,/Практика/);
  assert.equal(e.c.quizResult,result);
  assert.equal(reads,3);
  assert.equal(e.players.length,0);
});

function resumeEnv(request){
 const e=env(true,request|| (async url=>url.endsWith('/lectures/lesson')?{slug:'lesson',title:'Занятие'}:{sources:[{url:'https://media.invalid/short.mp4'}]}));
 const events=[];
 let opened=false,look,closed=0;
 const overlay=e.c.document.getElementById('quiz-overlay');
 overlay.querySelector=()=>null;
 overlay.classList={add(){opened=true}};
 e.c.document.querySelector=()=>null;
 e.c.closeQuiz=()=>{closed++;opened=false;e.q.dispose()};
 e.c.qzSetLook=v=>{look=v};
 e.c.switchView=()=>assert.fail('Unexpected tab switch');
 e.c.ClubMaterialHistory={get:()=>({position:37}),media:(kind,id,title,event)=>events.push({kind,id,event})};
 return {...e,events,state:()=>({opened,look,closed})};
}
test('history resumes the selected fragment and Back only closes its overlay',async()=>{
 const e=resumeEnv();
 await e.q.resume('lesson');
 assert.deepEqual(e.state(),{opened:true,look:null,closed:0});
 assert.equal(e.players[0].options.position,37);
 assert.doesNotMatch(e.hosts['quiz-inner'].innerHTML,/теневой стороне|По твоему вопросу/);
 e.q.back();
 assert.deepEqual(e.state(),{opened:false,look:null,closed:1});
 assert.ok(e.players[0].destroyed);
 e.players[0].options.onEvent({method:'stop',time:60,duration:60});
 assert.deepEqual(e.events,[]);
});
test('history ignores late responses after another action, login or modal',async()=>{
 for(const exit of ['leave','owner','layer','quiz']){
  let done,current=true;
  const e=resumeEnv(()=>new Promise(r=>done=r));
  const pending=e.q.resume('lesson',()=>current);
  if(exit==='leave')current=false;
  if(exit==='owner')e.c.telegramId=99;
  if(exit==='layer')e.c.appBackLayer=()=>({el:{}});
  if(exit==='quiz')e.q.reset();
  done({slug:'lesson',title:'Занятие'});await pending;
  assert.equal(e.state().opened,false,exit);assert.equal(e.calls.length,1,exit);
 }
});
test('history rejects an incomplete or different lesson before creating a player',async()=>{
 for(const data of [null,{}, {slug:'other',title:'Другое занятие'}]){
  const e=resumeEnv(async()=>data);
  await assert.rejects(e.q.resume('lesson'),/incomplete_resume_lecture/);
  assert.equal(e.state().opened,false);
 }
});
test('finished fragment leaves history as completed and does not invent a quiz return',async()=>{
 const e=resumeEnv();await e.q.resume('lesson');
 e.players[0].options.onEvent({method:'stop',time:60,duration:60});
 assert.equal(e.events[0].event.method,'stop');assert.equal(e.events[0].kind,'learning');
 assert.match(e.hosts['quiz-inner'].innerHTML,/data-learning="map"/);
 assert.doesNotMatch(e.hosts['quiz-inner'].innerHTML,/теневой стороне/);
});
test('recoverable history failure leaves the retry reachable',async()=>{
 let failed=true;
 const e=resumeEnv(async url=>{
  if(url.endsWith('/lectures/lesson'))return {slug:'lesson',title:'Занятие'};
  if(failed)throw Error('offline');
  return {sources:[{url:'https://media.invalid/short.mp4'}]};
 });
 let rescues=0;e.c.ClubAppRescue={target(){},fail(){rescues++}};
 await e.q.resume('lesson');
 assert.match(e.hosts['learning-slot'].innerHTML,/data-learning="retry"/);
 assert.equal(rescues,0);failed=false;
 await e.listeners.click({target:{closest:()=>({dataset:{learning:'retry'}})}});
 assert.equal(e.players.length,1);e.q.back();assert.equal(e.state().closed,1);
});
