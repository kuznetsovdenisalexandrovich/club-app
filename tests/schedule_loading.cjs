const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(process.env.APP||require('path').join(__dirname,'../index.html'),'utf8');
function setup(){const els={};const c={API_URL:'https://test',document:{getElementById:id=>els[id]||(els[id]={dataset:{},innerHTML:'',textContent:'',style:{}})},calYear:2026,calMonth:12,calDaysData:{},activeCategories:null,MONTHS_NOM:Array.from({length:12},(_,i)=>String(i+1)),pad2:n=>String(n).padStart(2,'0'),calSkeletonHtml:()=>'<loading>',renderCategoryFilterRow(){},renderTeasers(){},renderCalendarGrid:(id,y,m,d)=>els[id].innerHTML=JSON.stringify(d),console};vm.createContext(c);const a=html.indexOf('function scheduleMonthData(data){'),b=html.indexOf('let widgetOffset=',a);vm.runInContext(html.slice(a,b),c);return{c,els};}
test('month responses cannot overwrite a later selection',async()=>{const {c,els}=setup(),pending=[];c.fetch=()=>new Promise(r=>pending.push(r));c.apiRequest=()=>new Promise(r=>pending.push(d=>r(d.json())));const old=c.loadCalendarMonth();c.calMonth=1;c.calYear=2027;const newer=c.loadCalendarMonth();pending[1]({ok:true,json:async()=>({days:{'2027-01-02':[]}})});await newer;pending[0]({ok:true,json:async()=>({days:{'2026-12-02':[]}})});await old;assert(els['cal-grid'].innerHTML.includes('2027-01'));assert(!els['cal-grid'].innerHTML.includes('2026-12'));});
test('HTTP failure offers retry, never empty success',async()=>{const {c,els}=setup();c.fetch=async()=>({ok:false,status:500,json:async()=>({detail:'PRIVATE'})});c.apiRequest=async()=>{throw Error('HTTP500')};await c.loadCalendarMonth();assert(els['cal-grid'].innerHTML.includes('loadCalendarMonth()'));assert(!els['cal-grid'].dataset.loadedOnce);assert(!els['cal-grid'].innerHTML.includes('PRIVATE'));});
test('invalid schedule is an error; retry can recover',async()=>{const {c,els}=setup();c.apiRequest=async()=>({detail:'bad'});await c.loadCalendarMonth();assert(els['cal-grid'].innerHTML.includes('Попробовать'));c.apiRequest=async()=>({days:{}});await c.loadCalendarMonth();assert.equal(els['cal-grid'].dataset.loadedOnce,'1');});
function archiveSetup(){const {c,els}=setup();Object.assign(c,{archiveLoaded:false,archiveDays:{},archiveRecent:[],CAL_BACK_MONTHS:3,renderRecentRecordings(){}});vm.runInContext(html.slice(html.indexOf('async function loadScheduleArchive(){'),html.indexOf('function renderRecentRecordings(){')),c);return{c,els};}
test('archive coalesces concurrent loads and permits retry after error',async()=>{const {c}=archiveSetup();let calls=0,finish;c.apiRequest=()=>{calls++;return new Promise(r=>finish=r)};const a=c.loadScheduleArchive(),b=c.loadScheduleArchive();assert.equal(calls,1);finish({detail:'error'});await Promise.all([a,b]);assert.equal(c.archiveLoaded,false);c.apiRequest=async()=>{calls++;return{days:{},recent:[]}};await c.loadScheduleArchive();assert.equal(c.archiveLoaded,true);assert.equal(calls,2);});

test('day filter respects quotes, unclassified events and recordings even with no visible category',()=>{
  const day='2026-12-11',category='Практика "Продажи"';
  const events=[{category},{category:'Other'},{category:''},{category,id:12,replay_state:'recording',live_record_id:22},{category,lectures:[{slug:'example'}]}];
  let shown;
  const c=vm.createContext({activeCategories:new Set([category]),calDaysData:{[day]:events},calYear:2026,calMonth:12,
    safeContentKey:s=>s,openDayPopup:(date,items)=>{assert.equal(date,day);shown=items},renderCalendarGrid(){}});
  vm.runInContext(html.slice(html.indexOf('function scheduleReplays('),html.indexOf('function widgetRecords('))+
    html.slice(html.indexOf('function toggleCategoryFilter('),html.indexOf('function renderCalendarGrid(')),c);
  const pill={setAttribute(k,v){this[k]=v}};
  c.toggleCategoryFilter(category,pill);
  assert.equal(pill['aria-pressed'],'false');
  c.openCalendarDay(day);
  assert.deepEqual(shown,events.slice(2));
  assert.equal(c.scheduleReplays(shown,[]).length,3);
  c.toggleCategoryFilter(category,pill);
  assert.equal(pill['aria-pressed'],'true');
  c.openCalendarDay(day);
  assert.deepEqual(shown,[events[0],...events.slice(2)]);
});
test('schedule back respects level return, profile scroll and account boundaries',()=>{
  const seen=[];
  const c=vm.createContext({telegramId:7,nbPointsBack:()=>true,switchView:v=>seen.push(v),window:{scrollTo:opts=>seen.push(opts.top)}});
  vm.runInContext(html.slice(html.indexOf('let scheduleOrigin='),html.indexOf('function scheduleScrollGuard('))+
    "scheduleOrigin={owner:7,name:'profile',top:480};",c);
  c.scheduleBack();
  assert.deepEqual(seen,[]);
  c.nbPointsBack=()=>false;
  c.scheduleBack();
  c.telegramId=8;
  c.scheduleBack();
  assert.deepEqual(seen,['profile',480,'portal']);
});
test('a late calendar response cannot scroll or open a day after a gesture, navigation or account change',()=>{
  const c=vm.createContext({AbortController,window:new EventTarget(),document:{hidden:false},appBackLayer:()=>null,telegramId:7,scheduleVisit:1});
  vm.runInContext(html.slice(html.indexOf('function scheduleScrollGuard('),html.indexOf('async function openNotificationsSection(')),c);
  for(const cancel of [()=>c.window.dispatchEvent(new Event('wheel')),()=>c.scheduleVisit++,()=>c.telegramId++]){
    const guard=c.scheduleScrollGuard();
    assert.equal(guard.current(),true);
    cancel();
    assert.equal(guard.current(),false);
    guard.stop();
  }
});
