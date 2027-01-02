const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const office=require('../arcades/friday/office.js');
function chase(level=1){
 const g=office.create(level);
 g.step=g.tasks.indexOf('boss');g.p.x=6;g.p.y=3.25;
 if(g.two){g.floor=1;g.map=g.worlds[1]}
 g.map.crowd=[];g.map.items=[];
 Object.assign(g.map.boss,{x:7.43,y:3.25,wait:0,path:[{x:14,y:3.25}]});
 return g
}
const away={x:-1,y:0,run:true};
test('Friday. A sprint past a walking director still accepts the press exactly once',()=>{
 for(let level=1;level<=14;level++){
  const g=chase(level);assert.ok(office.near(g));
  for(let i=0;i<7;i++)office.update(g,1/60,away);
  assert.ok(office.dist(g.p,g.map.boss)>1.5);
  assert.ok(office.near(g));office.use(g);
  assert.equal(g.action.key,'boss');
  const step=g.step,x=g.p.x,b=g.map.boss.x;
  for(let i=0;i<45;i++){office.update(g,1/60,away);office.use(g)}
  assert.equal(g.step,step);assert.equal(g.p.x,x);assert.equal(g.map.boss.x,b);
  for(let i=0;i<20;i++)office.update(g,1/60,away);
  assert.equal(g.step,step+1);assert.equal(g.events.filter(e=>e==='stamp').length,1)
 }
});
test('Friday. No remote, expired, wrong-floor or obstructed signature',()=>{
 const g=chase();g.map.boss.x=7.8;
 assert.equal(office.near(g),false);
 g.map.boss.x=7.43;office.update(g,1/60,away);g.map.boss.x=7.8;
 assert.ok(office.near(g));
 g.map.grid[3*g.map.w+7]='wall';
 assert.equal(office.near(g),false);
 g.map.grid[3*g.map.w+7]='';g.t+=.21;
 assert.equal(office.near(g),false);
 g.signUntil=g.t+.2;g.map.boss.x=10;assert.equal(office.near(g),false);
 const first=chase(4);first.floor=0;first.map=first.worlds[0];
 assert.equal(office.target(first).key,'lift');
 first.lock=.4;office.use(first);assert.equal(first.action,null)
});
test('Friday. Access, invitation, rescue and local assets',()=>{
 const html=fs.readFileSync('index.html','utf8'),shell=fs.readFileSync('arcades/friday/index.html','utf8');
 assert.match(html,/friday:\{title:'Пятница, 17:59',date:'06\.01'/);
 assert.match(html,/id="friday-launch"/);
 assert.ok(shell.includes('authorizeFriday')&&shell.includes('club?.broken')&&shell.includes('?startapp=gs_friday'));
 for(const file of ['art.js','office.js','friday.css','game.js','cover.webp','spy.mp3'])assert.ok(fs.statSync('arcades/friday/'+file).size>512)
});
