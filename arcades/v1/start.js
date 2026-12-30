'use strict';
let notifyTimer;
function signal(text){
 const note=$('#notice');
 note.textContent=text;note.hidden=false;clearTimeout(notifyTimer);
 notifyTimer=setTimeout(()=>{note.hidden=true},4300);
}
function updateBack(){
 $('#back').hidden=$('#return').hidden=club.nativeBack();
}
$('#back').onclick=$('#return').onclick=()=>club.back();
updateBack();
function sizeBoard(){
 if(!field.clientWidth)return;
 const h=clamp(round(W*field.clientHeight/field.clientWidth),480,860);
 if(state==='menu'||state==='passed'||state==='lose'&&!ledger||state==='ended'||!shots)H=h;
 // Keep the simulation dimensions stable through rotation and Safari bar changes.
 const scale=matchMedia('(max-width: 760px)').matches?1.5:2;
 field.width=W*scale;field.height=round(H*scale);
 c.setTransform(scale,0,0,scale,0,0);c.imageSmoothingEnabled=false;
 if(state==='menu')buildSky();
 if(state==='bonus')positionLesson();
}
async function load(){
 await Promise.all(['buddy','sky-dark','sky-light','coin'].map(async name=>{
  const img=new Image();img.src=name+'.png';await img.decode();images[name]=img;
 }));
 await document.fonts.load('20px Tiny');
 sizeBoard();new ResizeObserver(()=>{if(!field.clientWidth)interruptGame();else sizeBoard()}).observe(field);
 action.disabled=false;resumeMatch();
 let last=0;
 function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden||!field.clientWidth)return;
  if(now-last<(state==='run'?15:state==='menu'&&!reduced.matches?49:99))return;
  const dt=clamp((now-last)/1000,0,.065);last=now;
  if(state!=='pause'&&state!=='bonus')t+=dt;
  sky();
  if(state==='menu')cover();else match(dt)
 }
 frame(performance.now()+100);
 club.ready(window);syncTrack()
}
load().catch(()=>club.broken(window));
