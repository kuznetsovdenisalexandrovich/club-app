'use strict';
const $=s=>document.querySelector(s),main=$('main'),canvas=$('#world'),ctx=canvas.getContext('2d',{alpha:false});
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,mod=(a,b)=>(a%b+b)%b;
const {sin,cos,PI,abs,min,max,floor}=Math;
const art={},tau=PI*2;
let W,H,V,S,menuTop,topInset,baseInset,portrait,clock=0,mode='menu',g;
function texture(name){
 if(art[name]&&!art[name].failed)return;
 const im=art[name]=new Image();
 im.decoding='async'; im.onload=()=>{if(W&&mode!=='run'&&art[name]===im)paint()};
 im.onerror=()=>{im.failed=true};im.src=name+'.webp';
}
texture('car');texture('dash');
const loaded=im=>im&&im.complete&&im.naturalWidth;
function resize(){
 const w=main.clientWidth,h=main.clientHeight,scale=min(2,1440/w,980/h,Math.sqrt(1000000/(w*h)));
 W=canvas.width=Math.ceil(w*scale);H=canvas.height=Math.ceil(h*scale);S=W/w;V=min(H,W*.68);portrait=W<H*1.2;
 const b=$('#safe').getBoundingClientRect();topInset=b.top*S;baseInset=(h-b.bottom)*S;
 menuTop=($('#title').getBoundingClientRect().top||h*.56)*S;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function poly(col,...args){
 ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(args[0],args[1]);
 for(let i=2;i<args.length;i+=2)ctx.lineTo(args[i],args[i+1]);
 ctx.closePath();ctx.fill();
}
function line(col,w,x,y,u,v){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke()}
function grad(y,b,a,z){const f=ctx.createLinearGradient(0,y,0,b);f.addColorStop(0,a);f.addColorStop(1,z);return f}
function off(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));return c}
const halos={};
function glow(x,y,w,h,c){
 if(w<.5||h<.5)return;
 const sprite=halos[c]??=off(96,96,d=>{let f=d.createRadialGradient(48,48,0,48,48,48);f.addColorStop(0,c);f.addColorStop(.35,c.slice(0,7)+'52');f.addColorStop(1,c.slice(0,7)+'00');d.fillStyle=f;d.fillRect(0,0,96,96)});
 ctx.drawImage(sprite,x-w,y-h,w*2,h*2)
}
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
const palms=[0,1,2].map(n=>off(192,256,d=>{
 const rand=rng(n+15),bend=n===0?8:n===1?-16:0;
 for(let i=0;i<198;i++){
  const x=89+Math.round(bend*(i/198)**2);
  d.fillStyle=i%7<2?'#34133a':'#190e30';d.fillRect(x,58+i,7+floor(i/29),2);
  d.fillStyle='#9b3d58';d.fillRect(x,58+i,2,2)
 }
 for(let k=0;k<19;k++){
  const dir=k%2?1:-1,w=(35+rand()*53)*dir,h=rand()*44+7,end=rand()*85-18;
  for(let i=0;i<abs(w);i++){
   const a=i/abs(w),x=92+i*dir,y=floor(59-4*h*a*(1-a)+end*a*a);
   d.fillStyle=k%3?'#1a1239':'#361844';d.fillRect(x,y,3,5);
   const length=(4+rand()*23)*sin(a*PI);
   if(rand()>.16)for(let f=0;f<length;f+=2)d.fillRect(floor(x+dir*f*(.65-a*.65)),y+f,2,4);
   d.fillStyle='#bd415b';if(k%2&&i%7===0)d.fillRect(x,y,3,1)
  }
 }
}));
function lamp(x,y,h,dir){
 const b=h*.013;
 rect(x-b,y-h,2*b,h,'#120e2c');rect(x-b,y-h,b*.4,h,'#bd6780');
 line('#1f1131',b*1.5,x,y-h,x+dir*h*.16,y-h*1.06);
 x+=dir*h*.16;y-=h*1.06;
 rect(x-h*.052,y,h*.104,b*2,'#fff6bc');glow(x,y,h*.19,h*.15,'#ff994a');rect(x-h*.04,y,h*.08,b,'#fffbd9')
}
function traffic(x,y,w,type,front=false){
 const h=w*(type===3?.89:.52),cab=type===3;
 const color=['#8878bc','#e68a38','#4586b5','#9a8b99','#30344f','#702447'][type];
 ctx.save();ctx.translate(x,y);ctx.scale(w,h);
 rect(-.49,-.05,.98,.08,'#0e061ecf');
 rect(-.46,-.32,.16,.32,'#100d26');rect(.30,-.32,.16,.32,'#100d26');
 poly('#110e29',-.49,-.11,-.49,-.56,cab?-.47:-.33,-1,cab?.47:.33,-1,.49,-.56,.49,-.11);
 poly(color,-.49,-.3,-.48,-.61,cab?-.46:-.32,-.98,cab?.46:.32,-.98,.48,-.61,.49,-.3);
 rect(-.46,-.53,.92,.3,'#211334');rect(-.47,-.25,.94,.06,color);
 if(!cab){
  poly('#171831',-.39,-.61,-.3,-.92,.3,-.92,.39,-.61);
  poly('#413566',-.35,-.65,-.3,-.89,.12,-.89,-.1,-.65);
  rect(-.31,-.99,.62,.03,'#e598a4')
 }else{rect(-.4,-.92,.8,.55,'#625577');rect(-.01,-.92,.02,.55,color)}
 rect(-.085,-.37,.17,.09,'#f3d9b2');
 for(const s of [-1,1]){
  const a=s*.34;rect(a-.105,-.5,.21,.115,front?'#fffad4':'#ff2b55');rect(a-.07,-.47,.14,.037,'#fff2c1');
 }
 ctx.restore();
 for(const s of [-1,1]){
  const a=x+s*w*.34;
  glow(a,y-h*.45,w*.28,w*.15,front?'#fff1c1':'#ff304a');
  if(!front){ctx.globalAlpha=.48;glow(a,y+w*.16,w*.11,w*.32,'#f3314e');ctx.globalAlpha=1}
 }
 if(front&&type===4){
  const flash=clock% .44<.22;
  rect(x-.11*w,y-h*1.06,w*.22,h*.09,flash?'#61e5ff':'#4668ff');glow(x,y-h,w*(flash?.62:.18),w*.28,'#2571ff')
 }
}
function barricade(x,y,w,dir){
 const lit=clock%.6<.33;
 ctx.save();ctx.translate(x,y);ctx.scale(w*dir,w);
 rect(-.46,-.04,.92,.07,'#160d24bd');
 for(const s of [-1,1]){
  rect(s*.325-.04,-.43,.08,.42,'#321c36');
  rect(s*.325-.1,-.05,.2,.05,'#160f29');
  rect(s*.325-.055,-.5,.11,.08,lit?'#fff5b4':'#e66519');
 }
 rect(-.46,-.42,.92,.31,'#1c112a');
 rect(-.44,-.40,.88,.26,'#ffb32f');
 for(const a of [-.42,-.14,.14]){
  poly('#25152e',a,-.4,a+.15,-.4,a+.26,-.27,a+.15,-.14,a,-.14,a+.11,-.27)
 }
 rect(-.44,-.4,.88,.019,'#fff6bb');
 ctx.restore();
 if(lit)for(const s of [-1,1])glow(x+s*w*.325,y-.46*w,w*.21,w*.17,'#ff9927')
}
function signal(x,y,w,o){
 if(o.brake&&o.z<39){
  rect(x-.22*w,y-.32*w,.44*w,.046*w,'#fff5c1');
  glow(x,y-.29*w,w*.64,w*.28,'#ff102b');
  glow(x,y+w*.06,w*.4,w*.21,'#ff133c')
 }
 if(o.to==null||o.to===o.l)return;
 const dir=o.to-o.from,lit=clock%.34<.21;
 const lamp=x+dir*w*.2;
 glow(lamp,y-.14*w,w*.42,w*.31,lit?'#ff9b0a':'#e06527');
 rect(lamp-w*.085,y-.19*w,w*.17,w*.10,lit?'#fff6af':'#ff9220');
 // Keep the indicator on the vehicle. Only road signs point to the exit.
 if(lit){
  const a=clamp(w*.1,3*S,10*S);
  rect(lamp-a,y-.15*w-a,2*a,2*a,'#ffb11a');
  rect(lamp-a*.67,y-.15*w-a*.67,1.34*a,1.34*a,'#fff7b2')
 }
}
function token(x,y,w,k){
 const c=k==='pass'?'#65fff8':k==='life'?'#ff5584':'#ffcf51';
 glow(x,y+w*.25,w*.6,w*.2,c);y-=w*(.59+.08*sin(clock*5));glow(x,y,w*1.1,w*1.1,c);
 ctx.save();ctx.translate(x,y);ctx.scale(w/32,w/32);
 poly('#251433',0,-17,16,0,0,17,-16,0);poly(c,0,-15,14,0,0,15,-14,0);poly('#402047',0,-12,11,0,0,12,-11,0);
 if(k==='pass')poly(c,-6,-5,0,-8,6,-5,5,3,0,8,-5,3);
 else if(k==='life'){rect(-2,-7,4,14,c);rect(-7,-2,14,4,c)}
 else poly(c,4,-10,-6,1,0,1,-3,10,7,-2,1,-2);
 ctx.restore()
}
function mirror(n){
 let w=min(W*.315,H*.76),h=w*.228;
 if(portrait){w=W*.64;h=w*.24}
 const x=W/2-w/2,y=topInset+(portrait?57*S:0);
 ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,h*.23);ctx.clip();
 rect(x,y,w,h,'#09051c');let f=y+.53*h;
 const id=routes[n.route].id,sky=art[id==='bay'?'night':id];
 if(loaded(sky))ctx.drawImage(sky,x,y,w,.76*h);
 rect(x,f,w,.47*h,'#2c2844');
 for(let i=-1;i<=1;i++)line('#b9add3',w*.006,x+w*.5,f,x+w*(.5+i*.48),y+h);
 for(let i=1;i<=8;i++){
  const p=mod(n.dist/75+i/8,1)**2;for(let s of [-1,1])glow(x+w*(.5+s*p*.71),f-h*(.07+p*.36),w*.035*p,h*.22*p,'#ffc075')
 }
 const a=clamp((n.age-19.2)/2.4),bw=h*(.12+a*(1.29-.11*n.hp+.09*sin(clock*4)-.35*(n.turbo>0)));
 const pos=x+w*(.5+sin(clock*1.9)*.14-n.x*.09);
 traffic(pos,f+bw*.36,bw,n.rival===2?3:4,true);
 if(n.rival===1||n.rival===4)traffic(pos+(pos>W*.5?-1:1)*bw*1.3,f+bw*.3,bw*.8,4,true);
 ctx.restore();ctx.beginPath();ctx.roundRect(x,y,w,h,h*.23);ctx.lineWidth=h*.09;ctx.strokeStyle='#120f25';ctx.stroke();
}
// The heading is a function of distance travelled. Each bend stays in the
// same place as it approaches, from the horizon all the way past the car.
function heading(s){
 return .32*sin(s/52)+.135*sin(s/28+.75)+.125*sin(s/117-.4)
}
function roadCamera(n,menu){
 const d=n.dist,cab=n.part===1;
 const titleArea=menu&&portrait?min(H*.56,menuTop-21*S):0;
 const horizon=menu&&portrait?titleArea*.56:H*(cab?(portrait?.515:.493):.444);
 const cx=menu&&!portrait?W*(W/S<735?.755:.695):W/2;
 const foot=menu&&portrait?titleArea:H*(portrait?.73:.87);
 const focal=min(W*.84,V*1.5)*(1-.065*clamp(n.turbo*3)*clamp((2.8-n.turbo)*5));
 const back=cab?2.45:menu?9.8:11.5;
 const height=cab?(portrait?1.66:1.26):back*(foot-horizon)/focal;
 const cameraLane=n.x*(cab?1:.6);
 const laneMetres=3.55;
 const curve=routes[n.route].curve;
 const yaw=heading(d+(cab?6:9))*curve,unit=focal*laneMetres;
 const turn=(heading(d+28)-heading(d))/.3;
 // Integrate the road in camera space. Centre and tangent at the player
 // are the origin, irrespective of how much time passed between frames.
 const path=[];
 let x=-cameraLane*laneMetres,z=back;
 const step=2,far=186;
 for(let s=0;s<=far;s+=step){
  const a=heading(d+s+step*.5)*curve-yaw;
  path.push({x,z});
  x+=step*sin(a);z+=step*cos(a)
 }
 function project(s,l=0){
  const i=clamp(floor(s/step),0,path.length-2),t=s/step-i;
  const a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z;
  const k=l*laneMetres/step;
  const depth=max(1.05,a.z+t*dz-k*dx),scale=focal/depth;
  return {x:cx+scale*(a.x+t*dx+k*dz),y:horizon+height*scale,w:unit/depth}
 }
 return {project,far,horizon,cx,yaw,turn,back}
}
function drawRoad(n,menu=false){
 const cab=n.part===1,r=routes[n.route],id=r.id;
 const d=n.dist,boost=n.turbo>0,lean=n.target-n.x;
 const {project,far,horizon,cx,yaw,turn,back}=roadCamera(n,menu);
 const land=horizon-1;
 const daylight=landscape(n,r,land,yaw,menu);
 const night=daylight>.55||id==='city'||id==='vegas'||id==='moscow';
 const road=grad(land,H,id==='bay'&&night?'#32335a':r.road[0],id==='bay'&&night?'#100e24':r.road[1]);
 const near=1.6-back,stations=[near],items=[];
 for(let z=near;z<far;){z=min(far,z+max(.65,min(3,(back+z)*.11)));stations.push(z)}
 // A single projection for the surface, markings, guardrails and all objects.
 function strip(a,b,col,up=0,down=0){
  ctx.beginPath();
  for(let i=0;i<stations.length;i++){
   const p=project(stations[i],a);ctx.lineTo(p.x,p.y-up*p.w)
  }
  for(let i=stations.length-1;i>=0;i--){
   const p=project(stations[i],b);ctx.lineTo(p.x,p.y-down*p.w)
  }
  ctx.closePath();ctx.fillStyle=col;ctx.fill()
 }
 function paintLine(z,end,l,w,col){
  const a=project(z,l-w),b=project(z,l+w),c=project(end,l+w),e=project(end,l-w);
  poly(col,a.x,a.y,b.x,b.y,c.x,c.y,e.x,e.y)
 }
 if(id==='rain'){
  strip(-3.2,5.6,'#446738');strip(-2.2,3.8,'#647935');strip(-2,2.4,'#a4ad4b')
 }else if(id==='amalfi'){
  strip(1.7,3.8,'#7d7954');strip(1.8,3.3,'#486137')
 }else if(id==='bay')strip(1.8,3.65,'#391635');
 strip(-1.9,1.9,road);
 for(const side of [-1,1]){
  strip(side*1.52,side*1.548,r.edge);strip(side*1.59,side*1.615,id==='bay'?'#fa9852':r.edge);
  strip(side*1.71,side*1.9,id==='amalfi'?'#ba9477':id==='rain'?'#375541':id==='moscow'?'#90a4bf':'#261932');
  strip(side*1.4,side*1.46,night?'#79aaff17':'#fd83761c');
  if(id==='rain'||id==='moscow'||id==='city'){
   for(let j=0;j<3;j++){
    const l=side*(.21+j*.53);
    strip(l-.084,l+.084,id==='rain'?'#15274227':'#01062b33')
   }
  }
  for(let z=near+mod(-d-near,9)-9;z<far;z+=9){
   if(z+4>near)paintLine(max(z,near),min(z+4,far),side*.5,.02,'#ffecd8da')
  }
 }
 if(!menu&&(n.warn!=null||n.check)){
  for(let l=-1;l<=1;l++){
   if(n.check?l===n.check.lane:l!==n.warn)continue;
   strip(l-.447,l+.447,(floor(clock*6)%2)?'#ff364b6b':'#ff364b38');
   for(let z=mod(-d,10);z<83;z+=10){
    const {x,y,w}=project(z,l),a=w*.22;
    poly('#ff815e',x-a,y-a*.26,x,y,x+a,y-a*.26,x+a,y-a*.14,x,y+a*.12,x-a,y-a*.14)
   }
  }
  if(n.check){
   const lane=n.check.lane;
   strip(lane-.44,lane+.44,'#1eeab933');
   for(let z=mod(-d,10)+4;z<76;z+=10){
    const {x,y,w}=project(z,lane),a=w*.23;
    poly('#92ffcf',x-a,y+a*.28,x,y,x+a,y+a*.28,x+a,y+a*.08,x,y-a*.20,x-a,y+a*.08)
   }
  }
 }
 for(let i=0;i<85;i++){
  const l=(i*17%61)/61*3-1.5,z=mod(i*31.12-d,74);
  const a=project(z,l),b=project(z+.65,l);
  if(id==='rain'){
   const k=a.w*(.03+.09*mod(i*.143,1));
   line(i%3?'#d1fcff69':'#ffe6a290',max(.8,a.w*.009),a.x-k,a.y,a.x+k,a.y)
  }else line(night?'#acc6ff26':'#ffae9e31',max(.5,a.w*.008),a.x,a.y,b.x,b.y)
 }
 for(const s of [-1,1]){
  const rail=id==='amalfi'?'#e1c4a3':id==='rain'?'#594233':'#150f2d';
  strip(s*1.79,s*1.79,rail,.181,id==='amalfi'?.014:.123);
  strip(s*1.79,s*1.79,id==='moscow'?'#c5d3ff':id==='city'&&s<0?r.light:r.edge,.184,.17);
  strip(s*1.79,s*1.79,id==='vegas'?'#fff793':rail,.09,.055)
 }
 for(let i=Math.ceil((d+near)/5);i*5-d<far;i++){
  const z=i*5-d;
  for(const s of [-1,1]){
   const {x,y,w}=project(z,s*1.81);
   if(x<-2*w||x>W+2*w)continue;
   items.push({z,w,y,x,s,i})
  }
 }
 for(const o of n.objects)if(o.z>=near&&o.z<=far)items.push(o);
 items.sort((a,b)=>b.z-a.z);
 for(const o of items){
  if(o.s){
   wayside(o,r,n,project,menu,night)
  }else{
   const {x,y,w}=project(o.z,o.l);
   if(o.k==='car'&&(o.to??o.l)===n.target&&o.z>2&&o.z<n.speed*1.3&&!n.free&&!n.check){
    paintLine(max(1,o.z*.42),o.z,o.to??o.l,.325,'#ff3d5a48')
   }
   if(o.k==='car'){
    ctx.fillStyle='#0a081a9c';ctx.beginPath();ctx.ellipse(x,y,w*.34,w*.043,0,0,tau);ctx.fill();
    if(o.type===6)barricade(x,y,w*.9,Math.sign(o.gap-o.l));
    else{
     traffic(x,y,w*.59,o.type);
     if(o.brake||o.to!=null)signal(x,y,w,o)
    }
   }else{
    // Let pickups pass under the bonnet without covering the next bend.
    token(x,y,cab?min(w*.41,V*.195):w*.41,o.k)
   }
  }
 }
 if(id==='moscow')snow();
 if(!cab){
  const base=project(0,n.x);
  const w=base.w*(menu?.78:.72),x=base.x,y=base.y+sin(d*.63)*V*.0013;
  glow(x,y,w*.82,w*.15,'#13051f');ctx.fillStyle='#10081fb0';ctx.beginPath();ctx.ellipse(x,y,w*.58,w*.071,0,0,tau);ctx.fill();
  if(n.guard){glow(x,y-w*.18,w*.85,w*.55,'#36e8ff')}
  for(const s of [-1,1]){
   ctx.globalAlpha=.56;glow(x+w*s*.33,y,w*.22,w*.135,'#ff244d');ctx.globalAlpha=1;
   if(boost){const t=x+s*.28*w;glow(t,y,w*.13,w*.4,'#47cbff');poly('#bef7ff',t-w*.067,y,t,y+w*(.22+.12*sin(clock*72)),t+w*.067,y)}
  }
  ctx.save();ctx.translate(x,y);ctx.rotate(.032*lean+.011*turn);
  if(loaded(art.car))ctx.drawImage(art.car,286,40,1310,775,-w*.5,-w*.575,w,w*.59);
  else traffic(0,0,w,5);ctx.restore();
  if(!menu){
   const shine=max(0,1-mod(d,20)/8);
   ctx.globalAlpha=shine*.24;glow(x+w*.23,y-w*.47,w*.63,w*.15,'#ffb887');ctx.globalAlpha=1
  }
 }else{
  if(id==='city'&&n.level%2===0)rain();
  const dh=H*.27,dw=max(W*1.06,dh*5);
  // Visible bonnet in front of the windshield fixes the eye to the chassis.
  const edge=H-dh;
  poly(grad(edge-H*.04,edge+H*.08,'#f35365','#3a1234'),0,edge+.07*H,W*.19,edge+.014*H,W*.35,edge-.005*H,W*.64,edge-.005*H,W*.81,edge+.014*H,W,edge+.07*H,W,H,0,H);
  if(loaded(art.dash))ctx.drawImage(art.dash,0,434,2172,290,(W-dw)*.44,H-dh+2,dw,dh);
  glow(W*(.5+.41*sin(clock*8)),H,V*.5,V*.3,clock%.61<.3?'#3250ff':'#ff334d')
 }
 if(boost)for(let i=0;i<23;i++){
  const p=mod(clock*2+i*.179,1),x=(i%2?1:-1)*(.18+(i*.19%1)*.52)*W;
  line('#c5f8ff70',S,W/2+x*p,H*(.5+p*.4),W/2+x*(p+.13),H*(.5+(p+.13)*.4))
 }
 if(cab||!n.free&&n.age>=19.2)mirror(n);
 if(n.guard&&cab){ctx.globalAlpha=.4;glow(0,H*.52,V*.13,H,'#33fbf9');glow(W,H*.52,V*.13,H,'#33fbf9');ctx.globalAlpha=1}
}
function rain(){
 for(let i=0;i<62;i++){const x=W*mod(i*.618-clock*.11,1),y=H*mod(i*.136+clock*1.66,1);line('#b0d2ff65',1,x,y,x-V*.023,y+V*.052)}
}
// Roadside textures are rendered once and shared between passing signs and storefronts.
const boards=['МИЛЛИОН ЗА 3 ДНЯ','МАСТЕРМАЙНД','ОТДЕЛ ПРОДАЖ','ОТДЫХАТЬ МОЖНО','ДАВАЙ СОЗВОНИМСЯ','ВЫЕЗДНАЯ ПРОВЕРКА'].map((s,i)=>off(360,124,d=>{
 d.fillStyle='#160f2c';d.fillRect(0,0,360,104);d.fillRect(36,92,8,32);d.fillRect(316,92,8,32);
 const c=i%2?'#ff7b99':'#71f7ff';d.fillStyle=c;d.fillRect(4,4,352,5);d.fillRect(4,95,352,5);
 d.textAlign='center';d.font='900 30px Arial';d.fillText(s,180,51,328);
 d.font='bold 20px Arial';d.fillStyle='#ffdeae';d.fillText(['СЪЕЗД ЧЕРЕЗ 300 М','ОСТАЛОСЬ 2 МЕСТА','ОТКРЫТ 24 / 7','ОТДЕЛ КАДРОВ','НА ПЯТЬ МИНУТ','ПРОСЬБА НЕ УЕЗЖАТЬ'][i],180,81)
}));
const beach=off(600,164,d=>{
 const rand=rng(43);d.fillStyle='#100c27';d.fillRect(0,113,600,51);
 for(let i=0;i<1400;i++){
  const x=rand()*600,y=50+rand()*104-23*sin(x*.047);
  d.fillStyle=['#321331','#531842','#a5275f','#290f38','#de3869','#832d69'][floor(rand()*6)];
  d.fillRect(x,y,rand()*19+3,rand()*8+1)
 }
});
