'use strict';
let g=null,time=0,state='menu',last=0,raf=0,drawn=-80,sparks=[];
const buttons=Array.from(document.querySelectorAll('#keys button'));
const pulse=k=>window.ArcadeHaptics?.pulse(k);
const keyFor=k=>'tower1.'+(k==='best'||k==='saved'||k==='route'?access?.owner+'.':'')+k;
const saveKey=keyFor('saved');
function updateBack(){
 $('#back').hidden=state!=='menu'||!!club?.nativeBack();
 $('#brand').hidden=!$('#back').hidden
}
$('#back').onclick=()=>club.back();
function arcadeBack(){
 if(state==='menu')return false;
 back();return true
}
function stopArcade(){sleep();window.ArcadeHaptics?.stop()}
function resumeInsights(){
 try{parent.GameInsights?.open('tower',!!g)}catch{}
 if(g&&!['won','lost'].includes(state))track('start','resume')
}
function track(kind,ref){
 if(!g)return;
 const data={level:Math.min(100000,g.tower),wave:g.stage==='task'?2:1,score:Math.min(g.score,2e9),
  hp:g.hp,sec:Math.min(2678400,Math.floor(g.played||0)),ref:ref||(g.stage==='task'?g.job:'floor.'+g.floor)};
 try{
  const log=parent.GameInsights;
  if(kind==='start')log?.start('tower',data);
  else log?.emit(kind,data)
 }catch{}
}
const drops=['','pass','fast','heart','case','coffee'];
const dropName=tile=>tile===6?localPerks[g.building][0]:drops[tile];
function checkDrop(){
 const floor=g.floor+1;
 if(g.stage!=='up'||floor>g.top||g.seen===floor)return;
 g.seen=floor;
 for(const tile of g.rows[floor])if(tile>0)track('drop',dropName(tile))
}
function read(k){try{return localStorage.getItem(keyFor(k))}catch{return null}}
function save(k,v){try{localStorage.setItem(keyFor(k),v)}catch{}}
let record=Number(read('best'))||0;
function theme(light){
 document.documentElement.classList.toggle('light',light);$('#theme').setAttribute('aria-pressed',String(light));
}
theme((read('theme')||parent.document.documentElement.dataset.theme)==='light');
$('#theme').onclick=()=>{const l=!document.documentElement.classList.contains('light');theme(l);save('theme',l)};
let ac,silent=read('silent')==='true',musicOff=read('music')==='off';
const song=new Audio();song.loop=true; song.preload='none';song.src='up.mp3';song.volume=.44;
function soundUI(){
 for(const [id,off,noun] of [['#music',musicOff,'музыку'],['#mute',silent,'эффекты']]){
  const el=$(id);el.classList.toggle('off',off);el.setAttribute('aria-label',(off?'Включить ':'Выключить ')+noun)
 }
}
function wake(){
 try{
  if(navigator.audioSession)navigator.audioSession.type=silent&&musicOff?'auto':'playback';
  if(!silent){
   ac??=new (window.AudioContext||window.webkitAudioContext)();
   if(ac.state==='suspended')ac.resume().catch(()=>{})
  }
 }catch{}
}
function fx(f,to,len=.095,vol=.035,type='square',delay=0){
 if(silent||!ac||ac.state!=='running')return;
 const o=ac.createOscillator(),a=ac.createGain(),now=ac.currentTime+delay;
 o.type=type;o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(to,now+len);
 a.gain.value=vol;a.gain.exponentialRampToValueAtTime(.0001,now+len);
 o.connect(a);a.connect(ac.destination);o.start(now);o.stop(now+len)
}
function music(){
 soundUI();
 if(musicOff||document.hidden||state!=='run'){song.pause();return}
 if(song.paused)song.play().catch(()=>{})
}
$('#mute').onclick=()=>{silent=!silent;save('silent',silent);wake();soundUI();fx(320,680)};
$('#music').onclick=()=>{musicOff=!musicOff;save('music',musicOff?'off':'on');wake();music()};
const modal=()=>!['run','menu'].includes(state);
const nextChoice=items=>items[Math.floor(Math.random()*items.length)];
let previous;
try{
 const r=JSON.parse(read('route'));
 if(r&&district[r.building]&&Object.hasOwn(tasks,r.job)&&Array.isArray(r.buildings)&&r.buildings.every(i=>district[i])&&
    Array.isArray(r.jobs)&&r.jobs.every(k=>Object.hasOwn(tasks,k)))previous=r
}catch{}
function checkpoint(){
 try{
  if(!g||state==='menu'||state==='lost')sessionStorage.removeItem(saveKey);
  else sessionStorage.setItem(saveKey,JSON.stringify({g,mode:state,at:Date.now()}))
 }catch{}
}
function resumeSaved(){
 try{
  const v=JSON.parse(sessionStorage.getItem(saveKey));
  if(v&&Date.now()-v.at<86400000&&v.g?.hp>0&&v.g.floor>=1&&v.g.floor<=(v.g.top||30)&&v.g.rows?.length===(v.g.top||30)+1){
   g=v.g;upgradeSave(g);
   if(g.stage==='task'&&!g.trial)g.trial=newTrial(g);
   mode(['roof','won'].includes(v.mode)?v.mode:'pause');return
  }
 }catch{}
 mode('menu')
}
function stats(){
 const task=g.stage==='task',q=g.trial;
 const metric=!task?g.floor+'/'+g.top:g.job==='lift'?(liftFloor(g)<1?'P':String(liftFloor(g))):
   g.job==='signal'?Math.floor(q.done*10)/10+' / 3':q.done+'/'+q.total;
 const el=$('#floor');
 if(el.textContent!==metric)el.textContent=metric;
 $('#metric').textContent=task?tasks[g.job].unit:district[g.building].name;
 $('#points').textContent=g.score;heads()
}
function message(txt,d=.85){
 g.notice=txt;g.noticeTime=d;
 $('#popup').textContent=txt;$('#popup').hidden=!txt
}
function note(){
 if(g.stage==='task'){
  const q=g.trial;
  if(g.cool>0)return 'Ещё попытка';
  if(q.grace>0)return 'Приготовься';
  switch(g.job){
   case 'paper':return 'Портфель под белый лист';
   case 'pin':return q.show?'Запомни номер':'Повтори номер';
   case 'call':return 'Жми под зелёной трубкой';
   case 'run':return 'На зелёной полосе — прыгай!';
   case 'signal':return 'Держи сигнал в зелёной зоне';
   case 'lift':return g.moving?'Тормози в зелёной зоне':'Остановись на '+g.target+'-м этаже'
  }
 }
 if(g.gate)return 'Дважды нажми под замком';
 if(!g.started)return 'Жми под окном со стрелкой';
 if(g.floor===g.top)return 'Ты на крыше!';
 const row=g.rows[g.floor+1];
 if(row.includes(6))return localPerks[g.building][1];
 if(row.includes(4)&&row.includes(5))return 'Очки ×2 или кофе для охраны';
 if(g.race>0)return 'Ещё '+g.rushLeft+' эт. за '+Math.ceil(g.race)+' с · +500';
 if(row.includes(1))return 'Пропуск защитит от удара';
 if(row.includes(2))return 'Две стрелки — вверх на 3 этажа';
 if(row.includes(3))return 'Сердце даст жизнь';
 if(row.includes(4))return 'Портфель удвоит очки';
 if(row.includes(5))return 'Кофе задержит охрану';
 if(g.double>0)return 'Двойные очки · '+g.double;
 if(g.freeze>0)return 'Охрана пьёт кофе · '+g.freeze;
 if(g.orbit>0)return 'Двойные прыжки · '+g.orbit;
 if(g.shield)return g.shield===2?'Каска · 2 удара':g.shield===1?'Каска · 1 удар':'Пропуск в кармане';
 if(g.heat>.74)return 'Охрана догоняет!';
 return g.combo>=4?'Серия '+g.combo+' · Больше очков':'Прыгай к стрелкам'
}
function hints(){
 const s=note();if($('#tip').textContent!==s)$('#tip').textContent=s;
 if(g.stage==='task'){
  const label={lift:g.moving?'Тормоз':'Пуск',run:'Прыжок',signal:'Усилить'}[g.job];
  if(label&&$('#brake').textContent!==label)$('#brake').textContent=label;
  return
 }
 $('#meter div').style.transform='scaleX('+g.heat+')'
}
function mode(next){
 state=next;club.mode(next);main.dataset.mode=state;last=0;
 const menu=state==='menu',task=!menu&&g?.stage==='task',dialog=modal();
 const single=task&&['lift','run','signal'].includes(g.job);
 main.dataset.play=task?g.job:'up';
 if(menu){g=null;sparks=[];$('#best').textContent=record?'Рекорд · '+record+' очков':'Найди директора на крыше'}
 $('#launch').hidden=$('#title').hidden=!menu;
 $('#hud').hidden=$('#drive').hidden=$('#pause').hidden=menu;
 $('#keys').hidden=!!single;$('#chase').hidden=!!task;$('#brake').hidden=!single;
 buttons.forEach((b,i)=>{
  b.textContent=task&&g.job==='pin'?String(i+1):'';
  b.setAttribute('aria-label',task&&g.job==='pin'?String(i+1):['Слева','По центру','Справа'][i])
 });
 $('#shade').hidden=!dialog;
 for(const el of main.children)if(el.id!=='shade')el.inert=dialog;
 if(g){stats();hints();message(g.noticeTime>0?g.notice:'',g.noticeTime||0)}
 else $('#popup').hidden=true;
 if(dialog){
  const b=district[g.building],job=tasks[g.job];
  const summary='Башня '+g.tower+(task||next==='won'?' · '+b.name:' · Этаж '+g.floor+' из '+g.top)+'\nОчки '+g.score+' · Рекорд '+record;
  const lines={
   pause:['ПАУЗА','Передышка',summary+(task?'\n'+job.brief:''),'Продолжить'],
   roof:[b.role,job.title,job.lines[g.line].replace('{n}',g.target)+'\n'+job.brief,job.action],
   won:[b.name.toUpperCase(),'Договор подписан!',job.win+'\n'+summary,'Следующая башня'],
   lost:['КОНЕЦ ИГРЫ',task?job.loss:g.reason==='guard'?'Охрана догнала':'Тебя спустили',summary,'Ещё раз']
  };
  const [label,title,desc,action]=lines[next];
  $('#label').textContent=label;$('#heading').textContent=title;$('#desc').textContent=desc;$('#next').textContent=action;
  $('#portrait').hidden=!['won','roof'].includes(next);if(!$('#portrait').hidden)portrait(next==='won');
  $('#share').hidden=!['won','lost'].includes(next);$('#share').textContent='Поделиться';
  $('#leave').hidden=next!=='pause';
  $('#next').focus({preventScroll:true});$('#shade').scrollTop=0
 }
 music();navigation();size();checkpoint();schedule()
}
function start(tower=1){
 const score=tower===1?0:g.score,played=tower===1?0:g.played;
 const path=itinerary(tower===1?previous:g,!previous&&tower===1);
 previous=path;save('route',JSON.stringify(path));
 const top=Math.min(36,district[path.building].height+2*Math.floor((tower-1)/6));
 g={...path,tower,top,target:liftTarget(top),score,played,floor:1,lane:1,hp:3,shield:false,combo:0,heat:.05,started:false,facing:1,
  jump:null,stage:'up',stun:0,notice:'',noticeTime:0,finish:0,cool:0};
 Object.assign(g,route(g));
 sparks=[];wake();mode('run');if(tower===1)track('start','climb');
 track('wave','climb.'+g.building);pulse('select');fx(300,660,.19);
 message(district[g.building].title,1.8)
}
function points(n){
 g.score+=n;
 if(g.score>record){record=g.score;save('best',record)}
}
function burst(x,y,col){
 if(reduced)return;
 for(let i=0;i<16;i++)sparks.push({x,y,vx:Math.random()*124-62,vy:Math.random()*-105,s:1+i%3,life:.27+Math.random()*.22,color:i%3?col:white})
}
function hurt(reason){
 g.combo=0;g.heat=.12;g.reason=reason;
 if(g.shield){track('beat','protected');message(g.shield===true?'Пропуск сработал!':'Каска спасла!');g.shield=g.shield===2?1:false;pulse('shield');fx(700,300)}
 else{
  g.hp--;track('hit',reason+'.floor.'+g.floor);message(({paper:'Лист улетел!',spam:'Это спам!',pin:'Неверный номер!',call:'Не дозвонились!',run:'Осторожно, груз!',signal:'Время вышло!',guard:'Охрана догнала!',[-1]:'Он на совещании!',[-2]:'Ваш пропуск?',[-3]:'Оставайтесь на линии!',lift:'Мимо этажа!'})[reason],1.05);
  pulse(g.hp?'hurt':'loss');fx(270,50,.32,.06,'triangle')
 }
 g.stun=.48;stats();hints();checkpoint();
 if(!g.hp){track('loss',reason+'.floor.'+g.floor);mode('lost')}
}
function jump(lane){
 if(state!=='run'||g.stage!=='up'||g.jump||g.stun>0||g.floor>=g.top)return;
 if(!g.started)message('');
 g.started=true;
 const tile=g.rows[g.floor+1][lane];
 if(tile<0){
  burst(X+(lane-1)*65,botY-step*1.6,red);
  hurt(tile);return
 }
 if(g.gate){
  g.gate=false;g.heat=Math.max(.04,g.heat-.16);track('beat','gate.open');fx(530,1150);pulse('select');
  message('Открыто!',.4);hints();checkpoint();return
 }
 const rise=tile===6&&g.building===2?4:tile===2?3:g.orbit>0?2:1;
 const to=Math.min(g.top,g.floor+rise);
 if(g.lane!==lane)g.facing=lane>g.lane?1:-1;
 g.jump={time:0,lane,to,tile,dur:rise>1?.53:.225};
 pulse(tile?'bonus':'land');fx(350+g.combo%5*60,tile?1350:780,.13);
 buttons[lane].classList.add('pressed');setTimeout(()=>buttons[lane].classList.remove('pressed'),130);
 if(tile===2)message('Лифт · +3 этажа')
}
function land(){
 const {lane,to,tile}=g.jump;g.jump=null;
 const from=g.floor;
 g.combo++;points(((to-from)*100+Math.min(10,g.combo-1)*10+(tile?80:0))*(g.double>0?2:1));
 for(const k of ['double','freeze','dark','orbit'])if(g[k]>0)g[k]--;
 if(g.race>0&&(g.rushLeft-=to-from)<=0){
  g.race=0;points(500);track('beat','race.won');message('Спринт · +500');pulse('win')
 }
 g.lane=lane;g.floor=to;g.rows[to][lane]=0;
 g.heat=Math.max(.04,g.heat-.245);
 if(tile===6)takeLocal(g);
 if(tile===1&&g.shield!==2){g.shield=true;message('Есть пропуск!')}
 if(tile===3){g.hp=Math.min(3,g.hp+1);message(g.hp===3?'Все жизни на месте':'+1 жизнь')}
 if(tile===4){g.double=4;message('Очки ×2 на 4 прыжка')}
 if(tile===5){g.freeze=4;g.heat=.04;message('Кофе для охраны!')}
 if(tile)track('bonus',dropName(tile));
 for(let f=from+1;f<=to;f++){
  const event=g.events[f];
  if(!event||to>=g.top)continue;
  track('beat',event+'.floor.'+to);
  if(event==='lights'){g.dark=4;message('Погас свет!',1.1);fx(630,60,.32)}
  if(event==='gate'){g.gate=true;message('Турникет!',1);pulse('alarm')}
  if(event==='race'){g.race=Math.max(2.6,4-.13*(g.tower-1));g.rushLeft=Math.min(4,g.top-to);message('Спринт на '+g.rushLeft+' эт.');fx(600,930)}
 }
 if(tile===6)message(localPerks[g.building][2],1.3);
 track('beat');checkDrop();
 if(tile)fx(560,1120,.14,.045,'triangle');
 burst(X+(lane-1)*65,botY-step*.45,tile?sun:mint);
 if(to===g.top){track('pass','roof.'+g.job);g.finish=.6;message('Директор на крыше!');pulse('win');fx(440,1350,.38)}
 stats();hints();checkpoint()
}
function beginTask(){
 Object.assign(g,{stage:'task',shield:false,notice:'',noticeTime:0,cool:0,stun:0});
 g.trial=newTrial(g);
 mode('run');track('wave',g.job)
}
function resolveTrial(result){
 if(!result)return;
 if(result==='win'){
  points(1000+g.hp*150);pulse('win');fx(460,1550,.45);track('result','signed.'+g.job);mode('won');return
 }
 if(result==='miss'||result==='spam'){
  g.cool=.8;g.moving=false;hurt(result==='spam'?'spam':g.job);return
 }
 if(result==='step'){
  pulse('bonus');fx(480+g.trial.done*85,940,.1);track('beat',g.job+'.'+g.trial.done);checkpoint()
 }else if(result==='ready'){pulse('select');fx(390,710)}
 else{pulse('land');fx(result==='jump'?210:390,720,.09,.024)}
 stats();hints()
}
function interact(lane){
 if(state!=='run')return;
 if(g.stage==='up'){if(lane!=null)jump(lane);return}
 if(g.cool>0||g.stun>0)return;
 const keys=!$('#keys').hidden;
 if(keys!==(lane!=null))return;
 resolveTrial(trialInput(g,lane))
}
function runTask(dt){
 const q=g.trial;
 if(g.cool>0){
  g.cool-=dt;
  if(g.cool<=0){resetTrial(g);hints();stats();checkpoint()}
  return
 }
 const prev=g.job==='pin'?shownDigit(q):-1;
 const result=trialTime(g,dt);
 if(g.job==='pin'&&prev!==shownDigit(q)&&shownDigit(q)>=0)fx(480+shownDigit(q)*160,660,.17);
 resolveTrial(result);
 if(g.job==='lift'||g.job==='signal'){
  const metric=g.job==='lift'?liftFloor(g):Math.floor(q.done*10);
  if(metric!==q.metric){q.metric=metric;stats()}
 }
 if(q.grace>0||$('#tip').textContent==='Приготовься')hints()
}
function tick(dt){
 g.played+=dt;
 for(const a of sparks){a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=260*dt;a.life-=dt}
 if(sparks.length)sparks=sparks.filter(a=>a.life>0);
 if(g.noticeTime>0&&(g.noticeTime-=dt)<=0)$('#popup').hidden=true;
 if(g.stun>0){g.stun-=dt;return}
 if(g.stage==='task'){runTask(dt);return}
 if(g.race>0&&(g.race-=dt)<=0){track('beat','race.time');message('Спринт окончен',.7)}
 if(g.finish>0){g.finish-=dt;if(g.finish<=0)mode('roof');return}
 if(g.jump){g.jump.time+=dt;if(g.jump.time>=g.jump.dur)land();return}
 if(!g.started)return;
 const pace=g.freeze>0?0:Math.min(.86,.21+.014*g.floor+.065*(g.tower-1))*(g.gate?.55:1);
 g.heat=Math.min(1,g.heat+dt*pace);
 if(g.heat>=1)hurt('guard');
 else{
  window.ArcadeHaptics?.danger(g.heat>.72?g.heat:0);
  hints()
 }
}
function pause(){
 if(state==='run'){track('pause');mode('pause');window.ArcadeHaptics?.stop()}
}
function back(){
 if(state==='run')pause();
 else if(state==='pause'){
  if(g.roofPaused){g.roofPaused=false;track('resume','roof');mode('roof');return}
  if(g.stage==='task'){
   g.trial.grace=.75;
   if(g.job==='pin'&&g.trial.show)g.trial.elapsed=0
  }
  track('resume');wake();mode('run')
 }
 else if(state==='roof'){g.roofPaused=true;track('pause','roof');mode('pause')}
 else if(state!=='menu')mode('menu')
}
function navigation(){updateBack()}
function resize(){size()}
$('#pause').onclick=pause;$('#close').onclick=back;$('#start').onclick=()=>start();
$('#next').onclick=()=>{wake();if(state==='pause')back();else if(state==='roof')beginTask();else start(state==='won'?g.tower+1:1)};
$('#leave').onclick=()=>{track('end','menu');mode('menu')};
// The last jump may open the result before the same touch is released.
let shadePress=null;
const dialogLayer=$('#shade');
document.addEventListener('pointerdown',e=>{shadePress=dialogLayer.contains(e.target)?e.target:null},true);
dialogLayer.addEventListener('click',e=>{
 if(e.detail&&(!shadePress||!shadePress.isConnected)){
  e.preventDefault();e.stopImmediatePropagation();return
 }
 if(e.target===dialogLayer&&shadePress===dialogLayer)back()
},true);
$('#brake').onpointerdown=e=>{if(e.isPrimary&&e.button===0)interact()};
$('#brake').onclick=e=>{if(e.detail===0)interact()};
$('#share').onclick=async()=>{
 track('share');
 const url=club.towerInvite(g.tower,g.score);
 const text='Дозвонись до ЛПР · Башня '+g.tower+' · '+(state==='won'?'Договор подписан!':g.stage==='task'?tasks[g.job].title:g.floor+'-й этаж')+' Мой счёт — '+g.score+'. А ты доберёшься до директора?';
 try{
  const native=club.nativeShare(text,url);
  if(native)await native;else if(navigator.share)await navigator.share({text,url});
  else{await navigator.clipboard.writeText(text+' '+url);$('#share').textContent='Скопировано'}
  track('shared')
 }catch(e){if(e.name!=='AbortError')window.prompt('Скопируй результат',text+' '+url)}
};
buttons.forEach((b,i)=>{
 b.onpointerdown=e=>{if(e.isPrimary&&e.button===0)interact(i)};
 b.onclick=e=>{if(e.detail===0)interact(i)}
});
$('#view').onpointerdown=e=>{
 if(state!=='run'||!e.isPrimary||e.button!==0||$('#keys').hidden)return;
 const x=(e.clientX-main.getBoundingClientRect().x)/unit;
 interact(clamp(1+round((x-X)/65),0,2))
};
window.addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='Escape'){club.back();return}
 if(state!=='run')return;
 if(e.code==='Space'&&!$('#brake').hidden&&!e.target.closest('button')){e.preventDefault();interact();return}
 const a=['ArrowLeft','ArrowUp','ArrowRight','Digit1','Digit2','Digit3'].indexOf(e.code);
 if(a>=0){e.preventDefault();interact(a%3)}
});
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(loop)}
function loop(now){
 raf=0;if(document.hidden)return;
 const dt=last?clamp((now-last)/1000,0,.06):0;last=now;
 if(!reduced||state==='run')time+=dt;
 if(state==='run')tick(dt);
 if(now-drawn>=(state==='run'?14:32)){paint();drawn=now}
 if(state==='run'||state==='menu'&&!reduced)schedule()
}
function sleep(){pause();checkpoint();cancelAnimationFrame(raf);raf=0;song.pause()}
window.addEventListener('pagehide',sleep);window.addEventListener('blur',pause);
window.addEventListener('pageshow',()=>{navigation();resize();schedule()});
document.addEventListener('visibilitychange',()=>document.hidden?sleep():schedule());
window.addEventListener('arcadeinsets',resize);
window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
if(access){
 try{resumeSaved();resize();document.fonts.ready.then(resize);club.ready(window)}
 catch{club.broken(window)}
}
