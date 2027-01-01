'use strict';
// A deck lasts six contracts. The building and the director's request are
// drawn independently so a familiar address can have a different ending.
const district=[
 {name:'Банк',title:'Банк «Кубышка»',height:18,role:'БАНКИР',wall:'#156569',edge:'#ffcd60',trim:'#07343f',glass:['#064450','#0d9888'],sky:['#160d4c','#572d90','#ed4887','#ff905e','#ffdf68']},
 {name:'Эфир',title:'Телецентр «Эфир»',height:24,role:'ПРОДЮСЕР',wall:'#53388e',edge:'#56dffc',trim:'#121643',glass:['#3e2a99','#2861c5'],sky:['#100c3d','#232ba1','#e94acf','#fb7498','#ffc77b']},
 {name:'Отель',title:'Отель «Мираж»',height:20,role:'УПРАВЛЯЮЩАЯ',wall:'#b75251',edge:'#ffe989',trim:'#5c2142',glass:['#742a68','#cc627a'],sky:['#032e65','#2198cc','#5ef6dd','#ffc290','#ff815e']},
 {name:'Завод',title:'Завод «Гудок»',height:26,role:'ДИРЕКТОР ЗАВОДА',wall:'#753b3a',edge:'#ffa236',trim:'#382538',glass:['#313656','#59799c'],sky:['#190e3d','#773358','#ed573e','#ffa134','#fdf592']},
 {name:'Сад',title:'Экоцентр «Джунгли»',height:22,role:'ОСНОВАТЕЛЬНИЦА',wall:'#277441',edge:'#cfff83',trim:'#163a3e',glass:['#0c4c56','#228ab1'],sky:['#103c68','#167e9e','#72d59d','#ffd571','#ffc073']},
 {name:'Космос',title:'Штаб «Орбита»',height:30,role:'ГЛАВА МИССИИ',wall:'#35488c',edge:'#dfb4ff',trim:'#25164f',glass:['#41329a','#865ac3'],sky:['#06082f','#23104e','#633dc6','#e25dcd','#53bfff']}
];
const tasks={
 paper:{title:'Лови договор!',lines:['«Подписано! Ой. А окно у нас кто открыл?»','«Без бумажки никак. Вон она, летит!»','«Скрепку в бюджет не заложили. Ловите!»'],
  brief:'Собери листы в портфель. Избегай красных папок.',action:'Ловить листы',unit:'Листы',loss:'Бумаги улетели',win:'Все листы на месте. Даже мелкий шрифт.'},
 pin:{title:'Добавочный',lines:['«Записывать некогда? Тогда запоминайте!»','«Трубку возьмёт мой зам. Добавочный скажу один раз».','«Это мой прямой номер. Только никому!»'],
  brief:'Запомни цифры и повтори их по порядку.',action:'Запомнить номер',unit:'Цифры',loss:'Не туда попал',win:'На этот раз ответил тот, кто нужен.'},
 call:{title:'Ждите звонка',lines:['«Мой номер не определится. Узнаете по зелёной трубке».','«Я на двух совещаниях. Ловите меня в паузах!»','«Сейчас наберу. Красные звонки — это наш робот».'],
  brief:'Отвечай только на зелёные звонки.',action:'К телефонам',unit:'Ответы',loss:'Связь оборвалась',win:'«Ого, вы и правда всегда на связи!»'},
 run:{title:'Догоняйте!',lines:['«Я уже в такси. Успеете до шлагбаума — подпишу».','«Подпись нужна сегодня? Тогда бегом на парковку!»','«Курьер ушёл. Придётся поработать курьером».'],
  brief:'Прыгай, когда коробка на зелёной полосе.',action:'Бежать',unit:'Коробки',loss:'Такси уехало',win:'Подпись на капоте тоже считается.'},
 signal:{title:'Вас не слышно',lines:['«Алло! Мы берём! Куда переве… Алло?»','«Цена устраивает. Только связь у вас как в лифте».','«Я из тоннеля. Если слышите меня, я согла…»'],
  brief:'Тапами поднимай сигнал. Набери 3 секунды в зелёной зоне.',action:'Настроить связь',unit:'В зоне',loss:'Сигнал пропал',win:'«Мой ответ — ДА. Теперь слышно?»'},
 lift:{title:'Это к коллегам',lines:['«Бюджет у закупок. Они на {n}-м этаже».','«Отдайте бумаги юристам. Они на {n}-м этаже».','«Печать у бухгалтера. Ищите на {n}-м этаже».'],
  brief:'Останови лифт в зелёной зоне.',action:'В лифт',unit:'Этаж',loss:'Лифт застрял',win:'«А что же вы сразу к нам не зашли?»'}
};
function deck(items,avoid){
 const a=items.slice();
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]
 }
 if(a[0]===avoid)[a[0],a[1]]=[a[1],a[0]];
 return a
}
function itinerary(prev,first){
 const buildings=prev?.buildings?.slice()||[],jobs=prev?.jobs?.slice()||[];
 if(!buildings.length)buildings.push(...deck(district.map((_,i)=>i),prev?.building));
 if(!jobs.length)jobs.push(...deck(Object.keys(tasks),prev?.job));
 if(first){
  const front=(a,v)=>a.unshift(...a.splice(a.indexOf(v),1));
  front(buildings,0);front(jobs,'paper')
 }
 const building=buildings.shift(),job=jobs.shift();
 let line=Math.floor(Math.random()*3);
 if(prev?.quotes?.[job]===line)line=(line+1)%3;
 return {building,job,buildings,jobs,line,quotes:{...prev?.quotes,[job]:line}}
}
function upgradeSave(s){
 if(s.job)return;
 // Keep the 30-floor route, lift position and promised destination of an old game.
 Object.assign(s,{building:0,top:30,job:'lift',line:0,target:1,buildings:[],jobs:[],quotes:{lift:0},events:{}});
 if(s.stage==='lift')s.stage='task';
}
function liftTarget(top){return 1+Math.floor(Math.random()*Math.floor(top*.65))}
function liftAt(s){return (s.top-s.target)/(s.top+6)}
function liftFloor(s){return s.top-Math.round((s.top+6)*s.pos)}
function newTrial(s){
 const rank=Math.min(8,s.tower-1),lane=()=>Math.floor(Math.random()*3);
 const q={rank,done:0,total:4+Math.floor(rank/3),elapsed:0,grace:0,wait:0};
 if(s.job==='paper'){
  q.lane=1;q.item=lane();q.bad=(q.item+1+lane()%2)%3;q.duration=1.28-rank*.06;q.wait=.7;
 }else if(s.job==='pin'){
  q.total=3+Math.floor(rank/3);
  q.code=Array.from({length:q.total},lane);
  if(q.code.every(x=>x===q.code[0]))q.code[1]=(q.code[0]+1)%3;
  q.show=true;q.beat=.81-rank*.035;q.wait=.55
 }else if(s.job==='call'){
  q.total=5+Math.floor(rank/3);q.ring=lane();q.duration=1.23-rank*.065;q.wait=.6
 }else if(s.job==='run'){
  q.air=0;q.duration=1.5-rank*.065;q.wait=.55;
 }else if(s.job==='signal'){
  q.power=.35;q.total=3;q.duration=10-rank*.25;q.wait=.9;
  q.low=.32;q.high=.77-rank*.012
 }else{
  s.pos??=0;s.moving??=false;s.zone??=.084-rank*.004
 }
 return q
}
function shownDigit(q){
 if(!q.show||q.wait>0)return -1;
 const step=q.elapsed/q.beat;
 return step%1<.76?q.code[Math.floor(step)]??-1:-1
}
function resetTrial(s){
 const q=s.trial;
 q.elapsed=0;q.wait=.8;
 if(s.job==='pin'){q.show=true;q.done=0}
 if(s.job==='signal'){q.done=0;q.power=.35}
 if(s.job==='run')q.air=0;
 if(s.job==='lift'){s.pos=0;s.moving=false}
}
function advanceTrial(s){
 const q=s.trial;
 if(++q.done>=q.total)return 'win';
 q.elapsed=0;
 if(s.job==='paper'){
  q.item=(q.item+1+Math.floor(Math.random()*2))%3;
  q.bad=(q.item+1+Math.floor(Math.random()*2))%3
 }
 if(s.job==='call'){
  q.ring=(q.ring+1+Math.floor(Math.random()*2))%3;q.wait=.26
 }
 if(s.job==='run')q.wait=Math.random()*.32;
 return 'step'
}
function trialInput(s,lane){
 const q=s.trial;
 if(q.grace>0)return;
 if(q.wait>0){
  if(s.job==='signal'||s.job==='lift')q.wait=0;
  else if(s.job!=='paper')return
 }
 switch(s.job){
  case 'paper':q.lane=lane;return 'move';
  case 'pin':if(q.show)return;
   return lane===q.code[q.done]?advanceTrial(s):'miss';
  case 'call':return lane===q.ring?advanceTrial(s):'miss';
  case 'run':if(q.air<=0){q.air=.72;return 'jump'}return;
  case 'signal':q.power=Math.min(1,q.power+.16);return 'move';
  case 'lift':
   if(!s.moving){s.moving=true;s.pos=0;s.speed=.48+.036*q.rank;return 'move'}
   s.moving=false;
   if(Math.abs(s.pos-liftAt(s))>s.zone)return 'miss';
   s.pos=liftAt(s);s.floor=s.target;return 'win'
 }
}
function trialTime(s,dt){
 const q=s.trial;
 if(q.grace>0){q.grace=Math.max(0,q.grace-dt);return}
 if(s.job==='run')q.air=Math.max(0,q.air-dt);
 if(q.wait>0){q.wait=Math.max(0,q.wait-dt);return}
 q.elapsed+=dt;
 switch(s.job){
  case 'paper':
   if(q.elapsed>=q.duration)return q.lane===q.item?advanceTrial(s):q.lane===q.bad?'spam':'miss';
   break;
  case 'pin':
   if(q.show&&q.elapsed>=q.beat*q.total){q.show=false;q.elapsed=0;return 'ready'}
   break;
  case 'call':if(q.elapsed>=q.duration)return 'miss';break;
  case 'run':
   if(q.elapsed>=q.duration)return q.air>.095&&q.air<.625?advanceTrial(s):'miss';
   break;
  case 'signal':
   q.power=Math.max(0,q.power-dt*(.29+q.rank*.018));
   if(q.power>=q.low&&q.power<=q.high)q.done+=dt;
   if(q.done>=3){q.done=3;return 'win'}
   if(q.elapsed>=q.duration)return 'miss';
   break;
  case 'lift':
   if(s.moving){s.pos=Math.min(1,s.pos+dt*s.speed);if(s.pos>=1)return 'miss'}
 }
}
// Plan every event before play, including its floor, for consistent restores.
function route(s){
 const rows=[null,[0,0,0]],events={};
 let lastSafe=1;
 const order=deck(['race','lights','gate']);
 for(let i=0;i<3;i++)events[5+Math.floor((s.top-4)*i/3)]=order[i];
 for(let f=2;f<=s.top;f++){
  const lane=(lastSafe+nextChoice([1,2]))%3;
  const enemy=f<=5?-1:f<=10?-2:f%4===0?-3:nextChoice([-1,-2]);
  const row=[enemy,enemy,enemy];row[lane]=0;
  const b=(lane+nextChoice([1,2]))%3;
  if(f===2||f%5===0||Math.random()<.23)row[b]=0;
  if(f===4)row[b]=1;
  else if(f===13)row[b]=6;
  else if(f===s.top-3)row[b]=3;
  else if(f===7){row[b]=s.building%2===0?4:5;row[lane]=9-row[b]}
  else if(f===s.top-6)row[b]=s.building%2===0?4:5;
  else if(f===9||f===17&&s.top>22)row[b]=2;
  else if(f%6===0&&f>9)row[b]=nextChoice([1,4,5]);
  rows.push(row);lastSafe=lane
 }
 return {rows,events}
}

const localPerks=[
 ['vault','Сейф · +700 очков','Сейф открыт! +700'],
 ['studio','Эфир отвлечёт охрану','Три этажа свободны!'],
 ['suite','Ключ · вверх на 4 этажа','Служебный лифт · +4'],
 ['helmet','Каска защитит дважды','Каска · 2 удара'],
 ['plant','Росток вернёт все жизни','Жизни восстановлены!'],
 ['orbit','Ракета удвоит прыжки','Три двойных прыжка!']
];
function takeLocal(s){
 switch(s.building){
  case 0:points(700);break;
  case 1:
   for(let f=s.floor+1;f<=Math.min(s.top,s.floor+3);f++)s.rows[f]=s.rows[f].map(tile=>Math.max(0,tile));
   break;
  case 3:s.shield=2;break;
  case 4:s.hp=3;break;
  case 5:s.orbit=3;break
 }
}
