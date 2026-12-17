const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const code=html.slice(html.indexOf('var nbPtsVisit='),html.indexOf('function nbRenderSheet()'));
function fixture(){
  const view={id:'view-profile',classList:{contains:()=>true}};
  const nodes={},pending=[],calls=[],listeners={};
  const get=id=>nodes[id]??={classList:{add(){},remove(){},contains:()=>true},scrollTop:0,focus(){},querySelectorAll:()=>[]};
  const content=get('nb-sheet-body');
  content.parentElement=get('nb-sheet');
  const label={};
  const c={telegramId:9,isMember:true,nbSheetMode:'nb',API_URL:'https://test',AbortController,
    nbState:null,points:0,nextLevelPoints:null,lifetimePoints:20000,planAnswersLoaded:true,
    document:{getElementById:get,querySelector:s=>s==='.view.active'?view:label},
    window:{scrollY:123,scrollTo:opts=>calls.push(opts.top),addEventListener:(type,fn)=>listeners[type]=fn},
    apiRequest:()=>new Promise(resolve=>pending.push(resolve)),
    renderLevelCard(){},nbSheetTitle(){},refreshOnboardStatus(){},nbRenderSheet:()=>c.nbRenderPtsSheet(content),
    appBackLayer:()=>null,onboardStepDone:()=>true,nbT:key=>key,rewardNumber:String,esc2:String,escapeHtml:String,
    openPlanFull:()=>calls.push('plan'),switchView:name=>calls.push(name),loadCalendarMonth:{sequence:1},
    calDaysData:{'2027-01-03':[{title:'Встреча'}]},openDayPopup:date=>calls.push(date)};
  vm.createContext(c);vm.runInContext(code,c);
  return {c,pending,calls,listeners,label,content};
}

test('re-rendering points does not request the next meeting twice or restore a stale title',async()=>{
  const {c,pending,label,content}=fixture();
  await c.nbOpenPtsSheet();c.nbRenderSheet();
  assert.equal(pending.length,1);
  assert.doesNotMatch(content.innerHTML,/pts.g_more/);
  c.nbCloseSheet(false);await c.nbOpenPtsSheet();
  pending[1]({found:true,title:'Новая',date:'2027-01-03'});
  await new Promise(setImmediate);
  pending[0]({found:true,title:'Старая'});
  await new Promise(setImmediate);
  assert.equal(label.textContent,'Новая');
  c.nbRenderSheet();assert.match(content.innerHTML,/Новая/);
  assert.equal(pending.length,2);
  c.nbPtsAction({dataset:{pts:'schedule'}});
  assert.equal(c.calYear,2027);assert.equal(c.calMonth,1);
});
test('a late response cannot update the preview after a change of identity',async()=>{
  const {c,pending,label}=fixture();
  await c.nbOpenPtsSheet();c.telegramId=10;
  pending[0]({found:true,title:'Прежний участник'});await new Promise(setImmediate);
  assert.equal(label.textContent,undefined);
});
test('plan opens directly and Back restores the source and position once',async()=>{
  const {c,calls}=fixture();
  await c.nbOpenPtsSheet();
  c.document.getElementById('nb-sheet').scrollTop=72;
  c.nbPtsAction({dataset:{pts:'plan'}});
  assert.deepEqual(calls,['plan']);
  assert.equal(c.nbPointsBack('schedule'),false);
  assert.equal(c.nbPointsBack('plan'),true);
  assert.equal(c.document.getElementById('nb-sheet').scrollTop,72);
  assert.deepEqual(calls,['plan','profile',123]);
  assert.equal(c.nbPointsBack('plan'),false);
  c.nbPtsAction({dataset:{pts:'plan'}});c.telegramId=11;
  assert.equal(c.nbPointsBack('plan'),false);
});
test('the requested meeting opens only on an unchanged, visible calendar',async()=>{
  for(const change of ['none','back','touch','month','hidden','account','dialog','missing']){
    const {c,calls,listeners}=fixture();
    const visit=c.nbPtsReturn={owner:9,date:'2027-01-03',showDay:true};
    const request=c.nbPointsDay(visit,Promise.resolve());
    if(change==='back')c.nbPtsReturn=null;
    if(change==='touch')listeners.pointerdown();
    if(change==='month')c.loadCalendarMonth.sequence++;
    if(change==='hidden')c.document.hidden=true;
    if(change==='account')c.telegramId=12;
    if(change==='dialog')c.appBackLayer=()=>({});
    if(change==='missing')c.calDaysData={};
    await request;
    assert.equal(visit.showDay,false);
    assert.deepEqual(calls,change==='none'?[visit.date]:[],change);
  }
});
