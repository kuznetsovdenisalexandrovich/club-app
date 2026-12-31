'use strict';
const cx=field.getContext('2d'),ink='#1a251e',paper='#e0e5cc',red='#b5351c',mint='#367453',gold='#ecaa15';
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const shapes=new Map();
function path(d,fill=ink,line='',width=3){
 if(!shapes.has(d))shapes.set(d,new Path2D(d));
 const p=shapes.get(d);
 if(fill){cx.fillStyle=fill;cx.fill(p)}
 if(line){cx.strokeStyle=line;cx.lineWidth=width;cx.stroke(p)}
}
function draw(d,color=ink,w=3){path(d,'',color,w)}
function oval(x,y,a,b,c=ink,edge='',w=3){
 cx.beginPath();cx.ellipse(x,y,a,b,0,0,2*Math.PI);cx.fillStyle=c;cx.fill();
 if(edge){cx.lineWidth=w;cx.strokeStyle=edge;cx.stroke()}
}
function rect(x,y,w,h,c){cx.fillStyle=c;cx.fillRect(x,y,w,h)}
function label(str,x,y,size,color=ink,align='center',limit=720,weight=800){
 cx.textAlign=align;cx.font=weight+' '+size+'px Arial, sans-serif';cx.fillStyle=color;
 cx.fillText(str,x,y,limit)
}
function local(x,y,sx,sy,paint){
 cx.save();cx.translate(x,y);cx.scale(sx,sy);paint();cx.restore()
}
// The screen print stays fixed while the LCD segments change.
function landscape(){
 for(let side of [0,1])local(side*720,0,side?-1:1,1,()=>{
  cx.save();cx.globalAlpha=.52;
  path('M0 371V344H61V323H88V355H103V315H126V327H143V366H157V341H183V374H205V390H0Z','#82947b');
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)rect(108+i*6,331+j*9,3,5,paper);
  draw('M198 390H1M1 377H91 M140 384H162',mint,4);cx.restore();
  path('M0 369V315Q8 303 18 315C15 296 45 293 48 314Q72 296 80 325Q105 311 111 341Q139 336 145 355Q162 350 166 362Q122 365 78 360Q52 370 0 369Z',mint);
  draw('M0 371L25 374 46 369M103 378L122 375 152 378M148 395L158 391 165 394 175 391',mint,4);

  for(let bottom of [0,1])local(0,bottom*110,1,1,()=>{
   path('M0 143H69L202 207L199 213L66 151H0Z',red);
   draw('M90 160V192M121 174V188M91 183L108 169',red,5);
   draw('M0 137H63L144 175',red,2);
  })
 })
}
function hen(peck){
 // Hens clock in at the four checkout counters.
 path('M34 8C27 3 33 -6 39 -2Q43 -14 48 -3Q58 -10 57 1L51 11 M48 24Q52 40 60 28L55 21Z',red,ink,2.4);
 path('M4 20Q-2 7 11 14L21 23Q35 21 32 11C34 -3 56 1 55 15Q57 44 31 44C17 45 9 40 7 31L1 27L9 26Z',paper,ink,4);
 path('M22 30C41 12 41 35 27 37Q22 38 16 32L25 32',ink);
 oval(47,12,3,3);
 path(peck?'M54 15L67 14L57 20L65 26L54 23Z':'M54 14L67 20L54 22Z','#c78b1c',ink,2);
 draw('M24 45L21 50H28M38 44L36 50H44',ink,3)
}
function wolf(low,happy,sad,blink){
 // Facing left. Separate poses keep the paw on the lip of the basket.
 path('M397 274Q420 291 444 270L442 256L451 259L469 232Q486 277 448 305Q414 325 387 305Z',ink);
 path('M470 241Q479 259 468 277L462 267L452 276L452 265L446 265L453 261Z',paper);
 path('M344 274L391 271L412 328L442 348Q454 367 434 370H400L394 352L370 324L356 324L331 349L335 370H272Q268 348 305 347L328 297Z',ink);
 path('M298 345L316 352L329 351L326 363H281Q281 354 298 345M404 348L416 353L434 349Q448 357 438 362H405Z',paper);
 draw('M297 346L300 354M306 347L309 355M420 350L421 358M430 350L431 355',ink,3);
 draw('M338 309L321 332M392 294L405 325',paper,3);
 path('M373 213Q414 247 407 286Q367 301 320 284Q326 234 347 214Z',paper,ink,5);
 path('M352 230L342 243L329 264L337 281L352 273L354 246L361 236Z',red,ink,3);
 path('M339 214L330 228L342 243L350 231L364 247L380 222Z',paper,ink,3.5);
 draw('M322 289Q356 304 406 290',ink,6);
 path('M344 292H361V304H344Z',paper,ink,3);
 // Swept ears, cheek ruff, and a long upturned nose.
 path('M319 162L299 111Q323 114 346 144L370 150Z',ink);
 path('M315 122L336 145L322 149Z',paper);
 path('M308 179Q308 141 345 138L338 127L359 133L355 120L376 138Q391 112 419 109L399 162Q415 169 426 166L416 185L431 189L403 201L412 209Q388 216 367 227Q326 228 303 207L266 174Z',ink);
 path('M381 146Q392 126 411 118L398 158Z','#a2ad96');
 path('M311 177Q313 145 329 156L334 163Q357 142 359 171L356 181L366 189L382 183L376 194L393 194Q366 222 343 219Q311 216 273 177Q300 191 311 177Z',paper);
 if(blink)draw('M314 174L325 172M334 174L347 172',ink,4);
 else{
  oval(319,171,4.2,8);oval(340,170,5,8.5);
  oval(320,168,1.9,2,paper);oval(341,167,2,2,paper)
 }
 draw('M311 151L326 155M330 155Q343 145 352 148',ink,5);
 path('M283 173Q276 159 257 167Q247 176 270 190Q281 188 283 173');
 oval(266,170,5,2.5,paper);
 oval(297,188,1.8,1.8);oval(306,190,1.8,1.8);oval(301,195,1.8,1.8);
 if(sad)oval(332,202,9,10);
 else{
  path(happy?'M308 197Q336 198 359 184Q339 232 308 197':'M306 197Q342 197 360 184Q347 216 321 204Z');
  path('M336 193L346 190L342 199Z',paper);
  if(happy)path('M327 208Q342 198 346 204Q338 213 327 208',red)
 }
 // Headset and boom mic.
 draw('M352 136Q384 123 388 177',paper,9);draw('M350 135Q384 122 389 176',ink,4);
 oval(388,174,17,21,ink,paper,4);oval(388,174,9,13,red);oval(388,174,4,8);
 draw('M390 188Q393 219 355 218',ink,5);oval(355,217,9,6,ink,paper,2);
 const by=low?318:208;
 path(low?'M386 235Q379 254 358 285L282 315L288 335L382 315Q425 268 404 245':'M395 239L363 250Q323 255 280 224L268 241Q335 291 394 268Q429 256 395 239',ink,ink,4);
 path(low?'M390 231Q419 239 401 283L369 265Q365 248 390 231Z':'M392 233Q414 246 399 268L365 275L363 247Z',paper,ink,4);
 local(0,by,1,1,()=>{
  path('M197 8L205 49Q233 58 266 49L274 9Z','#ab8150',ink,4);
  draw('M208 32H264M218 12L222 43M251 12L247 44',ink,3);
  path('M192 4H278V16H192Z',paper,ink,4);
  path('M210 19H262V45H210Z',ink);
  label('CRM',236,39,19,paper);
  path('M270 21Q264 8 274 5Q283 2 290 15L298 26L286 37L268 33Q259 27 270 21Z',paper,ink,4);
  draw('M270 21L277 24M274 14L281 18',ink,2.5)
 })
}
function egg(type,rot,alpha=1){
 cx.save();cx.rotate(rot);cx.globalAlpha=alpha;
 const refund=type==='refund',special=type==='gold',life=type==='life';
 path('M0 -18C-12 -18 -21 3 -12 13Q0 24 12 13C21 3 12 -18 0 -18Z',refund?'#d73618':life?mint:special?gold:'#f8f6dd',refund?'#8f2716':ink,3.5);
 if(refund)draw('M-6 -5L6 7M-6 7L6 -5','#fffced',4.5);
 else if(life)draw('M0 -7V9M-8 1H8','#fffced',4.4);
 else if(special)path('M0 -11L3 -3L11 -2L5 3L7 11L0 6L-7 11L-5 3L-11 -2L-3 -3Z',ink);
 else draw('M-8 1Q-7 -5 -4 -7','#747f70',2.8);
 cx.restore()
}
const digitBars=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
function digits(v){
 const str=String(v).padStart(6,'0');
 local(360-str.length*16,15,1,1,()=>{
  cx.transform(1,0,-.08,1,0,0);
  for(const n of str){
   let i=0;
   for(const [x,y,a] of [[4,0,0],[27,3,1],[27,28,1],[4,50,0],[1,28,1],[1,3,1],[4,25,0]]){
    local(x,y,1,1,()=>{
     if(a)cx.rotate(Math.PI/2);
     path('M0 0L3 -2.6H17L20 0L17 2.6H3Z',digitBars[+n].includes('abcdefg'[i++])?ink:'#13261915')
    })
   }
   cx.translate(32,0)
  }
 })
}
const backdrop=document.createElement('canvas');
backdrop.width=field.width;backdrop.height=field.height;
function prepare(){
 cx.scale(2,2);cx.lineCap='round';cx.lineJoin='round';
 landscape();
 backdrop.getContext('2d').drawImage(field,0,0)
}
prepare();
function scene(t){
 const menu=state==='menu',now=menu?t:g.time;
 cx.clearRect(0,0,720,420);
 cx.drawImage(backdrop,0,0,720,420);
 for(let i=0;i<4;i++){
  const right=i%2,low=i>1;
  local(right?708:12,91+110*low,right?-1:1,1,()=>hen(!lowMotion&&((now+i*.7)%3<.3)));
  if(menu){
   const f=lowMotion?.4:(Math.floor(now*2+i*2)%6)/6;
   const x=95+f*125;
   local(right?720-x:x,142+low*110+f*55,1,1,()=>egg(['gold','plain','plain','refund'][i],(right?-1:1)*f*4));
  }
 }
 const pos=menu?preview:g.pos;
 const right=pos%2;
 local(right?720:0,0,right?-1:1,1,()=>{
  if(menu){cx.translate(360,122);cx.scale(.77,.77);cx.translate(-360,-109)}
  wolf(pos>=2,menu||now<g.happy, !menu&&now<g.pain,!lowMotion&&now%3.8>3.64);
  if(right){local(236, (pos>=2?318:208)+32,-1,1,()=>{rect(-25,-13,50,26,ink);label('CRM',0,7,19,paper)})}
 });
 if(menu)return;
 digits(g.gross);
 label('ДЕНЬ '+(g.day+1)+' / 5',27,37,23,ink,'left');
 label(days[g.day],27,65,21,ink,'left',202);
 label('ВЫРУЧКА, ₽',360,92,18);
 for(let i=0;i<3;i++)local(580+i*42,40,1.35,1.35,()=>{
  path('M0 -6C-13 -21 -24 -2 0 12C24 -2 13 -21 0 -6',i<g.lives?ink:'#17251922')
 });
 rect(554,64,126,6,'#1b281b2b');rect(554,64,126*g.next/g.list.length,6,mint);
 for(let i=g.next;i<g.list.length;i++){
  const e=g.list[i],f=1-(e.at-now)/g.travel;
  if(f<0)break;
  const step=Math.floor(f*10)/10;
  const x=82+151*step,y=139+(e.lane>=2?110:0)+70*step;
  local(e.lane%2?720-x:x,y,1,1,()=>egg(e.kind,(e.lane%2?-1:1)*step*(e.kind==='life'||e.kind==='refund'?0:5.7)));
 }
 if(now<g.flash){
  const x=g.last%2?487:233,y=g.last>1?318:208;
  const dy=lowMotion?0:(now+0.58-g.flash)*20;
  local(g.last%2?555:165,y-87-dy,1,1,()=>{
   rect(-48,-24,96,34,paper);label(g.points,0,1,23,g.lastLoss?red:mint,'center',92)
  });
  if(g.miss)local(x,378,1,1,()=>{
   oval(0,0,32,8,paper,ink);oval(3,-2,11,7,gold,ink,2);
   draw('M-28 -10L-35 -19M29 -13L35 -23M-14 -14L-17 -28')
  })
 }
 let hint=g.tutorial?'Нажми слева вверху':g.noteUntil>now?g.note:
   g.combo>=5?'Серия оплат × '+g.combo:'Запуск № '+g.round;
 label(hint,360,403,23,g.noteUntil>now&&g.bad?red:ink,'center',324);
}
