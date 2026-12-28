const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync('index.html','utf8');
function fn(name){const start=html.search(new RegExp('^(?:async )?function '+name+'\\(','m'));assert(start>=0);const next=html.slice(start+1).search(/\n(?:async )?function /);return html.slice(start,start+1+next);}
function setup(member=true,audio=true){
 const lecture={slug:'lesson',title:'Lesson',has_audio:audio},calls=[],banner={style:{},scrollIntoView(){}};
 const c={Number,Promise,setTimeout,encodeURIComponent,API_URL:'https://fixture',allLectures:[lecture],ensureBotAccess:()=>true,ensureLibrary:async()=>{},lectureBySafeKey:()=>lecture,showSingleLecture:l=>calls.push(['card',l.slug]),lectureRecordingAccess:()=>member,showFreeVersion:l=>calls.push(['free',l.slug]),plHasAudio:l=>l.has_audio,playOneLecture:l=>calls.push(['play',l.slug,c.plPendingSeek.sec]),safeContentKey:x=>x,document:{getElementById:()=>banner},escapeHtml:x=>String(x),plFmt:x=>String(x)};
 vm.createContext(c);vm.runInContext(fn('openLectureByKey')+'\n'+fn('ggTimecodeSeconds')+'\n'+fn('ggOpenMaterial'),c);return {c,calls,banner};
}
test('game material retains exact lesson and moment, including zero',async()=>{for(const [tc,sec] of [['12:47',767],['0:00',0],['1:02:03',3723]]){const {c,calls}=setup();await c.ggOpenMaterial('lesson',tc);assert.deepEqual(calls,[['card','lesson'],['play','lesson',sec]]);}});
test('guest retains access gate and never seeks full audio',async()=>{const {c,calls}=setup(false);await c.ggOpenMaterial('lesson','12:47');assert.deepEqual(calls,[['card','lesson'],['free','lesson']]);});
test('video-only lesson gets visible honest time hint',async()=>{const {c,calls,banner}=setup(true,false);await c.ggOpenMaterial('lesson','12:47');assert.equal(calls.length,1);assert.equal(banner.style.display,'block');assert(banner.innerHTML.includes('767'));});
test('bad and missing timecode retain ordinary lesson route',async()=>{for(const tc of ['',null,'1:99','-2','1:2:3:4','86401']){const {c,calls}=setup();await c.ggOpenMaterial('lesson',tc);assert.deepEqual(calls,[['card','lesson']]);}});
function player(){
 const pending=[],events=[],els={},saved=[],lec={slug:'lesson',title:'Lesson'};
 const audio={src:'old',currentTime:3,readyState:0,paused:true,duration:150,
   hasAttribute:()=>!!audio.src,removeAttribute:()=>{audio.src=''},load:()=>{audio.readyState=0},
   pause:()=>{audio.paused=true},addEventListener:(name,f)=>events.push(f)};
 const c={AbortController,plTab:'marks',plQueue:[lec],plIndex:0,plAudio:audio,plPendingSeek:{slug:'lesson',sec:1},
   plResolveAudioUrl:(_,signal)=>new Promise((resolve,reject)=>{
    const done=url=>resolve({url});pending.push(Object.assign(done,{signal,reject}));
   }),
   document:{createElement:()=>({})},plSpeeds:[1],plSpeedIdx:0,plSourceLabel:'Test',plPreview:{},
   plEl:id=>els[id]||(els[id]={style:{},setAttribute(){},replaceChildren(button){this.textContent=button.textContent}}),
   plCoverHtml:()=>'',plPositions:()=>({lesson:4}),plUpdateNavButtons:()=>{},plRenderList:()=>{},
   plRenderMarkers:()=>{},plRenderPreviewNote:()=>{},plSetPlayIcon:()=>{},
   plSavePosition:(slug,sec)=>saved.push([slug,sec]),plPlay:()=>{audio.paused=false;vm.runInContext('plTrack.started=true',c)},plSyncIcon:()=>{}};
 c.window=c;vm.createContext(c);
 vm.runInContext(html.slice(html.indexOf('let plTrack = null;'),html.indexOf('function plPlay(){')),c);
 return {c,audio,pending,events,saved};
}
test('explicit seek waits for target source metadata and supports zero',async()=>{for(const sec of [0,1]){const {c,audio,pending,events}=player();c.plPendingSeek.sec=sec;c.plLoadCurrent(true);assert.equal(audio.currentTime,3);pending[0]('new');await Promise.resolve();assert.equal(events.length,1);events[0]();assert.equal(audio.currentTime,sec);}});
test('stale resolution and metadata cannot seek a newer selection',async()=>{const {c,audio,pending,events}=player();c.plLoadCurrent(true);pending[0]('first');await Promise.resolve();c.plPendingSeek={slug:'lesson',sec:2};c.plLoadCurrent(true);events[0]();assert.equal(audio.currentTime,3);pending[1]('second');await Promise.resolve();events[1]();assert.equal(audio.currentTime,2);});
test('same-lesson delayed old response cannot replace newer source',async()=>{const {c,audio,pending}=player();c.plLoadCurrent(true);c.plPendingSeek={slug:'lesson',sec:2};c.plLoadCurrent(true);pending[1]('new');await Promise.resolve();pending[0]('old-delayed');await Promise.resolve();assert.equal(audio.src,'new');});
test('new selection stops previous audio immediately, remembers its own time and starts independently',async()=>{
 const {c,audio,pending,events,saved}=player();
 c.plLoadCurrent(true);pending[0]('first');await Promise.resolve();events[0]();
 audio.currentTime=42;
 c.plQueue=[{slug:'new',title:'Next'}];c.plLoadCurrent(true);
 assert(pending[0].signal.aborted);assert(audio.paused);assert.equal(audio.src,'');assert.deepEqual(saved,[['lesson',42]]);
 audio.currentTime=0;pending[1]('second');await Promise.resolve();events[1]();
 assert.equal(audio.currentTime,0);assert.equal(audio.src,'second');assert(!audio.paused);
});
test('failed read leaves no old source or bogus progress and retry uses saved time',async()=>{
 const {c,audio,pending,events,saved}=player();c.plPendingSeek=null;
 c.plLoadCurrent(true);pending[0].reject({status:500});await Promise.resolve();await Promise.resolve();
 assert.equal(audio.src,'');assert(audio.paused);assert.equal(c.plEl('mp-sub').textContent,'Повторить загрузку');
 c.plLoadCurrent(true);pending[1]('new');await Promise.resolve();events[0]();
 assert.equal(audio.currentTime,4);assert.deepEqual(saved,[]);
 assert.equal(c.plEl('mp-sub').textContent,'');
 assert.equal(c.plEl('fp-sub').textContent,'Test · 1/1');
});
test('a late access gate after closing the player cannot open checkout',async()=>{
 const {c,audio,pending}=player();let opened=false;c.plClose=()=>{};c.openPaywall=()=>{opened=true};
 c.plLoadCurrent(true);c.plResetTrack();pending[0].reject({status:402});
 await Promise.resolve();await Promise.resolve();assert(pending[0].signal.aborted);assert(!opened);assert(audio.paused);
});

test('network loss refreshes the selected audio once, retaining time and respecting pause or close',async()=>{
 for(const mode of ['resume','pause','close','paused','decode']){
  const {c,audio,pending,events}=player();
  c.plLoadCurrent(true);pending[0]('first');await Promise.resolve();events[0]();
  audio.currentTime=42;audio.error={code:mode==='decode'?3:2};audio.paused=mode==='paused';
  c.plMediaError();
  if(mode==='paused'||mode==='decode'){assert.equal(pending.length,1);continue}
  assert.equal(pending.length,2);
  if(mode==='pause')vm.runInContext('plTrack.autoplay=false',c);
  if(mode==='close')c.plResetTrack();
  pending[1]('renewed');await Promise.resolve();
  if(mode==='close'){assert.equal(audio.src,'');continue}
  events[1]();assert.equal(audio.currentTime,42);assert.equal(audio.paused,mode==='pause');
  c.plMediaError();assert.equal(pending.length,2);assert(vm.runInContext('plTrack.failed',c));
 }
});

test('unsupported audio refreshes access once, without starting sound on a hidden page',async()=>{
 for(const mode of ['active','hidden','paused','close','preview','pauseDuringRefresh','repeat']){
  const {c,audio,pending,events}=player();
  c.plLoadCurrent(true);pending[0]('first');await Promise.resolve();events[0]();
  audio.currentTime=42;c.document.hidden=mode==='hidden';
  audio.error={code:4};audio.paused=mode==='paused';
  c.plMediaError();
  if(mode==='paused'){assert.equal(pending.length,1);continue;}
  assert.equal(pending.length,2);
  if(mode==='close')c.plResetTrack();
  if(mode==='pauseDuringRefresh')vm.runInContext('plTrack.autoplay=false',c);
  if(mode==='preview')audio.duration=15;
  pending[1]('renewed');await Promise.resolve();
  if(mode==='close'){assert.equal(audio.src,'');continue;}
  events[1]();assert.equal(audio.currentTime,mode==='preview'?0:42);
  assert.equal(audio.paused,mode==='hidden'||mode==='pauseDuringRefresh');
  if(mode==='repeat'){
   c.plMediaError();assert.equal(pending.length,2);assert(vm.runInContext('plTrack.failed',c));
  }
 }
});

test('browser pause caused by code 4 differs from an explicit pause and stale play rejection',async()=>{
 for(const mode of ['foreground','background','pause','close','payment']){
  const {c,audio,pending,events}=player();
  c.plTakeMediaSession=()=>{};
  let reject,paid=0;
  c.openPaywall=()=>paid++;
  audio.play=()=>{audio.paused=false;return new Promise((resolve,r)=>{reject=r})};
  vm.runInContext(html.slice(html.indexOf('function plPlay(){'),html.indexOf('var PL_ICON_PLAY')),c);
  c.plLoadCurrent(true);pending[0]('first');await Promise.resolve();
  if(mode==='pause')c.plPause();
  audio.paused=true;audio.error={code:4};
  reject({name:'NotSupportedError'});await Promise.resolve();
  c.plMediaError();
  if(mode==='pause'){assert.equal(pending.length,1);continue;}
  assert.equal(pending.length,2);
  if(mode==='close')c.plResetTrack();
  c.document.hidden=mode==='background'||mode==='payment';
  if(mode==='payment'){
   pending[1].reject({status:402});await Promise.resolve();await Promise.resolve();
   assert.equal(paid,0);assert(vm.runInContext('plTrack.failed',c));continue;
  }
  audio.error=null;pending[1]('renewed');await Promise.resolve();
  if(mode==='close'){assert.equal(audio.src,'');continue;}
  events[1]();assert.equal(audio.currentTime,1);
  assert.equal(audio.paused,mode==='background');
 }
});
