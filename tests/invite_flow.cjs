const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const range = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
function fixture(api,claimed=true){
  const nodes = {}, copied = [], toast = [];
  const node = id => nodes[id] ||= {classList:{add(){},remove(){}},closest(){return null},toggleAttribute(k,v){this[k]=v},focus(){},select(){},blur(){}};
  const link='https://t.me/club/app?startapp=';
  const data={link:link+'r_u12345678',claimed,variants:[
    {key:'lecture',texts:['Смотри {занятие}'],cta:'Смотреть',lectures:[
      {slug:'one',title:'Первое',link:link+'l_one_u12345678'},
      {slug:'two',title:'Второе',link:link+'l_two_u12345678'}]},
    {key:'film',texts:['Фильм'],cta:'Начать',link:link+'film_inv_u12345678'}]};
  const c={document:{getElementById:node},window:{},t:k=>k,escapeHtml:s=>s,track(){},data,api,
    copy:async s=>{copied.push(s);return true},notify:s=>toast.push(s),setTimeout(){},clearTimeout(){}};
  vm.createContext(c);
  vm.runInContext(range('let ivData = null;', '/* Диплинк `invite`')+
    'ivData=data;ivVariants=ivBuildVariants();ivApi=api;ivCopy=copy;ivToast=notify;',c);
  return {c,copied,toast,node,data};
}
test('offline post keeps selected lecture, edits and referral, not the general link', async()=>{
  const {c,copied,data}=fixture(async()=>{throw Error('offline')});
  vm.runInContext("const v=ivVariants[0];v.li=1;ivApplyLecture(v);v.text='Личный текст';v.cta='Читать'",c);
  await c.ivSendBot(0);
  assert.deepEqual(copied,[]);
  assert.match(vm.runInContext('v.sendNote',c), /не подтверждена/);
  await c.ivCopyPost(0,{isConnected:true});
  vm.runInContext('ivIdx=1',c);
  await c.ivSendBot(1);
  await c.ivCopyPost(1,{isConnected:true});
  assert.deepEqual(copied,['Личный текст\n\nЧитать → '+data.variants[0].lectures[1].link,'Фильм\n\nНачать → '+data.variants[1].link]);
});
test('a late response cannot copy over the clipboard or affect the next invite', async()=>{
  let finish,calls=0;
  const {c,copied,toast}=fixture(()=>{calls++;return new Promise(r=>finish=r)});
  const first=c.ivSendBot(0);
  await c.ivSendBot(0);
  vm.runInContext('ivVariants=ivBuildVariants()',c);
  finish({ok:false,link:'stale'});await first;
  assert.equal(calls,1);assert.deepEqual(copied,[]);assert.deepEqual(toast,[]);
});
test('Telegram write permission leads to one retry, denial leaves copying to user', async()=>{
  for (const allow of [true,false]){
    let count=0;
    const {c,copied,node}=fixture(async()=>++count===1?{reason:'bot_blocked',link:'selected'}:{ok:true});
    c.window.Telegram={WebApp:{requestWriteAccess:cb=>cb(allow)}};
    await c.ivSendBot(0);
    assert.equal(count,allow?2:1);assert.equal(node('iv-send-0').disabled,false);
    assert.deepEqual(copied,[]);
    if(!allow)assert.match(node('iv-result-0').textContent,/Разреши/);
  }
});
test('denied clipboard keeps a selectable post and link in the existing editor',async()=>{
  const {c,node,data}=fixture(async()=>({ok:false}));
  c.ivCopy=async()=>false;
  await c.ivCopyPost(0,{isConnected:true});
  assert.equal(node('iv-ed')['data-copy'],true);
  assert.equal(node('iv-ed-area').readOnly,true);
  assert(node('iv-ed-area').value.endsWith(data.variants[0].lectures[0].link));
  await c.ivCopyArea();
  assert.match(node('iv-ed-t').textContent,/меню выделения/);
  c.ivCopy=async()=>true;
  await c.ivCopyArea();
  assert.equal(vm.runInContext('ivEdState',c),null);
  c.ivEdit(0,'body');
  assert.equal(node('iv-ed-area').value,'Смотри Первое');
  assert.equal(node('iv-ed')['data-copy'],false);
  assert.equal(node('iv-ed-area').readOnly,false);
});
test('guest copies only the claimed link and can retry a failed claim',async()=>{
  let n=0;
  const {c,copied}=fixture(async path=>{assert.equal(path,'/invite/claim');if(!n++)throw Error();return {ok:true,link:'confirmed'}},false);
  vm.runInContext("ivVariants=[]",c);
  await c.ivCopyLink();assert.deepEqual(copied,[]);
  await c.ivCopyLink();await c.ivCopyLink();
  assert.equal(n,2);assert.deepEqual(copied,['confirmed','confirmed']);
});
test('a delayed attachment preserves a newer pending referral',async()=>{
  let pending='u12345678',finish;
  const c={telegramId:42,API_URL:'',localStorage:{getItem:()=>pending,removeItem(){pending=null}},
    fetch:()=>new Promise(r=>finish=r)};
  vm.createContext(c);
  vm.runInContext(range('const REF_PENDING_KEY =','async function attachReferralFromStart'),c);
  const first=c.attachPendingReferral();pending='u87654321';finish({ok:true});await first;
  assert.equal(pending,'u87654321');
  const next=c.attachPendingReferral();finish({ok:true});await next;
  assert.equal(pending,null);
});
test('the editor keeps a draft on Back, applies only Done and discards on explicit cancel',()=>{
  const {c,node}=fixture(async()=>({ok:true}));
  const area=node('iv-ed-area');
  assert.match(html,/id="iv-ed" data-compact-dialog/);
  assert.match(html,/ivEdClose\(false,true\)" id="iv-ed-no"/);
  c.ivEdit(0,'body');area.value='Черновик';c.ivEdClose(false);
  assert.equal(vm.runInContext('ivBodyOf(ivVariants[0])',c),'Смотри Первое');
  c.ivEdit(0,'cta');assert.equal(area.value,'Смотреть');c.ivEdClose(false);
  c.ivEdit(0,'body');assert.equal(area.value,'Черновик');c.ivEdClose(false,true);
  c.ivEdit(0,'body');assert.equal(area.value,'Смотри Первое');
  area.value='Исправленный текст';c.ivEdClose(true);
  assert.equal(vm.runInContext('ivBodyOf(ivVariants[0])',c),'Исправленный текст');
});
test('reopening the stand cannot submit a second invitation or change a pending lecture',async()=>{
  let finish,calls=0;
  const {c,node}=fixture(async()=>{calls++;return new Promise(r=>finish=r)});
  const first=c.ivSendBot(0);
  c.ivNextLecture(0);
  assert.equal(vm.runInContext('ivVariants[0].lec.slug',c),'one');
  node('iv-send-0').disabled=false;
  vm.runInContext('ivVariants=ivBuildVariants()',c);
  await c.ivSendBot(0);
  assert.equal(calls,1);
  finish({ok:true});await first;
  assert.equal(node('iv-send-0').disabled,false);
});
test('a guest tap claims once, ignores stale replies and never sends',async()=>{
  for (const active of [true,false]){
    let finish,count=0;
    const {c,copied,data}=fixture(path=>{assert.equal(path,'/invite/claim');count++;return new Promise(resolve=>finish=resolve)},false);
    const origin={isConnected:true},pending=c.ivCopyPost(0,origin);
    await c.ivCopyPost(0,origin);
    origin.isConnected=active;
    finish({ok:true,link:data.link});await pending;
    assert.equal(count,1);
    assert.equal(copied.length,active?1:0);
    if(active)assert(copied[0].endsWith(data.variants[0].lectures[0].link));
  }
});
test('text-only receipt is distinguished from media and an unknown outcome is not retried',async()=>{
  let n=0;
  const {c,copied,toast,node}=fixture(async()=>++n===1?{reason:'unconfirmed'}:{ok:true,text_only:true});
  await c.ivSendBot(0);
  assert.equal(n,1);
  assert.match(node('iv-result-0').textContent,/Проверь чат/);
  await c.ivSendBot(0);
  assert.match(toast[0],/без медиа/);
  assert.equal(node('iv-result-0').textContent,'');
  assert.deepEqual(copied,[]);
});
