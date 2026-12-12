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
Element.prototype.canPlayType=()=> 'probably';
function run(mode){
 const trace=[];ctx.Hls=mode==='native'?undefined:Hls;
 const p=new ctx.ClubFilmPlayer(new Element('div'),{burstRecovery:async()=>{},sources:[0,1].map(n=>({type:'hls',url:'https://test/'+n,lowUrl:'https://test/'+n+'/low'})),text:k=>k,onEvent:()=>{},onDiagnostic:e=>trace.push(e)});
 const v=p.video;p.play();v.duration=1900;v.readyState=4;v.currentTime=364;v.fire('playing');v.fire('timeupdate');
 p.switchSource(false);v.fire('loadedmetadata');v.currentTime=583;v.fire('playing');v.fire('timeupdate');
 function fail(){v.error={code:4};v.fire('error');advance(30)}
 for(let i=0;i<4;i++)fail();
 assert(!p.exhausted);assert.equal(p.quality,'360');assert.equal(p.index,1);
 if(mode==='close')p.destroy();
 if(mode==='pause')p.action('pause');
 advance(1600);
 if(mode==='close'||mode==='pause'){assert(!p.hls);p.destroy();return}
 assert.equal(p.position,583);
 if(mode==='native'){fail();assert(p.exhausted)}
 else{
  assert.equal(p.engine,'hls');assert.equal(p.hls.config.startPosition,583);
  assert.equal(p.hls.url,'https://test/1/low');
  if(mode==='fail'){p.hls.listeners.error(null,{fatal:true,details:'networkError'});assert(p.exhausted)}
  else{v.fire('loadedmetadata');v.currentTime=584;v.fire('timeupdate');assert.equal(trace.at(-1).event,'recovered')}
 }
 p.destroy();
}
for(const mode of ['native','close','pause','fail','ok'])run(mode);
