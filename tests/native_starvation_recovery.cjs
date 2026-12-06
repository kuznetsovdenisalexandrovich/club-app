const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
function scenario(ua='Android Telegram',supported=true){
 let now=100000,id=0,timers=new Map();const trace=[];
 const advance=ms=>{const end=now+ms;while(true){const p=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!p)break;now=p[1].at;timers.delete(p[0]);p[1].f();}now=end;};
 class E{constructor(){this.listeners={};this.paused=true;this.seeking=false;this.currentTime=0;this.duration=1890;this.readyState=0;this.networkState=0;this.buffered={length:0};}setAttribute(){}removeAttribute(){}append(){}prepend(){}replaceChildren(){}remove(){}canPlayType(){return 'probably'}load(){this.readyState=0;this.networkState=2;}addEventListener(n,f){(this.listeners[n]||=[]).push(f)}removeEventListener(n,f){this.listeners[n]=(this.listeners[n]||[]).filter(x=>x!==f)}fire(n){for(const f of this.listeners[n]||[])f()}play(){this.paused=false;this.fire('play');return Promise.resolve()}pause(){this.paused=true}}
 class Hls{static isSupported(){return supported}static Events={ERROR:'error',MANIFEST_PARSED:'manifest'};constructor(config){this.config=config;this.handlers={}}on(n,f){this.handlers[n]=f}loadSource(u){this.url=u}attachMedia(v){this.video=v}destroy(){}}
 const c={Hls,navigator:{userAgent:ua},Date:{now:()=>now},document:Object.assign(new E(),{hidden:false,createElement:()=>new E()}),setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id},clearTimeout:id=>timers.delete(id)};c.window=c;
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../film-player.js'),'utf8'),c);
 const p=new c.ClubFilmPlayer(new E(),{sources:[{url:'https://a.test/master',lowUrl:'https://a.test/360',type:'hls'},{url:'https://b.test/master',lowUrl:'https://b.test/360',type:'hls'}],text:k=>k,onEvent:()=>{},onDiagnostic:e=>trace.push(e)});
 p.play();p.video.readyState=4;p.video.fire('playing');p.video.currentTime=172;p.video.fire('timeupdate');p.video.readyState=2;p.video.fire('waiting');
 return {p,c,advance,trace,timers};
}
{
 const {p,advance,trace}=scenario();const v=p.video;
 advance(4000);assert.equal(p.index,1);assert.equal(p.engine,'native');
 advance(20000);
 assert.equal(p.quality,'360');assert.equal(p.engine,'hls','After both native transports stall, low-quality recovery must not reuse the failed native pipeline');
 assert.equal(p.hls.config.startPosition,172,'Recovery loads the needed segment instead of downloading the beginning');
 assert.equal(p.position,172);assert.strictEqual(p.video,v);
 assert(!trace.some(e=>e.event==='recovered'));
 v.fire('loadedmetadata');v.fire('playing');v.seeking=true;v.fire('seeking');advance(1000);assert(!trace.some(e=>e.event==='recovered'));
 v.seeking=false;v.readyState=4;v.currentTime=174;v.fire('timeupdate');assert(trace.some(e=>e.event==='recovered'));
 p.action('pause');assert(!p.wantsPlay);p.destroy();
}
for(const [ua,supported] of [['iPhone',true],['Android',false]]){
 const {p,advance}=scenario(ua,supported);advance(24000);assert.equal(p.engine,'native');p.destroy();
}
{
 const {p,advance,timers}=scenario();advance(24000);advance(8000);assert.equal(p.index,1);assert.equal(p.engine,'hls');advance(19999);assert(!p.exhausted);advance(1);assert(p.exhausted);assert.equal(timers.size,0);p.destroy();
}
console.log('PASS Android starvation switches once to HLS at saved position; real progress required; iOS/unsupported unchanged; pause and total exhaustion bounded');
