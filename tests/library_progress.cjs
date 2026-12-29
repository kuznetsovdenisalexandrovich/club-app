const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function part(a,b){
  const start=html.indexOf(a),end=html.indexOf(b,start);
  assert.ok(start>=0&&end>start);
  return html.slice(start,end);
}
function setup(){
  const storage=new Map();
  const ctx=vm.createContext({telegramId:1,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  const run=source=>vm.runInContext(source,ctx);
  run(part('let libraryCategory=', 'let activeTagFilter = null;'));
  return run;
}
test('Distinct lessons survive history truncation and account changes without leaking',()=>{
  const run=setup();
  run(`const rows=Array.from({length:42},(_,i)=>({slug:'lesson'+i}));
  streamHistory(rows.slice(0,40).map(({slug},i)=>({kind:'lecture',at:i+1,id:slug})));
  streamHistory([{id:'lesson1',at:52,kind:'audio',position:257.4},{id:'lesson40',at:55,kind:'digest'}]);
  streamHistory([{id:'lesson1',at:51,kind:'lecture'}]);
  const summary=()=>streamSummary(rows,streamSeen)`);
  assert.equal(run('summary().count'),40);
  assert.equal(run('summary().last.seconds'),257);
  assert.equal(run('telegramId=2;streamHistory();summary().count'),0);
  assert.equal(run('telegramId=1;streamHistory();summary().last.slug'),'lesson1');
  assert.equal(run('telegramId=null;streamHistory();summary().count'),0);
});
test('Both live sales streams share a category',()=>{
  const run=setup();
  for(const slug of ['sales_p03_1','sales_p04_1'])assert.equal(run("libraryGroup({slug:'"+slug+"'})"),'Продажи');
});
test('Plan suggests first remaining lesson and counts only visited lessons',()=>{
  const run=setup();
  run(part('function hazePlanTrail(', '// Обновляем обе карты'));
  run(`const planLoadMarks=()=>{},planVisited=new Set(['a']),planSkipped=new Set(['b']),escapeHtml=x=>x;
  const planStopList=()=>['a','b','c'].map(slug=>({lec:{slug,title:'Lesson '+slug}}))`);
  assert.equal(run('planRailHtml().match(/data-stop=/g).length'),3);assert.match(run('planRailHtml()'),/1\/3.*Lesson c/);
  assert.match(run("planVisited.add('c');planRailHtml()"),/Пропущенные занятия/);
  assert.match(run("planVisited.add('b');planRailHtml()"),/План пройден/);
});

test('A direct lesson can return to every category without refreshing the data',()=>{
  const run=setup();
  run(part('function applyTagFilter()', '/* ── Бонусы за вступление'));
  run(part('function returnToCatalogue()', 'let lastCatalogueRow'));
  run(`let libraryTargetLecture={slug:'sales_p03_1'},activeTagFilter='sales',displayed=[];
    libraryCategory='Продажи';
    const allLectures=[libraryTargetLecture,{slug:'texting_p01_2'},{slug:'new_series'}];
    const renderLibrary=items=>displayed=items,renderTagFilter=()=>{};
    const document={getElementById:()=>null,querySelector:()=>({focus(){},scrollIntoView(){}})};
    returnToCatalogue();`);
  assert.equal(run('libraryTargetLecture'),null);
  assert.equal(run('displayed.length'),3);
  assert.equal(run("libraryCategory='Переписка';applyTagFilter();displayed[0].slug"),'texting_p01_2');
});

test('Stream starts after the most recent visit, skips viewed cards and wraps to gaps',()=>{
 const run=setup();
 run("const rows=['a','b','c','d'].map(slug=>({slug})),seen=new Map(),next=()=>nextStreamIndex(rows,seen)");
 assert.equal(run("next()"),-1);
 assert.equal(run("seen.set('b',{at:3});seen.set('c',{at:1});next()"),3);
 assert.equal(run("seen.set('d',{at:4});next()"),0);
 assert.equal(run("seen.set('a',{at:5});next()"),-1);
});

test('a late catalogue refresh keeps the expanded lesson by slug only within a session',()=>{
 const source=part('let lastCatalogueRow=null;', 'function expandCatalogueRow(');
 for(const owner of [null,1,2]){
  const old=[{dataset:{index:0},contains:()=>true},{dataset:{index:1},contains:()=>false}];
  let focus=null;
  const fresh=['new','old'].map((slug,index)=>({dataset:{index},open:false,querySelector:()=>({focus:()=>focus=slug})}));
  const list={querySelectorAll:q=>q.endsWith('[open]')?old:fresh};
  const ctx=vm.createContext({owner,old,telegramId:1,libraryCardItems:[{slug:'old'},{slug:'removed'}],
   document:{getElementById:()=>list},applyTagFilter(){ctx.libraryCardItems=[{slug:'new'},{slug:'old'}]}});
  const last=vm.runInContext(source+';catalogueOwner=owner;lastCatalogueRow=old[0];refreshCatalogueRows();lastCatalogueRow',ctx);
  assert.equal(fresh[0].open,false);
  assert.equal(fresh[1].open,owner!==2);
  assert.equal(focus,owner===2?null:'old');
  if(owner!==2)assert.equal(last,fresh[1]);
 }
});
