'use strict';
// World coordinates are in floor tiles. All agents navigate the very same map.
const Office=(()=>{
 const tau=2*Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function rng(seed){const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};next.state=()=>seed;return next}
 const names=['Маленький стартап','Опенспейс','Корпоратив','Бизнес-центр','Внезапный аудит','31 декабря','Корпорация «Срочно»'];
 const roles=[
  ['HR','Запишем кружочек для канала?','Давай обнимемся всей командой!'],
  ['Коллега','Слушай, такая история вчера была…','Скинь пароль от вайфая!'],
  ['Бухгалтер','Где отчёт за октябрь?','А где оригинал чека?'],
  ['Маркетолог','А где наши лиды?','Подпишись на наш канал!'],
  ['Стажёр','А можно я с тобой?','Ты мне только покажи, я запишу!'],
  ['РОП','Ну что там по цифрам?','Созвон на пять минут?'],
  ['Уборщица','Куда по мытому?!','Ноги подними!'],
  ['Аудитор','Предъявите пропуск!','А что это у вас в руках?']
 ];
 const gifts=[
  ['Кофе','Скорость +50%'],['Наушники','Тебя не отвлекают'],['Пицца','Все идут на запах'],
  ['Сообщение от жены','Скорость ×2'],['Больничный','Защита от одной встречи'],['Клиент звонит','Даже РОП не тронет']
 ];
 const jobs={printer:['Забери договор','Принтер','Печатать'],boss:['Найди директора','Директор','Подписать'],
 home:['Отправь договор','Твой стол','Отправить'],legal:['Завизируй договор','Юрист','Виза'],money:['Согласуй оплату','Бухгалтерия','Одобрить'],
 lift:['Поднимись на лифте','Лифт','В лифт']};
 function point(x,y){return {x:x+.5,y:y+.5}}
 function route(map,a,b){
  const {w,h,grid}=map,n=w*h,start=(a.y|0)*w+(a.x|0),goal=(b.y|0)*w+(b.x|0);
  if(start===goal)return [];
  const prev=new Int16Array(n),queue=new Int16Array(n);
  let head=0,end=1;queue[0]=start;prev[start]=-1;
  while(head<end){
   const t=queue[head++];
   for(const k of [t-1,t+1,t-w,t+w]){
    if(prev[k]||grid[k])continue;
    prev[k]=t;
    if(k===goal){
     const result=[];for(let j=goal;j!==start;j=prev[j])result.push(point(j%w,(j/w)|0));
     return result.reverse()
    }
    queue[end++]=k
   }
  }
  return []
 }
 function solid(m,x,y){
  return x<0||y<0||x>=m.w||y>=m.h||!!m.grid[Math.floor(y)*m.w+Math.floor(x)]
 }
 // Grid traversal for both visibility and the rays used to paint it.
 function ray(m,o,angle,limit){
  const dx=Math.cos(angle),dy=Math.sin(angle),sx=dx<0?-1:1,sy=dy<0?-1:1;
  let x=o.x|0,y=o.y|0;
  let ax=Math.abs(1/dx),ay=Math.abs(1/dy),tx=(sx>0?x+1-o.x:o.x-x)*ax,ty=(sy>0?y+1-o.y:o.y-y)*ay;
  for(;;){
   let d;
   if(tx<ty){d=tx;tx+=ax;x+=sx}else{d=ty;ty+=ay;y+=sy}
   if(d>=limit)return limit;
   if(m.grid[y*m.w+x])return d
  }
 }
 function sight(m,a,b){
  const d=dist(a,b);return ray(m,a,Math.atan2(b.y-a.y,b.x-a.x),d)>=d-.001
 }
 function move(m,p,vx,vy){
  const clear=(x,y)=>!solid(m,x-.21,y-.21)&&!solid(m,x+.21,y-.21)&&!solid(m,x-.21,y+.21)&&!solid(m,x+.21,y+.21);
  const x=p.x,y=p.y;
  if(clear(x+vx,y))p.x+=vx;
  if(clear(p.x,y+vy))p.y+=vy;
  const d=Math.hypot(p.x-x,p.y-y);
  if(d>.0001){p.walk+=d;p.face=Math.atan2(vy,vx);p.moving=true}
  else p.moving=false;
  return d
 }
 function walkTo(m,p,v,s){
  const d=dist(p,v);
  if(d<.045)return true;
  const f=Math.min(1,s/d);
  return move(m,p,(v.x-p.x)*f,(v.y-p.y)*f)>=d-.03
 }
 function makeMap(num,floor,seed){
  const style=(num-1)%7,rand=rng(seed),pick=a=>a[Math.floor(rand()*a.length)];
  const w=num===1?22:24+2*Math.min(3,Math.floor(num/3)),h=num===1?13:15+(num>5?1:0);
  const grid=Array(w*h).fill(''),m={w,h,grid,style,floor,seed,hide:[],stations:{},free:[]};
  const set=(x,y,v)=>{grid[y*w+x]=v};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!x||!y||x===w-1||y===h-1)set(x,y,'wall');
  // Keep the outside loop and every cross aisle open, including the lifts.
  const stations=m.stations,station=(k,x,y)=>{stations[k]=point(x,y);set(x,y-1,k)};
  const flip=num>1&&(floor===1||num%2===0),X=x=>flip?w-1-x:x;
  m.spawn=point(X(2),h-2);station('home',X(3),h-2);station('printer',X(num===1?5:6),2);
  station('lift',X(w-3),floor?h-2:2);
  station('legal',X(Math.floor(w*.5)),2);
  station('money',X(w-7),style===6?2:h-2);
  const room=(x,y,v)=>{set(x,y,v);m.hide.push({...point(x,y+1),type:v})};
  room(X(2),1,'wc');room(X(w-5),1,'closet');
  set(X(1),1,'palm');set(X(w-2),1,'palm');set(X(w-2),h-3,'palm');
  for(let x=8;x<w-7;x+=4)if(!grid[w+x])set(x,1,pick(['palm','water','shelf']));
  for(let x=5;x<w-9;x+=5)set(X(x),h-3,pick(['water','palm','shelf']));
  // Islands vary in depth and orientation. The passages between them stay connected.
  for(let y=4;y<h-4;y+=4){
   for(let x=3;x<w-3;x+=5){
    const len=Math.min(w-2-x,2+(rand()>.42?1:0)),type=style===0?0:Math.floor(rand()*5);
    for(let i=0;i<len;i++){
     if(type===1||type===4)set(x+i,y,'glass');
     else set(x+i,y,['desk','files','desk'][i])
    }
    const side=rand()<.5?x:x+len-1;
    if(type===2||type===1)set(side,y+1,'glass');
    if(type===3&&y+2<h-3)room(side,y+1,'closet');
    if(!type&&x+len<w-2)set(x+len,y,rand()>.4?'palm':'water')
   }
  }
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)if(!grid[y*w+x])m.free.push(point(x,y));
  m.bossStart=point(X(w-4),3);
  m.exits=[point(X(w-2),h-4),point(X(w-3),2),point(X(Math.floor(w*.65)),h-2)];
  return m
 }
 function actor(pos,role){return {...pos,role,walk:0,face:Math.PI/2,moving:false,watch:0,wait:0,path:[],rest:0,wet:0}}
 function create(num=1,seed=num*10727){
  const style=(num-1)%7,two=style===3||style===6,rand=rng(seed+19);
  const g={num,seed,name:names[style],style,two,rand,t:0,remaining:60,phase:'play',step:0,floor:0,
   tasks:['printer',...(style===6?['legal','money']:style===4?['legal']:[]),'boss','home'],
   p:null,stamina:1,phone:0,cool:0,protect:0,safe:0,boost:0,double:0,lure:0,
   masked:0,follow:0,slow:0,alert:0,hits:0,snacks:0,hidden:null,action:null,toast:null,
   events:[],worlds:[],trail:[],navClock:0,route:[],walkGoal:null,auto:false,stepNoise:0,printing:0,fx:[],lock:0};
  g.worlds.push(world(g,0));if(two)g.worlds.push(world(g,1));
  g.map=g.worlds[0];g.p=actor(g.map.spawn,-1);
  guide(g);return g
 }
 function world(g,floor){
  const m=makeMap(g.num,floor,g.seed+floor*487),r=g.rand;
  const pick=()=>m.free[Math.floor(r()*m.free.length)];
  m.boss=actor(m.bossStart,-2);m.boss.wait=5;m.boss.turn=0;
  m.crowd=[];m.wet=[];m.items=[];
  const total=Math.min(14,3+g.num+Math.floor(g.num/4));
  for(let i=0;i<total;i++){
   const role=([0,1,2,3,4,5,6,7,0,3,1,5,2,4])[i];
   let at;
   for(let j=0;j<90;j++){
    at=pick();
    if(dist(at,m.stations.home)>6&&dist(at,m.stations.lift)>2&&m.crowd.every(a=>dist(at,a)>3.4))break
   }
   if(g.num===1&&i===0)at=point(7,7);
   const a=actor(at,role);a.face=r()*tau;a.wait=r()*1.7;a.speed=(.84+r()*.4+Math.min(.62,g.num*.06))*(g.style===2?1.18:1);
   if(g.num===1&&i===0){a.face=2.9;a.wait=1.6}
   a.radius=3.65+Math.min(1.65,g.num*.27)+(role===5?.6:0);
   a.spread=(role===7?.74:.53)+(g.style===2?.18:0);m.crowd.push(a)
  }
  for(let i=0;i<6;i++){
   let at;
   for(let j=0;j<90;j++){
    at=i===0&&g.num===1?point(2,7):pick();
    if(Object.values(m.stations).every(a=>dist(at,a)>1.65)&&m.items.every(a=>dist(at,a)>3))break
   }
   m.items.push({...at,kind:i})
  }
  return m
 }
 function target(g){
  let key=g.tasks[g.step]||'home';
  if(g.two&&Number(key==='boss')!==g.floor)key='lift';
  const at=key==='boss'?g.map.boss:g.map.stations[key],j=jobs[key];
  return {key,at,desc:key==='lift'&&g.floor?'Вернись на свой этаж':j[0],name:j[1],verb:j[2]}
 }
 function guide(g){
  const t=target(g);g.trail=route(g.map,g.p,t.at);g.navClock=.22;
  if(g.auto&&g.walkGoal==='task')g.route=g.trail.slice()
 }
 function near(g,t=target(g)){
  const range=dist(t.at,g.p);
  if(t.key!=='boss')return range<1.04&&sight(g.map,g.p,t.at);
  if(range>=2.5||!sight(g.map,g.p,t.at))return false;
  return range<1.5||g.t<(g.signUntil||0)
 }
 function shelter(g){return g.map.hide.find(z=>dist(z,g.p)<.97&&sight(g.map,g.p,z))}
 function tell(g,txt,type='info',duration=1.65){g.toast={txt,type,left:duration}}
 function event(g,type){g.events.push(type)}
 function cancelPath(g){g.auto=false;g.route=[];g.walkGoal=null}
 function go(g,x,y,goal=false){
  if(g.phase!=='play'||g.lock||g.action)return;
  if(g.hidden){g.hidden=null;g.safe=.7}
  const t=target(g),p=g.p;
  let v={x,y};
  if(goal||dist(v,t.at)<1.25){v=t.at;goal=true}
  else if(solid(g.map,x,y))v=g.map.free.reduce((a,b)=>dist(v,a)<dist(v,b)?a:b);
  g.auto=true;g.walkGoal=goal?'task':v;g.route=route(g.map,p,v);
  if(!g.route.length&&!goal)cancelPath(g)
 }
 function use(g){
  if(g.phase!=='play'||g.lock||g.action)return;
  cancelPath(g);
  if(g.hidden){g.hidden=null;g.safe=.7;event(g,'pop');return}
  const t=target(g);
  if(near(g,t)){
   const length=({printer:1.75,boss:.95,lift:.8,home:1.35})[t.key]||1.1;
   g.action={key:t.key,time:length,length};g.p.moving=false;event(g,t.key==='printer'?'print':'click');return
  }
  const hide=shelter(g);
  if(hide){g.hidden=hide;g.p.moving=false;tell(g,hide.type==='wc'?'Тихо. Только бы не РОП…':'В шкафу тебя не видно');event(g,'pop');return}
  go(g,t.at.x,t.at.y,true)
 }
 function phone(g){
  if(g.phase!=='play'||g.lock||g.action||g.hidden)return;
  if(g.cool>0){tell(g,'Звонок через '+Math.ceil(g.cool)+' с');return}
  g.phone=3.5;g.cool=10;g.follow=0;event(g,'phone');tell(g,'«Да, я на созвоне!»','good')
 }
 function finish(g){
  const k=g.action.key;g.action=null;g.signUntil=0;event(g,'stamp');
  if(k==='lift'){
   g.floor=1-g.floor;g.map=g.worlds[g.floor];
   Object.assign(g.p,g.map.stations.lift);
   g.safe=1.5;g.follow=g.lure=0;
   tell(g,g.floor?'Этаж директора':'Обратно к компьютеру','good')
  }else{
   g.step++;
   if(g.step>=g.tasks.length){
    g.phase='win';event(g,'win');g.score=Math.max(1,Math.ceil(g.remaining)*100+g.num*500+g.snacks*100+(g.hits===0?1000:0));
    return
   }
   tell(g,({printer:'Договор распечатан',boss:'Подписано! Бегом к столу',legal:'Юристы дали добро',money:'Оплата согласована'})[k],'good');
   g.safe=.8
  }
  guide(g)
 }
 function collect(g,item){
  switch(item.kind){
   case 0:g.boost=6;g.stamina=1;break;
   case 1:g.masked=5;g.follow=0;break;
   case 2:g.lure=6;g.follow=0;
    for(const a of g.map.crowd){a.wait=0;a.path=route(g.map,a,item);a.watch=0}break;
   case 3:g.double=4;g.stamina=1;break;
   case 4:g.protect=1;break;
   case 5:g.phone=6;g.cool=0;g.follow=0;break
  }
  g.snacks++;g.lastItem=item.kind;event(g,'bonus');
  tell(g,gifts[item.kind].join(' · '),'good',2)
 }
 function caught(g,a){
  if(g.safe||g.lock||g.phase!=='play')return;
  a.watch=0;a.rest=4;a.wait=1.6;a.face+=Math.PI;
  if(g.protect){g.protect=0;g.safe=2;event(g,'save');tell(g,'Больничный выручил!','good');return}
  const loss=a.role===5?9:a.role===4?3:a.role===6?4:5+Math.min(3,Math.floor(g.num/3));
  g.hits++;g.safe=2.3;g.lock=.55;g.remaining=Math.max(0,g.remaining-loss);
  g.talker={role:a.role,text:roles[a.role][1+(g.rand()<.5?0:1)],loss,life:2.55};
  if(a.role===4)g.follow=6;
  if(g.hidden)g.hidden=null;
  g.toast=null;g.alert=0;g.lastCatch=roles[a.role][0];event(g,'hurt')
 }
 function choosePatrol(m,a,g){
  let b;
  for(let n=0;n<12;n++){
   b=m.free[g.rand()*m.free.length|0];
   if(dist(b,a)>4&&dist(b,a)<12)break
  }
  return route(m,a,b)
 }
 function patrol(g,a,dt){
  const m=g.map,p=g.p,d=dist(p,a),trainee=g.follow&&a.role===4;
  a.moving=false;a.rest=Math.max(0,a.rest-dt);
  if(trainee&&d>1.3&&sight(m,a,p)){
   walkTo(m,a,p,dt*2.7);a.path=[]
  }else if(a.wait>0&&g.lure<=0){
   a.wait-=dt;a.face+=dt*(g.style===2?2.1:.65)
  }else if(a.path.length){
   const b=a.path[0];
   if(walkTo(m,a,b,dt*a.speed*(g.lure?2:1))){
    a.path.shift();
    if(!a.path.length)a.wait=.65+g.rand()*1.8
   }else if(!a.moving){a.path.unshift(point(a.x|0,a.y|0))}
  }else if(!g.lure){a.path=choosePatrol(m,a,g)}
  if(a.role===6){
   a.wet-=dt;
   if(a.wet<0&&a.moving){m.wet.push({x:a.x,y:a.y,life:4});a.wet=.45}
  }
  const sees=Math.cos(Math.atan2(p.y-a.y,p.x-a.x)-a.face)>Math.cos(a.spread);
  const loud=g.running&&d<2.6;
  const inside=d<.7||d<a.radius&&sees||loud;
  const exposed=(!g.hidden||g.hidden.type==='wc'&&a.role===5&&d<1.6)&&!g.safe&&!g.masked&&!g.lure&&!g.phone&&!trainee&&!a.rest;
  if(exposed&&inside&&sight(m,a,p)){
   const old=a.watch;
   a.watch+=dt*(d<.8?2.7:loud?1.8:.87+.09*Math.min(6,g.num))*(g.follow?1.45:1);
   if(old<.07&&a.watch>=.07)event(g,'notice');
   if(a.watch>.2)a.face=Math.atan2(p.y-a.y,p.x-a.x);
   if(a.watch>=1)caught(g,a)
  }else a.watch=Math.max(0,a.watch-dt*1.6);
  g.alert=Math.max(g.alert,a.watch)
 }
 function flee(g,dt){
  const m=g.map,b=m.boss;
  b.moving=false;
  if(g.action?.key==='boss'||g.tasks[g.step]!=='boss')return;
  b.wait-=dt;
  if(b.wait>0)return;
  if(!b.path.length){
   b.path=route(m,b,m.exits[b.turn++%m.exits.length]);
   if(!b.path.length)return
  }
  if(walkTo(m,b,b.path[0],dt*Math.min(2,.98+g.num*.11))){
   b.path.shift();
   if(!b.path.length)b.wait=Math.max(.85,3.8-.35*g.num)
  }
 }
 function update(g,dt,input={}){
  if(g.phase!=='play')return;
  dt=Math.min(.05,Math.max(0,dt));
  g.t+=dt;g.remaining=Math.max(0,g.remaining-dt);
  if(g.remaining<=0){g.phase='lost';event(g,'loss');return}
  if(g.toast&&(g.toast.left-=dt)<=0)g.toast=null;
  if(g.talker&&(g.talker.life-=dt)<=0)g.talker=null;
  for(const key of ['lure','masked','cool','phone','boost','double','safe','follow','slow','lock'])g[key]=Math.max(0,g[key]-dt);
  const p=g.p,m=g.map;
  g.navClock-=dt;
  if(g.navClock<=0)guide(g);
  p.moving=g.running=false;g.alert=0;
  if(g.lock>0)return;
  // Include the first frame of a crossing, even if a sprint starts at its edge.
  const chasing=!g.hidden&&!g.action&&g.tasks[g.step]==='boss'&&(!g.two||g.floor===1);
  if(chasing&&dist(p,m.boss)<1.5&&sight(m,p,m.boss))g.signUntil=g.t-dt+.20;
  flee(g,dt);
  if(g.action){
   if((g.action.time-=dt)<=0){finish(g);return}
  }else if(!g.hidden){
   const speed=2.32*(g.double?2:g.boost?1.53:1)*(g.slow?.55:1);
   let x=input.x||0,y=input.y||0;
   const amp=Math.hypot(x,y);
   if(amp>.1)cancelPath(g);
   if(g.walkGoal==='task'&&near(g))cancelPath(g);
   if(g.exhausted&&g.stamina>.33)g.exhausted=false;
   g.running=!!(input.run&&(amp>.1||g.route.length)&&!g.exhausted&&g.stamina>0);
   const length=dt*speed*(g.running?1.76:1);
   if(amp>.1)move(m,p,x/amp*length,y/amp*length);
   else if(g.route.length){
    if(walkTo(m,p,g.route[0],length))g.route.shift();
    else if(!p.moving)g.route.unshift(point(p.x|0,p.y|0))
   }else if(g.auto&&g.walkGoal!=='task')cancelPath(g);
   if(p.moving&&(g.stepNoise-=dt)<=0){g.stepNoise=g.running?.18:.32;event(g,'step')}
   g.stamina=clamp(g.stamina+dt*(g.running?-.28:.16),0,1);
   if(!g.stamina)g.exhausted=true;
   for(let i=m.items.length-1;i>=0;i--)if(dist(m.items[i],p)<.68)collect(g,m.items.splice(i,1)[0])
  }
  // Only extend a real encounter briefly, on the same floor and in sight.
  if(chasing&&dist(p,m.boss)<1.5&&sight(m,p,m.boss))g.signUntil=g.t+.20;
  m.wet=m.wet.filter(o=>(o.life-=dt)>0);
  if(m.wet.some(o=>dist(o,p)<.59))g.slow=.75;
  for(const a of m.crowd)patrol(g,a,dt);
  if(g.remaining<=0){g.phase='lost';event(g,'loss')}
 }
 return {create,update,go,use,phone,cancelPath,target,near,shelter,ray,dist,solid,sight,route,rng,clamp,roles,gifts,names,point}
})();
if(typeof module!=='undefined')module.exports=Office;
