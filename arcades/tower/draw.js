'use strict';
const $=q=>document.querySelector(q),main=$('main'),screenCanvas=$('#city'),ctx=screenCanvas.getContext('2d',{alpha:false});
const sky=document.createElement('canvas'),round=Math.round,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),{sin,cos,PI}=Math;
const ink='#100b30',navy='#211847',white='#fffae5',skin='#ffbe77',shade='#e86f49',sun='#ffe966',mint='#55ffe0',ice='#4fbfff',red='#ff3963',violet='#7d6bf4';
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let c=ctx,W,H,topY,botY,mid,X,step,wide,unit,bgLevel,dots=[];
function box(x,y,w,h,k){c.fillStyle=k;c.fillRect(round(x),round(y),round(w),round(h))}
function frame(x,y,w,h,k,r=ink,b=1){box(x,y,w,h,r);box(x+b,y+b,w-b*2,h-b*2,k)}
function grad(y,dy,colors){const a=c.createLinearGradient(0,y,0,y+dy);colors.forEach((v,i)=>a.addColorStop(i/(colors.length-1),v));return a}
function stroke(x,y,u,v,col,size=1){
 const n=Math.max(Math.abs(x-u),Math.abs(y-v),1);
 for(let i=0;i<=n;i++)box(x+(u-x)*i/n,y+(v-y)*i/n,size,size,col)
}
function tag(str,x,y,sz,col=white){c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.font=sz+'px Tiny,monospace';c.fillText(str,round(x),round(y))}
function stamp(fn,x,y,s=1,d=1){c.save();c.translate(round(x),round(y));c.scale(s*d,s);fn();c.restore()}
function star(x,y,r,col){box(x-r,y,r*2+1,1,col);box(x,y-r,1,2*r+1,col)}
function scenery(){
 bgLevel=g?.building??0;
 c=sky.getContext('2d');let seed=7283+bgLevel*171;
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
 const colors=district[bgLevel].sky;
 const center=topY+(botY-topY)*.63;
 box(0,0,W,H,grad(0,center+H*.12,colors));dots=[];
 for(let i=0;i<130;i++){
  const x=rand(W),y=rand(center);if(i<22)dots.push([x,y,rand(32)]);box(x,y,1,1,['#ffaed4','#978ee9','#ffefd7'][i%3])
 }
 let R=bgLevel===5?38:wide?48:53;
 for(let j=-R;j<=R;j++){
  const a=Math.sqrt(R*R-j*j);
  if(j>2&&j%7<1+Math.floor(j/18))continue;
  box(X-46-a,center-19+j,2*a,1,bgLevel===5?'#b4b1ff':j<0?j<-20?'#fff5b0':'#ffdf76':'#ffb04e')
 }
 for(let i=0;i<28;i++){
  const y=round(center+rand(86)-68),x=rand(W),len=rand(47);
  box(x,y,len,1,'#ffbda36b');box(x+8,y-2,len/2,1,'#ffbda36b')
 }
 for(let z=0;z<3;z++){
  let x=-11;
  while(x<W){
   let w=9+rand(20),y=center+16+z*28-rand(53+z*15);
   const color=[colors[2],district[bgLevel].wall,district[bgLevel].trim][z];
   box(x,y,w,H,color);box(x,y,2,H,['#f7939b','#a55baf','#513f98'][z]);
   if(rand(3)){box(x+4,y-5,w-7,5,color);box(x+6,y-9,w*.25,6,color)}
   if(!rand(3)){box(x+w-4,y-18,1,18,color);box(x+w-4,y-18,1,2,red)}
   for(let j=y+3;j<H;j+=6)for(let k=x+3;k<x+w-1;k+=4)if(!rand(3))box(k,j,2,3,['#ffbac1','#ffaa68','#91b8ff'][rand(3)]);
   x+=w+rand(3)
  }
 }
 box(0,botY-22,W,H,grad(botY-22,53,['#0d082700','#0d0827']));
 c=ctx
}
function size(){
 const r=main.getBoundingClientRect(),v=$('#view').getBoundingClientRect();
 wide=matchMedia('(orientation:landscape) and (max-height:550px)').matches;
 unit=(wide?v.width:r.width)/240;
 W=sky.width=screenCanvas.width=round(r.width/unit);H=sky.height=screenCanvas.height=round(r.height/unit);
 X=round((v.x+v.width/2-r.x)/unit);topY=round((v.top-r.top)/unit);botY=round((v.bottom-r.y)/unit);
 mid=round((topY+botY)/2);step=clamp(Math.floor((botY-topY)/3.45),45,72);
 scenery();paint()
}
function hand(x,y){frame(x,y,7,7,shade);box(x+1,y+1,5,4,skin);box(x+1,y+1,3,1,white)}
function head(t,kind){
 const girl=kind===1,guard=kind===2,boss=kind===3,hero=!kind;
 const hair=girl?'#9e2050':guard?'#33587e':boss?'#b98d87':'#302364';
 if(girl){frame(-7,-12,8,8,hair);box(-5,-11,4,2,red);frame(-10,-5,18,14,hair)}
 frame(-7,-6,15,14,shade,ink,2);frame(-5,-8,11,17,shade);
 box(-5,-6,11,12,skin);box(-2,6,6,1,skin);box(5,-1,3,4,shade);box(5,-1,2,3,skin);
 box(-7,1,3,3,skin);box(-7,1,2,1,shade);
 if(!boss){
  box(-9,-7,15,7,ink);box(-6,-9,12,6,ink);box(1,-8,8,6,ink);
  box(-7,-6,14,3,hair);box(-6,-7,10,2,hair);box(-7,-4,4,5,hair);
  if(hero){box(-10,-5,5,2,ink);box(-9,-8,5,3,ink);box(-7,-6,4,1,violet);box(-2,-7,5,2,'#6457d7');box(2,-7,4,1,'#a8bdfb');box(4,-5,3,1,violet)}
  if(girl){box(-6,-6,5,2,red);box(-2,-7,4,1,'#ff948a');box(-5,-10,5,1,sun)}
  if(guard){frame(-8,-9,16,6,hair);box(-6,-5,17,2,ink);box(0,-8,4,3,sun)}
 }else{box(-4,-7,9,4,skin);box(-2,-6,4,1,white);box(-7,-4,2,6,'#efdbc6');box(6,-4,1,3,white)}
 for(let i=0;i<2;i++){
  const x=-4+6*i;
  if(guard){box(x,-2,6,4,ink);box(x+1,-1,3,1,ice)}
  else{
   box(x,-2,5,5,ink);box(x+1,-1,3,3,white);
   box(x+(hero?3:2),-1,1,3,ink);
   if(!hero)box(x+(i?0:3),-2,2,2,ink);
   if(t%3.1<.09)box(x,-1,5,3,ink);
  }
 }
 if(hero){box(2,4,3,1,ink);box(5,3,1,1,ink)}
 else if(girl){box(1,4,4,2,'#a41d40');box(2,4,2,1,white)}
 else{box(-1,3,7,2,ink);box(-2,4,2,2,ink);box(5,4,2,2,ink)}
}
function person(t,kind=0,jump=0){
 const hero=!kind;
 if(hero){
  frame(-7,-8,6,8,'#334d9c');frame(-9,-3,8,4,ink);box(-8,-2,5,1,'#7387e9');
  const foot=round(jump*5);frame(1,-9-foot,6,9,'#5168c1');frame(1,-3-foot,9,4,ink);box(2,-2-foot,6,1,'#8894f5')
 }
 const suit=hero?white:kind===1?'#f75684':kind===2?'#385588':'#43295c';
 frame(-8,-19,16,13,suit,ink,2);box(-6,-9,12,1,hero?'#97c5eb':navy);
 box(-4,-17,8,3,white);box(-1,-16,3,6,red);box(0,-15,1,4,'#ff947b');
 if(hero){
  const swing=round(2*sin(t*9))-round(jump*3);
  stroke(-1,-14,-13,-12+swing,ink,4);stroke(-13,-12+swing,-20,-16+swing,ink,4);
  stroke(-1,-13,-13,-11+swing,red,2);stroke(-13,-11+swing,-19,-15+swing,red,2);
  frame(-11,-17,6,9,white);hand(-13,-12);
  frame(-16,-7,10,5,'#be6c36');frame(-19,-5,16,10,'#834033',ink,2);box(-17,-3,12,2,'#ed8041');box(-12,-2,3,3,sun);
  const a=round(jump*4);
  frame(5,-20-a,7,8,white);frame(9,-26-a,5,11,skin);hand(8,-30-a);
  frame(11,-36-a,5,14,'#ec364e');frame(7,-37-a,9,6,red);frame(8,-25-a,9,6,red);
  box(9,-36-a,5,1,'#ffc383');box(10,-24-a,5,1,'#ffc383')
 }
 stamp(()=>head(t,kind),0,-24+round(sin(t*4)*.7))
}
function icon(kind){
 if(kind==='case'){stamp(briefcase,0,0,.68)}
 else if(kind==='coffee'){coffee()}
 else if(kind==='lock'){padlock()}
 else if(kind==='local'){special()}
 else if(kind==='heart'){
  const rows=['0110110','1111111','1111111','0111110','0011100','0001000'];
  rows.forEach((r,j)=>[...r].forEach((a,i)=>{if(+a)box(i*2-7,j*2-6,2,2,j>3?'#e42766':red)}));
  box(-4,-4,3,2,white)
 }else if(kind==='pass'){
  frame(-11,-7,22,15,white);box(-10,-6,20,3,ice);box(-8,-1,6,6,'#2e5ad9');box(0,0,8,2,navy);box(0,4,5,1,navy);frame(-3,-10,6,5,sun)
 }else if(kind==='lift'){
  for(let i of [-4,3]){stroke(-7,i+3,0,i-3,ink,3);stroke(0,i-3,7,i+3,ink,3)}
 }else if(kind==='no'){
  stroke(-4,-4,3,3,white,2);stroke(-4,3,3,-4,white,2)
 }else{stroke(-6,0,-1,-5,mint,3);stroke(-1,-5,4,0,mint,3);box(-1,-4,3,10,mint)}
}
function skyline(t){
 if(bgLevel!==(g?.building??0))scenery();
 c.drawImage(sky,0,0);
 for(const [x,y,i] of dots)if(sin(t*2+i)>.36)star(x,y,1,white);
 const x=round((t*12)%(W+70))-35;
 box(x-11,topY+14,11,1,'#fff6bb70');box(x,topY+14,7,1,white);box(x+1,topY+12,1,2,white);box(x+4,topY+13,1,3,white)
}
function poster(t){
 const height=botY-topY,s=clamp(height/99,1.05,2.1);
 const x=X+24,y=mid+8;
 // Glass corner of the tower, cut by the foreground silhouette.
 const edge=X+48;
 for(let j=-1;j<Math.ceil((H-topY)/53);j++){
  const yy=topY+9+j*53;
  if(j<0)continue;
  frame(edge,yy,77,54,'#4653af',ink,2);frame(edge+6,yy+3,66,46,'#294984',ink,2);
  for(let i=0;i<2;i++){
   box(edge+8+i*31,yy+6,28,40,grad(yy+5,41,['#592899','#ff78a2','#ffb772']));
   for(let k=0;k<23;k++)box(edge+8+i*31+k,yy+6+(23-k),3,5,'#fdc9ba70')
  }
  box(edge-3,yy+44,77,7,ink);box(edge-2,yy+44,76,2,ice);
  if(j===1){stamp(()=>person(t,1),edge+30,yy+49,1.15,-1);box(edge+10,yy+43,44,4,navy)}
 }
 if(!wide)box(0,botY-22,W,H,grad(botY-22,53,['#0d082700','#0d0827']));
 const jump=sin(t*3)*3;
 const u=x-22*s,v=y-8*s+jump;
 stroke(edge+9,topY+4,u+12*s,v,ink,3);stroke(edge+9,topY+4,u+12*s,v,'#9dfafa',1);
 stamp(()=>person(t,0,.8),u,y+20*s+jump,s);
 for(let i=0;i<4;i++){const a=X-99+i*15,b=topY+((t*14+37*i)%height);
  stamp(()=>{frame(-5,-6,11,13,white);box(-3,-3,6,1,ice);box(-3,0,5,1,ice);box(1,3,3,1,red)},a+sin(t*2+i)*6,b,.78)}
}
function office(x,y,f,l,t,focus){
 const tile=g.rows[f][l],enemy=tile<0,bonus=tile>0;
 const color=enemy?red:bonus?sun:mint;
 const h=step-11,top=y-h,active=focus&&f!==g.floor;
 const b=district[g.building];
 frame(x-26,top,52,h,enemy?'#902347':bonus?'#a86026':'#224780',active?color:ink,2);
 box(x-22,top+4,44,h-6,grad(top,h,enemy?['#641638','#ff534d']:bonus?['#b5551e','#ffbd40']:b.glass));
 for(let i=0;i<4;i++)box(x-22+i*12,top+4,1,h-6,'#160d3b49');
 box(x-22,top+6,44,2,'#fffada38');
 box(x-19,top+4,13,1,white);box(x+7,top+4,10,1,white);
 if(enemy){
  const u=Math.min(1.33,(h-3)/32);
  if(tile===-3){
   frame(x-14,y-h*.72,28,h*.61,ink,violet,2);
   for(let i=0;i<7;i++){const a=3+sin(t*8+i*2)*2;box(x-10+i*3,y-h*.42-a,2,2*a,'#ff838a')}
  }else{
   stamp(()=>person(t+l,tile===-1?1:2),x+2,y+7+sin(t*3+l),u,l===2?-1:1);
   box(x-20,y-5,40,5,navy);box(x-21,y-6,42,2,'#ff9e7c')
  }
  stamp(()=>icon('no'),x+16,top+9,1);
 }else if(f!==g.floor){
  stamp(()=>icon(active&&g.gate?'lock':['go','pass','lift','heart','case','coffee','local'][tile]),x,top+h/2+sin(t*4+f)*1.5,clamp(h/37,1,1.35));
 }else{box(x-20,y-6,40,3,'#40c7b4')}
 frame(x-29,y-2,58,8,active?color:'#35395e',ink,1);box(x-27,y-1,54,2,active?white:color);
 if(active&&enemy)for(let k=-24;k<25;k+=8)box(x+k,y+2,4,3,'#811741');
 if(active&&bonus){star(x+17,top+15,2,white);star(x-15,y-11,2,white)}
}
function director(t){
 const b=g.building;
 person(t,b===2||b===4?1:3);
 if(b===0){
  frame(-7,-36,14,6,navy);box(-9,-32,19,3,ink);box(-6,-34,12,1,sun);
  for(const x of [-4,2])frame(x,-26,5,4,ink,sun)
 }else if(b===1){
  frame(-9,-35,17,5,violet);box(-9,-32,22,3,mint);
  frame(-5,-27,13,5,ink);box(-4,-26,10,1,ice);
  for(const x of [-9,7])frame(x,-27,4,8,violet)
 }else if(b===2){
  frame(-7,-36,15,6,red);box(-6,-33,13,2,sun);box(-9,-31,19,2,ink);
  frame(-7,-14,14,4,'#792354');box(-1,-14,3,3,sun)
 }else if(b===3){
  frame(-8,-34,16,6,'#ffb134');frame(-9,-30,20,3,sun);box(-1,-35,3,6,sun);
  for(const x of [-6,3])box(x,-17,3,9,'#fe883d')
 }else if(b===4){
  for(const x of [-7,-2,3]){box(x,-33,4,3,mint);star(x,-34,2,red);box(x,-34,1,1,sun)}
  frame(-5,-17,11,7,'#29a65d')
 }else{
  frame(-10,-35,21,6,white);box(-11,-31,4,12,white);box(8,-31,4,12,white);
  frame(-7,-29,16,10,'#31318d',ice);box(-4,-27,6,2,mint);box(-1,-18,8,2,white)
 }
}
function structure(y,f,t){
 const b=district[g.building],a=b.edge,k=b.wall,v=b.trim,top=y-step+6;
 frame(X-102,top-1,204,step+1,k,ink,2);
 for(let i=-1;i<=1;i++){
  const x=X+i*65;
  box(x-30,top,60,step-7,v);
  if(g.building===0){
   for(const d of [-1,1]){
    const u=x+d*31;
    box(u-2,top,4,step-6,'#ac6937');box(u-1,top,2,step-6,a);
    box(u-3,top,6,3,a);box(u-3,y-4,6,3,a)
   }
   for(let j=0;j<4;j++)box(x-24+j*6,top+3-j,48-j*12,1,a)
  }else if(g.building===1){
   for(let j=0;j<step-10;j+=5)box(x-32,top+3+j,4,3,(f+Math.floor(j/5+t*4))%4?ice:'#ef6bff');
   for(let j=0;j<13;j++)box(x-24+j*4,top+1,2,2,j%2?a:red)
  }else if(g.building===2){
   box(x-33,top,5,step-6,a);box(x-31,top,2,step-6,'#d76f4a');
   for(let j=0;j<12;j++)box(x-29+j*5,top,5,5,j%2?white:'#ff4a61')
  }else if(g.building===3){
   box(x-33,top,6,step-6,'#3b2536');
   for(let j=0;j<step-10;j+=8)box(x-32,top+j,4,6,'#d45a38');
   for(let j=0;j<7;j++)stroke(x-29+j*9,top+3,x-26+j*9,top,a,2)
  }else if(g.building===4){
   box(x-31,top,2,step-6,a);
   for(let j=0;j<step-9;j+=7){
    const u=x-32+(j%2?1:-2);
    box(u,top+j,5,4,j%2?'#91dc52':'#39ad6b');box(u+1,top+j,3,1,a)
   }
  }else{
   box(x-32,top,3,step-6,'#8872ee');
   for(let j=0;j<5;j++)box(x-20+j*9,top+1,6,2,(f+j)%3?mint:a);
   frame(x-34,top+step*.38,7,9,ice)
  }
 }
 for(const d of [-1,1]){
  const x=X+100*d;
  if(g.building===0){frame(x-3,top,6,step-4,a);frame(x-6,top+6,12,12,sun,'#a96229',2);box(x-1,top+9,2,6,'#9b4e29')}
  if(g.building===1){frame(x-3,top,7,step,red);for(let j=0;j<4;j++)box(x+6*d,top+5+j*8,3,4,a)}
  if(g.building===2){frame(x-3,top,6,step-4,white);frame(x-5,top+7,10,13,'#fe794c',a,2);box(x-1,top+8,2,11,white)}
  if(g.building===3){frame(x-4,top,8,step,'#9a654d');box(x-2,top,2,step,'#d79578');frame(x-6,top+4,12,6,'#6a5a66');box(x+3*d,top+5,2,2,sun)}
  if(g.building===4){for(let j=0;j<12;j++){const v=top+Math.floor(j*step/12),u=x+round(3*sin(j+f));box(u-4,v,8,6,j%2?'#55a042':'#277542');box(u-1,v,5,2,'#b2f462');if(j===3)star(u,v,3,'#ff7b99')}}
  if(g.building===5){frame(x-3,top,6,step,'#aaa4f6');frame(x-6,top+6,12,12,navy,'#afbaff',2);star(x,top+12,3,mint)}
 }
}
function facade(t){
 const j=g.jump,p=j?clamp(j.time/j.dur,0,1):0,blend=p*p*(3-2*p),air=sin(PI*p);
 const py=botY-step*.45;
 const tx=X+(g.lane-1)*65,ty=py-3;
 const scroll=j?(j.to-g.floor)*blend:0;
 const dim=g.floor+scroll;
 const line=f=>round(py-(f-dim)*step);
 c.save();c.beginPath();c.rect(0,topY-5,wide?2*X:W,botY-topY+8);c.clip();
 if(g.stun>0&&!reduced)c.translate(round(sin(g.stun*85)*2),0);
 const start=Math.min(g.top+1,Math.ceil(dim+(py-topY)/step)+1);
 for(let f=start;f>=Math.max(1,Math.floor(dim)-1);f--){
  const y=line(f);
  if(f===g.top+1){
   box(X-88,y-9,176,12,ink);box(X-88,y-9,176,4,sun);
   stamp(()=>director(t),X,y-4,1.4);
   frame(X-55,y-34,28,18,ink,sun);tag('ЛПР',X-41,y-25,12,sun);
   continue
  }
  structure(y,f,t);
  if(g.dark>0&&f>g.floor+1){
   box(X-99,y-step+6,198,step,ink);for(let l=-1;l<=1;l++)box(X+l*65-2,y-step*.45,4,2,red)
  }else{
   for(let l=0;l<3;l++)office(X+(l-1)*65,y,f,l,t,f===g.floor+1);
   if(f!==g.floor+1&&f!==g.floor)box(X-99,y-step+6,198,step,'#15133b59')
  }
  if(f===g.floor+1||f%5===0){
   frame(X-119,y-step*.5-7,18,15,ink,f===g.floor+1?mint:ice);
   tag(String(f),X-110,y-step*.5,12,white)
  }
 }
 if(g.race>0){
  frame(X+101,topY+3,18,17,ink,sun);tag(String(Math.ceil(g.race)),X+110,topY+11,13,sun)
 }
 const x=tx+(j?(j.lane-g.lane)*65*blend:0);
 if(g.shield)for(let k=0;k<8;k++)star(x+cos(t*3+k*.785)*26,ty-19+sin(t*3+k*.785)*23,1,sun);
 if(j?.to>g.floor+1)for(let k=0;k<11;k++)box(x-19+k*4,py-6,2,10+12*sin(k+t*31),k%2?white:sun);
 const scale=clamp(step/55,.93,1.27);
 stamp(()=>person(t,0,air),x,ty-air*step*.32+(g.stun>0?sin(g.stun*7)*4:0),scale,g.facing);
 for(const a of sparks)box(a.x,a.y,a.s,a.s,a.color);
 c.restore();
 if(g.stun>0&&!reduced)box(0,0,W,H,'#ff285328')
}
function elevator(t){
 const w=176,h=botY-topY;
 c.save();c.beginPath();c.rect(X-100,topY-5,200,h+10);c.clip();
 frame(X-97,topY,194,h,ink,violet,2);
 const y=topY+13+(h-26)*g.pos;
 const delta=(h-26)/(g.top+6);
 for(let i=0;i<=g.top+6;i++){
  const a=topY+13+delta*i;
  const n=g.top-i;
  box(X-83,a,n%5?7:13,1,ice);box(X+70,a,n%5?7:13,1,ice);
  if(n!==g.target&&(Math.abs(g.target-n)*delta<19||![g.top,20,10,-6].includes(n)||n!==g.top&&(g.top-n)*delta<19))continue;
  const s=n===g.target?mint:'#aaa6f2';if(n===g.target)box(X-90,a-(h-26)*g.zone,180,(h-26)*g.zone*2,'#16d5ab73');
  tag(n===-6?'P':String(n),X-54,a,15,s);tag(n===-6?'P':String(n),X+54,a,15,s);
 }
 frame(X-30,topY+4,60,h-8,'#251e58','#6651aa',3);
 for(let i=-1;i<=1;i++)box(X+i*11,topY+4,2,h-8,'#67519e');
 const a=topY+13+(h-26)*liftAt(g);
 box(X-89,a,178,1,mint);
 const yy=clamp(y,topY+23,botY-23);
 frame(X-23,yy-22,46,44,'#4466a5',sun,2);
 frame(X-19,yy-18,38,36,ink);
 stamp(()=>person(t),X+1,yy+13,.75);
 box(X-34,y-2,68,4,white);box(X-34,y,68,2,sun);
 for(const d of [-1,1])stamp(()=>{for(let i=0;i<6;i++)box(-i,i-5,2,11-2*i,sun)},X+d*37,y,-1,d);
 c.restore()
}
function paint(){
 const t=reduced?.28:time;
 if(!H)return;
 skyline(t);
 if(!g||state==='menu')poster(t);
 else if(g.stage==='task')taskBoard(t);
 else facade(t);
}
function heads(){
 const el=$('#hearts');c=el.getContext('2d');c.clearRect(0,0,45,13);
 for(let i=0;i<3;i++){c.globalAlpha=i<g.hp?1:.22;stamp(()=>icon('heart'),7+15*i,7,.90)}
 c.globalAlpha=1;c=ctx;el.setAttribute('aria-label','Жизни '+g.hp+' из 3')
}
function portrait(won){
 c=$('#portrait').getContext('2d');box(0,0,112,46,grad(0,46,[district[g.building].wall,district[g.building].edge]));
 for(let i=0;i<9;i++){box(i*14,18+sin(i*4)*9,12,30,navy);for(let j=0;j<4;j++)box(i*14+4,18+sin(i*4)*9+j*6,2,2,sun)}
 stamp(()=>won?person(1):director(1),55,47,1.27);
 box(0,39,112,7,ink);box(0,39,112,2,sun);
 frame(68,29,30,12,ink,sun);tag(won?'СДЕЛКА':'ЛПР',83,35,10,sun);
 c=ctx
}
