'use strict';
(()=>{
 if(!access)return;
 const progressKey='friday1.'+access.owner+'.';
 const $=id=>document.getElementById(id),root=document.documentElement,stage=$('stage'),scene=$('scene'),player=$('soundtrack');
 const get=(k,f)=>{try{return localStorage.getItem(progressKey+k)??f}catch{return f}};
 const save=(k,v)=>{try{localStorage.setItem(progressKey+k,String(v))}catch{}};
 const flip=(id,active)=>{$(id).hidden=!active};
 const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
 const haptics=()=>window.ArcadeHaptics;
 let sound=get('fx','on')==='on',music=get('music','on')==='on',audio,allowed=false,mode='menu',g=null;
 let camera=null,stamp=0,previous=0,now=0,grace=false,latest=null,total=0;
 let level=Math.max(1,parseInt(get('level','1'),10)||1);
 let best=Number(get('best',0))||0;
 const input={x:0,y:0,run:false},keys=new Set(),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const mobile=()=>innerHeight>innerWidth;
 let stopped=false;
 const hints={
  menu:'',win:'Договор отправлен!',lost:'«А давай в субботу выйдешь?»',
  pause:'На паузе',help:'Как играть'
 };
 function theme(light){
  root.classList.toggle('light',light);save('theme',light?'light':'dark');
  $('theme').setAttribute('aria-label',light?'Включить тёмную тему':'Включить светлую тему')
 }
 theme(get('theme','dark')==='light');
 function soundStatus(){
  for(const [id,on,label] of [['mute',sound,'звуки'],['music',music,'музыку']]){
   const el=$(id);el.classList.toggle('off',!on);el.setAttribute('aria-pressed',String(on));
   el.title=(on?'Выключить ':'Включить ')+label;el.setAttribute('aria-label',el.title)
  }
 }
 function resume(){
  allowed=true;
  if(sound)try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state!=='running')audio.resume()?.catch(()=>{})}catch{}
  syncMusic()
 }
 function syncMusic(){
  if(!music||!allowed||document.hidden||mode==='pause'||mode==='help'){player.pause();return}
  player.volume=mode==='play'?.55:.32;
  if(player.paused)player.play()?.catch(()=>{})
 }
 function tone(hz,len,kind,vol,delay=0,end=hz){
  if(!audio||!sound||audio.state!=='running')return;
  try{
   const at=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
   osc.type=kind;osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(end,at+len);
   gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(vol,at+.008);
   gain.gain.exponentialRampToValueAtTime(.0001,at+len);
   osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+len+.01)
  }catch{}
 }
 function fx(type){
  const cue={win:'win',loss:'loss',notice:'alarm',hurt:'hurt',phone:'select',bonus:'bonus',print:'select',stamp:'boost',click:'select',save:'shield',pop:'select'}[type];
  if(cue)haptics()?.pulse(cue);
  switch(type){
   case 'step':tone(140,.07,'triangle',.053,0,50);break;
   case 'print':for(let i=0;i<5;i++)tone(410,.17,'sawtooth',.018,i*.16,155);break;
   case 'stamp':tone(180,.18,'square',.08,0,55);tone(1260,.15,'sine',.09,.08);break;
   case 'bonus':case 'win':(type==='bonus'?[740,1100]:[523,659,784,1047]).forEach((n,i)=>tone(n,.25,'triangle',.2,.09*i));break;
   case 'loss':tone(315,.84,'sawtooth',.077,0,54);break;
   case 'hurt':tone(250,.26,'square',.076,0,98);break;
   case 'notice':tone(580,.19,'triangle',.11,0,1030);break;
   case 'phone':tone(958,.22,'square',.04);tone(1120,.16,'square',.035,.13);break;
   case 'clock':tone(710,.08,'sine',.11);break;
   default:tone(720,.09,'triangle',.125,0,370)
  }
 }
 $('theme').onclick=()=>{theme(!root.classList.contains('light'));fx('click')};
 $('music').onclick=()=>{music=!music;save('music',music?'on':'off');resume();soundStatus()};
 $('mute').onclick=()=>{sound=!sound;save('fx',sound?'on':'off');soundStatus();resume();fx('click')};
 soundStatus();
 const stats=parent.GameInsights;
 function fridayEvent(kind,ref=''){
  if(!g)return;
  const data={level:Math.min(g.num,100000),wave:Math.min(4,g.step+1),hp:Math.ceil(g.remaining),
    score:Math.min(2e9,total),sec:Math.floor(g.t),ref};
  if(kind==='start')stats?.start('friday',data);
  else stats?.emit(kind,data)
 }
 function items(){
  for(const item of g.map.items)fridayEvent('drop','item.'+item.kind)
 }
 function checkpoint(){
  try{
   const key=progressKey+'paused';
   if(mode!=='pause'||!g){sessionStorage.removeItem(key);return}
   sessionStorage.setItem(key,JSON.stringify({time:Date.now(),total,grace,seed:g.rand.state(),
    state:{...g,map:undefined,events:[],route:[],walkGoal:null,auto:false}}))
  }catch{}
 }
 function restore(){
  try{
   const snap=JSON.parse(sessionStorage.getItem(progressKey+'paused')||'null');
   if(!snap||Date.now()-snap.time>86400000||snap.state.phase!=='play')return;
   const state=snap.state;
   if(!Number.isInteger(state.num)||state.num<1||!Number.isInteger(snap.total)||snap.total<0||!state.worlds[state.floor])return;
   state.map=state.worlds[state.floor];state.rand=Office.rng(snap.seed);
   Office.target(state);g=state;total=snap.total;grace=snap.grace;
   screen('pause')
  }catch{g=null;total=0}
 }
 function updateBack(){
  const show=mode==='menu'&&!club.nativeBack();
  flip('back',show);flip('brand',mode==='menu'&&!show)
 }
 $('back').onclick=()=>club.back();
 window.pause=pause;window.updateBack=updateBack;
 window.resumeInsights=()=>{
  stats?.open('friday',!!g);
  if(g)fridayEvent('start','resume')
 };
 async function share(e){
  const button=e.currentTarget;
  if(mode==='play')pause();
  if(!g||mode==='pause'){
   return club.invitePlayer(button,'friday','Пятница, 17:59')
  }
  const msg='«Пятница, 17:59» · Уровень '+g.num+'. '+(mode==='win'?'Договор отправлен! ':'')+
   (total?'Мой счёт — '+total.toLocaleString('ru-RU')+' очков. ':'')+'А ты успеешь подписать договор за минуту?';
  fridayEvent('share','result');
  if(await club.shareFriday(button,msg,g.num,total))fridayEvent('shared','result')
 }
 $('share').onclick=$('shareRun').onclick=$('shareLive').onclick=share;
 window.addEventListener('arcadeinsets',queueLayout);
 let pads={top:0,bottom:0,left:0,right:0},wide=0,tall=0;
 function resize(){
  const portrait=mobile()&&!g;
  if(stage.classList.contains('turn')!==(mobile()&&!!g))release();
  stage.classList.toggle('turn',mobile()&&!!g);
  const oldWidth=wide,oldHeight=tall;
  wide=stage.clientWidth;tall=stage.clientHeight;
  if(wide!==oldWidth||tall!==oldHeight)release();
  const h=g?Math.round(Office.clamp(196+Math.max(0,tall-452)*.11,188,270)):216;
  scene.height=h;scene.width=Math.round(h*(portrait?1.84:wide/tall));
  const inset=side=>{
   const probe=document.createElement('span');probe.style.cssText='position:absolute;width:var(--'+side+');height:1px';
   stage.append(probe);const value=probe.offsetWidth;probe.remove();return value
  };
  const scl=h/tall;
  pads={left:Math.ceil((inset('left')+8)*scl),right:Math.ceil((inset('right')+8)*scl),
   top:Math.ceil((inset('top')+66)*scl),bottom:Math.ceil((inset('bottom')+72)*scl),
   stick:Math.ceil((inset('bottom')+27+$('stick').offsetHeight)*scl),
   keys:Math.ceil((inset('bottom')+27+$('keys').offsetHeight)*scl),
   scale:scl};
  if(g)camera=FridayArt.play(scene,g,now,pads);else FridayArt.intro(scene,now)
 }
 let pendingResize;
 function queueLayout(){cancelAnimationFrame(pendingResize);pendingResize=requestAnimationFrame(resize)}
 window.addEventListener('resize',queueLayout);window.visualViewport?.addEventListener('resize',queueLayout);
 window.addEventListener('orientationchange',queueLayout);
 if(window.ResizeObserver)new ResizeObserver(queueLayout).observe(stage);
 function hud(){
  const a=Office.target(g),clock=Math.ceil(g.remaining),close=Office.near(g,a);
  if(clock!==g.lastClock){
   text('time',clock===60?'1:00':'0:'+String(clock).padStart(2,'0'));
   $('clock').classList.toggle('urgent',clock<=10);
   if(clock<=10&&clock>0)fx('clock');g.lastClock=clock
  }
  textLabel('liveScore',total.toLocaleString('ru-RU'));
  text('phase',(g.step+1)+'/'+g.tasks.length);
  text('goal',g.action?({printer:'Печатаем…',boss:'Директор подписывает…',lift:'В лифте…',home:'Отправляем…'})[a.key]||'Согласуем…':a.desc);
  const use=g.hidden?'Выйти':close?a.verb:Office.shelter(g)?'Спрятаться':'Карта';
  textLabel('use',g.action||g.lock?'Жди…':use);
  $('use').classList.toggle('hot',!g.lock&&!g.action&&use!=='Карта');
  $('call').classList.toggle('wait',g.cool>0);
  textLabel('call',g.phone>0?'Алло!':g.cool>0?Math.ceil(g.cool)+' с':'Звонок');
  $('call').style.setProperty('--value',(1-g.cool/10).toFixed(2));
  $('run').style.setProperty('--value',g.stamina.toFixed(2));
  const buffs=[];
  if(g.double||g.boost)buffs.push('Скорость '+Math.ceil(g.double||g.boost)+' с');
  if(g.masked)buffs.push('Наушники '+Math.ceil(g.masked)+' с');
  if(g.follow)buffs.push('Стажёр на хвосте');
  if(g.protect)buffs.push('Больничный');
  if(g.slow)buffs.push('Мокрый пол');
  if(g.lure)buffs.push('Пицца '+Math.ceil(g.lure)+' с');
  flip('track',!!buffs.length);text('track',buffs.slice(0,2).join(' · '));
  let message='',style='';
  if(grace)message='Веди джойстик или тапни по полу';
  else if(g.talker){message=g.talker.text;style='bad'}
  else if(g.toast){message=g.toast.txt;style=g.toast.type}
  else if(close&&!g.action)message='Нажми «'+a.verb+'»';
  else if(g.t<7&&g.num===1)message='Иди по бирюзовым точкам';
  const notice=$('notice');
  if(message!==latest){
   latest=message;notice.className=style;notice.textContent=message;
   if(style==='bad'){
    const el=document.createElement('b');el.textContent=Office.roles[g.talker.role][0]+'  −'+g.talker.loss+' с';notice.prepend(el)
   }
  }
  flip('notice',!!message)
 }
 function textLabel(id,v){const el=$(id).querySelector('span');if(el.textContent!==v)el.textContent=v}

 function screen(next){
  mode=next;club.mode(mode==='play'?'run':mode);stage.dataset.mode=mode;const main=mode==='menu',panel=!main&&mode!=='play';
  flip('title',main);flip('brand',main);
  flip('curtain',panel);flip('hud',mode==='play');flip('controls',mode==='play');
  if(mode!=='play'){flip('track',false);flip('notice',false)}
  flip('tools',main||mode==='pause');
  if(mode==='pause')$('panel').insertBefore($('tools'),$('actions'));
  else if($('tools').parentNode!==stage)stage.insertBefore($('tools'),$('title'));
  if(panel){
   const help=mode==='help',over=['win','lost'].includes(mode);
   text('heading',hints[mode]);
   text('caption',help?'ПЯТНИЦА 17:59':'ПЯТНИЦА '+String(g.num).padStart(2,'0')+'  /  '+g.name.toUpperCase());
   const msg=$('message');
   if(help){
    msg.innerHTML='<p><b>Успей до шести.</b> От принтера к директору и обратно к столу. У цели жми жёлтую кнопку.</p><p><b>Иди по точкам.</b> Веди джойстик или тапай по полу. Для рывка держи «Бег».</p><p><b>В жёлтом секторе тебя заметят.</b> Жми «Звонок», чтобы избежать беседы. Прячься в шкафу или туалете.</p>';
    if(!matchMedia('(pointer:coarse)').matches)msg.innerHTML+='<p>WASD или стрелки · Shift — бег · Е — действие · Пробел — звонок · Esc — пауза</p>'
   }else if(over){
    msg.innerHTML=mode==='win'?'<p>До выходных <b>'+Math.ceil(g.remaining)+' с</b> · Разговоров '+g.hits+' · Бонусов '+g.snacks+'</p><p>За пятницу <b>'+g.score.toLocaleString('ru-RU')+' очков</b>'+(g.hits?'':' с премией за скрытность')+'.</p>':
     '<p>Уже 18:00. '+(g.hits?'Отвлекли '+g.hits+' раз. ':'')+'Не удалось '+({printer:'забрать договор',boss:'поймать директора',home:'отправить договор',legal:'зайти к юристам',money:'зайти в бухгалтерию',lift:'уехать на лифте'})[Office.target(g).key]+'.</p><p>'+(['Звони, пока над коллегой мигает вопрос.','Беги по пустым коридорам. Вблизи коллег лучше идти тихо.','Пицца соберёт коллег в одном месте, а кофе прибавит скорости.'][g.hits%3])+'</p>'
   }else msg.innerHTML='<p>'+Office.target(g).desc+' · Осталось '+Math.ceil(g.remaining)+' с</p>';
   if(over){
    const value=document.createElement('b');value.setAttribute('data-arcade-score','');
    value.textContent=total.toLocaleString('ru-RU')+' очков';
    const line=msg.lastElementChild;
    if(mode==='win')line.replaceChildren('Всего ',value,g.hits?'':', с премией за скрытность');
    else line.replaceChildren('Итог · ',value)
   }
   msg.scrollTop=0;flip('shareRun',true);flip('menu',!help);
   text('next',({help:'Играть',pause:'Продолжить',win:'Новая пятница',lost:'Ещё раз'})[mode]);
   $('next').focus({preventScroll:true})
  }
  if(mode!=='play')release();
  if(main){
   textLabel('start',level>1?'Уровень '+level:'Играть');
   flip('reset',level>1);flip('best',true);
   text('best',best?'Рекорд · '+best.toLocaleString('ru-RU')+' очков':'Доска лидеров')
  }
  previous=0;updateBack();resize();syncMusic();checkpoint()
 }
 function start(n){
  resume();release();
  g=Office.create(n,Math.floor(Math.random()*2147483647));g.runScore=total;
  latest=null;grace=true;g.mapTime=0;
  screen('play');fx('click');hud();fridayEvent('start','office.'+g.style);items()
 }
 function pause(){
  if(mode!=='play')return;
  fridayEvent('pause');screen('pause');haptics()?.stop()
 }
 function back(){
  if(mode==='play')pause();
  else if(mode==='pause')continuePlaying();
  else if(mode!=='menu')menu()
 }
 function continuePlaying(){fridayEvent('resume');resume();screen('play');hud()}
 function menu(){if(g&&g.phase==='play')fridayEvent('end','menu');g=null;total=0;screen('menu')}
 $('start').onclick=()=>start(level);
 $('reset').onclick=()=>start(1);
 $('guide').onclick=()=>screen('help');
 $('pause').onclick=pause;$('dismiss').onclick=back;
 $('next').onclick=()=>{
  if(mode==='pause')continuePlaying();
  else start(mode==='help'?level:mode==='lost'?g.num:g.num+1)
 };
 $('menu').onclick=menu;
 $('curtain').onclick=e=>{if(e.target===$('curtain')&&['pause','help'].includes(mode))back()};
 function end(){
  if(g.phase==='win'){
   level=Math.max(level,g.num+1);save('level',level);
   total+=g.score;best=Math.max(best,total);save('best',best)
  }
  if(g.phase==='win')fridayEvent('result','sent');else fridayEvent('loss',Office.target(g).key);
  screen(g.phase)
 }
 function inputPos(e,rect=stage.getBoundingClientRect()){
  return stage.classList.contains('turn')?{x:e.clientY-rect.top,y:rect.right-e.clientX}:{x:e.clientX-rect.left,y:e.clientY-rect.top}
 }
 let joy=null,sprint=null;
 const stick=$('stick'),run=$('run'),knob=$('knob');
 function letGo(el,id){
  if(id==null)return;
  try{if(el.hasPointerCapture(id))el.releasePointerCapture(id)}catch{}
 }
 function stopStick(){
  const id=joy?.id;joy=null;input.x=input.y=0;knob.style.transform='none';letGo(stick,id)
 }
 function stopRun(){
  const id=sprint;sprint=null;input.run=false;run.classList.remove('down');letGo(run,id)
 }
 function release(){stopStick();stopRun();keys.clear()}
 function steer(e){
  if(!joy||e.pointerId!==joy.id||mode!=='play')return;
  if(e.type==='pointermove'&&e.pointerType==='mouse'&&!(e.buttons&1)){stopStick();return}
  const v=inputPos(e,joy.rect),x=v.x-joy.x,y=v.y-joy.y,d=Math.hypot(x,y);
  const reach=joy.radius;
  // A sliding neutral point keeps a small reversal responsive after a long drag.
  if(d>reach){joy.x=v.x-x*reach/d;joy.y=v.y-y*reach/d}
  if(d<(input.x||input.y?4:7)){
   input.x=input.y=0;knob.style.transform='none';return
  }
  let u=x/d,vv=y/d;
  if(Math.abs(u)<.20){u=0;vv=Math.sign(vv)}
  if(Math.abs(vv)<.20){vv=0;u=Math.sign(u)}
  input.x=u;input.y=vv;
  const r=Math.min(d,reach);
  knob.style.transform='translate('+u*r+'px,'+vv*r+'px)';
  grace=false;g.mapTime=0;Office.cancelPath(g)
 }
 function hold(el,begin){
  el.addEventListener('pointerdown',e=>{
   if(mode!=='play'||e.button!==0||!begin(e))return;
   e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch{}
  });
  el.addEventListener('lostpointercapture',e=>{if(e.target===el)lift(e)})
 }
 function lift(e){
  if(e.pointerId===joy?.id)stopStick();
  if(e.pointerId===sprint)stopRun()
 }
 hold(stick,e=>{
  if(joy)return;
  const rect=stick.getBoundingClientRect();
  joy={id:e.pointerId,x:rect.width/2,y:rect.height/2,rect,radius:Office.clamp(.235*rect.width,18,26)};
  steer(e);return true
 });
 hold(run,e=>{
  if(sprint!==null)return;sprint=e.pointerId;input.run=true;run.classList.add('down');return true
 });
 // Capture phase also handles WebViews that reject element pointer capture.
 window.addEventListener('pointermove',steer,true);
 for(const key of ['pointerup','pointercancel'])window.addEventListener(key,lift,true);
 function act(){
  if(mode!=='play'||g.lock||g.action)return;
  if(Office.near(g)||Office.shelter(g)||g.hidden){grace=false;g.mapTime=0;Office.use(g)}
  else{g.mapTime=g.mapTime?0:3;fx('click')}
  hud()
 }
 function call(){
  if(mode==='play'&&!g.lock&&!g.action){grace=false;Office.phone(g);hud()}
 }
 function immediate(id,fn){
  const button=$(id);
  button.addEventListener('pointerdown',e=>{
   if(e.button!==0||mode!=='play')return;
   e.preventDefault();fn()
  });
  // Keyboard, assistive tools and clients without Pointer Events.
  button.onclick=e=>{if(!window.PointerEvent||!e.detail)fn()}
 }
 immediate('use',act);immediate('call',call);
 scene.addEventListener('pointerdown',e=>{
  if(mode!=='play'||!camera||g.action||joy||g.lock)return;
  const {x,y}=inputPos(e),cx=x*scene.width/wide,cy=y*scene.height/tall;
  if(g.mapTime>0){g.mapTime=0;return}
  grace=false;
  if(camera.chip&&Math.abs(cx-camera.chip.x)<36&&Math.abs(cy-camera.chip.y)<15){
   const wp=g.trail[Math.min(4,g.trail.length-1)];
   if(wp)Office.go(g,wp.x,wp.y);return
  }
  Office.go(g,(cx+camera.x)/24,(cy+camera.y)/24)
 });
 const nav=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const k=e.code;
  if(k==='Escape'||k==='KeyP'&&g){e.preventDefault();if(!e.repeat)back();return}
  if(mode==='menu'&&k==='Enter'&&document.activeElement===document.body){e.preventDefault();start(level);return}
  if(mode!=='play')return;
  if(nav.includes(k)){grace=false;g.mapTime=0;keys.add(k);e.preventDefault()}
  else if(k.startsWith('Shift'))keys.add(k);
  else if(k==='Space'||k==='KeyE'||k==='Enter'){
   e.preventDefault();if(!e.repeat)k==='Space'?call():act()
  }
 });
 document.addEventListener('keyup',e=>keys.delete(e.code));
 const pressed=(a,b)=>keys.has(a)||keys.has(b)?1:0;
 function frame(time){
  if(stopped)return;requestAnimationFrame(frame);
  if(document.hidden)return;
  if(time-stamp<(mode==='play'?15:motion.matches?180:40))return;
  stamp=time;now=time*.001;
  if(!g){FridayArt.intro(scene,now);return}
  if(mode!=='play')return;
  let dt=previous?Math.min(.12,now-previous):0;previous=now;
  const x=input.x+pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),y=input.y+pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp');
  const controls={x,y,run:input.run||!!pressed('ShiftLeft','ShiftRight')};
  if(g.mapTime>0)g.mapTime=Math.max(0,g.mapTime-dt);
  const task=Office.target(g).key;
  if(!grace)while(dt>0){const d=Math.min(dt,1/45);Office.update(g,d,controls);dt-=d}
  for(const cue of g.events){
   if(cue==='stamp'){fridayEvent('pass',task);if(task==='lift')items()}
   else if(cue==='bonus')fridayEvent('bonus','item.'+g.lastItem);
   else if(cue==='hurt')fridayEvent('hit','colleague.'+g.talker?.role);
   else if(cue==='phone'||cue==='save'||cue==='pop')fridayEvent('beat',cue);
   fx(cue)
  }g.events.length=0;haptics()?.danger(g.alert);
  if(g.phase!=='play'){end();return}
  hud();camera=FridayArt.play(scene,g,now,pads)
 }
 function sleep(){pause();player.pause();release();haptics()?.stop()}
 window.addEventListener('blur',sleep);
 window.addEventListener('pagehide',sleep);
 document.addEventListener('visibilitychange',()=>document.hidden?sleep():syncMusic());
 window.addEventListener('focus',syncMusic);
 window.addEventListener('contextmenu',e=>e.preventDefault());
 window.arcadeBack=()=>{if(mode==='menu')return false;back();return true};
 window.stopArcade=()=>{stopped=true;sleep();checkpoint()};
 $('start').disabled=false;
 restore();if(!g)screen('menu');
 requestAnimationFrame(()=>{if(!stopped){resize();club.ready(window);requestAnimationFrame(frame)}})
})();
