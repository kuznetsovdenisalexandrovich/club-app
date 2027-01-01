const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync(require('node:path').join(__dirname, '..', file), 'utf8');
function section(file, from, to) {
 const text = read(file);
 const start = text.indexOf(from), end = text.indexOf(to, start + from.length);
 assert(start >= 0 && end > start);
 return text.slice(start, end);
}

test('Arcades update both edges on a half turn without a viewport resize and detach on exit', () => {
 const layout = section('index.html', 'function bindGameLayout(', 'function mount(key,result,id)');
 const props = new Map(), events = [], callbacks = new Set();
 const box = {paddingTop:'44px', paddingBottom:'21px', paddingLeft:'47px', paddingRight:'0px'};
 const host = {isConnected:true};
 const observers = [];
 class Observer {
  constructor(fn) {this.fn = fn; observers.push(this)}
  observe(target) {this.target = target}
  disconnect() {this.target = null}
 }
 const viewport = {
  addEventListener(type, cb) {callbacks.add(type); this[type] = cb},
  removeEventListener(type, cb) {assert.equal(cb, this[type]); callbacks.delete(type)}
 };
 const app = {...viewport, visualViewport:viewport, ResizeObserver:Observer};
 const child = {
  document:{documentElement:{style:{
   setProperty:(key,val)=>props.set(key,val), getPropertyValue:key=>props.get(key)
  }}},
  Event, dispatchEvent:e=>events.push(e.type)
 };
 const bind = vm.runInNewContext(layout+'\nbindGameLayout', {
  document:{documentElement:{}}, window:app, MutationObserver:Observer, ResizeObserver:Observer,
  getComputedStyle:el=>{assert.equal(el,host);return box}
 });
 const stop = bind(child,host);
 assert.equal(props.get('--safeL'),'47px');
 assert.equal(props.get('--safeT'),'44px');
 assert.equal(props.get('--safeB'),'21px');
 Object.assign(box,{paddingLeft:'0px',paddingRight:'47px'});
 observers.forEach(o=>o.fn());
 app.resize();
 assert.equal(props.get('--safeL'),'0px');
 assert.equal(props.get('--safeR'),'47px');
 assert.deepEqual(events,['arcadeinsets','arcadeinsets']);
 stop();
 assert.equal(callbacks.size,0);
 assert(observers.every(o=>!o.target));
});

test('Wolf keeps both button banks and an undistorted LCD inside the playable rectangle', () => {
 const code = section('arcades/wolf/base.js','function fit(){','\nfit();');
 for(const [w,h,t,r,b,l] of [
  [390,844,92,0,34,0], [844,390,44,47,21,22], [844,390,44,22,21,47],
  [635,320,92,0,21,0], [768,1024,92,0,20,0], [1440,900,0,0,0,0], [2560,1080,0,0,0,0]
 ]){
  const box={width:w-l-r,height:h-t-b,left:l,top:t,bottom:h-b,right:w-r};
  const style={setProperty(k,v){this[k]=v}};
  const ctx={innerWidth:w,innerHeight:h,deck:{style},$:()=>({getBoundingClientRect:()=>box})};
  vm.runInNewContext(code+'\nfit()',ctx);
  const k=style['--scale'], d=k*style['--display-scale'];
  const long=Math.max(box.width,box.height),short=Math.min(box.width,box.height);
  assert.equal(style['--angle'],box.height>box.width?'90deg':'0deg');
  assert(Math.abs(parseFloat(style['--deck-width'])*k-long)<.01);
  assert(524*k<=short+.01);
  assert(440*d<=short+.01);
  assert(740*d+290*k<=long+.01);
  if(w===844)assert(720*d>490);
 }
});

test('Wolf Back closes the pause layer before leaving the game',()=>{
 const src=section('arcades/wolf/game.js','function arcadeBack()', 'function resumeInsights()')+
           section('arcades/wolf/game.js','function back()', 'function result(');
 const ctx={state:'run',pause(){ctx.state='pause'},resume(){ctx.state='run'}};
 vm.runInNewContext(src,ctx);
 assert(ctx.arcadeBack());assert.equal(ctx.state,'pause');
 assert(ctx.arcadeBack());assert.equal(ctx.state,'run');
 ctx.state='menu';assert.equal(ctx.arcadeBack(),false);
});
