const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const repo=path.resolve(__dirname,'..');
let now=0, timers=new Map(),timerId=0;
function advance(ms){now+=ms;for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.fn();}}
class Element {
 constructor(tag){this.tagName=tag;this.listeners={};this.children=[];this.currentTime=0;this.duration=100;this.paused=true;this.seeking=false;this.textContent='';}
 setAttribute(){} removeAttribute(){} load(){} remove(){} canPlayType(){return '';}
 append(...children){this.children.push(...children);}prepend(c){this.children.unshift(c);}replaceChildren(...c){this.children=c;}
 addEventListener(n,fn){(this.listeners[n] ||= []).push(fn);}
 removeEventListener(n,fn){this.listeners[n]=(this.listeners[n]||[]).filter(x=>x!==fn);}
 fire(n){for(const fn of this.listeners[n]||[])fn();}
 play(){this.paused=false;this.fire('play');return Promise.resolve();}
 pause(){if(!this.paused){this.paused=true;this.fire('pause');}}
}
class Hls {
 static isSupported(){return true;}
 static Events={ERROR:'error',MANIFEST_PARSED:'manifest'};
 constructor(config){this.config=config;this.listeners={};}
 on(n,fn){this.listeners[n]=fn;}loadSource(url){this.url=url;}attachMedia(v){this.video=v;}destroy(){this.destroyed=true;}
}
const events=[],diagnostics=[];
const ctx={Date:class extends Date{static now(){return now;}},Hls,document:Object.assign(new Element('document'),{hidden:false,createElement:t=>new Element(t)}),setTimeout:(fn,ms)=>{timers.set(++timerId,{fn,at:now+ms});return timerId;},clearTimeout:id=>timers.delete(id),globalThis:null};ctx.globalThis=ctx;
vm.runInNewContext(fs.readFileSync(repo+'/film-player.js','utf8'),ctx);
const player=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://ru.test/master',lowUrl:'https://ru.test/360',type:'hls'},{url:'https://other.test/master',lowUrl:'https://other.test/360',type:'hls'}],position:25,text:k=>k,onEvent:e=>events.push(e),onFault:e=>events.push({fault:e}),onDiagnostic:e=>diagnostics.push(e)});
let v=player.video;v.fire('loadedmetadata');assert.equal(v.currentTime,25);
assert.equal(player.start.textContent,'film.start');assert(!v.controls);assert(player.retry.hidden);
player.start.onclick();assert(player.wantsPlay);assert(player.start.disabled);
advance(3999);assert.equal(player.index,0);assert(player.retry.hidden);
advance(1);assert.equal(player.index,1);assert.equal(player.position,25);assert(player.wantsPlay);
assert(!events.some(e=>e.fault==='film_stall'),'Try reserve before alarming');
advance(5999);assert(player.retry.hidden);advance(1);assert(!player.retry.hidden);
assert(events.some(e=>e.fault==='film_stall'));
player.retry.onclick();assert(!player.panel.hidden);
const old=v;v=player.video;assert.strictEqual(v,old,'Keep the playback-authorized media element');v.fire('loadedmetadata');assert.equal(v.currentTime,25);
v.fire('playing');assert(!diagnostics.some(e=>e.event==='recovered'),'playing is not proof of recovery');assert(player.start.hidden);assert(player.retry.hidden);
v.fire('pause');assert(player.wantsPlay,'Ignore delayed pause from previous source');
ctx.document.hidden=true;ctx.document.fire('visibilitychange');advance(30000);assert.equal(player.index,1);assert(!player.exhausted);
ctx.document.hidden=false;ctx.document.fire('visibilitychange');
v.currentTime=30;v.fire('timeupdate');assert(diagnostics.some(e=>e.event==='recovered'&&e.source===1),'Advancing video proves reserve recovery');assert(events.some(e=>e.method==='time'&&e.time===30));
old.fire('ended');assert.notEqual(events.at(-1).method,'stop');
player.action('pause');assert.equal(timers.size,0);assert(!player.wantsPlay);advance(20000);assert(player.retry.hidden);
player.setQuality('360');assert.equal(player.hls.url,'https://other.test/360');assert(!player.wantsPlay);assert.equal(player.position,30);
player.video.fire('loadedmetadata');assert.equal(player.video.currentTime,30);
player.setQuality('auto');assert.equal(player.hls.url,'https://other.test/master');
player.action('play');player.hls.listeners.error(null,{fatal:true,details:'fragLoadError',response:{code:503,url:'https://secret.test/?signature=secret'}});assert(diagnostics.some(e=>e.http===503&&e.reason==='fragLoadError'));assert(!JSON.stringify(diagnostics).includes('secret'));assert.equal(player.index,0,'Later reserve failure retries primary after real playback');assert(!player.exhausted);player.video.fire('error');assert(!player.exhausted);assert.equal(player.quality,'360');player.video.fire('error');assert(!player.exhausted);player.video.fire('error');assert(player.exhausted);assert.equal(timers.size,0);
assert(events.some(e=>e.fault==='film_unavailable'));
player.low.onclick();assert(player.wantsPlay);assert(!player.exhausted);player.video.fire('error');assert(!player.exhausted);player.video.fire('error');assert(player.exhausted);
const beforeManualSwitch=player.index;player.other.onclick();assert.equal(player.index,(beforeManualSwitch+1)%2);assert(!player.exhausted);assert.equal(player.position,30);
player.destroy();assert.equal(timers.size,0);const count=events.length;player.video.fire('ended');assert.equal(events.length,count);
const preloadFaults=[];
const preload=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{},onFault:c=>preloadFaults.push(c)});
preload.video.fire('error');preload.video.fire('error');assert(preload.exhausted);assert.equal(preloadFaults.length,0,'Do not alarm about an unwatched preload');
preload.play();assert(preload.wantsPlay);assert(!preload.exhausted);preload.video.fire('error');preload.video.fire('error');assert(preload.exhausted);assert.deepEqual(preloadFaults,['film_unavailable']);preload.destroy();
console.log('OK HLS auto/360, 4s reserve before 10s help, background suspension, source recovery, position, pause, bounded retries, teardown');
// Exercise actual shared funnel handler, not a duplicate implementation.
const html=fs.readFileSync(repo+'/index.html','utf8');
const handler=html.slice(html.indexOf('function filmHandlePlayback('),html.indexOf('function filmRipeOffer('));
const funnel={funnelPlayerReady:true,filmDone:false,filmMsgCount:0,filmFirstMsgMs:0,filmMountedAt:1,filmLastMethod:'',filmLastMsgAt:0,filmBootHide(){},funnelFilmStarted:false,setFunnelStage(){},track(){},videoWatchTimer:null,videoWatchWhich:'',flushPublicFilmPosition(){},guestRouteRender(){},startVideoHeartbeat(){funnel.videoWatchTimer=1;funnel.videoWatchWhich='funnel'},stopVideoHeartbeat(){funnel.videoWatchTimer=null},filmPlayStartedAt:null,filmTakeMediaSession(){},clearTimeout(){},funnelAfterTimer:null,FUNNEL_FILM_LENGTH_MS:1890000,filmPlayedAccum:0,setTimeout(){throw Error('Native playback must not use wall-clock completion');},showFunnelAfter(){this.completed=true;},msState(){},filmLastPos:0,filmDuration:0,filmMaybeResume(){},filmSavePos(){},filmRipe:false,FILM_RIPE_PCT:.9};
vm.createContext(funnel);vm.runInContext(handler,funnel);
vm.runInContext("filmHandlePlayback({method:'play'},true);filmHandlePlayback({method:'pause'},true)",funnel);
assert(funnel.funnelFilmStarted);assert.equal(funnel.filmPlayStartedAt,null);assert(!funnel.completed);
console.log('OK native buffering cannot start the old wall-clock completion timer');
// WebViews can deliver watchdog timers before a delayed timeupdate callback.
const suspendedTrace=[];
const suspended=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{},onDiagnostic:e=>suspendedTrace.push(e)});
suspended.play();suspended.video.readyState=4;suspended.video.fire('playing');suspended.video.currentTime=10;suspended.video.fire('timeupdate');
suspended.video.currentTime=35; // Media progressed; JavaScript events were delayed.
advance(60000);
assert.equal(suspended.index,0,'A late watchdog must recheck actual progress before discarding healthy video');
assert(!suspendedTrace.some(e=>e.reason==='progress_timeout'),'Delayed timeupdate is not proof of playback failure');
assert(suspended.retry.hidden,'Do not show a stall report for media that advanced');
suspended.video.currentTime=36;suspended.video.fire('timeupdate');advance(4000);
assert.equal(suspended.index,1,'A real lack of progress must still trigger bounded fallback');suspended.destroy();

const failedPause=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{}});
failedPause.play();failedPause.video.readyState=4;failedPause.video.fire('playing');
failedPause.video.error={code:4};failedPause.video.paused=true;failedPause.video.fire('pause');
assert(failedPause.wantsPlay,'A media-error pause must not cancel the viewer playback request');
failedPause.video.fire('error');assert.equal(failedPause.index,1);assert(failedPause.wantsPlay);
failedPause.video.error=null;failedPause.action('pause');assert(!failedPause.wantsPlay,'Explicit pause still wins');failedPause.destroy();
console.log('OK delayed watchdog samples real progress; media error pause keeps recovery intent; explicit pause preserved');

(async()=>{
 const trace=[];let refreshes=0;
 const p=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/old',type:'hls'},{url:'https://b.test/old',type:'hls'}],text:k=>k,onEvent:()=>{},onDiagnostic:e=>trace.push(e),
 refreshSources:async()=>{refreshes++;return {expires_in:14400,sources:[{url:'https://a.test/fresh',type:'hls'},{url:'https://b.test/fresh',type:'hls'}]};}});
 p.video.duration=1000;p.position=412;p.video.currentTime=412;p.sourcesExpireAt=0;p.play();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(refreshes,1);assert.equal(p.hls.url,'https://a.test/fresh');assert.equal(p.position,412);
 p.video.readyState=0;p.video.currentTime=0;p.video.fire('timeupdate');assert.equal(p.position,412,'A reset media element must not erase the resume position');
 p.video.fire('loadedmetadata');assert.equal(p.video.currentTime,412);
 assert(!trace.some(e=>e.event==='recovered'),'Refreshed links alone do not prove playback');
 p.video.readyState=4;p.video.currentTime=414;p.video.fire('timeupdate');assert(trace.some(e=>e.event==='recovered'));
 p.options.refreshSources=async()=>{refreshes++;throw Object.assign(Error('offline'),{status:503});};p.sourcesExpireAt=0;p.lastRefresh=0;p.play();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(refreshes,2);assert(trace.some(e=>e.event==='refresh_failed'&&e.http===503));p.video.fire('error');assert.equal(refreshes,2,'No unbounded manifest-refresh loop');p.destroy();
 console.log('OK expired links renew once, preserve position, prove recovery by progress, and bound failed renewals');
})().catch(e=>{console.error(e);process.exitCode=1;});

// A slow native initial load gets a bounded final-source window, not a false failure at 12s.
const slow=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/video',type:'mp4'},{url:'https://b.test/video',type:'mp4'}],text:k=>k,onEvent:()=>{}});
slow.video.readyState=0;slow.video.networkState=2;slow.play();advance(4000);assert.equal(slow.index,1);
advance(8000);assert(!slow.exhausted,'Still loading the final native source');
advance(11999);assert(!slow.exhausted);advance(1);assert(slow.exhausted,'Startup deadline remains bounded');slow.destroy();
const recovering=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/video',type:'mp4'},{url:'https://b.test/video',type:'mp4'}],text:k=>k,onEvent:()=>{}});
recovering.video.readyState=0;recovering.video.networkState=2;recovering.play();advance(4000);advance(10000);
recovering.video.readyState=3;recovering.video.fire('playing');recovering.video.currentTime=1;recovering.video.fire('timeupdate');assert(!recovering.exhausted);recovering.destroy();
console.log('OK slow native startup: fast reserve, 20s bounded final load, recovery');
(async()=>{
 let requests=0;const rescued=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/video',type:'mp4'}],text:k=>k,onEvent:()=>{},onBotFallback:async()=>{requests++;return {message:'Queued in bot'};}});
 assert(rescued.botFallback.hidden);assert.equal(requests,0);rescued.play();rescued.video.fire('error');assert(!rescued.botFallback.hidden);assert.equal(requests,0);
 await rescued.botFallback.onclick();assert.equal(requests,1);assert.equal(rescued.notice.textContent,'Queued in bot');assert(!rescued.botFallback.disabled);rescued.destroy();
 console.log('OK explicit bot fallback is shown on exhaustion and only sends on click');
})();

// Resume after a real frame: slow native reserve loading is not a final failure.
const resumeFaults=[],resumeTrace=[];
const savedCanPlay=Element.prototype.canPlayType;Element.prototype.canPlayType=()=> 'probably';
const resume=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',lowUrl:'https://a.test/360',type:'hls'},{url:'https://b.test/master',lowUrl:'https://b.test/360',type:'hls'}],text:k=>k,onEvent:()=>{},onFault:c=>resumeFaults.push(c),onDiagnostic:e=>resumeTrace.push(e)});
resume.play();resume.video.readyState=4;resume.video.networkState=2;resume.video.fire('playing');resume.video.currentTime=45;resume.video.fire('timeupdate');
resume.video.readyState=2;resume.video.fire('waiting');advance(4000);assert.equal(resume.index,1);
resume.video.readyState=1;resume.video.fire('loadedmetadata');advance(8000);
assert(!resume.exhausted,'Do not abandon a loading native reserve after playback at eight seconds');
assert.equal(resume.quality,'auto','Reserve has time before lowering quality');
advance(12000);assert.equal(resume.quality,'360');assert(!resume.exhausted);assert.equal(resume.video.src,'https://a.test/360');
resume.video.fire('loadedmetadata');assert.equal(resume.video.currentTime,45);
advance(8000);assert.equal(resume.video.src,'https://b.test/360');assert(!resume.exhausted);
advance(20000);assert(resume.exhausted,'No endless retry loop after both qualities fail');
assert.equal(resumeFaults.filter(x=>x==='film_unavailable').length,1);
assert(resumeTrace.some(x=>x.event==='source'&&x.reason==='automatic_low'&&x.quality==='360'));
resume.destroy();Element.prototype.canPlayType=savedCanPlay;
console.log('OK native resume waits for loading, tries bounded 360 recovery, preserves position, and fails once');

const lowFaults=[],lowTrace=[];
const lowRecovery=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',lowUrl:'https://a.test/360',type:'hls'},{url:'https://b.test/master',lowUrl:'https://b.test/360',type:'hls'}],text:k=>k,onEvent:()=>{},onFault:c=>lowFaults.push(c),onDiagnostic:e=>lowTrace.push(e)});
lowRecovery.play();lowRecovery.video.currentTime=45;lowRecovery.video.fire('error');lowRecovery.video.fire('error');
assert.equal(lowRecovery.quality,'360');assert(!lowFaults.includes('film_unavailable'));
lowRecovery.video.fire('loadedmetadata');assert.equal(lowRecovery.video.currentTime,45);
lowRecovery.video.readyState=4;lowRecovery.video.fire('playing');
assert(!lowTrace.some(e=>e.event==='recovered'),'Loading or playing alone is not a recovered frame');
lowRecovery.video.currentTime=46;lowRecovery.video.fire('timeupdate');
assert(lowTrace.some(e=>e.event==='recovered'&&e.quality==='360'));
assert(!lowFaults.includes('film_unavailable'));assert(lowRecovery.retry.hidden);
lowRecovery.action('pause');const pausedSource=lowRecovery.index;advance(60000);assert.equal(lowRecovery.index,pausedSource);assert(!lowRecovery.exhausted);
lowRecovery.setQuality('auto');assert.equal(lowRecovery.quality,'auto');assert(!lowRecovery.wantsPlay,'Manual quality change preserves pause');lowRecovery.destroy();
console.log('OK 360 advances before confirming recovery, avoids emergency, preserves manual pause and quality control');

// Native iPhone, two stalled masters at 02:10. All mirrors remain in the low pass.
{
 const oldUA=ctx.navigator,can=Element.prototype.canPlayType,oldHls=ctx.Hls;
 Element.prototype.canPlayType=()=> 'probably';
 const make=(count,options)=>new ctx.ClubFilmPlayer(new Element('div'),{
  sources:Array.from({length:count},(_,i)=>({url:'https://test.example/'+i+'/master',lowUrl:'https://test.example/'+i+'/360',type:'hls'})),
  text:k=>k,onEvent:()=>{},...options});
 ctx.navigator={userAgent:'Mozilla/5.0 (iPhone)'};
 const p=make(3,{simpleRecovery:true}),v=p.video;
 p.play();v.readyState=4;v.networkState=2;v.duration=1890;v.fire('playing');v.currentTime=130;v.fire('timeupdate');
 v.readyState=2;v.fire('waiting');advance(4000);assert.equal(p.index,1);
 v.fire('loadedmetadata');v.fire('seeking');advance(7560);v.fire('seeked');advance(440);
 assert.equal(p.quality,'360');assert.equal(p.index,0);assert.equal(p.position,130);
 for(let i=0;i<3;i++){assert.equal(v.src,'https://test.example/'+i+'/360');v.fire('loadedmetadata');assert.equal(v.currentTime,130);v.error={code:4};v.fire('error')}
 assert(p.exhausted);p.destroy();
 ctx.navigator={userAgent:'Macintosh'};
 for(const mode of ['ready','delayed','unsupported']){
  ctx.Hls=mode==='ready'?Hls:undefined;
  const m=make(2,{position:5524,desktopDecoderRecovery:true,stallMs:1000}),video=m.video;
  video.duration=6492;video.fire('loadedmetadata');m.play();
  if(mode==='ready'){video.error={code:4};video.fire('error')}
  else{advance(1000);video.fire('loadedmetadata');if(mode==='delayed')ctx.Hls=Hls;advance(1000)}
  assert.equal(m.engine,mode==='unsupported'?'native':'hls');
  if(mode!=='unsupported')assert.equal(m.hls.config.startPosition,5524);
  video.fire('loadedmetadata');assert.equal(video.currentTime,5524);assert(m.wantsPlay);m.destroy();
 }
 ctx.navigator=oldUA;ctx.Hls=oldHls;Element.prototype.canPlayType=can;
}

(async()=>{
 let probes=0;ctx.clubProbeVideo=async(source,position,emit)=>{probes++;emit({event:'probe',reason:'sample_360'});};
 const bounded=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',lowUrl:'https://a.test/360',type:'hls'}],text:k=>k,onEvent:()=>{}});
 bounded.play();await Promise.resolve();assert.equal(probes,0,'Normal playback has no diagnostic downloads');bounded.video.fire('error');await Promise.resolve();assert.equal(probes,0,'Recovering playback has no diagnostic downloads');bounded.video.fire('error');await Promise.resolve();assert.equal(probes,1);bounded.play();bounded.video.fire('error');await Promise.resolve();assert.equal(probes,1,'Repeated failure has only one comparison per player');bounded.destroy();delete ctx.clubProbeVideo;
 console.log('OK diagnostic samples only after final failure, once per player');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Native HLS may report an indefinite duration before its VOD playlist arrives.
// A zero-time callback in that interval must not erase the saved resume point.
const lateDurationTrace=[];
const lateDuration=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],position:1744,text:k=>k,onEvent:()=>{},onDiagnostic:e=>lateDurationTrace.push(e)});
lateDuration.video.duration=Infinity;lateDuration.video.readyState=2;lateDuration.play();
lateDuration.video.fire('loadedmetadata');lateDuration.video.currentTime=0;lateDuration.video.fire('timeupdate');
assert.equal(lateDuration.position,1744,'Indefinite metadata cannot erase the saved position');
lateDuration.video.duration=2400;lateDuration.video.fire('durationchange');
assert.equal(lateDuration.video.currentTime,1744,'Late VOD duration applies the original resume position');
assert(!lateDurationTrace.some(e=>e.event==='frame'||e.event==='recovered'),'Seeking alone is not a frame');
lateDuration.video.currentTime=1745;lateDuration.video.fire('timeupdate');assert(lateDurationTrace.some(e=>e.event==='frame'));
lateDuration.destroy();
console.log('OK late native duration preserves resume point and requires actual progress');
const lateFallback=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],position:1744,text:k=>k,onEvent:()=>{}});
lateFallback.video.duration=Infinity;lateFallback.video.readyState=2;lateFallback.play();lateFallback.video.fire('loadedmetadata');
lateFallback.video.currentTime=1;lateFallback.video.fire('timeupdate');lateFallback.video.fire('error');
assert.equal(lateFallback.position,1744,'A failed source must not replace the pending resume with its startup time');
lateFallback.video.currentTime=0;lateFallback.video.fire('seeking');assert.equal(lateFallback.position,1744);
lateFallback.video.duration=2400;lateFallback.video.fire('loadedmetadata');assert.equal(lateFallback.video.currentTime,1744);
lateFallback.video.fire('timeupdate');assert(!lateFallback.diagFrame,'Restoring the timestamp does not prove a decoded frame');
lateFallback.video.currentTime=1745;lateFallback.video.fire('timeupdate');assert(lateFallback.diagFrame);lateFallback.destroy();
console.log('OK pending resume survives failure, reset seek, and reserve selection');

// Alternative player appears during a stall and disappears on actual progress.
setImmediate(()=>{
let alternatives=0;
const alt=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/video',type:'mp4'}],text:k=>k,onEvent:()=>{},onAlternative:()=>alternatives++,stallMs:20000});
assert(alt.alternative.hidden);alt.play();advance(10000);assert(!alt.alternative.hidden);alt.alternative.onclick();assert.equal(alternatives,1);
alt.video.readyState=4;alt.video.currentTime=3;alt.video.fire('timeupdate');assert(alt.alternative.hidden);alt.destroy();
console.log('OK alternative player offered on stall, removed on progress');
});

// A partially decoded startup can expose a tiny timestamp without ever playing.
// Replacing it must start naturally, not issue another seek near zero on iOS.
const startSeek=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{}});
startSeek.video.currentTime=.08;startSeek.switchSource(false);
assert.equal(startSeek.position,0);assert.equal(startSeek.resumePending,false);
let startupSeeks=0;Object.defineProperty(startSeek.video,'currentTime',{get:()=>0,set:()=>{startupSeeks++;},configurable:true});
startSeek.video.fire('loadedmetadata');startSeek.video.fire('durationchange');startSeek.video.fire('canplay');
assert.equal(startupSeeks,0);startSeek.destroy();
console.log('OK replacement of subsecond startup avoids redundant native seek');

// Android can stop advancing with media buffered and no native error event.
setImmediate(()=>{
 const canPlay=Element.prototype.canPlayType;
 Element.prototype.canPlayType=()=> 'probably';
 ctx.navigator={userAgent:'Android Telegram'};
 function stalled(extra={}){
  const trace=[];
  const p=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{},onDiagnostic:e=>trace.push(e)});
  const v=p.video;v.readyState=4;v.networkState=2;
  p.play();v.fire('playing');v.currentTime=12;v.fire('timeupdate');
  v.buffered={length:1,start:()=>0,end:()=>24};
  Object.assign(v,extra);v.fire('waiting');
  return {p,v,trace};
 }
 let {p,v,trace}=stalled();
 advance(4000);
 assert.equal(p.engine,'hls','Buffered native Android stall must try another decoder');
 assert.equal(p.index,0,'Decoder fallback must retain the source');
 assert.equal(p.position,12);assert.strictEqual(p.video,v);
 assert(!trace.some(e=>e.event==='recovered'),'Switching engine is not recovery');
 v.fire('loadedmetadata');assert.equal(v.currentTime,12);
 v.fire('playing');assert(!trace.some(e=>e.event==='recovered'));
 v.currentTime=13;v.fire('timeupdate');assert(trace.some(e=>e.event==='recovered'));
 p.action('pause');advance(30000);assert(!p.wantsPlay);
 p.play();v.fire('waiting');advance(4000);
 assert.equal(trace.filter(e=>e.reason==='buffered_native_to_hls').length,1,'Decoder recovery must not loop');
 p.destroy();
 for(const extra of [{seeking:true},{buffered:{length:0}},{paused:true}]){
  ({p}=stalled(extra));advance(4000);assert(!p.forceHls);p.destroy();
 }
 ({p}=stalled());ctx.document.hidden=true;ctx.document.fire('visibilitychange');advance(30000);assert(!p.forceHls);p.destroy();ctx.document.hidden=false;
 ctx.navigator={userAgent:'iPhone'};
 ({p}=stalled());advance(4000);assert(!p.forceHls);p.destroy();
 ctx.navigator={userAgent:'Android'};
 const supported=Hls.isSupported;Hls.isSupported=()=>false;
 ({p}=stalled());advance(4000);assert(!p.forceHls);p.destroy();Hls.isSupported=supported;
 Element.prototype.canPlayType=canPlay;delete ctx.navigator;
 console.log('OK bounded Android buffered-stall decoder recovery, position, pause, seek, background, iOS and unsupported guards');
});

// A source reset queues pause after the replacement listeners are installed.
// Native loaders can still be paused while their new play promise is pending.
const transferTrace=[];
const transfer=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/video',type:'mp4'},{url:'https://b.test/video',type:'mp4'}],text:k=>k,onEvent:()=>{},onDiagnostic:e=>transferTrace.push(e)});
transfer.play();transfer.video.duration=2000;transfer.video.readyState=4;transfer.video.fire('playing');transfer.video.currentTime=1188;transfer.video.fire('timeupdate');
transfer.video.play=()=>Promise.resolve(); // Replacement load has not started yet.
transfer.video.readyState=0;transfer.video.error={code:2};transfer.video.fire('error');transfer.video.error=null;
transfer.video.paused=true;transfer.video.fire('pause');
assert(transfer.wantsPlay,'A queued reset pause must not cancel source recovery');
assert(timers.size>0,'A pending source transfer must retain a bounded watchdog');
transfer.video.play=Element.prototype.play;transfer.video.fire('loadedmetadata');transfer.video.fire('canplay');
assert.equal(transfer.video.currentTime,1188);assert(!transfer.video.paused,'Resume pending play when the new source is ready');
transfer.video.readyState=4;transfer.video.fire('playing');transfer.video.currentTime=1190;transfer.video.fire('timeupdate');
assert(transferTrace.some(e=>e.event==='recovered'));
transfer.video.pause();assert(!transfer.wantsPlay,'Native user pause after playback still stops recovery');
transfer.play();transfer.switchSource(true);transfer.action('pause');transfer.video.fire('canplay');assert(!transfer.wantsPlay,'Explicit pause during transfer must not restart');
transfer.destroy();
console.log('OK queued reset pause preserves transfer, resume position and watchdog; explicit/native user pause preserved');

// Real incident pattern: saved timestamp, data already buffered, decoder still seeking.
setImmediate(()=>{
for(const native of [true,false]){
 const originalCanPlay=Element.prototype.canPlayType;Element.prototype.canPlayType=()=>native?'probably':'';
 const p=new ctx.ClubFilmPlayer(new Element('div'),{position:203,sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{}});
 p.video.duration=1000;p.video.readyState=1;p.video.networkState=2;p.video.buffered={length:1,start:()=>200,end:()=>231};p.video.fire('loadedmetadata');p.video.seeking=true;p.video.fire('seeking');p.play();
 advance(4000);assert.equal(p.index,0,'Do not discard buffered resume at four seconds');advance(4000);assert.equal(p.index,0,'Allow bounded decoder seek with downloaded data');
 p.video.seeking=false;p.video.readyState=4;p.video.currentTime=204;p.video.fire('timeupdate');assert.equal(p.index,0);assert(p.diagFrame);p.destroy();Element.prototype.canPlayType=originalCanPlay;
}
console.log('OK native and MSE buffered resume survives old four-second cutoff');

});
setImmediate(()=>{
 const canPlay=Element.prototype.canPlayType;Element.prototype.canPlayType=()=> 'probably';
 for(const pause of [false,true]){
  const p=new ctx.ClubFilmPlayer(new Element('div'),{position:203,sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{}});
  p.video.duration=1000;p.video.readyState=1;p.video.networkState=2;p.video.buffered={length:1,start:()=>200,end:()=>231};p.video.fire('loadedmetadata');p.video.seeking=true;p.video.fire('seeking');p.play();
  advance(8000);assert.equal(p.index,0);if(pause)p.action('pause');advance(12000);assert.equal(p.index,pause?0:1);assert.equal(p.position,203);assert(!p.diagFrame);p.destroy();
 }
 Element.prototype.canPlayType=canPlay;
 console.log('OK buffered seek is capped at20s, never claims recovery, explicit pause cancels it');
});

// Windows and Android WebViews can report native HLS and never deliver metadata on either host.
setImmediate(async()=>{
 const canPlay=Element.prototype.canPlayType,supported=Hls.isSupported;
 Element.prototype.canPlayType=()=> 'probably';
 const sources=['primary','reserve'].map(host=>({url:'https://'+host+'.test/master',type:'hls'}));
 const create=extra=>{
  const p=new ctx.ClubFilmPlayer(new Element('div'),{sources,nativeStartupRecovery:true,text:k=>k,onEvent:()=>{},...extra});
  Object.assign(p.video,{readyState:0,networkState:2});
  p.play();return p;
 };
 try{
  const log=[],p=create({onDiagnostic:e=>log.push(e)}),video=p.video;
  advance(3999);assert.equal(p.index,0);assert(!p.hls);
  advance(1);assert.equal(p.index,1);assert.equal(p.engine,'hls');assert.equal(p.hls.url,sources[1].url);
  assert.strictEqual(video,p.video);assert(p.wantsPlay);assert(p.retry.hidden);
  assert.equal(log.filter(e=>e.reason==='native_to_hls').length,1);
  assert(!log.some(e=>e.event==='recovered'));
  video.readyState=4;video.currentTime=1;video.fire('timeupdate');
  assert(log.some(e=>e.event==='recovered'));p.destroy();
  for(const [opts,media] of [[{nativeStartupRecovery:false},{}],[{position:12},{}],[{},{seeking:true}],[{},{readyState:1}],[{},{networkState:1}],[{sources:sources.map(s=>({...s,type:'mp4'}))},{}]]){
   const guarded=create(opts);Object.assign(guarded.video,media);advance(8000);
   assert(!guarded.forceHls);guarded.destroy();
  }
  const paused=create();paused.action('pause');advance(8000);assert.equal(paused.index,0);paused.destroy();
  Hls.isSupported=()=>false;
  const native=create();advance(4000);assert.equal(native.index,1);assert.equal(native.engine,'native');native.destroy();
 }finally{Element.prototype.canPlayType=canPlay;Hls.isSupported=supported;}
 const results=[new Error('offline'),{status:'start_bot',url:'https://t.me/example'},{status:'queued',url:'https://t.me/example'}];
 const retry=create({onBotFallback:async()=>{const r=results.shift();if(r instanceof Error)throw r;return r;}});
 for(const label of ['film.bot_watch','film.bot_watch','mp.bot_chat']){
  const pending=retry.botFallback.onclick();assert(retry.botFallback.disabled);await pending;
  assert.equal(retry.botFallback.textContent,label);assert(!retry.botFallback.disabled);
 }
 retry.retry.onclick();assert(!retry.panel.hidden);retry.other.onclick();assert(retry.panel.hidden);retry.destroy();
 console.log('OK native Windows HLS startup fallback, guarded playback and reusable bot action');
});
const filmPage=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const startupFlag=filmPage.match(/nativeStartupRecovery:([^,]+),/)[1];
for(const [ua,expected] of [['Android 14',true],['Windows NT 10.0',true],['iPhone',false],['Macintosh',false]]){
 assert.equal(vm.runInNewContext(startupFlag,{navigator:{userAgent:ua},windowsStartupRecovery:ua.includes('Windows NT')}),expected);
}

// Replay an Android cold resume and a stalled low-rendition mirror independently.
setImmediate(async()=>{
 const native=Element.prototype.canPlayType, ua=ctx.navigator;
 const sources=['primary','reserve'].map(h=>({type:'hls',url:'https://'+h+'.test/master',lowUrl:'https://'+h+'.test/360'}));
 const create=()=>new ctx.ClubFilmPlayer(new Element('div'),{sources,position:1168,text:k=>k,onEvent:()=>{}});
 try{
  ctx.navigator={userAgent:'Android Telegram'};
  Element.prototype.canPlayType=()=> 'probably';
  for(const mode of ['cold','metadata','scrub','paused','ios']){
   ctx.navigator.userAgent=mode==='ios'?'iPhone':'Android Telegram';
   const p=create(),v=p.video;
   Object.assign(v,{duration:1890,networkState:2,readyState:0});p.play();
   if(mode==='metadata'||mode==='scrub'){
    v.readyState=1;v.fire('loadedmetadata');v.seeking=true;v.fire('seeking');
    if(mode==='scrub'){v.currentTime=1177;v.fire('seeking');}
   }
   if(mode==='paused')p.action('pause');
   advance(8000);
   if(mode==='metadata'||mode==='cold'){
    assert.equal(p.index,1);assert.equal(p.engine,'hls');assert.equal(p.hls.config.startPosition,1168);
   }else assert(!p.forceHls,mode);
   p.destroy();
  }
  Element.prototype.canPlayType=native;
  for(const outcome of ['ok','no-timeout','stale','manual','metadata','no-frame','recovered']){
   const p=create();p.setQuality('360');p.play();
   const v=p.video;v.duration=1890;v.fire('loadedmetadata');v.readyState=2;v.fire('playing');
   if(outcome!=='no-frame'){v.currentTime=1168.2;v.fire('timeupdate');}
   if(outcome!=='no-timeout')p.hls.listeners.error(null,{details:'fragLoadTimeOut'});
   advance(8000);assert.equal(p.index,1);v.readyState=outcome==='metadata'?1:0;
   if(outcome==='manual')p.switchSource(true,true);
   advance(outcome==='stale'?14000:8000);
   if(outcome==='ok'||outcome==='recovered'){
    assert.equal(p.index,0);assert.equal(p.hls.url,sources[0].lowUrl);
    assert.equal(p.hls.config.startPosition,1168.2);assert(!p.exhausted);
    if(outcome==='ok'){
     advance(8000);assert(p.exhausted,'only one extra load for a recent fragment timeout');
    }else{
     v.readyState=4;v.fire('loadedmetadata');v.currentTime=1169;v.fire('timeupdate');
     assert(p.diagFrame&&!p.failedSources.size&&p.retry.hidden);
    }
   }else if(outcome==='manual'){assert(!p.resumeRoute);}
   else assert(p.exhausted,outcome);
   p.destroy();
  }
  console.log('OK native saved seek, bounded 360p retry, interruption and stale timeout guards');
 }finally{Element.prototype.canPlayType=native;ctx.navigator=ua;}
});

// The public film manages its own failover. No technical panel for the viewer.
require('node:test').test('Film retry preserves position, ignores late bot replies and keeps the backup player available',async()=>{
 const code=fs.readFileSync(repo+'/film-player.js','utf8');
 assert(html.includes(code.trim()));
 let sent=0,reply,alternative=0;
 const faults=[];
 const scheduled=new Map();
 const sandbox={document:new Element('document'),Hls,
  setTimeout(fn,ms){scheduled.set(fn,ms);return fn},clearTimeout(fn){scheduled.delete(fn)}};
 sandbox.document.createElement=tag=>new Element(tag);
 vm.runInNewContext(code,sandbox);
 const simple=new sandbox.ClubFilmPlayer(new Element('div'),{
  simpleRecovery:true,position:23,text:k=>k,onEvent:()=>{},onFault:f=>faults.push(f),
  sources:['a','b'].map(h=>({url:'https://'+h+'.test/master',lowUrl:'https://'+h+'.test/360',type:'hls'})),
  onAlternative:()=>alternative++,onBotFallback:()=>{sent++;return new Promise(r=>reply=r)}
 });
 const fail=()=>simple.video.fire('error');
 fail();fail();
 assert(simple.exhausted&&!simple.start.hidden&&simple.retry.hidden&&simple.botFallback.hidden);
 assert.deepEqual(faults,[]);assert.deepEqual(simple.help.children,[simple.retry]);
 simple.start.onclick();assert(simple.wantsPlay&&!simple.exhausted);
 simple.video.fire('loadedmetadata');assert.equal(simple.video.currentTime,23);
 assert.equal(scheduled.get(simple.helpTimer),10000);simple.helpTimer();assert(!simple.retry.hidden);assert.equal(simple.retry.textContent,'film.try_again');
 simple.retry.onclick();assert.equal(alternative,1);
 for(let i=0;i<5&&!simple.exhausted;i++)fail();
 assert.equal(simple.quality,'360');assert(simple.exhausted&&simple.panel.hidden);
 assert.equal(simple.notice.textContent,'film.load_failed');assert(!simple.botFallback.hidden);
 assert.equal(sent,0);
 const wait=simple.botFallback.onclick();await simple.botFallback.onclick();assert.equal(sent,1);
 simple.retry.onclick();simple.video.fire('loadedmetadata');simple.video.fire('playing');
 assert.equal(simple.video.currentTime,23);assert(simple.wantsPlay&&!simple.exhausted);
 reply({message:'Old response',status:'queued'});await wait;
 assert.equal(simple.notice.textContent,'');assert(simple.botFallback.hidden&&simple.retry.hidden);
 simple.destroy();
});

// A living mini player resumes in place. A destroyed player must load the saved time.
const closeScope={filmNativeDispose(){closeScope.disposed=true},filmSeekDone:true,filmMsgCount:8,
 filmPosSavedAt:123,videoWatchWhich:'funnel',videoWatchTimer:1,stopVideoHeartbeat(){closeScope.videoWatchTimer=null},
 clearTimeout(){},funnelAfterTimer:0,filmBootTimer:0,filmPlayStartedAt:null,document:{getElementById(){return null}},
 funnelVeil(){},msRelease(){}};
vm.runInNewContext(html.slice(html.indexOf('function filmHardStop(){'),html.indexOf('function showFunnelScreen(){'))+';filmHardStop()',closeScope);
assert(closeScope.disposed && !closeScope.filmSeekDone && !closeScope.videoWatchTimer);
assert.equal(closeScope.filmMsgCount,0);
const restore={filmSeekDone:false,filmPosSavedAt:0,filmLastPos:0.1,localStorage:{getItem(){return '85'},setItem(k,v){restore.saved=v}},
 filmPositionKey:()=>'movie',filmReloadState:()=>null,filmSendAction(cmd){restore.command=cmd},track(){},guestRouteRender(){}};
vm.runInNewContext(html.slice(html.indexOf('function filmSavePos(){'),html.indexOf('/* ⚠️ МЕДИА-ЭКСКЛЮЗИВНОСТЬ:',html.indexOf('function filmSavePos(){')))+';filmMaybeResume({time:0.1,duration:190});filmSavePos()',restore);
assert.equal(restore.command,'seek');assert.equal(restore.saved,undefined);
const hiddenFilm={style:{display:'none'},classList:{contains:()=>true}};
const widgetScope={document:{getElementById:()=>hiddenFilm},track(){},funnelPlayerReady:true,filmDone:false,
 filmChipReturn(){hiddenFilm.style.display='flex'},filmDockExpand(){throw Error('hidden player cannot expand in place')}};
vm.runInNewContext(html.slice(html.indexOf('function filmWidgetOpen(){'),html.indexOf('function openVideoPopup('))+';filmWidgetOpen()',widgetScope);
assert.equal(hiddenFilm.style.display,'flex');
