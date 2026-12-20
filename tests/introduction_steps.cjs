const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict'),path=require('path');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
function fixture(source){
 const nodes=new Map(),events={},calls=[];const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,dataset:{},innerHTML:'',textContent:'',style:{},classList:{toggle(){},contains(){return false}},focus(){},scrollTop:0});return nodes.get(id)};
 const steps=[{id:'first',action:'first'},{id:'home',action:'home'},{id:'plan',action:'plan'},{id:'chat',action:'chat'},{id:'channel',action:'channel'},{id:'onboarding_video',action:'custom',target:'onboarding_video',reward:0}].map(s=>({title:s.id,description:'Описание',done:false,reward:15,...s}));
 let state={active:true,points:25,percent:0,steps};let fail=false;
 const c={window:null,isMember:true,telegramId:1,API_URL:'https://mock',points:25,sessionFirstMemberOpen:false,localStorage:{getItem:()=>null,setItem(){}},document:{body:{classList:{toggle(){}}},getElementById:node,querySelector:s=>s==='#ci-overlay .ci-sheet'?node('sheet'):null,querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn},addEventListener(){},requestAnimationFrame:fn=>fn(),renderLevelCard(){},nbPlatform:()=> 'tg',openVideoPopup:k=>calls.push(['video',k]),nbDoStep:k=>calls.push(['join',k]),apiRequest:async(url,opts)=>{if(url.endsWith('/complete')){calls.push(['complete',JSON.parse(opts.body)]);if(fail)throw Error('offline');state={...state,percent:17,steps:state.steps.map(s=>s.id==='onboarding_video'?{...s,done:true}:s)}}return structuredClone(state)}};c.window=c;vm.createContext(c);
 vm.runInContext(source==='external'?fs.readFileSync(path.join(root,'introduction.js'),'utf8'):html.match(/<script id="introduction-module">([\s\S]*?)<\/script>/)[1],c);
 return{c,node,calls,setState:s=>state=s,getState:()=>state,fail:(value=true)=>fail=value,click:id=>events.click({target:{closest:()=>({dataset:{ci:'step',id}})}})};
}
for(const source of ['external','inline']){
 test(source+': video and question precede optional setup; joined rows disappear; 15% is display only',async()=>{const f=fixture(source);await f.c.ClubIntroduction.load();assert.match(f.node('ci-progress').innerHTML,/15%/);assert.equal(f.c.points,25);await f.c.ClubIntroduction.steps();let body=f.node('ci-body').innerHTML;const ids=[...body.matchAll(/data-id="([^"]+)"/g)].map(x=>x[1]);assert.deepEqual(ids,['onboarding_video','first','channel','chat','plan','home']);f.setState({...f.getState(),percent:100/3,steps:f.getState().steps.map(s=>['channel','chat'].includes(s.action)?{...s,done:true}:s)});await f.c.ClubIntroduction.load();await f.c.ClubIntroduction.steps();body=f.node('ci-body').innerHTML;assert(!body.includes('data-id="channel"'));assert(!body.includes('data-id="chat"'));assert(body.indexOf('data-id="onboarding_video"')<body.indexOf('data-id="first"'));f.click('onboarding_video');assert.deepEqual(f.calls,[['video','onboarding']]);assert.equal(f.node('ci-overlay').hidden,true);});
 test(source+': video completion requires playback evidence and sends one zero-reward receipt',async()=>{const f=fixture(source);await f.c.ClubIntroduction.load();for(const e of [{method:'play',time:100,duration:100},{method:'time',time:5,duration:100},{method:'time',time:99,duration:Infinity}])await f.c.ClubIntroduction.videoProgress(e);assert.equal(f.calls.length,0);await Promise.all(Array.from({length:20},()=>f.c.ClubIntroduction.videoProgress({method:'time',time:96,duration:100})));assert.equal(f.calls.length,1);assert.equal(f.calls[0][1].step_id,'onboarding_video');assert.equal(f.c.points,25);});
 test(source+': failed video receipt never creates a request loop or blocks playback',async()=>{const f=fixture(source);f.fail();await f.c.ClubIntroduction.load();for(let i=0;i<20;i++)await f.c.ClubIntroduction.videoProgress({method:'time',time:99,duration:100});assert.equal(f.calls.length,1);});

 test(source+': failed completion retries on return, once, without another viewing',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   await intro.load();
   await intro.videoProgress({method:'time',duration:100});
   assert.equal(f.calls.length,0);
   f.fail();await intro.videoProgress({method:'stop',time:100,duration:100});
   f.fail(false);await Promise.all([intro.steps(),intro.steps()]);await flush();
   assert.equal(f.calls.length,2);
   assert(f.getState().steps.find(s=>s.id==='onboarding_video').done);
   await intro.steps();assert.equal(f.calls.length,2);
 });
 test(source+': account switch never replays the prior viewer receipt',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   await intro.load();f.fail();
   await intro.videoProgress({method:'time',time:98,duration:100});
   f.c.telegramId=99;f.fail(false);await intro.load();await intro.steps();await flush();
   assert.equal(f.calls.length,1);
 });
}

for (const source of ['external','inline']) {
 test(source+': anchored summary, escaped copy, next step and no unintended disclosure',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   f.c.plFmt=()=> '3:07';
   const result={question_id:42,lecture:{slug:'sales',title:'Пример',has_audio:true,link:'https://example.test'},
     fragments:[{seconds:187,summary:'Чужой <script>текст</script>'},{seconds:247,chapter:'Второй пример'}]};
   f.setState({...f.getState(),result});
   await intro.load();await intro.start();
   const body=f.node('ci-body').innerHTML;
   assert(!body.includes('<script>'));
   assert(body.includes('Послушать с 3:07'));
   assert(body.indexOf('Смотреть видео целиком')<body.indexOf('Второй пример'));
   assert(body.includes('Тема фрагмента')&&body.includes('Вопрос сохранён'));
   f.c.isMember=false;await intro.load();
   assert(f.node('ci-overlay').hidden);
   assert.equal(f.node('ci-body').innerHTML,'');
 });
}

for(const source of ['external','inline']){
  test(source+': explicit entry recovers from sync failure with one read, no write replay',async()=>{
    for(const [route,code,recover] of [['introduction',503,true],['welcome',0,true],['introduction_steps',403,false],['',503,false]]){
      const f=fixture(source),paths=[];
      f.c.appStartParam=()=>route;
      f.c.apiRequest=async(url,opts)=>{
        paths.push([url.split('/').pop(),opts.method||'GET']);
        if(url.endsWith('/sync'))throw Object.assign(new Error('offline'),{status:code});
        return structuredClone(f.getState());
      };
      const intro=f.c.ClubIntroduction;
      assert.deepEqual(await Promise.all([intro.load(),intro.load()]),[recover,recover]);
      assert.deepEqual(paths,recover?[['sync','POST'],['state','GET']]:[['sync','POST']]);
      assert.equal(intro.loaded(),recover);
    }
  });
}

for(const source of ['external','inline']){
 const ranges=(...pairs)=>({length:pairs.length,start:i=>pairs[i][0],end:i=>pairs[i][1]});
 test(source+': guide counts distinct playback including across mirrors, not skipped or replayed seconds',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   await intro.load();intro.bindVideo('list');
   const tick=(time,...pairs)=>intro.videoProgress({method:'time',duration:100,time,played:ranges(...pairs)});
   await tick(39.99,[0,20],[30,39.99]);await tick(60,[0,20],[50,60]);
   await tick(69,[0,20]);assert.equal(f.calls.length,0);
   await tick(60,[0,20],[30,40],[50,60]);assert.equal(f.calls.length,1);
   await tick(90,[0,90]);assert.equal(f.calls.length,1);
 });
 test(source+': guide seek threshold is inclusive at 70 percent; a seek to 40 is insufficient',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   await intro.load();
   for(const time of [40,69.99])await intro.videoProgress({method:'seeked',time,duration:100});
   assert.equal(f.calls.length,0);
   await intro.videoProgress({method:'seeked',time:70,duration:100});
   assert.equal(f.calls.length,1);
 });
 test(source+': guide watch time does not follow a different account',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   await intro.load();await intro.videoProgress({method:'time',duration:100,time:35,played:ranges([0,35])});
   f.c.telegramId=99;await intro.load();
   await intro.videoProgress({method:'time',duration:100,time:42,played:ranges([35,42])});
   assert.equal(f.calls.length,0);
   await intro.videoProgress({method:'time',duration:100,time:40,played:ranges([0,40])});
   assert.equal(f.calls.length,1);
 });
}

for(const source of ['external','inline']){
 test(source+': a nested question and a custom step return to their row without completing it',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   const state=f.getState();
   state.steps.push({id:'extra',action:'custom',title:'Встреча',description:'Посмотри расписание',done:false});
   await intro.load();await intro.steps();
   const list={style:{},scrollTop:0,querySelector:()=>null},body=f.node('ci-body');
   const original=f.c.document.querySelector;
   f.c.document.querySelector=selector=>{
     if(selector.endsWith(' .ci-steps')&&body.innerHTML.includes('class="ci-steps"'))return list;
     if(selector.endsWith(' .ci-flow'))return body.innerHTML.includes('ci-flow')?{}:null;
     return original(selector);
   };
   for(const id of ['first','extra']){
     let focus=false;
     list.children=[{dataset:{id},focus(){focus=true},getBoundingClientRect:()=>({top:50,bottom:100})}];
     list.getBoundingClientRect=()=>({top:0,bottom:300});
     list.scrollTop=253;
     f.click(id);await flush();
     assert.match(body.innerHTML,/ci-flow/);
     list.scrollTop=0;intro.back();await flush();
     assert.match(body.innerHTML,/class="ci-steps"/);
     assert.equal(list.scrollTop,253);assert.ok(focus);
   }
   assert.deepEqual(f.calls,[]);
   intro.back();assert.equal(f.node('ci-overlay').hidden,true);
 });
 test(source+': installation has a parent only while the same participant is still there',async()=>{
   const f=fixture(source),intro=f.c.ClubIntroduction;
   let onClose;
   f.c.openAddToHomeScreenPopup=fn=>onClose=fn;
   await intro.load();await intro.steps();
   const hidden=()=>f.node('ci-overlay').hidden;
   f.click('home');await flush();assert.ok(hidden());
   onClose();await flush();assert.ok(!hidden());
   f.click('home');await flush();await intro.start();intro.back();onClose();await flush();
   assert.ok(hidden());
   await intro.steps();f.click('home');await flush();
   f.c.telegramId=2;onClose();await flush();assert.ok(hidden());
 });
}
