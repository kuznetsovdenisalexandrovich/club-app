const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function section(start, end) {
  const i=html.indexOf(start), j=html.indexOf(end,i);
  assert(i>=0 && j>i);
  return html.slice(i,j);
}
function reader() {
  const calls=[], elements={}, events=[];
  function element(){
    const classes=new Set();
    return {style:{display:'none'}, isConnected:true, querySelector(){return null},focus(){}, replaceChildren(){this.innerHTML=''},
      addEventListener(){},removeEventListener(){},classList:{add:k=>classes.add(k),contains:k=>classes.has(k),
      remove:(...ks)=>ks.forEach(k=>classes.delete(k)),toggle(){}}};
  }
  const get=id=>elements[id]??=element();
  const c={document:{getElementById:get,querySelector:()=>null,querySelectorAll:()=>[],body:element(),
      documentElement:{setAttribute(){},removeAttribute(){}}},window:{},telegramId:123,API_URL:'',hasNativeTgBack:()=>false,
    hideSplash(){},syncTgBackButton(){},appSyncNavigation(){},appSyncChrome(){},dgsShareBtnShow(){},
    t:key=>key,escapeHtml:String,dgsLinks:()=>'',dgsDayMon:()=>['1','янв'],DEEPLINKS:{},hasRealTg:()=>true,
    jsArg:JSON.stringify,setTimeout(){},track:k=>events.push(k),dgsEmpty:t=>events.push(t),
    apiRequest:url=>new Promise((resolve,reject)=>calls.push({url,resolve,reject}))};
  vm.createContext(c);
  vm.runInContext(section('let dgsMode  =','function dgsImageUrl')+
    section('async function openFeed(){','function feedGo(route)'),c);
  return {c,get,calls,events};
}
test('discard failed feed after Back and old success after reopening',async()=>{
  const {c,get,calls,events}=reader();
  const one=c.openFeed(); c.dgsBack(); calls[0].reject(Error()); await one;
  assert.deepEqual(events,[]);assert(!get('dgs').classList.contains('open'));
  const two=c.openFeed();c.closeDigest();const three=c.openFeed();
  calls[2].resolve({items:[{title:'current'}]});await three;
  calls[1].resolve({items:[{title:'stale'}]});await two;
  assert.match(get('dgs-pages').innerHTML,/current/);assert.deepEqual(events,['feed_open']);
});
test('feed distinguishes empty data from an invalid response and skips dead shortcuts',async()=>{
  const {c,get,calls,events}=reader();
  for(const payload of [{},{items:[]},{items:[{title:'Update',route:'retired'},{slug:'lesson',route:'library'}]}]){
    const p=c.openFeed();calls.at(-1).resolve(payload);await p;
  }
  assert.match(events[0],/не загрузились/);assert.equal(events[1],'feed.empty');
  assert.match(get('dgs-pages').innerHTML,/dgsOpenLecture/);
  assert.doesNotMatch(get('dgs-pages').innerHTML,/feedGo/);
});
test('Back during theme loading keeps the issue open and invalidates the response',async()=>{
  const {c,get,calls,events}=reader();
  vm.runInContext("dgsMode='issue';dgsSlug='dec';dgsOpenLayer()",c);
  const p=c.dgsPdfOpen();c.dgsBack();
  calls[0].resolve({themes:[{key:'a',state:'issue'}]});await p;
  assert.equal(get('dgs-pdf-sheet').style.display,'none');
  assert(get('dgs').classList.contains('open'));assert.deepEqual(events,[]);
  c.dgsBack();assert(!get('dgs').classList.contains('open'));
});
test('PDF success requires confirmed delivery, web uses a second tap',async()=>{
  const {c,calls,events}=reader();
  async function send(payload){
    const btn={dataset:{},isConnected:true};
    const p=c.dgsPdfSend(btn);calls.at(-1).resolve(payload);await p;
    return btn;
  }
  await send({});await send({ok:true,deliver:'link'});assert.deepEqual(events,[]);
  assert.equal((await send({ok:true,deliver:'tg'})).textContent,'digest.pdf_sent');
  c.hasRealTg=()=>false;
  const btn=await send({ok:true,deliver:'link',url:'https://example.test/one'});
  assert.match(calls.at(-1).url,/deliver=link/);
  assert.equal(btn.dataset.pdfUrl,'https://example.test/one');
  c.openUrl=url=>events.push(url);await c.dgsPdfSend(btn);
  assert.deepEqual(events,['digest_pdf_send','digest_pdf_send',btn.dataset.pdfUrl]);
});

test('only the verified digest cover has a public fallback, with one try per image',()=>{
  const c={escapeHtml:s=>s.replaceAll('"','&quot;')};
  vm.runInNewContext(section('function dgsImageUrl','async function openDigestShelf'),c);
  const old='https://api.youselllikeagod-magazine.ru/media/digest-decor/dg2-mv5znehm.jpg';
  for(const other of [old+'?private=yes','https://other.invalid/new.jpg','images/digest/new.jpg','x" alt="y']){
    assert.equal(c.dgsImageAttrs(other),'src="'+c.escapeHtml(other)+'"');
  }
  for(const url of [old,'images/digest/issue-2-cover.jpg']){
    const attrs=c.dgsImageAttrs(url);
    assert.match(attrs,/src="images\/digest\/issue-2-cover.jpg"/);
    assert.match(attrs,/data-dgs-cover="local" onerror="dgsCoverError\(this\)"/);
  }
  const classes=new Set(['dgs-issue-cover']),calls=[];
  const image={dataset:{dgsCover:'local'},style:{},parentElement:{classList:{contains:x=>classes.has(x),add:x=>classes.add(x)}},
    closest:q=>q==='#dgs.open',set src(url){calls.push(url)},remove(){this.removed=true}};
  c.dgsCoverError(image);
  assert.deepEqual(calls,['https://selectel-api.youselllikeagod-magazine.ru/media/digest-decor/dg2-mv5znehm.jpg']);
  assert.ok(classes.has('dgs-art'));assert.equal(image.dataset.dgsCover,'mirror');
  image.onload();assert.equal(image.style.visibility,'');
  c.dgsCoverError(image);assert.equal(calls.length,1);assert.ok(image.removed);
  image.dataset.dgsCover='local'; image.closest=()=>null;
  c.dgsCoverError(image);assert.equal(calls.length,1);
});
