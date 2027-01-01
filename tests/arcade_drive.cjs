const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');

test('race assets, standalone authorization and one radio player per frame',()=>{
 const app=read('index.html'),shell=read('arcades/drive/index.html');
 const rev=app.match(/drive:\{title:'Я уже не работаю',date:'05.01',rev:(\d+)/)[1];
 assert(shell.includes('authorizeDrive?.(window)'));
 const scripts=[...shell.matchAll(/src="(\w+\.js)\?rev=(\d+)"/g)];
 assert.equal(scripts.length,5);
 const js=scripts.map(([,name,v])=>{assert.equal(v,rev);return read('arcades/drive/'+name)}).join('\n');
 new vm.Script(js);
 assert.equal(js.match(/new Audio\(/g).length,1);
 assert(!/firstRide|[?&]ride=/.test(js));
 assert(!/[\p{Extended_Pictographic}\uFE0F\u20E3\p{Regional_Indicator}]/u.test(js+shell+read('arcades/drive/style.css')));
 assert(js.includes("bestKey='best'"));
 for(const f of ['bay','city','rain','amalfi','vegas','moscow','coast']){
  assert(fs.statSync(require('node:path').join(__dirname,'../arcades/drive/'+f+'.mp3')).size>50000)
 }
});
test('a rotated phone cannot draw an uninitialized Plan scene or advance until measured',()=>{
 const code=read('arcades/plan/start.js');
 const ctx=vm.createContext({assert});
 vm.runInContext(code.slice(0,code.indexOf('async function boot()'))+`
 let visible=false,H=0,g=null,W=360,state='menu',last=0,t=0,painted=0,scene=false,reduced=false,steps=0;
 const field={getBoundingClientRect:()=>visible?{width:360,height:600}:{width:0,height:0}};
 function clamp(n,a,b){return Math.max(a,Math.min(n,b))}
 const document={hidden:false};
 function requestAnimationFrame(){}
 function prepareScene(){scene=true}
 function step(){steps++}
 function paint(){assert(scene);painted++}
 measure();frame(100);assert.equal(painted,0);assert.equal(steps,0);
 visible=true;measure();frame(160);assert.equal(painted,2);assert.equal(steps,1);
 visible=false;measure();frame(230);assert.equal(steps,1);
 visible=true;measure();frame(300);assert.equal(steps,2);
 `,ctx)
});
test('an expired or mismatched authorization never redirects a nested frame to the app',()=>{
 for(const id of ['plan','wolf','rodeo','tower','drive']){
  const code=[...read('arcades/'+id+'/index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('authorize'));
  for(const direct of [true,false]){
   let broken=0,redirected='';
   const box={document:{querySelector:()=>({}),body:{}},location:{replace:u=>redirected=u},parent:{ClubArcades:{broken:()=>broken++}}};
   box.window=direct?box.parent:{};
   vm.runInNewContext(code,box);
   assert.equal(broken,direct?0:1,id);
   assert.equal(redirected,direct?'../../?startapp=gs_'+id:'',id)
  }
 }
});
