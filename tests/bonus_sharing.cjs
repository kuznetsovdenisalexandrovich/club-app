const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
function section(start, end) {
  const pos = html.indexOf(start), last = html.indexOf(end, pos);
  assert.ok(pos >= 0 && last > pos);
  return html.slice(pos, last);
}
const code = [
  section('function bonusShareItem(', 'function closeBonusPopup('),
  section('function shareBonus(){', '/* Готовая ссылка для канала'),
  section('function bonusRouteFromUrl(){', '/* ══ v489 · ЭКРАН'),
  section('async function markBonusOpened(', 'function openBonusLink(')
].join('\n');
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture() {
  const btn = {hidden:true}, calls = [], shared = [], opened = [];
  const b = {key:'course_a', available:true, title:'Материал', items:[
    {key:'one',tg:'https://example.org/1'}, {key:'two',title:'Вторая часть',media_edition:'video'}
  ]};
  const ctx = vm.createContext({
    bonusOpenKey:b.key, bonusVisit:{key:b.key,scope:'member'}, bonusScope:()=>'member',
    findBonus:key=>key===b.key?b:null,
    document:{getElementById:id=>id==='app-shell'?{style:{display:'block'}}:btn,querySelectorAll:()=>[]},
    API_URL:'api', apiRequest:async url=>{calls.push(url);return []},
    track(){}, t:()=>'', shareWithChoice:(text,key)=>shared.push({text,key}),
    appStartParam:()=> 'bi_course_a__two', telegramId:7, appDemoMode:false,
    bonusResumeEpoch:0, appBackLayer:()=>null, waitProfile:async()=>{},
    portalInitialized:true, bonusesLoading:null, loadBonuses:async()=>true,
    openBonusPopup:key=>opened.push(key), playBonusVideo:(_,part)=>opened.push(part)
  });
  vm.runInContext(code,ctx);
  return {ctx,b,btn,calls,shared,opened};
}
test('Only share a playable public part, including a later sample outside a sequence', () => {
  const {ctx,b,btn,calls,shared} = fixture();
  b.items[0].by_hand=true;
  b.items[1].free=true;
  ctx.refreshBonusShareBtn(b);
  assert.equal(btn.hidden,false);
  ctx.shareBonus();
  assert.deepEqual(shared,[{text:'Материал — Вторая часть',key:'bi_course_a__two'}]);
  assert.deepEqual(calls,[]);
  b.sequential=true;
  assert.equal(ctx.bonusShareItem(b),undefined);
  Object.assign(b.items[0],{free:true,tg:''});
  assert.equal(ctx.bonusShareItem(b),undefined);
  b.items[0].vk='https://example.org';
  assert.equal(ctx.bonusShareItem(b).key,'one');
  b.items[0].locked=true;
  assert.equal(ctx.bonusShareItem(b),undefined);
});
test('Member-only and manually granted links stay private, even if a public check fails',async()=>{
  for (const available of [false,true]) {
    const {ctx,b,btn,shared}=fixture();
    b.available=available;
    b.items[0].by_hand=true;
    ctx.apiRequest=async()=>{throw Error('offline')};
    ctx.refreshBonusShareBtn(b);
    await tick();
    ctx.shareBonus();
    assert.equal(btn.hidden,true);
    assert.deepEqual(shared,[]);
  }
});
test('Check public catalogue once without account id and ignore a previous popup',async()=>{
  for (const closed of [false,true]) {
    const {ctx,b,btn,calls,shared}=fixture();
    ctx.apiRequest=async url=>{calls.push(url);return [b]};
    ctx.refreshBonusShareBtn(b);
    ctx.refreshBonusShareBtn(b);
    if(closed)ctx.bonusVisit=null;
    await tick();
    assert.deepEqual(calls,['api/bonuses?demo=1']);
    assert.equal(btn.hidden,closed);
    ctx.shareBonus();
    assert.equal(shared[0]?.key,closed?undefined:'bi_course_a__one');
  }
});
test('A direct link waits for profile and does not steal focus after navigation',async()=>{
  for(const cancel of ['','view','account','dialog']){
    const {ctx,opened}=fixture();
    let release,loads=0;
    ctx.waitProfile=()=>new Promise(resolve=>{release=resolve});
    ctx.loadBonuses=async()=>{loads++;return true};
    assert.equal(ctx.bonusRouteFromUrl(),true);
    assert.equal(loads,0);
    if(cancel==='account')ctx.telegramId=8;
    if(cancel==='view')ctx.bonusResumeEpoch++;
    if(cancel==='dialog')ctx.appBackLayer=()=>true;
    release();
    await tick();
    assert.deepEqual(opened,cancel?[]:['course_a','two']);
  }
});
test('Unlock the next link from confirmed fresh data only, after any older read',async()=>{
  for(const status of ['ok','denied']){
    const {ctx,b}=fixture();
    const steps=[];
    let release;
    ctx.bonusesLoading={promise:new Promise(resolve=>{release=resolve})};
    ctx.apiRequest=async()=>({status});
    ctx.loadBonuses=async()=>{steps.push('reload');return true};
    ctx.paintBonusPopup=row=>steps.push(row.key);
    const done=ctx.markBonusOpened(b.key,'one');
    await tick();
    assert.deepEqual(steps,[]);
    release();
    await done;
    assert.deepEqual(steps,status==='ok'?['reload',b.key]:[]);
  }
});
test('Only a first transient manifest failure can defer rescue to the inline retry',async()=>{
  for (const [status,retrying,canRetry] of [[503,false,true],[503,true,false],[403,false,false],[0,false,true]]) {
    let policy,button,retry;
    const slot={classList:{add(){},toggle(){}},closest(){},focus(){},appendChild(el){button=el}};
    const ctx={
      window:{},bonusNativeGeneration:1,telegramId:7,API_URL:'api',
      AbortController,setTimeout,clearTimeout,document:{getElementById:()=>slot,createElement:()=>({})},
      filmEngineReady:async()=>{},t:key=>key,addVideoBotFallback(){},
      filmDiagnostics:(_,fn)=>{policy=fn;return ()=>{}},
      playBonusVideo:(...args)=>{retry=args},
      fetch:async()=>({ok:false,status})
    };
    vm.runInNewContext(section('async function playNativeBonus(', 'function closeBonusVideo('),ctx);
    await ctx.playNativeBonus('a','b',{media_edition:'one'},retrying);
    assert.equal(policy({event:'manifest_error',http:status}),canRetry);
    assert.equal(policy({event:'unavailable'}),false);
    button.onclick();
    assert.deepEqual(retry,['a','b',true]);
  }
});
