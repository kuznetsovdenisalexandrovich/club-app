const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(__dirname+'/../index.html','utf8');
function env(){
 const calls=[];
 const c={bonusResumeEpoch:0,bonusFocusKey:null,scope:'peer',bonusScope:()=>c.scope,
   loadBonuses:async()=>true,findBonus:()=>({items:[{key:'clip',media_edition:'one',locked:c.locked}]}),
   openBonusPopup:(...args)=>calls.push(args),playBonusVideo:(...args)=>calls.push(args),
   document:{querySelectorAll:()=>[]},showToast:k=>calls.push(k),t:k=>k};
 vm.createContext(c);
 vm.runInContext(html.slice(html.indexOf('async function resumeBonusVideo'),html.indexOf('function openBonusPopup')),c);
 return {c,calls};
}
test('resume opens only the requested item with one catalogue read',async()=>{
 const {c,calls}=env();await c.resumeBonusVideo('set:clip');
 assert.deepEqual(calls,[['set',false],['set','clip']]);
});
test('late answers cannot reopen a video after navigation or a change of viewer',async()=>{
 for(const change of [c=>c.bonusResumeEpoch++,c=>c.scope='other']){
  const {c,calls}=env(),pending=c.resumeBonusVideo('set:clip');change(c);await pending;
  assert.equal(calls.length,0);
 }
});
test('locked, missing and offline are distinct; only signed video can use cached metadata',async()=>{
 const {c,calls}=env();c.locked=true;await c.resumeBonusVideo('set:clip');
 assert.deepEqual(calls,[['set',false]]);
 c.loadBonuses=async()=>false;await assert.rejects(c.resumeBonusVideo('set:clip'));
 c.locked=false;await c.resumeBonusVideo('set:clip');assert.deepEqual(calls.at(-1),['set','clip']);
 c.findBonus=()=>null;await assert.rejects(c.resumeBonusVideo('set:clip'));
 c.loadBonuses=async()=>true;await c.resumeBonusVideo('set:clip');assert.equal(calls.at(-1),'bonus.resume_missing');
});
test('close snapshots the last playing frame without resurrecting ended or pending media',()=>{
 for(const skip of [{},{ended:true},{seeking:true},{readyState:0}]){
  const events=[];
  const c={bonusNativeGeneration:1,bonusNativeRequest:null,bonusNativePlayer:{started:true,video:{readyState:4,currentTime:583,...skip},emit(method){events.push([method,this.position])},destroy(){events.push('destroy')}}};
  vm.runInNewContext(html.slice(html.indexOf('function disposeBonusNative()'),html.indexOf('async function playNativeBonus'))+';disposeBonusNative()',c);
  assert.deepEqual(events,Object.keys(skip).length?['destroy']:[['pause',583],'destroy']);
 }
});
