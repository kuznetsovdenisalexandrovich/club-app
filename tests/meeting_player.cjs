const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.resolve(__dirname,'..');
class El {
 constructor(tag){this.tagName=tag;this.style={};this.children=[];this.listeners={};this.paused=true;this.currentTime=0;this.duration=5131;}
 append(...items){this.children.push(...items);for(const x of items)x.parentNode=this;}replaceChildren(...items){this.children=[];this.append(...items);}
 prepend(item){this.children.unshift(item);item.parentNode=this;}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);}
 setAttribute(){} removeAttribute(){}load(){}canPlayType(){return 'probably';}
 addEventListener(k,f){(this.listeners[k]||=[]).push(f);}removeEventListener(k,f){this.listeners[k]=(this.listeners[k]||[]).filter(x=>x!==f);}fire(k){for(const f of this.listeners[k]||[])f();}
 play(){this.paused=false;this.fire('play');return Promise.resolve();}pause(){this.paused=true;this.fire('pause');}
}
const doc=new El('document');doc.body=new El('body');doc.createElement=t=>new El(t);doc.getElementById=id=>{function walk(x){if(x.id===id)return x;for(const c of x.children){const r=walk(c);if(r)return r;}}return walk(doc.body);};
const ctx={document:doc,console,setTimeout:()=>1,clearTimeout:()=>{},API_URL:'https://api.test',t:x=>x,filmEngineReady:async()=>{},filmDiagnostics:()=>()=>{},refreshFilmSources:async()=>[],apiRequest:async url=>url.includes('/meetings/')?{state:'recording',title:'Practice'}:{sources:[{url:'https://storage.test/master.m3u8',type:'hls'}],expires_in:14400}};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(root+'/film-player.js','utf8'),ctx);vm.runInContext(fs.readFileSync(root+'/meeting-recordings.js','utf8'),ctx);
(async()=>{
for(const [userAgent,expected] of [['iPhone',false],['Android 14',true]]){
 ctx.navigator={userAgent};
 await ctx.openMeetingRecording(29);
 const player=vm.runInContext('meetingPlayer',ctx);
 assert.strictEqual(player.options.nativeStartupRecovery,expected,userAgent);
 ctx.closeMeetingRecording();
}
// Some Windows WebViews claim native HLS but never decode a frame, or fail
// with MEDIA_ERR_SRC_NOT_SUPPORTED after playback has already progressed.
{
 const orig={filmEngineReady:ctx.filmEngineReady,apiRequest:ctx.apiRequest,filmDiagnostics:ctx.filmDiagnostics,setTimeout:ctx.setTimeout,clearTimeout:ctx.clearTimeout};
 const warm=[],trace=[],timeouts=new Map();
 let counter=0;
 ctx.setTimeout=(fn,ms)=>{timeouts.set(++counter,{fn,ms});return counter;};
 ctx.clearTimeout=id=>timeouts.delete(id);
 ctx.navigator={userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'};
 ctx.MediaSource=class {};
 ctx.filmEngineReady=force=>{if(force){warm.push(true);return new Promise(()=>{});}return Promise.resolve();};
 ctx.filmDiagnostics=()=>e=>trace.push(e);
 const sources=['primary','reserve'].map(name=>({type:'hls',url:'https://'+name+'.test/recording.m3u8'}));
 ctx.apiRequest=async url=>url.includes('/meetings/')?{state:'recording',title:'Practice'}:{sources,expires_in:14400};
 const open=async()=>{await ctx.openMeetingRecording(31);return vm.runInContext('meetingPlayer',ctx);};
 const stall=p=>{Object.assign(p.video,{networkState:2,readyState:0});p.play();const timer=timeouts.get(p.timer);assert(timer.ms<=4000);timer.fn();};
 const cold=await open();
 assert.equal(warm.length,1,'Windows meeting must prepare its alternative without blocking the native player');
 assert.equal(cold.engine,'native');
 ctx.Hls=class {
  static Events={ERROR:'error',MANIFEST_PARSED:'manifest'};
  static isSupported(){return true;}
  constructor(opts){this.config=opts;}on(){}loadSource(url){this.url=url;}attachMedia(){}destroy(){}
 };
 stall(cold);assert.equal(cold.index,1);assert.equal(cold.engine,'hls');assert.equal(cold.hls.url,sources[1].url);
 assert(!trace.some(e=>e.event==='recovered'));ctx.closeMeetingRecording();
 trace.length=0;
 const running=await open(),v=running.video;
 running.play();v.fire('playing');v.currentTime=140.75;v.fire('timeupdate');
 v.error={code:4};v.fire('error');
 assert.equal(running.engine,'hls');assert.equal(running.hls.config.startPosition,140.75);
 assert.equal(running.hls.url,sources[0].url);assert.equal(running.video,v);assert(running.wantsPlay);
 assert.equal(trace.filter(e=>e.reason==='native_to_hls').length,1);
 assert(!trace.some(e=>e.event==='recovered'));
 v.error=null;v.fire('loadedmetadata');v.currentTime=142;v.fire('timeupdate');
 assert(trace.some(e=>e.event==='recovered'));ctx.closeMeetingRecording();
 // Windows can signal playing at HAVE_METADATA while a restored seek never
 // completes. The first watchdog should use the existing mirror with HLS.js.
 ctx.ClubMaterialHistory={get:()=>({position:141}),media(){}};
 const saved=async(manual=false)=>{
  trace.length=0;
  const p=await open(),v=p.video;
  p.play();v.networkState=2;v.readyState=1;v.seeking=true;
  v.fire('loadedmetadata');v.fire('playing');v.fire('seeking');v.fire('waiting');
  if(manual){v.currentTime=180;v.fire('seeking');}
  assert.equal(p.started,true);assert(!p.diagFrame);assert.equal(p.seekLoading,manual);
  assert(!trace.some(e=>e.event==='recovered'));
  const check=timeouts.get(p.timer);assert(check.ms<=8000);check.fn();
  return p;
 };
 const resumed=await saved();
 assert.equal(resumed.index,1);assert.equal(resumed.engine,'hls');
 assert.equal(resumed.hls.config.startPosition,141);
 assert.equal(resumed.hls.url,sources[1].url);
 assert(!trace.some(e=>e.event==='recovered'));
 resumed.video.fire('loadedmetadata');resumed.video.seeking=false;
 resumed.video.readyState=3;resumed.video.currentTime=142;resumed.video.fire('timeupdate');
 assert.equal(trace.filter(e=>e.event==='recovered').length,1);
 ctx.closeMeetingRecording();
 const scrub=await saved(true);
 assert.equal(scrub.engine,'native');assert.equal(scrub.position,180);ctx.closeMeetingRecording();
 const hls=ctx.Hls;
 ctx.Hls={isSupported:()=>false};
 const unsupported=await saved();assert.equal(unsupported.engine,'native');
 assert(trace.some(e=>e.reason==='decoder_unsupported'));ctx.closeMeetingRecording();
 delete ctx.Hls;
 sources.forEach(s=>s.lowUrl=s.url+'?quality=low');
 let requests=0;
 ctx.filmEngineReady=async force=>{
  if(!force)return;
  if(++requests===1)throw Error('Video engine timeout');
  await Promise.resolve();ctx.Hls=hls;
 };
 const late=await saved();
 assert.equal(requests,2);assert.equal(late.engine,'native');
 assert(trace.some(e=>e.reason==='decoder_timeout'));
 late.video.fire('loadedmetadata');late.video.fire('seeking');late.video.fire('waiting');
 late.video.error={code:4};late.video.fire('error');
 assert.equal(late.engine,'hls');assert.equal(late.hls.config.startPosition,141);
 assert.equal(requests,2);ctx.closeMeetingRecording();
 delete ctx.Hls;
 requests=0;
 ctx.filmEngineReady=async force=>{if(force){requests++;throw Error('offline');}};
 const failed=await saved();assert.equal(failed.engine,'native');
 for(let i=0;i<3;i++){failed.video.error={code:4};failed.video.fire('error');}
 assert.equal(requests,2);assert(failed.exhausted);
 assert(!trace.some(e=>e.event==='recovered'));ctx.closeMeetingRecording();
 delete ctx.MediaSource;
 const noMse=await saved();assert.equal(noMse.engine,'native');
 assert(trace.some(e=>e.reason==='decoder_no_mse'));assert.equal(requests,2);
 ctx.closeMeetingRecording();ctx.MediaSource=class {};
 delete ctx.ClubMaterialHistory;
 sources.forEach(s=>delete s.lowUrl);
 console.log('PASS Windows saved seek, misleading playing event, manual seek, unsupported MSE and bounded decoder warmup retry');
 delete ctx.Hls;
 ctx.filmEngineReady=async force=>{if(force)throw Error('offline')};
 const offline=await open();stall(offline);
 assert.equal(offline.index,1);assert.equal(offline.engine,'native');
 ctx.closeMeetingRecording();delete ctx.MediaSource;
 const old=await open();assert(!old.options.nativeStartupRecovery);ctx.closeMeetingRecording();
 Object.assign(ctx,orig);ctx.navigator={userAgent:'Android 14'};
 console.log('PASS Windows meeting startup, code 4, saved position and fallback without hls.js');
}
let pauses=0,filmPauses=0;
ctx.plPause=()=>pauses++;
ctx.filmPipPause=()=>filmPauses++;
await ctx.openMeetingRecording(29);const p=vm.runInContext('meetingPlayer',ctx);assert(p,'Real player mounted');p.video.fire('loadedmetadata');p.play();
assert.equal(pauses,0);assert.equal(filmPauses,0);
p.video.fire('playing');
assert.equal(pauses,1);assert.equal(filmPauses,1);
ctx.pauseMeetingPlayback();assert(p.video.paused);assert(!p.wantsPlay);
p.play();p.video.fire('playing');p.video.currentTime=12;p.video.fire('timeupdate');p.action('pause');p.setQuality('360');ctx.closeMeetingRecording();assert(p.destroyed);assert(!doc.getElementById('meeting-recording'));console.log('PASS recording opens real player: metadata, play, progress, pause, quality and teardown');
let release,mediaRequests=0;
ctx.filmEngineReady=()=>new Promise(resolve=>{release=resolve;});
ctx.apiRequest=async url=>{if(url.includes('/meetings/'))return {state:'recording',title:'Practice'};mediaRequests++;return {sources:[]};};
const pending=ctx.openMeetingRecording(30);
while(!release)await Promise.resolve();
ctx.closeMeetingRecording();release();await pending;
assert.equal(mediaRequests,0,'Closing before engine readiness must not request a private media manifest');
assert(!doc.getElementById('meeting-recording'));
console.log('PASS close while engine loads prevents a late media request');})().catch(e=>{console.error(e);process.exitCode=1;});
