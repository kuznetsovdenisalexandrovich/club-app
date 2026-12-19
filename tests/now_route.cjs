const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const code=html.slice(html.indexOf('function cancelNowRoute()'),html.indexOf('async function markLiveEnter()'));

function fixture(){
  const view={},button={textContent:'Войти'},calls=[],opened=[],errors=[],seen=[];
  const data={kind:'meeting',link:'https://test.invalid/member'};
  const c=vm.createContext({
    AbortController,API_URL:'',telegramId:42,isMember:true,
    document:{querySelector:q=>q==='.view.active'?view:button,getElementById:()=>({})},
    appBackLayer:()=>null,waitProfile:async()=>{},liveViewerRole:()=>c.isMember?'member':'guest',
    apiRequest:async(url,opts)=>{
      calls.push(url);
      return url.startsWith('/now?')?data:c.confirm(opts);
    },
    confirm:()=>({ok:true,link:'https://test.invalid/confirmed'}),
    openUrl:url=>opened.push(url),openLiveEntry:()=>seen.push('stream'),showLiveNothing:()=>seen.push('ended'),
    liveEntryUnavailable:msg=>errors.push(msg),openPaywall:()=>seen.push('guest'),
    t:k=>k,showToast(){},renderNowEventCard(){},closeNowEventPop(){},closeLiveEntryPopup(){}
  });
  vm.runInContext(code,c);
  return {c,button,data,calls,opened,errors,seen};
}

test('do not use a previous join link when the meeting ended, the payload is invalid or access is denied',async()=>{
  for(const status of [401,403,404,'malformed','ended']){
    const {c,opened,errors,seen}=fixture();
    c.confirm=()=>{
      if(status==='ended')return {ok:true,no_meeting:true};
      if(status==='malformed')return {ok:false,link:'https://test.invalid/stale'};
      throw Object.assign(new Error(),{status});
    };
    await c.openNowRoute('home');
    assert.deepEqual(opened,[]);
    if(status==='ended')assert.deepEqual(seen,['ended']);
    else assert.equal(errors.length,1);
  }
});
test('a guest or pending profile never sends a meeting click',async()=>{
  for(const pending of [true,false]){
    const {c,calls,opened,errors,seen}=fixture();
    c.isMember=false;
    if(pending)c.liveViewerRole=()=> 'pending';
    await c.openNowRoute();
    assert.equal(calls.length,1);
    assert.deepEqual(opened,[]);
    if(pending)assert.equal(errors.length,1);
    else assert.deepEqual(seen,['guest']);
  }
});
test('a failed status check offers retry, while transient attendance failures preserve the fresh member link',async()=>{
  const {c,opened,data,errors,seen}=fixture();
  const api=c.apiRequest;
  c.apiRequest=async()=>{throw new Error('offline')};
  await c.openNowRoute('popup');
  assert.equal(errors.length,1);
  assert.deepEqual(seen,[]);
  c.apiRequest=api;
  c.confirm=()=>{throw Object.assign(new Error(),{status:503})};
  await c.openNowRoute('retry');
  assert.deepEqual(opened,[data.link]);
  data.link='';
  await c.openNowRoute();
  assert.equal(errors.length,2);
  assert.equal(opened.length,1);
});
test('concurrent taps share a single join, and late responses cannot redirect the next view or account',async()=>{
  for(const action of ['stay','back','account','layer']){
    const {c,button,opened,calls}=fixture();
    let resolve;
    c.confirm=()=>new Promise(r=>resolve=r);
    const load=c.openNowRoute('home');
    await c.openNowRoute('home');
    await new Promise(r=>setImmediate(r));
    assert.equal(calls.length,2);
    assert.equal(button.disabled,true);
    if(action==='back')c.cancelNowRoute();
    if(action==='account')c.telegramId++;
    if(action==='layer')c.appBackLayer=()=>({el:{}});
    resolve({ok:true,link:'https://test.invalid/confirmed'});
    await load;
    assert.deepEqual(opened,action==='stay'?['https://test.invalid/confirmed']:[]);
    assert.equal(button.disabled,false);
    assert.equal(button.textContent,'Войти');
  }
});
test('the permanent link still delegates live and recorded broadcasts to their player',async()=>{
  for(const kind of ['live','record']){
    const {c,data,seen,calls}=fixture();data.kind=kind;
    await c.openNowRoute();
    assert.deepEqual(seen,['stream']);assert.equal(calls.length,1);
  }
});
