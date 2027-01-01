'use strict';
let fieldReady=false;
function measure(){
 fieldReady=false;
 const box=field.getBoundingClientRect();
 if(!box.width||!box.height)return;
 H=clamp(Math.round(W*box.height/box.width),430,1050);
 // Fixed canvas pixel budget, independent of the phone's devicePixelRatio.
 field.width=W;field.height=H;
 if(g){
  // Address bar and safe-area changes may resize the board in mid-air.
  g.h=H;
  if(g.y-g.cam>H-160)g.cam=g.y-H+160;
 }
 prepareScene(g?.level||1);
 fieldReady=true;
 paint();
}
function frame(now){
 requestAnimationFrame(frame);
 if(document.hidden||!fieldReady){last=0;return}
 if(state!=='menu'&&state!=='run'&&state!=='dying')return;
 const active=state==='dying'||(state==='run'&&!ready);
 const hz=active?60:reduced?8:30;
 if(last&&now-last<1000/hz-1)return;
 const dt=last?Math.min(.06,(now-last)/1000):0;
 last=now;
 t+=dt;
 step(dt);paint();
}
async function boot(){
 const load=name=>new Promise(resolve=>{
  const img=images[name]=new Image();
  img.onload=img.onerror=resolve;img.src='../v1/'+name+'.png';
 });
 const font=document.fonts.load('24px Tiny').catch(()=>{}).then(()=>{boardCache.clear()});
 await Promise.race([Promise.all([load('buddy'),load('coin'),font]),new Promise(r=>setTimeout(r,2400))]);
 updateBack();if(!restore())change('menu');
 measure();
 if(matchMedia('(pointer:fine)').matches)$('#hint').textContent='Мышь или стрелки · Прыжки автоматические';
 $('#start').disabled=false;
 if(typeof ResizeObserver==='function')new ResizeObserver(measure).observe(field);
 else window.addEventListener('resize',measure);
 requestAnimationFrame(frame);
 club.ready(window);
}
if(access)boot().catch(()=>club.broken(window));
