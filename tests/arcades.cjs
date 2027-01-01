const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const root='arcades/v1/';
const html=fs.readFileSync('index.html','utf8');
const read=f=>fs.readFileSync(root+f,'utf8');
test('game and tiles have complete production assets and no test ledger',()=>{
 const page=read('index.html');
 const scripts=Array.from(page.matchAll(/<script src="([^"]+)"/g),m=>m[1]);
 const joined=scripts.map(f=>read(f.split('?')[0])).join('\n');
 new vm.Script(joined);
 assert(!/sandboxPrizes|\btestPrize\b|[?]test=|\bdashboard\./.test(joined+page));
 assert(!/[\p{Extended_Pictographic}\uFE0F\u20E3\p{Regional_Indicator}]/u.test(joined+page));
 for(const name of ['cover.png','invasion.png','arcade-ios.mp3','invasion.mp3','tiny.ttf','sky-dark.png','sky-light.png','buddy.png','coin.png'])assert(fs.statSync(root+name).size>30);
 assert(html.includes('id="arcade-shelf"')&&html.includes("shareLink('gs_invasion_l'+level+'s'+score)"));
});
test('new badge uses only this player’s high score, with no reset on lower scores',()=>{
 const ctx={values:{},document:{querySelector:()=>({})},club:{},level:4,record:0,rating:0,score:5020};
 ctx.save=(name,x)=>ctx.values[name]=String(x);ctx.read=name=>ctx.values[name];
 const code=read('result.js');
 vm.runInNewContext(code.slice(code.indexOf('function saveRecord'),code.indexOf('function prepareResult')),ctx);
 ctx.saveRecord();ctx.score=100;ctx.level=1;ctx.saveRecord();
 assert.deepEqual(ctx.values,{level:'4',best:'5020'});
 const storage=read('game.js');
 vm.runInNewContext(storage.slice(storage.indexOf('function localKey'),storage.indexOf('function read')),ctx);
 ctx.playerId='guest';const key=ctx.localKey('best');ctx.playerId='123';
 assert.notEqual(ctx.localKey('best'),key);
});
test('three waves and a boss continue across circuits, with stable enemy choices',()=>{
 const code=read('physics.js');
 const context=vm.createContext({fx(){},assert});
 vm.runInContext(code+`
 lives=3;score=streak=0;
 for(const n of [1,8,9,10,16,17,200]){
  changeLevel(n);
  assert.equal(stage(),(n-1)%8);
  assert.equal(wave,1);
  nextWave();nextWave();nextWave();
  assert.equal(wave,4);
  assert.equal(enemies.at(-1).hp,Math.round((36+2*(n-1))*1.30));
 }
 rng=128;const a=chooseEnemy([1,2,3]);rng=128;
 assert.equal(chooseEnemy([1,2,3]),a);
 `,context);
});
test('soundtrack follows the landscape on each circuit and gives each screen a cue',()=>{
 const sound=read('sound.js');
 const ctx=vm.createContext({assert});
 const names=vm.runInContext(read('worlds.js')+'\n'+sound.slice(sound.indexOf('function musicFor'),sound.indexOf('function stopTrack'))+`
 let level=1;
 const zone=()=>worldFor(level);
 const names=worlds.map((w,i)=>{
  level=i+1;const first=musicFor('run');level+=8;
  assert.equal(first,musicFor('run'));
  return first;
 });
 assert.equal(musicFor('bonus'),musicFor('pause'));
 assert.equal(musicFor('passed'),musicFor('win'));
 assert(sting(musicFor('passed'))&&sting(musicFor('lose'))&&!sting(musicFor('ended')));
 names.concat(['menu','pause','passed','lose','ended'].map(musicFor))`,ctx);
 assert.equal(names.length,13);
 assert.equal(new Set(names).size,13);
 const files=Array.from(names,name=>fs.readFileSync(root+'music/'+name+'.mp3'));
 assert.equal(new Set(files.map(x=>require('crypto').createHash('sha256').update(x).digest('hex'))).size,13);
 for(const file of files)assert(file.length>12000&&file.length<410000);
});
test('a tutorial freezes the first pickup at the fixed step, never advances the replay while held',()=>{
 const game=read('game.js'),render=read('render.js');
 const ctx=vm.createContext({assert});
 vm.runInContext(read('physics.js')+'\n'+game.slice(game.indexOf('function tick()'),game.indexOf('function play()'))+
 render.slice(render.indexOf('function match('),render.indexOf('const pickupSprites'))+`
 let ledger=null,clockTicks=0,state='run',bonusSeen=false,carry=0,held=0,tapeRow={moves:''};
 const fx=()=>{},animate=()=>{},showBonus=()=>held++,mode=s=>state=s;
 lives=3;score=streak=0;changeLevel(1);banner=0;
 drop({x:52,y:205});match(.065);
 assert.equal(state,'bonus');assert.equal(tapeRow.moves.length,2);
 const before=JSON.stringify([drops,px,enemies,tapeRow,rng,elapsed,cool]);
 for(let i=0;i<50;i++)match(.065);
 assert.equal(before,JSON.stringify([drops,px,enemies,tapeRow,rng,elapsed,cool]));
 assert.equal(held,51);
 bonusSeen=true;state='run';drop({x:81,y:160});tick();
 assert.equal(state,'run');
 `,ctx);
 const local={playerId:'guest'};
 vm.runInNewContext(game.slice(game.indexOf('function localKey'),game.indexOf('function read')),local);
 const k=local.localKey('bonusSeen');local.playerId='owner';assert.notEqual(local.localKey('bonusSeen'),k);
});
test('the fifth boss alternates attacks, slows down and leaves room during a beam',()=>{
 const ctx=vm.createContext({fx(){},assert});
 vm.runInContext(read('physics.js')+`
 for(const h of [480,640,860])for(const hp of [57,14]){
  H=h;lives=3;score=streak=0;changeLevel(5);wave=3;enemies=[];nextWave();
  const e=enemies[0];assert.equal(e.hp,57);e.hp=hp;
  bossRules=1;shoot(e);assert.equal(bolts.length,5);
  const old=bolts[0].vy,wait=nextAttack();
  bossRules=2;pattern=0;
  for(const size of [3,1,2,5,2,1]){
   bolts=[];shoot(e);assert.equal(bolts.length,size);
   assert(bolts.every(b=>b.vy<old*.86));assert(nextAttack()>wait)
  }
  pattern=3;strike={ttl:.25,fired:false};bolts=[];shoot(e);assert.equal(bolts.length,2)
 }
 for(const n of [1,2,3,4,5,6,7,8,9,10,11,12,13,16,50,1000]){
  changeLevel(n);wave=3;enemies=[];nextWave();
  let last=0;
  for(let k=0;k<32;k++){
   bolts=[];shoot(enemies[0]);assert(bolts.length<=5);
   if(last===5)assert(bolts.length<=2);
   last=bolts.length
  }
 }
 `,ctx)
});
test('restoring an old ranked game never replaces the next launch with old settings',()=>{
 const fn=html.slice(html.indexOf(' function snapshot(){',html.indexOf('window.ClubArcades=')),html.indexOf(' function remember(state){',html.indexOf('window.ClubArcades=')));
 const ctx=vm.createContext({assert,pass:{uid:31,seed:42,rules:2},sessionStorage:{getItem:()=>JSON.stringify({pass:{uid:31,seed:27},state:{ledger:{game:{seed:27}}},at:Date.now()})}});
 vm.runInContext(fn+`
 const saved=snapshot();
 assert.equal(saved.ledger.game.seed,27);assert(!saved.ledger.game.rules);
 assert.equal(pass.seed,42);assert.equal(pass.rules,2)
 `,ctx)
});
test('Rodeo ships a playable bundle with its assets, typography and club gate',()=>{
 const path='arcades/rodeo/';
 const page=fs.readFileSync(path+'index.html','utf8');
 const sheets=fs.readFileSync(path+'style.css','utf8');
 const body=[...page.matchAll(/<script src="([^"?]+)/g)].map(m=>fs.readFileSync(path+m[1],'utf8')).join('\n');
 new vm.Script(body);
 assert(!/[\p{Extended_Pictographic}\uFE0F\u20E3\p{Regional_Indicator}]/u.test(body+page+sheets));
 for(const name of ['signal.mp3','ride.mp3','cover.png','../v1/tiny.ttf','../v1/pad.png'])assert(fs.statSync(path+name).size>30);
 assert(page.includes('authorizeRodeo')&&page.includes('startapp=gs_rodeo'));
 assert(html.includes('id="rodeo-launch"')&&html.includes("shareLink('gs_rodeo_l'+level+'s'+score)"));
});
test('Rodeo shows the right meeting count for each profile and hides it on locked cards',()=>{
 const src=html.slice(html.indexOf(' function showCard(id,kind)'),html.indexOf(' function cancelAccess()',html.indexOf(' function showCard(id,kind)')));
 const badge={classList:{toggle(){}}},card={dataset:{},classList:badge.classList,querySelector:()=>badge,setAttribute(){}};
 const ctx={cardFor:()=>card,scheduled:{rodeo:{date:'03.01'}},owner:()=>ctx.id,localStorage:{getItem:k=>ctx.scores[k]},scores:{}};
 vm.runInNewContext(src,ctx);
 ctx.id='guest';
 for(const [n,title] of [[0,'Новая'],[1,'1 встреча'],[2,'2 встречи'],[10,'10 встреч']]){
  ctx.scores['rodeo1.guest.best']=n;ctx.showCard('rodeo','play');assert.equal(badge.textContent,title)
 }
 ctx.showCard('rodeo','soon');assert.equal(badge.textContent,'Откроется 03.01');
 ctx.showCard('rodeo','members');assert.equal(badge.textContent,'Для участников');
 ctx.id='13';ctx.showCard('rodeo','play');assert.equal(badge.textContent,'Новая')
});
test('Rodeo ramps 40% faster on the beat, preserving onboarding, rests and safe speed limits',()=>{
 const code=fs.readFileSync('arcades/rodeo/game.js','utf8');
 const ctx=vm.createContext({assert,access:{owner:'test'},state:'menu',window:{},document:{querySelectorAll:()=>[]},
  $:()=>({}),pulse(){},fx(){},wake(){},read(){},round:Math.round,clamp:(v,a,b)=>Math.max(a,Math.min(v,b))});
 vm.runInContext(code.slice(0,code.indexOf("$('#start').onclick"))+`
 mode=next=>state=next;gauge=()=>{};
 let seed=5;
 Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b);
 startDay();
 assert.equal(g.speed,136);
 assert.deepEqual(g.queue.slice(0,4).map(n=>n.at).join(','),'0,1,2,3');
 assert.equal(g.queue[2].kind,'coffee');assert.equal(g.queue[4].kind,'hate');
 near(tempo(8),.31*1.4);near(tempo(16/1.4),.62);
 for(let i=0;i<10;i++){
  near(tempo(0),i*.038*1.4);
  for(let j=0;j<30;j++){
   const [a,b]=g.queue,dt=b.at-a.at;
   assert(dt>=.5&&dt<=1&&Number.isInteger(4*dt));
   if(a.kind==='reel'||a.kind==='boss')assert.equal(dt,1);
   g.queue.shift();fillQueue()
  }
  g.answers=i+1;enterArena();
  near(g.rate,Math.min(1.28,.78+i*.058*1.4));
  near(g.span,Math.max(.206,.338-i*.015*1.4));
  assert.equal(g.secs,8+Math.floor(i/2));
  nextSet()
 }
 assert.equal(state,'end');startDay(1000);
 near(tempo(0),.08);g.round=10;g.clock=100;updatePace();
 near(g.speed,198);near(g.window,32/198);
 `,ctx)
});
test('Rodeo ends at zero motivation, including the last call, while live bonuses still help',()=>{
 const code=fs.readFileSync('arcades/rodeo/game.js','utf8');
 const ctx=vm.createContext({assert,access:{owner:'test'},state:'menu',window:{},document:{querySelectorAll:()=>[]},
  $:()=>({}),pulse(){},fx(){},wake(){},read(){},round:Math.round,abs:Math.abs,clamp:(v,a,b)=>Math.max(a,Math.min(v,b))});
 vm.runInContext(code.slice(0,code.indexOf("$('#start').onclick"))+`
 let events=[];
 mode=next=>state=next;drawCall=paceNotes=()=>{};
 track=(kind,ref)=>events.push(kind+':'+ref);
 function begin(hp=4,tried=0,kind='call'){
  startDay();g.hold=false;g.energy=hp;g.tried=tried;g.queue[0].kind=kind;events=[]
 }
 function check(){
  assert.equal(state,'end');assert.equal(g.energy,0);assert.equal(g.burnout,true);
  tapBeat(1);play(4);pause();resume();
  assert.equal(state,'end');assert.equal(g.energy,0);assert.equal(g.answers,0);
  assert.equal(events.filter(x=>x.endsWith(':burnout')).join(),'loss:burnout');
  assert(!events.some(x=>x.includes('rest')))
 }
 begin();tapBeat(1);check();
 begin(4,28);tapBeat(1);check();assert.equal(g.tried,30);
 begin(5,298);g.round=10;tapBeat(1);check();assert.equal(g.tried,300);
 begin(6);tapBeat(0);check();
 begin(6);g.clock=-.4;tapBeat(1);check();
 begin(10);advanceDial(.5);check();
 for(const kind of riskOrder){begin(10,0,kind);tapBeat(1);check()}
 begin(5,28);tapBeat(1);assert.equal(state,'hello');assert.equal(g.energy,1);
 for(const kind of bonusOrder){
  begin(1,0,kind);tapBeat(1);assert.equal(g.energy,1+rewards[kind][1]);assert.equal(state,'dial');
  if(['reel','boss'].includes(kind))assert.equal(g.relax,2)
 }
 startDay();assert.equal(g.energy,80);assert.equal(g.tried,0);assert(!g.burnout)
 `,ctx)
});
