function hud(){
 box(0,0,W,44,'#100935ef');box(0,43,W,1,'#6553bd');
 sprite('coin',23,22,20,14);print(String(score).padStart(6,'0'),44,22,19,gold,87,'left');
 print('УР. '+level,183,12,16,cyan,112);
 print(wave===4?'БОСС':'ВОЛНА '+wave,183,32,14,'white',110);
 if(lives>3||lifeFlash>0){
  pickupIcon('heal',278,22,3);
  print('× '+lives,301,22,21,lifeFlash>0?gold:'#fff',50,'left')
 }else for(let i=0;i<3;i++){c.globalAlpha=i<lives?1:.22;sprite('buddy',273+30*i,22,20)}
 c.globalAlpha=1;
}
function over(){
 const paused=state==='pause',success=state==='passed'||state==='win';
 const compact=H<555;
 const bottom=round(($('footer').getBoundingClientRect().top-field.getBoundingClientRect().top)*H/field.clientHeight);
 const y=bottom*.47;
 box(0,0,W,H,'#0e0836bd');
 if(success)for(let i=0;i<22;i++)star(10+(i*61)%340,(t*57+i*97)%H,3,i%2?gold:cyan);
 hero(180,bottom*.12,compact?3:4);
 headline(paused?'ПАУЗА':success?'ПОБЕДА!':state==='ended'?'ИТОГ':'GAME OVER',bottom*.30,Math.min(50,bottom*.115),305,!paused);
 print('Уровень '+level+' · '+zone().name,180,y,22,gold,322);
 print(success?'Босс повержен':wave===4?'Босс · '+zone().boss:'Волна '+wave+' из 3',180,bottom*.565,17,cyan,317);
 print('СЧЁТ  '+score,180,bottom*.69,27,'#fff',320);
 print(paused?'Возражения подождут':prize||finalLine,180,bottom*.805,18,prize?gold:'#fff',318);
 const note=state==='passed'?'Дальше · '+(level+1)+' · '+worldFor(level+1).name:('Рекорд · '+record);
 print(note,180,bottom*.916,17,cyan,313)
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function explosion(q){
 const p=q.age/.42,rad=q.size*(9+35*(1-(1-p)**3));
 c.globalAlpha=1-p;
 for(let j=0;j<24;j++){
  const a=j*Math.PI/12;
  box(q.x+cos(a)*rad-2,q.y+sin(a)*rad-2,4,4,j%3?gold:q.col);
 }
 const size=round((1-p)*11*q.size);
 for(let i=0;i<7;i++){
  const a=i*6.28/7,x=q.x+cos(a)*p*rad,y=q.y+sin(a)*p*rad;
  box(x-size,y-size,size*2,size*2,q.col);
  box(x-size*.6,y-size*.6,size*1.2,size*1.2,'#ffb631');
 }
 star(q.x,q.y,size*2,'#fffaae');c.globalAlpha=1;
}
function drawEnemy(e){
 const x=e.x,y=e.y;
 if(e.id===5){
  const angry=e.hp<=hpMax()/3;
  bubble(zone().boss,180,74,zone().hue,18);
  for(let j=0;j<12;j++){
   box(51+j*22,106,16,9,ink);
   box(53+j*22,108,12*clamp(e.hp*12/hpMax()-j,0,1),5,angry?gold:pink)
  }
  if(attack<.38)star(x,y+47,5+round((.38-attack)*21),gold);
  bossArt(x,y,5);
  if(e.flash>0)star(x,y+25,8,'white');
  return
 }
 const col=types[e.id][3];
 if(e.id===3&&(e.warning||e.dash)){
  for(let i=0;i<3;i++){
   const k=y+(e.dash?-1:1)*(22+8*i);
   for(let j=-2;j<=2;j++)box(x+j*3,k-2*Math.abs(j),3,3,cyan)
  }
 }
 if(e.id===4&&e.warning){
  for(let i=-1;i<=1;i++)box(x+i*18-1,y-15,2,34,cyan);
  box(x-22,y+23,44,3,ink);
  box(x-22,y+23,44*clamp((4.35-e.age)/1.25,0,1),3,cyan)
 }
 if(e.pair){
  ufo(e.id,x-23,y,1.45);ufo(e.id===7?4:e.id,x+23,y,1.45)
 }else if(e.ghost){
  for(let j=-3;j<=3;j++)box(x-18+sin(j*3+t*18)*7,y+j*4,36,2,'#dabaff88')
 }else{
  if(e.id===1&&e.warning)c.globalAlpha=.6;
  ufo(e.id,x,y,e.solo?1.45:2);
  c.globalAlpha=1
 }
 if(e.id===0){
  for(let i=0;i<e.hp;i++){
   box(x-26+i*13,y+20,12,7,ink);box(x-24+i*13,y+22,8,3,gold)
  }
 }
 if(e.flash>0)star(x,y,11,'white');
 bubble(types[e.id][0],e.home,y-40,e.id,15);
}
function shot(b){
 const {x,y}=b;
 if(b.kind==='paper'){
  box(x-9,y-10,18,21,'#ba1f59');box(x-7,y-8,14,17,'white');
  box(x-5,y-6,9,2,pink);print('КП',x,y+2,11,ink,13,'center',false)
 }else{
  const r=b.kind==='heavy'?9:6;
  box(x-r+2,y-r-8,2*r-4,9,'#ff366982');
  box(x-r,y-r,2*r,2*r,ink);box(x-r+2,y-r+2,2*r-4,2*r-4,'#ff1757');
  star(x,y,r-2,'#ffff94')
 }
}
function drawWorld(){
 for(const s of shots){
  box(s.x-2,s.y+5,4,13,'#37d5ff55');
  box(s.x-3,s.y-6,6,14,s.hot?'#c83245':'#146bdb');box(s.x-2,s.y-6,4,11,s.hot?'#ffa72c':cyan);box(s.x-1,s.y-6,2,8,'white')
 }
 for(const e of enemies)drawEnemy(e);
 for(const q of rings)explosion(q);
 for(const q of bits){c.globalAlpha=Math.min(1,q.life*4);box(q.x,q.y,q.r,q.r,q.col)}
 c.globalAlpha=1;
 if(strike)drawStrike();
 for(const d of drops)drawDrop(d);
 // The first pickup spawns on top of the floating sale caption. Keep the
 // caption in the simulation, but do not freeze it behind the pickup.
 for(const w of state==='bonus'?[]:words){
  if(w.y<58||enemies.some(e=>Math.abs((e.home||e.x)-w.x)<109&&w.y>e.y-70&&w.y<e.y+40))continue;
  if(words.some(v=>v!==w&&v.life>w.life&&Math.abs(v.y-w.y)<32&&Math.abs(v.x-w.x)<115))continue;
  c.globalAlpha=Math.min(1,w.life*4);box(w.x-57,w.y-11,114,22,ink);print(w.s,w.x,w.y,15,w.col,106)
 }
 c.globalAlpha=1;
 if(!finish||finish.win){
  if(!reduced.matches){
   const tilt=clamp((px-target)/60,-1,1);
   for(let j=0;j<7;j++){
    const p=(t*2.7+j/7)%1;
    c.globalAlpha=1-p;
    box(px+tilt*p*23+sin(j*3)*6,py()+19+p*22,3,4,j%2?pink:gold)
   }
   c.globalAlpha=1
  }
  hero(px,py(),3,guard>0||shield);
  if(shield)for(let i=0;i<4;i++){
   const a=(reduced.matches?0:t*3)+i*Math.PI/2;
   star(px+25*cos(a),py()+25*sin(a),3,cyan)
  }
 }
 for(const b of bolts)shot(b)
}
function waveCard(){
 const boss=wave===4,accent=boss?pink:cyan;
 const progress=clamp(Math.min((intro-banner)/.19,banner/.21),0,1);
 c.save();c.globalAlpha=progress;
 const mid=round(H*.45);
 if(!reduced.matches)c.translate(0,round((1-progress)*(banner>.5?22:-22)));
 box(0,mid-66,W,132,'#0d0736f5');
 const emblem=[0,0,3,6,5][wave];
 const bob=reduced.matches?0:4*sin(5*t);
 if(boss)bossArt(180,(mid-65+44)/2+bob,4);
 else ufo(emblem,180,round((mid-65+44)/2+bob),3);
 for(const d of [-1,1]){
  box(0,mid+65*d,W,2,accent);
  for(let j=0;j<5;j++){
   const w=4+j,x=180+d*(128+10*j)-w/2;
   box(x,mid-27,w,4,accent);box(x,mid-17,w,4,boss?gold:pink)
  }
 }
 headline(boss?'БОСС':'ВОЛНА 0'+wave,mid-22,47,218,boss||wave===3);
 print(boss?zone().boss:wave===1?'Уровень '+level+' · '+zone().name:waves[wave].line,180,mid+33,20,'#fff',320);
 c.restore()
}
function tube(){
 if(reduced.matches)return;
 // Subtle scanlines and a rolling band, without full-screen flashes.
 const y=(t*80)%(H+110)-80;
 box(0,y,W,48,'#a4dfff0a');box(0,y+48,W,2,'#a4dfff14');
 if(damage>0){
  c.globalAlpha=damage/.4;
  for(let i=0;i<6;i++){
   const w=2+i*3;
   box(0,44,w,H-44,'#ff23502a');box(W-w,44,w,H-44,'#ff23502a')
  }
  c.globalAlpha=1
 }
 c.fillStyle='#16002412';
 for(let i=46;i<H;i+=4)c.fillRect(0,i,W,1)
}
function showBonus(){
 drawWorld();
 if(!lesson.classList.contains('over-score'))hud();
 box(0,0,W,H,'#0c062fb3');
 const d=drops[0],x=d.x,y=d.y;
 const col=pickups[d.kind][1];
 // The luminous brackets mark the real pickup, on its actual falling path.
 for(let i=y+34;i<py()-32;i+=12)box(x-1,i,3,5,'#fff7b2');
 for(const a of [-1,1])for(const b of [-1,1]){
  const u=x+(a===1?19:-22),v=y+(b===1?19:-22);
  box(u,v-(b===1?6:0),3,9,col);box(u-(a===1?6:0),v,9,3,col)
 }
 drawDrop(d);hero(px,py(),3,guard>0||shield)
}
function match(dt){
 if(state==='run')carry+=dt;
 while(state==='run'&&carry>=1/60){tick();carry-=1/60}
 if(state==='bonus'){showBonus();return}
 if(state!=='run'){over();return}
 c.save();
 if(shake>0&&!reduced.matches){
  c.translate(round(shake*sin(96*t)),round(shake*cos(121*t)));
  sky()
 }
 if(banner>0){
  hero(px,py(),3);waveCard()
 }else drawWorld();
 c.restore();
 tube();hud();
 drawStatus();
}
const pickupSprites={
 triple:['...#...','..###..','#..#..#','#..#..#','#..#..#','.#.#.#.','...#...'],
 rapid:['...###.','..###..','.###...','#######','...###.','..###..','.###...'],
 shield:['#######','####..#','####..#','####..#','.###.#.','..###..','...#...'],
 slow:['#######','.#...#.','..###..','...#...','..#.#..','.#.###.','#######'],
 heal:['.##.##.','#######','#######','#######','.#####.','..###..','...#...']
};
function pickupIcon(kind,x,y,size=2){
 const col=pickups[kind][1];
 pickupSprites[kind].forEach((row,i)=>{
  for(let j=0;j<7;j++)if(row[j]==='#')box(x+size*(j-3.5),y+size*(i-3.5),size,size,col)
 })
}
function drawDrop(d){
 const {x,y,kind}=d,col=pickups[kind][1];
 c.save();c.shadowBlur=10;c.shadowColor=col;
 box(x-13,y-13,26,26,ink);c.restore();
 box(x-11,y-13,22,26,col);box(x-13,y-11,26,22,col);
 box(x-11,y-11,22,22,ink);
 if(kind==='heal'){
  pickupIcon(kind,x,y,3);
  box(x-7,y-7,4,3,'#fff5fb');
 }else pickupIcon(kind,x,y);
 if(!reduced.matches){
  const u=(t*1.6)%1;
  c.globalAlpha=1-u;star(x+11,y-9-6*u,3,'white');c.globalAlpha=1
 }
}
function drawStrike(){
 const {x,ttl}=strike;
 const y=wave===4?120:45,h=H*.88-y;
 if(ttl>0){
  const k=1-clamp(ttl/(1.04-.37*difficulty()),0,1);
  box(x-22,y,44,h,'#ff15492b');
  for(const d of [-1,1]){
   const edge=x+d*22;
   box(edge-1,y,3,h,'#820337');
   box(edge,y,1,h,'#ff9576');
  }
  for(let j=0;j<4;j++){
   const line=y+(h-18)*((j*.25+(reduced.matches?0:k))%1);
   for(let i=-3;i<=3;i++)box(x+i*4-2,line-Math.abs(i)*3,4,4,'#ff545e')
  }
  box(x-14,py()-71,28,30,'#700523');box(x-13,py()-70,26,28,'#ff334d');
  box(x-2,py()-66,4,12,'white');box(x-2,py()-51,4,4,'white');
  box(x-14,py()-41,28*k,3,'#ffdf55')
 }else{
  box(x-22,y,44,h,'#ff24586b');box(x-13,y,26,h,'#ff1a53');
  box(x-8,y,16,h,'#ffa635');box(x-4,y,8,h,'#fff8cb')
 }
}
function drawStatus(){
 const y=H*.927;
 const active=[];
 if(shield)active.push(['shield',0]);
 for(const [kind,duration] of [['rapid',rapid],['triple',boost],['slow',slow]])if(duration>0)active.push([kind,duration]);
 if(finish||banner>0&&wave>1)return;
 if(strike&&strike.ttl>0){
  box(56,y-16,248,32,'#7d0e37');
  print('УЙДИ С ЛИНИИ ОГНЯ',180,y,18,'#fff',226);
 }else if(active.length){
  const compact=active.length>1;
  const w=compact?75:210,total=w*active.length;
  box(180-total/2-5,y-16,total+10,32,'#0e0836f5');
  active.forEach(([kind,duration],i)=>{
   const x=180-total/2+w*i;
   pickupIcon(kind,x+15,y);
   const name=compact?'':pickups[kind][0]+' ';
   const label=duration>0?Math.ceil(duration)+' с':compact?'ЩИТ':'';
   print(name+label,x+32,y,16,pickups[kind][1],w-36,'left')
  })
 }else{
  const tip=elapsed<6&&wave===1&&level===1?'Веди пальцем влево и вправо':zone().name;
  box(34,y-15,292,30,'#110936df');print(tip,180,y,17,cyan)
 }
}
