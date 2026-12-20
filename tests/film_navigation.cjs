const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const src=html.slice(html.indexOf('function appBackLayer(){'),html.indexOf('// Some popups already manage their own focus'));
function fixture(){
 const calls=[];
 const toggle={offsetWidth:44,click(){calls.push('collapse')},focus(){calls.push('retry')}};
 const surface={expanded:false,classList:{contains:()=>surface.expanded},querySelector:()=>({focus:()=>calls.push('focus')})};
 const panel={hidden:true};
 const film={id:'funnel-screen',offsetWidth:320,classList:{contains:()=>film.pip},
  querySelector:q=>q.startsWith('#funnel-film-slot')?surface:q.includes('panel')?(!panel.hidden&&panel):toggle};
 const bonus={id:'bonus-video-overlay',offsetWidth:320,offsetHeight:320,querySelector:()=>null,getAttribute:()=>null};
 const document={querySelectorAll:q=>q.startsWith('[id]')&&bonus.open?[bonus]:[],getElementById:id=>id===film.id?film:null};
 const player={panel,wrapper:surface,retry:toggle,removeFullscreen:{close(){calls.push('exit');surface.expanded=false;document.fullscreenElement=null}}};
 const ctx={document,window:{},getComputedStyle:()=>({zIndex:'250'}),filmNative:player,bonusNativePlayer:player,
  funnelMinimize:()=>calls.push('minimize'),closeBonusVideo:()=>calls.push('close')};
 const layer=vm.runInNewContext(src+';appBackLayer',ctx);
 return {layer,film,surface,panel,calls,document,bonus};
}
test('Film Back exits full screen before options and minimization. PiP releases Back',()=>{
 const {layer,film,surface,panel,calls,document}=fixture();
 panel.hidden=false;surface.expanded=true;layer().dismiss();
 document.fullscreenElement=surface;layer().dismiss();
 layer().dismiss();panel.hidden=true;layer().dismiss();
 assert.deepEqual(calls,['exit','focus','exit','focus','collapse','retry','minimize']);
 film.pip=true;assert.equal(layer(),null);
});
test('Bonus Back closes the video only after fullscreen and options',()=>{
 const {layer,film,surface,panel,calls,bonus}=fixture();
 film.offsetWidth=0;bonus.open=true;panel.hidden=false;surface.expanded=true;
 layer().dismiss();assert.equal(panel.hidden,false);
 layer().dismiss();assert.equal(panel.hidden,true);
 layer().dismiss();assert.deepEqual(calls,['exit','focus','retry','close']);
});
