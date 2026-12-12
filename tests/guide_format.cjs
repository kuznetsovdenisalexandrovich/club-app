const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
test('guide follows decoded dimensions, ignoring empty metadata and retired players',()=>{
 const handlers={},ratios=[];
 const card={style:{setProperty:(name,value)=>{assert.equal(name,'--guide-ratio');ratios.push(Number(value))}}};
 const video={addEventListener:(name,fn)=>handlers[name]=fn};
 const slot={closest:()=>card,contains:v=>v===video};
 const c={slot,video};
 vm.runInNewContext(html.slice(html.indexOf('function fitGuideVideo'),html.indexOf('async function videoPopupMount'))+';fitGuideVideo(slot,video)',c);
 video.videoWidth=720;video.videoHeight=1280;handlers.loadedmetadata();
 video.videoHeight=720;handlers.resize();
 video.videoWidth=1280;handlers.resize();
 slot.contains=()=>false;handlers.resize();
 assert.deepEqual(ratios,[9/16,1,16/9]);
});
