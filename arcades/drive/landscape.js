'use strict';
// Keep only the selected panorama and its neighbour decoded on a phone.
const vistas=new Set();
function prepareRoad(index){
 const {id}=routes[index];
 const names=id==='bay'?['day','night']:[id];
 for(const key of names){
  vistas.delete(key);vistas.add(key);texture(key)
 }
 while(vistas.size>3){
  const first=vistas.values().next().value;
  vistas.delete(first);delete art[first]
 }
}
function landscape(n,r,land,yaw,menu){
 const bay=r.id==='bay';
 const mixNight=bay?(menu?0:n.free?(1-cos(n.age*.066))*.5:clamp((n.age-16)/5.5)):0;
 const a=art[bay?'day':r.id],b=bay?art.night:null;
 const w=max(W*(bay?1.34:1.14),land*3.48);
 const h=bay?max(land*1.2,w*.32):max(land/r.shore,w*(r.id==='vegas'?.356:.279));
 const shift=(menu&&!portrait?.08:portrait?.084:0)*W-yaw*V*(bay?.47:.36);
 const x=(W-w)*.5+clamp(shift,-(w-W)*.49,(w-W)*.49);
 const bank=bay?land:max(land,h*(r.shore-(r.id==='vegas'?.188:.045)));
 const y=bank-h*r.shore;
 rect(0,0,W,H,grad(0,H,r.sky,r.water));
 function vista(im){
  if(!loaded(im))return;
  ctx.drawImage(im,x,y,w,h);
  const surface=im.height*r.shore;
  ctx.drawImage(im,0,surface,im.width,im.height-surface,x,bank-1,w,H-bank+1)
 }
 if(mixNight<1||!loaded(b))vista(a);
 if(mixNight>0&&loaded(b)){ctx.globalAlpha=loaded(a)?mixNight:1;vista(b);ctx.globalAlpha=1}
 rect(0,bank,W,H-bank,grad(bank,H,'#160e3300',r.id==='amalfi'?'#0338716b':'#120c2db0'));
 return mixNight
}
// Baked, seeded foliage, rendered only once. The spacing stays fixed in metres.
function evergreen(kind){
 return off(116,240,d=>{
  const random=rng(kind+957),slim=kind===1;
  const shades=[['#143b40','#215646','#438263','#92ad57'],['#13403c','#30572e','#699431','#d3c855'],['#111b41','#203463','#6885b5','#dae9ff']][kind];
  d.fillStyle='#372235';d.fillRect(54,130,9,110);
  for(let i=190;i>2;i-=3){
   const f=i/190,w=slim?20*Math.pow(Math.sin(f*PI*.86),.6):7+f*46*(.63+.37*mod(i,34)/34);
   for(let j=-w;j<=w;j+=3){
    d.fillStyle=shades[clamp(floor(random()*1.75+(.5-j/(w*2))+(i%34<7?.8:0)),0,3)];
    d.fillRect(56+j,i+(slim?6:abs(j)*.41)+random()*6,5,8)
   }
  }
 })
}
const firs=[0,1,2].map(evergreen);
const flowers=['#efc550','#ec367f'].map((bud,j)=>off(360,120,d=>{
 const rand=rng(600+j);
 d.fillStyle='#163a36';d.fillRect(0,81,360,39);
 for(let i=0;i<580;i++){
  const x=rand()*360,y=rand()*64+34+13*cos(x/39);
  d.fillStyle=['#173831','#36694b','#618a34','#729640','#95b54d'][floor(rand()*5)];
  d.fillRect(x,y,rand()*17+3,rand()*10+6);
  if(i%8===0){d.fillStyle=i%24===0?'#ffe9b2':bud;d.fillRect(x,y,7,6)}
 }
}));
function post(r,x,y,k,s,i){
 const id=r.id,c=r.light;
 if(id==='city'){
  const tube=s<0?'#30d8ff':'#ff4bc6';
  rect(x-.018*k,y-k*1.19,.036*k,1.19*k,'#120d2b');
  line(tube,.019*k,x,y-k*.27,x,y-k*1.18);
  line(tube,.023*k,x,y-k*1.18,x-s*k*.18,y-k*1.32);
  glow(x,y-k*.88,k*.104,k*.73,tube);glow(x,y+k*.23,k*.17,k*.73,tube)
 }else if(id==='moscow'){
  rect(x-k*.013,y-1.3*k,.026*k,1.3*k,'#131430');
  rect(x-k*.028,y-.34*k,.056*k,.34*k,'#181631');
  for(let side of [-1,1]){
   const u=x+side*k*.11,v=y-1.22*k;
   line('#171631',.016*k,x,y-k*1.05,u,v);
   rect(u-.036*k,v-.084*k,.072*k,.09*k,'#262036');
   rect(u-.024*k,v-.077*k,.048*k,.068*k,'#ffecb4');
   glow(u,v-.04*k,k*.19,k*.23,c)
  }
  glow(x,y+.12*k,k*.12,k*.63,c)
 }else if(id==='vegas'){
  const t=i%8?'#ff3e86':'#ffe77c';
  rect(x-k*.018,y-1.26*k,.036*k,1.26*k,'#46213c');
  for(let j=0;j<9;j++)rect(x-k*.011,y-(.19+j*.105)*k,k*.022,k*.066,t);
  const v=y-k*1.14;
  poly(t,x,v-.21*k,x+.037*k,v-.042*k,x+.15*k,v,x+.037*k,v+.042*k,x,v+.21*k,x-.037*k,v+.042*k,x-.15*k,v,x-.037*k,v-.042*k);
  glow(x,v,k*.28,k*.28,t);rect(x-k*.026,v-k*.026,k*.052,k*.052,'#ffffcd')
 }else{
  lamp(x,y,k*1.75,-s);
  glow(x-s*k*.51,y+k*.19,k*.22,k*.7,c)
 }
}
function wayside(o,r,n,project,menu,night){
 const {x,y,w:k,s,i}=o,id=r.id;
 const farm=id==='rain',italy=id==='amalfi',winter=id==='moscow';
 if(s>0&&(italy||farm||id==='bay')){
  const p=project(o.z,2.1),f=italy?flowers[1]:farm?flowers[0]:beach;
  ctx.drawImage(f,p.x-k*.34,p.y-k*(farm?.21:.39),k*1.24,k*(farm?.24:.43))
 }
 const untilSign=mod(10-i,20);
 if(untilSign===0&&s===1&&!menu){
  ctx.drawImage(boards[mod(floor(i/20)+n.level-1,boards.length)],x-k*.085,y-k*.71,k*2.04,k*.71)
 }else if((menu||s<0||untilSign>3)&&(farm||italy||winter)&&mod(i+(s>0?2:0),farm?5:9)===0){
  const h=k*(1.15+mod(i*13,7)*.14);
  ctx.drawImage(firs[italy?1:winter?2:0],x-h*.24+s*k*.17,y-h,h*.48,h)
 }else if((menu||s<0||untilSign>3)&&(id==='bay'||id==='vegas')&&mod(i+(s>0?2:0),6)===0){
  const h=k*(i%4?2.54:2.08);
  ctx.drawImage(palms[mod(floor(i/6),3)],x-h*.375+s*k*.04,y-h,h*.75,h)
 }else if((menu||s<0||untilSign>3)&&!farm&&!italy&&i%4===0)post(r,x,y,k,s,i);
 const color=farm?'#fffcf0':italy?'#dbc498':winter?'#27223b':'#180f30';
 rect(x-k*.025,y-k*.21,k*.05,k*.21,color);
 rect(x-k*.024,y-k*.201,k*.048,k*.035,farm?'#e83b32':night?r.light:'#fff8b6')
}
function snow(){
 for(let i=0;i<74;i++){
  const s=V*(.002+i%4*.0009);
  rect(W*mod(i*.618+clock*.016+sin(clock+i)*.008,1),H*mod(i*.37+clock*(.047+.017*(i%5)),1),s,s,'#e1efffb8')
 }
}
