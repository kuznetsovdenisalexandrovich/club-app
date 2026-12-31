'use strict';
// Shared by all arcade frames. Optional and asynchronous, independent of sound and simulation.
(()=>{
 if(window.ArcadeHaptics)return;
 const header=document.querySelector('header'),anchor=document.getElementById('mute');
 if(!header||!anchor)return;
 const key='arcade1.haptics';
 let host=window;
 try{if(parent.location.origin===location.origin)host=parent}catch{}
 const button=document.createElement('button');
 button.type='button';button.id='haptics';button.hidden=true;
 button.innerHTML='<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><g><rect x="7.5" y="3" width="9" height="18" rx="1.5"/><path d="M4.5 7v10M1.5 9v6M19.5 7v10M22.5 9v6M11 18h2"/></g><path class="slash" d="M2 2l20 20" stroke-width="2.5"/></svg>';
 anchor.after(button);
 const style=document.createElement('style');
 style.textContent=[
  '#haptics svg{fill:none;color:var(--icon)}#haptics.off g{opacity:.52}#haptics:not(.off) path.slash{display:none}',
  'header.with-vibration{gap:12px;justify-content:space-between}header.with-vibration button{flex-shrink:0}',
  '@container(max-width:378px){header.with-vibration img{display:none}header.with-vibration #back:not([hidden])~strong{display:none}}',
  '@container(max-width:326px){header.with-vibration strong{font-size:15px}header.with-vibration #back:not([hidden]),header.with-vibration #back:not([hidden])~button:not(#leaders){width:39px}}',
  '@container(max-width:297px){header.with-vibration strong{display:none}}',
  '@container(max-width:287px){header.with-vibration #back:not([hidden])~#leaders{min-width:40px;padding-inline:5px}header.with-vibration #back:not([hidden]),header.with-vibration #back:not([hidden])~button:not(#leaders){width:36px}}'
 ].join('\n');
 document.head.append(style);
 let enabled=true,tg=null,web=false,timer=0,repeat=0,pending=null;
 let last=-Infinity,priority=0,lastBeat=-Infinity,inDanger=false,webUntil=0,asleep=document.hidden;
 try{enabled=localStorage.getItem(key)!=='off'}catch{}
 const supported=()=>!!(tg||web);
 function display(){
  const label=enabled?'Выключить вибрацию':'Включить вибрацию';
  button.title=label;button.setAttribute('aria-label',label);
  button.setAttribute('aria-pressed',String(enabled));button.classList.toggle('off',!enabled);
  button.hidden=!supported();header.classList.toggle('with-vibration',supported());
 }
 function detect(){
  tg=null;web=false;
  try{
   const sdk=host.Telegram?.WebApp;
   if(sdk&&['ios','android','android_x'].includes(sdk.platform)&&sdk.isVersionAtLeast?.('6.1')&&
      typeof sdk.HapticFeedback?.impactOccurred==='function')tg=sdk;
   web=!tg&&typeof navigator.vibrate==='function'&&
    (/Android/i.test(navigator.userAgent)||navigator.userAgentData?.mobile===true||matchMedia('(pointer:coarse)').matches);
  }catch{}
  display();
 }
 // Telegram takes named sensations. Millisecond durations belong only to the browser fallback.
 // Higher priority replaces a queued low-value impact during the same animation frame.
 const cues={
  hit:    [1,'light',8,305],
  land:   [2,'soft',11,190],
  beat:   [3,'soft',14,230,'light',124],
  select: [4,'selection',10,95],
  break:  [5,'rigid',19,160,'light',95],
  bonus:  [5,'medium',24,170],
  boost:  [6,'heavy',35,215],
  shield: [7,'rigid',36,220],
  alarm:  [7,'warning',[20,55,24],400],
  hurt:   [8,'heavy',55,260],
  boss:   [8,'heavy',39,215],
  win:    [9,'success',[14,58,22,55,38],520],
  loss:   [9,'error',[58,72,48],520]
 };
 function available(){
  return enabled&&supported()&&!asleep&&!document.hidden&&tg?.isActive!==false&&
   (host===window||window.frameElement?.isConnected===true);
 }
 function send(type,duration){
  try{
   if(!available())return;
   if(tg){
    const api=tg.HapticFeedback;
    if(type==='selection')api.selectionChanged();
    else if(['success','warning','error'].includes(type))api.notificationOccurred(type);
    else api.impactOccurred(type);
   }else if(web){
    navigator.vibrate(duration);
    webUntil=performance.now()+(Array.isArray(duration)?duration.reduce((a,b)=>a+b,0):duration);
   }
  }catch{} // No retry or second vibration path if a client rejects the command.
 }
 function stop(){
  pending=null;clearTimeout(timer);repeat=0;last=-Infinity;priority=0;lastBeat=-Infinity;inDanger=false;
  if(webUntil>performance.now())try{navigator.vibrate(0)}catch{}
  webUntil=0;
 }
 function flush(){
  const cue=pending;pending=null;
  if(!cue||!available())return;
  const now=performance.now(),[rank,kind,duration,wait,second,delay]=cue;
  // A shot just before a collision must not swallow a life loss or game over.
  if((now-last<75&&rank<8)||(rank<=priority&&now-last<repeat))return;
  clearTimeout(timer);
  last=now;priority=rank;repeat=wait;
  send(kind,duration);
  if(second)timer=setTimeout(()=>{
   if((kind==='soft'&&!inDanger)||performance.now()-now>delay+80)return;
   send(second,10);
  },delay);
 }
 function pulse(name){
  const cue=cues[name];
  if(!cue||!available()||pending&&pending[0]>=cue[0])return;
  if(!pending)Promise.resolve().then(flush);
  pending=cue;
 }
 function danger(intensity){
  if(!(intensity>0)||!available()){inDanger=false;return}
  inDanger=true;
  const now=performance.now();
  const interval=1650-875*Math.min(1,intensity);
  if(now<lastBeat+interval)return;
  lastBeat=now;
  pulse('beat');
 }
 function set(on){
  enabled=on;
  if(!on)stop();
  display();
 }
 button.onclick=()=>{
  set(!enabled);
  try{localStorage.setItem(key,enabled?'on':'off')}catch{}
  if(enabled)pulse('select');
 };
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)set(e.newValue!=='off')});
 function sleep(){asleep=true;stop()}
 function wake(){asleep=document.hidden;detect()}
 window.addEventListener('pagehide',sleep);
 window.addEventListener('pageshow',wake);
 window.addEventListener('blur',sleep);
 window.addEventListener('focus',wake);
 document.addEventListener('visibilitychange',()=>document.hidden?sleep():wake());
 document.addEventListener('pointerdown',()=>{if(asleep||!supported()||web&&host.Telegram?.WebApp)wake()},{capture:true,passive:true});
 window.ArcadeHaptics=Object.freeze({pulse,danger,stop,get status(){return supported()?(enabled?'on':'off'):''}});
 detect();
 if(!tg)for(const ms of [500,2200])setTimeout(()=>{if(!tg)detect()},ms);
})();
