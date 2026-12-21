const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const slice = (a,b) => html.slice(html.indexOf(a),html.indexOf(b, html.indexOf(a)));
function fixture(store = new Map()){
  const requests = [], notes = [];
  const c = vm.createContext({
    telegramId: 71, API_URL: '/api', homeApplyLayout(){},
    localStorage: {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    apiRequest:(url,opts)=>new Promise((resolve,reject)=>{
      requests.push({url, data:JSON.parse(opts.body),resolve,reject});
    }),
    showToast:message=>notes.push(message)
  });
  const run = script=>vm.runInContext(script,c);
  run(slice('const HOME_BLOCKS = [','/* ── Раскладка'));
  const state = ()=>JSON.parse(run('JSON.stringify(homePrefsPayload())'));
  return {run,state,store,requests,notes};
}
const tick = ()=>new Promise(resolve=>setImmediate(resolve));

test('editor persists the last layout once on exit, ignores a late bootstrap and protects required blocks',async()=>{
  const {run,state,requests,notes}=fixture();
  run("homeEditing=true;homeApplyPrefs({order:['coll','coll','old'],hidden:['menu','continue','coll','coll']});homeSave()");
  assert.deepEqual(state().hidden,['coll']);
  assert.equal(state().order.length,6);
  run("homeHidden.push('schedule');homeSave()");
  assert.equal(requests.length,0);
  run('homeEditing=false;homeFlush()');
  assert.equal(requests.length,1);
  assert.deepEqual(requests[0].data,{telegram_id:71,home:state()});
  requests[0].resolve({ok:true});
  await tick();
  run('homeApplyServerPrefs({home:{}},0)');
  assert.deepEqual(state().hidden,['coll','schedule']);
  assert.equal(notes.length,0);
});
test('failed save survives reload only for its owner, retry needs no new bootstrap request',async()=>{
  const a=fixture();
  a.run("homeHidden=['schedule'];homeSave()");
  a.requests[0].resolve({ok:false});
  await tick();
  assert.match(a.notes[0],/только на этом устройстве/);
  const b=fixture(a.store);
  b.run('homeLoadLocal();homeApplyServerPrefs({home:{hidden:[]}},0)');
  assert.deepEqual(b.state().hidden,['schedule']);
  assert.equal(b.requests.length,0);
  b.run('telegramId=72;homeApplyServerPrefs({},0);homeFlush()');
  assert.deepEqual(b.state().hidden,[]);
  assert.equal(b.requests.length,0);
  b.run('telegramId=71;homeApplyServerPrefs({},0);homeFlush()');
  assert.deepEqual(b.requests[0].data.home.hidden,['schedule']);
  b.requests[0].resolve({ok:true});
  await tick();
  assert.equal(JSON.parse(b.store.get('club_home_layout:71')).pending,false);
});
test('slow writes stay ordered and a failed stale response cannot replace the last layout',async()=>{
  const {run,requests,notes}=fixture();
  run("homeHidden=['news'];homeSave();homeHidden.push('coll');homeSave();homeHidden=[];homeSave()");
  assert.equal(requests.length,1);
  assert.deepEqual(requests[0].data.home.hidden,['news']);
  requests[0].reject(new Error('offline'));
  await tick();
  assert.equal(requests.length,2);
  assert.deepEqual(requests[1].data.home.hidden,[]);
  requests[1].resolve({ok:true});
  await tick();
  assert.equal(notes.length,0);
});
test('no false success when storage and server both fail',async()=>{
  const {run,requests,notes}=fixture();
  run("localStorage.setItem=()=>{throw Error()};homeSave()");
  requests[0].reject(Error('timeout'));
  await tick();
  assert.match(notes[0],/Не удалось сохранить/);
});
test('native Back handles an open sheet before the editor and never closes the app in either step',()=>{
  let top=true,editing=true;
  const calls=[];
  const c=vm.createContext({
    Date:{now:()=>1000},tgBackLast:0,tgBackFired:0,
    document:{body:{classList:{contains:k=>k==='home-edit'&&editing}}},
    appBackLayer:()=>top?{dismiss(){top=false;calls.push('sheet')}}:null,
    stopHomeEdit(back){editing=false;calls.push(back)}
  });
  vm.runInContext(slice('function tgBackHandler(){','  if(window.MemberProfiles?.premiumBack')+'}\ntgBackHandler();tgBackLast=0;tgBackHandler()',c);
  assert.deepEqual(calls,['sheet',true]);
});

test('the add sheet only offers library blocks which have not moved yet',()=>{
 const c=vm.createContext({HOME_BLOCKS:[{key:'menu'},{key:'plan',from:'library'},{key:'streams',from:'library'}],homeOrder:['plan']});
 vm.runInContext(slice('function availableHomeBlocks()', 'function openHomeAddSheet()'),c);
 assert.deepEqual(c.availableHomeBlocks().map(b=>b.key),['streams']);
 c.homeOrder.push('streams');
 assert.equal(c.availableHomeBlocks().length,0);
 assert.match(html,/id="home-add-overlay" data-compact-dialog onclick="if\(event.target===this\) closeHomeAddSheet\(\)"/);
 assert.match(html,/id="home-add-popup" tabindex="-1" onkeydown="scheduleDayKeys\(event,closeHomeAddSheet\)"/);
});
