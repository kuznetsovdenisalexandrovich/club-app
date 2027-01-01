'use strict';
const playerId=access?.owner||'guest';
function updateBack(){$('#back').hidden=$('#return').hidden=club.nativeBack()}
function stopArcade(){suspend();globalThis.ArcadeHaptics?.stop()}
function details(ref=''){
 return {ref,level:Math.min(100000,g?.level||1),score:Math.min(2000000000,g?.score||0),
  sec:Math.min(2678400,Math.floor(g?.played||0))};
}
function trackPlan(kind,ref){
 try{
  const log=parent.GameInsights;
  if(kind==='start')log?.start('plan',details(ref));
  else log?.emit(kind,details(ref))
 }catch{}
}
function resumeInsights(){
 try{parent.GameInsights?.open('plan',!!g)}catch{}
 if(g)trackPlan('start','resume')
}
function hapticLabel(){return globalThis.ArcadeHaptics?.status?'haptics:'+ArcadeHaptics.status:''}
function localKey(k){return 'plan1.'+(k==='best'||k==='suspended'?playerId+'.':'')+k}
const $=q=>document.querySelector(q), field=$('canvas'), c=field.getContext('2d',{alpha:false});
const W=360, clamp=Tower.limit, root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let H=630,state='menu',g=null,ac,day=false,silent=false,record=0,newBest=false;
let t=0,last=0,acc=0,deathAt=0,view,images={},target=null,pointer=null,keys=new Set();
let particles=[],pops=[],notice=null,rumble=0,progressFlash=0,ready=true,firstTap=0;
function read(k){try{return localStorage.getItem(localKey(k))}catch{}}
function save(k,v){try{localStorage.setItem(localKey(k),String(v))}catch{}}
function count(k,by=1){save(k,(Number(read(k))||0)+by)}
function setTheme(on){
 day=on;root.dataset.theme=day?'light':'dark';
 $('meta[name=theme-color]').content=day?'#f4f3ff':'#0e0b35';
 $('#theme').setAttribute('aria-label',day?'Тёмная тема':'Светлая тема');
}
record=Number(read('best'))||0;
silent=read('silent')==='true';
setTheme((read('theme')||localStorageTheme())==='light');
function localStorageTheme(){try{return localStorage.getItem('arcade1.theme')||parent.document.documentElement.dataset.theme}catch{}}
$('#theme').onclick=()=>{setTheme(!day);save('theme',root.dataset.theme)};
const messages={
 promise:'Обещание сгорело!',split:'Два платежа!',big:'Крупный чек!',
 wide:'Сделки шире на 7 секунд!',double:'Двойные очки на 5 секунд!',slow:'Замедление на 6 секунд!',
 rival:'Конкурент забрал часть плана!',ice:'Холодный звонок! Лава замёрзла',magnet:'Магнит притягивает монеты',shield:'Страховка от падения',rescue:'Страховка сработала!'
};
// Retain a suspended round within this tab. The public link never carries game state.
const pendingKey=localKey('suspended');
function clearCheckpoint(){
 try{sessionStorage.removeItem(pendingKey)}catch{}
}
function checkpoint(){
 if(!g||!firstTap||g.dead)return;
 if(!['pause','level'].includes(state)&&!(state==='run'&&ready))return;
 try{sessionStorage.setItem(pendingKey,JSON.stringify({time:Date.now(),g,newBest}))}catch{}
}
function restore(){
 try{
  const {time,g:round,newBest:wonRecord}=JSON.parse(sessionStorage.getItem(pendingKey)||'{}');
  if(!round||round.dead||Date.now()-time>24*3600000||!Number.isFinite(round.y)||
    !Number.isSafeInteger(round.level)||round.level<1||!Tower.validGoal(round.level,round.goal)||
    !round.tiles.length||round.tiles.length>64||round.loot.length>96)return false;
  for(const a of round.loot){
   const tile=round.tiles.find(q=>q.id===a.p.id);
   if(tile)a.p=tile;
  }
  g=Tower.restore(round);newBest=!!wonRecord&&g.score>=record;firstTap=1;ready=true;change(g.freeze?'level':'pause');
  return true;
 }catch{g=null;clearCheckpoint();return false}
}
const options=[...document.querySelectorAll('#options button')];
function selectBonus(i){
 g.choice=i;
 options.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
}
options.forEach((b,i)=>b.onclick=()=>{
 if(state!=='level')return;
 if(g.choice!==i)globalThis.ArcadeHaptics?.pulse('select');
 selectBonus(i);checkpoint();fx(610,900,.09);
});
function offer(stage){
 stage.choices.forEach((kind,i)=>{
  const icon=layer(32,32),title=document.createElement('span'),desc=document.createElement('small');
  icon.setAttribute('aria-hidden','true');
  power(kind,16,16,icon.getContext('2d'));
  [title.textContent,desc.textContent]=Tower.powers[kind];
  options[i].replaceChildren(icon,title,desc);
 });
 selectBonus(g.choice);
}
function resetInput(){keys.clear();pointer=null;target=null;acc=0}
function change(next){
 globalThis.ArcadeHaptics?.stop();
 state=next;club.mode(next);document.body.dataset.state=state;
 if(next==='menu'||next==='over')clearCheckpoint();
 document.body.classList.toggle('playing',state==='run'||state==='dying');
 $('footer').hidden=state!=='menu';
 const modal=['pause','level','over'].includes(state);
 $('#modal').hidden=!modal;
 for(const b of document.querySelectorAll('header button:not(#back,.game-invite)'))b.inert=modal;
 $('#pause').disabled=state==='dying';
 resetInput();
 if(next==='run')wake();
 syncTrack();
 if(modal){
  const over=state==='over',up=state==='level';
  const stage=up?Tower.plan(g.level+1):g.stage;
  $('#eyebrow').textContent=up?'ПЛАН '+g.level+' ВЫПОЛНЕН':over&&newBest?'НОВЫЙ РЕКОРД!':'ПЛАН '+g.level+'  ·  23:59';
  $('#heading').textContent=up?'ПОБЕДА!':over?'ПЛАН СГОРЕЛ':'ПАУЗА';
  if(up){
   const compact=document.createElement('span'),large=document.createElement('span');
   compact.id='compactWin';compact.textContent=$('#eyebrow').textContent;
   large.textContent=$('#heading').textContent;$('#heading').replaceChildren(large,compact);
  }
  const lines=['«Оплачу сегодня» оказалось не сегодня.','Клиент купил. У другого.','Клиент ещё думает. Лава уже решила.','«Да я уже перевожу!»','Клиент ушёл за картой. В другой город.'];
  $('#challenge').hidden=over||(!up&&g.level===1);
  $('#challenge').textContent=stage.name;
  $('#message').textContent=over?(g.deals?lines[(g.deals+g.level)%lines.length]:'Веди героя под следующую платформу. Он прыгает сам.'):stage.info;
  $('#reward').hidden=!up;
  $('#panel').insertBefore($('#summary'),up?$('#brief'):$('#reward'));
  if(up)offer(stage);
  const cols=up?[['Общий счёт',Tower.compact(g.score)],['Цель плана '+(g.level+1),Tower.compact(Tower.quota(g.level+1))]]:[['Счёт',Tower.compact(g.score)],['Сделок',g.deals],['Рекорд',Tower.compact(Math.max(record,g.score))]];
  $('#summary').replaceChildren(...cols.map(([name,value])=>{
   const line=document.createElement('span'),small=document.createElement('small');
   small.textContent=name;line.append(value,small);return line;
  }));
  $('#action').textContent=over?'Ещё раз':up?'К плану '+(g.level+1):'Продолжить';
  $('#share').hidden=!over;$('#home').hidden=up;
  $('#status').hidden=true;$('#copy').hidden=true;
  $('#panel').parentElement.scrollTop=0;
  if(matchMedia('(pointer:fine)').matches)$('#action').focus({preventScroll:true});
 }
}
function begin(){
 g=Tower.create(H,Date.now());ready=true;newBest=false;firstTap=0;
 particles=[];pops=[];notice=null;rumble=0;progressFlash=0;
 prepareScene(1);
 beatAt=0;change('run');count('plays');trackPlan('start',hapticLabel());
 fx(330,490,.1);fx(660,880,.13,.033,'triangle',.09);
}
function resume(){
 if(state==='level'){
  const bonus=Tower.next(g);
  count('chosen.'+bonus);trackPlan('wave','plan');trackPlan('bonus','chosen.'+bonus);
  particles=[];pops=[];notice=null;rumble=0;progressFlash=0;
  prepareScene(g.level);
  ready=true;change('run');checkpoint();
 }else if(state==='pause'){ready=true;change('run');trackPlan('resume')}
}
function pause(){
 if(state==='run'){
  count('paused');change('pause');checkpoint();trackPlan('pause');
 }
}
$('#pause').onclick=pause;
$('#start').onclick=begin;
$('#action').onclick=()=>state==='over'?begin():resume();
$('#home').onclick=()=>{
 if(g&&g.score>record){record=g.score;save('best',record)}
 if(state==='pause'){count('exitLevel.'+g.level);trackPlan('end')}
 g=null;particles=[];pops=[];notice=null;prepareScene(1);change('menu');
};
$('#share').onclick=async()=>{
 if(state!=='over')return;
 const result=g,link=club.planInvite(g.level,g.score);
 const text='Я добрался до плана '+g.level+' и набрал '+Tower.compact(g.score)+' очков в «План горит». Сможешь выше?';
 const status=$('#status'),copy=$('#copy');
 status.hidden=true;copy.hidden=true;count('shareIntent');
 trackPlan('share');
 try{
  const native=club.nativeShare(text,link);
  if(native){await native;trackPlan('shared','native');return}
 }catch(e){if(e.name==='AbortError')return}
 if(navigator.share){
  try{await navigator.share({title:'План горит',text,url:link});count('shared');trackPlan('shared','system');return}
  catch(e){if(e.name==='AbortError')return}
 }
 if(g!==result||state!=='over')return;
 try{await navigator.clipboard.writeText(text+' '+link);status.textContent='Результат и ссылка скопированы';count('copied');trackPlan('shared','copy')}
 catch{
  copy.hidden=false;copy.value=text+' '+link;copy.focus();copy.select();
  status.textContent='Скопируй текст со ссылкой';
 }
 status.hidden=false;status.scrollIntoView({block:'nearest'});
};
function activate(){
 if(!ready)return;
 ready=false;acc=0;last=performance.now();
 if(!firstTap){firstTap=1;count('firstMove')}
}
function steer(e){
 const b=field.getBoundingClientRect();
 target=clamp((e.clientX-b.left)*W/b.width,14,W-14);
}
field.addEventListener('pointerdown',e=>{
 if(state!=='run'||pointer!==null||e.button!==0)return;
 e.preventDefault();pointer=e.pointerId;
 try{field.setPointerCapture(pointer)}catch{}
 activate();steer(e);
});
field.addEventListener('pointermove',e=>{if(state==='run'&&(pointer===e.pointerId||e.pointerType==='mouse'&&pointer===null)){activate();steer(e)}});
for(const type of ['pointercancel','lostpointercapture','pointerup'])field.addEventListener(type,e=>{
 if(pointer===e.pointerId)pointer=null;
});
field.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('keydown',e=>{
 const k=e.code;
 if(k==='Escape'){e.preventDefault();if(!e.repeat)club.back();return}
 if(k==='KeyP'){
  if(!e.repeat){if(state==='pause')resume();else pause()}
  return;
 }
 if(k==='Tab'&&!$('#modal').hidden){
  const list=Array.from($('#panel').querySelectorAll('button,input')).filter(b=>b.getClientRects().length);
  if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1).focus()}
  if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0].focus()}
 }
 if(k==='Space'&&document.activeElement?.tagName!=='BUTTON'){
  e.preventDefault();if(e.repeat)return;
  if(state==='menu'&&!$('#start').disabled)begin();
  else if(state==='pause'||state==='level')resume();
  else if(state==='run')pause();
  else if(state==='over')begin();
 }
 if(state==='run'&&['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){
  e.preventDefault();activate();keys.add(k);target=null;recoverAudio();
 }
});
document.addEventListener('keyup',e=>keys.delete(e.code));
$('#back').onclick=$('#return').onclick=()=>club.back();
function suspend(){
 if(state==='dying')change('over');else pause();
 checkpoint();syncTrack();last=0;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else last=0});
window.addEventListener('pagehide',suspend);
window.addEventListener('blur',pause);
window.addEventListener('resize',()=>{if(innerWidth>innerHeight&&innerHeight<=490)pause()});
function spark(x,y,color,n,strength=1){
 for(let i=0;i<(reduced?Math.min(n,3):n)&&particles.length<95;i++){
  const a=Math.random()*6.28,v=(40+Math.random()*160)*strength;
  particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v+55,life:.25+.28*Math.random(),color,size:2+Math.random()*4});
 }
}
function event(e){
 let {what:k,x,y}=e;
 const hit=['move','shrink','promise','firm','split','big','piece','hop'].includes(k);
 if(k==='death'){
  globalThis.ArcadeHaptics?.pulse('loss');
  newBest=newBest||g.score>record;
  if(g.score>record){record=g.score;save('best',record)}
  count('lossLevel.'+g.level);count('gamesOver');trackPlan('loss',hapticLabel());
  rumble=reduced?0:6;deathAt=t;state='dying';
  $('#pause').disabled=true;
  spark(x,y,'#ffb02e',30);spark(x,y,'#ff4722',28,1.4);
  fx(350,55,.52,.06,'sawtooth');fx(170,38,.44,.066,'triangle',.07);
  return;
 }
 if(k==='drop'){trackPlan('drop',e.kind);return}
 if(k==='goal'){
  const todo={move:'Поймай синие договоры!',coins:'Собери ещё монеты!',combo:'Нужна серия без повторов!'};
  notice={s:todo[g.stage.kind],until:t+2.25,color:gold};
  return;
 }
 if(k==='level'){
  count('cleared.'+g.level);trackPlan('pass',g.stage.kind);spark(x,y,'#ffe139',42,1.6);
  fx(520,540,.15);fx(660,680,.12,.033,'square',.1);fx(820,1040,.3,.03,'square',.21);
  if(g.score>record){record=g.score;save('best',record);newBest=true}
  change('level');globalThis.ArcadeHaptics?.pulse('win');
  return;
 }
 const feedback=globalThis.ArcadeHaptics;
 if(hit){
  feedback?.pulse(k==='big'?'boost':k==='promise'||k==='split'||k==='piece'?'break':'land');
  spark(x,y,k==='promise'?'#ff516b':'#7efcff',k==='promise'?19:7);
  fx(225+Math.min(15,g.streak)*19,k==='big'?1340:520+Math.min(g.streak,14)*19,k==='big' ? .29:.1,.046,'triangle');
  if(k==='promise'||k==='split'){fx(175,63,.15,.025,'sawtooth');rumble=reduced?0:2.5}
  if(k==='big')rumble=reduced?0:3;
 }else if(k==='coin'){
  fx(940,1220,.075,.026);fx(1530,1540,.07,.017,'square',.06);spark(x,y,'#ffdf55',8,.55);
 }else if(k==='rival'){
  trackPlan('hit','rival');
  feedback?.pulse('alarm');spark(x,y,'#ff4964',20);fx(400,95,.24,.036,'sawtooth');count('rivalHit');rumble=reduced?0:3;
 }else{
  feedback?.pulse(k==='rescue'?'shield':'bonus');spark(x,y,'#8effe3',22);fx(470,1530,.28,.036);count('bonus.'+k);trackPlan(k==='rescue'?'hit':'bonus',k);
 }
 if(e.value){
  progressFlash=.15;
  const px=clamp(x+(x<W/2?63:-63),43,W-43),py=y+(hit?12:6);
  let value=e.value;
  for(let i=pops.length-1;i>=0;i--){
   const other=pops[i];
   if(Math.abs(other.y-py)>32||Math.abs(other.x-px)>84)continue;
   if(other.value>0&&value>0)value+=other.value;
   pops.splice(i,1);
  }
  pops.push({x:px,y:py,value,text:(value>0?'+':'-')+Tower.compact(Math.abs(value)),life:.56,gold:!hit});
 }
 if(messages[k]&&(!hit||!notice||notice.until<t)){
  notice={s:messages[k],until:t+(hit ? .83:1.55),color:k==='rival'?'#ff958d':hit?'#ffdb68':'#90fff5'};
 }
}
let beatAt=0;
function step(dt){
 if(state==='run'&&!ready){
  acc+=dt;
  const axis=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
  while(acc>=1/120&&state==='run'){
   acc-=1/120;Tower.tick(g,1/120,target,axis);
   for(const e of g.events)event(e);
   g.events.length=0;
   if(state==='level')checkpoint();
  }
 }
 if(state==='run'&&!ready){
  // Measure from the last safe landing too, so the pulse builds over repeated jumps.
  if(g.played>=beatAt+20){beatAt=g.played;trackPlan('beat')}
  const clearance=Math.min(g.peak,g.y)-g.lava;
  const danger=g.ice||g.shield||g.age<1?0:(112-clearance)/105;
  globalThis.ArcadeHaptics?.danger(danger);
 }
 if(state==='dying'&&t-deathAt>.68)change('over');
 if(state!=='run'&&state!=='dying')return;
 for(let i=particles.length-1;i>=0;i--){
  const p=particles[i];p.y+=p.vy*dt;p.x+=p.vx*dt;p.vy-=385*dt;p.life-=dt;
  if(p.life<=0)particles.splice(i,1);
 }
 for(let i=pops.length-1;i>=0;i--){
  const p=pops[i];p.y+=dt*76;p.life-=dt;
  if(p.life<=0)pops.splice(i,1);
 }
 progressFlash=Math.max(0,progressFlash-dt);rumble=Math.max(0,rumble-20*dt);
}
