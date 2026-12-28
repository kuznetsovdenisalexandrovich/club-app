const fs=require('fs'),vm=require('vm'),assert=require('assert');let now=100000,id=0,timers=new Map();
function advance(ms){const end=now+ms;while(true){const pending=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!pending)break;now=pending[1].at;timers.delete(pending[0]);pending[1].f();}now=end;}
class E{constructor(){this.listeners={};this.paused=true;this.currentTime=0;this.duration=100;this.readyState=0;this.networkState=0;}setAttribute(){}removeAttribute(){}append(){}prepend(){}replaceChildren(){}remove(){}canPlayType(){return 'probably'}load(){this.readyState=0;this.networkState=0;}addEventListener(n,f){(this.listeners[n]||=[]).push(f)}removeEventListener(n,f){this.listeners[n]=(this.listeners[n]||[]).filter(x=>x!==f)}fire(n){for(const f of this.listeners[n]||[])f()}play(){this.paused=false;this.fire('play');return Promise.resolve()}pause(){this.paused=true}}
const c={Date:{now:()=>now},document:Object.assign(new E(),{hidden:false,createElement:()=>new E()}),setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id},clearTimeout:id=>timers.delete(id)};c.window=c;
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../film-player.js'),'utf8'),c);

function player(extra={}){return new c.ClubFilmPlayer(new E(),{sources:[{url:'https://a.test/master',type:'hls'},{url:'https://b.test/master',type:'hls'}],text:k=>k,onEvent:()=>{},...extra});}
const p=player();p.play();p.video.networkState=2;p.video.readyState=1;
advance(4000);assert.equal(p.index,0,'Metadata arrived: do not discard the first source at four seconds');
advance(800);p.video.readyState=3;p.video.currentTime=.5;p.video.fire('timeupdate');assert(p.diagFrame);assert.equal(p.index,0);p.destroy();
const stuck=player();stuck.play();stuck.video.networkState=2;stuck.video.readyState=1;advance(7999);assert.equal(stuck.index,0);advance(1);assert.equal(stuck.index,1,'Grace must end at eight seconds');stuck.destroy();
const empty=player();empty.play();empty.video.networkState=2;advance(4000);assert.equal(empty.index,1,'No metadata: keep fast fallback');empty.destroy();
const resume=player({position:454});resume.play();resume.video.networkState=2;resume.video.readyState=1;advance(7999);assert.equal(resume.index,0);advance(1);assert.equal(resume.index,1);assert.equal(resume.position,454);resume.destroy();
const explicit=player({stallMs:3000});explicit.play();explicit.video.networkState=2;explicit.video.readyState=1;advance(3000);assert.equal(explicit.index,1);explicit.destroy();
const paused=player();paused.play();paused.video.networkState=2;paused.video.readyState=1;advance(4000);paused.action('pause');advance(10000);assert.equal(paused.index,0);assert.equal(timers.size,0);paused.destroy();
console.log('PASS bounded first-frame grace, no-metadata fallback, resume, explicit deadline and pause');

// iOS HLS can expose a fractional media timestamp before the first timeupdate,
// and emit playing immediately before the watchdog for the original load.
c.navigator={userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'};
function startup(extra={}){
 const log=[],p=player({onDiagnostic:e=>log.push(e),...extra}),v=p.video;
 p.play();v.networkState=2;
 return {p,v,log};
}
{
 const {p,v,log}=startup();
 v.readyState=2;v.currentTime=.008;v.webkitDecodedFrameCount=8;
 advance(4000);assert.equal(p.index,0,'retain first fragment despite fractional timestamp');
 assert(!p.diagFrame);advance(900);v.currentTime=.15;v.fire('timeupdate');
 assert.equal(log.filter(e=>e.event==='frame').length,1);assert(!log.some(e=>e.event==='error'));p.destroy();
}
for(const reserve of [false,true]){
 const {p,v,log}=startup();
 if(reserve){advance(4000);assert.equal(p.index,1);v.networkState=2;}
 advance(reserve?6343:3859);v.readyState=4;
 v.buffered={length:1,start:()=>0,end:()=>4.876};v.fire('playing');
 advance(reserve?1657:141);
 assert.equal(p.index,+reserve);assert.equal(p.quality,'auto');assert(!p.diagFrame);
 assert(!log.some(e=>e.event==='recovered'));
 advance(reserve?250:1300);v.currentTime=.25;v.fire('timeupdate');
 assert(p.diagFrame);assert(log.some(e=>e.event===(reserve?'recovered':'frame')));
 assert.equal(log.filter(e=>e.reason==='progress_timeout').length,+reserve);
 v.fire('waiting');advance(reserve?8000:4000);assert.notEqual(p.index,+reserve);
 p.destroy();
}
{
 const {p,v}=startup();advance(3859);v.readyState=4;v.fire('playing');
 for(let i=0;i<4;i++){advance(600);v.fire('playing');}
 advance(99);assert.equal(p.index,0);advance(1);assert.equal(p.index,1,'playing cannot indefinitely postpone failover');
 advance(3641);assert(!p.retry.hidden,'help still due at ten seconds');p.destroy();
}
for(const mode of ['pause','close','hidden','media_error','override','android']){
 c.navigator.userAgent=mode==='android'?'Android':'iPhone';
 const {p,v}=startup(mode==='override'?{stallMs:4000}:{});
 advance(3860);v.readyState=4;v.fire('playing');
 if(mode==='media_error'){v.error={code:2};v.fire('error');assert.equal(p.index,1);}
 else if(mode==='android'||mode==='override'){advance(140);assert.equal(p.index,1);}
 else{
  advance(140);assert.equal(p.index,0);
  if(mode==='pause')p.action('pause');
  if(mode==='close')p.destroy();
  if(mode==='hidden'){c.document.hidden=true;c.document.fire('visibilitychange');}
  advance(12000);assert.equal(p.index,0);c.document.hidden=false;
 }
 p.destroy();assert.equal(timers.size,0);
}
{
 // macOS replay: playing arrived during the metadata grace period. Re-arming
 // at that point used to run an expired four-second timer immediately.
 c.navigator.userAgent='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
 const {p,v,log}=startup();
 v.readyState=1;advance(4000);advance(972);
 v.readyState=4;v.fire('playing');advance(7);
 assert.equal(p.index,0);assert(!p.diagFrame);
 advance(410);v.currentTime=.35;v.fire('timeupdate');
 assert(p.diagFrame);assert(!log.some(e=>e.event==='error'));p.destroy();
}
