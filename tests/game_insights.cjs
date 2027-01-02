const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync('game-insights.js','utf8');
const html=fs.readFileSync('index.html','utf8');
function app(raw='gs_invasion__ig_arcade31',memory={},reload=false,search=''){
 const delivered=[],events={},document={addEventListener(){}};
 const box={document,URLSearchParams,crypto:require('node:crypto').webcrypto,
  location:{search},performance:{getEntriesByType:()=>[{type:reload?'reload':'navigate'}]},
  telegramId:17,currentPlatform:()=>'tg',API_URL:'https://test.invalid',sessionHeaders:()=>({}),
  appStartParamUnfiltered:()=>raw,appStartParam:()=>box.GameInsights.clean(raw),
  sessionStorage:{getItem:key=>memory[key],setItem:(k,v)=>memory[k]=v},
  setTimeout:()=>0,clearTimeout(){},addEventListener:(key,handler)=>events[key]=handler,
  fetch:async(path,options)=>{delivered.push(JSON.parse(options.body));return {status:200}}
 };
 box.window=box;vm.runInNewContext(code,box);
 return {m:box.GameInsights,delivered,box,events,memory,all:()=>delivered.flatMap(v=>v.events)}
}
const next=()=>new Promise(res=>setImmediate(res));
test('the deployed insights script matches its source',()=>{
 assert(html.includes(code.trim()))
});
test('a marked link survives a reload, a pause and returning from membership without another opening',async()=>{
 const a=app();a.m.open('invasion');await next();a.m.start('invasion',{level:1,wave:1,hp:3});a.events.pagehide();await next();
 const b=app(undefined,a.memory,true);
 b.m.bind();b.m.open('invasion',true);b.m.start('invasion',{level:1,wave:1,ref:'resume'});b.events.pagehide();await next();
 b.m.view('club-info');await next();b.m.open('invasion',true);b.events.pagehide();await next();
 const combined=a.delivered.concat(b.delivered),steps=combined.flatMap(x=>x.events);
 assert(combined.every(x=>x.sid===combined[0].sid&&x.source==='ig_arcade31'&&x.entry==='link'));
 for(const k of ['open','start','resume','view'])assert.equal(steps.filter(x=>x.kind===k).length,1,k);
 assert(steps.every(x=>x.attempt<=1));
 const other=app(undefined,a.memory);other.m.open('invasion');
 assert.notEqual(other.delivered[0].sid,combined[0].sid)
});
test('only the intended game owns a shared link, and no free text or message is collected',async()=>{
 const a=app('gs_invasion_l7s9300_uabcdefgh');
 a.m.open('invasion');await next();
 a.m.emit('answer',{message:'ignore me',text:'not recorded',level:2});a.m.leave();await next();
 a.m.open('ignore');await next();a.events.pagehide();
 assert.equal(a.delivered[0].entry,'friend');assert.equal(a.delivered.at(-1).entry,'catalog');
 assert(!JSON.stringify(a.delivered).includes('ignore me'));
 assert(!JSON.stringify(a.delivered).includes('not recorded'));
 const invitation=app('play_'+'a'.repeat(24));invitation.m.invitation({kind:'ai',game_key:'pitch'});invitation.m.open('pitch');
 assert.equal(invitation.delivered[0].entry,'friend')
});
test('admin previews stay silent and web campaign tags are limited to known sources',()=>{
 const a=app('gs_invasion',{},false,'?view=1');
 a.m.open('invasion');a.m.start('invasion',{});assert.equal(a.delivered.length,0);
 const b=app('gs_invasion',{},false,'?utm_source=instagram&utm_campaign=Arcade31');
 b.m.open('invasion');assert.equal(b.delivered[0].source,'ig_arcade31');
 const c=app('gs_invasion',{},false,'?utm_source=constructor');
 c.m.open('invasion');assert.equal(c.delivered[0].source,'')
});
test('network loss never blocks play, queued steps retry with the same opening id',async()=>{
 const a=app();const ok=a.box.fetch;
 a.box.fetch=async()=>{throw Error('offline')};
 a.m.open('invasion');a.m.start('invasion',{level:1,wave:1});await next();
 a.box.fetch=ok;a.events.online();await next();
 assert.deepEqual(a.all().map(x=>x.kind),['open','start']);assert.equal(a.all()[0].n,1)
});
test('the original entry does not notify twice after visiting another game and refreshing',async()=>{
 const a=app();a.m.open('invasion');await next();a.m.leave();await next();
 a.m.open('ignore');await next();a.events.pagehide();await next();
 const b=app(undefined,a.memory,true);
 b.m.open('invasion');b.events.pagehide();await next();
 assert.equal(b.delivered[0].sid,a.delivered[0].sid);
 assert.deepEqual(b.all().map(x=>x.kind),['back'])
});
test('a Plan challenge is attributed to the sender once and does not leak to Invasion',async()=>{
 const a=app('gs_plan_l4s30__ig_test');
 a.m.open('plan');await next();
 assert.equal(a.delivered[0].entry,'friend');
 assert.equal(a.delivered[0].source,'ig_test');
 a.m.leave();await next();a.m.open('invasion');await next();a.events.pagehide();
 assert.equal(a.delivered.at(-1).entry,'catalog');
 assert.equal(a.delivered.at(-1).source,'')
});
test('Wolf distinguishes direct links from shared scores and keeps the campaign',async()=>{
 for(const [target,entry] of [['gs_wolf','link'],['gs_wolf_l7s90000','friend']]){
  const a=app(target+'__vk_wall02');
  assert.equal(a.m.clean(target+'__vk_wall02'),target);
  a.m.open('wolf');await next();
  assert.equal(a.delivered[0].entry,entry);
  assert.equal(a.delivered[0].source,'vk_wall02');
  assert.equal(a.delivered[0].game,'wolf');
 }
});
test('Rodeo distinguishes direct links from shared scores and keeps the campaign',async()=>{
 for(const [target,entry] of [['gs_rodeo','link'],['gs_rodeo_l7s10','friend']]){
  const a=app(target+'__vk_wall02');
  assert.equal(a.m.clean(target+'__vk_wall02'),target);
  a.m.open('rodeo');await next();
  assert.equal(a.delivered[0].entry,entry);
  assert.equal(a.delivered[0].source,'vk_wall02');
  assert.equal(a.delivered[0].game,'rodeo');
 }
});
test('Tower distinguishes direct links from shared scores and keeps the campaign',async()=>{
 for(const [target,entry] of [['gs_tower','link'],['gs_tower_l7s10','friend']]){
  const a=app(target+'__vk_wall02');
  assert.equal(a.m.clean(target+'__vk_wall02'),target);
  a.m.open('tower');await next();
  assert.equal(a.delivered[0].entry,entry);
  assert.equal(a.delivered[0].source,'vk_wall02');
  assert.equal(a.delivered[0].game,'tower');
 }
});
test('race links and invitations open only the requested game, without repeat notices on reload',async()=>{
 for(const [raw,game,entry,source] of [
  ['gs_drive','drive','link',''],['gs_drive_l4s120__ig_story','drive','friend','ig_story'],
  ['gs_drive__tg_friend','drive','friend','tg_friend'],['g_sales_talk__vk_friend','sales_talk','friend','vk_friend'],
  ['quiz__web_friend','gods','friend','web_friend'],['gs_ignore__tg_friend','ignore','friend','tg_friend']
 ]){
  const first=app(raw);
  assert.equal(first.m.clean(raw),raw.split('__')[0]);
  first.m.open(game);await next();
  const second=app(raw,first.memory,true);second.m.open(game);await next();
  const all=first.delivered.concat(second.delivered);
  assert(all.every(v=>v.entry===entry&&v.source===source&&v.game===game),raw);
  assert.equal(all.flatMap(v=>v.events).filter(e=>e.kind==='open').length,1,raw)
 }
});
test('a board flush sends a recent score and does not create another game visit',async()=>{
 const a=app('g_arcades');a.m.open('plan');await next();
 a.m.start('plan',{level:1,score:0});
 a.m.emit('pause',{level:1,score:870});
 a.m.emit('board',{ref:'game'});
 await a.m.flushBoard();
 assert.deepEqual(a.all().map(x=>x.kind),['open','start','pause','board']);
 assert.equal(a.all().at(-2).score,870);
 assert.equal(new Set(a.delivered.map(b=>b.sid)).size,1);
 await a.m.flushBoard();assert.equal(a.all().length,4)
});
test('a result awaits an in-flight batch and drains the final score without duplicate submissions',async()=>{
 const a=app('gs_tower');a.m.open('tower');await next();
 const batches=[];let ack;
 a.box.fetch=async(path,options)=>{
  batches.push(JSON.parse(options.body));
  if(batches.length===1)await new Promise(r=>ack=r);
  return {status:200}
 };
 a.m.start('tower',{level:1});
 a.m.emit('pass',{level:1,score:400});
 for(let i=0;i<34;i++)a.m.emit('wave',{level:1});
 a.m.emit('result',{level:1,score:900});
 const ready=a.m.scoreReady();await next();
 assert.equal(batches.length,1);ack();assert.equal(await ready,true);
 const sent=batches.flatMap(b=>b.events);
 assert.equal(sent.at(-1).score,900);assert.equal(sent.at(-1).kind,'result');
 assert.equal(new Set(sent.map(e=>e.n)).size,sent.length)
});
test('offline results do not pretend the score was saved or create a retry burst',async()=>{
 const a=app('gs_plan');a.m.open('plan');await next();
 let attempts=0;
 a.box.fetch=async()=>{attempts++;throw Error('offline')};
 a.m.start('plan');a.m.emit('loss',{level:1,score:325});
 assert.equal(await a.m.scoreReady(),false);assert.equal(attempts,1);
 a.box.fetch=async()=>({status:200});
 assert.equal(await a.m.scoreReady(),true)
});

test('tables keep the game entry and source without recording the invite or duplicating the open on reload',async()=>{
 for(const [route,entry] of [['tb','link'],['tr','friend']]){
  const secret='fedcba'.repeat(6)
  const target='g_'+route+secret+'__ig_stories'
  const a=app(target)
  a.m.open('board_chess');await next()
  a.m.start('board_chess',{ref:'online'});a.events.pagehide();await next()
  const b=app(target,a.memory,true)
  b.m.open('board_chess');b.events.pagehide();await next()
  const batches=a.delivered.concat(b.delivered)
  assert.equal(batches.flatMap(t=>t.events).filter(t=>t.kind==='open').length,1)
  assert.ok(batches.every(t=>t.source==='ig_stories'&&t.entry===entry&&t.game==='board_chess'))
  assert.ok(!JSON.stringify(batches).includes(secret))
 }
})
