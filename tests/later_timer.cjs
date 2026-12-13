const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const source = html.slice(html.indexOf('let tzOffsetMin = null'), html.indexOf('// Per-message attribution'));
function setup(){
  const nodes = {}, calls = [];
  function get(id){
    return nodes[id] ??= {
      id, classList:{contains:()=>true}, querySelector:get, querySelectorAll:()=>[],
      innerHTML:'', textContent:'', focus(){}
    };
  }
  const c = {
    telegramId:7, API_URL:'https://test.invalid', crypto:require('node:crypto'),
    document:{getElementById:get,querySelector:get},
    t:key=>key==='later.done_sub'?'Напомню {когда}':key, escapeHtml:String,track(){},
    apiRequest:(url,opts)=>new Promise(resolve=>calls.push({url,headers:opts.headers,body:JSON.parse(opts.body),resolve})),
  };
  vm.createContext(c);
  const run = script=>vm.runInContext(script,c);
  run(source);
  run("Date.now=()=>Date.parse('2026-12-13T18:24:30Z');tzOffsetMin=180;laterPick='custom';laterDay='1';laterHour='15';laterMinute='45'");
  return {c,get,calls,run};
}

test('reminder options respect 10–22 local hours and do not silently move a past choice',()=>{
  const {c}=setup();
  const clock = time=>new Date('2026-12-31T'+time+':00Z');
  const keys = time=>Array.from(c.laterOptions(clock(time)),o=>o.key);
  assert.deepEqual(keys('08:59'),['today','evening']);
  assert.deepEqual(keys('09:00'),['hour','evening']);
  assert.deepEqual(keys('20:59'),['hour','morning']);
  assert.deepEqual(keys('21:00'),['morning']);
  assert.deepEqual(keys('23:30'),['morning']);
  assert.equal(c.laterPayload(clock('21:00'),'hour'),null);
  assert.equal(c.laterPayload(clock('20:59'),'hour').minutes,60);
  assert.equal(c.laterPayload(clock('21:00'),'custom','0','20','45'),null);
  assert.equal(c.laterPayload(clock('21:00'),'custom','1','22','00'),null);
  assert.equal(c.laterPayload(clock('21:00'),'morning').at_local,'2027-01-01T10:00:00');
});

test('manual time takes priority over late automatic detection including fractional time zones',async()=>{
  const {c,run,calls} = setup();
  const auto = c.sendTimezone('auto',180), manual=c.sendTimezone('manual',345);
  calls[1].resolve({ok:true,offset_min:345});
  assert.equal(await manual,true);
  calls[0].resolve({ok:true,offset_min:180});
  await auto;
  assert.equal(run('tzOffsetMin'),345);
  assert.equal(c.tzNameFor(345),'UTC+5:45');
  assert.equal(c.personNow().toISOString(),'2026-12-14T00:09:30.000Z');
  const retry = c.sendTimezone('manual',195);
  calls[2].resolve({ok:false,offset_min:195});
  assert.equal(await retry,false);
  assert.equal(run('tzOffsetMin'),345);
});

test('tomorrow and selected time survive redraw and the generic link requests the last nudge',async()=>{
  const {c,get,calls} = setup();
  c.renderLaterTimer();
  const form = get('later-options').innerHTML;
  assert.match(form,/id="later-day" onchange="laterDay=this.value"/);
  assert.match(form,/value="1" selected/);
  assert.match(form,/<option selected>15<\/option>/);
  assert.match(form,/<option selected>45<\/option>/);
  const first=c.laterConfirm();
  await c.laterConfirm();
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0].body,{telegram_id:7,kind:'',at_local:'2026-12-14T15:45:00'});
  calls[0].resolve({});
  await first;
  assert.equal(get('later-note').textContent,'later.error');
  assert.equal(get('later-options').innerHTML,form);
  const retry=c.laterConfirm();
  const key=calls[0].headers['Idempotency-Key'];
  assert.ok(key);
  assert.equal(calls[1].headers['Idempotency-Key'],key);
  calls[1].resolve({ok:true,когда_у_него:'14.12 15:45',что_придёт:'pay_failed'});
  await retry;
  assert.match(get('later-options').innerHTML,/Напомню 14.12 15:45/);
});

test('close and reopen while saving cannot turn the new reminder into an old receipt',async()=>{
  const {c,get,calls,run}=setup();
  const first=c.laterConfirm();
  run("laterSession++;laterHour='17'");
  calls[0].resolve({ok:true,когда_у_него:'14.12 15:45'});
  await first;
  assert.doesNotMatch(get('later-options').innerHTML,/Напомню/);
  const next=c.laterConfirm();
  assert.notEqual(calls[1].headers['Idempotency-Key'],calls[0].headers['Idempotency-Key']);
  calls[1].resolve({ok:true,когда_у_него:'14.12 17:45'});
  await next;
  assert.match(get('later-options').innerHTML,/17:45/);
});

test('anonymous browser entry offers the Telegram link without posting a reminder',async()=>{
  const {c,get,calls}=setup();
  c.telegramId=null;
  c.BOT_LINK='https://t.me/example_bot';
  c.renderLaterTimer();
  assert.match(get('later-options').innerHTML,/example_bot\/app\?startapp=later/);
  await c.laterConfirm();
  assert.equal(calls.length,0);
});
