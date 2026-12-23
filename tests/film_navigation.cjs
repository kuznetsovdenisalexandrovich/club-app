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
test('The fallback iframe exits its own fullscreen before minimizing',()=>{
 const {layer,surface,calls}=fixture();
 surface.expanded=true;
 surface.clubRemoveFullscreen={close(){calls.push('frame');surface.expanded=false}};
 layer().dismiss();
 layer().dismiss();
 assert.deepEqual(calls,['frame','focus','minimize']);
});
test('Fallback video keeps its poster and fullscreen separate from both recovery actions',()=>{
 const code=html.slice(html.indexOf('function startBoomstreamFilm('),html.indexOf('let funnelAfterTimer ='));
 function node(name){
   return {name,children:[],style:{},classList:{add(){}},
     appendChild(child){this.children.push(child)},
     replaceChildren(...children){this.children=children},
     querySelector(){return this.children[0]?.children[0]},
     addEventListener(name,fn){this[name]=fn}};
 }
 const slot=node('slot'),cover=node('cover');
 let hides=0,timeout;
 const ctx={document:{createElement:node,getElementById:id=>id==='funnel-film-slot'?slot:cover},
   window:{ensureClubFilmConsent:true},ensureClubFilmConsent:()=>true,t:k=>k,
   filmDiagnostics:()=>()=>{},BOOMSTREAM_ORIGIN:'https://example.test',FUNNEL_FILM_CODE:'test',
   filmBootTimer:null,filmBootHide:()=>hides++,clearTimeout(){},setTimeout(fn,ms){timeout={fn,ms}},
   addClubVideoFullscreen:target=>target.appendChild(node('expand')),
   addFilmReloadButton:e=>e.appendChild(node('reload')),addVideoBotFallback:e=>e.appendChild(node('bot')),
   filmTakeMediaSession(){}};
 vm.runInNewContext(code+';startBoomstreamFilm();startBoomstreamFilm()',ctx);
 assert.deepEqual(slot.children.map(n=>n.name),['div','reload','bot']);
 const [frame]=slot.children;
 assert.deepEqual(frame.children.map(n=>n.name),['iframe','div','expand']);
 const [iframe,poster]=frame.children;
 poster.isConnected=true;
 iframe.load();
 assert.equal(hides,1);
 assert.equal(ctx.filmLegacyFrame,false);
 assert(timeout.ms<=3000);
 poster.isConnected=false;
 timeout.fn();assert.equal(hides,1);
});
test('A late launch route respects a minimized guest film and still routes members',async()=>{
 const code=html.slice(html.indexOf('function routeFromUrl(){'),html.indexOf('function deeplinkUrl('));
 let pip=false,opened=0,dispatch,ready;
 const profile=new Promise(resolve=>{ready=resolve});
 const ctx={appStartParam:()=>'film_ig_film',isFinanceEntry:()=>false,isMember:false,
  DEEPLINKS:{film:{guests:true,go:()=>opened++}},rememberEntrySource(){},
  document:{getElementById:id=>id==='app-shell'?{style:{display:'flex'}}:{classList:{contains:c=>pip&&c==='pip-mode'}}},
  waitProfile:()=>profile,setTimeout:fn=>{dispatch=fn}};
 vm.runInNewContext(code,ctx);
 assert.equal(ctx.routeFromUrl(),true);
 const pending=dispatch();
 pip=true;ready();await pending;
 assert.equal(opened,0);
 ctx.isMember=true;ctx.routeFromUrl();await dispatch();assert.equal(opened,1);
 ctx.isMember=false;pip=false;ctx.routeFromUrl();await dispatch();assert.equal(opened,2);
});
