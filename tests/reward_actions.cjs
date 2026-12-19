const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const range = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const code = range('function plural(n, one, few, many)', '\n}') + '\n}\n'
  + range('let rewardsEpoch =', '/* ── ЛЕНТА НАЧИСЛЕНИЙ');
const reward = {key:'lesson',title:'Занятие',kind:'request',affordable:true,cost:5000};
const cash = {...reward,affordable:false,cost:25000,cash_buy_available:true};
const deferred = () => {let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise}};
function fixture(api,storage = new Map()){
  const calls=[],opened=[],nodes={};
  const el=id=>nodes[id]??={classList:{add(){},remove(){},contains(){return false}}};
  const c=vm.createContext({
    telegramId:7,points:12000,API_URL:'https://example.test',crypto:require('node:crypto'),
    apiRequest:(url,opt)=>{calls.push({url,opt});return api(url,opt)},
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    window:{},document:{getElementById:el,querySelector:el},
    ClubPaymentNavigation:{isPayment:s=>s==='https://payform.ru/test'},openUrl:u=>opened.push(u),
    showToast(){},updateMenuPointsBadge(){},renderLevelCard(){},
    escapeHtml:s=>String(s).replaceAll('<','&lt;')
  });
  vm.runInContext(code,c);
  function open(r){
    const button=nodes['#reward-confirm-body .access-btn']={};
    const box={rewardData:{rewards:[r],peer:c.telegramId,points:c.points}};
    c.openRewardConfirm(0,{closest:()=>box});
    return button;
  }
  return {c,el,open,opened,calls};
}

test('rewards respect the catalogue, including level and cash locks',async()=>{
  const {c,el,open,calls}=fixture(()=>{throw Error()});
  for(const item of [{...cash,cash_buy_available:false},{...cash,level_locked:true,unlock_level:5}]){
    const btn=open(item);
    assert.doesNotMatch(el('reward-confirm-body').innerHTML,/confirmReward(Buy|Request)/);
    await c.confirmRewardBuy(btn);await c.confirmRewardRequest(btn);
  }
  assert.equal(calls.length,0);
  assert.doesNotMatch(c.rewardsListHtml({rewards:[{...reward,kind:'payment',title:'MONTH'},{...reward,title:'<i>'}]}),/MONTH|<i>/);
  assert.match(c.rewardPointsLabel(101),/101 балл$/);
});

test('one debit per click sequence, stable operation after timeout and reload',async()=>{
  const storage=new Map(), first=deferred();
  const a=fixture(()=>first.promise,storage);
  const btn=a.open(reward);
  const pending=a.c.confirmRewardRequest(btn);
  await a.c.confirmRewardRequest(btn);
  a.c.closeRewardConfirm();
  await a.c.confirmRewardRequest(a.open(reward));
  assert.equal(a.calls.length,1);
  first.resolve({});
  await pending;
  assert.equal(a.c.points,12000);
  const b=fixture(()=>({points_left:7000}),storage);
  await b.c.confirmRewardRequest(b.open(reward));
  const key=e=>e.calls[0].opt.headers['Idempotency-Key'];
  assert.ok(key(a));assert.equal(key(a),key(b));assert.equal(b.c.points,7000);
  assert.equal(storage.size,0);
  await b.c.confirmRewardRequest(b.open(reward));
  assert.notEqual(key(a),b.calls[1].opt.headers['Idempotency-Key']);
});

test('late checkout does not open over another dialog, and a mismatched price is refused',async()=>{
  const pending=deferred();
  const {c,opened,open}=fixture(()=>pending.promise);
  const p=c.confirmRewardBuy(open(cash));
  c.closeRewardConfirm();open(reward);
  pending.resolve({price:25000,link:'https://payform.ru/test'});
  await p;assert.deepEqual(opened,[]);
  for(const price of [50000,25000]){
    const f=fixture(()=>({price,link:'https://payform.ru/test'}));
    await f.c.confirmRewardBuy(f.open(cash));
    assert.equal(f.opened.length,Number(price===cash.cost));
  }
});

test('closed request still updates the same user, never another account',async()=>{
  for (const id of [7,9]){
    const wait=deferred(),{c,open}=fixture(()=>wait.promise);
    const p=c.confirmRewardRequest(open(reward));
    c.closeRewardConfirm();c.telegramId=id;
    wait.resolve({points_left:7000});await p;
    assert.equal(c.points,id===7?7000:12000);
  }
});

test('an earlier catalogue cannot replace a balance read after spending',async()=>{
  const wait=deferred(),{c,open}=fixture(url=>url.endsWith('request')?{points_left:7000}:wait.promise);
  const p=c.loadRewardsData();
  await c.confirmRewardRequest(open(reward));
  wait.resolve({points:12000,rewards:[reward]});
  assert.equal(await p,null);
});

test('reward request shows the cost and remaining balance before submission and after an error',async()=>{
  const wait=deferred(),{c,el,open,calls}=fixture(()=>wait.promise);
  const btn=open({...reward,cost:1500});
  assert.equal(btn.textContent,'Запросить награду');
  assert.match(el('reward-confirm-body').innerHTML.replace(/&nbsp;|\s/g,' '),/Спишем 1 500 баллов\. Останется 10 500\./);
  assert.equal(calls.length,0);
  c.document.activeElement=btn;
  const dialog=el('reward-confirm-modal');
  dialog.focus=()=>{c.document.activeElement=dialog};
  const pending=c.confirmRewardRequest(btn);
  assert.equal(btn.disabled,true);
  assert.equal(c.document.activeElement,dialog);
  wait.resolve({});
  await pending;
  assert.equal(btn.disabled,false);
  assert.equal(btn.textContent,'Запросить награду');
  assert.equal(c.points,12000);
});
