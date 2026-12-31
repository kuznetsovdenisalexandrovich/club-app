'use strict';
const $=q=>document.querySelector(q), field=$('canvas'), c=field.getContext('2d'),
      action=$('#action'), hint=$('#hint'), root=document.documentElement;
const W=360,rand=Math.random,pick=a=>a[Math.floor(rand()*a.length)];
let t=0,state='menu',images={},bg=document.createElement('canvas'),land,prize='';
const zone=()=>worldFor(level);
const playerId=parent.ClubArcades?.owner()||'guest';
function localKey(key){return 'arcade1.'+(['level','best','bonusSeen'].includes(key)?playerId+'.':'')+key}
function read(key){try{return localStorage.getItem(localKey(key))}catch{}}
function save(key,v){try{localStorage.setItem(localKey(key),v)}catch{}}
let rating=Number(read('level'))||0,record=+read('best')||0, day=(read('theme')||parent.document.documentElement.dataset.theme)==='light', silent=read('silent')==='true', ac;
function setTheme(){
 root.dataset.theme=day?'light':'dark';
 $('meta[name=theme-color]').content=day?'#f4f3ff':'#0e0b35';
}
setTheme();
$('#theme').onclick=()=>{day=!day;save('theme',root.dataset.theme=day?'light':'dark');setTheme();if(images.buddy)buildSky()};
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h))}
function print(s,x,y,size,color='#fff',max=346,align='center',shade=true){
 c.font=size+'px Tiny,monospace';c.textAlign=align;c.textBaseline='middle';
 if(shade){c.fillStyle='#160b43';c.fillText(s,round(x),round(y)+2,max)}
 c.fillStyle=color;c.fillText(s,round(x),round(y),max);
}
const cyan='#58fcff',gold='#ffe154',pink='#ff5897',ink='#13093a';
function headline(str,y,size,w,warm=false){
 const gr=c.createLinearGradient(0,y-size*.4,0,y+size*.36);
 [warm?'#ffffd6':'#ffffff',warm?'#ffeb52':'#a3ffff',warm?'#ffb22b':'#46f8ff',warm?'#ff5b56':'#379aff'].forEach((col,i)=>gr.addColorStop([0,.4,.43,1][i],col));
 c.font=size+'px Tiny';c.lineJoin='round';c.lineWidth=6;c.textAlign='center';c.textBaseline='middle';
 c.strokeStyle=ink;c.strokeText(str,180,round(y)+2,w);
 for(let i=6;i>0;i--)print(str,180,y+i,size,i>4?ink:warm?'#b91d61':'#5033b5',w,'center',false);
 print(str,180,y,size,gr,w,'center',false);
}
function sprite(name,x,y,width,height=width){
 c.drawImage(images[name],round(x-width/2),round(y-height/2),width,height);
}
function star(x,y,r,col){
 box(x-r,y,r*2+1,1,col);box(x,y-r,1,2*r+1,col);box(x-1,y-1,3,3,col);
}
function buildSky(){
 bg.width=W;bg.height=H;
 const b=bg.getContext('2d');b.imageSmoothingEnabled=false;
 const g=b.createLinearGradient(0,0,0,H);
 [day?'#4098ff':'#0d0736',day?'#85d5ff':'#241060',day?'#54a4ff':'#120547',ink].forEach((v,i)=>g.addColorStop([0,.43,.70,1][i],v));
 b.fillStyle=g;b.fillRect(0,0,W,H);
 for(let i=0;i<320;i++){
  b.fillStyle=pick(['#62ebff','#fff','#ff8dd9','#9388ff']);b.globalAlpha=.2+rand()*.65;
  const r=i%8?1:2;b.fillRect(round(rand()*W),round(rand()*.7*H),r,r);
 }
 b.globalAlpha=1;
 const top=round(H*.70),h=round(H*.15);
 b.drawImage(images[day?'sky-light':'sky-dark'],0,top,W,h);
 const floor=top+h-1,gl=b.createLinearGradient(0,floor,0,H);
 gl.addColorStop(0,'#2d125a');gl.addColorStop(.4,'#140b39');gl.addColorStop(1,'#0c082b');
 b.fillStyle=gl;b.fillRect(0,floor,W,H-floor);
 b.strokeStyle='#9052f84f';b.beginPath();
 for(let i=-16;i<=16;i++){b.moveTo(180+i*16,floor);b.lineTo(180+i*59,H)}
 for(let i=0;i<=7;i++){const y=floor+i*i*.003*H;b.moveTo(0,y);b.lineTo(W,y)}
 b.stroke();b.fillStyle='#ea51ff';b.fillRect(0,floor,W,1);
}
function sky(){
 if(state!=='menu'){environment();return}
 c.drawImage(bg,0,0);
 for(let i=0;i<14;i++){
   c.globalAlpha=.6+.4*sin(3*t+i);star((i*97+21)%350,H*((i*41+8)%70)/100,2+i%4,i%3?'#fff':cyan);
 }
 c.globalAlpha=1;
 for(let i=0;i<2;i++){
  const p=(t*95+i*380)%760;
  for(let j=0;j<9;j++){c.globalAlpha=(9-j)*.09;box(414-p+3*j,50+110*i+p*.53-1.6*j,4,2,i?cyan:'#ff8ddd')}
 }
 c.globalAlpha=1;
}
// Each saucer has a glass dome, a pilot and a running light strip.
const ship=[
'         aaaaa         ',
'       aabbbbbaa       ',
'      abbbcccccca      ',
'     abbcddddddcca     ',
'     abcddeeedddca     ',
'     acdeeeeeeedca     ',
'    aacdeadeaeedcaa    ',
'  afffccdeeeeeccfffffa ',
' afbbbbbbbbbbbbbbbbbfa ',
'afgggggggggggggggggggfa',
'ahhhiihhhiihhhiihhhiiha',
' aahhhhhhhhhhhhhhhhhaa ',
'   aagggggggggggggaa   ',
'     aaaaiiiiiaaaa     '];
const saucers=types.map(([,main,low,hi],index)=>[0,1].map(frame=>{
 const pal={a:'#170d41',b:'#fff',c:'#62e9ff',d:'#3666be',e:index===5?'#ff6050':'#adff64',f:hi,g:main,h:low,i:frame?'#fff490':'#62faff'};
 const off=document.createElement('canvas');off.width=23;off.height=14;
 const o=off.getContext('2d');
 ship.forEach((row,y)=>[...row].forEach((ch,x)=>{if(ch!==' '){o.fillStyle=pal[ch];o.fillRect(x,y,1,1)}}));
 return off;
}));
function ufo(id,x,y,scale){
 const w=round(23*scale),h=round(14*scale);
 x=round(x);y=round(y);
 c.save();c.shadowColor=types[id][1];c.shadowBlur=state==='menu'?12:0;
 c.drawImage(saucers[id][Math.floor(t*4)%2],x-Math.floor(w/2),y-Math.floor(h/2),w,h);c.restore();
 for(let j=-1;j<=1;j++){
  const d=scale*(2+sin(t*12+j));
  box(x+j*scale*3-scale*.5,y+h/2,scale,d,'#52eaff88');
 }
}
function bubble(s,x,y,id,size=16){
 c.font=size+'px Tiny';const w=Math.min(round(c.measureText(s).width)+14,size===15?102:330),h=size+9;
 const edge=types[id][3];
 box(x-w/2,y-h/2,w,h,edge);box(x-w/2+2,y-h/2+2,w-4,h-4,ink);
 box(x-4,y+h/2-1,8,4,edge);box(x-2,y+h/2+3,4,3,edge);
 print(s,x,y,size,'white',w-8,'center',false);
}
function hero(x,y,s,shield=false){
 y=round(y);
 const f=round(2+sin(t*31)*1.5);
 box(x-2*s,y+4*s,4*s,3*s,'#fe4a78');box(x-s,y+5*s,2*s,s*f+2*s,'#ffb730');box(x-s,y+4*s,2*s,2*s,'#ffffb6');
 c.save();c.shadowColor='#12daff';c.shadowBlur=state==='menu'?12:0;sprite('buddy',x,y,s*12);c.restore();
 if(shield){c.strokeStyle=cyan;c.lineWidth=2;c.beginPath();c.arc(x,y,25+sin(t*8)*2,0,Math.PI*2);c.stroke()}
}
function cover(){
 const scale=clamp(H/630,.76,1.14);
 const high=day?ink:gold;
 print(club.challenge||(!record?'Ур. 10 · Оформление «Аркада»':'РЕКОРД  '+String(record).padStart(6,'0')+(rating?'   УР. '+rating:'')),180,H*.058,18,high,310,'center',false);
 headline('ВТОРЖЕНИЕ',H*.143,Math.min(59,H*.092),304);
 headline('ВОЗРАЖЕНИЙ',H*.257,Math.min(57,H*.089),334,true);
 const bob=sin(t*2)*4;
 for(const [id,x,y,s] of [[1,180,H*.436+bob,3.8],[0,62,H*.549-bob,3],[2,298,H*.549-bob,3]]){
  ufo(id,x,y,s*scale);bubble(types[id][0],x,y-7*s*scale-24,id,17);
 }
 let py=H*.694+sin(t*3)*3;
 for(let i=0;i<3;i++){const k=(i/3+t*.9)%1;const y=py-35*scale-k*(py-H*.436-78*scale);box(178,y,4,10,cyan);box(179,y,2,7,'white')}
 hero(180,py,round(5*scale));
}

let bonusSeen=read('bonusSeen')==='true';
const lesson=$('#lesson');
function acknowledge(){
 bonusSeen=true;save('bonusSeen',true);
}
function positionLesson(){
 const d=drops[0],scale=field.clientHeight/H;
 const y=d.y*scale,edge=22*scale+18,head=44*scale+13;
 const bottom=(py()-26)*scale-18;
 lesson.classList.remove('split');
 const height=Math.ceil(lesson.getBoundingClientRect().height);
 // Keep the lane visible wherever there is space above the drop.
 let top;
 if(y-edge-height>=head)top=head;
 else if(bottom-height>=y+edge)top=bottom-height;
 else if(y-edge-height>=12)top=12;
 else{
  // Very short screen, pickup in the middle: separate the text from the button.
  lesson.classList.add('split');
  top=Math.max(12,Math.min(head,y-edge-Math.ceil(lesson.getBoundingClientRect().height)));
  lesson.style.setProperty('--button-top',(bottom-top-$('#catch').offsetHeight-2)+'px')
 }
 lesson.style.top=(field.offsetTop+top)+'px';
 lesson.classList.toggle('over-score',top<head-1);
}
function mode(s){
 const prior=state;
 globalThis.ArcadeHaptics?.stop();
 state=s;drag=null;keys.clear();syncTrack();
 const result=['win','lose','passed','ended'].includes(s);
 const teaching=s==='bonus';
 document.body.classList.toggle('playing',s==='run'||teaching);
 lesson.hidden=!teaching;
 if(teaching){positionLesson();$('#catch').focus({preventScroll:true})}
 document.body.classList.toggle('result',result||s==='pause');
 $('footer').hidden=s==='run'||teaching;
 action.textContent=({pause:'Продолжить',win:'Повторить',lose:'Ещё раз',ended:'Ещё раз',passed:'Дальше',menu:'Играть'})[s]||'';
 hint.textContent='Веди пальцем · Стрельба автоматическая';
 $('#share').hidden=!result&&s!=='pause';
 $('#share').textContent=s==='pause'?'Закончить игру':'Поделиться';
 prepareResult(result);club.mode(s);refreshActions();
 if(prior!==s&&!restoring){
  if(s==='passed'||s==='win')globalThis.ArcadeHaptics?.pulse('win');
  if(s==='lose')globalThis.ArcadeHaptics?.pulse('loss');
  if(result){const label=s==='passed'?'pass':s==='lose'?'loss':'end';eventStep(label);queueResult(label)}
  if(s==='pause'&&prior==='run')eventStep('pause');
  if(teaching)eventStep('lesson');
  if(s==='run'&&(prior==='pause'||prior==='bonus'))eventStep('resume')
 }
 if(s==='pause'||s==='passed'||teaching)saveMatch();
 else if(s!=='menu')club.remember(null);
}
const club=parent.ClubArcades;
let restoring=false,tape=[],tapeRow,carry=0,sessionId=0;
function reset(){
 sessionId++;freshRun();rng=club.pass.seed;tape=[];score=streak=0;lives=3;advance(1);
 eventStep('start')
}
function advance(n){
 carry=0;prize='';sizeBoard();changeLevel(n);land=landscape(n,roundHeight());
 if(ledger){tapeRow={height:H,moves:''};tape=[tapeRow]}
 else if(n<=9){tapeRow={height:H,moves:''};tape.push(tapeRow)}
 if(n>1)eventStep('wave')
 if(n===10){
  saveRecord();
  const id=sessionId;
  prize='Проверяем подарок…';
  ;(ledger?claimDesign(ledger):club.earn(tape)).then(msg=>{if(id===sessionId){prize=msg;signal(msg)}})
  if(!ledger){tape=[];tapeRow=null}
 }
}
function roundHeight(){return Math.round(H/2)}
function tick(){
 const move=+keys.has('ArrowRight')-keys.has('ArrowLeft');
 const x=round(clamp(move?px+move*5.5:target,19,341));
 const active=!finish,before=wave,health=lives;
 const feedback=globalThis.ArcadeHaptics,armour=shield,kills=destroyed,explosion=finish?.stage;
 if(active&&tapeRow&&tapeRow.moves.length<(ledger?216000:21600))tapeRow.moves+=x.toString(36).padStart(2,'0');
 step(x);
 // Observe visual outcomes only. Do not feed hardware state or timing into the replay.
 if(feedback&&state==='run'){
  if(finish?.win&&finish.stage!==explosion&&finish.stage%2===1)feedback.pulse('boss');
  if(active){
   if(lives<health)feedback.pulse('hurt');
   else if(armour&&!shield)feedback.pulse('shield');
   else if(destroyed>kills||enemies.some(e=>e.flash>=.09))feedback.pulse('hit');
  }
  feedback.danger(!finish&&lives===1&&!shield&&guard<=0&&banner<=0&&transition<=0 ? .35 : 0);
 }
 if(active){
  clockTicks++;
  if(wave!==before)eventStep('wave');
  if(lives<health)eventStep('hit');
  if(!finish&&clockTicks%1200===0)eventStep('beat')
 }
 // Suspend before another fixed step, without writing any extra replay inputs.
 if(!bonusSeen&&state==='run'&&!finish&&drops.length)mode('bonus')
}
function play(){
 if(sharing||action.disabled||modal.open||heartBusy)return;
 if(club.pass.until&&Date.now()>=club.pass.until*1000){club.remember(null);club.back();return}
 wake();
 if(state==='passed')advance(level+1);
 else if(state!=='pause'&&state!=='bonus'){battleTime=0;reset()}
 else{
  if(state==='bonus')acknowledge();
  target=px;carry=0
 }
 mode('run');
}
function pause(){
 if(state==='bonus')acknowledge();
 if(state==='run'||state==='bonus')mode('pause')
}
$('#catch').onclick=play;
action.onclick=play;$('#pause').onclick=pause;
function interruptGame(){
 if(state==='run')pause()
}
window.addEventListener('blur',interruptGame);
document.addEventListener('visibilitychange',()=>{if(document.hidden)interruptGame();syncTrack()});
window.addEventListener('pagehide',()=>{interruptGame();stopArcade()});
window.addEventListener('pageshow',()=>{soundSleeping=false;syncTrack()});
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();club.back();return}
 if(modal.open)return;
 if(e.code==='KeyP'){if(!e.repeat){if(state==='pause')play();else pause()}return}
 if(e.key.startsWith('Arrow')){e.preventDefault();keys.add(e.key)}
 if(!action.disabled&&(e.code==='Space'||e.code==='Enter')&&!e.repeat&&e.target.tagName!=='BUTTON'&&state!=='run'){e.preventDefault();play()}
});
window.addEventListener('keyup',e=>keys.delete(e.key));
function aim(e){
 const b=field.getBoundingClientRect();
 target=clamp((e.clientX-b.left)*W/b.width,19,341)
}
field.onpointerdown=e=>{
 if(state!=='run'||!e.isPrimary)return;
 field.setPointerCapture(e.pointerId);drag=e.pointerId;aim(e);
};
field.onpointermove=e=>{if(state==='run'&&(e.pointerId===drag||e.pointerType==='mouse'))aim(e)};
field.onlostpointercapture=()=>drag=null;
field.oncontextmenu=e=>e.preventDefault();
function burst(x,y,col,n=14){
 for(let j=0;j<n&&bits.length<112;j++){
  const a=rand()*6.28,v=rand()*150+32;
  bits.push({x,y,vx:cos(a)*v,vy:sin(a)*v,life:.2+rand()*.45,col:pick([col,col,'white',gold]),r:2+round(rand()*3)})
 }
}
function say(s,x,y,col=gold){
 words.push({s,x:clamp(x,65,295),y,col,life:.8})
}
function boom(x,y,col,size=1){
 rings.push({x,y,col,size,age:0});
 burst(x,y,col,round(16*size));
 shake=Math.max(shake,Math.min(4.5,1.3*size*size))
}
function finale(win,x,y){
 finish={win,x,y,ttl:win?1.32:.73,stage:0};
 if(win){strike=null;bolts=[];shots=[];words=[];drops=[];enemies=[]}
 saveRecord();
 if(win&&level===9)prize='Дальше — подарок за 10-й уровень';
 finalLine=win?['Кофе выпит. Беру!','Оформляем до десерта!','Ладно, задержусь.','Это серьёзно. Беру!','Приснилось, что надо брать.','Слышно? Я оплатил!','Внесите меня в базу.','Праздники отменяются. Беру!'][stage()]:pick(['Клиент ушёл думать. Навсегда.','Клиент купил. У другого.','КП прочитано. Ответа нет.','Вас добавили в архив.']);
 fx(win?420:240,win?1050:45,.55,.06,'triangle')
}
function animate(dt){
 shake=Math.max(0,shake-18*dt);damage=Math.max(0,damage-dt);
 for(const q of rings)q.age+=dt;
 rings=rings.filter(q=>q.age<.42);
 for(const q of bits){q.life-=dt;q.x+=dt*q.vx;q.y+=dt*q.vy;q.vy+=dt*215}
 bits=bits.filter(q=>q.life>0);
 for(const w of words){w.life-=dt;w.y-=dt*48}
 words=words.filter(w=>w.life>0);
}
function bossArt(x,y,s){
 const id=zone().hue,d=s/5;
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(d,d);
 // Side pods, shields and antennae identify the eight flagships.
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  const a=types[id][3],b=types[id][1];
  switch(stage()){
   case 0:box(33,-26,5,31,b);star(35,-27,6,gold);break;
   case 1:box(30,-18,27,19,ink);box(33,-15,21,12,a);box(39,-13,15,4,b);break;
   case 2:box(41,-15,9,47,b);box(43,-11,5,24,a);box(43,32,5,10,pink);break;
   case 3:for(let i=0;i<4;i++)box(33+i*7,-12-i*6,7,22,i%2?b:a);break;
   case 4:for(let i=0;i<6;i++)box(36+i*3,-16-i*4,7,28-4*i,a);break;
   case 5:for(let j=0;j<4;j++)box(37+j*5,-21+j*11,8,17,j%2?gold:b);break;
   case 6:box(35,-22,27,35,ink);box(38,-19,21,30,b);for(let i=0;i<3;i++)box(40,-15+i*8,17,4,cyan);break;
   case 7:for(let i=0;i<8;i++)box(16+i*5,-28+i*4,8,5,gold);star(49,0,7,cyan);break
  }
  c.restore()
 }
 ufo(id,0,0,5);
 if(stage()===7)for(let i=-1;i<=1;i++){box(i*12-5,-39,10,9,gold);box(i*12-3,-43,6,5,gold)}
 c.restore()
}
function environment(){
 if(!land||land.height!==round(H/2))land=landscape(level,round(H/2));
 c.drawImage(land,0,0,W,H);
 const time=reduced.matches?0:t;
 switch(stage()){
  case 0:case 1:case 2:
   for(let j=0;j<5;j++){
    const x=(time*13+62+j*16)%420-30,y=H*.49+Math.abs(j-2)*6+sin(time*2+j)*3;
    box(x,y,3,2,'#43296399');
    for(const d of [-1,1])box(x+d*4,y-2*sin(time*4+j),4,2,'#43296399')
   }break;
  case 5:{
   const phase=time%6;
   if(phase>4.5&&phase<5){
    c.globalAlpha=sin((phase-4.5)*Math.PI*2)*.74;
    for(let i=0;i<56;i++)box(88+Math.sin(i*.24)*9-i*.72,H*.5+i*2,4,3,'#d7ffff');
    c.globalAlpha=1
   }
   for(let j=0;j<63;j++)box((j*83+360-(time*47)%360)%360,(time*240+j*47)%H,1,9,'#b3edff66');
   break
  }
  case 6:
   for(let j=0;j<4;j++)box((time*(30+j*10)+j*127)%405-40,H*.56+j*21,19,2,j%2?'#ff8bdf':'#8cffff');
   break;
  default:
   for(let i=0;i<25;i++){
    c.globalAlpha=.5+.4*cos(time*2+i);
    star((i*97+21)%350,H*((i*41+8)%91)/100,1+i%3,'#fff')
   }c.globalAlpha=1
 }
 // Keep the hero and approaching shots readable against the horizon.
 box(0,44,W,H-44,stage()<2?'#28155028':'#10063112')
}


function saveMatch(){
 club.remember({ledger,clockTicks,state,rng,H,level,px,target,score,wave,lives,enemies,shots,bolts,drops,elapsed,cool,attack,guard,boost,banner,left,spawn,streak,destroyed,finalLine,finish,transition,pattern,strike,beamDelay,salvo,shield,slow,rapid,lootCount,lifeFlash,tape,prize})
}
function resumeMatch(){
 const saved=club.snapshot();
 if(!saved||!['pause','passed','bonus','lose'].includes(saved.state))return;
 ({rng,H,level,px,target,score,wave,lives,enemies,shots,bolts,drops,elapsed,cool,attack,guard,boost,banner,left,spawn,streak,destroyed,finalLine,finish,transition,pattern,strike,beamDelay,salvo,shield,slow,rapid,lootCount,lifeFlash,tape,prize}=saved);
 bossRules=saved.ledger?.game?.rules===2?2:1;
 ledger=saved.ledger;clockTicks=saved.clockTicks||0;tapeRow=ledger?tape[0]:tape[level-1];bits=[];rings=[];words=[];damage=shake=carry=0;
 land=landscape(level,roundHeight());
 restoring=true;mode(saved.state==='bonus'&&(bonusSeen||!drops.length)?'pause':saved.state);restoring=false;sizeBoard()
}
