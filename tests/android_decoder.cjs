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
const ctx={Hls,document:Object.assign(new Element('document'),{hidden:false,createElement:t=>new Element(t)}),setTimeout:(fn,ms)=>{timers.set(++timerId,{fn,at:now+ms});return timerId;},clearTimeout:id=>timers.delete(id),globalThis:null};ctx.globalThis=ctx;
vm.runInNewContext(fs.readFileSync(repo+'/film-player.js','utf8'),ctx);
// Android's native decoder can reject an otherwise available HLS stream mid-VOD.
{
 const original=Element.prototype.canPlayType;const existingTimers=new Set(timers.keys());
 Element.prototype.canPlayType=()=> 'probably';ctx.navigator={userAgent:'Android'};
 const trace=[];
 const p=new ctx.ClubFilmPlayer(new Element('div'),{sources:[{url:'https://a.test/master',lowUrl:'https://a.test/360',type:'hls'},{url:'https://b.test/master',lowUrl:'https://b.test/360',type:'hls'}],text:k=>k,onEvent:()=>{},onDiagnostic:e=>trace.push(e)});
 assert.equal(p.engine,'native');p.play();p.video.duration=3000;p.video.readyState=4;p.video.currentTime=1609;p.video.fire('timeupdate');
 p.video.error={code:4};p.video.fire('error');
 assert.equal(p.engine,'hls');assert.equal(p.index,0);assert.equal(p.position,1609);
 p.video.currentTime=0;p.video.fire('loadedmetadata');assert.equal(p.video.currentTime,1609);
 assert(!trace.some(e=>e.event==='recovered'),'Decoder installation is not recovery');
 p.video.error=null;p.video.currentTime=1610;p.video.fire('timeupdate');assert(trace.some(e=>e.event==='recovered'));
 for(let n=0;n<4;n++)p.hls.listeners.error(null,{fatal:true,details:'mediaError'});
 assert(p.exhausted);assert.equal(trace.filter(e=>e.reason==='native_to_hls').length,1);
 p.destroy();assert([...timers.keys()].every(id=>existingTimers.has(id)));Element.prototype.canPlayType=original;delete ctx.navigator;
 console.log('OK Android decoder fallback preserves position, requires progress, exhausts without retry loops');
}

(async()=>{
 const html=fs.readFileSync(repo+'/index.html','utf8');
 const source=html.slice(html.indexOf('let filmEnginePromise=null;'),html.indexOf('\nfunction filmEdition()'));
 let script,resolveTimer;
 const context={Promise,navigator:{userAgent:'Android'},document:{createElement:tag=>tag==='video'?{canPlayType:()=> 'probably'}:{remove(){}},head:{appendChild:s=>script=s}},setTimeout:fn=>{resolveTimer=fn;return 1;},clearTimeout(){}};context.window=context;
 vm.createContext(context);vm.runInContext(source,context);
 await context.filmEngineReady();assert(script,'Android alternate decoder is preloaded');
 resolveTimer();await Promise.resolve(); // Failure remains optional for native playback.
 script=null;context.navigator.userAgent='iPhone';await context.filmEngineReady();assert.equal(script,null);
 console.log('OK optional Android decoder preload never delays native playback');
})().catch(e=>{console.error(e);process.exitCode=1;});
{
 const original=Element.prototype.canPlayType;Element.prototype.canPlayType=()=> 'probably';
 ctx.navigator={userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'};
 const trace=[],url='https://mirror.test/media/meeting-hls/id/master.m3u8?signature=fixture';
 const p=new ctx.ClubFilmPlayer(new Element('div'),{desktopDecoderRecovery:true,sources:[{url,type:'hls'}],text:k=>k,onEvent:()=>{},onDiagnostic:e=>trace.push(e)});
 p.play();p.video.duration=6500;p.video.readyState=4;p.video.currentTime=5520;p.video.fire('timeupdate');
 p.video.error={code:4};p.video.fire('error');
 assert.equal(p.engine,'hls');assert.equal(p.hls.url,url);assert.equal(p.position,5520);
 p.video.currentTime=0;p.video.fire('loadedmetadata');assert.equal(p.video.currentTime,5520);
 assert(!trace.some(e=>e.event==='recovered'));
 p.video.error=null;p.video.currentTime=5521;p.video.fire('timeupdate');
 assert(trace.some(e=>e.event==='recovered'));p.destroy();Element.prototype.canPlayType=original;delete ctx.navigator;
 console.log('OK desktop media error 4 keeps the protected source and 5520s position');
}

{
 const original=Element.prototype.canPlayType;
 Element.prototype.canPlayType=()=> 'probably';ctx.navigator={userAgent:'Android'};
 for(const mode of ['play','pause','close','timeout']){
  const p=new ctx.ClubFilmPlayer(new Element('div'),{
   nativeStartupRecovery:true,sources:['a','b'].map(h=>({url:'https://'+h+'.test/index',type:'hls',lowUrl:'https://'+h+'.test/360'})),
   text:k=>k,onEvent:()=>{}});
  const v=p.video;
  p.play();v.readyState=0;v.networkState=2;
  advance(4000);assert.equal(p.engine,'hls');assert.equal(p.index,1);
  assert(v.paused&&p.wantsPlay,'do not play the empty Android element before HLS attach');
  const ready=p.hls.listeners.manifest;
  v.fire('pause'); // queued by reset of the old source
  if(mode==='close')p.destroy();
  if(mode==='pause')p.action('pause');
  if(mode==='timeout'){advance(8000);assert.equal(p.quality,'360');}
  const before=v.paused;ready();
  if(mode==='play')assert(!v.paused);
  else assert.equal(v.paused,before);
  p.destroy();
 }
 Element.prototype.canPlayType=original;
}

// A background seek on a paused film must not spend any fallback attempts.
// A paused media element on its own is insufficient evidence of user pause.
{
 const original=Element.prototype.canPlayType;Element.prototype.canPlayType=()=> 'probably';
 ctx.navigator={userAgent:'Android'};
 for(const mode of ['resume','timeout','destroy','visible','active','no_mse','other','controls','refresh']){
  const trace=[],faults=[];
  const p=new ctx.ClubFilmPlayer(new Element('div'),{
   simpleRecovery:mode!=='other',nativeStartupRecovery:true,
   sources:['a','b'].map(h=>({url:'https://'+h+'.test/index',type:'hls'})),
   text:k=>k,onEvent:()=>{},onFault:k=>faults.push(k),onDiagnostic:e=>trace.push(e)});
  const v=p.video;
  p.play();v.readyState=4;v.duration=1892;v.fire('playing');v.currentTime=4;v.fire('timeupdate');
  if(mode==='active')v.paused=true;else p.action('pause');
  v.seeking=true;v.readyState=1;
  for(const time of [924,1233]){v.currentTime=time;v.fire('seeking');}
  ctx.document.hidden=mode!=='visible';ctx.document.fire('visibilitychange');
  v.error={code:4};v.fire('error');
  if(['visible','active','other'].includes(mode)){
   assert.equal(p.engine,'hls',mode);assert(trace.some(e=>e.event==='error'));p.destroy();ctx.document.hidden=false;continue;
  }
  v.fire('error');advance(173300);
  assert.equal(trace.filter(e=>e.reason==='paused_native_error'&&e.media===4&&!e.visible).length,1);
  assert(!trace.some(e=>['error','hls_error','unavailable','stall'].includes(e.event)));
  assert.equal(p.engine,'native');assert.equal(p.position,1233);assert.equal(p.failedSources.size,0);
  assert(!p.wantsPlay&&!p.timer&&!p.hls&&!faults.length);
  if(mode==='destroy')p.destroy();
  ctx.document.hidden=false;ctx.document.fire('visibilitychange');advance(5000);
  assert(v.paused&&!p.wantsPlay&&!p.hls);
  if(mode==='destroy'){p.play();assert(!p.hls);continue;}
  assert(!p.start.hidden&&!p.start.disabled);
  if(mode==='no_mse')ctx.Hls=null;
  if(mode==='refresh'){
   p.sourcesExpireAt=0;p.options.refreshSources=()=>{};p.refreshSources=()=>{p.refreshed=true};
  }
  if(mode==='controls')v.play();else p.start.onclick();
  if(mode==='no_mse'){assert.equal(p.index,1);ctx.Hls=Hls;p.destroy();continue;}
  if(mode==='refresh'){assert(p.refreshed);p.destroy();continue;}
  assert.equal(p.engine,'hls');assert.equal(p.hls.config.startPosition,1233);
  assert(p.wantsPlay);assert.equal(p.index,0);assert(!p.deferredNativeError);
  v.error=null;v.currentTime=0;v.seeking=false;
  if(mode==='timeout'){
   advance(8000);assert.equal(p.index,1);assert.equal(p.hls.config.startPosition,1233);
  }
  v.fire('loadedmetadata');assert.equal(v.currentTime,1233);
  v.readyState=4;v.currentTime=1234;v.fire('timeupdate');assert(p.diagFrame);
  p.destroy();
 }
 Element.prototype.canPlayType=original;delete ctx.navigator;
 console.log('OK paused background HLS seek, resume, timeout, controls, close and active error');
}
