const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function setup(){
  const tasks=[],focus=[],practice={slug:'practice',title:'Разбор',parent_slug:'lecture',link:'video'};
  const body={scrollTop:0,childNodes:[],replaceChildren(...nodes){this.childNodes=nodes},querySelector(){return null},
    set innerHTML(text){this.childNodes=[text]},set textContent(text){this.childNodes=[text]}};
  let visible=false;
  const overlay={classList:{add(){visible=true},remove(){visible=false},contains:()=>visible},
    querySelector:()=>({focus:()=>focus.push('panel')})};
  const ctx=vm.createContext({document:{getElementById:id=>id==='schedule-lesson-overlay'?overlay:body,
    activeElement:{focus:()=>focus.push('day')}},isMember:true,telegramId:1,API_URL:'/api',AbortController,
    allLectures:[],lecCardHtml:lesson=>lesson.title,cancelScheduleLive(){},
    apiRequest:(url,{signal})=>new Promise(resolve=>tasks.push({signal,resolve}))});
  vm.runInContext(html.slice(html.indexOf('let scheduleLessonItems='),html.indexOf('let activeCategories = null;')),ctx);
  return {ctx,body,tasks,practice,focus,visible:()=>visible,link:{focus:()=>focus.push('theory link')}};
}
test('return from theory restores the same practice, scroll, actions and original day without a fetch',async()=>{
  const {ctx,body,tasks,practice,link,focus,visible}=setup();
  await ctx.openArchiveLecture(practice.slug,practice);body.scrollTop=42;
  const pending=ctx.openScheduleTheory('lecture',link);
  tasks[0].resolve({slug:'lecture',title:'Теория',link:'lesson'});await pending;
  assert.equal(body.childNodes[0],'Теория');
  ctx.closeScheduleLesson();assert(visible());assert.equal(body.scrollTop,42);
  assert.equal(vm.runInContext('scheduleLessonItems[0]',ctx),practice);
  assert.equal(body.childNodes[0],'Разбор');assert.equal(focus.at(-1),'theory link');
  ctx.closeScheduleLesson();assert(!visible());assert.equal(focus.at(-1),'day');assert.equal(tasks.length,1);
});
test('late theory cannot replace the practice, and navigation or identity change discards the return',async()=>{
  for(const mode of ['back','leave','account']){
    const {ctx,body,tasks,practice,link,visible}=setup();
    await ctx.openArchiveLecture(practice.slug,practice);
    const pending=ctx.openScheduleTheory('lecture',link);
    if(mode==='account')ctx.telegramId=2;
    ctx.closeScheduleLesson(mode==='leave');
    assert(tasks[0].signal.aborted);tasks[0].resolve({slug:'lecture',title:'Late'});await pending;
    assert.equal(visible(),mode==='back');
    if(visible())assert.equal(body.childNodes[0],'Разбор');
  }
});
