'use strict';
const days=['Прогрев','Вебинар','Старт продаж','Дожимы','Конец продаж'];
const bits=['Уже три человека спросили, будет ли запись.','Эксперт забыл включить микрофон.\nОплаты всё равно идут.','Рилс залетел. Куры просят второго продюсера.','Ты уже три раза закрыл корзину.\nОстался последний последний шанс.'];
$('#haptics')?.classList.add('key');
const modals=['pause','day','lost','won'];
const rub=n=>n.toLocaleString('ru-RU')+' ₽';
let g=null,preview=0,frame=0,lastPaint=-1,previous=0,animationClock=0;
const buzz=name=>window.ArcadeHaptics?.pulse(name);
let maxGross=Number(read('best'))||0;
const saveKey='wolf1.'+access?.owner+'.suspended';
function clearSaved(){try{sessionStorage.removeItem(saveKey)}catch{}}
function checkpoint(){
 if(!g||!['run','pause','day'].includes(state)||g.lives===0)return;
 try{sessionStorage.setItem(saveKey,JSON.stringify({time:Date.now(),state,g}))}catch{}
}
function restore(){
 try{
  const v=JSON.parse(sessionStorage.getItem(saveKey));
  if(!v||Date.now()-v.time>86400000||!['day','pause','run'].includes(v.state))return false;
  const r=v.g;
  if(!days[r.day]||!Array.isArray(r.list)||!r.list.length||!Number.isInteger(r.next)||r.next<0||
     r.next>r.list.length||r.lives<1||r.lives>3||!Number.isFinite(r.time)||
     !Number.isSafeInteger(r.gross)||r.gross<0||r.gross>2000000)return false;
  g=r;change(v.state==='day'?'day':'pause');return true
 }catch{clearSaved();g=null;return false}
}
function updateBack(){$('#back').hidden=club.nativeBack()}
function stopArcade(){pause();checkpoint();window.ArcadeHaptics?.stop();if(player)player.pause()}
function arcadeBack(){
 if(state!=='run'&&state!=='pause')return false;
 back();return true
}
function resumeInsights(){
 try{parent.GameInsights?.open('wolf',!!g)}catch{}
 if(state==='day')record('resume')
}
function record(event,detail={}){
 const data={level:Math.min(100000,(g.round-1)*5+g.day+1),score:g.gross,hp:g.lives,
  sec:Math.min(2678400,Math.floor(g.played||0)),ref:detail.kind||event};
 const log=parent.GameInsights;
 try{
  if(event==='resume'||event==='day_start'&&g.day===0)log?.start('wolf',data);
  const kind={day_start:'wave',learned:'lesson',miss:'hit',refund:'hit',progress:'beat',pause:'pause',
    exit:'end',day:'pass',won:'pass',lost:'loss',share_open:'share',shared:'shared',copied:'shared',drop:'drop'}[event];
  if(kind)log?.emit(kind,data);
  if(event==='bonus'&&detail.taken)log?.emit('bonus',data);
  if(event==='won')log?.emit('result',{...data,ref:'net:'+g.net})
 }catch{}
}

function generate(day,round,teach){
 const level=day+5*(round-1);
 const travel=Math.max(.94,2.1-.185*level);
 const gap=Math.max(.46,1.35-.155*level);
 const n=[10,13,16,19,23][day];
 const list=[];
 let at=travel;
 for(let i=0;i<n;i++){
  const prev=list[i-1];
  let lane=Math.floor(Math.random()*4);
  if(prev&&prev.lane===lane)lane=(lane+1+Math.floor(Math.random()*3))%4;
  let kind='plain';
  if(i===n-3&&day>0)kind='life';
  else if(i===2||i===n-1||i%8===7)kind='gold';
  else if((i===4||i>4&&Math.random()<.14+day*.035)&&prev.kind!=='refund')kind='refund';
  if(teach&&i<5)lane=[0,3,2,1,1][i];
  if(i){
   const burst=i>n-6&&day>=2;
   at+=Math.max(.45,gap*(burst?.84:1)*(.93+Math.random()*.14));
  }
  list.push({lane,kind,at})
 }
 return {list,travel}
}
function setDay(day){
 const tutorial=day===0&&g.round===1&&read('taught')!=='yes';
 Object.assign(g,generate(day,g.round,tutorial),{day,next:0,time:0,pos:2,tutorial,combo:0,happy:0,pain:0,flash:0,started:g.gross,
 note:day===0?'Лови яйца в корзину':'Красные пропускай',noteUntil:2.55,bad:false,burst:false});
 if(tutorial)g.time=g.travel*.50;
 change('run');record('day_start');
}
function start(round=1){
 wake();trackOffset=0;
 clearSaved();g={round,played:0,lives:3,gross:0,caught:0,missed:0,refunds:0};
 setDay(0);fx(430,860,.12);
}
function ui(){
 pads.forEach((pad,i)=>{
  const flash=state==='run'&&g.tutorial&&i===0;
  pad.classList.toggle('hint',flash);
  if(state==='menu')pad.removeAttribute('aria-pressed');
  else pad.setAttribute('aria-pressed',String(g.pos===i))
 });
 $('#pause').disabled=!['run','pause'].includes(state);
 $('#pause').setAttribute('aria-label',state==='pause'?'Продолжить':'Пауза');
 $('#cover').hidden=state!=='menu';
 $('#panel').hidden=!modals.includes(state);
 $('#home').hidden=$('#close').hidden=state!=='pause';
 $('#share').hidden=!['won','lost'].includes(state);
 $('#ticket').classList.remove('manual');$('#copy').hidden=true;
 $('#share').textContent='Поделиться';
 $('#receipt').hidden=state!=='won';
 if(!$('#panel').hidden)panel();
 $('#say').textContent=state==='run'?(g.tutorial?'Нажми верхнюю левую кнопку':days[g.day]+', жизней '+g.lives):'';
 updateBack()
}
function panel(){
 let tag,title,info,action;
 if(state==='pause'){
  tag='День '+(g.day+1)+' · '+days[g.day];
  title='Пауза';
  info='Лови белые и золотые яйца.\nКрасные — возвраты. Пропускай их!\nЗелёные возвращают жизнь.';
  action='Продолжить'
 }else if(state==='lost'){
  tag='День '+(g.day+1)+' · '+days[g.day];title='Запуск разбился';
  info=(g.miss?'Оплата ушла мимо кассы.':'Поймал возврат. Скорлупа за твой счёт.')+'\nВыручка '+rub(g.gross)+' · Рекорд '+rub(maxGross);
  action='Ещё раз'
 }else if(state==='day'){
  tag='День '+(g.day+1)+' · +'+rub(g.gross-g.started);
  title='Дальше — '+days[g.day+1].toLowerCase();
  info=bits[g.day];action='Начать день '+(g.day+2);
 }else{
  tag='Эксперт на связи';title='«А сколько чистыми?»';
  const costs=Math.round(g.gross*.3),cut=Math.round((g.gross-costs)/2);
  g.net=g.gross-costs-cut;
  const receipt=$('#receipt');receipt.replaceChildren();
  for(const [k,v] of [['Выручка',g.gross],['Реклама и команда',-costs],['Доля эксперта',-cut],['Тебе',g.net]]){
   const a=document.createElement('span'),b=document.createElement('b');
   a.textContent=k;b.textContent=rub(v);receipt.append(a,b)
  }
  info='';
  action='Запуск № '+(g.round+1)
 }
 $('#info').hidden=!info;$('#tag').textContent=tag;$('#heading').textContent=title;$('#info').textContent=info;$('#action').textContent=action;
}
function change(next){
 state=next;club.mode(next);syncTrack();ui();
 if(['lost','won','menu'].includes(next))clearSaved();else checkpoint();
 if(next!=='run')window.ArcadeHaptics?.stop();
 if(next==='run')document.activeElement?.blur();
 if(modals.includes(next))$('#action').focus({preventScroll:true});
 previous=0;lastPaint=-1;scene(animationClock);
 if(!frame&&!document.hidden)frame=requestAnimationFrame(loop)
}
function aim(i){
 if(i<0||i>3||!['menu','run'].includes(state))return;
 if(state==='menu'){preview=i;scene(animationClock);buzz('select');return}
 if(g.pos===i||g.ended)return;
 g.pos=i;
 if(g.tutorial&&i===0){
  g.tutorial=false;save('taught','yes');g.time=g.travel*.77;g.note='Корзина останется здесь';g.noteUntil=g.time+2.2;
  record('learned')
 }
 buzz('select');fx(330+i*65,320+i*60,.045,.02);
 ui();scene(animationClock)
}
function pause(){
 if(state!=='run')return;
 record('pause');change('pause')
}
function resume(){
 if(state!=='pause')return;
 wake();record('resume');change('run')
}
function home(){
 record('exit');g=null;preview=0;change('menu')
}
function proceed(){
 if(state==='pause')resume();
 else if(state==='won')start(g.round+1);
 else if(state==='lost')start();
 else if(state==='day'){wake();setDay(g.day+1)}
}
function back(){
 if(state==='run')pause();
 else if(state==='pause')resume();
 else if(state!=='menu')home()
}
function result(e){
 const match=g.pos===e.lane;
 const refund=e.kind==='refund',life=e.kind==='life',golden=e.kind==='gold';
 const miss=!match&&!refund&&!life,bad=miss||match&&refund;
 g.last=e.lane;g.lastLoss=bad;g.bad=bad;g.miss=miss;g.flash=g.time+Math.min(.58,(g.list[g.next]?.at-g.time||1)*.86);
 if(bad){
  g.lives--;g.combo=0;g.pain=g.time+.48;
  if(miss)g.missed++;else g.refunds++;
  g.points='−1';g.note=miss?'Мимо кассы!':'Возврат! Не лови красные';
  fx(310,70,.22,.07,'sawtooth');buzz('hurt');record(miss?'miss':'refund');
  if(!lowMotion)field.animate?.([{transform:'translateX(-4px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:125,iterations:1});
 }else if(refund||life&&!match){
  g.note=refund?'Возврат прошёл мимо':'Бонус укатился';
  g.points=refund?'УФ!':'';
  if(!refund)g.flash=g.time;
  if(refund)fx(480,650,.07,.025,'sine')
 }else{
  const bonus=life&&g.lives<3;
  const gain=bonus?0:golden?15000:5000;
  if(bonus)g.lives++;
  g.gross+=gain;g.caught++;g.combo++;
  if(g.gross>maxGross){maxGross=g.gross;save('best',maxGross)}
  g.happy=g.time+.41;
  g.points=bonus?'+1':'+'+gain.toLocaleString('ru-RU');
  g.note=bonus?'Ещё одна жизнь!':golden?'Полная оплата!':g.combo>=5?'Серия оплат × '+g.combo:'Предоплата в кассе';
  buzz(bonus||golden?'bonus':'land');
  fx(golden?890:570,golden?1330:840,.095,.044);
  if(golden||life)fx(1160,1530,.12,.038,'triangle',.08)
 }
 if(life||golden)record('bonus',{kind:e.kind,taken:match});
 g.noteUntil=g.time+1.1;
 if(g.next%5===0)record('progress');
}
function tick(dt){
 if(g.tutorial)return;
 g.played+=dt;g.time+=dt;
 for(let i=g.next;i<g.list.length;i++){
  const item=g.list[i];if(item.at-g.time>g.travel)break;
  if(!item.reported&&['gold','life'].includes(item.kind)){item.reported=true;record('drop',item)}
 }
 if(g.ended){
  if(g.time<g.ended)return;
  const finish=!g.lives?'lost':g.day===4?'won':'day';
  g.ended=0;change(finish);record(finish);
  buzz(finish==='lost'?'loss':'win');
  fx(finish==='lost'?260:470,finish==='lost'?65:1120,.36,.065,'triangle');
  return
 }
 const e=g.list[g.next],left=e.at-g.time;
 if(left<=0){
  g.next++;result(e);
  if(!g.lives||g.next>=g.list.length)g.ended=g.time+.63;
  if(g.lives)checkpoint();else clearSaved();
  return
 }
 if(e.kind==='refund'&&left<1.22){
  g.note='Пропусти красное!';g.noteUntil=e.at;g.bad=true
 }else if(e.kind==='life'&&left<1.2){
  g.note=g.lives<3?'Зелёное даёт жизнь':'Зелёное даст 5 000';g.noteUntil=e.at;g.bad=false
 }else if(!g.burst&&g.day>=2&&g.next===g.list.length-5){
  g.note='Рилс залетел!';g.noteUntil=e.at;g.burst=true
 }
}
function loop(ms){
 frame=0;if(document.hidden)return;
 const dt=previous?Math.min(.09,(ms-previous)/1000):0;
 if(ms-lastPaint<(state==='menu'||g?.tutorial?120:39)&&lastPaint>=0){frame=requestAnimationFrame(loop);return}
 lastPaint=previous=ms;animationClock=ms/1000;
 if(state==='run')tick(dt);
 if(state==='run'||state==='menu'){
  scene(animationClock);
  if(!frame)frame=requestAnimationFrame(loop)
 }
}
$('#start').onclick=()=>start();
$('#action').onclick=proceed;
$('#home').onclick=home;
$('#pause').onclick=back;
$('#close').onclick=resume;
$('#panel').onclick=e=>{if(e.target===$('#panel'))resume()};
let sharing=false;
$('#share').onclick=async()=>{
 if(sharing||!['lost','won'].includes(state))return;
 const current=g;
 const text=state==='won'?'Мой запуск принёс '+rub(g.gross)+'. Чистыми мне осталось '+rub(g.net)+'!':
  'Мой запуск на яйцах — день '+(g.day+1)+' из 5, выручка '+rub(g.gross)+'.';
 const url=club.wolfInvite((g.round-1)*5+g.day+1,g.gross);
 const payload={title:'Запуск на яйцах',text:text+' А сколько поймаешь ты?',url};
 record('share_open');sharing=true;
 try{
  try{
   const native=club.nativeShare(payload.text,url);
   if(native){await native;record('shared');return}
  }catch(e){if(e.name==='AbortError')return}
  if(navigator.share){await navigator.share(payload);record('shared');return}
 }catch(e){if(e.name==='AbortError')return}
 finally{sharing=false}
 if(current!==g)return;
 try{await navigator.clipboard.writeText(payload.text+' '+url);$('#share').textContent='Скопировано';record('copied')}
 catch{if(current!==g)return;$('#ticket').classList.add('manual');$('#copy').value=url;$('#copy').hidden=false;$('#copy').focus();$('#copy').select()}
};
pads.forEach((btn,i)=>{
 btn.onpointerdown=e=>{
  if(e.button!==0)return;
  e.preventDefault();recoverAudio();aim(i);
 };
 btn.onclick=e=>{if(e.detail===0)aim(i)}
});
field.onpointerdown=e=>{
 if(!['run','menu'].includes(state))return;
 const b=field.getBoundingClientRect();
 const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
 const u=turned?y:x,v=turned?1-x:y;
 if(u<.36||u>.64)aim(Number(u>.5)+2*Number(v>.49))
};
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
 if(e.code==='Escape'){e.preventDefault();club.back();return}
 if(e.code==='KeyP'){e.preventDefault();back();return}
 if(e.code==='Space'&&!e.target.matches('button,input')){
  e.preventDefault();if(state==='menu')start();else if(state==='run')pause();else proceed();return
 }
 const a=['KeyQ','KeyE','KeyA','KeyD'].indexOf(e.code);
 if(a>=0){aim(a);return}
 if(state!=='run')return;
 const arrows={ArrowLeft:g.pos&2,ArrowRight:g.pos|1,ArrowUp:g.pos&1,ArrowDown:g.pos|2};
 if(e.code in arrows){e.preventDefault();aim(arrows[e.code])}
});
function sleep(){
 pause();cancelAnimationFrame(frame);frame=0;
}
window.addEventListener('blur',pause);
window.addEventListener('pagehide',sleep);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)sleep();else if(state==='menu'&&!frame)frame=requestAnimationFrame(loop)
});
window.addEventListener('pageshow',()=>{if(state==='menu'&&!frame)frame=requestAnimationFrame(loop)});
if(access){
 try{
  if(!restore())change('menu');
  club.ready(window)
 }catch(e){club.broken(window)}
}
