const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../arcades/plan/physics.js');

function finish(g){
 for(let n=0;n<120*140&&!g.freeze&&!g.dead;n++){
  const p=g.tiles.find(a=>a.id===g.last+(g.rocket?2:1));
  T.tick(g,1/120,p.x,0);g.events.length=0;
 }
 assert(g.freeze);
}
test('Plans last beyond the early double-points pickup, including later rival cycles',()=>{
 for(const level of [1,2,3,4,5,6,7,8,14,16,24,32]){
  for(let seed=1;seed<=8;seed++){
   const g=T.create(520+seed%5*60,seed*739);
   if(level>1){g.level=level-1;g.freeze=true;g.choice=seed%2;T.next(g)}
   finish(g);
   assert(g.deals>=20&&g.played>15);
  }
 }
});
test('Old goals finish on the original curve and the new length starts next plan',()=>{
 const g=T.create(670,553);
 assert.equal(g.goal,3000);
 assert(T.validGoal(1,1000)&&T.validGoal(1,3000)&&!T.validGoal(1,2000));
 g.goal=1000;
 finish(g);
 assert(g.deals<=12);
 T.next(g);assert.equal(g.goal,3900);assert.equal(g.sum,0);
 const old=T.create(670,553);
 old.level=7;old.freeze=true;T.next(old);old.goal=6270;
 assert(T.validGoal(old.level,old.goal));
 finish(old);T.next(old);assert.equal(old.goal,T.quota(9));
});
