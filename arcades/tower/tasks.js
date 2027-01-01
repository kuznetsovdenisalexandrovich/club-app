'use strict';
// Pixel art in the same 240-unit coordinate system as the facade.
function parcel(){
 frame(-12,-10,24,21,'#b7673d',ink,2);box(-10,-8,19,14,'#faa155');
 box(-3,-8,6,16,'#ffec99');box(-10,-7,19,2,'#ffd472');
 box(4,1,4,4,white);box(5,2,2,2,navy)
}
function contract(){
 frame(-12,-15,24,31,white,ink,2);
 box(-7,-10,10,3,'#235888');box(-7,-4,14,2,'#57a5d6');box(-7,1,14,2,'#57a5d6');
 stroke(-5,7,-2,10,'#04867e',2);stroke(-2,10,5,5,'#04867e',2);
 box(6,-13,4,4,mint)
}
function spam(){
 frame(-15,-10,15,7,red);frame(-16,-7,33,20,'#eb274c',ink,2);box(-13,-5,26,2,'#ff9b73');
 stamp(()=>icon('no'),0,4)
}
function briefcase(){
 frame(-8,-13,16,9,ink,sun,2);frame(-20,-8,40,20,'#ad4e36',sun,2);
 box(-18,-5,36,8,'#ff9344');box(-17,-5,34,2,white);
 box(-4,-2,8,7,ink);box(-3,-1,6,5,sun)
}
function coffee(){
 frame(-1,-5,11,10,ink,white,2);frame(-9,-7,15,14,white);
 box(-8,-6,13,3,'#843432');box(-7,-5,6,1,'#ffb948');
 box(-6,0,9,4,red);box(-11,7,20,2,white);box(-4,-11,2,3,white);box(1,-12,2,3,white)
}
function padlock(){
 frame(-7,-12,14,15,ink,sun,3);frame(-11,-4,22,15,sun,ink,2);
 box(-9,-3,18,2,white);box(-2,0,5,4,ink);box(-1,4,3,3,ink)
}
function phone(on,t){
 const a=on?mint:'#ff5573';
 frame(-18,-3,36,17,a,ink,2);frame(-12,-8,24,15,a,ink,2);
 frame(-7,-3,14,13,ink);frame(-4,0,8,7,a);
 box(-15,8,30,3,ink);
 const v=on?round(sin(t*27)*2):0;
 stamp(()=>{
  frame(-21,-15,43,9,a,ink,2);
  for(const d of [-1,1])frame(15*d-6,-12,13,10,a,ink,2);
  box(-16,-13,32,2,white)
 },0,v);
 if(on){
  for(const d of [-1,1]){
   stroke(d*12,-21,d*17,-28,sun,2);stroke(d*19,-18,d*25,-20,sun,2)
  }
  box(-1,-30,2,7,sun)
 }else stamp(()=>icon('no'),0,3)
}
function taskBoard(t){
 if(g.job==='lift'){elevator(t);return}
 const q=g.trial,top=topY+2,h=botY-topY-4;
 const y=top+h/2;
 const a=district[g.building],scale=clamp(h/170,.65,1.21);
 const lane=i=>X+(i-1)*65;
 const panel=(x,y,w,h,accent)=>{frame(x,y,w,h,ink,accent,2);box(x+4,y+4,w-8,h-8,a.trim)};
 c.save();c.beginPath();c.rect(X-116,top,232,h);c.clip();
 if(g.stun>0&&!reduced)c.translate(round(sin(g.stun*85)*2),0);
 if(g.job==='paper'){
  const dest=top+h-20;
  for(let i=0;i<3;i++){
   const x=lane(i),on=q.lane===i;
   frame(x-29,top,58,h,ink,on?sun:a.edge,2);
   box(x-26,top+3,52,h-6,grad(top,h,[a.trim,on?'#814351':'#21214a']));
   for(let j=0;j<h-30;j+=12)for(const d of [-1,1])box(x+d*21,top+4+(j+t*14)%(h-32),1,6,'#adacff7c');
   box(x-25,dest-1,50,2,on?sun:'#767092')
  }
  const pos=top+21+(dest-top-21)*Math.min(1,q.elapsed/q.duration);
  for(let i=0;i<3;i++)if(i===q.item||i===q.bad){
   const x=lane(i),good=i===q.item;
   box(x-8,pos-23,16,12,good?'#7ffff333':'#ff2b4d33');
   stamp(good?contract:spam,x+sin(t*6)*2,pos,.95);
   if(good)star(x+17,pos-9,2,sun)
  }
  stamp(briefcase,lane(q.lane),dest,.99)
 }else if(g.job==='pin'){
  const on=shownDigit(q);
  const hh=Math.min(186,h-6);
  panel(X-97,y-hh/2,194,hh,a.edge);
  for(const d of [-1,1]){
   for(let i=0;i<9;i++){
    const len=2+Math.abs(sin(i*1.6+t*7))*(on===-1?7:29)*scale;
    box(X+d*(41+i*5),y-6-len*.5,3,len,i%2?mint:a.edge)
   }
  }
  const active=q.show?Math.floor(q.elapsed/q.beat):q.done;
  frame(X-30,y-40*scale,60,65*scale,ink,on>=0?sun:'#8d91ce',2);
  tag(q.show?on>=0?String(on+1):'':String(q.done<q.total?'?':''),X,y-7*scale,Math.floor(61*scale),on>=0?sun:mint);
  for(let i=0;i<q.total;i++){
   const x=X+(i-(q.total-1)*.5)*22;
   frame(x-8,y+34*scale,16,8,i<active?mint:i===active?sun:navy)
  }
 }else if(g.job==='call'){
  for(let i=0;i<3;i++){
   const x=lane(i),on=i===q.ring&&q.wait<=0;
   const hh=Math.min(129,h-12);
   panel(x-30,y-hh/2,60,hh,on?mint:'#b45486');
   if(on)box(x-26,y-hh/2+4,52,hh-8,grad(y-hh/2,hh,['#0d806a','#102139']));
   stamp(()=>phone(on,t),x,y-3,.98);
   if(on)stamp(()=>icon('go'),x,y+hh*.29,1.2);
   else stamp(()=>icon('no'),x,y+hh*.29,1.2)
  }
  frame(X-94,y-Math.min(88,h*.48),188,8,ink);
  box(X-92,y-Math.min(88,h*.48)+2,184*Math.max(0,1-q.elapsed/q.duration),4,sun)
 }else if(g.job==='run'){
  const base=top+h*.72;
  const x=X-65,x2=x+198*(1-q.elapsed/q.duration);
  for(let i=0;i<6;i++){
   const cx=X-118+(i*49-t*31%49);
   frame(cx,base-34,47,38,'#443562',navy,2);
   box(cx+4,base-29,35,3,a.edge);
   for(let j=0;j<4;j++)box(cx+5+j*10,base-20,6,16,ink)
  }
  frame(X-118,base,236,48,'#292754',ink,2);
  box(X-118,base+2,236,3,white);box(X-118,base+23,236,2,a.edge);
  for(let i=0;i<9;i++)box(X-120+i*34-(q.elapsed/q.duration*198)%34,base+13,18,3,sun);
  for(let i=0;i<4;i++){
   const k=X-117+i*67;
   frame(k,base+29,20,h,navy);
   for(let j=0;j<4;j++)box(k+2+j*4,base+31,2,h,'#353456')
  }
  const accel=198/q.duration;
  const zone=x+accel*.14,zw=accel*.44;
  const ready=x2>=zone&&x2<=zone+zw;
  frame(zone-2,base-1,zw+4,21,'#10675c',ink,2);
  box(zone,base+1,zw,4,mint);
  for(let i=4;i<zw-4;i+=10)stroke(zone+i,base+14,zone+i+5,base+8,mint,2);
  if(ready)box(zone,base+1,zw,4,white);
  if(h>185)stamp(()=>{
   frame(-19,-11,32,12,'#ffc725');frame(-26,-5,50,12,'#ffb22f');
   frame(-12,-16,19,6,white);box(-16,-10,11,5,'#345484');box(-2,-10,11,5,'#345484');
   for(const u of [-15,14]){frame(u-4,3,9,9,ink);box(u-2,5,5,4,'#aaa0f9')}
   for(let i=0;i<6;i++)box(-11+i*3,-15+(i%2)*2,2,2,ink);
   box(-24,-3,4,3,red);box(19,-3,4,3,white);
   box(-35,3,6,2,white);box(-44,6,7,1,mint)
  },X+81-q.done*4,base-48+sin(t*12));
  const air=sin(PI*q.air/.72);
  for(let i=0;i<3;i++)box(x-31-i*6,base-12-i*4,11,1,white);
  stamp(()=>person(t,0,q.air>0?air:.5+.45*sin(t*16)),x,base-3-air*Math.min(51,h*.31),1.05);
  stamp(parcel,x2,base-12,1.17);
  if(ready)stamp(()=>icon('go'),x2,base-41,1.45)
 }else if(g.job==='signal'){
  const hh=Math.min(h-6,181);
  panel(X-96,y-hh/2,192,hh,a.edge);
  const left=X-79,width=158,bar=y+hh*.18;
  for(let i=0;i<16;i++){
   const r=(i+.5)/16,len=hh*(.08+r*.34);
   const ok=r>=q.low&&r<=q.high;
   box(left+i*10,bar-len,7,len,r>q.power?ok?'#256d6d':'#494569':ok?mint:'#ff526a')
  }
  const inside=q.power>=q.low&&q.power<=q.high;
  frame(left-2,bar+3,width+4,13,'#723050');
  box(left+q.low*width,bar+4,width*(q.high-q.low),11,'#22c39b');
  frame(left+width*q.power-3,bar,7,20,white);
  tag((Math.max(0,q.duration-q.elapsed)).toFixed(1)+' с',X-51,y-hh*.28,17,white);
  box(left,y+hh*.37,width,5,ink);
  box(left,y+hh*.37,width*Math.min(1,q.done/q.total),5,inside?mint:sun)
 }
 c.restore()
}

function special(){
 switch(g.building){
  case 0:
   frame(-12,-11,24,22,'#68629d',ink,2);frame(-9,-8,17,16,navy,white);
   frame(-6,-5,11,10,sun);box(-2,-7,2,14,ink);box(-8,-1,15,2,ink);box(6,-2,2,6,sun);break;
  case 1:
   frame(-8,-12,16,18,'#211540',ink,2);frame(-5,-10,10,15,'#ed4e67',white);
   for(let y=-8;y<0;y+=3)box(-3,y,6,1,ink);
   box(-2,4,4,6,ink);box(-7,9,14,2,ink);break;
  case 2:
   frame(-13,-7,13,14,'#ffc137',ink,2);box(-9,-3,5,6,ink);
   frame(-2,-4,15,7,sun);box(5,2,3,5,ink);box(10,2,3,5,ink);break;
  case 3:
   frame(-10,-5,20,11,sun,ink,2);frame(-6,-9,12,10,sun);frame(-2,-10,5,14,'#fa7632');
   frame(-13,3,27,6,sun,ink,2);break;
  case 4:
   frame(-6,2,13,9,red,ink,2);box(-1,-6,3,10,ink);
   frame(-11,-9,11,7,mint,ink);frame(1,-11,10,9,'#52d949',ink);box(5,-9,4,2,white);break;
  case 5:
   frame(-6,-8,13,16,white,ink,2);frame(-4,-12,9,6,red);frame(-3,-4,7,7,ice);
   for(const d of [-1,1])frame(d*8-2,2,5,9,red);box(-2,7,5,6,red);box(-1,7,3,5,white)
 }
}
