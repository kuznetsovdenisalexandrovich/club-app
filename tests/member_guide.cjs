const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
function fn(name){
  const pos=html.indexOf('function '+name+'(');
  assert(pos>=0,name);
  return html.slice(html.slice(pos-6,pos)==='async '?pos-6:pos,html.indexOf('\n}',pos)+2);
}
function run(c,names){
  vm.createContext(c);
  vm.runInContext(names.map(fn).join('\n'),c);
  return c;
}
for(const key of ['video','tour','docs','plan'])test('guide restores only its own '+key+' once, including focus and scroll',()=>{
  const events=[];
  const btn={focus:()=>events.push('focus'),closest:()=>true};
  const c=run({isMember:true,telegramId:7,howtoReturn:null,document:{getElementById:()=>({classList:{contains:()=>true}})},
    stopGuideRestore:null,window:{scrollY:721,scrollTo:opts=>assert.equal(opts.top,721)},requestAnimationFrame:cb=>cb(),
    switchView:name=>events.push(name),closeHowToUsePopup(){},openHowToUsePopup:()=>events.push('guide'),
    openVideoPopup:()=>events.push('video'),onbRestart:()=>events.push('tour'),openHelpDocs:()=>events.push('docs'),openPlanFull:()=>events.push('plan')
  },['howtoOpen','howtoBack']);
  c.howtoOpen(key,btn);
  assert.equal(c.howtoBack('wrong'),false);
  assert.equal(c.howtoBack(key),true);
  assert.equal(c.howtoBack(key),false);
  assert.deepEqual(events,[key,...key==='plan'?['portal']:[],'guide','focus']);
  c.howtoOpen(key,btn);c.telegramId++;
  assert.equal(c.howtoBack(key),false);
});
test('native Back closes a welcome without opting out, and pauses the current step',()=>{
  const events=[];
  const c=run({document:{getElementById:()=>({classList:{remove:()=>events.push('close')}})},howtoBack:k=>events.push(k)},['closeTourWelcome']);
  c.closeTourWelcome();assert.deepEqual(events,['close','tour']);
  assert.match(html,/'onb-hi':\(\)=>closeTourWelcome\(\),'onb-wrap':\(\)=>onbPause\(\)/);
  assert.match(html,/matches\('[^']*#onb-wrap,#onb-hi/);
});
function field(){
  let open=true;
  const go={classList:{toggle(){}},setAttribute(name,value){go.label=value}};
  const box={classList:{contains:()=>open,remove(){open=false},add(){open=true}}};
  const ta={value:'Вопрос',blur(){},focus(){}};
  const events=[];
  const c=run({planDraft:{problems:[],note:''},pfFieldOpen:true,planFieldEpoch:1,PLAN_GOOD_ENOUGH:3,
    document:{getElementById:id=>({'pf-askbox':box,'pf-ask-text':ta,'pf-go':go})[id]},
    pfEls:null,t:()=>'',setTimeout:cb=>cb(),closePlanField:()=>events.push('close'),planSendNoteToDenis:async()=>events.push('send')
  },['pfUpdateAction','pfAskClose','pfAskOpen','planFieldDone']);
  return {c,go,ta,events};
}
test('Back keeps text in the editor without committing or sending it',async()=>{
  const {c,go,ta,events}=field();
  c.pfAskClose('back');assert.equal(c.planDraft.note,'');assert.equal(go.label,'Закрыть');
  ta.value='';c.pfAskOpen();assert.equal(ta.value,'Вопрос');
  await c.planFieldDone();assert.deepEqual(events,[]);
  c.pfAskClose(false);await c.planFieldDone();assert.deepEqual(events,['close']);
});
test('explicit send waits for success, supports retry and cannot close a reopened map',async()=>{
  const {c,go,events}=field();
  c.pfAskClose(true);assert.equal(go.label,'Отправить вопрос');assert.deepEqual(events,[]);
  c.planSendNoteToDenis=async()=>false;await c.planFieldDone();assert.equal(c.planDraft.note,'Вопрос');assert.deepEqual(events,[]);
  let finish;c.planSendNoteToDenis=()=>new Promise(resolve=>{finish=resolve;events.push('send')});
  const first=c.planFieldDone();await c.planFieldDone();assert.deepEqual(events,['send']);
  c.planFieldEpoch++;finish(true);await first;assert.deepEqual(events,['send']);
  const next=c.planFieldDone();finish(true);await next;assert.deepEqual(events,['send','send','close']);
});
test('a late performance suggestion cannot cover another view, the question editor or a new plan',()=>{
  let shown=0,later;
  const c=run({liteOn:()=>false,pfFieldOpen:true,perfOfferShown:false,planFieldEpoch:1,
    localStorage:{getItem:()=>1,setItem(){}},PERF_STRIKE_KEY:'key',PERF_STRIKES_TO_OFFER:2,track(){},setTimeout:f=>later=f,
    appBackLayer:()=>null,document:{querySelector:()=>null,getElementById:()=>({classList:{add(){shown++}},querySelector:()=>({focus(){}})})}
  },['perfStrike','perfOfferLite']);
  c.perfStrike('test');c.planFieldEpoch++;later();assert.equal(shown,0);
  c.pfFieldOpen=false;c.perfOfferLite();assert.equal(shown,0);
  c.pfFieldOpen=true;c.document.querySelector=()=>({});c.perfOfferLite();assert.equal(shown,0);
  c.document.querySelector=()=>null;c.perfOfferLite();c.perfOfferLite();assert.equal(shown,1);
});
