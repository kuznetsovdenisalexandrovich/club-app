'use strict';
// Same fixed-step simulation in the browser and in the server replay.
// Visual randomness never affects targets, projectiles, lives or collisions.
let rng=1,H=640,level=1;
function chooseEnemy(rows){
 rng=(Math.imul(rng,1664525)+1013904223)>>>0;
 return rows[Math.floor(rng/4294967296*rows.length)]
}
const round=Math.round,sin=Math.sin,cos=Math.cos,clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const types=[
 ['ДОРОГО','#ff477e','#a01f64','#ffc1c3',4],
 ['Я ПОДУМАЮ','#9c6aff','#5126b6','#e5baff',2],
 ['СКИНЬТЕ КП','#ff9e26','#bb4350','#ffef99',2],
 ['НЕ СЕЙЧАС','#19dece','#086495','#c0fffd',2],
 ['САМ НАПИШУ','#4faaff','#343fc1','#a5fcff',2],
 ['ПОСЛЕ ПРАЗДНИКОВ','#ff306b','#ae184d','#ffcd57',36],
 ['ТАМ ДЕШЕВЛЕ','#f760cb','#a71198','#fface9',1],
 ['СПРОШУ МУЖА','#64e848','#136c6d','#ccff77',2]
];
let px,target,score,wave,lives,enemies,shots,bolts,drops,bits,words,elapsed,cool,attack,guard,boost,banner,left,spawn,streak,destroyed,finalLine,drag;
let rings,shake,damage,finish,transition,pattern;
const keys=new Set();
const py=()=>H*.82;
const intro=1.65;
const waves=[
 null,
 {rows:[[2,0,1],[0,1,2],[1,2,0]],speed:.047,spacing:2.86,
  line:'Сбивай тарелки, лови монеты'},
 {rows:[[3,2,4],[1,0,3],[2,4,0],[3,1,2]],speed:.057,spacing:2.45,
  line:'«Не сейчас» рванёт вниз'},
 {rows:[[6,0,7],[2,3,1],[7,4,6],[1,2,0],[3,6,2]],speed:.067,spacing:2.11,
  line:'«Там дешевле» раздваивается'},
 {rows:[],line:'12 месяцев до сделки'}
];
function nextWave(){
 wave++;elapsed=0;banner=intro;attack=(wave===4?.94:1.23)*(1-.34*difficulty());
 strike=null;beamDelay=wave===4?2.45:3.15;salvo=0;
 pattern=0;left=waves[wave].rows.length;bolts=[];shots=[];words=[];
 if(wave===4){
  if(lives<3)lives++;
  enemies.push({id:5,x:180,y:Math.max(180,H*.28),hp:hpMax(),r:57,flash:0,age:0});
  fx(190,55,.8,.053,'sawtooth')
 }else{
  addRow(226);addRow();spawn=waves[wave].spacing*(1-.36*difficulty());
  fx(350,740,.2);fx(450,900,.2,.04,'square',.12)
 }
}
function addRow(y=106){
 const rows=waves[wave].rows;
 incomingRow(rows[rows.length-left],rows.length-left).forEach((id,i)=>{
  const x=60+i*120;
  enemies.push({x,home:x,y,base:y,id,age:0,r:23,flash:0,hp:types[id][4]})
 });
 left--;
}
function hurt(){
 if(guard>0||finish)return;
 if(shield){
  shield=false;guard=.82;boom(px,py(),cyan,1.25);fx(830,230,.18,.04);
  say('ЩИТ РАЗБИТ',px,py()-42,cyan);return
 }
 guard=1.48;damage=.4;streak=0;lives--;
 boom(px,py(),pink,1.8);
 fx(185,32,.34,.075,'sawtooth');
 if(!lives)finale(false,px,py());
}
function bolt(x,y,vx,vy,kind){
 bolts.push({x,y,vx,vy,kind})
}
function shoot(e){
 const speed=H*(.268+.038*wave)*(1+.46*difficulty());
 const travel=Math.max(.4,(py()-e.y-16)/speed);
 const dx=clamp((px-e.x)*(e.id===5?.54:(.82+.14*difficulty())/travel),-255,255);
 if(e.id===5){
  bossVolley(e,dx,speed)
 }else if(e.id===2){
  for(const d of wave===1?[-40,40]:[-68,0,68])bolt(e.x,e.y+16,dx+d,speed*.86,'paper')
 }else if(e.pair){
  for(const d of [-1,1])bolt(e.x+d*23,e.y+12,dx-d*36,speed,'plasma')
 }else{
  bolt(e.x,e.y+16,dx,e.id===0?speed*.74:speed,e.id===0?'heavy':'plasma')
 }
 fx(315,121,.12,.02,'triangle')
}
function hit(e,s){
 e.flash=.095;
 if(e.id===6&&!e.cloned){
  e.pair=e.cloned=true;
  e.r=16;boom(e.x,e.y,types[6][1],.72);fx(310,920,.16);
  return
 }
 if(e.pair){
  const side=Math.sign(s.x-e.x)||1;
  e.pair=false;e.solo=-side;e.r=16;e.x-=side*23;
  boom(e.x+side*23,e.y,types[e.id][1],.82);
  score+=50;fx(470,135,.13);
  return
 }
 e.hp--;burst(s.x,e.y+8,types[e.id][1],4);
 if(e.hp>0){
  if(e.id===5&&(e.hp===Math.floor(hpMax()*2/3)||e.hp===Math.floor(hpMax()/3)))drop(e,true);
  if(e.id===5&&e.hp%3===0){
   say('+100',e.x,e.y+62);score+=100;fx(250,110,.14);
   boom(s.x,e.y+24,pink,.84)
  }
  if(e.id===0)fx(220,95,.068,.04,'triangle');
  return
 }
 score+=e.id===5?1500:100+Math.min(5,streak)*20;
 streak++;destroyed++;
 boom(e.x,e.y,types[e.id][1],e.id===5?2.3:1);
 say(pick(['БЕРУ!','ОПЛАЧЕНО','ДОГОВОРИЛИСЬ','КУПЛЕНО!']),e.home||e.x,e.y-16);
 fx(490,90,.16,.048,'sawtooth');
 if(destroyed%4===0&&e.id!==5)drop(e);
 if(e.id===5)finale(true,e.x,e.y)
}
function moveEnemy(e,dt){
 e.age+=dt;e.flash-=dt;
 if(e.id===5){
  const rage=Math.max(0,1-e.hp*3/hpMax());
  e.x=180+108*sin(elapsed*bossSpeed()+.35*sin(elapsed*3)+rage*.18+stage()*.46);
  e.y=Math.max(180,H*.28)+sin(elapsed*(1.55+stage()*.13))*16;
  return
 }
 const speed=Math.max(30,H*waves[wave].speed)*descent();
 e.base+=dt*speed;
 e.y=e.base;
 e.x=e.home+sin(elapsed*(1+wave*.18))*9;
 switch(e.id){
  case 0: // Heavy armour. Lag behind the rest of the line.
   e.y-=Math.min(12,e.age*5);e.x=e.home+sin(elapsed)*4;
   break;
  case 1: { // A short warning precedes the phase shift.
   const phase=e.age%3.25;
   e.warning=phase>1.55&&phase<2;
   e.ghost=phase>=2&&phase<2.8&&e.y<py()-82;
   e.x=e.home+sin(elapsed*2.7)*17;
   break
  }
  case 3: { // Wait, then make up the lost distance in a burst.
   const p=e.age%2.85;
   e.warning=p>=.84&&p<1.53;
   e.dash=p>=1.53&&p<1.81;
   e.y-=clamp(Math.min(p-.84,(1.81-p)*.69/.28),0,.69)*Math.min(40,speed);
   break
  }
  case 4:
   e.warning=e.age>3.1;
   if(e.age>4.35){
    e.hp=0;burst(e.x,e.y,cyan,14);
    say('ВЫШЕЛ ИЗ ЧАТА',e.home,e.y,cyan);
    fx(360,1250,.19,.026,'triangle')
   }
   break;
  case 7:
   if(e.age>=1.65&&!e.called){
    e.called=e.pair=true;e.r=16;
    burst(e.x+23,e.y,cyan,10);fx(620,880,.13,.025,'triangle')
   }
   break
 }
 if(e.pair)e.x=e.home;
 if(e.solo){
  e.rejoin=(e.rejoin||0)+dt*50;
  e.x=e.home+e.solo*Math.max(0,23-e.rejoin);
 }
 if(e.y>=py()-16){e.hp=0;hurt()}
}
function intersects(e,s){
 const dx=Math.abs(e.x-s.x);
 return e.hp>0&&!e.ghost&&(e.pair?Math.abs(dx-23):dx)<e.r+2&&Math.abs(e.y-s.y)<e.r*.61+6
}
function update(dt){
 animate(dt);
 if(finish){
  finish.ttl-=dt;
  if(finish.win&&finish.stage<5&&finish.ttl<1.17-finish.stage*.16){
   finish.stage++;boom(finish.x+rand()*92-46,finish.y+rand()*52-26,finish.stage%2?gold:pink,1.6);
   fx(180,48,.21,.045,'sawtooth')
  }
  if(finish.ttl<=0)mode(finish.win?('passed'):'lose');
  return
 }
 px+=clamp(target-px,-dt*930,dt*930);
 if(transition>0){
  transition-=dt;if(transition<=0)nextWave();
  return
 }
 if(banner>0){banner-=dt;return}
 const enemyDt=slow>0?dt*.52:dt;
 elapsed+=enemyDt;lifeFlash-=dt;guard-=dt;boost-=dt;slow-=dt;rapid-=dt;cool-=dt;
 attack-=enemyDt;spawn-=enemyDt;
 hazards(enemyDt);if(finish)return;
 if(cool<=0){
  for(const vx of boost>0?[-94,0,94]:[0])shots.push({x:px,y:py()-18,vx,hot:rapid>0});
  cool=rapid>0?.083:boost>0?.128:.158;fx(rapid>0?1320:920,440,.056,.014,'triangle')
 }
 if(left&&(spawn<=0||!enemies.length)&&enemies.every(e=>e.base>=217)){
  addRow();spawn=waves[wave].spacing*(1-.36*difficulty())
 }
 for(const e of enemies){
  moveEnemy(e,enemyDt);
  if(finish)return
 }
 if(attack<=0){
  const options=enemies.filter(e=>!e.ghost&&e.hp>0&&e.y<py()-115);
  if(options.length){
   const lead=chooseEnemy(options);shoot(lead);
   const other=options.filter(e=>Math.abs(e.x-lead.x)>72);
   const tandem=level+wave>=4&&++salvo%(level>=5?2:3)===0;
   if(other.length&&tandem)shoot(chooseEnemy(other))
  }
  attack=nextAttack()
 }
 for(const s of shots){
  s.y-=dt*H*(s.hot?1.18:.98);s.x+=s.vx*dt;
  const e=enemies.find(e=>intersects(e,s));
  if(e){hit(e,s);s.y=-30;if(finish)return}
 }
 shots=shots.filter(s=>s.y>0);
 enemies=enemies.filter(e=>e.hp>0);
 for(const b of bolts){
  if(b.sway)b.x+=b.sway*enemyDt*61*cos((b.y/H)*14);
  if(b.accel)b.vy+=H*enemyDt*(bossRules===1?.16:.065);
  b.x+=b.vx*enemyDt;b.y+=b.vy*enemyDt;
  const r=b.kind==='heavy'?18:15;
  if(Math.abs(b.x-px)<r&&Math.abs(b.y-py())<r){b.y=H+30;hurt();if(finish)return}
 }
 bolts=bolts.filter(b=>b.y<H+15);
 for(const d of drops){
  d.y+=dt*H*.31;
  if(Math.abs(d.x-px)<28&&Math.abs(d.y-py())<22){
   collect(d);d.y=H+40
  }
 }
 drops=drops.filter(d=>d.y<H+20);
 if(!left&&!enemies.length){transition=.54;bolts=[];shots=[];strike=null}
}
const rank=()=>level-1;
const difficulty=()=>rank()/(rank()+3.5);
const stage=()=>(level-1)%8;
const hpMax=()=>Math.round((36+2*rank())*1.30);
const bossSpeed=()=>1.29+.79*difficulty();
function changeLevel(n){
 level=n;
 wave=0;enemies=[];drops=[];bits=[];words=[];rings=[];finish=null;
 shake=damage=transition=cool=guard=boost=0;px=target=180;
 lives=Math.max(3,lives);shield=false;destroyed=lifeFlash=slow=rapid=lootCount=0;nextWave()
}
function incomingRow(row,i){
 if(level===1)return row;
 const shift=(stage()+i+wave)%3;
 const result=row.slice(shift).concat(row.slice(0,shift));
 if(level>2&&i===2)result[1]=[0,2,1,7,3,6,2,7][stage()];
 return result
}
let bossRules=2;
// A wide volley always has a shorter answer. Aimed shots replace a lane.
const bossPatterns=[
 [[-49,49],[-100,0,100]],
 [[-108,0,108],[-62,62]],
 [[-90,-10,70],[-70,10,90],[-58,58]],
 [[-110,-30,30,110],[-57,57],[-104,0,104],[-64,64]],
 [[-90,0,90],[0],[-52,52],[-144,-72,0,72,144],[-60,60],[0]],
 [[-140,-50,50,140],[-60,60],[-105,0,105],[-148,-74,0,74,148],[-66,66],[-91,0,91]],
 [[-144,-48,48,144],[-100,0,100],[-64,64],[-140,-70,0,70,140],[-52,52],[-86,0,86]],
 [[-142,-66,0,66,142],[-63,63],[-103,-32,32,103],[-98,0,98]]
];
const crossfire=[-144,-72,0,72,144];
function bossVolley(e,dx,speed){
 if(bossRules===1)return legacyBossVolley(e,dx,speed);
 const s=stage(),beat=pattern++,angry=e.hp<=hpMax()/3;
 const seq=bossPatterns[s];
 let fan=seq[beat%seq.length];
 if(level>8&&s<4)fan=beat%4===2?crossfire:beat%4===3?[-62,62]:fan;
 // Never combine a wide fan with a charging beam.
 if(strike&&!strike.fired&&fan.length>3)fan=[-64,64];
 const kind=['plasma','heavy','paper','plasma','heavy','plasma','paper','plasma'][s];
 const y=e.y+32,distance=py()-y,rate=difficulty();
 // Preserve reaction time on short displays, including the final third.
 const vy=Math.min(H*.42*(1+.11*rate)*(angry?1.04:1)*(kind==='heavy'?.94:1),
                   (distance-(kind==='heavy'?18:15))/(1.02-.14*rate));
 const aimed=fan.length===1||level>=2&&beat%3===1;
 const scale=1+.12*rate;
 for(const d of fan){
  const vx=aimed&&d===0?clamp((px-e.x)*vy/distance,-310,310):dx+d*scale;
  const b={x:e.x,y,vx,vy,kind};
  if(s===3||s===7)b.sway=d<0?-1:1;
  if(s===5&&beat%2===0)b.accel=true;
  bolts.push(b)
 }
}
function nextAttack(){
 if(wave!==4)return fireInterval();
 const angry=enemies[0].hp<=hpMax()/3;
 if(bossRules===1)return fireInterval()*(angry?.79:1);
 return .98*(1-.23*difficulty())*(angry?.90:1)
}

// Old launches and suspended rounds keep the rules under which they started.
function legacyBossVolley(e,dx,speed){
 const angry=e.hp<=hpMax()/3;
 const beat=pattern++;
 const fans=[
  [[-49,49],[-100,0,100]],
  [[-108,0,108],[-62,62]],
  [[-90,-10,70],[-70,10,90]],
  [[-110,-25,25,110],[-57,57]],
  [[-90,0,90],[0],[-45,45]],
  [[-140,-50,50,140],[-105,0,105]],
  [[-144,-48,48,144],[-100,0,100]],
  [[-142,-66,0,66,142],[-103,-32,32,103]]
 ][stage()];
 const fan=fans[beat%fans.length].slice();
 // Keep later bosses dangerous even when a gentler pattern returns.
 if(angry&&fan.length<4)fan.push(-161,161);
 if(level>=3&&fan.length<4)fan.push(beat%2?-139:139);
 if(level>=6&&fan.length<5)fan.push(beat%2?184:-184);
 // On subsequent circuits, the early boss patterns also get a crossfire.
 if(level>8||stage()===4){
  const side=e.x<180?1:-1;
  for(const extra of [72,-72,132,-132,204,-204]){
   if(fan.length>=5)break;
   if(fan.every(v=>Math.abs(v-extra*side)>32))fan.push(extra*side)
  }
 }
 const scale=1+.44*difficulty();
 const aimed=level>=2&&beat%3===1;
 if(aimed&&!fan.includes(0))fan.push(0);
 const kind=['plasma','heavy','paper','plasma','heavy','plasma','paper','plasma'][stage()];
 for(const d of fan){
  const vy=speed*(angry?1.09:1)*(kind==='heavy'?.94:1);
  const vx=aimed&&d===0?clamp((px-e.x)*vy/(py()-e.y-32),-368,368):dx+d*scale;
  const b={x:e.x,y:e.y+32,vx,vy,kind};
  if(stage()===3||stage()===7)b.sway=d<0?-1:1;
  if(stage()===5&&beat%2===0)b.accel=true;
  bolts.push(b)
 }
}
// A locked lane is visible for the full charge time. The beam never tracks a dodge.
let strike,beamDelay,salvo,shield,slow,rapid,lootCount,lifeFlash;
const fireInterval=()=>[0,1.52,1.16,.94,.98][wave]*(1-.49*difficulty());
const descent=()=>1.22+.85*difficulty();
function hazards(dt){
 if(strike){
  strike.ttl-=dt;
  if(strike.ttl<=0&&!strike.fired){
   strike.fired=true;fx(350,49,.24,.048,'sawtooth');
   shake=Math.max(shake,2);
  }
  if(strike.ttl<=0&&strike.ttl>-.2&&Math.abs(px-strike.x)<23)hurt();
  if(strike&&strike.ttl<=-.25)strike=null;
  return
 }
 if(wave!==4&&level+wave<5)return;
 beamDelay-=dt;
 if(beamDelay<=0){
  strike={x:px,ttl:1.04-.37*difficulty(),fired:false};
  beamDelay=(wave===4?3.5:4.7)*(1-.52*difficulty());
  fx(280,860,.33,.041,'triangle')
 }
}
const pickups={
 triple:['ТРОЙНОЙ ЗАЛП','#ffe064'],shield:['ЩИТ','#44f5ff'],
 rapid:['СКОРОСТРЕЛ','#ff7e42'],slow:['ЗАМЕДЛЕНИЕ','#d9a1ff'],heal:['+1 ЖИЗНЬ','#ff71a7']
};
const cycle=['triple','heal','shield','slow','rapid','triple','shield','slow','rapid'];
function drop(e,boss=false){
 let kind;
 if(boss){
  kind=e.hp>hpMax()/2?'rapid':lives===1?'heal':'slow'
 }else{
  kind=cycle[lootCount++%cycle.length];
  if(lives<3&&lootCount%4===0)kind='heal'
 }
 if(kind==='shield'&&shield)kind='triple';
 drops.push({x:clamp(e.x,17,343),y:e.y,kind});if(typeof eventStep==='function')eventStep('drop',kind)
}
function collect(d){
 if(typeof eventStep==='function')eventStep('bonus',d.kind)
 let kind=d.kind;
 if(kind==='shield'&&shield)kind='triple';
 switch(kind){
  case 'heal':lives++;lifeFlash=1.1;fx(890,1580,.19,.04,'triangle',.1);break;
  case 'shield':shield=true;break;
  case 'rapid':rapid=3.8;break;
  case 'slow':slow=3.6;break;
  case 'triple':boost=4.2;break
 }
 say(pickups[kind][0],px,py()-48,pickups[kind][1]);
 score+=50;fx(510,1330,.19)
}

// A replay consists of one bounded, integer horizontal input per tick.
// The driver on each side controls only the clock, viewport and aim.
function step(x){target=x;update(1/60)}

// A continuation keeps the wave, targets, score, boss damage and bonuses.
// Clear the lethal volley and give the player time to move after the tap.
function restoreHeart(){
 if(!finish||finish.win||lives!==0)return false;
 finish=null;lives=1;guard=3;lifeFlash=1.1;strike=null;bolts=[];
 enemies=enemies.filter(e=>e.hp>0);
 attack=Math.max(attack,.85);beamDelay=Math.max(beamDelay,1);
 target=px;damage=shake=0;
 return true
}
