'use strict';
// Each landscape is drawn once at pixel resolution. Moving details are a separate layer.
const worlds=[
 {name:'Утро',track:'morning',boss:'Я ЕЩЁ НЕ ПРОСНУЛСЯ',hue:2,sky:['#514999','#cb79bb','#ffbea0','#fff0ad','#ce5d92']},
 {name:'День',track:'day',boss:'У МЕНЯ ОБЕД',hue:3,sky:['#0862ce','#25acf5','#8ee7ff','#fff8ca','#36947d']},
 {name:'Вечер',track:'dusk',boss:'РАБОЧИЙ ДЕНЬ ОКОНЧЕН',hue:1,sky:['#241f6a','#713e9d','#ee7185','#ffbd5b','#251962']},
 {name:'Сексуальный закат',track:'sunset',boss:'У НАС ТОЛЬКО ФЛИРТ',hue:6,sky:['#240d62','#9122ae','#ff3c87','#ff9543','#50197a']},
 {name:'Ночь',track:'night',boss:'МНЕ НАДО С ЭТИМ ПЕРЕСПАТЬ',hue:4,sky:['#050728','#1c1956','#3c39a0','#1be9d1','#090b34']},
 {name:'Гроза',track:'storm',boss:'У МЕНЯ ПРОПАДАЕТ СВЯЗЬ',hue:7,sky:['#11142e','#373368','#486ea1','#82f2e0','#112049']},
 {name:'Неоновый город',track:'neon',boss:'МЕНЯ НЕТ В БАЗЕ',hue:0,sky:['#100630','#230d5b','#6122af','#ff42c9','#130e48']},
 {name:'Галактика',track:'galaxy',boss:'ДАВАЙТЕ ПОСЛЕ ПРАЗДНИКОВ',hue:5,sky:['#050622','#191254','#431656','#182361','#08072c']}
];
const worldIndex=n=>(n-1)%worlds.length;
const worldFor=n=>worlds[worldIndex(n)];
function landscape(n,h=320){
 const k=worldIndex(n),scene=document.createElement('canvas'),s=scene.getContext('2d');
 scene.width=180;scene.height=h;
 const {floor:F,sin:S,cos:C,PI}=Math,sea=F(h*.76);
 let seed=21731+73*k;
 const R=()=>((seed=seed*16807%2147483647)/2147483647);
 const rect=(x,y,w,b,col)=>{s.fillStyle=col;s.fillRect(F(x),F(y),Math.ceil(w),Math.ceil(b))};
 function dot(x,y,r,col,ratio=1){
  for(let i=-F(r*ratio);i<=r*ratio;i++){
   const w=F(Math.sqrt(Math.max(0,r*r-i*i/(ratio*ratio))));
   rect(x-w,y+i,2*w+1,1,col)
  }
 }
 function line(x,y,a,b,col,w=1){
  const m=Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b),1));
  for(let i=0;i<=m;i++)rect(x+(a-x)*i/m,y+(b-y)*i/m,w,w,col)
 }
 function glow(x,y,r,col){
  const g=s.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(x-r,y-r,2*r,2*r,g)
 }
 const gr=s.createLinearGradient(0,0,0,h);
 worldFor(n).sky.forEach((v,i)=>gr.addColorStop([0,.31,.59,.76,1][i],v));rect(0,0,180,h,gr);
 function stars(count){
  for(let i=0;i<count;i++){
   const x=R()*180,y=R()*h;s.globalAlpha=R()*.7+.25;
   rect(x,y,1,1,i%3?'#fff':'#74f6ff');
   if(i%27===0){rect(x-1,y,3,1,'#ffeaff');rect(x,y-1,1,3,'#fff')}
  }
  s.globalAlpha=1
 }
 function clouds(count,tint,top=.12,height=.57){
  for(let j=0;j<count;j++){
   const x=R()*230-26,y=F(h*(top+R()*height)),w=12+R()*38;
   for(let i=0;i<8;i++){
    const u=R(),a=F((.3+S(u*PI))*w*(.04+R()*.22));
    rect(x+u*w,y-a,6+w*.22,a+1,tint)
   }
   rect(x-7,y+3,w*.7,1,tint)
  }
 }
 function ridge(y,amp,col,phase,rough=1){
  let j=0;
  for(let x=0;x<180;x++){
   j=.79*j+(R()-.5)*rough*2;
   let a=F(y-amp*(.46+.2*S(x/9+phase)+.28*S(x/19+phase)+.09*S(x/4))+j);
   rect(x,a,1,h-a,col)
  }
 }
 function water(x,col,glint){
  const g=s.createLinearGradient(0,sea,0,h);
  g.addColorStop(0,col);g.addColorStop(1,worldFor(n).sky[4]);
  rect(0,sea,180,h-sea,g);
  for(let i=0;i<300;i++){
   const d=R()*(h-sea);
   s.globalAlpha=.18+R()*.53;
   if(i%2)rect(x+(R()-.5)*(18+d*.65)-5,sea+d,1+R()*13,1,glint);
   else rect(R()*180,sea+d,1+R()*18,1,i%4?'#24136288':'#fff6')
  }
  s.globalAlpha=1
 }
 function sun(x,y,r,light,base,striped=false){
  glow(x,y,r*2.7,'#ffb545aa');
  const g=s.createLinearGradient(0,y-r,0,y+r);g.addColorStop(0,light);g.addColorStop(1,base);
  for(let i=-r;i<=r;i++){
   if(striped&&i>=0&&(i%5===3||i>11&&i%5===4))continue;
   const w=F(Math.sqrt(r*r-i*i));rect(x-w,y+i,2*w+1,1,g)
  }
 }
 function pine(x,y,a,col){
  rect(x-1,y-a,2,a,col);
  for(let i=1;i<a*.87;i++){
   const w=F((i*.18+1)*(i%6<3?.74:1));rect(x-w,y-a+i,w*2+1,1,col)
  }
 }
 function palms(x,y,a,lean){
  const col='#200d48',xx=x+lean;
  for(let i=0;i<=a;i++)rect(x+lean*(i/a)**2,y-i,2+F(3*(1-i/a)),2,col);
  for(const d of [-1,1])for(let q=0;q<4;q++){
   const length=a*(.22+.12*q);
   for(let i=0;i<length;i++){
    const u=i/length,r=xx+d*i,z=y-a+u*(q*9-19)-S(u*PI)*a*.18;
    line(r,z,r-d*2,z+S(u*PI)*a*(i%3?.11:.055),col)
   }
  }
 }
 if(k===0){
  sun(55,sea-25,21,'#ffffe4','#fff4ab');clouds(19,'#fffaff35');
  ridge(sea,23,'#df8095',1);ridge(sea+3,18,'#945190',6);
  water(55,'#ffb597','#ffffba');
  for(const [x,y,a] of [[138,sea+11,25],[30,sea+30,13],[104,sea+24,10]]){
   line(x,y-a,x,y,'#43245e');
   for(let j=0;j<a-4;j++)rect(x+1,y-a+j,1+j*.56,1,'#fff4d8');
   rect(x-5,y,9+a*.6,2,'#633169');rect(x-3,y+2,6+a*.5,1,'#633169')
  }
  ridge(h-1,13,'#65285d',2);
  for(let i=0;i<80;i++)dot(R()*180,h-9-R()*6,R()*2,i%2?'#ff94bc':'#b94180');
 }
 if(k===1){
  sun(135,sea-72,12,'#fff','#ffef9d');clouds(21,'#ffffff45');clouds(7,'#fffde6aa',.52,.17);
  ridge(sea,34,'#499cbe',4);ridge(sea+6,25,'#4ab6a2',1);
  ridge(sea+22,23,'#70cf75',5);
  for(let j=0;j<3;j++){
   const x=[34,58,146][j],a=[39,22,32][j],y=sea+10-a;
   rect(x-1,y,3,a,'#eaf6ff');rect(x+1,y,1,a,'#729cc1');
   for(let i=0;i<3;i++){
    const b=j*.8+i*PI*2/3;line(x,y,x+C(b)*a*.53,y+S(b)*a*.53,'#fff',2)
   }
   dot(x,y,2,'#d33a6a')
  }
  ridge(sea+30,22,'#43a965',2);ridge(h-6,36,'#226e68',4);
  for(let j=0;j<100;j++)rect(R()*180,h-R()*13,2,2,j%2?'#fffccc':'#ffb646')
 }
 if(k===2){
  stars(130);sun(126,sea-25,24,'#ffe57b','#ff5e39');
  clouds(11,'#ffb2734a',.28,.39);
  ridge(sea,32,'#c24c77',0);ridge(sea,20,'#7c3674',4);
  water(126,'#ff8947','#ffd789');
  for(let j=0;j<55;j++){
   let x=F(R()*180),a=F(R()*28+9);
   if(x<85||x>155)pine(x,h-2,a,'#321848')
  }
  for(const [x,y,a] of [[37,sea-55,9],[65,sea-80,5],[155,sea-47,4]]){
   dot(x,y,a,'#902750',1.14);dot(x,y,a*.6,'#ffb041',1.8);
   rect(x-2,y+a+4,5,4,'#60235a')
  }
 }
 if(k===3){
  stars(132);sun(100,sea-24,36,'#fff27b','#ff186f',true);
  water(100,'#fb428e','#ffec7d');
  for(const [x,w] of [[10,40],[161,28]])dot(x,sea+3,w,'#4c1552',.18);
  palms(3,sea+17,62,15);palms(24,sea+12,36,-4);palms(177,sea+21,75,-14);
  ridge(h-4,17,'#200c49',2)
 }
 if(k===4){
  for(let x=0;x<180;x++){
   const y=sea-50+S(x*.05)*17+S(x*.12)*7;
   const g=s.createLinearGradient(0,y-57,0,y);
   g.addColorStop(0,'#1affce00');g.addColorStop(.95,'#4affbb63');g.addColorStop(1,'#1affce10');
   rect(x,y-57,1,57,g)
  }
  stars(350);glow(51,sea-56,37,'#b3fbff77');dot(51,sea-56,17,'#dcfcff');dot(58,sea-63,16,'#292779');
  ridge(sea+3,31,'#1a3472',1);water(51,'#217eb3','#9ff9ff');
  for(let j=0;j<86;j++){
   const x=F(R()*180),d=Math.abs(83-x);
   if(d>47)pine(x,sea+25+R()*28,20+(d-47)*R()*1.7,'#081540')
  }
  ridge(h,16,'#081336',1)
 }
 if(k===5){
  clouds(30,'#20193633',.08,.42);
  for(let j=0;j<38;j++)dot(R()*180,h*.38+R()*39,12+R()*24,j%2?'#2a2a57':'#252650',.59);
  glow(100,sea-20,50,'#73ffe9aa');
  ridge(sea+5,38,'#354373',3,2);ridge(sea+20,50,'#1c2653',4,2);
  water(90,'#25406b','#5b85bb');
  const y=sea-30;rect(137,y,6,36,'#dbe5e8');rect(136,y,9,7,'#ff4a70');rect(135,y-4,11,3,'#1b163b');
  glow(140,y-7,18,'#fff786cc');rect(137,y-10,7,6,'#fff9a7');rect(135,y-12,11,2,'#231940');
  dot(149,sea+7,27,'#131632',.4)
 }
 if(k===6){
  stars(160);sun(62,sea-33,28,'#71fff7','#9954f7',true);
  for(let j=0;j<3;j++){
   let x=-5;
   while(x<180){
    let w=F(5+R()*14),y=F(sea-14+24*j-R()*(j?39:45));
    if((x<22||x>145)&&j===1)y-=40;
    const col=['#7b28a5','#38196d','#140d39'][j],edge=j%2?'#ff4ad8':'#19d7f0';
    rect(x,y,w,h-y,col);rect(x,y,w,1,edge);rect(x,y,1,36,edge);
    if(R()>.52){rect(x+3,y-10,1,10,col);rect(x+3,y-10,1,1,'#ff588a')}
    for(let i=x+2;i<x+w-1;i+=3)for(let l=y+3;l<h;l+=4)if(R()>.58)rect(i,l,1,2,R()>.4?edge:'#fed577');
    x+=w+1
   }
  }
  for(const [x,text,col] of [[6,'SALE','#ff7dcc'],[134,'24H','#49ffff']]){
   rect(x,sea+9,37,18,col);rect(x+1,sea+10,35,16,'#1a0c40');s.fillStyle=col;s.font='13px Tiny';s.fillText(text,x+4,sea+22)
  }
  rect(0,h-25,180,25,'#100d32');rect(0,h-25,180,1,'#ff52bc');
  for(let x=0;x<180;x+=15)line(x,h-25,(x-90)*2+90,h,'#4a2d96');
  for(let i=0;i<5;i++)rect(0,h-24+i*i,180,1,'#6225ab')
 }
 if(k===7){
  for(let i=0;i<130;i++){
   const x=R()*180,y=h*.4+(x-90)*.65+R()*60;
   glow(x,y,R()*21+6,i%2?'#368fff16':'#ff2bf616')
  }
  stars(560);glow(118,sea-20,64,'#3bbcff9e');
  const orbit=front=>{
   for(let j=0;j<=300;j++){
    const a=PI*(j/300+(front?0:1)),dx=61*C(a);
    rect(118+dx,sea-21+13*S(a)-dx*.4,2,3,front?'#ffb7fa':'#a778ec')
   }
  };
  orbit(false);
  for(let j=-33;j<=33;j++){
   const r=F(Math.sqrt(33*33-j*j));
   rect(118-r,sea-20+j,2*r+1,1,['#96eaff','#44befb','#5870e6','#6135be','#331d7d'][Math.min(4,F((j+33)/14+S(j*.6)*.3+.22))])
  }
  orbit(true);dot(26,sea-64,10,'#fa75d7');dot(22,sea-62,9,'#522197');
  for(let j=0;j<20;j++)dot(R()*180,h-R()*16,R()*12,'#211443')
 }
 return scene
}
