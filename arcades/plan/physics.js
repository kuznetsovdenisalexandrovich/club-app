'use strict';
// World coordinates are in arcade pixels, measured upwards. No DOM or wall clock here.
const Tower=(()=>{
 const W=360,gravity=1520,jump=650,boost=888,speed=480;
 const limit=(v,a,b)=>Math.max(a,Math.min(v,b));
 const labels={start:'СТАРТ',firm:'ПРЕДОПЛАТА',promise:'ОПЛАЧУ СЕГОДНЯ',split:'РАССРОЧКА',move:'ДОГОВОР',big:'КРУПНЫЙ ЧЕК',piece:'',shrink:'ТОРГ'};
 const powers={
  magnet:['Магнит','Монеты · 7 с',7],ice:['Лёд','Стоп лаве · 5 с',5],shield:['Щит','Спасёт раз',1],
  wide:['Опора','Шире · 7 с',7],slow:['Слоу-мо','Медленнее · 6 с',6],double:['Дубль','Очки x2 · 5 с',5]
 };
 const drops=Object.keys(powers);
 const previousQuota=level=>Math.round(100*Math.pow(1.3,Math.min(level-1,110)))*10;
 const quota=level=>3*previousQuota(level);
 const validGoal=(level,goal)=>goal===quota(level)||goal===previousQuota(level);
 const compact=n=>n<1e6?String(n):n<1e9?(n/1e6).toFixed(2)+'М':n<1e12?(n/1e9).toFixed(2)+'МЛРД':n.toExponential(2).replace('e+','E');
 const decks=[
  ['open','Разогрев','Прыгай по сделкам, собирай монеты и не дай лаве себя догнать.','magnet','double'],
  ['move','Рынок штормит','Поймай на ходу','wide','slow',4],
  ['rush','Час пик','Лава идёт волнами. До всплеска успей забраться повыше!','ice','double'],
  ['coins','Инкассация','Собери','magnet','shield',30],
  ['shrink','Большой торг','Оранжевые сделки сужаются. Целься в центр!','wide','double'],
  ['rival','Конкурент','Уйди из красной полосы, иначе потеряешь 10% плана.','slow','ice'],
  ['combo','Без осечки','Закрой','shield','wide',9],
  ['final','Чёрная пятница','Лава, торг и конкурент сразу. Уходи с красного луча!','shield','slow']
 ];
 function plan(level){
  const [kind,name,desc,a,b,n=0]=decks[(level-1)%decks.length];
  const need=n?Math.min(n*2,n+Math.floor((level-1)/decks.length)*(kind==='coins'?5:1)):0;
  let info=desc;
  if(kind==='move')info=desc+' '+need+(need===4?' синих договора.':' синих договоров.');
  if(kind==='coins')info=desc+' '+need+' монет.';
  if(kind==='combo')info=desc+' '+need+' сделок подряд без повторов.';
  return {kind,name,need,info,choices:[a,b]};
 }
 function initial(level){
  const d=1-1/(1+(level-1)*.18);
  return {stage:plan(level),d,tempo:1+.32*d,age:0,contracts:0,stageCoins:0,chain:0,choice:0,
   reminded:false,wave:2.9,blast:0,lane:null,beam:0,attack:3.4};
 }
 function startStage(g){
  Object.assign(g,initial(g.level),{x:180,vx:0,y:0,cam:-142,lava:-102,peak:0,tiles:[],loot:[],
   lastId:0,last:0,streak:0,rocket:false,freeze:false,sum:0,goal:quota(g.level)});
  g.vy=jump*g.tempo;
  for(const key of drops)g[key]=0;
  g.tiles.push({x:180,y:0,base:180,w:126,kind:'start',id:0,hit:true,amp:0});
  populate(g);
 }
 function create(h,seed){
  const g={h,seed:seed>>>0||1,played:0,events:[],level:1,score:0,deals:0,coins:0,bestStreak:0,dead:false};
  startStage(g);
  return g;
 }
 function restore(g){
  // The first edition advanced its level counter before displaying the win panel.
  if(!g.stage){
   if(g.freeze){g.level--;g.goal=quota(g.level);g.sum=g.goal}
   const age=g.age;
   Object.assign(g,initial(g.level),{age,slow:0,double:0,wide:0});
   g.vy*=g.tempo;
  }
  g.stage=plan(g.level);
  g.choice=g.choice===1?1:0;
  g.events=[];
  return g;
 }
 function next(g){
  if(g.dead||!g.freeze)return;
  const bonus=plan(g.level+1).choices[g.choice];
  g.level++;
  startStage(g);
  g[bonus]=powers[bonus][2];
  return bonus;
 }
 function rnd(g){g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return g.seed/4294967296}
 function add(g){
  const i=++g.lastId,prev=g.tiles.at(-1),d=g.d,kind=g.stage.kind;
  const intro=g.level===1&&i<8;
  let k='firm';
  if(intro)k=['','firm','firm','promise','move','split','firm','big'][i];
  else{
   const r=rnd(g);
   if(i%10===7)k='big';
   else if(kind==='move'&&i%2===1)k='move';
   else if((kind==='shrink'||kind==='final')&&i%2===1)k='shrink';
   else{
    k=r<.12+.14*d?'promise':r<.31+.3*d?'move':r<.46+.33*d?'split':'firm';
    if(prev.kind===k&&k!=='firm')k='firm';
   }
  }
  const w=Math.round(({firm:116,big:118,promise:141,move:110,split:112,shrink:118})[k]-d*39);
  const amp=k==='move'?Math.round(18+d*27+(kind==='move'?9:0)):0;
  const edge=w*.5+amp+(k==='shrink'?15:6);
  let x=limit(prev.base+(rnd(g)<.5?-1:1)*(83+rnd(g)*50+37*d),edge,W-edge);
  if(Math.abs(x-prev.base)<60)x=limit(prev.base+(prev.base<180?108:-108),edge,W-edge);
  if(intro&&i<6)x=[0,269,138,238,94,218][i];
  const y=prev.y+Math.round(intro&&i<4?82:78+22*d+rnd(g)*16);
  const p={kind:k,id:i,x,base:x,y,w,amp,phase:rnd(g)*6.28,rate:1.75+d*2.7,hit:false};
  if(amp)p.x=x+amp*Math.sin(g.age*p.rate+p.phase);
  g.tiles.push(p);
  const gift=i%5===4?['magnet','double','wide','shield','slow','ice'][(Math.floor(i/5)+(g.level===1?0:g.level))%6]:null;
  if(gift)g.loot.push({x:p.x,y:y+32,kind:gift,p});
  else if(intro||kind==='coins'||rnd(g)>.15){
   const count=kind==='coins'||i%5===0?3:1;
   for(let j=0;j<count;j++){
    const offset=(j-(count-1)/2)*27;
    g.loot.push({x:p.x+offset,y:y+32,offset,kind:'coin',p});
   }
  }
 }
 function populate(g){
  while(g.tiles.at(-1).y<g.cam+g.h+230)add(g);
  while(g.tiles.length>1&&g.tiles[0].y<g.cam-80)g.tiles.shift();
  g.loot=g.loot.filter(a=>!a.taken&&a.y>=g.cam-15);
 }
 function width(g,p){
  const cut=p.kind==='shrink'?(p.w-46)*(.5+.5*Math.sin(g.age*p.rate+p.phase)):0;
  return Math.round(p.w-cut+(g.wide&&p.id?40:0));
 }
 function center(p,w){
  // At an edge the extra landing area extends towards the inside of the board.
  const margin=w/2+(p.kind==='shrink'?15:5);
  return limit(p.x,margin,W-margin);
 }
 function give(g,n){
  // Finish a saved plan at its original target and pace. Only new plans use
  // the longer curve, including when a player advances from an old save.
  // A rival can take 10% repeatedly. A smaller increase on those stages
  // lets a player keep making progress even without double points.
  const rival=g.stage.kind==='rival'||g.stage.kind==='final';
  const factor=g.goal===previousQuota(g.level)?1:rival?1.45:2.2;
  const scale=(2200+1300*g.d)*factor;
  const value=Math.round(n*Math.max(1,g.goal/scale)/5)*5*(g.double?2:1);
  g.score+=value;g.sum+=value;
  return value;
 }
 function collect(g,o){
  o.taken=true;
  if(o.kind==='coin'){
   g.coins++;g.stageCoins++;
   g.events.push({what:'coin',x:o.x,y:o.y,value:give(g,15)});
  }else{
   g[o.kind]=powers[o.kind][2];
   g.events.push({what:o.kind,x:o.x,y:o.y});
  }
 }
 function land(g,p){
  g.y=p.y;g.rocket=p.kind==='big'&&!p.hit;g.vy=(g.rocket?boost:jump)*g.tempo;
  const clean=!p.hit&&p.id>g.last;
  if(!p.hit){
   g.deals++;
   if(p.kind==='move')g.contracts++;
   g.streak=clean?g.streak+1:1;g.chain=Math.max(g.chain,g.streak);
   g.bestStreak=Math.max(g.bestStreak,g.streak);g.last=Math.max(g.last,p.id);
   p.hit=true;
   const val=give(g,(p.kind==='big'?120:50)+Math.min(5,g.streak-1)*5);
   g.events.push({what:p.kind,x:g.x,y:p.y,value:val,combo:g.streak});
  }else{
   g.streak=0;g.events.push({what:'hop',x:g.x,y:p.y});
  }
  p.bounce=.14;
  if(p.kind==='promise'||p.kind==='piece')p.gone=true;
  if(p.kind==='split')p.broken=true;
  g.peak=Math.max(g.peak,p.y);
 }
 function progress(g){
  const k=g.stage.kind;
  return k==='coins'?g.stageCoins:k==='move'?g.contracts:k==='combo'?g.chain:0;
 }
 function hazards(g,dt){
  const k=g.stage.kind;
  if(k==='rush'||k==='final'){
   if(!g.ice){
    g.wave-=dt;g.blast=Math.max(0,g.blast-dt);
    if(g.wave<=0){g.blast=.86;g.wave=4.7-g.d}
   }
  }
  if(k!=='rival'&&k!=='final')return;
  g.attack-=dt;g.beam=Math.max(0,g.beam-dt);
  if(g.attack<=1.12&&g.lane==null)g.lane=limit(g.x,40,320);
  if(g.attack<=0){
   g.beam=.24;g.attack=4.15-g.d;
   if(Math.abs(g.lane-g.x)<=40){
    const value=Math.min(g.sum,Math.round(g.goal*.1));
    g.sum-=value;g.streak=0;
    g.events.push({what:'rival',x:g.x,y:g.y,value:-value});
   }
  }
  if(g.attack>1.12&&!g.beam)g.lane=null;
 }
 function tick(g,dt,target,axis){
  if(g.freeze||g.dead)return;
  const real=dt;
  g.played+=real;
  if(g.slow)dt*=.66;
  g.age+=dt;
  for(const key of drops)if(key!=='shield'&&g[key])g[key]=Math.max(0,g[key]-real);
  hazards(g,dt);
  const d=g.d;
  if(!g.ice)g.lava+=(28+93*d+Math.min(16,g.age*.6)+(g.blast?139:0))*dt;
  const chase=g.peak-Math.min(306,g.h*(.415-.16*d));
  g.lava+=Math.max(0,chase-g.lava)*(1-Math.exp(-4*dt));
  const dest=Math.max(g.peak-Math.min(g.h*.52,g.h-218),g.y-g.h*.64,-142);
  g.cam=Math.max(g.cam,g.lava-38,g.cam+(dest-g.cam)*(1-Math.exp(-7*dt)));
  g.lava=Math.max(g.lava,g.cam+38);
  const old=g.y,a=gravity*g.tempo*g.tempo;
  g.y+=g.vy*dt-a*dt*dt/2;g.vy-=a*dt;
  g.cam=Math.max(g.cam,g.y-g.h+160);
  // Time dilation never slows the player's steering.
  const dx=axis?speed*real*axis:target==null?0:limit(target-g.x,-speed*real,speed*real);
  g.vx+=(dx/real-g.vx)*Math.min(1,real*18);
  g.x=limit(g.x+dx,14,W-14);
  for(const p of g.tiles){
   if(p.amp)p.x=p.base+p.amp*Math.sin(g.age*p.rate+p.phase);
   if(p.bounce)p.bounce=Math.max(0,p.bounce-dt);
  }
  for(const o of g.loot){
   if(o.taken)continue;
   if(!o.seen&&o.kind!=='coin'&&g.h+g.cam-o.y>=104){
    o.seen=true;g.events.push({what:'drop',kind:o.kind});
   }
   if(!o.free)o.x=o.p.x+(o.offset||0);
   const dist=Math.hypot(g.x-o.x,g.y+16-o.y);
   if(o.kind==='coin'&&dist<(g.magnet?166:g.rocket?92:39)){
    o.free=true;const u=Math.min(1,dt*650/Math.max(1,dist));
    o.x+=(g.x-o.x)*u;o.y+=(g.y+16-o.y)*u;
   }
   if(dist<(o.kind==='coin'?26:34))collect(g,o);
  }
  if(g.vy<=0){
   g.rocket=false;
   for(let i=g.tiles.length-1;i>=0;i--){
    const p=g.tiles[i];
    if(p.gone||p.y>old||p.y<g.y||p.y<=g.lava)continue;
    const w=width(g,p),dist=Math.abs(g.x-center(p,w));
    if(dist>w/2+9||(p.broken&&dist<10))continue;
    if(p.broken)p.kind='piece';
    land(g,p);break;
   }
  }
  // The last coin can complete a plan during a jump. Freeze before testing death.
  if(g.sum>=g.goal&&progress(g)<g.stage.need&&!g.reminded){
   g.reminded=true;g.events.push({what:'goal',x:g.x,y:g.y});
  }
  if(g.sum>=g.goal&&progress(g)>=g.stage.need){
   g.freeze=true;
   g.events.push({what:'level',x:g.x,y:g.y});
   return;
  }
  if(g.y<=g.lava){
   if(g.shield){
    g.shield=0;g.y=g.lava+4;g.vy=boost*g.tempo;g.rocket=true;g.ice=Math.max(2,g.ice);
    g.events.push({what:'rescue',x:g.x,y:g.y});
   }else{
    g.dead=true;g.events.push({what:'death',x:g.x,y:g.lava});return;
   }
  }
  if(g.tiles.at(-1).y<g.cam+g.h+150||g.tiles[0].y<g.cam-80)populate(g);
 }
 return {create,tick,next,restore,width,center,plan,progress,labels,powers,quota,validGoal,compact,limit,jump,boost,gravity,speed};
})();
if(typeof module!=='undefined')module.exports=Tower;
