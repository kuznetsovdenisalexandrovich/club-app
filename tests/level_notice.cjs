const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const section = (start, end) => {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert.ok(i >= 0 && j > i);
  return html.slice(i,j);
};
const flush = () => new Promise(resolve=>setImmediate(resolve));

function setup() {
  const requests=[], receipts=[], storage=new Map(), elements=new Map();
  function get(id) {
    if(!elements.has(id)){
      const classes=new Set();
      elements.set(id,{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},focus(){}});
    }
    return elements.get(id);
  }
  const c={
    document:{getElementById:get,querySelector:get},window:{matchMedia:()=>({matches:true})},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    apiRequest:url=>new Promise((resolve,reject)=>requests.push({url, resolve,reject})),
    fetch:async (url,opts)=>{receipts.push(JSON.parse(opts.body))},
    API_URL:'https://test.invalid', telegramId:100,rewardLevel:4,lifetimePoints:4321,
    t:k=>k==='legacy.title'?'Баллы из бота':'{баллы} / {уровень}',
    rewardPointsLabel:n=>n+' балл',rewardNumber:n=>Number(n).toLocaleString('ru-RU'),ivAskSoon(){},
  };
  vm.runInNewContext([
    section('function escapeHtml(s){','\n}')+'\n}',
    'const levelNoticeOwners = new Set();',
    section('function openLevelsPopup(){','/* ── Попап шагов')
  ].join('\n'),c);
  return {c,get,requests,receipts,storage,open:()=>get('level-up-overlay').classList.contains('open')};
}

const level={level:4,rewards:['Созвон','Созвон','A < B'],unlock_keys:['pdf','quizzes','personal_digest','insights','obsolete'],points_required:150};
test('level details never block profile initialization, first visit is silent',async()=>{
  const {c,requests,storage,open,get}=setup();
  assert.doesNotMatch(section('async function loadProfileData()', 'serverLevel = Math.min(u.onboarding_level'),/await .*\/levels/);
  c.notifyRewardLevel({});
  assert.equal(open(),false);assert.equal(requests.length,0);
  assert.equal(storage.get('level_up_shown_100'),'4');
  c.rewardLevel=5;
  assert.equal(c.notifyRewardLevel({}),undefined);
  assert.ok(open());assert.equal(requests.length,1);
  c.closeLevelUpPopup();
  c.openLevelsPopup();
  assert.equal(requests.length,1);
  requests[0].resolve([{...level,level:5}]);await flush();
  assert.ok(!open());assert.equal(get('level-up-unlocks').innerHTML,'');
  assert.match(get('levels-body').innerHTML,/персональная выжимка/);
  c.notifyRewardLevel({});assert.equal(open(),false);
});

test('same safe benefit names in celebration and level list, including unlock-only entries',async()=>{
  const {c,get,requests,storage}=setup();
  storage.set('level_up_shown_100','3');c.notifyRewardLevel({});
  requests[0].resolve([level]);await flush();
  c.renderLevels([level,{level:7,unlock_keys:['quizzes']}]);
  for(const name of ['level-up-unlocks','levels-body']){
    const h=get(name).innerHTML;
    assert.equal(h.match(/Созвон/g).length,1);assert.match(h,/A &lt; B/);
    assert.doesNotMatch(h,/obsolete|undefined|NaN|< B/);
    for(const text of ['Главные идеи','PDF-выжимок','персональная выжимка','Квизы'])assert.ok(h.includes(text));
  }
  assert.equal(get('levels-body').innerHTML.match(/Квизы/g).length,2);
  assert.equal((get('levels-body').innerHTML.match(/class="reward-cost"/g)||[]).length,1);
});
test('a late response does not replace another member’s bonus or confirm twice',async()=>{
  const {c,get,requests,storage,receipts}=setup();
  storage.set('level_up_shown_100','3');c.notifyRewardLevel({});
  c.telegramId=200;
  c.notifyRewardLevel({legacy_bonus_new:200});c.notifyRewardLevel({legacy_bonus_new:200});
  requests[0].resolve([level]);await flush();
  assert.equal(get('level-up-title').textContent,'Баллы из бота');
  assert.equal(get('level-up-subtitle').textContent,'200 / 4');
  assert.equal(get('level-up-unlocks').innerHTML,'');
  assert.deepEqual(receipts,[{telegram_id:200}]);
});
test('failed levels recover in the same list, no stale popup',async()=>{
  const {c,get,requests,storage,open}=setup();
  storage.set('level_up_shown_100','3');c.notifyRewardLevel({});
  c.closeLevelUpPopup();c.openLevelsPopup();
  requests[0].reject(new Error('offline'));await flush();
  assert.match(get('levels-body').innerHTML,/Попробовать/);
  const retry=c.loadLevels();requests[1].resolve([level]);await retry;
  assert.match(get('levels-body').innerHTML,/Созвон/);assert.ok(!open());
});
