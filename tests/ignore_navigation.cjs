const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const ui=read('ignore-game-ui.js');
const part=(first,last)=>{
 const a=ui.indexOf(first),b=ui.indexOf(last,a+first.length);
 assert(a>=0&&b>a);return ui.slice(a,b);
};
test('messenger code matches the shipped bundle',()=>assert(read('index.html').includes(ui.trim())));
test('expanded clip, video and hint take one Back each, leaving the party intact',()=>{
 const steps=[];
 let expanded=true;
 const dialog={open:true},button={focus(){}};
 const c={active:true,$:id=>id==='dialog'?dialog:{querySelector:()=>button},root:{},
  video:{wrapper:{classList:{contains:()=>expanded},querySelector:()=>button},
   removeFullscreen:{close(){expanded=false;steps.push('shrink')}}},
  showVideo:()=>steps.push('video'),closeDialog:()=>{steps.push('close');dialog.open=false}};
 vm.runInNewContext(part('let videoParent=null','function closeDialog()'),c);
 c.openNestedVideo(()=>steps.push('hint'));
 assert(c.dialogBack());assert.deepEqual(steps,['video','shrink']);
 assert(c.dialogBack());assert.deepEqual(steps,['video','shrink','hint']);
 assert(c.dialogBack());assert.equal(c.dialogBack(),false);
 assert.deepEqual(steps,['video','shrink','hint','close']);
});
for(const failed of [false,true])test('late hint '+(failed?'error':'reply')+' cannot change the next turn',async()=>{
 const controls={},status={textContent:'new turn'};
 const c={active:true,busy:false,run:1,state:{id:1,turns:[]},$:()=>status,
  el(tag){return controls[tag]={isConnected:true,append(){},setAttribute(){}}},
  ignoreApi:async()=>{if(failed)throw Error('offline');return {turns:[{n:1,notes:[{text:'old'}]}]}},
  noteCard(){throw Error('unexpected render')}};
 vm.runInNewContext(part('const hintError=','function silentClient('),c);
 c.appendHint({append(){}},{n:1,notes:[{opened:false}]});
 const opening=controls.button.onclick();c.run++;await opening;
 assert.equal(status.textContent,'new turn');
 assert.equal(controls.button.disabled,true);
});
test('replay cancels old card before start, single flight and failure preserves current state',async()=>{
 const calls=[],status={scrollHeight:240,clientHeight:100,scrollTop:140,scrollTo(opts){this.scrollTop=opts.top}},reply={value:'draft'};
 const c={active:true,busy:false,run:1,state:{id:1},$:id=>id==='reply'?reply:status,
   cancelGameShare:k=>calls.push(k),setBusy:on=>c.busy=on,closeDialog(){},
   ignoreApi:async action=>{calls.push(action);throw Error('unavailable')}};
 vm.runInNewContext(part('async function ignoreStart()','async function ignoreSubmit('),c);
 await Promise.all([c.ignoreStart(),c.ignoreStart()]);
 assert.deepEqual(calls,['ai','start']);assert.equal(c.state.id,1);
 assert.equal(c.busy,false);assert.equal(status.scrollTop,240);assert.equal(reply.value,'draft');assert.match(status.textContent,/партию/);
});
