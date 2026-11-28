const fs=require('fs'),vm=require('vm'),assert=require('assert');let now=100000,id=0,timers=new Map();
function advance(ms){const end=now+ms;while(true){const pending=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!pending)break;now=pending[1].at;timers.delete(pending[0]);pending[1].f();}now=end;}
class E{constructor(){this.listeners={};this.paused=true;this.currentTime=0;this.duration=100;this.readyState=0;this.networkState=0;}setAttribute(){}removeAttribute(){}append(){}prepend(){}replaceChildren(){}remove(){}canPlayType(){return 'probably'}load(){this.readyState=0;this.networkState=0;}addEventListener(n,f){(this.listeners[n]||=[]).push(f)}removeEventListener(n,f){this.listeners[n]=(this.listeners[n]||[]).filter(x=>x!==f)}fire(n){for(const f of this.listeners[n]||[])f()}play(){this.paused=false;this.fire('play');return Promise.resolve()}pause(){this.paused=true}}
const c={Date:{now:()=>now},document:Object.assign(new E(),{hidden:false,createElement:()=>new E()}),setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id},clearTimeout:id=>timers.delete(id)};c.window=c;
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../film-player.js'),'utf8'),c);

function player(extra={}){return new c.ClubFilmPlayer(new E(),{sources:[{url:'https://a.test/master',lowUrl:'https://a.test/360',type:'hls'},{url:'https://b.test/master',lowUrl:'https://b.test/360',type:'hls'}],text:k=>k,onEvent:()=>{},...extra});}


function recovered(p,time){p.video.duration=1900;p.video.fire('loadedmetadata');p.video.readyState=4;p.video.seeking=false;p.video.fire('playing');p.video.currentTime=time;p.video.fire('timeupdate');}
const p=player({adaptiveRecovery:true});p.play();recovered(p,202);
advance(4000);assert.equal(p.index,1);assert.equal(p.quality,'auto');recovered(p,213);
advance(8000);assert.equal(p.quality,'360','Repeated recovered stalls must stop immediately returning to high bandwidth');
assert.equal(p.position,213);assert.equal(p.video.src,'https://a.test/360');
recovered(p,214);assert.equal(p.quality,'360');p.video.currentTime=462;p.video.seeking=true;p.video.fire('seeking');
advance(3000);p.video.seeking=false;p.video.readyState=4;p.video.currentTime=463;p.video.fire('timeupdate');assert.equal(p.position,463);
p.action('pause');advance(60000);assert(!p.wantsPlay);p.setQuality('auto');assert.equal(p.quality,'auto');assert(!p.wantsPlay);assert.equal(p.position,463);p.destroy();
// Exercise the actual film opt-in, including stalls separated by several minutes.
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const filmOptions=html.match(/filmNative = new ClubFilmPlayer\(slot, \{([\s\S]*?)sources:/)[1];
assert(/adaptiveRecovery:\s*true/.test(filmOptions),'Film must enable bounded recovery');
const film=player({adaptiveRecovery:true});film.play();recovered(film,28);
advance(4000);assert.equal(film.quality,'auto');recovered(film,29);
// Playback advances for four minutes, retaining the recent-stall history.
for(let i=0;i<240;i++){advance(1000);recovered(film,30+i);}
recovered(film,298);advance(8000);
assert.equal(film.quality,'360');assert.equal(film.position,298);
assert.equal(film.video.src,'https://a.test/360');
recovered(film,299);assert.equal(film.position,299);film.destroy();
const optOut=player({adaptiveRecovery:false});optOut.play();recovered(optOut,202);advance(4000);recovered(optOut,213);advance(8000);assert.equal(optOut.quality,'auto');optOut.destroy();
const spaced=player({adaptiveRecovery:true});spaced.play();recovered(spaced,202);advance(4000);recovered(spaced,213);spaced.action('pause');spaced.video.fire('pause');advance(300001);spaced.play();advance(8000);assert.equal(spaced.quality,'auto','Unrelated old stalls do not force low quality');spaced.destroy();
console.log('PASS repeated native stalls, saved position, seek, explicit pause/quality, film recovery and opt-out policy');

// Default policy must cover call sites that do not pass an opt-in.
for(const type of ['hls','mp4']){
 const d=player({sources:[{url:'https://a.test/high',lowUrl:'https://a.test/low',type},{url:'https://b.test/high',lowUrl:'https://b.test/low',type}]});
 d.play();recovered(d,100);advance(4000);recovered(d,110);advance(8000);
 assert.equal(d.quality,'360',type+' default recovery');assert.equal(d.position,110);assert.equal(d.video.src,'https://a.test/low');
 recovered(d,111);d.destroy();
}
// Missing low rendition and audio are not eligible for the new policy.
for(const kind of ['no-low','audio']){
 const sources=['a','b'].map(host=>({url:'https://'+host+'.test/high',type:kind==='audio'?'audio':'hls',...(kind==='audio'?{lowUrl:'https://'+host+'.test/audio'}:{})}));
 const d=player({sources});d.play();recovered(d,100);advance(4000);recovered(d,110);advance(8000);assert.equal(d.quality,'auto',kind);d.destroy();
}
// Healthy playback must not be lowered, and HLS.js keeps its own ABR policy.
const healthy=player();healthy.play();recovered(healthy,1);
for(let i=0;i<600;i++){advance(1000);recovered(healthy,i+2);}
assert.equal(healthy.quality,'auto');healthy.destroy();
const mse=player();mse.play();recovered(mse,100);mse.engine='hls';mse.failure('progress_timeout');mse.failure('progress_timeout');assert.equal(mse.quality,'auto');mse.destroy();
const inline=html.match(/<script data-club-bundle="film-player.js">([\s\S]*?)<\/script>/)[1];
assert.equal(inline,fs.readFileSync(require('path').join(__dirname,'../film-player.js'),'utf8'),'Published inline player must match source');
console.log('PASS default HLS/MP4 recovery, no-low/audio/MSE exclusions, healthy playback, inline parity');
