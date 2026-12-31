'use strict';
const {floor:F,round:R,sin:S,cos:C,min,max}=Math;
const gold='#ffe553',cyan='#66ffff',ink='#110934',cream='#fff9ed';
function layer(w,h){const b=document.createElement('canvas');b.width=w;b.height=h;return b}
function rect(x,y,w,h,fill,ctx=c){
 ctx.fillStyle=fill;ctx.fillRect(R(x),R(y),R(w),R(h));
}
function text(s,x,y,size,color=cream,width=340,align='center',shadow=true,ctx=c){
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=size+'px Tiny,monospace';
 if(shadow){ctx.fillStyle='#100526';ctx.fillText(String(s),R(x)+1,R(y)+2,width)}
 ctx.fillStyle=color;ctx.fillText(String(s),R(x),R(y),width);
}
function flare(ctx,x,y,r,color){
 const radial=ctx.createRadialGradient(x,y,0,x,y,r);
 radial.addColorStop(0,color);radial.addColorStop(1,color.slice(0,7)+'00');
 rect(x-r,y-r,2*r,2*r,radial,ctx);
}
function grad(ctx,y1,y2,colors){
 const f=ctx.createLinearGradient(0,y1,0,y2);
 colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));return f;
}
function sprite(name,x,y,w,h=w){
 const source=images[name];if(source?.naturalWidth)c.drawImage(source,R(x-w/2),R(y-h/2),R(w),R(h));
}
const zones=[
 ['#0b0832','#31115d','#c02d85','#ff6d36','#ffe164','#fe4866','#ff85b4'],
 ['#050e39','#123483','#158aaa','#44eddc','#fff898','#f56d43','#5affed'],
 ['#140535','#44128a','#883dcb','#fc5297','#ffffc5','#f438f1','#6b7bff'],
 ['#150734','#3d0c4c','#be3138','#ff8039','#fffaaf','#ff6217','#ff944e'],
 ['#050838','#131061','#3c41b1','#41c5fb','#fcf5ff','#5993ff','#85ebff']
];
let back,skyline,stars=[],flyers=[],logo,glows,boardCache=new Map();
function prepareScene(level){
 if(!H)return;
 let seed=9109+level*4921;
 const rand=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296);
 const pick=a=>a[F(rand()*a.length)];
 const h=Math.ceil(H/2),scheme=zones[(level-1)%zones.length],menu=!g;
 const sunX=menu?90:level%2?124:52,sunY=F(h*(menu ? .57:.64)),radius=menu?47:40;
 back=layer(180,h);const b=back.getContext('2d');
 rect(0,0,180,h,grad(b,0,h*.88,scheme.slice(0,4)),b);
 flare(b,sunX,sunY,radius*1.95,scheme[5]+'dc');
 stars=[];flyers=[];
 for(let i=0;i<228;i++){
  const x=F(rand()*180),y=F(rand()*sunY);
  if((x-sunX)**2+(y-sunY)**2<radius**2)continue;
  if(i%11===0)stars.push({x:x*2,y:y*2,phase:rand()*8});
  else rect(x,y,1,1,pick(['#eab3ffad','#fff9d582','#e164ff88','#489dfee0','#c7bfff74']),b);
 }
 const sun=grad(b,sunY-radius,sunY+radius,[scheme[4],scheme[5],scheme[2]]);
 for(let j=-radius;j<=radius;j++){
  const w=F(Math.sqrt(radius*radius-j*j)),y=j+radius;
  if(y>radius*.87&&(y%6)<1+(y>1.18*radius)+(y>1.45*radius))continue;
  rect(sunX-w,sunY+j,w*2+1,1,sun,b);
 }
 for(let i=0;i<37;i++){
  const x=rand()*180,y=h*(.38+rand()*.36);
  rect(x,y,rand()*34,rand()*1.25,scheme[6]+'51',b);
 }
 skyline=layer(180,h+40);const city=skyline.getContext('2d');
 for(let band=0;band<3;band++){
  let x=-6;
  while(x<180){
   const w=F(rand()*(7+3*band))+5+3*band;
   const nearEdge=(Math.abs(x-90)/90)**2;
   let y=F(h*(menu ? .64:.7)+band*12-rand()*27-nearEdge*(menu?35:53));
   if(band===2&&x>37&&x<132)y+=10;
   const shade=['#5f2c8a','#30144e','#100f30'][band],lights=pick([scheme[6],'#ff835f','#e742ab','#7f6ffe','#39efff']);
   rect(x,y,w,h+40-y,shade,city);
   if(rand()>.36){
    const shift=F(w/3),antenna=F(rand()*13)+5;
    rect(x+2,y-3,w-4,4,shade,city);rect(x+shift,y-antenna,1,antenna,shade,city);
    rect(x+shift,y-antenna,1,1,lights,city);
   }
   rect(x+w-2,y,2,h-y,'#070d2f73',city);
   rect(x,y,w,1,lights+'9e',city);
   if(band>0&&rand()>.42)rect(x+1,y+1,1,16+rand()*40,lights+'ad',city);
   for(let yy=y+3;yy<h;yy+=4)for(let xx=x+2;xx<x+w-2;xx+=3){
    if(rand()>.58)rect(xx,yy,2,rand()>.76?2:1,lights+(band?'c1':'77'),city);
   }
   if(band===2&&w>13){
    for(let i=0;i<3;i++)rect(x+1,y+4+i*3,w-4,1,lights,city);
   }
   x+=w+1;
  }
 }
 rect(0,0,180,h+40,grad(city,h*.59,h*.98,['#180a3300','#190a3855','#0b0628a6']),city);
 for(let i=0;i<4;i++)flyers.push({x:rand()*400,y:h*(.66+.35*rand()),v:rand()*24+15});
 if(!menu){
  rect(0,0,180,h,'#0708284f',b);
  rect(0,0,180,h+40,'#08042930',city);
 }
 glows=layer(120,120);
 flare(glows.getContext('2d'),60,60,60,'#54faff97');
 logo=makeTitle();
}
function sky(time){
 c.drawImage(back,0,0,360,back.height*2);
 const drift=g?min(42,Math.max(0,(g.cam+142)*.036)):0;
 for(const p of stars){
  const phase=S(time*2.7+p.phase);
  const x=p.x,y=p.y+drift*.52;c.globalAlpha=.6+.35*phase;
  rect(x,y,2,2,cream);
  if(phase>.62){rect(x-2,y,6,2,cream);rect(x,y-2,2,6,cream)}
 }
 c.globalAlpha=1;
 for(const car of flyers){
  const x=(car.x+time*car.v)%410-36,y=car.y+drift*.6;
  rect(x-12,y,12,2,'#ffb8ee56');rect(x,y,5,2,'#fffaae');rect(x-2,y-2,4,2,'#88faff');
 }
 c.drawImage(skyline,0,R(drift),360,skyline.height*2);
}
const letters={
 'П':[31,31,27,27,27,27,27], 'Л':[7,15,27,27,27,27,27],
 'А':[14,31,27,27,31,27,27], 'Н':[27,27,27,31,31,27,27],
 'Г':[31,31,24,24,24,24,24], 'О':[14,31,27,27,27,31,14],
 'Р':[30,31,27,31,30,24,24], 'И':[17,19,23,31,29,25,17],
 'Т':[31,31,14,4,4,4,4]
};
function makeTitle(){
 const b=layer(348,165),ctx=b.getContext('2d');
 function line(word,y,palette){
  const s=10,left=R((348-(word.length*6-1)*s)/2);
  for(const [dy,edge,color] of [[7,4,'#0c0629'],[6,1,palette[4]],[0,2,'#180b39'],[0,0,'']]){
   Array.from(word).forEach((ch,j)=>{
    letters[ch].forEach((mask,k)=>{
     for(let i=0;i<5;i++){
      if(!(mask&(16>>i)))continue;
      const x=left+(6*j+i)*s,top=y+dy+k*s;
      rect(x-edge,top-edge,s+2*edge,s+2*edge,color||palette[k<2?0:k<4?1:k<6?2:3],ctx);
      if(!color){
       if(!k||!(letters[ch][k-1]&(16>>i)))rect(x,top,s,3,'#ffffffcd',ctx);
       if(i===0||!(mask&(32>>i)))rect(x,top,2,s,'#ffffff33',ctx);
      }
     }
    })
   });
  }
 }
 line('ПЛАН',3,['#e7ffff','#79fff9','#28c7ff','#5582ff','#4531a7']);
 line('ГОРИТ',85,['#fffca4','#ffcb42','#ff793b','#ff4462','#a01e61']);
 return b;
}
const flameShape=['....3....','....33...','...133...','...113.3.','.3.11233.','.3311223.','331222233','312242213','312444213','.1244421.','..12221..','...111...'];
function flame(x,y,scale,time){
 flameShape.forEach((row,j)=>{
  let shift=j<5?R(S(time*8+j*.56)*1.3):0;
  for(let i=0;i<row.length;i++)if(row[i]!=='.')rect(x+(i-4+shift)*scale,y+(j-6)*scale,scale,scale,['','#ff9127','#ffe646','#ff4351','#fffac2'][row[i]]);
 });
}
const tileColors={
 shrink:['#ffaf50','#ff6329','#94301b'],start:['#65f7ff','#0679d1','#142469'],firm:['#5bffd5','#079aae','#0a404e'],
 split:['#ffa2fa','#a42cd6','#571570'],big:['#fff658','#fb8b17','#78311f'],
 promise:['#ff808c','#e02c5c','#730e40'],move:['#7ed6ff','#425deb','#1a287a'],piece:['#ffabff','#b035d9','#3a186e']
};
function plate(kind,w){
 const key=kind+w;if(boardCache.has(key))return boardCache.get(key);
 const p=layer(w+8,36),ctx=p.getContext('2d'),[hi,mid,dark]=tileColors[kind];
 const bar=(x,y,r,h,fill)=>rect(x+4,y,r,h,fill,ctx);
 bar(-2,3,w+4,23,ink);bar(2,0,w-4,29,ink);
 bar(3,5,w-6,21,mid);bar(6,24,w-12,5,dark);
 bar(0,3,w,18,dark);bar(2,1,w-4,21,dark);
 bar(0,4,3,14,mid);bar(w-3,4,3,14,mid);
 bar(3,0,w-6,4,hi);bar(7,0,w*.35,2,'#ffffff');
 bar(4,21,w-8,2,hi);bar(5,24,8,2,hi);bar(w-13,24,8,2,hi);
 if(kind==='big'){
  for(let k=0;k<2;k++){
   const j=9+k*(w-24);bar(j,12,5,4,hi);bar(j-2,11,9,2,hi);bar(j+1,8,3,3,hi);
  }
 }
 if(kind==='promise'||kind==='split')for(let j=12;j<w-15;j+=12)bar(j,23,5,3,dark);
 if(kind!=='piece')text(Tower.labels[kind],4+w/2,13,16,cream,w-(kind==='big'?38:13),'center',true,ctx);
 boardCache.set(key,p);return p;
}
function tile(k,x,y,w,used,broken,bounce=0){
 const boards=broken?2:1;
 const len=broken?F(w/2-9):w;
 c.globalAlpha=used ? .70:1;
 for(let j=0;j<boards;j++){
  const a=R(x-w*.5)+j*(w-len);
  c.drawImage(plate(broken?'piece':k,len),a-4,R(y+S(bounce/.14*Math.PI)*4));
 }
 c.globalAlpha=1;
}
function coin(x,y,phase,size=20){
 const a=max(.19,Math.abs(C(phase*3.35)));
 const w=R(size*a);
 sprite('coin',x,y,w,R(size*.82));
 if(a>.9){rect(x-w*.2,y-size*.2,2,5,cream);rect(x-w*.2-2,y-size*.2+2,6,1,cream)}
}
const powerImages={
 magnet:['1100011','1100011','3300033','2200022','2200022','0220220','0022200'],
 ice:['2002002','0202020','0022200','2223222','0022200','0202020','2002002'],
 slow:['3333333','0222220','0022200','0003000','0020200','0222220','3333333'],
 wide:['0000000','0020200','0220220','2233322','0220220','0020200','0000000'],
 double:['0002220','0000020','2020020','0202220','2022000','0002000','0002220'],
 shield:['2222222','2333332','2322232','2322232','0233320','0222220','0002000']
};
const colors={ice:cyan,magnet:'#ff8fc1',shield:gold,slow:'#d3abff',wide:'#67ffaf',double:'#ffac43'};
function power(kind,x,y,ctx=c){
 const color=colors[kind];
 rect(x-12,y-15,24,30,color,ctx);rect(x-15,y-12,30,24,color,ctx);
 rect(x-10,y-13,20,26,ink,ctx);rect(x-13,y-10,26,20,ink,ctx);
 powerImages[kind].forEach((row,j)=>{
  for(let i=0;i<7;i++)if(row[i]!=='0')rect(x+i*3-10,y+j*3-10,3,3,['','#ff4b78',color,'#fff'][row[i]],ctx);
 });
}
function buddy(x,y,w,time,jet){
 const s=w/12;
 c.drawImage(glows,R(x-w),R(y-w),2*w,2*w);
 if(jet){
  const h=s*(3+R(S(time*23)));
  rect(x-1.6*s,y+w*.42,3*s,h+3*s,'#fe4930');
  rect(x-s,y+w*.42,s*2,h+2*s,'#ffd546');
  rect(x-s*.5,y+w*.42,s,h,'#fffa8a');
 }
 sprite('buddy',x,y,w);
}
function lava(y,time,ice){
 const colors=ice?['#dbffff','#83faff','#298aff','#1b3dac','#24126c']:['#fffda6','#ffdf38','#ff7e22','#f52743','#ae1354'];
 const y0=R(y),height=H-y0;
 if(height<-28)return;
 rect(0,y0-42,W,45,grad(c,y0-42,y0+3,[colors[2]+'00',colors[2]+'62']));
 rect(0,y0+5,W,max(0,height-4),grad(c,y0+5,max(y0+6,H),[colors[2],colors[3],colors[4]]));
 for(let x=0;x<W;x+=6){
  const top=ice?0:R((S(x*.085+time*5)+S(x*.172-time*3)+.5*S(x*.24+time*6))*2.2);
  rect(x,y0+top,6,18,colors[2]);rect(x,y0+top,6,6+R(3*C(x+time*5)),colors[1]);rect(x,y0+top,6,3,colors[0]);
  rect(x,y0+top+14+R(5*S(x*.085+time*6)),6,6,colors[3]);
 }
 for(let i=0;i<30;i++){
  const f=(i*.382+time*(.45+(i%6)*.07))%1,x=(i*93+S(time*2+i)*6+10)%360;
  c.globalAlpha=1-f;rect(x,y0-5-f*(23+(i%10)*6),i%4+2,3+(i%3)*2,colors[i%3]);
  if(height>21)rect(x,y0+18+(i*19+5*C(time*2+i))%max(12,height-10),4+i%10,3,colors[i%3+1]);
 }
 c.globalAlpha=1;
}
function menu(time){
 sky(time);
 const scale=min(1.06,(H*.252)/165),top=R(max(52,H*.103));
 const right=298;
 rect(16,23,5,5,'#ff496f');text('23:59',30,26,21,'#ffac72',74,'left');
 text('РЕКОРД  '+Tower.compact(record).padStart(5,'0'),W-17,26,18,gold,192,'right');
 c.drawImage(logo,R(180-174*scale),top,R(348*scale),R(165*scale));
 const f=scale>.94?3:2;
 flame(180-146*scale,top+38*scale,f,time);flame(180+146*scale,top+38*scale,f,time+1);
 const yBase=H*(H<535 ? .672:.696),yHero=yBase-76+S(time*3)*11;
 tile('promise',76,yBase-63,126);
 tile('firm',right,yBase-99,102);
 tile('big',180,yBase,121);
 for(let i=0;i<3;i++)coin(49+26*i,yBase-95-Math.sin(i*1.57)*6,time-i*.15,21);
 coin(right-13,yBase-132,time+.37,22);coin(right+15,yBase-135,time+.2,22);
 buddy(180,yHero,60,time,true);
 const ly=H*.805;
 lava(ly,time,false);
 rect(0,ly-2,W,H-ly+4,grad(c,ly,H,['#14072e00','#150639a8','#100629fd']));
}
function mission(){
 const {kind,need}=g.stage;
 if(need){
  const done=Tower.progress(g)>=need;
  const name={coins:'МОНЕТЫ',move:'ДОГОВОРЫ',combo:'СЕРИЯ'}[kind];
  const count=kind==='combo'&&!done?g.streak:Tower.progress(g);
  return [name+' '+min(need,count)+'/'+need,done?'#80ffb0':cyan];
 }
 if(g.lane!=null)return [g.beam?'ПЕРЕХВАТ!':'УЙДИ С ЛУЧА!', '#ff8b89'];
 if(kind==='rush'||kind==='final'){
  if(g.blast&&!g.ice)return ['ЛАВА ИДЁТ!', '#ff8059'];
  return ['ВСПЛЕСК '+Math.ceil(g.wave)+' С',g.ice?cyan:g.wave<1.6?'#ff8b64':cream];
 }
 if(kind==='shrink')return ['БОЛЬШОЙ ТОРГ','#ffad61'];
 if(kind==='rival')return ['КОНКУРЕНТ',cream];
 return null;
}
function hud(){
 rect(0,0,W,58,'#10082ef7');rect(0,57,W,1,'#755de4');
 sprite('coin',20,18,19,15);
 text(Tower.compact(g.score).padStart(5,'0'),37,18,20,gold,105,'left');
 text('ПЛАН '+g.level,180,18,19,cream,89);
 text(Tower.compact(min(g.sum,g.goal))+' / '+Tower.compact(g.goal),347,18,16,cyan,105,'right');
 rect(13,36,334,12,'#473574');rect(15,38,330,8,'#0b0827');
 const w=R(330*min(1,g.sum/g.goal));
 if(w){
  rect(15,38,w,8,grad(c,38,46,progressFlash>0?['#ffffff',gold]:['#fff36e','#fe7b37','#ef3865']));
  for(let i=33;i<w;i+=33)rect(15+i,38,2,8,'#24073a83');
 }
 const task=mission(),tags=[];
 if(g.shield)tags.push('ЩИТ');
 if(g.magnet)tags.push('МАГНИТ '+Math.ceil(g.magnet));
 if(g.ice)tags.push('ЛЁД '+Math.ceil(g.ice));
 if(g.double)tags.push('X2 '+Math.ceil(g.double));
 if(g.slow)tags.push('СЛОУ '+Math.ceil(g.slow));
 if(g.wide)tags.push('ШИРЕ '+Math.ceil(g.wide));
 if(g.streak>=3&&tags.length<2&&g.stage.kind!=='combo')tags.push('СЕРИЯ '+g.streak);
 if(task||tags.length){
  rect(0,58,W,26,'#17113bf7');
  if(task){
   const pending=g.sum>=g.goal&&Tower.progress(g)<g.stage.need;
   if(pending)rect(7,60,143,22,'#89306d');
   text(task[0],13,71,16,pending?cream:task[1],131,'left');
  }
  if(tags.length)text(tags.join('  '),task?347:180,71,16,gold,task?194:334,task?'right':'center');
 }
}
function hazardArt(time){
 if(g.lane!=null){
  const x=g.lane,l=x-40,hot=g.beam>0;
  rect(l,84,80,H-84,hot?'#ff24269c':'#ff203c47');
  for(const a of [l,l+77]){
   for(let j=87;j<H;j+=17)rect(a,j,3,hot?17:10,'#ff7388');
  }
  if(hot)rect(x-5,84,10,H-84,'#ffe5a7');
  else{
   const shift=R(5*S(time*9));
   for(let i=0;i<4;i++){
    rect(x-14+4*i,91+4*i+shift,6,5,'#ff737c');
    rect(x+8-4*i,91+4*i+shift,6,5,'#ff737c');
   }
  }
 }
 if(!g.ice&&(g.blast||g.wave<1.15)){
  const glow=g.blast?'#ff6f29':'#ffdd84';
  for(let j=0;j<3;j++)for(const x of [7,342]){
   const y=H-86+j*13-R((time*50)%16);
   rect(x,y,10,3,glow);rect(x+3,y-3,4,3,glow);
  }
 }
}
function banner(y,label,color){
 c.font='18px Tiny,monospace';
 const w=min(338,c.measureText(label).width+28);
 rect(180-w/2,y-17,w,35,'#130d37f5');rect(180-w/2,y-17,3,35,color);
 rect(180+w/2-3,y-17,3,35,color);text(label,180,y,18,color,w-18);
}
function play(time){
 sky(time);
 c.save();
 if(rumble)c.translate(R((Math.random()-.5)*rumble),R((Math.random()-.5)*rumble));
 const Y=z=>H+g.cam-z;
 const ly=Y(g.lava);
 hazardArt(time);
 const cut=mission()||g.shield||g.magnet||g.ice||g.wide||g.slow||g.double||g.streak>=3?89:63;
 for(const p of g.tiles){
  const y=Y(p.y);
  if(p.gone||y<cut||y>H+30||y>ly+15)continue;
  if(p.kind==='move'){
   const k=p.base-p.amp-p.w/2;
   rect(k,y+9,p.amp*2+p.w,4,'#7683ea82');rect(k-2,y+7,4,8,'#b5baff');rect(k+p.amp*2+p.w-2,y+7,4,8,'#b5baff');
  }
  const width=Tower.width(g,p),x=Tower.center(p,width);
  if(p.kind==='shrink'){
   for(const side of [-1,1]){
    const edge=x+side*(width/2+8);
    rect(edge-2,y+9,4,6,gold);rect(edge+side*4-2,y+5,4,14,'#ffa42d');
   }
  }
  tile(p.kind,x,y,width,p.hit&&!p.broken&&p.id!==0,p.broken,p.bounce);
 }
 for(const o of g.loot){
  const y=Y(o.y)+S(time*4+o.x)*2;
  if(o.taken||y<cut+14||y>H+17||y>ly+12)continue;
  if(o.kind==='coin')coin(o.x,y,time+o.x,21);else power(o.kind,o.x,y);
 }
 if(!g.dead){
  const y=Y(g.y)-18+(ready?(-5-S(time*4)*3):0);
  if(g.shield){
   c.lineWidth=2;c.strokeStyle='#ffde71';c.fillStyle='#ffcc331f';c.beginPath();c.arc(R(g.x),R(y),27+S(time*6),0,Math.PI*2);c.fill();c.stroke();
  }
  if(!ready&&(g.rocket||g.vy>520)&&g.vy<850){
   for(let j=0;j<4;j++)rect(g.x-6+j*4,y+12,3,10+R((g.rocket?26:6)*Math.abs(S(time*18+j))),j%2?gold:'#ff7641');
  }
  const lifting=g.y>g.peak+25||g.rocket&&g.vy<840;
  buddy(g.x,y,36,time,!ready&&lifting&&(g.rocket||g.vy>250));
 }
 lava(ly,time,!!g.ice);
 if(g.y-g.lava<65&&!g.dead&&!g.ice){
  const strength=.3+.3*S(time*7);
  c.globalAlpha=strength;rect(0,56,W,H-56,grad(c,ly-140,ly,['#ff244300','#ff224767']));c.globalAlpha=1;
 }
 for(const a of particles){c.globalAlpha=min(1,a.life*5);rect(a.x,Y(a.y),a.size,a.size,a.color)}
 c.globalAlpha=1;
 for(const p of pops){
  const top=Y(p.y);
  if(top<99||ready||Math.abs(p.x-g.x)<52&&Math.abs(p.y-g.y-17)<42)continue;
  if(g.tiles.some(a=>{
   if(a.gone||Math.abs(p.y-a.y+13)>=30)return false;
   const w=Tower.width(g,a);
   return Math.abs(Tower.center(a,w)-p.x)<w/2+36;
  }))continue;
  c.globalAlpha=min(1,p.life*6);text(p.text,p.x,top,18,p.value<0?'#ff8b89':p.gold?gold:cream,76);
 }
 c.globalAlpha=1;c.restore();
 hud();
 if(ready&&state==='run'){
  const s=g.age?'Коснись поля, чтобы продолжить':matchMedia('(pointer:fine)').matches?'Веди мышью или жми стрелки':'Веди пальцем к следующей сделке';
  banner(Y(g.y)>H-125?118:H-50,s,cyan);
  if(!g.age){
   const a=g.tiles[1];
   const xx=a.x-11,yy=Y(a.y)-61+R(S(time*6)*4);
   for(let i=0;i<3;i++){rect(xx+i*4,yy+i*4,6,5,gold);rect(xx+18-i*4,yy+i*4,6,5,gold)}
  }
 }else if(notice&&notice.until>t&&state==='run'){
  banner(Y(g.y)>H-119?118:H-42,notice.s,notice.color);
 }
}
function paint(){
 const time=reduced?0:t;
 c.imageSmoothingEnabled=false;
 if(state==='menu')menu(time);else play(time);
}
