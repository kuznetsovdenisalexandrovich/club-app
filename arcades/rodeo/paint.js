'use strict';
// A low resolution stage. The background is cached, moving parts are drawn separately.
const canvas=field.getContext('2d',{alpha:false}),bg=document.createElement('canvas'),ink='#200f39';
let c,W,H,bounds,ground,winter,dots,scale,land;
const {sin,cos,abs,round,PI}=Math;
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(round(x),round(y),round(w),round(h))}
function oval(x,y,w,h,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill()}
function path(pts,fill,edge=ink,thick=2){
 c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(edge){c.strokeStyle=edge;c.lineWidth=thick;c.lineJoin='round';c.lineCap='round';c.stroke()}
}
function line(pts,col,width=1){path(pts,null,col,width)}
function star(x,y,r,col){
 path([x-r,y,x-r*.22,y-r*.22,x,y-r*1.35,x+r*.23,y-r*.22,x+r,y,x+r*.23,y+r*.22,x,y+r*1.35,x-r*.22,y+r*.22],col,null)
}
function grad(y,end,colors){
 const g=c.createLinearGradient(0,y,0,end);colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));return g
}
function glow(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#ffffff00');rect(x-r,y-r,2*r,2*r,g)
}
function stage(){
 const frame=main.getBoundingClientRect(),box=$('#sky').getBoundingClientRect();
 const sign=$('#readout').getBoundingClientRect();
 land=matchMedia('(orientation:landscape) and (max-height:550px)').matches;
 const unit=land?frame.height/222:frame.width/248;
 W=field.width=bg.width=round(frame.width/unit);H=field.height=bg.height=round(frame.height/unit);
 const top=(Math.max(box.y,land?box.y:sign.bottom)-frame.y)/unit;
 bounds={x:(box.x+box.width*.5-frame.x)/unit,y:top,w:box.width/unit,h:Math.max(1,(box.bottom-frame.y)/unit-top)};
 scale=Math.min(bounds.w/185,bounds.h/190,1.58);
 ground=round(top+bounds.h*.54+scale*65);
 winter=main.classList.contains('frost');
 c=bg.getContext('2d');
 let seed=846;
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
 dots=Array.from({length:110},()=>[rand(W),rand(H),rand(24)+6]);
 if(winter)office(rand);else desert(rand);
 c=canvas
}
function desert(rand){
 const y=ground-23,day=(g?.day||1)-1;
 const schemes=[['#180e45','#401690','#9625bf','#ff4488','#ff8b38','#ffd45c'],['#080840','#183999','#008fa9','#ffa03b','#ff615f','#ffb954'],['#15165e','#313cd6','#974bed','#fd55c1','#ff546b','#ffbb48']];
 rect(0,0,W,H,grad(0,y,schemes[day%3]));
 for(let i=0;i<200;i++)rect(rand(W),rand(y-58),1,1,['#ffffff88','#865fec','#ffa8ed'][i%3]);
 const x=round(bounds.x+33*scale),r=round(54*scale),sy=y-49*scale;
 glow(x,sy,r*1.75,'#ffb749fb');
 const disc=grad(sy-r,sy+r,['#fffbc1','#ffe347','#ff6758']);
 for(let i=-r;i<=r;i++){
  const a=round(Math.sqrt(r*r-i*i));
  if(i<0||i%8>1)rect(x-a,sy+i,2*a,1,disc)
 }
 for(let i=0;i<45;i++)rect(rand(W),sy+rand(76)-48,rand(43)+3,rand(3)+1,'#ffbc8055');
 // Sandstone buttes with sunlit ledges
 for(let layer=0;layer<2;layer++){
  let a=-17;
  while(a<W){
   let w=15+rand(26),b=y-24-rand(18)-rand(35)*(abs(a-x)>45?1:.22)+layer*17;
   let rock=layer?'#562264':'#b6346a';
   path([a-16,y,a,b+24,a+5,b+17,a+7,b,a+w-7,b,a+w-5,b+19,a+w,b+23,a+w+15,y],rock,null);
   rect(a+7,b,w-14,2,layer?'#ed4b56':'#ff9354');
   for(let j=0;j<w-15;j+=4)rect(a+7+j,b+2,2,4+rand(16),'#842869');
   a+=w+rand(10)
  }
 }
 for(const side of [0,1]){
  c.save();if(side){c.translate(W,0);c.scale(-1,1)}
  const b=y-96;
  rect(13,b,4,103,ink);rect(21,b,3,101,ink);
  for(let i=0;i<8;i++)line([14,b+i*12,22,b+i*12+6,14,b+i*12+12],ink,2);
  c.save();c.translate(18,b);c.rotate(.19);rect(-16,-11,32,22,ink);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){rect(i*7-13,j*6-8,5,4,'#fffdae');rect(i*7-13,j*6-8,4,3,'white')}
  c.restore();glow(18,b,33,'#fff19c91');
  for(let i=0;i<4;i++){
   const k=i*23+4,h=b+22+Math.floor(10*sin(i*.73));
   line([k,h,k+23,b+22+Math.floor(10*sin((i+1)*.73))],ink);
   for(let j=0;j<2;j++){const l=k+j*11;path([l,h,l+10,h+1,l+4,h+10],['#ff3e47','#34ffeb','#ffed5e'][rand(3)],ink,.65)}
  }
  c.restore()
 }
 // Stands, spectators and timber rails
 rect(0,y-18,W,22,'#461651');
 for(let i=0;i<260;i++){
  const a=rand(W),b=y-8-rand(16);
  rect(a,b,4,6,ink);rect(a,b-2,3,3,['#ff793d','#722972','#ffbb47','#30d1cc','#ff3c8a'][rand(5)]);rect(a-1,b-3,6,1,ink)
 }
 rect(0,y,W,H-y,grad(y,H,['#ffad38','#f56231','#ae2145','#441248','#170e32']));
 for(let i=0;i<3;i++){rect(0,y-13+i*7,W,5,'#471536');rect(0,y-13+i*7,W,2,'#ee8049')}
 for(let a=-4;a<W;a+=31){rect(a,y-16,6,24,ink);rect(a+1,y-16,3,23,'#9b3936');rect(a,y-16,6,2,'#ffb253')}
 for(let i=0;i<320;i++)rect(rand(W),y+5+rand(Math.max(5,H-y-5)),rand(9)+1,rand(2)+1,rand(2)?'#ffdc7352':'#43093d55');
 rect(0,ground+7,W,H-ground,grad(ground+7,H,['#19042a00','#170831cc','#190a36']));
}
function office(rand){
 const y=ground-27;
 rect(0,0,W,H,grad(0,y,['#090d25','#152243','#37558c','#79cbe2']));
 const x=bounds.x;
 glow(x-56,y-80,48,'#ecf6ff77');oval(x-56,y-80,13,13,'#e1e3e4');
 for(let k=0;k<2;k++){
  for(let i=-3;i<W;){
   const h=12+rand(57)-8*k,w=13+rand(26);
   rect(i,y-h,w,h+1,k?'#152442':'#2d4773');rect(i,y-h,w,1,'#b3b9bf');
   for(let j=2;j<w-3;j+=6)for(let l=4;l<h;l+=7)rect(i+j,y-h+l,3,3,['#ffce77','#ffffff24','#0b0e11','#ffffff17'][rand(4)]);
   i+=w+1
  }
 }
 for(let j=-1;j<2;j+=2)rect(x+j*88,0,5,y,'#101b35');
 rect(0,y-4,W,8,'#0c0c10');
 rect(0,y+4,W,H-y,grad(y+4,H,['#475c87','#252b54','#191634','#0d0e25']));
 for(let i=0;i<140;i++)rect(rand(W),y+6+rand(47),rand(35),1,'#090a0d39');
}
function receiver(){
 // Red Bakelite, with a bright highlight across the curved grip.
 const shell=[-65,1,-57,-10,-42,-14,-32,-12,-12,-16,17,-16,34,-13,48,-15,59,-11,67,-1,70,17,64,25,39,25,34,18,31,5,17,1,-16,1,-31,5,-35,19,-40,24,-64,24,-69,17];
 path(shell,'#aa113b',ink,3);
 path([-64,0,-55,-10,-42,-12,-32,-10,-12,-14,18,-14,32,-11,49,-13,59,-9,65,2,62,10,37,11,33,1,12,-5,-19,-5,-34,1,-38,11,-66,12],'#f52b35',null);
 line([-60,-1,-54,-6,-43,-8,-31,-6,-12,-10,18,-10,32,-7,47,-9,55,-7],'#ff8b53',3);
 line([-57,-3,-52,-6,-45,-6],'#ffebc2',2);
 for(const a of [-52,52]){
  path([a-17,12,a+17,12,a+19,23,a+14,28,a-14,28,a-19,23],'#bc1439',ink,2.8);
  rect(a-16,14,32,6,'#ff3841');rect(a-13,15,8,2,'#ffbea0');
  for(let i=-11;i<14;i+=5)rect(a+i,22,2,3,'#580f39')
 }
}
const strips=[...document.querySelectorAll('.track canvas')].map(el=>el.getContext('2d'));
function sizeTracks(){
 for(const {canvas} of strips){
  canvas.width=canvas.clientWidth*2;
  canvas.height=canvas.clientHeight*2
 }
}
function mug(){
 oval(12,1,6,6,'#ffe9b3');oval(12,1,3,3,'#472d4a');
 path([-11,-7,11,-7,10,9,6,12,-7,12,-10,8],'#ffb637',ink,2);
 rect(-8,-4,4,12,'#ffec87');rect(3,-4,6,13,'#ea5726');
 oval(0,-7,11,4,'#fff6d0');oval(0,-7,8,2,'#763b48');
 line([-4,-12,-6,-16,-4,-19],'#fff4cf',2);line([3,-12,5,-16,3,-19],'#fff4cf',2)
}
function token(kind){
 if(kind==='coffee'){c.translate(-1,3);mug()}
 else if(kind==='reel'){
  path([-10,-14,9,-14,10,15,-10,15],'#fa3181','#fff',2);
  rect(-8,-11,16,6,'#ff8b38');rect(-8,7,16,5,'#9648eb');
  path([-4,-6,6,0,-4,6],'#fff',null)
 }else if(kind==='boss'){
  star(0,0,13,'#ffd537');star(-2,-2,7,'#fffbc1');star(10,-10,3,'#fff')
 }else if(kind==='pay'){
  c.rotate(-.25);rect(-15,-10,30,20,'#117157');rect(-15,-12,30,19,'#aff480');
  rect(-12,-9,24,13,'#17b266');oval(0,-2,5,6,'#e1ff80');rect(-3,-12,6,21,'#ffd571')
 }else{
  c.rotate(-.73);c.translate(0,-1);
  path([-16,-3,-12,-8,-4,-10,5,-10,13,-7,16,-3,16,6,7,6,6,-1,-6,-1,-7,6,-16,6],'#fffef1',ink,2);
  rect(-15,3,7,3,'#82e5ff');rect(8,3,7,3,'#82e5ff')
 }
}
function drawLane(t){
 const orig=c;
 const rest=state==='miss',done=state==='hello';
 const notes=rest?[{kind:'coffee',lane:1,at:g.clock}]:done?[]:g.queue;
 const active=notes[0];
 for(const [lane,ctx] of strips.entries()){
  c=ctx;
  const w=c.canvas.width/2,h=c.canvas.height/2;
  const x=w/2,r=Math.min(w*.37,Math.max(18,h*.127)),y=h-r-9;
  const tone=['#61eaff','#ff87df','#b09aff'][lane];
  const lit=!g.relax&&active?.lane===lane&&abs(active.at-g.clock)<=g.window;
  const danger=active?.lane===lane&&hazards[active.kind]&&!g.relax;
  const feedback=!g.relax&&g.trackHit===lane&&g.effect>(g.action==='bad'?.13:.42);
  const color=danger?'#ff5362':lit?'#fff38b':feedback?(g.action==='bad'?'#ff5368':'#5cffc5'):tone;
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,w,h);
  c.save();
  if(g.relax)c.globalAlpha=.55;
  if(danger)rect(3,3,w-6,h-6,'#ed113f42');
  rect(x-1,4,2,y,tone+'40');
  for(let offset=16;offset<y-r-10;offset+=39){
   line([x-7,offset-3,x,offset+2,x+7,offset-3],tone+'7a',2)
  }
  if(lit||feedback)glow(x,y,r*1.65,color+'99');
  oval(x,y,r+2,r+2,'#0c102b');oval(x,y,r,r,color);
  oval(x,y,r-3,r-3,danger?'#63072d':lit?'#88401d':'#11132c');
  if(lit&&!danger){
   for(const side of [-1,1])path([x+side*(r+3),y,x+side*(r+8),y-6,x+side*(r+8),y+6],color,null)
  }
  for(const note of notes){
   if(note.lane!==lane)continue;
   // Preserve a full beat of warning even on short landscape screens.
   const delta=note.at-g.clock;
   const near=(r-2)/g.window;
   const far=Math.min(near,(y-1.6*r)/(1.18-g.window));
   const cy=y-Math.min(delta,g.window)*near-Math.max(0,delta-g.window)*far;
   if(cy< -r)break;
   const call=note.kind==='call';
   c.save();c.translate(x,cy);c.scale(r/29,r/29);
   if(hazards[note.kind]){
    // The silhouette and cross also distinguish hazards without colour.
    path([0,-26,26,0,0,26,-26,0],'#ec113d','#ffcdba',2.4);
    path([0,-20,20,0,0,20,-20,0],'#b0072e',null);
    line([-8,-8,8,8],'#fff9e6',6);
    line([8,-8,-8,8],'#fff9e6',6);
    c.restore();continue
   }
   oval(0,2,22,22,'#040c27');
   oval(0,0,21,21,call?'#a2fcff':'#fff893');
   oval(0,0,19,19,call?'#1374dc':'#8c316c');
   oval(0,-3,17,15,call?'#12badd':'#e55068');
   if(!call)star(15,-14,4,'#fffbab');
   token(note.kind);c.restore()
  }
  if(feedback&&g.action!=='bad'&&!reduced){
   const u=clamp((.7-g.effect)/.28,0,1);
   for(let i=0;i<8;i++){
    const a=i*PI/4;
    star(x+cos(a)*r*(.5+u*.72),y+sin(a)*r*(.5+u*.72),4*(1-u),i%2?'#ffde48':'#68ffff')
   }
  }
  if(done)line([x-r*.5,y,x-r*.12,y+r*.36,x+r*.5,y-r*.4],'#6affcb',4);
  c.restore();
  if(g.relax){
   rect(5,h-6,(w-10)*g.relax/2,3,tone);
   for(const dx of [-5,5])rect(x+dx-2,y-7,4,14,'#fff')
  }
 }
 c=orig
}
function bossVisit(t){
 // He pops up from behind the monitor and nods.
 c.save();c.translate(70,-81+(reduced?0:3*sin(t*7)));
 path([-22,27,-20,7,17,6,23,26],'#2d2248',ink);
 path([-11,7,0,25,11,7],'#f4fcff',ink);
 rect(-2,10,5,11,'#ff933b');
 oval(0,-3,18,19,ink);oval(0,-3,16,17,'#ffb678');
 path([-17,-2,-18,-16,-7,-24,8,-22,17,-16,16,-3,10,-11,-10,-11],'#b3aec9',ink);
 for(let d of [-1,1]){
  line([d*3,-3,d*7,-6,d*10,-3],ink,2);
  oval(d*5,4,6,3,'#542c3e')
 }
 line([-4,9,0,11,4,9],ink,1.5);
 star(-25,-13,7,'#ffec70');
 c.restore()
}
function desk(t){
 for(const [a,b,v] of dots){const l=(b+v*t)%H;if(l<ground-40)rect((a+W-t*v*.24%W)%W,l,1,1,'#e3faffaa')}
 const s=Math.min(bounds.w/204,bounds.h/161,1.32);
 const y=bounds.y+bounds.h*.54+s*48;
 const rest=state==='miss',busy=state==='hello';
 const boost=g.effect>0&&!!rewards[g.action];
 const hurt=g.penalty>0&&g.effect>0;
 const low=1-g.energy/100;
 const action=boost?g.action:'';
 const sip=action==='coffee',reel=action==='reel',boss=action==='boss';
 const away=(reel||boss)?(reduced?1:Math.min(1,g.relax*5,(2-g.relax)*5)):0;
 const kick=reduced?0:Math.min(1,g.effect*5);
 const bob=sin(t*3)*1.5+low*18-(busy?5:kick*4);
 c.save();c.translate(bounds.x,y);c.scale(s,s);
 // Chair and backlight
 glow(0,-61,119,'#6acbff65');
 path([-45,0,-49,-70,-41,-81,23,-81,33,-75,39,0],'#263b68',ink,3);
 path([-43,-1,-45,-68,-37,-76,19,-76,24,-70,28,-1],'#436996',null);
 // Shirt, collar and loose tie
 c.save();c.translate(-8+low*5,bob);
 path([-39,5,-34,-38,-25,-49,-5,-54,23,-48,32,-39,36,3],'#a0dfff',ink,3);
 path([-33,-40,-27,-46,-22,-9,23,1,-35,1],'#6188cf',null);
 path([-16,-52,3,-34,19,-49,7,-54],'#ffac72',ink);
 path([-20,-50,-15,-28,-1,-37,-14,-52,0,-37,15,-28,20,-48,15,-53,0,-37],'#f4fcff',ink);
 path([-5,-36,5,-36,3,-29,9,-2,-4,-1,-2,-29],'#fa3858',ink);
 // Face framed by dark hair and glasses
 c.save();c.translate(1,-73);c.rotate(-.07+low*.23+away*(reel?.24:-.2));
 oval(-25,7,9,10,ink);oval(-25,7,7,8,'#fa9b69');
 path([-24,-21,23,-21,29,-5,28,12,22,21,10,26,-8,24,-20,17,-23,8],'#ffb778',ink,3);
 path([-15,-19,20,-18,25,-2,24,12,17,20,5,22,-13,15],'#ffd695',null);
 path([-25,7,-32,-4,-31,-16,-40,-22,-27,-23,-34,-32,-17,-30,-16,-39,-3,-33,12,-39,9,-33,24,-35,33,-25,30,-15,23,-10,5,-13,-10,-10,-17,-14,-17,1],'#302245',ink,3);
 path([-26,-25,-15,-24,-10,-32,0,-26,20,-31,28,-26,17,-24,-1,-18,-15,-21],'#734378',null);
 line([-30,-10,-31,-16,-36,-20],'#54d4fa',2);
 // Frames and animated pupils
 line([-20,1,-12,0,24,1,29,0],ink,4);
 for(const x of [-7,16]){
  oval(x,1,12,13,ink);oval(x,1,10,10,'#f3fcff');
  if(hurt){
   const d=x<0?-1:1;
   line([x+5*d,-4,x-3*d,1,x+5*d,6],ink,2.4)
  }else if(rest||t%3.6<.11)line([x-6,3,x+5,3],ink,2);
  else if(boost&&!sip&&!reel)star(x,1,7,'#ffac10');
  else{
   const h=7-low*3;
   oval(x+(sip?1:3),2+low*2+away*3,4,h,ink);rect(x+2,-1+low*3,2,3,'white');
   if(low>.45)path([x-9,-3,x-5,-8,x+4,-8,x+9,-4,x+9,low*6-4,x-9,low*6-4],'#f09865',null)
  }
  line([x-7,-14+low*4,x+5,-16+low*5],ink,2)
 }
 if(away)path([-2,15,15,15,8,21,3,21],'#ff728b',ink,1.6);
 else if(hurt||rest||low>.72)line([-2,19,5,16,14,18],ink,2);
 else if(busy||kick>.2)oval(6,17,6,4,ink);
 else line([-1,15,4,18,11,17,15,14],ink,2);
 if(low>.54)path([-21,-12,-26,-4,-23,0,-18,-2],'#68ecff','#386093',1);
 c.restore();
 // Receiver, sleeve and hand at the ear
 if(away){
  const elbow=[-41-17*away,-16+12*away];
  line([-29,-35,...elbow],ink,21);
  line([-29,-35,...elbow],'#8dc6f6',16)
 }
 c.save();c.translate(-13*away,11*away);c.rotate(-.07*away);
 c.save();c.translate(-31,-65+(rest?18:0));c.rotate(-1.28);c.scale(.48,.53);receiver();c.restore();
 path([-35,-46,-49,-38,-52,-12,-43,-6,-34,-11,-25,-35],'#6c95d7',ink,3);
 path([-52,-22,-51,-53,-35,-55,-33,-19,-44,-14],'#ffc18a',ink,3);
 path([-54,-23,-33,-26,-30,-13,-48,-8,-55,-13],'#b8e4ff',ink,2);
 oval(-42,-57,12,12,ink);oval(-42,-57,10,10,'#ffb477');
 line([-37,-61,-32,-62,-30,-57,-35,-55,-31,-54,-33,-50],'#9c493f',1.6);
 c.restore();c.restore();
 // Desktop, handset base, cable and monitor
 rect(-W/s,0,2*W/s,25,'#635278');rect(-W/s,0,2*W/s,3,'#bdb9ec');
 rect(-W/s,23,2*W/s,5,'#2e234c');
 path([-103,12,-96,-9,-76,-11,-68,12],'#c32751',ink,2);
 rect(-98,6,26,3,'#f86554');line([-89,-7,-93,-24,-87,-32,-70,-28,-64,-36,-45-14*away,-36+bob+15*away],ink,2.4);
 for(let i=0;i<10;i++)oval(-87+i*2,-31+sin(i*2)*2,2,2,ink);
 path([-20,3,34,3,43,15,-24,15],'#223255',ink);
 for(let i=0;i<3;i++)for(let j=0;j<9;j++)rect(-17+j*6,5+i*3,4,2,'#80a2c3');
 // Free arm and collected items
 const handX=sip?7:reel?21:12+kick*9,handY=sip?-50+bob:reel?-35+bob+3*sin(7*t):3-kick*7;
 line([17,-34+bob,30,-13,handX,handY],ink,19);
 line([17,-34+bob,30,-13],'#ace5ff',14);line([30,-13,handX,handY],'#ffa56e',13);
 oval(handX,handY,9,9,ink);oval(handX,handY,7,7,'#ffca91');
 c.save();c.translate(sip?handX-7:-46,sip?handY-1:6);mug();c.restore();
 if(reel){c.save();c.translate(handX,handY-10);c.rotate(.15);token('reel');
  const offset=reduced?0:(t*26)%18;rect(-6,9-offset,12,2,'#fff');c.restore()}
 if(boss)bossVisit(t)
 path([59,-18,75,-18,69,7,84,11,47,11,57,6],'#4975ac',ink,2);
 path([37,-59,108,-68,103,-13,41,-10],'#223563',ink,3);
 path([42,-55,103,-63,99,-18,46,-15],'#375789',null);
 line([38,-58,43,-13,98,-16],'#7deaff',2);
 rect(47,-22,4,3,'#51ffb2');star(73,-39,8,'#84bae5');
 if(action==='pay'){
  c.save();c.translate(61,-88+(1-kick)*10);c.scale(1.45,1.45);token(action);c.restore()
 }
 if(hurt){
  c.save();c.translate(65,-85);c.rotate(-.16);
  path([-22,-14,23,-14,23,12,-7,12,-17,21,-15,12,-22,12],'#f43350',ink);
  for(const x of [-10,0,10]){rect(x-2,-9,4,10,'#fff');rect(x-2,4,4,3,'#fff')}
  c.restore()
 }
 if(boost||busy)for(let i=0;i<4;i++)star(-77+i*11,-79-i%2*14,3+sin(t*8+i),'#ffe96b');
 c.restore();drawLane(t)
}
function hoof(x,y,a){
 c.save();c.translate(x,y);c.rotate(a);
 path([-5,0,5,0,4,11,8,17,5,22,-4,22,-6,16,-3,10],'#9c1836',ink,2.4);
 rect(-6,15,14,7,ink);rect(-4,16,8,2,'#674375');c.restore()
}
function rider(t,lean,fly){
 c.save();c.translate(-8-78*fly,-13-88*fly+80*fly*fly);
 c.rotate(lean*.53+fly*4.2);
 const a=sin(t*9),b=cos(t*6);
 // Rolled sleeves, flying tie and ID badge
 path([-9,-4,-12,-25,-7,-32,7,-33,14,-24,11,-4],'#5cd8ff',ink,2.7);
 path([-6,-27,-1,-18,6,-29,10,-10,-3,-9],'#fff4d8',null);
 path([-2,-28,-14,-21,-25,-24+a*3,-39,-18+a*4,-47,-21+a*4,-39,-25+a*4,-25,-30+a*3,-15,-26],'#fc2854',ink,1.8);
 rect(-10,-8,22,6,'#593153');rect(3,-8,6,5,'#ffb934');
 // Back arm up
 line([-8,-27,-21,-36,-25-4*b,-49+a*4],ink,10);
 line([-8,-27,-21,-36,-25-4*b,-49+a*4],'#ff9b53',6);
 line([-10,-27,-17,-32],'#77d9ff',8);
 c.save();c.translate(-25-4*b,-50+a*4);c.rotate(-.5);
 path([-5,2,-5,-5,-1,-7,4,-7,6,-1,3,4,-3,4],'#ffbc64',ink,2);
 line([-2,-6,-2,-3],'#bd572d');line([1,-7,1,-4],'#bd572d');c.restore();
 // Big worried eyes
 c.save();c.translate(2,-45);c.rotate(-.08+sin(t*6)*.07);
 path([-15,-8,-7,-15,12,-14,18,-7,18,4,21,6,16,9,15,15,3,17,-9,12,-15,4],'#ffa44c',ink,2.6);
 path([-3,-8,15,-9,16,4,20,6,13,9,12,14,1,14,-4,7],'#ffd087',null);
 path([-14,5,-18,-3,-14,-13,-5,-16,11,-14,13,-8,3,-4,-5,-5,-8,4],'#59213e',ink,2.1);
 oval(-11,5,5,5,ink);oval(-11,5,3.5,3.5,'#ff9161');
 for(let i of [3,13]){oval(i,1,5.5,7,ink);oval(i,1,4,5.7,'#fffbea');oval(i+1,2,2,3.5,ink);rect(i,0,1.2,1.5,'white')}
 line([-2,-5,4,-8],ink,2.4);line([12,-7,17,-5],ink,2.4);
 oval(8,11,4,3.5,ink);rect(6,12,4,1.7,'#ff5961');
 // Stetson
 c.translate(0,-12);c.rotate(-.15);
 path([-19,2,-14,-16,-7,-19,2,-16,10,-20,17,-16,18,2],'#d66927',ink,2.8);
 path([-14,-14,-7,-17,2,-14,10,-18,15,-15,12,-10,-10,-8],'#ffbf3d',null);
 path([-17,-7,17,-9,19,0,-18,1],'#00dcca',ink,1.8);
 path([-29,-7,-19,-3,-4,-2,16,-5,27,-11,25,-1,18,2,6,4,-18,5,-27,1],'#ffaf31',ink,2.6);
 line([-25,-3,-18,1,3,0,19,-3],'#ffe370',2);
 star(2,-6,5,'#fff193');c.restore();
 line([10,-25,16,-13,23,-11],ink,9);line([10,-25,16,-13,23,-11],'#ff9e4b',5.5);
 line([9,-26,13,-20],'#fcfeff',8);
 oval(22,-12,5,5,ink);oval(22,-12,3,3,'#ffcc7c');
 // Legs in denim and pointed leather boots
 path([-9,-3,7,-4,12,2,3,11,-6,16,-13,11,-7,5],'#3151c0',ink,2.6);
 line([1,-1,6,2,-3,9],'#45bcff',3);
 c.save();c.translate(-7,12);c.rotate(.32*a);
 path([-7,-2,6,-1,3,9,10,12,10,16,-7,16,-9,12],'#8c3328',ink,2.6);
 rect(-6,0,10,3,'#ff9742');star(-8,12,4,'#ffe251');c.restore();c.restore()
}
function horns(){
 for(let side of [-1,1]){
  c.save();c.scale(side,1);
  path([10,-7,17,-18,25,-19,30,-25,31,-34,36,-24,34,-15,27,-9,19,-3],'#ffbd49',ink,2.5);
  path([15,-10,19,-16,26,-18,32,-27,31,-19,26,-14],'#fff6b8',null);
  path([19,0,27,-3,31,-1,25,6,17,6],'#ff4a42',ink,2);
  c.restore()
 }
}
function bull(t){
 const idle=state==='menu'||state==='mount',won=state==='win',thrown=state==='fall';
 const phase=t*(idle?5.4:9.6),buck=abs(sin(phase*.5)),force=idle?.55:1;
 const lean=state==='ride'?clamp((g.pos-g.target)*3,-1,1):idle?-.14:0;
 const turn=state==='ride'?(g.target-.5):0;
 const x=bounds.x+(turn*22+3*sin(phase*.5))*scale;
 const fly=thrown?clamp(g.fx*1.6,0,1):0;
 const k=scale;
 const base=ground-43*k;
 const hop=force*17*buck;
 const u=sin(phase),angle=-.12+force*.23*u;
 for(let i=0;i<18;i++){
  const n=(t*1.6+i*.387)%1,side=i%2?1:-1;
  oval(x+(37+56*n)*side*k,ground-(sin(n*PI)*13+i%4)*k,k*(4+5*n),k*(2+n),'#ffd46a85')
 }
 oval(x,ground,65*k,7*k,'#500b3d75');oval(x,ground,44*k,4*k,'#681142a0');
 c.save();c.translate(x,base-hop*k);c.scale(k,k);c.rotate(angle);
 // Coiled tail, strain relief and jack
 let cable=[];
 for(let i=0;i<=70;i++){
  const p=i/70;
  cable.push(-49-30*p+3*cos(p*53),8-40*p+10*sin(p*4+t*6)+3*sin(p*53))
 }
 line(cable,ink,3);line(cable,'#7c65a5',1);
 c.save();c.translate(...cable.slice(-2));c.rotate(-.36);rect(-4,-9,8,10,ink);rect(-2,-13,4,6,'#ffcf68');c.restore();
 for(let side of [-1,1]){
  hoof(side*44,18,-.34+side*.65*u);
  hoof(side*56,19,.25+side*(.4+.7*sin(phase+.9)))
 }
 receiver();
 line([16,-18,20,-7,35,3,51,2],'#291338',5);
 line([16,-18,20,-7,35,3,51,2],'#ffcb57',2.4);
 rider(t,-angle-.18*u+lean,fly);
 c.translate(54,-5);c.rotate(.09*cos(phase));
 horns();
 path([-20,-11,-10,-17,10,-16,21,-8,20,12,11,21,-13,20,-21,10],'#c21636',ink,2.5);
 path([-17,-10,-9,-14,8,-14,18,-7,18,7,-17,4],'#ff4031',null);
 for(let d of [-1,1]){
  c.save();c.scale(d,1);
  path([2,0,16,-6,16,4,11,7,4,6],'#fff5b4',ink,1.8);rect(6,0,4,6,ink);
  line([2,-1,16,-7],ink,3.5);
  c.restore()
 }
 oval(1,14,17,10,ink);oval(1,14,15,8,'#ff8d65');oval(-6,13,3,3.6,'#601039');oval(8,13,3,3.6,'#601039');
 c.strokeStyle='#ffda47';c.lineWidth=3;c.beginPath();c.arc(1,19,5,0,PI*1.99);c.stroke();
 if(!idle&&u>.55){for(let d of [-1,1])for(let i=0;i<3;i++)oval(1+d*(10+i*5),17+i*3,2+i,2+i,'#fff8dfbb')}
 c.restore();
 if(!reduced){
  for(const [a,b,v] of dots.slice(0,30)){
   const h=(b+t*v)%H;
   if(h>bounds.y&&h<ground&&abs(a-x)>55*k)star(a,h,1.7+1.15*sin(t*4+a),'#fffa8c')
  }
  if(won)for(const [a,b,v] of dots){
   const h=(b+t*v*4)%H;
   rect(a+6*sin(h*.1),h,2,4,['#ff3079','#32ffec','#ffcf33','#fef1ff'][a%4])
  }
 }
}
function paint(ms){
 const t=reduced?.26:ms/1000;
 c.drawImage(bg,0,0);
 if(winter)desk(t);else if(state==='menu'||state==='pause'&&oldState==='menu')bull(t);else front(t);
 if(!reduced&&flash>0)rect(0,0,W,H,'rgba(255,250,195,'+flash+')')
}

// In the ring the camera faces the animal. Each leg, the reins, the
// rider's torso and the head move on different pivots.
function cowboy(t,lean,flight,u){
 c.save();c.translate(-94*flight,-16-80*flight+83*flight*flight);
 c.rotate(lean+flight*5.2);
 for(let d of [-1,1]){
  c.save();c.scale(d,1);
  line([3,-2,21,0,31,16,30,27],ink,14);
  line([3,-2,21,0,31,16,30,27],'#2456b8',9);
  line([14,-4,23,-2,29,9],'#60bdff',3);
  path([23,17,36,13,39,23,48,25,48,31,36,34,26,32],'#973827',ink,3);
  line([25,20,36,17],'#ffa238',3);
  star(31,26,4,'#ffe57b');c.restore()
 }
 path([-15,-29,-10,-34,11,-34,17,-28,11,0,-12,0],'#47c6fe',ink,3);
 path([-11,-29,12,-29,7,-6,-2,-4,-10,-14],'#e8ffff',null);
 rect(-13,-6,26,6,'#52233b');rect(-4,-6,8,6,'#ffb029');rect(-2,-5,4,3,'#fff37c');
 const v=sin(t*12);
 path([-3,-29,2,-29,-3,-21,-19,-16+u*4,-36,-23+v*6,-42,-19+v*6,-38,-14+v*6,-21,-9+u*4,-2,-15],'#ff2343',ink,1.8);
 line([-13,-26,-23,-34,-31+4*u,-48+7*v],ink,11);
 line([-13,-26,-23,-34,-31+4*u,-48+7*v],'#ff9b50',6);
 line([-13,-26,-21,-32],'#8efaff',9);
 c.save();c.translate(-31+4*u,-49+7*v);c.rotate(-.43);
 path([-5,5,-7,-4,-4,-7,4,-7,7,-1,4,5],'#ffc376',ink,2.4);
 for(let i=-3;i<5;i+=3)rect(i,-6,1,4,'#b6553d');
 c.restore();
 line([12,-25,21,-16,11,-7],ink,12);
 line([12,-25,21,-16,11,-7],'#fc9e53',7);line([13,-25,18,-20],'#84e8ff',9);
 oval(9,-9,7,6,ink);oval(9,-9,5,4,'#ffd174');
 c.translate(0,-48);c.rotate(-.08+sin(t*8)*.04-lean*.24);
 for(let d of [-1,1]){
  oval(d*18,3,6,7,ink);oval(d*18,3,4,4,'#fd9857')
 }
 path([-18,-10,-13,-18,14,-18,19,-6,17,9,10,17,-10,17,-17,9],'#f2854d',ink,3);
 path([-13,-9,13,-12,16,4,9,12,-7,14,-13,7],'#ffcf86',null);
 for(const d of [-1,1]){
  oval(d*8,0,8.5,9,ink);oval(d*8,0,6.6,7.3,'#fffbed');
  oval(d*7-lean*3,1,2.9,4.4,ink);rect(d*7-lean*3-2,-2,2,2,'white');
  line([d*3,-11,d*11,-9],ink,2.3)
 }
 oval(0,11,5,4,ink);rect(-3,12,6,2,'#ff5276');
 c.translate(0,-12-2*abs(u));c.rotate(-.11+u*.14);
 path([-20,-1,-15,-17,-9,-20,1,-17,13,-21,18,-17,21,1],'#e77420',ink,2.8);
 path([-14,-14,-8,-17,1,-15,12,-19,16,-14,12,-9,-15,-8],'#ffbe34',null);
 path([-19,-7,19,-9,21,0,-20,2],'#20dccf',ink,2);
 path([-32,-8,-19,-3,1,-2,20,-5,31,-11,28,-1,18,4,0,5,-22,4,-30,-1],'#ffb32a',ink,2.5);
 line([-28,-4,-17,1,1,2,19,-1,28,-5],'#ffe978',2);
 star(0,-5,5,'#fff4a8');
 c.restore()
}
function front(t){
 const idle=state==='mount',win=state==='win',fall=state==='fall';
 const live=state==='ride',motion=live&&!reduced;
 const xdir=live?g.target-.5:0;
 const wind=motion?g.windup*Math.sign(g.to-g.from):0;
 const thrust=motion?g.thrust:0;
 const phase=t*(idle?6:11);
 const u=sin(phase),stride=abs(cos(phase*.5));
 const lean=live?clamp((g.pos-g.target)*1.6,-.62,.62):0;
 const k=scale*(.95+.10*thrust),x=bounds.x+k*(xdir*46+wind*5);
 const y=ground-k*(46+9*stride+thrust*6);
 const tilt=xdir*.52+u*(idle?.055:.12)-wind*.13;
 const fly=fall?clamp(g.fx*1.35,0,1):0;
 if(!reduced){
  for(let i=0;i<20;i++){
   const a=(i*.39+t*(1.55+thrust))%1;
   oval(x+(i%2?-1:1)*k*(23+53*a),ground-(6+10*thrust)*k*sin(a*PI),k*(2+5*a),k*(2+a),'#ffe885b0')
  }
  if(thrust>.38)for(let i=0;i<20;i++){
   const a=i/20*PI*2,r=62+((i*37+t*165)%38);
   line([x+k*r*cos(a),y+k*r*.67*sin(a),x+k*(r+15)*cos(a),y+k*(r+15)*.67*sin(a)],'#fff7ba9c',1.8)
  }
 }
 oval(x,ground,46*k,7*k,'#530d39aa');oval(x,ground,30*k,4*k,'#561433b0');
 c.save();c.translate(x,y);c.scale(k,k);c.rotate(tilt);
 // The tail trails the turn.
 const tail=[];
 for(let i=0;i<=60;i++)tail.push(26+i*.85+3*cos(i*.84),-7-i*.78+7*sin(i*.055+t*7)+3*sin(i*.84));
 line(tail,ink,3.8);line(tail,'#9363ae',1.4);
 const tip=tail.slice(-2);rect(tip[0]-3,tip[1]-7,7,10,ink);rect(tip[0]-1,tip[1]-11,3,6,'#ffcf43');
 for(let d of [-1,1]){
  hoof(d*16,17-d*u*6,d*.2+u*.2);
  hoof(d*29,17+d*u*5,d*-.18-u*.26)
 }
 oval(0,3,38,27,ink);oval(0,2,34,25,'#9b143a');
 c.save();c.scale(.93,.88);receiver();c.restore();
 for(const d of [-1,1]){
  oval(49*d,14,12,8,ink);oval(49*d,13,10,6,'#ff8662');
  for(let i=-1;i<=1;i++)for(let j of [-2,2])oval(49*d+5*i,13+j,1.4,1.3,ink)
 }
 cowboy(t,lean-tilt*.38,fly,u);
 c.translate(8*xdir,7+2*u+wind*2);c.rotate(-tilt*.5+wind*.28);c.scale(1.16+thrust*.15,1.16+thrust*.15);
 horns();
 path([-22,-9,-12,-18,11,-18,22,-9,21,9,11,21,-12,21,-21,9],'#b5173b',ink,2.8);
 path([-19,-9,-10,-16,10,-16,19,-8,14,6,-14,6],'#ff4139',null);
 line([-10,-13,0,-14,8,-13],'#ff9165',2);
 for(let d of [-1,1]){
  c.save();c.scale(d,1);
  path([2,0,16,-6,16,4,11,7,4,6],thrust>.6?'#ffcd19':'#fff7b5',ink,1.8);
  rect(6,0,4,6,ink);line([2,-1,17,-7],ink,3.4);c.restore();
  if(!reduced&&thrust>.4)for(let i=0;i<4;i++)oval(d*(10+i*5),16+i*3,2+i,2+i,'#fff9d6cb')
 }
 oval(0,14,17,10,ink);oval(0,14,15,8,'#ff9061');oval(-7,13,3,4,'#611239');oval(7,13,3,4,'#611239');
 c.strokeStyle='#ffde48';c.lineWidth=3;c.beginPath();c.arc(0,19,5,0,PI*1.99);c.stroke();
 c.restore();
 if(!reduced&&win)for(const [a,b,v] of dots)rect(a+6*sin(b+t*5),(b+t*v*4)%H,2,4,['#ff3079','#32ffec','#ffcf33','#fef1ff'][a%4])
}
