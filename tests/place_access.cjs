const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const section = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
const src = section('let placeOpenKey', '/* Точка входа для диплинков вида bonus_')
  + section('let paywallReturnPlace', 'function openDemoEntryPopup(')
  + section('function closePaywall(', '/* ══ v427: ПАУЗА');
const ready = {place_key:'archive', can_enter:true, title:'Архив'};
const invite = {ok:true, place_key:'archive', link:'https://t.me/+test'};
const response = (data,status=200) => ({ok:status===200,status,json:async()=>data});
function fixture(){
  const nodes={}, calls=[], urls=[], timers=new Set();
  const el=id=>nodes[id]??={style:{display:'block'},querySelector:()=>({}),classList:{
    values:new Set(),add(k){this.values.add(k)},remove(k){this.values.delete(k)},contains(k){return this.values.has(k)}
  }};
  const ctx=vm.createContext({
    API_URL:'https://fixture.invalid',AbortController,document:{getElementById:el},window:{},
    sessionHeaders:()=>({'X-Session-Token':'session'}),ivIdent:()=>({telegram_id:1,tg_init:'signed'}),
    setTimeout:fn=>{timers.add(fn);return fn},clearTimeout:fn=>timers.delete(fn),
    fetch:(url,opts)=>new Promise(resolve=>calls.push({url,opts,resolve})),
    t:k=>k,openUrl:url=>urls.push(url),track(){},appStartParam:()=>'place_archive',
    financeProfile:null,appDemoMode:true,isPaused:false,currentPlatform:()=>'tg'
  });
  vm.runInContext(src,ctx);
  const btn=el('place-popup-btn'),sub=el('place-popup-sub');
  async function start(){
    const task=ctx.openPlacePopup('archive');
    calls.at(-1).resolve(response(ready));
    await task;
  }
  return {ctx,calls,urls,timers,btn,sub,start,el};
}
test('signed read on launch, one invitation on tap, no late navigation after Back and reopening',async()=>{
  const {ctx,calls,urls,btn,start}=fixture();
  assert(ctx.placeFromUrl());
  assert.equal(calls.length,1);
  assert.deepEqual(JSON.parse(calls[0].opts.body),{place_key:'archive',tg_init:'signed',vk_query:''});
  assert.equal(calls[0].opts.headers['X-Session-Token'],'session');
  calls[0].resolve(response(ready));
  await new Promise(r=>setImmediate(r));
  const pending=btn.onclick();
  assert(btn.disabled);
  ctx.placeEnter('archive');
  assert.equal(calls.length,2);
  ctx.closePlacePopup();
  assert(calls[1].opts.signal.aborted);
  await start();
  calls[1].resolve(response(invite));
  await pending;
  assert.deepEqual(urls,[]);
  assert.equal(btn.disabled,false);
  const next=btn.onclick();
  calls[3].resolve(response(invite));
  await next;
  assert.deepEqual(urls,[invite.link]);
});
test('a late state failure cannot replace a newer result for the same key',async()=>{
  const {ctx,calls,start,btn}=fixture();
  const first=ctx.openPlacePopup('archive');
  await start();
  calls[0].resolve(response({},404));
  await first;
  assert.equal(btn.textContent,'place.enter');
});
test('state failures have a working retry and never mean denied access',async()=>{
  const {ctx,btn,calls,sub}=fixture();
  let task=ctx.openPlacePopup('archive');
  for(const r of [response({},503),response({}),response({...ready,place_key:'other'})]){
    calls.at(-1).resolve(r);
    await task;
    assert.equal(sub.textContent,'place.fail');
    task=btn.onclick();
  }
  calls.at(-1).resolve(response(ready));
  await task;
  assert.equal(btn.textContent,'place.enter');
  assert(calls.every(c=>c.url.endsWith('/state')));
});
test('the deadline covers the body and never follows a late invitation',async()=>{
  const {calls,start,timers,btn,urls}=fixture();
  await start();
  const pending=btn.onclick();
  let finish;
  calls[1].resolve({ok:true,status:200,json:()=>new Promise(r=>finish=r)});
  await new Promise(r=>setImmediate(r));
  [...timers][0]();
  assert(calls[1].opts.signal.aborted);
  assert.equal(btn.textContent,'place.retry');
  finish(invite);
  await pending;
  assert.deepEqual(urls,[]);
  assert.equal(calls.length,2);
});
test('membership recheck and paywall Back return to the exact place, leaving does not',async()=>{
  const {ctx,calls,btn,start,el,urls}=fixture();
  await start();
  const pending=btn.onclick();
  const denied={...ready,can_enter:false,need_membership:true};
  calls[1].resolve(response(denied,403));
  await pending;
  assert.equal(btn.textContent,'place.join');
  btn.onclick();
  assert(el('paywall-overlay').classList.contains('open'));
  ctx.closePaywall();
  assert.equal(JSON.parse(calls[2].opts.body).place_key,'archive');
  calls[2].resolve(response(denied));
  await new Promise(r=>setImmediate(r));
  btn.onclick();
  ctx.closePaywall(true);
  assert.equal(calls.length,3);
  assert.deepEqual(urls,[]);
});
test('lost and rate-limited invites are not retried by the screen without another click',async()=>{
  const {calls,btn,start,urls,sub}=fixture();
  await start();
  for(const [status,label] of [[502,'place.link_fail'],[429,'place.limit'],[404,'place.not_found']]){
    const pending=btn.onclick();
    calls.at(-1).resolve(response({},status));
    await pending;
    assert.equal(sub.textContent,label);
  }
  assert.equal(btn.style.display,'none');
  assert.equal(calls.length,4);
  assert.deepEqual(urls,[]);
});

test('archive and membership sheets keep a visible close control alongside native Back',()=>{
  const focus=section('function syncCompactFocus(', 'function appSyncNavigation(');
  const backdrop=section('function bindCompactBackdrop(', 'let queued=false;');
  for(const [overlay,panel,close] of [
    ['place-popup-overlay','place-popup','closePlacePopup'],
    ['paywall-overlay','paywall-popup','closePaywall']
  ]){
    const sheet=section('id="'+overlay+'"','\n</div>');
    assert(sheet.includes('data-compact-dialog'));
    assert(sheet.includes('if(event.target===this) '+close+'()'));
    assert(sheet.includes('id="'+panel+'" tabindex="-1" onkeydown='));
    assert(sheet.includes('aria-label="Закрыть" onclick="'+close+'()"><svg'));
    assert(focus.includes('#'+panel+','));
    assert(backdrop.includes('#'+panel+','));
  }
});
test('waiting for an invitation keeps focus inside the sheet and a retry is secondary',async()=>{
  const {ctx,calls,btn,el,start,urls}=fixture();
  await start();
  assert(btn.classList.contains('place-primary'));
  ctx.document.activeElement=btn;
  const panel=el('place-popup');
  panel.focus=options=>{assert.equal(options.preventScroll,true);ctx.document.activeElement=panel};
  const task=btn.onclick();
  assert.equal(ctx.document.activeElement,panel);
  assert(btn.disabled);
  calls.at(-1).resolve(response({},502));
  await task;
  assert.equal(btn.textContent,'place.retry');
  assert(!btn.classList.contains('place-primary'));
  assert.equal(calls.length,2);
  assert.deepEqual(urls,[]);
});
test('keyboard scroll stays in a long description, Escape still closes without an invite',async()=>{
  const {ctx,start,calls,el}=fixture();
  await start();
  let handled=0;
  ctx.scheduleDayKeys=(event,close)=>{if(event.key==='Escape')close()};
  const body={scrollHeight:480,clientHeight:100,scrollTop:0};
  const press=key=>ctx.placePopupKeys({key,currentTarget:{querySelector:()=>body},preventDefault:()=>handled++});
  press('PageDown');assert.equal(body.scrollTop,76);
  press('ArrowUp');assert.equal(body.scrollTop,44);
  press('Escape');
  assert.equal(handled,2);
  assert.equal(calls.length,1);
  assert(!el('place-popup-overlay').classList.contains('open'));
});
