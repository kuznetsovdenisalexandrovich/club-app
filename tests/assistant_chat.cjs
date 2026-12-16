const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');

function part(from, to) {
  const start = html.indexOf(from), end = html.indexOf(to, start);
  assert.ok(start >= 0 && end > start, from);
  return html.slice(start, end);
}
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return {resolve, promise};
}

function setup() {
  const elements = new Map(), requests = [], played = [];
  function get(id) {
    if (!elements.has(id)) {
      const flags = new Set();
      elements.set(id, {
        value: '', style: {}, children: [], focus() {}, remove() {},
        classList: {add: x => flags.add(x), remove: x => flags.delete(x), contains: x => flags.has(x)},
        appendChild(el) { this.children.push(el); },
      });
    }
    return elements.get(id);
  }
  const library = [{slug:'original'}];
  const c = {
    console, AbortController, telegramId:7, isPaused:false, isMember:true, tourActive:false,
    document:{getElementById:get, querySelector:get, createElement:()=>({remove(){}})},
    lectureRecordingAccess:()=>true, escapeHtml:String, esc2:String, tf:()=>'', t:k=>k, track(){}, actionIdent:()=>({telegram_id:7}),
    nbEvent(){}, hideOnbTip(){}, onbHelpAfterAi(){}, renderLevelCard(){},
    renderedItems:library, allLectures:[{slug:'other', has_audio:true}],
    plAudio:{duration:150}, plPendingSeek:null, LISTEN_ICON:'', API_URL:'https://test.invalid',
    playLecture(i,src) { played.push([c.cardList(src)[i].slug, c.plPendingSeek.sec]); },
    lecCardHtml:(l,i,src)=>src+':'+i+':'+l.slug,
    apiRequest(url, opts, timeout) {
      const request = {...deferred(), url, opts, timeout};
      requests.push(request);
      return request.promise;
    }
  };
  vm.runInNewContext([
    part('function cardList(src)', 'let savedSlugs'),
    part('function openAiPopup(from)', 'async function aiSupport('),
    part('async function askAiLegacy(', 'function aiParsePicks('),
    part('function aiParsePicks(', 'function aiFirstSaveHint('),
    part('function plTimecodeToSeconds(', 'function lecSquareCover('),
    part('function ggTimecodeSeconds(', 'function ggOpenMaterial('),
    'this.chat = aiChat;'
  ].join('\n'),c);
  c.openAiPopup();
  return {c, requests, played, library, input:get('ai-question-input'), chat:get('ai-chat')};
}
test('draft survives back and reopening for the same viewer only', () => {
  const {c,input}=setup();
  input.value='draft';
  c.closeAiPopup();
  c.openAiPopup('profile');
  assert.equal(input.value,'draft');
  c.closeAiPopup();
  c.telegramId=8;
  c.openAiPopup();
  assert.equal(input.value,'');
});

test('late response leaves library unchanged and each follow-up keeps its own audio offset', async () => {
  const {c,requests,played,chat,library}=setup();
  const first=c.aiSend('first');
  c.closeAiPopup();
  requests[0].resolve({reply:'one',lectures:'other@01:25,other@01:25'});
  await first;
  c.openAiPopup();
  const second=c.aiSend('second');
  requests[1].resolve({reply:'two',lectures:'other@02:15'});
  await second;
  const extras=chat.children.filter(x=>x.innerHTML.includes('assistant:0:other'));
  assert.equal(extras.length,2);
  assert.equal(c.chat.items.length,1);
  for (const el of extras) {
    const matches=el.innerHTML.match(/aiListenAt\(\d+,\d+\)/g);
    assert.equal(matches.length,1);
    vm.runInNewContext(matches[0],c);
  }
  assert.deepEqual(played,[['other',85],['other',135]]);
  assert.equal(c.cardList('lib'),library);
});

test('old response cannot write into or unblock a new conversation', async () => {
  const {c,requests}=setup();
  const old=c.aiSend('old');
  c.aiChatReset(true);
  assert.ok(requests[0].opts.signal.aborted);
  const next=c.aiSend('new');
  requests[0].resolve({reply:'old',lectures:'other@01:25'});
  await old;
  assert.equal(c.chat.busy,true);
  assert.equal(c.chat.history.length,0);
  assert.equal(c.chat.items.length,0);
  requests[1].resolve({reply:'fresh'});
  await next;
  assert.equal(c.chat.history[1].content,'fresh');
});

test('reset while loading lecture metadata ignores stale cards in either search mode', async () => {
  for (const legacy of [false,true]) {
    const {c}=setup(), loading=deferred(), started=deferred();
    c.allLectures=[];
    c.loadLibrary=()=>{started.resolve();return loading.promise;};
    c.apiRequest=async url=>{
      if (!legacy) return {reply:'ok',lectures:'other'};
      if (url.endsWith('/assistant/chat')) throw Object.assign(Error('Помощник сейчас выключен'),{status:503});
      return {kind:'sales',lectures:'other'};
    };
    const pending=c.aiSend('old');
    await started.promise;
    c.aiChatReset(true);
    c.allLectures=[{slug:'other'}];
    loading.resolve();
    await pending;
    assert.equal(c.chat.items.length,0);
    assert.equal(c.chat.history.length,0);
  }
});

test('failed requests restore input without clobbering later edits or resending to legacy', async () => {
  for (const status of [0,403,503]) {
    const {c,input}=setup();
    let calls=0;
    c.apiRequest=async (url, opts, timeout)=>{
      calls++;
      assert.ok(timeout>0 && opts.rfNoRetry);
      throw Object.assign(Error('unavailable'),{status});
    };
    input.value='original';
    await c.askAi();
    assert.equal(input.value,'original');
    const again=c.askAi();
    input.value='new draft';
    await again;
    assert.equal(input.value,'new draft');
    assert.equal(calls,2);
    assert.equal(c.chat.busy,false);
  }
});

test('prefer valid chapters to excerpts, within audio duration', () => {
  const {c}=setup();
  const lec={timecodes:['02:00','1:25','01:25','02:30','3:00','1:76'].map(time=>({time,label:'chapter'}))};
  assert.deepEqual(Array.from(c.plMarksOf(lec),m=>m.t),[85,120]);
  lec.key_insights=[{timecode:'00:25',insight:'original'}];
  assert.deepEqual(Array.from(c.plMarksOf(lec),m=>m.t),[85,120]);
  lec.timecodes=[];
  assert.deepEqual(Array.from(c.plMarksOf(lec),m=>m.t),[]);
});

function feedbackSetup(ident = {telegram_id:7}) {
  const requests = [], chat = {session:'a', owner:7};
  const env = {
    aiChat:chat, telegramId:7, aiIdent:()=>ident, ggGuestKey:()=>'guest-key',
    API_URL:'https://test.invalid', t:k=>k,
    apiRequest(url, opts, timeout) {
      const request = {...deferred(), url, opts, timeout};
      requests.push(request);
      return request.promise;
    }
  };
  vm.runInNewContext(part('function aiCurrent(', 'function aiFmt(') +
    part('async function aiFeedback(', '/* Кнопки помощника'), env);
  const buttons = [{},{}];
  const box = {
    isConnected:true, dataset:{turn:'19',feedbackToken:'receipt'}, textContent:'',
    querySelectorAll:()=>buttons, getAttribute(k){return this[k];},
    setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];}
  };
  buttons.forEach(el=>el.parentNode=box);
  return {requests, chat, box, buttons, vote:i=>env.aiFeedback(buttons[i], i ? -1 : 1)};
}

test('feedback waits for confirmation and ignores double taps, including opposite votes',async()=>{
  const {vote,requests,box,buttons}=feedbackSetup();
  const first=vote(0);
  await vote(1);
  assert.equal(requests.length,1);
  assert.equal(box.textContent,'');
  assert.ok(buttons.every(b=>b.disabled));
  assert.equal(requests[0].timeout,10000);
  assert.equal(requests[0].opts.rfNoRetry,true);
  assert.deepEqual(JSON.parse(requests[0].opts.body),{turn_id:19,value:1,feedback_token:'receipt',telegram_id:7});
  requests[0].resolve({status:'ok'});
  await first;
  assert.equal(box.textContent,'ai.thanks');
});

test('missing confirmation allows manual retry with guest receipt or VK identity',async()=>{
  for(const ident of [{},{vk_id:17}]){
    const {vote,requests,box,buttons}=feedbackSetup(ident);
    const first=vote(0);
    requests[0].resolve({});
    await first;
    assert.ok(buttons.every(b=>!b.disabled));
    assert.match(buttons[0].textContent,/Повторить/);
    const again=vote(1);
    const data=JSON.parse(requests[1].opts.body);
    assert.deepEqual(data,{turn_id:19,feedback_token:'receipt',value:-1,...(ident.vk_id?ident:{guest_key:'guest-key'})});
    requests[1].resolve({status:'ok'});
    await again;
    assert.equal(box.textContent,'ai.thanks');
  }
});

test('network failure leaves both choices available and a late reply cannot confirm a new chat',async()=>{
  const {vote,requests,box,buttons,chat}=feedbackSetup();
  const failed=vote(1);
  requests[0].resolve(Promise.reject(Error('offline')));
  await failed;
  assert.ok(buttons.every(b=>!b.disabled));
  assert.equal(box.textContent,'');
  const late=vote(1);
  chat.session='other';
  requests[1].resolve({status:'ok'});
  await late;
  assert.equal(box.textContent,'');
});
