'use strict';
const FridayArt=(()=>{
 let c;
 const ink='#161632',night='#292343',paper='#fff2ca',gold='#ffbd51',mint='#61ffcb';
 function surface(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;return el
 }
 function bind(el){c=el.getContext('2d');c.imageSmoothingEnabled=false}
 function box(x,y,w,h,fill){
  c.fillStyle=fill;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
 }
 function ramp(x,y,w,h,colors,side=false){
  const gr=c.createLinearGradient(x,y,side?x+w:x,side?y:y+h);
  colors.forEach((v,i)=>gr.addColorStop(i/(colors.length-1),v));box(x,y,w,h,gr)
 }
 function glow(x,y,r,col){
  const gr=c.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,col.slice(0,7)+'00');box(x-r,y-r,r*2,r*2,gr)
 }
 function poly(color,...xy){
  // Scan-convert at the art resolution, without soft vector edges.
  const ys=xy.filter((_,i)=>i%2);
  for(let y=Math.floor(Math.min(...ys));y<Math.max(...ys);y++){
   const xs=[];
   for(let i=0,j=xy.length-2;i<xy.length;j=i,i+=2){
    let u=xy[i+1],v=xy[j+1];
    if((u<=y&&v>y)||(v<=y&&u>y))xs.push(Math.round(xy[i]+(y-u)*(xy[j]-xy[i])/(v-u)))
   }
   xs.sort((a,b)=>a-b);
   for(let i=1;i<xs.length;i+=2)box(xs[i-1],y,xs[i]-xs[i-1],1,color)
  }
 }
 function line(x,y,x2,y2,col,thick=1){
  const n=Math.max(Math.abs(x2-x),Math.abs(y2-y),1);
  for(let i=0;i<=n;i++)box(x+(x2-x)*i/n,y+(y2-y)*i/n,thick,thick,col)
 }
 function oval(x,y,rx,ry,col){
  for(let i=-ry;i<=ry;i++){
   let l=Math.round(rx*Math.sqrt(1-i*i/(ry*ry)));box(x-l,y+i,2*l+1,1,col)
  }
 }
 function write(x,y,txt,size,col,align='center',face='Pixel'){
  c.font=size+'px '+face+',monospace';c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(txt,Math.round(x),Math.round(y))
 }
 function city(w,h,sun,style=0){
  const r=Office.rng(913+style),pink=style===2||style===4,late=style===3||style>=5;
  ramp(0,0,w,h,late?['#282457','#5d4f9d','#ee7087','#ffab74']:pink?['#39284f','#d04464','#ff9469','#ffdf85']:['#432b67','#a34a70','#ff7859','#ffc457','#ffe699']);
  for(let i=0;i<48;i++){
   const x=r()*w,y=r()*.76*h,k=5+r()*40;
   box(x,y,k,2,'#ffbba035');box(x+6,y-2,k*.61,3,'#ffbaa02e');box(x-2,y+2,k*.84,1,'#ffdda24a')
  }
  const sy=Math.round(h*.58),radius=Math.round(h*.245);
  glow(sun,sy,radius*2.7,'#ffb72cd5');
  for(let y=-radius;y<=radius;y++){
   let q=Math.round(Math.sqrt(radius*radius-y*y));
   if(y>3&&y%6===0)continue;
   box(sun-q,sy+y,2*q,1,y<0?'#fffbd0':y<radius*.5?'#ffec85':'#ffce5e')
  }
  for(let layer=0;layer<3;layer++){
   let col=(late?['#805582','#533e73','#25224b']:['#d76460','#a35064','#593855'])[layer];
   for(let x=-15;x<w;){
    const wid=7+Math.round(r()*17),hh=Math.round(h*(.16+r()*.34-layer*.102)*(.6+Math.min(.4,Math.abs(x-sun)/110))),top=h-hh;
    box(x,top,wid,hh,col);box(x,top,2,hh,'#ffb06660');
    if(r()<.7)box(x+2,top-3,wid*.42,4,col);
    if(r()<.34){box(x+5,top-12,1,13,col);box(x+5,top-12,1,1,'#ffc177')}
    for(let i=top+3;i<h-1;i+=4)for(let k=x+3;k<x+wid-2;k+=4)
     if(r()>.3)box(k,i,2,2,r()<.25?'#ffe497':'#f9916b60');
    x+=wid+Math.floor(r()*3)
   }
  }
 }
 function fern(x,y,s){
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(s,s);
  const a='#183243',b='#22605a',d='#3ba36e';
  for(let i=0;i<14;i++){
   const tx=[-4,-11,7,10,-8,0,9,-11,6,-5,4,0,-8,11][i],ty=-8-(i*7%16),mx=Math.trunc(tx*.5),my=ty-(i%4);
   line(0,0,mx,my,a);line(mx,my,tx,ty+1,a,2);
   poly(i%3===0?b:a,mx,my,tx,ty-2,tx+Math.sign(tx)*2,ty+5,mx,ty+1);
   line(mx,my,tx,ty-1,i%3?b:d)
  }
  box(-6,-3,13,9,ink);box(-5,-1,11,6,'#935155');box(-7,-4,15,3,'#cf7760');
  box(-7,-4,11,1,'#ffbe64');box(-5,-1,2,5,'#ff9b63');box(2,-1,3,6,'#613453');c.restore()
 }
 function penthouse(w){
  const el=surface(w,216);bind(el);
  const sun=Math.round(w*.817),a=Math.round(w*.455);
  city(w,133,sun);
  box(0,0,a,216,night);
  for(let i=0;i<6;i++)box(a-42*i,0,2,155,'#56364f');
  for(let j=0;j<8;j++){box(0,j*15,a,1,'#462c46');box(0,j*15+1,a,2,'#211d37')}
  // Wide mullions with sunlit edges, ceiling, and venetian blinds.
  for(const x of [a,Math.round(w*.585),Math.round(w*.735),Math.round(w*.906),w-5]){
   box(x-4,0,9,139,'#30203e');box(x,0,2,139,'#8e464f');box(x+4,0,1,139,'#ffba61')
  }
  box(a,103,w-a,4,'#592d47');box(a,103,w-a,1,'#ffb468');
  box(0,0,w,9,ink);box(0,9,w,5,'#4b2948');
  for(let i=0;i<5;i++){
   box(a-3,15+i*6,w-a+4,Math.max(1,5-i),'#40203fdf');
   box(a-3,19+i*6,w-a+4,1,'#fe975d73')
  }
  for(let j=0;j<24;j++)box(a,16+j*5,Math.round(w*.13),2,'#542c46cc');
  box(a-2,19,3,111,'#241b37');box(a+11,12,1,117,'#552a3e');
  box(0,128,w,25,'#61324b');box(0,127,w,4,'#311d38');box(a,127,w-a,1,'#ff9748');
  box(0,146,w,8,ink);ramp(0,153,w,63,['#a34846','#593045','#241d38']);
  for(let i=0;i<7;i++)box(0,154+i*11,w,1,'#23183476');
  for(let x=-80;x<w+230;x+=35)line(x,153,x+(x-sun)*.54,215,'#361d3977');
  for(let i=0;i<7;i++)poly('#ff9e4742',a+32*i,153,a+32*i+26,153,a-26+32*i,216,a-57+32*i,216);
  poly('#ffb53b22',sun-30,44,sun+42,44,sun-36,202,sun-197,202);
  fern(a+10,151,3);fern(w-6,156,3);
  // Desk, monitor, folders and mug.
  const x=sun-1;box(x,144,w-x,7,ink);box(x+4,150,6,24,ink);box(x,145,w-x,1,'#ef9652');
  box(x+43,150,36,23,'#281c37');box(x+45,152,28,8,'#49243d');box(x+53,155,9,1,'#c16453');
  box(x+20,136,6,7,ink);box(x+13,142,20,2,ink);box(x+2,113,42,26,ink);
  box(x+4,115,38,21,'#373669');box(x+5,116,36,19,'#344166');
  for(let i=0;i<4;i++){box(x+9,120+i*3,11+i%2*4,1,'#899fa2');box(x+28+i*3,131-i*2,2,2+i*2,'#f59454')}
  for(let i=0;i<4;i++){box(x-9,141-i*2,19,1,'#ffd891');box(x-10,142-i*2,19,1,'#964d51')}
  box(x+47,135,9,9,'#fe925a');box(x+52,135,4,9,'#953d4a');box(x+56,136,3,6,ink);box(x+46,134,11,2,paper);
  for(let i=0;i<5;i++){box(0,190+i*6,w,2,'#100d2521')}
  glow(sun,72,65,'#ffcf562b');
  ramp(0,0,w*.71,216,['#151329','#201932f9','#211937df','#321c4000'],true);
  ramp(0,157,w,59,['#120d2600','#120e2866','#100c23e6']);
  return el
 }
 function sprint(x,y,t){
  const k='#160f2c',s='#29325a',b='#414881',hi='#757db7',h='#fa8053',skin='#ffb86b',r='#ab4050',red='#ff5146',white='#fff7d3';
  c.save();c.translate(x,y);
  oval(0,116,54,4,'#140c2c75');oval(14,116,40,2,'#140f307d');
  // Rear leg and raised shoe.
  poly(k,-23,67,-7,79,-34,106,-50,94,-62,91,-65,86,-57,75,-52,75,-46,85,-37,88);
  poly(s,-24,71,-9,80,-35,101,-49,92,-45,86,-36,91);
  poly(b,-24,71,-19,76,-37,96,-45,88,-36,90);
  line(-61,86,-56,78,hi,2);line(-54,78,-50,82,'#e47862',2);
  // Bent knee, pant cuff and patent leather.
  poly(k,-23,67,-11,89,-1,88,17,79,24,112,40,115,53,113,51,106,38,103,34,69,28,64);
  poly(s,-19,70,-8,85,18,76,23,87,27,105,35,102,31,70,26,67);
  poly(b,-4,69,21,66,28,69,32,89,27,82,20,73,4,79);
  poly(hi,7,67,28,65,33,81,27,71);line(32,70,37,96,h,2);
  line(28,108,38,106,b,2);line(42,106,48,107,skin,2);box(26,113,24,2,'#070d26');
  c.translate(0,Math.round(1.7*Math.sin(t*4)));
  // Flying red tie, white shirt and open suit jacket.
  poly(k,-3,40,-23,51,-37,76,-16,75,1,77,18,70,15,48);
  poly(s,-3,42,-20,51,-33,73,-15,69,3,75,15,68,12,52);
  poly(b,-15,50,0,45,-11,68,-31,72);poly(hi,-13,49,1,43,-7,49,-22,56);
  poly(white,2,43,16,48,10,69,-3,53);poly('#b5b8de',-4,47,3,45,11,53,4,58);
  poly(k,0,49,-5,59,-11,56,-8,63,-29,72,-19,48);
  poly(b,-3,49,-11,54,-7,55,-16,64,-1,55);
  const flap=Math.sin(t*5)*3|0;
  poly(k,6,51,14,52,10,61,-5,68,-33,63+flap,-47,57+flap,-37,54+flap,-5,60,6,55);
  poly('#d12a40',5,55,12,53,9,59,-5,66,-34,61+flap,-43,57+flap,-37,56+flap,-5,62);
  line(-36,56+flap,-6,62,red,2);box(6,52,6,4,red);box(6,52,4,1,'#ffb651');
  // Document hand behind.
  poly(k,-14,50,-28,52,-45,71,-36,80,-17,68,-8,60);
  poly(s,-18,53,-26,54,-42,70,-35,76,-20,64);line(-26,54,-17,53,hi,2);
  line(-26,55,-40,69,b,3);line(-40,69,-36,73,white,3);
  poly(k,-37,73,-49,69,-57,84,-68,88,-58,101,-43,91,-33,77);
  poly('#e7cda9',-39,75,-48,72,-56,86,-64,89,-57,98,-46,90);
  poly(white,-40,75,-48,72,-56,86,-61,89,-52,90);
  box(-54,85,7,1,'#89819b');box(-52,82,6,1,'#89819b');box(-57,91,5,4,red);
  box(-45,70,8,7,r);box(-43,70,5,5,skin);
  // Upward fist, rolled cuff and watch.
  poly(k,16,46,25,55,35,49,44,58,25,73,11,66);
  poly(b,17,50,24,60,34,53,39,59,25,69,14,64);
  poly('#dad7da',29,55,35,50,42,57,36,63);line(33,53,38,58,k,2);box(32,53,5,5,gold);
  poly(k,35,49,38,42,44,40,53,45,50,53,42,57);
  poly(h,37,49,40,44,45,43,50,46,48,52,42,54);
  box(42,43,5,4,skin);box(38,46,4,4,skin);box(46,45,4,2,white);
  // Head, rim light, eye frames and a slightly panicked expression.
  poly(k,-6,27,-4,44,7,49,22,53,31,49,32,40,37,37,32,30,31,16,21,10,4,12);
  poly(h,-2,24,1,41,12,48,22,50,29,47,30,39,34,37,29,31,29,18,8,16);
  poly(skin,5,22,27,17,30,31,35,36,29,38,28,46,23,48,10,44,5,37);
  box(27,20,3,8,paper);box(30,34,3,3,paper);box(21,42,7,2,k);box(19,43,3,2,k);box(22,44,6,1,white);
  poly(k,-8,34,-13,23,-22,20,-16,16,-24,10,-10,11,-16,4,-3,7,-4,-1,8,4,20,0,33,5,36,14,31,20,17,19,10,23,4,24,4,34);
  poly('#302444',-14,13,-4,13,-9,8,4,11,4,6,18,3,30,7,32,14,24,12,10,16,-4,24);
  poly('#66334e',-5,10,11,8,21,4,30,7,19,8,4,14);
  line(18,1,32,6,'#ff7b46',2);line(32,7,34,13,gold,2);box(19,2,5,1,paper);
  box(-7,29,8,9,h);box(-6,30,6,4,skin);box(-3,33,3,2,r);
  line(-1,30,32,26,k,3);
  poly(k,5,28,22,26,21,37,11,39,6,36);
  poly(white,8,30,19,28,19,35,11,37,9,35);box(16,30,3,6,k);
  box(25,27,8,9,k);box(27,29,4,5,white);box(29,29,2,5,k);
  line(10,22,17,24,k,2);line(23,24,28,21,k,2);
  box(-8,24,2,5,mint);box(-9,27,4,2,'#83cef1');
  c.restore()
 }
 let sky;
 function intro(canvas,t){
  const w=canvas.width; if(!sky||sky.width!==w)sky=penthouse(w);
  bind(canvas);c.drawImage(sky,0,0);
  for(let i=0;i<34;i++){
   const k=i*1.35;box(w*(.48+(i*11%41)/81)+Math.sin(k+t*.63)*7,25+(i*61+t*4)%146,1,1,'#ffe9a38e')
  }
  for(let i=0;i<3;i++){
   const x=(t*8+i*12)%(w*.32)+w*.612,y=53+i*4+Math.sin(t+i)*4|0;
   line(x-3,y-2,x,y,'#562743');line(x,y,x+2,y-2,'#562743')
  }
  const x=w*.665|0;for(let i=0;i<3;i++){
   const k=(i*.333+t*.23)%1,u=x-34-50*k,v=85+16*Math.sin(t*1.3+i*5)+i*21;
   c.globalAlpha=1-k;poly(paper,u,v,u+10,v+4,u+7,v+11,u-3,v+8);line(u+1,v+2,u+6,v+4,'#a47985');c.globalAlpha=1
  }
  for(let i=0;i<6;i++)box(x-65-(i*11+t*50)%50,121+i*10,8+i,1,'#fdb1748c');
  sprint(x,68,t);
  for(let i=0;i<13;i++)box(w*.817+50+Math.sin(t*3+i*.55)*2,132-i,2,1,'#fff5ce90')
 }
 const tile=24;
 const floorColors=[
  ['#84616a','#875e65','#6e5062','#b8796d'],['#596476','#536276','#404e65','#8792a0'],
  ['#744769','#714668','#563858','#a65572'],['#435670','#445873','#34465f','#757f9a'],
  ['#646371','#656271','#484757','#8a8591'],['#436578','#426273','#284c63','#657999'],['#69445b','#674159','#512f48','#a86363']
 ];
 function desk(x,y,type){
  const home=type==='home',pc=type!=='files';
  box(x+1,y+13,23,11,'#21163473');box(x,y+5,24,16,ink);box(x+1,y+6,22,12,'#8a4852');
  box(x+1,y+16,3,7,ink);box(x+19,y+16,3,7,ink);box(x+1,y+4,22,11,home?'#e59253':'#ce8260');
  box(x,y+3,23,1,'#ffb975');box(x+1,y+5,21,2,'#9b5854');box(x+1,y+15,22,1,'#ffc079');
  if(pc){
   box(x+4,y-4,15,12,ink);box(x+5,y-3,13,9,home?'#359c99':'#3b3e76');
   box(x+10,y+8,4,2,ink);box(x+6,y+11,11,3,night);box(x+7,y+11,8,1,'#ccccdb');
   for(let j=0;j<3;j++)box(x+6,y-2+j*3,5+j*3,1,home?mint:'#a6aded');
   box(x+19,y+7,3,4,paper);box(x+20,y+7,2,1,ink);
   box(x+8,y+18,9,4,ink);box(x+9,y+18,7,2,'#634163')
  }else{
   box(x+3,y+6,10,7,paper);box(x+5,y+7,4,1,'#a8868c');
   for(let j=0;j<3;j++){box(x+10+j,y+8-j*3,9,3,'#523857');box(x+11+j,y+8-j*3,9,2,'#eee0be')}
   box(x+4,y+11,5,1,redCol)
  }
 }
 const redCol='#f45353';
 function furnishing(x,y,t){
  box(x+1,y+13,23,11,'#25193572');
  if(t==='desk'||t==='home'||t==='files')return desk(x,y,t);
  if(t==='palm'){fern(x+12,y+15,1);return}
  if(t==='glass'){
   box(x,y-5,24,25,'#22203db5');box(x+1,y-4,22,21,'#61aab88f');
   box(x+1,y-4,21,1,'#ffd9a1');box(x+2,y,20,1,'#9ec9cb');box(x,y+17,24,3,ink);
   poly('#94d7df88',x+13,y-3,x+18,y-3,x+8,y+16,x+3,y+16);
   return
  }
  if(t==='water'){
   box(x+5,y+4,14,17,ink);box(x+6,y+5,12,14,'#dccebe');box(x+8,y+8,9,6,night);
   box(x+7,y-6,10,11,ink);box(x+8,y-5,8,8,'#4380aa');box(x+9,y-4,2,5,'#b4eff3');
   box(x+9,y+8,3,2,'#ff5358');box(x+14,y+8,2,2,'#3de5ff');return
  }
  if(t==='printer'){
   box(x+4,y+9,17,12,ink);box(x+5,y+11,15,8,'#9d8290');box(x+6,y+13,3,1,night);
   box(x+2,y,20,13,ink);box(x+3,y+1,18,10,'#b6adba');box(x+5,y-7,14,10,night);box(x+6,y-6,12,8,paper);
   box(x+3,y+2,18,2,'#ffefcc');box(x+5,y+6,14,4,night);box(x+7,y+8,10,5,'#e1e2e8');box(x+17,y+4,3,2,mint);return
  }
  box(x+1,y-10,22,32,ink);
  if(t==='lift'||t==='wc'){
   box(x+3,y-8,18,27,'#785977');box(x+4,y-8,15,25,'#554064');box(x+1,y-9,22,2,'#af8492');
   if(t==='lift'){box(x+11,y-7,2,26,ink);box(x+9,y-12,7,4,ink);box(x+11,y-11,3,2,mint)}
   else{write(x+12,y+1,'WC',10,paper);box(x+17,y+10,2,2,gold)}
  }else if(t==='closet'){
   box(x+2,y-8,20,27,'#a36556');box(x+3,y-7,18,25,'#74394b');box(x+11,y-8,1,27,ink);
   box(x+8,y+5,2,4,gold);box(x+13,y+5,2,4,gold);box(x+1,y-10,22,2,'#f3a965')
  }else{
   for(let j=0;j<3;j++){
    box(x+2,y-9+j*10,20,9,'#432942');box(x+2,y-1+j*10,20,2,'#ffae79');
    for(let i=0;i<5;i++){
     const cc=['#a35458','#7b779f','#e99b68','#468184','#cd5960'][(i+j)%5];
     box(x+3+i*4,y-8+j*10,3,7,cc);box(x+4+i*4,y-6+j*10,1,2,paper)
    }
   }
   if(t==='money'||t==='legal'){box(x,y+2,24,12,ink);write(x+12,y+8,t==='legal'?'§':'₽',12,gold)}
  }
 }
 function floor(m){
  const w=m.w*24,h=m.h*24,r=Office.rng(m.seed+655),pal=floorColors[m.style];
  const el=surface(w,h+44);bind(el);
  city(w,67,Math.floor(w*.78),m.style);
  for(let x=0;x<w;x+=48){
   box(x,0,4,68,'#31203c');box(x+1,0,1,68,'#fc8462');box(x+2,0,46,5,'#362341');
   for(let j=0;j<4;j++)box(x,6+j*4,48,1,'#683450');
   box(x,46,48,2,'#482842');poly('#fff9bf31',x+18,12,x+24,12,x+10,44,x+5,44)
  }
  c.translate(0,44);
  for(let j=1;j<m.h-1;j++)for(let i=1;i<m.w-1;i++){
   const x=i*tile,y=j*tile;
   box(x,y,24,24,pal[(i+j)%2]);box(x,y,24,1,pal[2]);box(x,y,1,24,pal[2]);
   box(x+1,y+1,22,1,pal[3]);box(x+1,y+1,1,22,pal[3]);
   for(let k=0;k<16;k++)box(x+2+r()*20,y+2+r()*20,k%3+1,1,r()<.5?'#150d2320':'#ffe19f12');
   if((i%5===1||j%4===2)&&i%2===0&&j%2===0){box(x+4,y+11,4,1,'#ffbc8780');box(x+11,y+11,5,1,'#ffbc8780')}
  }
  // Light through the blinds, long penumbras over the carpet.
  for(let i=0;i<8;i++){
   const x=i*100+10;
   poly(m.style===3||m.style>=5?'#a699ff21':'#ffb4533b',x,24,x+82,24,x-5,h-24,x-96,h-24);
   for(let j=0;j<8;j++)box(x-j*2,27+j*6,84,2,'#23163c21')
  }
  for(const s of [m.stations.home,m.stations.lift]){
   box(s.x*24-23,s.y*24-12,46,21,'#73354f');box(s.x*24-22,s.y*24-10,44,17,'#b55456');
   box(s.x*24-20,s.y*24+5,40,1,'#ffb876')
  }
  for(let i=0;i<2;i++){
   const x=i?w-24:0;
   box(x,0,24,h,'#33213d');box(x+2,0,20,h,'#492946');
   for(let y=0;y<h;y+=32){box(x,y,24,3,ink);box(x+3,y+3,3,26,'#6f3a4b')}
  }
  box(0,17,w,7,ink);box(0,17,w,1,'#f39c65');
  box(0,h-24,w,24,ink);box(0,h-23,w,2,'#a3545b');box(0,h-21,w,8,'#452949');
  for(let j=1;j<m.h-1;j++)for(let i=1;i<m.w-1;i++){
   let t=m.grid[j*m.w+i];if(t)furnishing(i*24,j*24,t)
  }
  if(m.style===5||m.style===2){
   for(let x=0;x<w;x+=4)box(x,5+Math.sin(x*.06)*4,4,1,ink);
   for(let x=0;x<w;x+=12){const y=6+Math.sin(x*.06)*4;box(x,y,3,3,[gold,mint,redCol,'#eb90fc'][x/12%4]);glow(x,y,8,'#ffe6906b')}
   for(let i=0;i<200;i++)box(24+r()*(w-48),24+r()*(h-48),2,1,[gold,mint,redCol][i%3])
  }
  ramp(0,0,w,h,['#ffb05329','#53345200','#13113152']);
  return el
 }
 const wardrobe=[
  // hair, jacket, highlights, trousers
  ['#743554','#d34f82','#ff91a9','#49264c'],['#522942','#348495','#6ed1b6','#29335a'],
  ['#c5b2a1','#7b5ca1','#c4acfb','#302546'],['#d15939','#c98431','#ffd04e','#763854'],
  ['#5b3140','#4798b4','#70d7f0','#462c4f'],['#291830','#97374a','#e45452','#302043'],
  ['#955039','#158976','#7edabc','#235566'],['#51485d','#384661','#7180a3','#26213a'],
  ['#322342','#395294','#96c0fe','#203460'],['#b98c67','#482746','#b95350','#2c1832']
 ];
 function person(a,g,t){
  const hero=a.role===-1,boss=a.role===-2,k=a.role,colors=wardrobe[boss?9:hero?8:k];
  const [hair,jacket,hi,pants]=colors,skin=k===1||k===7?'#c37853':'#ffb679';
  const step=Math.sin(a.walk*5.2),dy=a.moving?Math.round(Math.abs(step)*2):Math.sin(t*3+k)>.8?1:0;
  const x=Math.round(a.x*tile),y=Math.round(a.y*tile);
  oval(x,y+1,9,3,'#15132888');
  c.save();c.translate(x,y);
  if(hero){
   oval(0,0,9,4,'#102536');oval(0,0,8,3,g.phone||g.masked?mint:'#5fe0f9');oval(0,0,6,2,'#204569')
   if(g.hidden){write(0,-14,'Тсс…',11,paper);c.restore();return}
   if(g.safe&&Math.floor(t*12)%2)c.globalAlpha=.54
  }
  if(Math.cos(a.face)<-.15)c.scale(-1,1);
  const front=Math.sin(a.face)>.65,back=Math.sin(a.face)<-.65;
  for(let i=0;i<2;i++){
   const off=i===1?1:-1,z=a.moving?Math.round(step*off*3):0;
   const lx=off*3+Math.round(z*.68),ly=Math.min(0,z);
   box(lx-2,-7+ly,5,8,ink);box(lx-1,-7+ly,3,5,pants);
   box(lx-2,-2+ly,6,3,ink);box(lx+1,-2+ly,2,1,'#998793')
  }
  c.translate(0,-dy);
  box(-6,-14,13,10,ink);box(-5,-14,11,8,jacket);box(-5,-13,2,7,hi);box(-5,-6,9,1,pants);
  box(-8,-12,3,6,ink);box(-7,-12,2,5,jacket);box(-7,-8,2,2,skin);
  box(6,-13,3,7,ink);box(6,-12,2,4,hi);box(6,-9,2,2,skin);
  if(!back){
   box(0,-14,5,4,paper);box(1,-10,3,2,paper);box(2,-13,2,7,hero?'#ff3e37':boss?gold:ink)
  }
  if(k===6){line(9,-15,11,-1,'#f4b77a');box(7,0,10,2,mint)}
  if(hero&&g.step){box(-10,-9,6,8,ink);box(-9,-8,4,6,paper);box(-8,-7,3,1,ruby(g))}
  if(boss){box(6,-8,6,7,ink);box(7,-7,4,5,'#a55a40');box(8,-6,2,1,gold)}
  box(-6,-23,13,12,ink);box(-7,-21,15,8,ink);box(-5,-22,11,10,back?hair:skin);
  box(-6,-20,13,5,back?hair:skin);box(-5,-13,9,1,back?hair:'#d47157');
  box(-6,-23,13,5,hair);box(-5,-24,10,1,ink);box(-6,-22,11,1,boss?paper:'#f4a16d');
  box(-6,-20,3,5,hair);
  if(back){box(-5,-19,11,6,hair);box(-5,-15,8,1,ink)}
  else{
   const eye=front?-3:0;box(eye,-17,2,3,ink);box(eye+5,-17,2,3,ink);
   box(eye+2,-13,3,1,ink);box(-6,-16,2,2,'#e58d62');
   if(hero||k===2||k===7){
    box(eye-2,-18,10,1,ink);box(eye-1,-17,4,3,paper);box(eye+4,-17,4,3,paper);box(eye+1,-17,2,3,ink);box(eye+6,-17,2,3,ink)
   }
   if(k===5||boss)box(1,-14,5,2,hair);
   if(hero){box(-6,-25,4,2,ink);box(-9,-23,4,2,hair);box(-7,-24,7,2,hi)}
   if(k===0||k===3){box(-8,-19,3,8,hair);box(-9,-23,5,5,hair)}
  }
  if(hero&&g.phone){box(6,-18,4,8,ink);box(7,-17,2,4,mint);box(6,-12,3,3,skin)}
  if(hero&&g.masked){box(-7,-23,16,2,mint);box(-8,-20,3,6,mint);box(7,-20,2,6,mint)}
  if(boss){box(-6,-25,13,2,gold);for(let z=-6;z<7;z+=5)box(z,-27,3,3,gold)}
  if(g.style===5&&!hero&&!boss){box(-7,-24,14,2,paper);box(-5,-27,10,3,redCol);box(-7,-28,3,3,paper)}
  c.restore();
  if(a.watch>.02){
   const col=a.watch>.57?'#ff554b':gold;
   box(x-6,y-41,13,12,ink);box(x-5,y-40,11,10,col);write(x,y-35,a.watch>.57?'!':'?',11,ink);
   box(x-8,y-28,16,2,ink);box(x-8,y-28,16*a.watch,2,col)
  }
 }
 function ruby(g){return g.tasks[g.step]==='home'?redCol:'#7183a5'}
 function bonus(x,y,i){
  oval(x,y+2,7,3,'#1c173660');
  c.save();c.translate(x,y-7);
  const col=[gold,'#55e5fc','#ff9860','#fe73b9','#c9fc8b',mint][i];
  glow(0,0,14,col+'86');
  box(-6,-7,13,15,ink);box(-7,-6,15,13,ink);
  box(-5,-6,11,13,col);box(-6,-5,13,11,col);box(-4,-5,9,1,paper);
  switch(i){
   case 0:box(-3,-2,7,6,'#7a3740');box(-3,-2,6,5,paper);box(-2,-2,5,1,'#793e32');box(3,-1,2,3,paper);box(-1,-4,1,2,paper);break;
   case 1:box(-4,-3,9,2,ink);box(-4,-2,2,6,ink);box(3,-2,2,6,ink);box(-4,1,3,4,night);box(2,1,3,4,night);break;
   case 2:poly('#ffda5c',-4,-3,5,-3,0,5);box(-4,-3,9,2,'#8f3841');box(0,0,2,2,redCol);break;
   case 3:box(-4,-2,9,3,paper);box(-3,-3,3,5,paper);box(1,-3,3,5,paper);poly(paper,-3,1,4,1,0,5);break;
   case 4:box(-1,-3,3,9,'#a12c50');box(-4,0,9,3,'#a12c50');break;
   case 5:box(-3,-4,7,10,night);box(-2,-3,5,6,'#339996');box(0,4,1,1,paper)
  }
  c.restore()
 }
 function field(m,a,g){
  let x=a.x*24,y=a.y*24;
  c.beginPath();c.moveTo(x,y);
  for(let i=0;i<=26;i++){
   const ang=a.face+a.spread*(i/13-1),d=Office.ray(m,a,ang,a.radius)*24;
   c.lineTo(x+Math.cos(ang)*d,y+Math.sin(ang)*d)
  }
  c.closePath();
  const safe=g.phone||g.lure||g.masked||g.hidden||a.rest;
  c.fillStyle=safe?'#5ad6e52b':a.watch>.06?'#ff493684':'#ffb03346';c.fill();
  c.lineWidth=.85;c.strokeStyle=safe?'#84f1ff59':a.watch>.06?'#ff9974':'#ffcc6c8c';c.stroke()
 }
 let cacheMap,plan;
 function play(canvas,g,t,pad){
  const m=g.map,p=g.p,w=canvas.width,h=canvas.height;
  if(cacheMap!==m){cacheMap=m;plan=floor(m)}
  const cam={x:Math.round(Office.clamp(p.x*24-w*.5,-w*.17,m.w*24-w*.83)),y:Math.round(Office.clamp(p.y*24-h*.54,-44,m.h*24-h*.89))};
  const u=cam.x,v=cam.y;
  bind(canvas);box(0,0,w,h,'#101129');
  c.save();c.translate(-u,-v);
  // A street far below the floor, beyond the glass walls.
  for(let k=0;k<2;k++){
   const x=k?m.w*24:-76;
   if(x+76<u||x>u+w)continue;
   box(x,-48,76,m.h*24+110,'#221d39');
   for(let j=-54;j<m.h*24+100;j+=22){
    box(x+38,j,1,13,'#68506a');box(x+6,j,4,20,'#332846');
    box(x+65,j,4,20,'#332846');box(x+10,j,1,18,'#694456');
    box(x+64,j,1,18,'#694456')
   }
   for(let i=0;i<6;i++){
    const sx=x+(i%2?22:47),sy=Math.floor((i*91+t*(i%2?27:-31)+570)%570)-84;
    box(sx-1,sy,10,17,'#121329');box(sx,sy,8,15,i%3?'#443759':'#93454a');
    box(sx+1,sy+3,6,9,'#171731');box(sx+1,sy+6,6,4,'#463957');
    const y=sy+(i%2?15:0);
    for(let d of [0,6]){box(sx+d,y,2,1,'#ffb064');box(sx+d,2*sy-y+15,2,1,'#c63e5d')}
   }
  }
  c.drawImage(plan,0,-44);
  for(let x=0;x<m.w*24;x+=24){
   const y=m.h*24;
   box(x,y,22,12,'#302341');box(x+1,y+1,19,1,'#65364c');box(x+3,y+3,16,6,'#191931')
  }
  if(m.style===3||m.style===5){
   for(let i=0;i<60;i++){
    const x=(i*173+t*11)%(m.w*24),y=-44+(i*19+t*(m.style===5?17:130))%61;
    box(x,y,1,m.style===5?1:4,'#ffe9fa99')
   }
  }
  if(m.style===2){for(let i=0;i<9;i++)glow(i*90,100+45*Math.sin(t+i),88,i%2?'#ee328130':'#6a84fa38')}
  const st=g.map.stations;
  if(g.action?.key==='printer'){
   let x=st.printer.x*24,y=st.printer.y*24;
   box(x-6,y-23,12,Math.ceil(13*g.action.time%1)+7,paper);box(x-4,y-22,7,1,'#9193af')
  }
  for(const wet of m.wet)oval(wet.x*24,wet.y*24,10,5,'#72deff69');
  for(const a of m.crowd)if(a.x*24>u-145&&a.x*24<u+w+145&&a.y*24>v-150&&a.y*24<v+h+150)field(m,a,g);
  const target=Office.target(g),ss=target.at;
  const close=Office.near(g,target);
  if(!close&&!g.hidden){
   for(let i=0;i<Math.min(7,g.trail.length);i++){
    const q=g.trail[i];
    const x=q.x*24,y=q.y*24;
    if(Office.dist(p,q)<.58)continue;
    const light=(g.t*6|0)%7===i;
    oval(x,y,light?3:2,2,'#192d47');box(x-1,y-1,light?4:3,2,light?paper:mint)
   }
  }
  for(const item of m.items){
   if(item.x*24<u-10||item.x*24>u+w+10)continue;
   bonus(item.x*24,item.y*24+Math.round(Math.sin(item.x+t*4)*1.5),item.kind)
  }
  if(g.walkGoal&&g.walkGoal!=='task'){
   const k=g.walkGoal;oval(k.x*tile,k.y*tile,5,3,mint);oval(k.x*tile,k.y*tile,3,2,night)
  }
  const visible=[...m.crowd,p];
  if(!g.two||g.floor)visible.push(m.boss);
  visible.sort((a,b)=>a.y-b.y);
  for(const a of visible)if(a.x*24>u-14&&a.x*24<u+w+14&&a.y*24>v-10&&a.y*24<v+h+44)person(a,g,t);
  if(g.t===0){
   const x=p.x*24,y=p.y*24-31+Math.round(Math.sin(t*5));
   poly(ink,x-6,y-5,x+6,y-5,x,y+2);poly(gold,x-4,y-4,x+4,y-4,x,y)
  }
  if(g.running){
   for(let i=1;i<4;i++){const k=(g.t*25+i*5)%14;box(p.x*24-Math.cos(p.face)*k-3+i*2,p.y*24-Math.sin(p.face)*k,3,1,'#f8cec9c1')}
  }
  c.restore();
  if(g.remaining<10){
   const alpha=(10-g.remaining)*.035+Math.sin(g.t*7)*.04;
   c.fillStyle='rgba(30,8,56,'+alpha+')';c.fillRect(0,0,w,h)
  }
  const px=p.x*24-u,py=p.y*24-v;
  // Keep the objective clear of the HUD, thumb controls and the player's head.
  const goalX=ss.x*24-u,goalY=ss.y*24-v;
  const bw=target.name.length*3+9;
  const bound=x=>Office.clamp(x,pad.left+bw+9,w-pad.right-bw-9);
  let x=bound(goalX);
  const position=()=>{
   const low=h-(x<w*.45?pad.stick:pad.keys);
   const buffs=g.boost||g.double||g.masked||g.follow||g.protect||g.slow||g.lure;
   const top=pad.top+(buffs&&x-bw<pad.left+246*pad.scale?37*pad.scale:0);
   return Office.clamp(goalY-47,top+10,low-13)
  };
  let y=position();
  if(Math.abs(x-px)<bw+16&&Math.abs(y-py+12)<27){
   x=bound(px+(px>w/2?-1:1)*(bw+21));y=position()
  }
  const visibleAt=Math.abs(x-goalX)<5&&Math.abs(y-(goalY-47))<7;
  if(!g.action&&!g.hidden){
   if(!close){
    y+=Math.round(Math.sin(t*4)*1.5);
    const ang=visibleAt?Math.PI/2:Math.atan2(goalY-py,goalX-px);
    box(x-bw,y-7,bw*2,14,ink);box(x-bw+1,y-6,bw*2-2,12,mint);
    write(x,y-1,target.name,10,ink);
    c.save();c.translate(Math.round(x),Math.round(y));c.rotate(ang);
    const d=Math.min(bw/Math.max(.001,Math.abs(Math.cos(ang))),7/Math.max(.001,Math.abs(Math.sin(ang))));
    box(d+2,-3,3,6,ink);poly(mint,d+1,-4,d+1,5,d+7,0);c.restore();
   }else{
    const j=goalX,l=goalY+3;oval(j,l,8,3,'#ffb83c99');oval(j,l,6,2,'#76372a77')
   }
  }
  if(g.action){
   const frac=1-g.action.time/g.action.length;
   box(px-24,py-40,48,7,ink);box(px-22,py-38,44*frac,3,mint)
  }
  if(g.hidden||g.phone||g.protect||g.masked){
   box(px-10,py+5,21,3,ink);
   box(px-9,py+6,19*(g.phone?Math.min(1,g.phone/3.5):g.masked?g.masked/5:1),1,mint)
  }
  if(g.alert>.04){
   const col='rgba(255,66,34,'+(g.alert*.53)+')';
   const gr=c.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,w*.56);
   gr.addColorStop(0,'#ff553300');gr.addColorStop(1,col);box(0,0,w,h,gr)
  }
  if(g.mapTime>0){
   const z=Math.max(2,Math.floor(Math.min((w-pad.left-pad.right-70)/m.w,(h-pad.bottom-pad.top-20)/m.h)));
   const x0=Math.round((w-z*m.w)/2),y0=Math.round((h-z*m.h-pad.bottom+pad.top)/2);
   box(x0-6,y0-6,z*m.w+12,z*m.h+12,ink);
   box(x0-5,y0-5,z*m.w+10,z*m.h+10,'#977789');
   box(x0-4,y0-4,z*m.w+8,z*m.h+8,night);
   for(let j=0;j<m.h;j++)for(let i=0;i<m.w;i++)if(m.grid[j*m.w+i])box(x0+i*z,y0+j*z,z,z,'#7c7393');
   for(const v of g.trail)box(x0+v.x*z-1,y0+v.y*z-1,2,2,mint);
   for(const v of m.crowd)box(x0+v.x*z-1,y0+v.y*z-1,3,3,'#ff675a');
   oval(x0+p.x*z,y0+p.y*z,3,3,gold);oval(x0+ss.x*z,y0+ss.y*z,3,3,mint)
  }
  return {x:u,y:v,chip:!close&&!g.action?{x,y}:null}
 }
 return {intro,play,tile}
})();
