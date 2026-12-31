const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('arcades/haptics.js','utf8');
function host(platform='ios',storage={}){
 const sent=[],handlers={},button={setAttribute(){},classList:{toggle(){}}},header={classList:button.classList};
 const feedback={selectionChanged:()=>sent.push('selection'),impactOccurred:k=>sent.push(k),notificationOccurred:k=>sent.push(k)};
 const ctx={
  window:null,location:{origin:'https://test.invalid'},frameElement:{isConnected:true},
  navigator:platform==='web'?{vibrate:n=>sent.push(n)}:{},
  document:{querySelector:()=>header,getElementById:()=>({after(){}}),createElement:k=>k==='button'?button:{},head:{append(){}},addEventListener(){}},
  localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},addEventListener:(k,fn)=>handlers[k]=fn,
  matchMedia:()=>({matches:true}),performance:{now:()=>1000},setTimeout:()=>0,clearTimeout(){}
 };
 ctx.window=ctx;
 ctx.parent={location:ctx.location,Telegram:{WebApp:{platform,isVersionAtLeast:()=>true,HapticFeedback:feedback}}};
 vm.runInNewContext(source,ctx);
 return {sent,button,handlers,feedback:h=>(ctx.ArcadeHaptics.pulse(h)),api:ctx.ArcadeHaptics}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('both arcades load the shared, optional haptic control and have local assets',()=>{
 for(const id of ['v1','plan']){
  const page=fs.readFileSync('arcades/'+id+'/index.html','utf8');
  assert.match(page,/<script async src="\.\.\/haptics\.js\?rev=\d+"/);
  for(const [,asset] of page.matchAll(/(?:src|href)="([^"?]+)/g))assert(fs.existsSync('arcades/'+id+'/'+asset),asset);
 }
 const dir='arcades/plan/';
 const code=fs.readdirSync(dir).filter(x=>/\.(js|css|html)$/.test(x)).map(f=>fs.readFileSync(dir+f,'utf8')).join('\n');
 assert.doesNotMatch(source+code,/[\p{Extended_Pictographic}\uFE0F\u20E3\p{Regional_Indicator}]/u);
 assert.match(code,/authorizePlan\?\.\(window\)/);
 assert.match(code,/if\(access\)boot\(\)/);
 assert(fs.statSync(dir+'midnight.mp3').size>1000);
});
test('Telegram gets one cue for the strongest event, never a queued cue after leaving',async()=>{
 const x=host();
 x.feedback('hit');x.feedback('win');x.feedback('land');await flush();
 assert.deepEqual(x.sent,['success']);
 x.api.stop();x.feedback('loss');x.handlers.pagehide();await flush();
 assert.deepEqual(x.sent,['success']);
 x.handlers.pageshow();x.feedback('hurt');await flush();
 assert.deepEqual(x.sent,['success','heavy'])
});
test('muting persists across both frames and does not rely on the music switch',async()=>{
 const data={};const x=host('ios',data);
 x.button.onclick();x.feedback('boss');await flush();assert.deepEqual(x.sent,[]);
 const y=host('android',data);assert.equal(y.api.status,'off');
 y.button.onclick();await flush();assert.deepEqual(y.sent,['selection']);
 assert.equal(host('ios',data).api.status,'on')
});
test('hide unsupported control and cancel a mobile browser vibration when hidden',async()=>{
 const x=host('safari');assert(x.button.hidden);assert.equal(x.api.status,'');
 const y=host('web');y.feedback('bonus');await flush();y.handlers.pagehide();
 assert.deepEqual(y.sent,[24,0])
});
