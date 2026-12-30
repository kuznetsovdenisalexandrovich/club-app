const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const code=html.slice(html.indexOf('window.FilmButtonTest=(()=>'),html.indexOf('function syncFilmMemberActions(){'));
const flush=()=>new Promise(r=>setImmediate(r));
function fixture(id=900016){
 const input=[],frames=[],timers=[];
 const button={isConnected:true,textContent:'Обычно',contains:n=>n===button,getBoundingClientRect:()=>({width:220,height:44,left:0,top:0})};
 const document={getElementById:()=>button,querySelector:()=>button,elementFromPoint:()=>button,addEventListener(){},removeEventListener(){}};
 const ctx={document,window:{},performance:{now:()=>ctx.time},time:0,location:{search:''},URLSearchParams,
   telegramId:id,isPaused:false,isMember:false,ivIdent:()=>({tg_init:'signed',telegram_id:ctx.telegramId}),
   API_URL:'https://test.invalid',savedSessionToken:()=>'',appStartParam:()=>'ig_film',t:()=>'Обычно',
   fetch:async(url,params)=>{assert.equal(url,ctx.API_URL+'/events');input.push(JSON.parse(params.body));return {status:200}},
   requestAnimationFrame:f=>frames.push(f),setTimeout:f=>timers.push(f)};
 vm.runInNewContext(code,ctx);
 return {ctx,button,api:ctx.window.FilmButtonTest,render:()=>frames.splice(0).forEach(f=>f()),refs:()=>input.map(r=>r.ref),input,timers};
}
test('same buckets as server, stable on reentry, no duplicate clicks or unrelated plan activity',async()=>{
 const {api,render,refs,ctx,button,input}=fixture();
 assert.deepEqual([900015,900016,900017,900018,900019,900020,900021].map(api.variant),['A','B','B','A','A','B','A']);
 api.sync();render();api.sync();render();
 assert.equal(button.textContent,'ПОЛУЧИТЬ ДОСТУП К КЛУБУ');
 ctx.time=10000;
 const visit=api.click();api.click();
 api.page(visit);api.signal('profile_wait');api.plans();render();api.signal('plans');api.signal('choose');api.signal('link');api.signal('back');api.leave();api.signal('failure');
 await flush();
 assert.deepEqual(refs(),['B:shown','B:quick','B:profile_wait','B:plans','B:choose','B:link','B:back']);
 assert(input.every(row=>row.telegram_id===900016&&row.entry_source==='ig_film'&&row.tg_init==='signed'));
 ctx.telegramId=900015;api.sync();render();ctx.time+=10001;api.click();await flush();
 assert.deepEqual(refs().slice(-2),['A:shown','A:click']);
 assert.equal(button.textContent,'ПОЛУЧИТЬ ДОСТУП');
 ctx.isMember=true;api.sync();
 assert.equal(button.textContent,'Обычно');assert.equal(api.keep(),false);
});
test('hidden and obscured views, preview, pause, members and unverified IDs cannot create impressions',async()=>{
 for(const patch of [{isMember:true},{isPaused:true},{telegramId:0},{window:{__adminPreview:true}},{location:{search:'?view=1'}},{ivIdent:()=>({})}]){
  const {ctx,api,render,refs}=fixture();Object.assign(ctx,patch);api.sync();render();api.click();await flush();assert.deepEqual(refs(),[]);
 }
 const {ctx,api,render,refs}=fixture();
 ctx.document.hidden=true;api.sync();render();ctx.document.hidden=false;ctx.document.elementFromPoint=()=>null;
 api.sync();render();await flush();assert.deepEqual(refs(),[]);
});
test('rapid tap before observer delivery records exposure; telemetry failure never throws or retries the checkout',async()=>{
 const {ctx,api,timers}=fixture();let calls=0;
 ctx.fetch=async()=>{calls++;throw Error('offline')};
 api.sync();assert(api.click());await flush();assert.equal(calls,2);
 for(const fn of timers.splice(0))fn();
 await flush();assert.equal(calls,4);assert(!timers.length);
});
