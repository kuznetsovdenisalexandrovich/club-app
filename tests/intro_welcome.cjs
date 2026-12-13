const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
test('welcome waits for the introduction request already started by home', async () => {
  let finish, calls = 0, renders = 0, opened = 0;
  const context = {
    telegramId: 77, isMember: true, nbPlatform: () => 'tg',
    ClubIntroduction: {load() {calls++; return new Promise(resolve => {finish = resolve})}},
    nbRenderAll() {renders++},
    openStepsPopup() {opened++}
  };
  context.window = context;
  const segment = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  vm.runInNewContext('let nbLoading=false, nbFlight=null, nbState=null, nbLoaded=false;\n' +
    segment('async function nbLoad()', 'function nbRenderAll()') +
    segment('async function postPayContinue()', 'function renderPostPayTimeout()'), context);
  const home = context.nbLoad();
  const welcome = context.postPayContinue();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(opened, 0);
  assert.equal(calls, 1);
  finish(true);
  await Promise.all([home, welcome]);
  assert.equal(renders, 1);
  assert.equal(opened, 1);
});

function entry() {
  const events=new Map(), actions=[];
  let release;
  const pending=new Promise(resolve=>{release=resolve});
  const c={telegramId:42,isMember:false,financeProfile:null,tgBackFired:0,
    document:{addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:k=>events.delete(k)},
    waitProfile:async()=>{},loadProfile:{pending:new Map([['42',pending]])},
    openPaywall:()=>actions.push('pay'),openAccessRecovery:mode=>actions.push(mode),
    savedSessionToken:()=>true,ClubIntroduction:{loaded:()=>true,active:()=>true}};
  c.window=c;
  vm.runInNewContext(html.slice(html.indexOf('async function openIntroEntry('),html.indexOf('function nbFromUrl(')),c);
  return {c,events,actions,release,open:key=>c.openIntroEntry(key,()=>actions.push(key))};
}
for(const key of ['nb_channel','nb_chat','introduction','introduction_steps','introduction_video','welcome']){
  test(key+' survives the profile grace period without a second profile read',async()=>{
    const f=entry(),done=f.open(key);
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(f.actions,[]);
    f.c.isMember=true;f.release();await done;
    assert.deepEqual(f.actions,[key]);assert.equal(f.events.size,0);
  });
}
test('do not follow a stale invitation after navigation or a change of identity',async()=>{
  for(const leave of [f=>f.events.get('click')(),f=>f.c.tgBackFired++,f=>f.c.telegramId=99]){
    const f=entry(),done=f.open('nb_chat');
    await new Promise(resolve=>setImmediate(resolve));
    leave(f);f.c.isMember=true;f.release();await done;
    assert.deepEqual(f.actions,[]);assert.equal(f.events.size,0);
  }
});
test('unknown profile is not a guest, confirmed guest cannot enter',async()=>{
  for(const known of [false,true]){
    const f=entry();if(known)f.c.financeProfile={id:'42',member:false};
    f.release();await f.open('nb_channel');
    assert.deepEqual(f.actions,[known?'pay':'profile']);
  }
});
test('web can restore its first identity while the link waits',async()=>{
  const f=entry();f.c.telegramId=null;
  f.c.waitProfile=async()=>{f.c.telegramId=42;f.c.isMember=true;};
  await f.open('introduction');assert.deepEqual(f.actions,['introduction']);
});
test('failed steps offer recovery instead of legacy registration',async()=>{
  const f=entry();f.c.isMember=true;
  f.c.ClubIntroduction={loaded:()=>false,load:async()=>false};
  await f.open('introduction_steps');assert.deepEqual(f.actions,['intro']);
});
