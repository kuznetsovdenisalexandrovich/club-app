const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('function ggQueueFinal('),html.indexOf('/* ⚠️ НЕ fetchWithTimeout:'))+
  html.slice(html.indexOf('async function ggRecoverTurn('),html.indexOf('async function ggRescueFinal('));
const text='Какие условия вам подходят?';
const live=n=>({turn_no:n,turns:Array.from({length:n},()=>({player:text,client:'Хочу подробнее'})),status:'live',session_id:'s'});
const ok=data=>({ok:true,json:async()=>data});
function fixture(turn=0){
 const input={value:text,blur(){}},messages=[],posts=[],elements={'gg-input':input,'gg-send':{},'gg-fail-p':{}};
 const noop=()=>{};
 const c={API_URL:'',ggBusy:false,ggPendingTurnSession:null,ggViewEpoch:1,ggCurrent:n=>n===c.ggViewEpoch,
  ggS:{session_id:'s',turn_no:turn},document:{getElementById:id=>elements[id],querySelector:()=>null},console:{warn:noop},
  ggInputChanged:noop,ggNote:noop,ggConfused:noop,ggScrollDown:noop,ggTurnLabel:noop,ggTyping:noop,t:k=>k,
  ggClose:()=>c.popup=false,ggPop:()=>c.popup=true,
  ggMsg(body){const node={body,remove:()=>messages.splice(messages.indexOf(node),1)};messages.push(node);return node},
  async ggFetch(url,options){
   if(options.method==='POST'){posts.push(JSON.parse(options.body).text);return c.post()}
   return c.read();
  },post:async()=>{throw Error('offline')},read:async()=>ok(live(turn))};
 vm.createContext(c);vm.runInContext(code,c);return {c,input,posts,messages};
}
test('retry checks server before posting and double tap sends a single replacement',async()=>{
 const {c,input,posts,messages}=fixture();
 await c.ggSend();
 assert.equal(input.value,text);assert.equal(messages.length,0);assert(c.popup);
 c.post=async()=>ok({kind:'turn',turn_no:1,client:'Что дальше?'});
 await Promise.all([c.ggRetryTurn(),c.ggRetryTurn()]);
 assert.deepEqual(posts,[text,text]);assert.equal(input.value,'');
 assert.deepEqual(messages.map(x=>x.body),[text,'Что дальше?']);
});
test('a late reply is recovered without replay or erasing a newer draft',async()=>{
 const {c,input,posts,messages}=fixture();
 await c.ggSend();input.value='Следующий вопрос';c.read=async()=>ok(live(1));
 await c.ggRetryTurn();
 assert.deepEqual(posts,[text]);assert.equal(input.value,'Следующий вопрос');
 assert.equal(c.ggS.turn_no,1);assert.deepEqual(messages.map(x=>x.body),[text,'Хочу подробнее']);
});
test('same phrase on the previous turn and an empty response do not advance the game',async()=>{
 const {c,input,messages}=fixture(1);
 c.post=async()=>ok({});
 await c.ggSend();assert.equal(c.ggS.turn_no,1);assert(c.popup);
 assert.equal(input.value,text);assert.equal(messages.length,0);
});
test('unknown state and navigation during recheck cannot replay a move',async()=>{
 const {c,input,posts}=fixture();
 await c.ggSend();
 c.read=async()=>{throw Error('offline')};await c.ggRetryTurn();
 assert(c.popup);assert.equal(input.value,text);
 c.read=async()=>{c.ggViewEpoch++;return ok(live(0))};
 await c.ggRetryTurn();
 assert.deepEqual(posts,[text]);assert(!c.popup);
});
test('arbiter intro stays in the task and no delayed bubble blocks the composer',()=>{
 assert(!html.includes("showOnbTip('onb.tip_arbiter'"));
 assert(html.slice(html.indexOf('function ggFirstMoveHint('),html.indexOf('function ggTyping(')).includes('onb.tip_arbiter'));
});
for(const recovered of [false,true]){
 test('completed game closes input before the final screen, recovered='+recovered,async()=>{
  const {c,input,posts}=fixture();
  const result={status:'won',score:100};
  let timer,forgot=0,painted=0;
  Object.assign(c,{
   ggForget:()=>forgot++,setTimeout:fn=>{timer=fn},
   ggFinal:f=>{assert.equal(f,result);painted++}
  });
  const el=c.document.getElementById;
  c.document.getElementById=id=>id==='gg-m-quit'?{classList:{contains:()=>false}}:el(id);
  if(recovered)c.read=async()=>ok({session_id:'s',final:result});
  else c.post=async()=>ok({kind:'turn',turn_no:1,finished:true,final:result});
  await c.ggSend();
  assert.equal(forgot,1);assert.equal(painted,0);
  assert.equal(input.readOnly,true);assert.equal(el('gg-send').disabled,true);
  input.value='Не отправлять';
  await c.ggSend();
  assert.deepEqual(posts,[text]);
  c.ggS.showFinal();
  timer();
  assert.equal(painted,1);
 });
}
