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
        querySelectorAll(selector) { return this.children.filter(x => x.className?.split(' ').includes(selector.slice(1))); },
        value: '', style: {}, children: [], focus() {}, remove() {},
        classList: {add: x => flags.add(x), remove: x => flags.delete(x), contains: x => flags.has(x)},
        appendChild(el) {
          this.children.push(el);
          el.remove=()=>{this.children=this.children.filter(child=>child!==el)};
        },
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
    part('function openAiPopup(from)', '/* Кнопки помощника'),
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

test('a normal assistant reply has no rating controls or leftover starter chips',async()=>{
  const {c,requests,chat,input}=setup();
  assert.ok(chat.querySelectorAll('.ai-intro').length);
  input.value='first';
  const sent=c.askAi();
  requests[0].resolve({reply:'Answer',turn_id:19,feedback_token:'receipt',actions:[]});
  await sent;
  assert.equal(chat.querySelectorAll('.ai-intro').length,0);
  assert.equal(chat.querySelectorAll('.ai-extra').length,0);
  assert.equal(chat.children.length,2);
  assert.equal(chat.children[1].innerHTML,'Answer');
  assert.equal(requests.length,1);
});

test('only an offered handoff uses the receipt and requires a confirmed support ticket',async()=>{
  const {c,requests,chat}=setup();
  const question=c.aiSend('help');
  requests[0].resolve({reply:'Need help?',turn_id:19,feedback_token:'receipt',
    actions:[{do:'support'}],support_inline:true});
  await question;
  const extra=chat.children.at(-1).innerHTML;
  assert.equal((extra.match(/<button/g)||[]).length,1);
  assert.match(extra,/data-feedback-token="receipt"/);
  assert.match(extra,/aiSupport/);
  assert.equal(requests.length,1);
  const el={dataset:{turn:'19',feedbackToken:'receipt'}};
  const first=c.aiSupport(el);
  await c.aiSupport(el);
  assert.equal(requests.length,2);
  assert.equal(requests[1].url,'https://test.invalid/assistant/support');
  assert.deepEqual(JSON.parse(requests[1].opts.body),{turn_id:19,feedback_token:'receipt',telegram_id:7});
  requests[1].resolve({saved:true});
  await first;
  assert.equal(el.disabled,false);
  const retry=c.aiSupport(el);
  requests[2].resolve({saved:true,message_id:7});
  await retry;
  assert.equal(el.disabled,true);
  assert.match(el.textContent,/№7/);
});

test('new chat clears context but keeps unsent input only for the same person',()=>{
  const {c,input}=setup();
  input.value='draft';
  c.chat.history.push({role:'user',content:'sent'});
  c.aiChatReset(true);
  assert.equal(input.value,'draft');
  assert.equal(c.chat.history.length,0);
  c.telegramId=8;
  c.aiChatReset(true);
  assert.equal(input.value,'');
});

test('new chat is in the header and the composer is the last action',()=>{
  const sheet=part('<div class="sched-popup" id="ai-popup"', '</button>\n    </div>\n  </div>');
  assert.ok(sheet.includes('id="ai-new-link"') && sheet.indexOf('id="ai-new-link"') < sheet.indexOf('id="ai-chat"'));
  assert.doesNotMatch(html,/class="ai-fb"|onclick="aiFeedback\(/);
});

test('lesson summary has one direct action and uses the existing gated viewer', async () => {
  const {c,requests,chat,library}=setup();
  const question=c.aiSend('Выжимка занятия');
  assert.equal(JSON.parse(requests[0].opts.body).summary_links,true);
  requests[0].resolve({reply:'Lesson',lectures:'other',summary_slug:'other'});
  await question;
  const h=chat.children.at(-1).innerHTML;
  assert.match(h,/aiOpenSummary\(this\)/);
  assert.doesNotMatch(h,/assistant:0:other|digest/);
  const opened=[];
  c.openInsightsModal=(i,src)=>opened.push(c.cardList(src)[i].slug);
  c.allLectures[0].key_insights=[{insight:'Original'}];
  await c.aiOpenSummary({dataset:{slug:'other'},isConnected:true});
  assert.deepEqual(opened,['other']);
  assert.deepEqual(library,[{slug:'original'}]);
});

test('missing summary retries in place and a late catalogue cannot reopen a closed chat', async () => {
  const {c}=setup(),button={dataset:{slug:'other'},isConnected:true};
  let opened=0;
  c.openInsightsModal=()=>opened++;
  c.loadLibrary=async()=>{};
  await c.aiOpenSummary(button);
  assert.match(button.textContent,/повторить/);
  assert.equal(button.disabled,false);
  const load=deferred();
  c.loadLibrary=()=>load.promise;
  const pending=c.aiOpenSummary(button);
  c.closeAiPopup();
  c.openAiPopup();
  c.allLectures[0].key_insights=[{insight:'Original'}];
  load.resolve();
  await pending;
  assert.equal(opened,0);
  await c.aiOpenSummary(button);
  assert.equal(opened,1);
});

test('Help covers the assistant until Back, but a new destination or owner dismisses it',async()=>{
  for (const mode of ['back','route','other viewer']){
    const events=[];
    const card={focus:()=>{events.push('card');ctx.document.activeElement=card}};
    const chat={inert:false,classList:{contains:()=>true}};
    let open=false;
    const overlay={classList:{add(){open=true},remove(){open=false},contains:()=>open}};
    const ctx={
      aiChat:{owner:1},telegramId:1,hdOpenSecs:new Set(),hdHistory:[],hdVisit:0,
      document:{
        getElementById:id=>id==='hd-overlay'?overlay:{replaceChildren(){},focus(){}},
        querySelector:s=>s==='#ai-popup-overlay.open'?chat:{setAttribute(){}},querySelectorAll:()=>[]
      },
      closeClubVideoFullscreen(){},helpDocsLoad(){},helpDocsSetSideOpen(){},helpDocsSyncThemeIcon(){},helpDocsPauseVideos(){},helpDocsToggleSide(){},
      howtoBack:()=>false,closeAiPopup:()=>events.push('close')
    };
    vm.runInNewContext([
      part('async function nbOpenHelpArticle(', 'async function renderAiAnswerCards('),
      part('let hdOrigin = null;', 'function helpDocsNavigate('),
      part('function openHelpDocs(', 'function helpDocsSyncThemeIcon(')
    ].join('\n'),ctx);
    await ctx.nbOpenHelpArticle('start','welcome',card);
    assert.ok(open && chat.inert);
    assert.deepEqual(events,['card']);
    if(mode==='other viewer')ctx.telegramId=2;
    ctx.closeHelpDocs(mode!=='route');
    assert.ok(!open && !chat.inert);
    if(mode==='back')assert.deepEqual(events,['card','card']);
    else assert.deepEqual(events,['card','close']);
  }
});
