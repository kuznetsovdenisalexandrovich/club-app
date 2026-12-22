const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const range=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const source=range('async function fetchListMembership()', '/* ══ ОТВЕТЫ ПОДДЕРЖКИ')+
  range('const notificationUpdates=', '/* ⚠️ ПРИОРИТЕТ')+
  range('var nbCalPending =', '/* ══ v395:');
const key='l2100153';
function fixture(){
  const calls=[],links=[],errors=[];
  const cfg={key,on_trigger:'live_events_on',off_trigger:'live_events_off'};
  const c=vm.createContext({
    API_URL:'https://test.invalid',telegramId:12,isMember:true,
    actionIdent:()=>({telegram_id:c.telegramId}),actionIdentQuery:()=> 'telegram_id='+c.telegramId,
    notificationPending:new Set(),NOTIF_LISTS:[cfg],listMembership:{[key]:'False'},
    document:{getElementById:()=>({classList:{add(){},remove(){}}})},navigator:{userAgent:'Android'},
    openUrl:url=>links.push(url),loadNotifications(){},setTimeout:f=>f(),
    apiRequest:async(url,params)=>{calls.push(JSON.parse(params.body));return {status:'done'}},
    fetchWithTimeout:async()=>({ok:true}),fetch:async()=>({json:async()=>({status:'done',result:{[key]:'False'}})})
  });
  vm.runInContext(source,c);
  return {c,calls,links,errors,enable:()=>c.enableCalendarAlerts(text=>errors.push(text))};
}
test('cancel and stale Android calendar choices cannot subscribe, grant points or open a link',()=>{
  const {c,calls,links}=fixture();
  c.nbRemindLive('event:1');c.nbCalClose();c.nbCalPick('file');
  c.nbRemindLive('event:2');c.telegramId++;c.nbCalPick('google');
  assert.deepEqual(calls,[]);assert.deepEqual(links,[]);
});
test('calendar selection opens immediately and enables alerts once without toggling an active setting',async()=>{
  const {c,calls,links,enable}=fixture();
  c.nbRemindLive('event:1');c.nbCalPick('google');c.nbCalPick('file');
  assert.deepEqual(links,['https://test.invalid/onb/calendar-sub?to=google']);
  assert.equal(c.listMembership[key],'False');
  await enable();await new Promise(r=>setImmediate(r));await enable();
  assert.equal(c.listMembership[key],'True');
  assert.equal(calls.filter(a=>a.action==='live_events_on').length,1);
  assert.equal(calls.filter(a=>a.key==='event:1').length,1);
});
test('rejected and unconfirmed saves leave alerts off and allow retry',async()=>{
  const {c,enable,errors}=fixture();
  for(const status of ['failed','pending']){
    c.apiRequest=async()=>({status});
    await enable();assert.equal(c.listMembership[key],'False');assert.equal(c.notificationPending.size,0);
  }
  assert.equal(errors.length,2);
  c.apiRequest=async()=>({status:'done'});await enable();assert.equal(c.listMembership[key],'True');
});
test('a late list read cannot undo a confirmed reminder and a late save cannot switch accounts',async()=>{
  const {c,enable}=fixture();
  let resolve;
  const request=c.apiRequest;
  c.apiRequest=(url,options)=>url.includes('action=check_lists')?new Promise(r=>resolve=r):request(url,options);
  const old=c.fetchListMembership();await new Promise(r=>setImmediate(r));
  await enable();
  resolve({status:'done',result:{[key]:'False'}});await old;
  assert.equal(c.listMembership[key],'True');
  c.listMembership={[key]:'False'};
  const write=enable();c.telegramId++;await write;
  assert.equal(c.listMembership[key],'False');
});
test('a failed list request never polls a previous response',async()=>{
  for(const start of [null,{status:'failed'},{}]){
    const {c}=fixture();
    c.listMembership=null;
    let requests=0;
    c.apiRequest=async()=>{requests++;if(!start)throw Error('HTTP 503');return start};
    assert.equal(await c.fetchListMembership(),null);
    assert.equal(requests,1);
    assert.equal(c.listMembership,null);
  }
});
test('native notification lists render immediately and queued lists wait for confirmation',async()=>{
  for(const status of ['done','pending']){
    const {c}=fixture();
    let waits=0;
    c.setTimeout=f=>{waits++;f()};
    c.apiRequest=async(url,o)=>o.method==='POST'?{status}:{status:'done',result:{[key]:'True'}};
    assert.equal((await c.fetchListMembership())[key],'True');
    assert.equal(waits,status==='done'?0:1);
  }
});
