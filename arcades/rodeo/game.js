'use strict';
let g,oldState,raf,stamp=0,painted=-500,flash=0;
let steering=null,keys=new Set(),record=Number(read('record'))||0;
const moods=['Спокойный','Скептик','Торопыга','Секретарь','Закупщик','Директор','Невозмутимый','Собственник','Финансист','Самый занятой'];
const strikes=['«Мне некогда!»','«Где взяли номер?»','«Дорого!»','«На почту!»','«Я на встрече!»','«У нас уже есть!»','«Я подумаю!»','«После праздников!»'];
const deal=n=>n%10===1&&n!==11?'встреча':n%10>=2&&n%10<=4&&!(n>=12&&n<=14)?'встречи':'встреч';
const pauseable=()=>['dial','hello','ride','mount','win','fall'].includes(state);
const modal=()=>state==='end'||state==='pause';
function saveRun(){
 try{
  if(!g||state==='menu')sessionStorage.removeItem(saveKey);
  else sessionStorage.setItem(saveKey,JSON.stringify({g,mode:state==='pause'?oldState:state,date:Date.now()}))
 }catch{}
}
function restore(){
 try{
  const v=JSON.parse(sessionStorage.getItem(saveKey));
  if(v?.g?.round>=1&&v.g.round<=10&&Date.now()-v.date<86400000&&v.g.tried<=300)return v
 }catch{}
}
function startDay(day=1){
 g={day,energy:80,bonuses:0,round:0,shield:false,tried:0,answers:0,wins:0,misses:0,elapsed:0,fx:0,pos:.5,target:.5,life:1,span:.38,secs:8};
 wake();nextSet();pulse('select')
}
function unset(){
 keys.clear();steering=null;
}
function score(){
 $('#dialed').textContent=g.tried+'/300';
 $('#picked').textContent=g.answers;
 $('#deals').textContent=g.wins
}
function size(){stage();if(winter)sizeTracks();paint(performance.now())}
function updateBack(){$('#back').hidden=state!=='menu'||!!club?.nativeBack()}
function navigation(){updateBack()}
$('#back').onclick=()=>club.back();
function arcadeBack(){
 if(modal()){back();return true}
 if(pauseable()){pause();return true}
 return false
}
function stopArcade(){sleep();window.ArcadeHaptics?.stop()}
const saveKey='rodeo1.'+access?.owner+'.suspended';
let tracking=false;
function resumeInsights(){
 tracking=true;
 try{parent.GameInsights?.open('rodeo',!!g&&state!=='menu')}catch{}
}
function track(kind,ref=kind){
 if(!tracking||!g)return;
 const data={level:Math.min(100000,(g.day-1)*10+g.round),wave:g.stageNo,score:g.wins,
  hp:g.stageNo===2?round(g.life*100):g.energy,sec:Math.min(2678400,Math.floor(g.played||0)),ref};
 try{
  const log=parent.GameInsights;
  if(kind==='start'||kind==='resume')log?.start('rodeo',data);
  else log?.emit(kind,data)
 }catch{}
}
function headline(upper,title){
 $('#sign').textContent=upper;$('#line').textContent=title
}
function mode(next){
 state=next;club.mode(next);
 unset();
 if(next!=='ride')window.ArcadeHaptics?.danger(0);
 stamp=0;main.dataset.mode=next;
 const burnout=next==='end'&&g.burnout;
 const menu=state==='menu',ice=burnout||['dial','hello'].includes(next);
 const ride=['ride','mount'].includes(next);
 if(!modal()||burnout){
  main.classList.toggle('frost',ice);
  main.classList.toggle('saddle',ride);
  $('#poster').hidden=$('#home').hidden=!menu;
  $('#readout').hidden=$('#score').hidden=menu;
  $('#calls').hidden=!ice;$('#ride').hidden=!ride;
  $('#pause').hidden=menu;
  $('#objection').hidden=next!=='ride';
  if(!menu)score()
 }
 $('#shade').hidden=!modal();
 for(const el of main.children)if(el.id!=='shade')el.inert=modal();
 if(menu){
  $('#best').textContent=record?'Рекорд за смену — '+record+' '+deal(record):'Назначь как можно больше встреч'
 }else if(ice&&!burnout){
  drawCall()
 }else if(ride){
  headline(next==='mount'&&!g.elapsed?'Удержи клиента '+g.secs+' сек.':'Клиент '+g.answers+'  /  '+moods[g.answers-1],next==='mount'?(g.elapsed?'Вернись в седло':g.shield?'Есть страховка!':'Назначь встречу!'):'Держись!');
  $('#guide').textContent=next==='mount'?'Веди бегунок пальцем':g.shield?'В зелёной зоне · Страховка':'Держись в зелёной зоне';
  if(next==='ride')showObjection();
  gauge()
 }else if(next==='win'||next==='fall'){
  headline(next==='win'?'«Хорошо, до встречи!»':'«Я вам перезвоню…»',next==='win'?'Встреча назначена!':'Клиент сорвался')
 }else if(modal()){
  const end=state==='end';
  if(burnout){
   headline('','');
   $('#energy').value=0;$('#pct').textContent='0%';$('#hint').textContent='';
   main.dataset.feedback='bad'
  }
  $('#heading').textContent=burnout?'Выгорел':end?'База обзвонена':'На удержании';
  $('#label').textContent='СМЕНА '+g.day;
  $('#summary').textContent=(burnout?'Мотивация на нуле.\n':'')+'Звонки '+g.tried+' из 300 · Ответы '+g.answers+'\nВстречи '+g.wins+' · Промахи '+g.misses+'\nБонусы '+g.bonuses+(end?' · Рекорд '+record:'');
  $('#next').textContent=burnout?'Попробовать ещё':end?'Новая смена':'Продолжить';
  $('#share').hidden=!end;
  $('#share').textContent='Поделиться';
  $('#homeBtn').hidden=end;
  $('#next').focus({preventScroll:true})
 }
 navigation();size();syncMusic();saveRun();schedule()
}
function pause(){
 if(!pauseable())return;
 track('pause',state);oldState=state;mode('pause');window.ArcadeHaptics?.stop()
}
function resume(){
 if(state!=='pause')return;
 if(oldState==='dial'&&!g.hold&&!g.relax&&g.queue[0].at-g.clock<.45){
  for(const note of g.queue)note.at+=.75
 }
 track('resume');wake();mode(oldState==='ride'?'mount':oldState)
}
function back(){
 if(state==='pause')resume();
 else if(state==='end')mode('menu');
 else pause()
}
const sample=arr=>arr[Math.floor(Math.random()*arr.length)];
const rewards={
 coffee:['Кофе',18],reel:['Рилсики',15],boss:['Шеф похвалил',21],pay:['Аванс',26]
};
const bonusOrder=Object.keys(rewards);
const hazards={
 hate:['Хейт','Нарвался на хейт',15],
 spam:['Спам','Спам в трубке',12],
 complaint:['Жалоба','Клиент пожаловался',18]
};
const riskOrder=Object.keys(hazards);
function resetPace(){
 g.nextRisk=g.index+(g.round===1?4:sample([4,5,6]));
 g.riskCount=0;g.ordinary=g.index;g.fraction=0;g.penalty=0;
 updatePace()
}
// Scale progression, keeping the opening beat and the physical limits intact.
const ramp=1.4;
const roundProgress=()=>ramp*(g.round-1);
function tempo(time){
 const start=.038*roundProgress()+Math.min(.08,(g.day-1)*.025*ramp);
 return Math.min(1,start+.62*ramp*clamp(time/16,0,1))
}
function updatePace(){
 g.speed=136+62*tempo(g.clock);
 g.window=32/g.speed
}
// The office track repeats every two seconds. Notes are spaced by multiples
// of one eighth note, with one full beat as the shortest possible interval.
function nextSet(){
 if(g.round===10){track('result','meetings');mode('end');return}
 g.round++;g.stageNo=1;
 if(g.round===1)track('start','shift');
 track('wave','calls');
 g.fx=0;g.shield=false;g.combo=0;g.index=0;
 g.relax=0;g.trackHit=-1;g.queue=[];g.clock=0;g.last=-1;g.hold=true;g.bonusWait=false;
 g.firstCoffee=g.round===1&&g.day===1;
 g.action='idle';g.effect=0;g.caption=g.round===1?'Начни обзвон':'Ещё 30 звонков';
 resetPace();
 g.queue.push({at:0,kind:'call',lane:g.round===1?1:sample([0,1,2])});
 fillQueue();
 mode('dial')
}
function nextLane(prev){
 return (prev+sample([1,2]))%3
}
function fillQueue(){
 while(g.queue.length<6){
  const n=++g.index,first=g.round===1&&n<=3;
  const prev=g.queue.at(-1),risk=n===g.nextRisk;
  let kind;
  if(risk){
   kind=riskOrder[(g.riskCount+g.round-1)%riskOrder.length];
   g.riskCount++;
   g.nextRisk+=sample(roundProgress()<4?[6,7,8]:[5,6,7])
  }else{
   const i=++g.ordinary;
   kind=i%5===2?bonusOrder[(2*(g.round-1)+Math.floor(i/5))%4]:'call'
  }
  // Quantize the shortening interval to the beat, keeping its fractional
  // remainder so that the average spacing changes smoothly.
  const pace=tempo(prev.at);
  let delay;
  if(first||['boss','reel'].includes(prev.kind))delay=1;
  else if(risk||hazards[prev.kind])delay=pace<.45?1:.75;
  else{
   const units=4-2*pace+g.fraction;
   const beats=clamp(round(units),2,4);
   g.fraction=units-beats;
   delay=beats*.25
  }
  const lane=first&&n<3?[1,0,2][n]:nextLane(prev.lane);
  g.queue.push({kind,lane,at:prev.at+delay})
 }
}
function drawCall(){
 if(state==='dial'&&!g.relax){
  const first=g.queue[0];
  if(first.kind!=='call'&&!first.seen){first.seen=true;track('drop',first.kind)}
 }
 const ok=state==='hello';
 const danger=state==='dial'&&!g.relax&&hazards[g.queue[0].kind];
 const label=danger?danger[0]:g.penalty?'Минус '+g.penalty+' мотивации':g.relax?'Перерыв':ok?'Дозвонился!':g.bonusWait?'Лови бонус':g.combo>1?'Серия '+g.combo:'Холодные звонки';
 headline(label,danger?'Не нажимай!':g.caption);
 $('#hint').textContent=danger?'Пропусти ромб с крестом':g.relax?'Отдых · '+Math.ceil(g.relax)+' сек.':g.bonusWait?'Нажми на кофе':ok?'Готовься к родео':g.hold?'Нажми на трубку в круге':'Жми, когда значок в круге';
 for(const track of tracks)track.setAttribute('aria-disabled',String(!!g.relax||ok));
 $('#energy').value=g.energy;
 $('#energy').style.setProperty('--fill',g.energy<=25?'#ff5368':g.energy<=50?'#ffcf33':'#46ffcf');
 $('#pct').textContent=g.energy+'%';
 main.dataset.feedback=danger?'bad':ok?'good':g.action;
 score()
}
function burnOut(){
 g.burnout=true;
 track('loss','burnout');
 mode('end');pulse('loss');fx(450,48,.48,.06,'triangle')
}
function paceNotes(){
 // Rejoin the soundtrack on the next beat after an untimed teaching stop.
 const song=activeSong;
 if(!song||song!==songs[0])return;
 const t=song.player?song.player.currentTime:song.data?ac.currentTime-song.since+song.offset:0;
 const shift=round(t*2)*.5-t;
 for(const note of g.queue)note.at+=shift
}
function tapBeat(lane){
 if(!Number.isInteger(lane)||lane<0||lane>2||g.relax)return;
 if(state!=='dial')return;
 const note=g.queue[0],distance=abs(note.at-g.clock);
 if(g.hold&&lane!==note.lane){pulse('select');return}
 const gap=g.clock-g.last;
 g.last=g.clock;
 if(gap<.24)return;
 g.trackHit=lane;g.penalty=0;
 const risk=hazards[note.kind];
 if(risk&&lane===note.lane&&distance<=g.window){
  g.queue.shift();fillQueue();
  g.misses++;g.combo=0;g.penalty=Math.min(g.energy,risk[2]);g.energy-=g.penalty;track('hit',note.kind);
  g.action='bad';g.caption=risk[1];g.effect=.66;
  pulse('hurt');fx(240,75,.22,.06,'triangle');
  if(!g.energy)return burnOut();
  return drawCall()
 }
 if(distance>g.window||note.lane!==lane){
  const wrong=distance<=g.window;
  if(wrong){g.queue.shift();fillQueue()}
  g.misses++;g.combo=0;g.energy=Math.max(0,g.energy-6);track('hit',wrong?'lane':'timing');
  g.action='bad';g.caption=wrong?'Не та дорожка!':'Мимо!';g.effect=.38;
  pulse('hurt');fx(220,120,.1,.036,'triangle');
  if(!g.energy)return burnOut();
  return drawCall()
 }
 if(note.kind==='coffee')g.firstCoffee=false;
 const held=g.hold;
 g.hold=false;g.bonusWait=false;
 g.queue.shift();fillQueue();
 if(held)paceNotes();
 g.action=note.kind;g.effect=.7;g.combo++;
 if(note.kind==='call'){
  // A restored five-call save can have an odd number of calls left.
  const count=Math.min(2,g.round*30-g.tried);
  g.tried+=count;
  g.energy=Math.max(0,g.energy-(roundProgress()>=5?5:4));
  g.caption=(distance<.085&&!held?'Точно! +':'Звонки +')+count;
  pulse('hit');fx(520,780,.08,.04,'triangle');fx(940,810,.09,.032,'sine',.055);
  if(!g.energy)return burnOut();
  if(g.tried===g.round*30){
   g.answers++;g.shield=g.combo>=6;g.fx=0;g.caption='«Алло!»';
   track('beat','answered');mode('hello');pulse('alarm');fx(425,425,.32,.052,'sine');return
  }
 }else{
  const [name,value]=rewards[note.kind],gain=Math.min(100-g.energy,value);
  g.energy+=gain;g.bonuses++;track('bonus',note.kind);g.caption=name+' +'+gain;
  if(note.kind==='reel'||note.kind==='boss'){
   g.relax=2;g.effect=2
  }
  pulse('bonus');fx(580,1260,.17,.052,'sine');fx(820,1400,.14,.03,'triangle',.1)
 }
 drawCall()
}
function advanceDial(dt){
 if(g.hold)return;
 if(g.relax>0){
  const previous=Math.ceil(g.relax);
  const remaining=Math.max(0,dt-g.relax);
  g.relax=Math.max(0,g.relax-dt);
  if(g.relax<1e-8){
   g.relax=0;g.caption='За работу!';g.action='idle';g.effect=0;
   drawCall();pulse('select')
  }else if(previous!==Math.ceil(g.relax))drawCall();
  if(!remaining)return;
  dt=remaining
 }
 g.clock+=dt;updatePace();
 const note=g.queue[0],late=g.clock-note.at;
 if(g.firstCoffee&&note.kind==='coffee'&&late>=0){
  g.firstCoffee=false;g.bonusWait=true;g.hold=true;g.clock=note.at;
  g.caption='Кофе';g.action='idle';g.effect=0;g.last=-1;drawCall();return
 }
 if(late>g.window){
  g.queue.shift();fillQueue();g.penalty=0;
  if(hazards[note.kind]){
   track('beat','skip:'+note.kind);g.caption='Уклонился!';g.action='safe';g.effect=.36;
   g.trackHit=-1;drawCall();return
  }
  g.combo=0;g.misses++;
  g.trackHit=note.lane;
  const phone=note.kind==='call';
  g.energy=Math.max(0,g.energy-(phone?10:0));track('hit','miss:'+note.kind);
  g.action='bad';g.effect=.36;g.caption=phone?'Пропустил!':'Бонус уплыл';
  pulse('hurt');fx(180,94,.12,.028,'triangle');
  if(!g.energy)return burnOut();
  drawCall()
 }
}
function release(id){
 if(steering===id)steering=null
}
const tracks=[...document.querySelectorAll('.track')];
tracks.forEach((button,lane)=>{
 button.onpointerdown=e=>{
  if(e.button===0&&e.isPrimary&&state==='dial')tapBeat(lane)
 };
 button.onclick=e=>{if(e.detail===0&&e.isTrusted)tapBeat(lane)}
});
// A new line of dialogue stays through subsequent kicks.
function showObjection(){
 if(!g.quote||(g.elapsed>=g.quoteUntil&&g.secs-g.elapsed>=2.4)){
  g.quote=sample(strikes.filter(line=>line!==g.quote));
  g.quoteUntil=g.elapsed+2.4
 }
 if($('#objection').textContent!==g.quote)$('#objection').textContent=g.quote
}
// Each move begins exactly where the previous one ended. Short feints can
// reverse mid-stride; full traversals get more time than a small sidestep.
function move(){
 g.wave++;
 const first=g.wave===1;
 const r=Math.random();
 const hard=!first&&g.pattern!=='rush'&&r<.28;
 const trick=!first&&!hard&&r<.58;
 const side=g.target<.49?1:g.target>.51?-1:Math.random()<.5?1:-1;
 const max=.49-g.span*.5;
 g.from=g.target;
 const goal=.5+side*(max-.07*Math.random());
 g.pattern=first?'leap':hard?'rush':trick?'fake':r<.77?'stutter':'leap';
 g.to=goal;
 if(trick&&abs(g.from-.5)>.15){
  g.to=clamp(g.from+side*(.015+.05*Math.random()),.5-max,.5+max);
 }
 g.bend=side*(.21+.135*Math.random());
 g.delay=first?.18:.04+Math.random()*(hard?.18:.32);
 g.duration=g.delay+(hard?.62+Math.random()*.17:trick?.72+Math.random()*.29:.90+Math.random()*.55)/g.rate;
 g.kick=hard?1:trick?.74:.43;
 if(hard||trick){
  pulse(hard?'break':'land');fx(hard?185:135,65,.14,.05,'triangle')
 }
 if(!first)showObjection()
}
function buck(dt){
 g.beat+=dt;
 if(g.beat>=g.duration){g.beat-=g.duration;move()}
 const t=clamp((g.beat-g.delay)/(g.duration-g.delay),0,1);
 let u=t;
 if(g.pattern==='stutter')u=t+sin(2*PI*t)*.137;
 if(g.pattern==='rush')u=t*t*(2-t);
 let pos=g.from+(g.to-g.from)*(.5-.5*cos(PI*u));
 if(g.pattern==='fake')pos+=g.bend*sin(t*PI)**2;
 if(g.pattern==='leap')pos+=.025*sin(4*PI*t)*sin(PI*t);
 g.target=clamp(pos,g.span*.5+.005,.995-g.span*.5);
 g.thrust=sin(PI*t)*g.kick;
 g.windup=t===0?g.beat/g.delay:Math.max(0,1-7*t);
}
function enterArena(){
 g.quote='';g.quoteUntil=0;g.elapsed=0;g.pos=g.target=.5;g.life=1;g.fx=0;
 const n=g.answers-1+Math.min(3,g.day-1)*.55;
 g.secs=8+Math.min(5,Math.floor(n/2));
 const difficulty=n*ramp;
 g.span=.338-Math.min(.132,difficulty*.015);
 g.rate=.78+Math.min(.50,difficulty*.058);
 g.beat=0;g.duration=0;g.wave=0;g.thrust=0;g.windup=0;g.grace=0;g.center=.5;g.staticFor=0;
 g.stageNo=2;track('wave','rodeo');flash=.72;move();
 mode('mount');pulse('boss');fx(220,990,.26,.04,'triangle')
}
function grab(id,x){
 if(steering!==null||!['mount','ride'].includes(state))return;
 if(state==='mount'){wake();mode('ride');pulse('select')}
 steering=id;
 if(x!==undefined)steer(x)
}
function steer(x){
 const r=$('#rail').getBoundingClientRect();
 g.pos=clamp((x-r.left)/r.width,0,1)
}
function gauge(){
 $('#pin').style.left=g.pos*100+'%';
 $('#zone').style.left=g.target*100+'%';
 $('#zone').style.width=g.span*100+'%';
 $('#pad').setAttribute('aria-valuenow',String(round(g.pos*100)));
 $('#grip').value=g.life;
 $('#grip').style.setProperty('--fill',g.life<.35?'#ff5368':g.life<.65?'#ffcf33':'#46ffcf');
 $('#time').textContent=Math.max(0,g.secs-g.elapsed).toFixed(1).replace('.',',')+' с'
}
function play(dt){
 if(g&&pauseable()&&!g.hold)g.played=(g.played||0)+dt;
 if(!g)return;
 g.effect=Math.max(0,g.effect-dt);
 if(state==='dial'){
  advanceDial(dt)
 }else if(state==='hello'){
  g.fx+=dt;
  if(g.fx>=1.12)enterArena()
 }else if(state==='ride'){
  g.elapsed+=dt; buck(dt);
  if(keys.size)g.pos=clamp(g.pos+dt*1.04*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))),0,1);
  if(abs(g.pos-g.center)>.045){g.staticFor=0;g.center=g.pos}
  else g.staticFor+=dt;
  const outside=abs(g.pos-g.target)>g.span*.5||g.staticFor>1.55;
  if(g.staticFor>1.55)$('#guide').textContent='Двигай бегунок!';
  else if($('#guide').textContent==='Двигай бегунок!')$('#guide').textContent='Держись в зелёной зоне';
  g.grace=Math.max(0,g.grace-dt);
  if(outside&&g.shield&&g.life<.52){
   track('bonus','shield');g.grace=.75;g.shield=false;g.life=.82;
   $('#guide').textContent='Страховка сработала!';pulse('shield')
  }
  g.life=clamp(g.life+dt*(outside?(g.grace?0:-.61):.23),0,1);
  window.ArcadeHaptics?.danger(outside?1-g.life:.0);
  gauge();
  if(g.life<=0||g.elapsed>=g.secs){
   const ok=g.life>0;
   if(ok){g.wins++;record=Math.max(g.wins,record);save('record',record)}
   track(ok?'pass':'loss','rodeo');g.fx=0;mode(ok?'win':'fall');pulse(ok?'win':'loss');
   if(ok){flash=.32;fx(540,720,.16,.08,'triangle');fx(980,1320,.31,.06,'triangle',.13)}
   else fx(450,48,.48,.06,'triangle')
  }
 }else if(['win','fall'].includes(state)){
  g.fx+=dt;
  if(g.fx>=1.75)nextSet()
 }
}
$('#start').onclick=()=>startDay();
$('#next').onclick=()=>state==='end'?startDay(g.burnout?g.day:g.day+1):resume();
$('#pause').onclick=pause;$('#close').onclick=back;
$('#homeBtn').onclick=()=>{track('end','menu');mode('menu')};
// The last tap can open the result before the finger comes up.
let shadePress=null;
const dialogLayer=$('#shade');
document.addEventListener('pointerdown',e=>{shadePress=modal()?e.target:null},true);
document.addEventListener('click',e=>{
 if(!modal())return;
 if(e.detail&&(!shadePress||!shadePress.isConnected)){
  e.preventDefault();e.stopImmediatePropagation();return
 }
},true);
// WebKit needs a clickable ancestor for taps on the backdrop.
document.body.onclick=e=>{
 if(modal()&&e.target===shadePress&&(e.target===document.body||e.target===dialogLayer))back()
};
$('#share').onclick=async()=>{
 track('share');
 const url=club.rodeoInvite(g.day,g.wins);
 const text='«Холодное родео» — '+g.wins+' '+deal(g.wins)+
  (g.burnout?'. Звонки — '+g.tried+' из 300.':' за 300 звонков.')+' Удержишься дольше?';
 try{
  const native=club.nativeShare(text,url);
  if(native)await native;else if(navigator.share)await navigator.share({text,url});
  else{await navigator.clipboard.writeText(text+' '+url);$('#share').textContent='Скопировано'}
  track('shared')
 }catch(e){if(e.name!=='AbortError')window.prompt('Скопируй результат',text+' '+url)}
};
main.oncontextmenu=e=>e.preventDefault();
main.addEventListener('pointerdown',e=>{
 if(e.button!==0||modal())return;
 if(!e.target.closest('#ride')&&!(state==='ride'&&!e.target.closest('button')))return;
 grab(e.pointerId,e.clientX);
 try{e.target.setPointerCapture(e.pointerId)}catch{}
});
main.addEventListener('pointermove',e=>{if(steering===e.pointerId)steer(e.clientX)});
for(const e of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(e,ev=>release(ev.pointerId));
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat)club.back();
 if(state==='dial'&&!e.target.closest('header')){
  const index=['Digit1','Digit2','Digit3'].indexOf(e.code);
  const focus=tracks.indexOf(e.target);
  const lane=index>=0?index:['Space','Enter'].includes(e.code)?(focus<0?1:focus):-1;
  if(lane>=0){e.preventDefault();if(!e.repeat)tapBeat(lane)}
 }
 if(['ArrowRight','ArrowLeft'].includes(e.code)&&['mount','ride'].includes(state)){
  e.preventDefault();if(state==='mount')grab('keyboard');keys.add(e.code)
 }
});
window.addEventListener('keyup',e=>{

 keys.delete(e.code);if(!keys.size)release('keyboard')
});
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame)}
function frame(now){
 raf=0;if(document.hidden)return;
 const dt=stamp?clamp((now-stamp)*.001,0,.06):0;stamp=now;
 if(!modal()){
  play(dt);flash=Math.max(0,flash-dt*3.4);
  if(now-painted>(state==='ride'||state==='dial'&&!g.hold?12:30)){paint(now);painted=now}
  schedule()
 }
}
function sleep(){pause();saveRun();cancelAnimationFrame(raf);raf=0;syncMusic()}
window.addEventListener('blur',pause);window.addEventListener('pagehide',sleep);
window.addEventListener('pageshow',()=>{navigation();size();schedule()});
document.addEventListener('visibilitychange',()=>document.hidden?sleep():schedule());
window.addEventListener('arcadeinsets',size);
window.addEventListener('resize',size);window.visualViewport?.addEventListener('resize',size);
if(access){
 try{
  const restored=restore();
  if(restored){
   g=restored.g;
   // Older versions saved a forced coffee break at zero motivation.
   if(restored.mode!=='end'&&g.energy===0){
    g.burnout=true;mode('end')
   }else mode(restored.mode);
   if(state!=='end')pause()
  }else mode('menu');
  document.fonts.ready.then(size);
  club.ready(window)
 }catch(e){club.broken(window)}
}
