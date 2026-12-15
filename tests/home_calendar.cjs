const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
function setup(now='2026-01-02T10:00Z'){
  const els={}, requests=[];
  const storage=new Map();
  const c={telegramId:123,queueMicrotask,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    Date:class extends Date{static now(){return Date.parse(now)}},API_URL:'https://test',CAL_BACK_MONTHS:3,
    archiveLoaded:true,archiveDays:{},MONTHS_GEN:Array.from({length:12},(_,i)=>String(i+1)),
    document:{getElementById:id=>els[id]||(els[id]={dataset:{},innerHTML:'',contains:()=>false,parentElement:{addEventListener(){}}})},
    scheduleMonthData:d=>d,scheduleRetryHtml:()=>'<retry>',renderMeetingNotice(){},renderTodayLine(){},
    safeContentKey:s=>s,escapeHtml:s=>s,schedEventWindow:()=>null,openArchiveLecture:s=>c.opened=s,openDayPopup:d=>c.day=d,
    apiRequest:async u=>{requests.push(u);return {days:{}}}};
  vm.createContext(c);
  vm.runInContext(html.slice(html.indexOf('const homeMarkers='),html.indexOf('const dismissedHomeNews=')),c);
  c.applyHomeMarks({});
  vm.runInContext(html.slice(html.indexOf('let widgetOffset='),html.indexOf('async function renderTodayLine(){')),c);
  return {c,els,requests};
}
test('two weeks span the year, respect the three month boundary and reset',async()=>{
  const {c,els,requests}=setup();await c.loadWidgetMonth();
  assert.deepEqual(requests.map(u=>u.slice(-7)),['2025-12','2026-01']);
  const grid=els['cal-widget-grid'];assert.equal(grid.dataset.range,'2025-12-22');
  assert.equal(grid.innerHTML.match(/data-day=/g).length,14);
  for(let i=0;i<15;i++)await c.calWidgetShiftWeek(-1);
  assert(els['cal-widget-prev'].disabled);assert.equal(grid.dataset.range,'2025-10-06');
  await c.calWidgetShiftWeek(0);assert.equal(grid.dataset.range,'2025-12-22');
});
test('late response cannot replace selected week',async()=>{
  const {c,els}=setup(),pending=[];c.apiRequest=()=>new Promise(r=>pending.push(r));
  const a=c.loadWidgetMonth(),b=c.calWidgetShiftWeek(-1);
  pending[2]({days:{}});await b;pending[0]({days:{}});pending[1]({days:{}});await a;
  assert.equal(els['cal-widget-grid'].dataset.range,'2025-12-15');
  assert(!els['cal-widget-grid'].innerHTML.includes('2026-01'));
});
test('partial month failure keeps available dates and retries in place',async()=>{
  const {c,els}=setup();c.apiRequest=async u=>{if(u.endsWith('2025-12'))throw Error('offline');return {days:{'2026-01-02':[{title:'Live'}]}}};
  await c.loadWidgetMonth();assert.equal(els['week-retry'].innerHTML,'<retry>');
  assert.match(els['cal-widget-today'].innerHTML,/Live/);
  c.apiRequest=async()=>({days:{}});await c.loadWidgetMonth();assert.equal(els['week-retry'].innerHTML,'');
});
test('only linked recordings receive play markers, multiple recordings open a chooser',async()=>{
  const {c,els}=setup();c.archiveDays={'2025-12-29':[{slug:'one',title:'Lesson'}]};
  await c.loadWidgetMonth();assert.equal(els['cal-widget-grid'].innerHTML.match(/week-play/g).length,1);
  els['week-tip'].onclick();assert.equal(c.opened,'one');assert.equal(els['week-tip'].hidden,true);
  c.archiveDays['2025-12-29'].push({slug:'two'});c.widgetPick('2025-12-29');assert.equal(c.day,'2025-12-29');
});
test('widget shares in-flight request, preserves loaded data after failure',async()=>{
  const {c,els}=setup('2026-12-15T10:00Z');let finish,calls=0;
  c.apiRequest=()=>{calls++;return new Promise(r=>finish=r)};
  const a=c.loadWidgetMonth(),b=c.loadWidgetMonth();assert.equal(calls,1);
  finish({days:{'2026-12-15':[{title:'Live'}]}});await Promise.all([a,b]);
  const previous=els['cal-widget-grid'].innerHTML;c.apiRequest=async()=>{throw Error('offline')};
  await c.loadWidgetMonth();assert.equal(els['cal-widget-grid'].innerHTML,previous);assert.match(els['cal-widget-today'].innerHTML,/Live/);
});
test('meeting and live replays use real routes even when the library archive is empty',async()=>{
 const {c,els}=setup('2026-12-15T10:00Z');
 c.apiRequest=async()=>({days:{'2026-12-10':[{id:49,replay_state:'recording'}],'2026-12-11':[{live_record_id:22}],'2026-12-17':[{title:'Upcoming'}]}});
 c.openMeetingRecording=id=>c.meeting=id;
 c.openScheduleLiveRecording=id=>c.live=id;
 await c.loadWidgetMonth();
 assert.equal(els['cal-widget-grid'].innerHTML.match(/week-play/g).length,2);
 assert.equal(els['week-tip'].hidden,false);
 els['week-tip'].onclick();assert.equal(c.live,22);
 c.widgetPick('2026-12-10');assert.equal(c.meeting,49);
});
test('no emoji or text presentation arrows in home controls or schedule',()=>{
 for(const area of [html.slice(html.indexOf('id="digest-top-notice"'),html.indexOf('id="view-profile"')),html.slice(html.indexOf('let widgetOffset='),html.indexOf('async function renderTodayLine()'))]){
   assert.ok(area.length>100);
   assert.doesNotMatch(area.replace(/<!--[\s\S]*?-->/g,''),/[\p{Emoji_Presentation}\u2196-\u2199\u25b6\u25c0\ufe0f]/u);
 }
 assert.ok(!html.includes('↗'));
});
test('mobile pictographs cannot return in the app markup, styles or embedded handlers',()=>{
 const offending=html.split('\n').filter(line=>!/^\s*(?:\/\/|<!--|\/\*|\*)/.test(line)&&/[\p{Emoji_Presentation}\u2196-\u2199\u23f8\u2600\u25b6\u25c0\u{1f441}]/u.test(line)&&!line.includes('не символом'));
 assert.deepEqual(offending.map(s=>s.slice(0,55)),[]);
});
test('publication replaces both sources once, including before archive arrives',()=>{
  const {c}=setup(),lesson={slug:'full',title:'Монтаж'};
  const e={id:45,live_record_id:27,replay_state:'library',lectures:[lesson]};
  for(const archive of [[],[lesson]]){
    const choices=c.scheduleReplays([e],archive);
    assert.deepEqual(Array.from(choices,r=>r.slug),['full']);
  }
  const d='2025-12-29';c.widgetDaysData={[d]:[e]};
  c.widgetOpen(d,true);assert.equal(c.opened,'full');
});
test('a different lesson on the same day does not suppress either recording',()=>{
  const {c}=setup();
  const choices=c.scheduleReplays([{id:45,replay_state:'recording',live_record_id:27}],[{slug:'different'}]);
  assert.deepEqual(Array.from(choices,r=>r.slug||r.live||r.meeting),['different',27,45]);
});
test('first lesson date, even upcoming, retires the replay hint across weeks and failed sync',async()=>{
  const {c,els}=setup(),sent=[];
  c.archiveDays={'2025-12-29':[{slug:'one'}]};
  c.apiRequest=async (u,opts)=>{
    if(opts){sent.push(JSON.parse(opts.body));throw Error('offline')}
    return {days:{'2026-01-02':[{title:'Upcoming'}]}};
  };
  Object.assign(c,{calDaysData:{},cancelScheduleLive(){},categoryColor:()=>'',schedEventActionsHtml:()=>''});
  vm.runInContext(html.slice(html.indexOf('function openDayPopup('),html.indexOf('/* v395: КНОПКА ВСТРЕЧИ')),c);
  c.document.getElementById('sched-popup-overlay').classList={add(){}};
  await c.loadWidgetMonth();
  const tip=els['week-tip'];
  c.openDayPopup('2025-12-30',[]);
  assert.equal(tip.hidden,false);
  await c.calWidgetShiftWeek(-1);await c.calWidgetShiftWeek(0);
  assert.equal(tip.hidden,false);
  c.widgetPick('2026-01-02');
  assert.equal(tip.hidden,true);
  await c.calWidgetShiftWeek(-1);await c.calWidgetShiftWeek(0);
  c.widgetPick('2025-12-29');
  assert.equal(c.opened,'one');assert.equal(tip.hidden,true);
  assert.deepEqual(sent,[{telegram_id:123,home_seen:['meeting:calendar_tip']}]);
  assert.match(c.localStorage.getItem('club_marks_pending:123'),/calendar_tip/);
});
test('wait for account preferences, respect another device and isolate other members',async()=>{
  const {c,els}=setup();
  c.archiveDays={'2025-12-29':[{slug:'one'}]};
  c.telegramId=456;
  await c.loadWidgetMonth();
  assert.equal(els['week-tip'].hidden,true);
  c.applyHomeMarks({home_seen:['meeting:calendar_tip']});
  c.renderWidgetDays();
  assert.equal(els['week-tip'].hidden,true);
  c.telegramId=789;
  c.applyHomeMarks({});
  assert.equal(els['week-tip'].hidden,false);
  c.archiveDays={};
  c.renderWidgetDays();
  assert.equal(els['week-tip'].hidden,true);
});
