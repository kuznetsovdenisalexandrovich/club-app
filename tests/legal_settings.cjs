const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync(__dirname+'/../legal-center.js','utf8');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
function settings(){
 const requests=[],renders=[];
 const c={run:0,state:null,modal:null,mode:'settings',busy:false,declined:false,legalChecking:false,
  legalClose(){c.run++;c.modal=null},legalShowModal(){c.modal={}},legalRender:options=>renders.push(options),
  filmSyncFlight:null,filmClearChoice(){},label:key=>key,legalPurposes:()=>['data','ads'],
  legalRequest(body){return new Promise((resolve,reject)=>requests.push({body,resolve,reject}))}};
 c.window=c;
 vm.runInNewContext(js.slice(js.indexOf('function legalSaved('),js.indexOf('function legalAcceptFilm('))+
   js.slice(js.indexOf('function applySettings('),js.indexOf('// Data-only gate.')),c);
 return {c,requests,renders};
}
test('Telegram cancels settings without changing the profile or selecting a choice',()=>{
 const events=[];
 const dialog={matches:s=>s==='dialog.legal-settings',dispatchEvent:e=>events.push(e.type)};
 const document={getElementById:()=>null,querySelectorAll:s=>s==='dialog[open]'?[dialog]:[]};
 const back=vm.runInNewContext(html.slice(html.indexOf('function appBackLayer(){'),html.indexOf('function appSyncNavigation(){'))+'appBackLayer',{document,Event});
 assert.equal(back().el,dialog);back().dismiss();assert.deepEqual(events,['cancel']);
});
test('late read cannot overwrite reopened settings',async()=>{
 const {c,requests}=settings();
 const first=c.legalOpen();c.legalClose();const next=c.legalOpen();
 requests[1].resolve({can_receive:false});await next;
 requests[0].resolve({can_receive:true});await first;
 assert.equal(c.state.can_receive,false);
});
test('reopen waits for submitted choice, reads once, never repeats a write',async()=>{
 const {c,requests}=settings();
 c.state={can_receive:false,marketing_materials:true,version:'v1',data:true,ads:false};
 const write=c.legalSaveChoice('ads',true);
 await c.legalSaveChoice('ads',true);
 c.legalClose();
 const open=c.legalOpen();
 assert.equal(requests.length,1);
 assert.deepEqual({...requests[0].body},{purpose:'ads',enabled:true,version:'v1'});
 requests[0].resolve({can_receive:true});await write;await Promise.resolve();
 assert.equal(c.state,null);
 assert.equal(requests.length,2);
 assert.equal(requests[1].body,undefined);
 requests[1].resolve({can_receive:true});await open;
 assert.equal(c.state.can_receive,true);
});
test('unconfirmed write offers a read, not success, a stale choice or a raw error',async()=>{
 for(const malformed of [true,false]){
  const {c,requests,renders}=settings();c.state={can_receive:true,mailing_version:'m1'};
  const write=c.legalSaveChoice('data',false);
  assert.deepEqual({...requests[0].body},{purpose:'mailing_bundle',enabled:false,version:'m1'});
  if(malformed)requests[0].resolve({});else requests[0].reject(Error('private_debug'));
  await write;
  assert.equal(c.state,null);
  assert.equal(renders.at(-1).retry,true);assert.doesNotMatch(renders.at(-1).message,/private_debug|saved/);
  const retry=c.legalOpen();assert.equal(requests[1].body,undefined);
  requests[1].resolve({can_receive:false});await retry;
  assert.equal(c.state.can_receive,false);
 }
});
