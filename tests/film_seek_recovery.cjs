const fs=require('fs'),vm=require('vm'),assert=require('assert');let now=100000,id=0,timers=new Map();
function advance(ms){const end=now+ms;while(true){const pending=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!pending)break;now=pending[1].at;timers.delete(pending[0]);pending[1].f();}now=end;}
class E{constructor(){this.listeners={};this.paused=true;this.currentTime=0;this.duration=100;this.readyState=0;this.networkState=0;}setAttribute(){}removeAttribute(){}append(){}prepend(){}replaceChildren(){}remove(){}canPlayType(){return 'probably'}load(){this.readyState=0;this.networkState=0;}addEventListener(n,f){(this.listeners[n]||=[]).push(f)}removeEventListener(n,f){this.listeners[n]=(this.listeners[n]||[]).filter(x=>x!==f)}fire(n){for(const f of this.listeners[n]||[])f()}play(){this.paused=false;this.fire('play');return Promise.resolve()}pause(){this.paused=true}}
const c={Date:{now:()=>now},document:Object.assign(new E(),{hidden:false,createElement:()=>new E()}),setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id},clearTimeout:id=>timers.delete(id)};c.window=c;
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../film-player.js'),'utf8'),c);

function player(extra={}){return new c.ClubFilmPlayer(new E(),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{},...extra});}

// A new user seek must not inherit waiting time accumulated before that seek.
const p=player();p.video.duration=1900;p.play();p.video.readyState=4;p.video.fire('playing');p.video.currentTime=10;p.video.fire('timeupdate');
p.video.currentTime=310;p.video.seeking=true;p.video.readyState=1;p.video.networkState=2;p.video.fire('seeking');
advance(3000);p.video.seeking=false;p.video.fire('seeked');p.video.currentTime=669;p.video.seeking=true;p.video.fire('seeking');
advance(3000);p.video.seeking=false;p.video.fire('seeked');p.video.currentTime=1172;p.video.seeking=true;p.video.fire('seeking');
advance(5000);assert.equal(p.index,0,'A fresh seek needs its own bounded loading window');
p.video.seeking=false;p.video.readyState=4;p.video.fire('seeked');p.video.currentTime=1173;p.video.fire('timeupdate');assert(p.diagFrame);p.destroy();
console.log('PASS repeated seek keeps the newest target and loading window');
const stuck=player();stuck.video.duration=1900;stuck.play();stuck.video.readyState=4;stuck.video.currentTime=10;stuck.video.fire('timeupdate');stuck.video.currentTime=1172;stuck.video.seeking=true;stuck.video.readyState=1;stuck.video.networkState=2;stuck.video.fire('seeking');
advance(7999);assert.equal(stuck.index,0);advance(1);assert.equal(stuck.index,1,'A genuinely stalled seek still switches at eight seconds');assert.equal(stuck.position,1172);stuck.destroy();
const repeated=player();repeated.video.duration=1900;repeated.play();repeated.video.readyState=4;repeated.video.currentTime=10;repeated.video.fire('timeupdate');
for(let i=0;i<9;i++){repeated.video.currentTime=100+i*100;repeated.video.seeking=true;repeated.video.readyState=1;repeated.video.fire('seeking');advance(3000);assert.equal(repeated.index,0,'Old target must not consume newest seek budget');}
advance(5000);assert.equal(repeated.index,1,'Last seek remains bounded even after prolonged scrubbing');repeated.destroy();
const paused=player();paused.video.duration=1900;paused.video.currentTime=700;paused.video.seeking=true;paused.video.fire('seeking');advance(60000);assert(!paused.wantsPlay);assert.equal(paused.index,0);paused.destroy();
const restore=player({position:900});restore.video.duration=1900;restore.play();restore.video.readyState=1;restore.video.networkState=2;advance(3000);restore.video.fire('loadedmetadata');restore.video.seeking=true;restore.video.fire('seeking');assert(!restore.seekLoading,'Internal restore is not a new user seek');advance(4999);assert.equal(restore.index,0,'Restored positions keep the documented eight-second loading window');advance(1);assert.equal(restore.index,1,'Restoring a failed source must not restart its deadline');restore.destroy();
console.log('PASS seek timeout, long scrubbing, manual pause, restoration budget');

// iOS may evict the entire native HLS buffer during a long background pause.
// The network adapter can stay online even when neither route can be reached.
const {test}=require('node:test');
const network=new E();
c.addEventListener=network.addEventListener.bind(network);
c.removeEventListener=network.removeEventListener.bind(network);
const sources=['a','b'].map(h=>({type:'hls',url:'https://'+h+'.test/master',lowUrl:'https://'+h+'.test/360'}));
function backgrounded({keep=false,success=false,enabled=true}={}){
 const reports=[],fallback=[];
 c.clubProbeVideo=(s,pos,emit)=>emit({probe_phase:'playlist',http:success&&s===sources[1]?200:0,probe_result:success&&s===sources[1]?'ok':'timeout'});
 const x=player({sources,recoverOnReconnect:enabled,onDiagnostic:e=>reports.push(e),
  onFault:code=>{if(code==='film_unavailable'&&!x.waitForConnection(()=>fallback.push('timeout')))fallback.push('default');}});
 const v=x.video;v.duration=1900;x.play();v.readyState=4;v.fire('playing');v.currentTime=890;v.fire('timeupdate');
 x.action('pause');v.buffered={length:1,start:()=>885,end:()=>1144};
 c.document.hidden=true;c.document.fire('visibilitychange');advance(427000);
 if(!keep){v.buffered={length:0};v.readyState=2;}
 c.document.hidden=false;c.document.fire('visibilitychange');advance(10000);
 assert(v.paused&&!x.wantsPlay&&x.index===0,'coming back while paused must not auto-play');
 x.play();v.networkState=2;advance(4000);assert.equal(x.index,1);v.networkState=2;
 return {x,v,reports,fallback};
}
async function outage(params){
 const state=backgrounded(params),{x,v}=state;
 advance(8000);assert.equal(x.quality,'360','no 20s grace without metadata after eviction');
 await new Promise(setImmediate);v.networkState=2;advance(8000);v.networkState=2;advance(8000);
 assert(x.exhausted);assert.equal(x.position,890);return state;
}
test('lost buffer and two timed-out playlists recover at 14:50 only once on a live connection',async()=>{
 const {x,v,reports,fallback}=await outage();
 assert(x.cancelReconnect);assert.deepEqual(fallback,[]);
 c.document.hidden=true;c.document.fire('club:presence-confirmed');assert(x.exhausted);
 c.document.hidden=false;c.document.fire('club:presence-confirmed');assert(!x.exhausted);assert(x.wantsPlay);
 const gen=x.generation;network.fire('online');assert.equal(x.generation,gen);
 assert.equal(x.video,v);assert.equal(x.index,0);assert.equal(x.quality,'360');
 v.currentTime=0;v.fire('loadedmetadata');assert.equal(v.currentTime,890);
 v.readyState=4;v.fire('playing');v.currentTime=891;v.fire('timeupdate');
 assert(reports.some(e=>e.event==='recovered'&&e.position===891));assert(!x.resumeStarved);x.destroy();
});
test('native resume with metadata, intact buffer or non-film player keeps loading grace',()=>{
 for(const mode of ['metadata','intact','other']){
  const {x,v}=backgrounded({keep:mode==='intact',enabled:mode!=='other'});
  if(mode==='metadata')v.readyState=1;
  advance(19999);assert.equal(x.quality,'auto',mode);advance(1);assert.equal(x.quality,'360');x.destroy();
 }
});
test('no delayed replay after user action, no retry loop, normal fallback on a responding route',async()=>{
 for(const mode of ['pause','destroy','manual','timeout','partial','online']){
  const {x,fallback}=await outage({success:mode==='partial'});
  if(mode==='partial'){assert.deepEqual(fallback,['default']);assert(!x.cancelReconnect);}
  if(mode==='timeout'){advance(180001);assert.deepEqual(fallback,['timeout']);}
  if(mode==='pause')x.action('pause');
  if(mode==='destroy')x.destroy();
  if(mode==='manual')x.auto.onclick();
  if(mode==='online'){network.fire('online');assert(!x.exhausted);advance(16000);assert.deepEqual(fallback,['default']);}
  const gen=x.generation;c.document.fire('club:presence-confirmed');network.fire('online');assert.equal(x.generation,gen,mode);
  assert(!x.cancelReconnect);x.destroy();
 }
});
test('presence only confirms a live foreground response and does not add requests',async()=>{
 const doc=new E(),win=new E(),sent=[],events=[];
 doc.hidden=false;
 doc.dispatchEvent=e=>events.push(e.type);
 let ok=false;
 const env={document:doc,window:win,Event,telegramId:7,ivIdent:()=>({tg_init:'fixture'}),API_URL:'https://test.invalid',
  setInterval(){},setTimeout(){},fetch:async(url,init)=>{sent.push(JSON.parse(JSON.parse(init.body).ref).state);return {ok};}};
 vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../exit-presence.js'),'utf8'),env);
 doc.fire('visibilitychange');await new Promise(setImmediate);assert.deepEqual(events,[]);
 ok=true;doc.hidden=true;doc.fire('visibilitychange');doc.hidden=false;await new Promise(setImmediate);assert.deepEqual(events,[]);
 doc.fire('visibilitychange');doc.hidden=true;await new Promise(setImmediate);assert.deepEqual(events,[]);
 doc.hidden=false;doc.fire('visibilitychange');await new Promise(setImmediate);
 assert.deepEqual(events,['club:presence-confirmed']);assert.deepEqual(sent,['visible','hidden','visible','visible']);
});
