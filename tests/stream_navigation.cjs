const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function app(){
  const nodes={'streams-row':{scrollLeft:72,querySelectorAll:()=>[]},'view-stream':{classList:{contains:()=>true}}};
  const calls=[];
  const c={telegramId:7,calls,nbPtsReturn:null,appBackLayer:()=>null,
    document:{documentElement:{hasAttribute:()=>false},getElementById:id=>nodes[id]},
    window:{scrollTo:opts=>calls.push(opts.top)},switchView:view=>calls.push(view)};
  vm.createContext(c);
  const run=s=>vm.runInContext(s,c);
  run(html.slice(html.indexOf('let tgBackBound ='),html.indexOf('function bindTgBackButton(')));
  run(html.slice(html.indexOf('let streamLoadVersion='),html.indexOf('async function openStream(key)')));
  run('streamReturn={top:609,left:24,owner:7}');
  return {c,run,nodes,calls};
}
test('Telegram closes the top layer before restoring the stream catalog exactly once',()=>{
  const {c,run,nodes,calls}=app();
  c.appBackLayer=()=>({dismiss:()=>calls.push('close')});
  c.tgBackHandler();
  c.appBackLayer=()=>null;
  run('tgBackLast=0;tgBackHandler();tgBackHandler()');
  assert.deepEqual(calls,['close','library',609]);
  assert.equal(nodes['streams-row'].scrollLeft,24);
  assert.equal(run('streamLoadVersion'),1);
});
test('Web has a real Back button and never restores another member’s position',()=>{
  assert.match(html,/<button[^>]+class="stream-back"[^>]+onclick="streamBack\(\)"/);
  const {c,nodes,calls}=app();
  c.telegramId=8;
  c.streamBack();
  assert.deepEqual(calls,['library']);
  assert.equal(nodes['streams-row'].scrollLeft,72);
});

test('a stream opened from home restores its tab, offset and refreshed tile',()=>{
  const {c,run,nodes,calls}=app();
  nodes['streams-row'].querySelectorAll=()=>['other','sales'].map(streamProgress=>({
    dataset:{streamProgress},focus:()=>calls.push(streamProgress)
  }));
  run("streamReturn={top:872,owner:7,fromHome:true,key:'sales',tile:{isConnected:false}}");
  c.tgBackHandler();
  assert.deepEqual(calls,['portal',872,'sales']);
  assert.equal(run('streamReturn'),null);
});
test('plan Back respects the active tab and never restores another account',()=>{
  for(const name of ['portal','library']){
    const {c,run,calls}=app();
    c.nbPointsBack=c.howtoBack=()=>false;
    c.document.querySelector=()=>({focus:()=>calls.push('focus')});
    run(html.slice(html.indexOf('var planOrigin ='),html.indexOf('// The two landscapes')));
    run("planOrigin={owner:7,top:701,name:'"+name+"'};planReturnToLibrary()");
    assert.deepEqual(calls,[name,701,'focus']);
    assert.equal(c.planOrigin,null);
    c.planOrigin={owner:8,name:'portal',top:19};c.planReturnToLibrary();
    assert.deepEqual(calls,[name,701,'focus','library']);
  }
});
