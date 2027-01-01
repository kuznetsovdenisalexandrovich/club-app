const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const root='arcades/tower/';
const read=f=>fs.readFileSync(root+f,'utf8');
const src=read('district.js');
function run(code){
 const ctx=vm.createContext({assert});
 vm.runInContext(src+`
 let seed=361;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const nextChoice=a=>a[Math.floor(Math.random()*a.length)];
 `+code,ctx)
}
test('Tower ships every game script versioned with the club build, no emoji',()=>{
 const html=read('index.html');
 const app=fs.readFileSync('index.html','utf8');
 const rev=app.match(/tower:\{title:'Дозвонись до ЛПР',date:'04.01',rev:(\d+)/)[1];
 const files=[...html.matchAll(/src="([a-z]+\.js)\?rev=(\d+)"/g)];
 assert.equal(files.length,4);
 for(const [,name,version] of files){assert.equal(version,rev);assert(read(name).length>100)}
 const js=files.map(([,name])=>read(name)).join('\n');
 new vm.Script(js);
 assert(!/[\p{Extended_Pictographic}\uFE0F\u20E3\p{Regional_Indicator}]/u.test(js+html+read('style.css')))
});
test('Tower rotates six buildings, challenges and fresh replies without adjacent repeats',()=>run(`
 let prev;
 for(let block=0;block<40;block++){
  const buildings=new Set(),jobs=new Set();
  for(let n=0;n<6;n++){
   const path=itinerary(prev,!prev);
   if(!prev){assert.equal(path.building,0);assert.equal(path.job,'paper')}
   assert.notEqual(path.building,prev?.building);
   assert.notEqual(path.job,prev?.job);assert.notEqual(path.line,prev?.quotes?.[path.job]);
   assert(tasks[path.job].lines[path.line].length);
   buildings.add(path.building);jobs.add(path.job);prev=JSON.parse(JSON.stringify(path))
  }
  assert.equal(buildings.size,6);assert.equal(jobs.size,6)
 }
`));
test('Every tower route has safe choices and all three climb events, including at the height cap',()=>run(`
 for(const building of district.keys())for(let top=district[building].height;top<=36;top+=2){
  for(let i=0;i<30;i++){
   const {rows,events}=route({top,building});
   assert.equal(rows.length,top+1);
   assert.equal(Object.values(events).sort().join(','),'gate,lights,race');
   assert(rows[7].includes(4)&&rows[7].includes(5));assert(rows[13].includes(6));
   assert(rows[top-3].includes(3));assert(rows[4].includes(1));
   for(const row of rows.slice(2)){assert(row.some(x=>x>=0));assert(row.every(x=>x<=6&&x>=-3))}
   const target=liftTarget(top);assert(target>=1&&target<top);assert(liftAt({top,target})>.2)
  }
 }
`));
test('Each finale is winnable even at peak difficulty and after serializing a live game',()=>run(`
 for(const job of Object.keys(tasks))for(const tower of [1,3,7,10,1000])for(const dt of [.016,.032,.06]){
  let s={job,tower,top:30,target:8,floor:30};
  s.trial=newTrial(s);
  let result;
  for(let i=0;i<2000&&result!=='win';i++){
   if(i%43===1)s=JSON.parse(JSON.stringify(s));
   const q=s.trial;
   let input=false,lane;
   if(job==='pin'&&!q.show){input=true;lane=q.code[q.done]}
   if(job==='call'&&q.elapsed>=.33){input=true;lane=q.ring}
   if(job==='paper'&&q.elapsed>=.4&&q.lane!==q.item){input=true;lane=q.item}
   if(job==='run'&&q.duration-q.elapsed<=.42&&q.air<=0)input=true;
   if(job==='lift'&&(!s.moving||s.pos>=liftAt(s)-.016))input=true;
   if(job==='signal'&&q.power<.44)input=true;
   if(input)result=trialInput(s,lane);
   if(result!=='win'&&result!=='miss')result=trialTime(s,dt);
   assert(result!=='miss'&&result!=='spam',job+' '+tower+' '+dt)
  }
  assert.equal(result,'win',job);
  if(job==='lift')assert.equal(s.floor,s.target);
  else assert.equal(s.trial.done,s.trial.total)
 }
`));
test('Errors have a retry path, and old saves keep the correct lift target and progress',()=>run(`
 for(const job of Object.keys(tasks)){
  const s={job,tower:1,top:30,target:1};
  const q=s.trial=newTrial(s);
  q.wait=0;
  let res;
  if(job==='pin'){q.show=false;res=trialInput(s,(q.code[0]+1)%3)}
  if(job==='call')res=trialInput(s,(q.ring+2)%3);
  if(job==='lift'){trialInput(s);res=trialInput(s)}
  if(job==='paper'){q.lane=q.bad;res=trialTime(s,q.duration)}
  if(job==='run'||job==='signal')res=trialTime(s,q.duration);
  assert.equal(res,job==='paper'?'spam':'miss');
  resetTrial(s);assert.equal(q.done,0);assert.equal(q.elapsed,0)
 }
 const old={stage:'lift',tower:4,pos:.49,speed:.6,moving:true,zone:.077};
 upgradeSave(old);old.trial=newTrial(old);
 assert.equal(old.job,'lift');assert.equal(old.stage,'task');assert.equal(liftAt(old),29/36);
 assert.equal(old.zone,.077);assert.equal(old.pos,.49);assert.equal(old.moving,true);
 const restored={job:'call',building:1,top:24};upgradeSave(restored);assert.equal(restored.top,24)
`));
