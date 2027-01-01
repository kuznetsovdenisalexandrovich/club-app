'use strict';
let g=null,time=0,state='menu',last=0,raf=0,drawn=-80,sparks=[];
const buttons=Array.from(document.querySelectorAll('#keys button'));
const pulse=k=>window.ArcadeHaptics?.pulse(k);
const keyFor=k=>'tower1.'+(k==='best'||k==='saved'?access?.owner+'.':'')+k;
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
 const data={level:Math.min(100000,g.tower),wave:g.stage==='lift'?2:1,score:Math.min(g.score,2e9),
  hp:g.hp,sec:Math.min(2678400,Math.floor(g.played||0)),ref:ref||'floor.'+g.floor};
 try{
  const log=parent.GameInsights;
  if(kind==='start')log?.start('tower',data);
  else log?.emit(kind,data)
 }catch{}
}
const drops=['','pass','fast','heart'];
function checkDrop(){
 const floor=g.floor+1;
 if(g.stage!=='up'||floor>30||g.seen===floor)return;
 const tile=g.rows[floor].find(x=>x>0);
 if(tile){g.seen=floor;track('drop',drops[tile])}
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
const direction=()=>Math.floor(Math.random()*3);
function floors(tower){
 const rows=[null,[0,0,0]];let lastSafe=1;
 for(let f=2;f<=30;f++){
  const lane=(lastSafe+nextChoice([1,2]))%3;
  const enemy=f<=6?-1:f<=12?-2:f%4===0?-3:nextChoice([-1,-2]);
  const row=[enemy,enemy,enemy];row[lane]=0;
  if(f===2||f===4||f%5===0||f<12&&Math.random()<.54){
   const b=(lane+nextChoice([1,2]))%3;
   row[b]=f===4||f===15?1:f===10||f===20?2:f===25?3:0
  }
  rows.push(row);lastSafe=lane
 }
 return rows
}
function checkpoint(){
 try{
  if(!g||state==='menu'||state==='lost')sessionStorage.removeItem(saveKey);
  else sessionStorage.setItem(saveKey,JSON.stringify({g,mode:state,at:Date.now()}))
 }catch{}
}
function resumeSaved(){
 try{
  const v=JSON.parse(sessionStorage.getItem(saveKey));
  if(v&&Date.now()-v.at<86400000&&v.g?.hp>0&&v.g.floor>=1&&v.g.floor<=30&&v.g.rows?.length===31){
   g=v.g;mode(['roof','won'].includes(v.mode)?v.mode:'pause');return
  }
 }catch{}
 mode('menu')
}
function stats(){
 $('#floor').textContent=g.stage==='lift'?(g.pos>30.5/36?'P':String(30-round(36*g.pos))):g.floor+'/30';
 $('#points').textContent=g.score;heads();
}
function message(txt,d=.85){
 g.notice=txt;g.noticeTime=d;
 $('#popup').textContent=txt;$('#popup').hidden=!txt
}
function note(){
 if(g.stage==='lift')return g.cool>0?'Ещё попытка':g.moving?'Жми в зелёной зоне':'Останови лифт на 1-м этаже';
 if(!g.started)return 'Жми под окном со стрелкой';
 if(g.floor===30)return 'Ты на крыше!';
 const row=g.rows[g.floor+1];
 if(row.includes(1))return 'Пропуск защитит от удара';
 if(row.includes(2))return 'Две стрелки — вверх на 3 этажа';
 if(row.includes(3))return 'Сердце даст жизнь';
 if(g.shield)return 'Пропуск в кармане';
 if(g.heat>.74)return 'Охрана догоняет!';
 return g.combo>=4?'Серия '+g.combo+' · Больше очков':'Прыгай к стрелкам'
}
function hints(){
 const s=note();if($('#tip').textContent!==s)$('#tip').textContent=s;
 if(g.stage==='lift'){
  $('#brake').textContent=g.moving?'Тормоз':'Пуск';
  return
 }
 $('#meter div').style.transform='scaleX('+g.heat+')'
}
function mode(next){
 state=next;club.mode(next);main.dataset.mode=state;last=0;
 const menu=state==='menu',lift=g?.stage==='lift',dialog=modal();
 if(menu){g=null;sparks=[];$('#best').textContent=record?'Рекорд · '+record+' очков':'Директор ждёт на 30-м этаже'}
 $('#launch').hidden=$('#title').hidden=!menu;
 $('#hud').hidden=$('#drive').hidden=$('#pause').hidden=menu;
 $('#keys').hidden=$('#chase').hidden=!!lift;$('#brake').hidden=!lift;
 $('#shade').hidden=!dialog;
 for(const el of main.children)if(el.id!=='shade')el.inert=dialog;
 if(g){stats();hints();message(g.noticeTime>0?g.notice:'',g.noticeTime||0)}
 else $('#popup').hidden=true;
 if(dialog){
  const summary='Башня '+g.tower+(next==='won'?'':' · Этаж '+(g.stage==='lift'?'лифт':g.floor+' из 30'))+'\nОчки '+g.score+' · Рекорд '+record;
  const lines={
   pause:['ПАУЗА','Передышка',summary,'Продолжить'],
   roof:['ГЕНДИРЕКТОР','Я этим не занимаюсь','«Позвоните в отдел закупок. Они на первом этаже».','В лифт'],
   won:['ОТДЕЛ ЗАКУПОК','Договор подписан!','«А что же вы сразу к нам не зашли?»\n'+summary,'Следующая башня'],
   lost:['КОНЕЦ ИГРЫ',g.stage==='lift'?'Лифт застрял':g.reason==='guard'?'Охрана догнала':'Тебя спустили',summary,'Ещё раз']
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
 g={tower,score,played,floor:1,lane:1,hp:3,shield:false,combo:0,heat:.05,started:false,facing:1,
  rows:floors(tower),jump:null,stage:'up',stun:0,notice:'',noticeTime:0,finish:0,cool:0};
 sparks=[];wake();mode('run');if(tower===1)track('start','climb');track('wave','climb');pulse('select');fx(300,660,.19)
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
 if(g.shield){track('beat','protected');g.shield=false;message('Пропуск сработал!');pulse('shield');fx(700,300)}
 else{
  g.hp--;track('hit',reason+'.floor.'+g.floor);message(({guard:'Охрана догнала!',[-1]:'Он на совещании!',[-2]:'Ваш пропуск?',[-3]:'Оставайтесь на линии!',lift:'Мимо этажа!'})[reason],1.05);
  pulse(g.hp?'hurt':'loss');fx(270,50,.32,.06,'triangle')
 }
 g.stun=.48;stats();hints();checkpoint();
 if(!g.hp){track('loss',reason+'.floor.'+g.floor);mode('lost')}
}
function jump(lane){
 if(state!=='run'||g.stage!=='up'||g.jump||g.stun>0||g.floor>=30)return;
 g.started=true;
 const tile=g.rows[g.floor+1][lane];
 if(tile<0){
  burst(X+(lane-1)*65,botY-step*1.6,red);
  hurt(tile);return
 }
 const to=Math.min(30,g.floor+(tile===2?3:1));
 if(g.lane!==lane)g.facing=lane>g.lane?1:-1;
 g.jump={time:0,lane,to,tile,dur:tile===2?.55:.225};
 pulse(tile?'bonus':'land');fx(350+g.combo%5*60,tile?1350:780,.13);
 buttons[lane].classList.add('pressed');setTimeout(()=>buttons[lane].classList.remove('pressed'),130);
 if(tile===2)message('Лифт · +3 этажа')
}
function land(){
 const {lane,to,tile}=g.jump;g.jump=null;
 g.combo++;points((to-g.floor)*100+Math.min(10,g.combo-1)*10+(tile?80:0));
 g.lane=lane;g.floor=to;g.rows[to][lane]=0;
 g.heat=Math.max(.04,g.heat-.245);
 if(tile===1){g.shield=true;message('Есть пропуск!')}
 if(tile===3){g.hp=Math.min(3,g.hp+1);message(g.hp===3?'Все жизни на месте':'+1 жизнь')}
 if(tile)track('bonus',drops[tile]);
 track('beat');checkDrop();
 if(tile)fx(560,1120,.14,.045,'triangle');
 burst(X+(lane-1)*65,botY-step*.45,tile?sun:mint);
 if(to===30){track('pass','roof');g.finish=.6;message('Директор на крыше!');pulse('win');fx(440,1350,.38)}
 stats();hints();checkpoint()
}
function goDown(){
 Object.assign(g,{stage:'lift',shield:false,pos:0,moving:false,notice:'',noticeTime:0,cool:0,stun:0,
 zone:Math.max(.05,.085-(g.tower-1)*.007)});
 mode('run');track('wave','lift')
}
function brake(){
 if(state!=='run'||g.stage!=='lift'||g.cool>0)return;
 if(!g.moving){g.moving=true;g.pos=0;g.speed=Math.min(.91,.53+.05*(g.tower-1));pulse('boost');fx(160,450,.35);hints();return}
 g.moving=false;
 if(Math.abs(g.pos-29/36)<=g.zone){
  g.pos=29/36;g.floor=1;points(1000+g.hp*150);pulse('win');fx(460,1550,.45);track('result','signed');mode('won')
 }else{g.cool=.8;hurt('lift')}
}
function tick(dt){
 g.played+=dt;
 for(const a of sparks){a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=260*dt;a.life-=dt}
 if(sparks.length)sparks=sparks.filter(a=>a.life>0);
 if(g.noticeTime>0&&(g.noticeTime-=dt)<=0)$('#popup').hidden=true;
 if(g.stun>0){g.stun-=dt;return}
 if(g.stage==='lift'){
  if(g.cool>0){g.cool-=dt;if(g.cool<=0){g.pos=0;hints();stats()}return}
  if(!g.moving)return;
  g.pos=Math.min(1,g.pos+dt*g.speed);stats();
  if(g.pos>=1)brake();
  return
 }
 if(g.finish>0){g.finish-=dt;if(g.finish<=0)mode('roof');return}
 if(g.jump){g.jump.time+=dt;if(g.jump.time>=g.jump.dur)land();return}
 if(!g.started)return;
 const pace=Math.min(.86,.21+.014*g.floor+.065*(g.tower-1));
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
 else if(state==='pause'){track('resume');wake();mode('run')}
 else if(state!=='menu')mode('menu')
}
function navigation(){updateBack()}
function resize(){size()}
$('#pause').onclick=pause;$('#close').onclick=back;$('#start').onclick=()=>start();
$('#next').onclick=()=>{wake();if(state==='pause')back();else if(state==='roof')goDown();else start(state==='won'?g.tower+1:1)};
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
$('#brake').onclick=brake;
$('#share').onclick=async()=>{
 track('share');
 const url=club.towerInvite(g.tower,g.score);
 const text='Дозвонись до ЛПР · Башня '+g.tower+' · '+(state==='won'?'Договор подписан!':g.floor+'-й этаж')+' Мой счёт — '+g.score+'. А ты доберёшься до директора?';
 try{
  const native=club.nativeShare(text,url);
  if(native)await native;else if(navigator.share)await navigator.share({text,url});
  else{await navigator.clipboard.writeText(text+' '+url);$('#share').textContent='Скопировано'}
  track('shared')
 }catch(e){if(e.name!=='AbortError')window.prompt('Скопируй результат',text+' '+url)}
};
buttons.forEach((b,i)=>{
 b.onpointerdown=e=>{if(e.isPrimary&&e.button===0)jump(i)};
 b.onclick=e=>{if(e.detail===0)jump(i)}
});
$('#view').onpointerdown=e=>{
 if(state!=='run'||!e.isPrimary||e.button!==0||g.stage==='lift')return;
 const x=(e.clientX-main.getBoundingClientRect().x)/unit;
 jump(clamp(1+round((x-X)/65),0,2))
};
window.addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='Escape'){club.back();return}
 if(state!=='run')return;
 if(e.code==='Space'&&g.stage==='lift'&&!e.target.closest('button')){brake();return}
 const a=['ArrowLeft','ArrowUp','ArrowRight','Digit1','Digit2','Digit3'].indexOf(e.code);
 if(a>=0){e.preventDefault();jump(a%3)}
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
window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
if(access){
 try{resumeSaved();resize();document.fonts.ready.then(resize);club.ready(window)}
 catch{club.broken(window)}
}
