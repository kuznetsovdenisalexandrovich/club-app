const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');const source=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');const code=source.slice(source.indexOf('let pointsFeedFlight ='),source.indexOf('async function submitDonation(){'));
function env(api,peer=7){const box={innerHTML:'Загрузка...',classList:{add(){}}};const c={document:{getElementById:()=>box},telegramId:peer,isMember:true,rewardsBalanceEpoch:0,API_URL:'https://test',apiRequest:api,escapeHtml:v=>String(v).replaceAll('<','&lt;'),t:k=>k,tf:(k,o)=>k+o.n};vm.createContext(c);vm.runInContext(code,c);return{c,box}}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{resolve,reject,promise}}
test('guest finishes without sending a history request',async()=>{let calls=0;const e=env(()=>{calls++},null);await e.c.loadPointsFeed();assert.equal(calls,0);assert.match(e.box.innerHTML,/после входа/);assert.doesNotMatch(e.box.innerHTML,/Загрузка/)});
test('failed and malformed responses offer explicit retry, then show entries',async()=>{let calls=0;const e=env(async()=>{calls++;if(calls===1)throw Error('offline');if(calls===2)return{};return{items:[{label:'<lecture>',amount:-50,at:'12.12.2026'}]}});for(let i=0;i<2;i++){await e.c.loadPointsFeed();assert.match(e.box.innerHTML,/Попробовать ещё раз/)}await e.c.loadPointsFeed();assert.match(e.box.innerHTML,/−50/);assert.match(e.box.innerHTML,/&lt;lecture>/);assert.doesNotMatch(e.box.innerHTML,/Попробовать/)});
test('concurrent openings share one request and do not retry automatically',async()=>{const d=deferred();let calls=0;const e=env(()=>{calls++;return d.promise});const a=e.c.loadPointsFeed(),b=e.c.loadPointsFeed();assert.equal(calls,1);d.reject(Error('offline'));await Promise.all([a,b]);assert.equal(calls,1);assert.match(e.box.innerHTML,/Попробовать/)});
test('late history cannot overwrite another account or guest state',async()=>{const d=deferred();const e=env(()=>d.promise);const pending=e.c.loadPointsFeed();e.c.telegramId=null;await e.c.loadPointsFeed();d.resolve({items:[{label:'Private old entry',amount:3}]});await pending;assert.doesNotMatch(e.box.innerHTML,/Private/);assert.match(e.box.innerHTML,/после входа/)});
test('empty valid history is an empty state, not an error',async()=>{const e=env(async()=>({items:[]}));await e.c.loadPointsFeed();assert.match(e.box.innerHTML,/feed_empty/);assert.doesNotMatch(e.box.innerHTML,/Попробовать/)});

test('a balance change starts a fresh history request, even with an older one pending',async()=>{
 for(const staleFails of [false,true]){
  const old=deferred(),fresh=deferred();
  let calls=0;
  const {c,box}=env(()=>++calls===1?old.promise:fresh.promise);
  const a=c.loadPointsFeed();
  c.rewardsBalanceEpoch++;
  const b=c.loadPointsFeed(),duplicate=c.loadPointsFeed();
  assert.equal(calls,2);
  fresh.resolve({items:[{label:'Награда',amount:-1500}]});
  await Promise.all([b,duplicate]);
  if(staleFails)old.reject(Error('offline'));
  else old.resolve({items:[{label:'old',amount:50}]});
  await a;
  assert.match(box.innerHTML,/−1500/);
  assert.doesNotMatch(box.innerHTML,/old|feed_fail/);
 }
});

test('a superseded response finishing first cannot clear the new history request',async()=>{
 const old=deferred(),fresh=deferred();
 let calls=0;
 const {c,box}=env(()=>++calls===1?old.promise:fresh.promise);
 const a=c.loadPointsFeed();
 c.rewardsBalanceEpoch++;
 const b=c.loadPointsFeed();
 old.resolve({items:[{label:'previous',amount:50}]});
 await a;
 assert.doesNotMatch(box.innerHTML,/previous/);
 const concurrent=c.loadPointsFeed();
 assert.equal(calls,2);
 fresh.resolve({items:[{label:'Начисление',amount:1000}]});
 await Promise.all([b,concurrent]);
 assert.match(box.innerHTML,/\+1000/);
});
