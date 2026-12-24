const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('var vkGate=null;'),html.indexOf('async function pollForVkAccess('));
function setup(fetch,inside=false){
 const els={},opened=[],calls=[],visible=new Set();
 const element=id=>els[id]||=( {textContent:'',style:{},className:'',classList:{add(){visible.add(id)},remove(){visible.delete(id)}},setAttribute(){},appendChild(el){els[el.id]=el;}});
 const c={fetch,AbortSignal,API_URL:'https://api.test',telegramId:123,isMember:true,vkAccessGranted:false,vkAccessWatch:false,clubPass:'old',clubPassId:'123',crypto:{randomUUID:()=> 'stable-request'},sessionHeaders:()=>({'X-Session':'signed'}),isInsideVk:()=>inside,vkLaunchQuery:()=> 'signed-launch',vkBridge:{send:async(method,data)=>calls.push({method,data})},nbWallFake:()=>false,VK_GROUP_LINK:'group',VK_CHAT_LINK:'chat',VK_CHANNEL_LINK:'channel',document:{querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){},removeEventListener(){},getElementById:id=>id==='vk-join-renew'?(els[id]||null):element(id),createElement:()=>({style:{},setAttribute(){}})},openUrl:url=>opened.push(url),openUrlResolved:url=>opened.push(url),openPaywall(){calls.push('paywall')},pollForVkAccess(){calls.push('poll')},waitProfile:async()=>{},clubPassEnsure:async()=>{},loadProfile:async()=>{},switchView(){},funnelLeave(){},window:{scrollY:0},openLectureLink:(...args)=>calls.push(args)};
 vm.createContext(c);vm.runInContext(code,c);return {c,els,opened,calls,visible};
}
test('failed or missing handshake URL never opens unlinked group',async()=>{
 for(const body of [{ok:false,status:503,json:async()=>({detail:'Ошибка связи'})},{ok:true,json:async()=>({})}]){
  const {c,opened,els}=setup(async()=>body);await c.grantVkAccessAndJoin();assert.equal(opened.length,0);assert(els['vk-join-status'].textContent);
 }
});
test('TG access uses authenticated native handshake and stable request',async()=>{
 const requests=[];const {c,opened}=setup(async(url,o)=>{requests.push({url,o});return {ok:true,json:async()=>({url:'https://vk.ru/app54715238#vkjoin_lt'+'a'.repeat(32)})}});
 await c.grantVkAccessAndJoin();await c.grantVkAccessAndJoin();assert.equal(requests.length,2);
 assert.equal(JSON.parse(requests[0].o.body).request_id,JSON.parse(requests[1].o.body).request_id);
 assert(requests[0].o.headers['X-Session']);assert(opened.every(x=>x.includes('#vkjoin_lt')));
});
test('VK requests group join, rechecks approval and then opens group',async()=>{
 let n=0;const {c,calls,opened}=setup(async()=>({ok:true,json:async()=>({linked:true,is_member:true,telegram_id:123,group_id:232119632,url:'https://vk.ru/club232119632',in_group:++n>1})}),true);
 await c.grantVkAccessAndJoin();assert.equal(n,2);assert.equal(calls[0].method,'VKWebAppJoinGroup');assert.equal(c.vkAccessGranted,true);assert.equal(opened.length,1);
});
test('unconfirmed approval stays pending instead of reporting access',async()=>{
 const {c,calls,opened,els}=setup(async()=>({ok:true,json:async()=>({linked:true,is_member:true,telegram_id:123,group_id:232119632,url:'https://vk.ru/club232119632',in_group:false})}),true);
 await c.grantVkAccessAndJoin();assert.equal(c.vkAccessGranted,false);assert.equal(opened.length,0);assert(calls.includes('poll'));assert.match(els['vk-join-status'].textContent,/Проверяем/);
});
test('already-have-access requires actual VK confirmation',async()=>{
 const {c,opened,visible}=setup(async()=>{throw Error('offline')});
 await c.openVkGateForUrl('chat');await c.alreadyHaveVkAccess();
 assert.equal(c.vkAccessGranted,false);assert.deepEqual(opened,[]);assert(visible.has('vk-access-overlay'));
});
test('claim restores canonical paid identity and clears old pass',async()=>{
 const {c,els}=setup(async()=>({ok:true,json:async()=>({linked:true,is_member:true,telegram_id:321,group_id:232119632,url:'https://vk.ru/club232119632',in_group:true})}),true);
 await c.claimVkMembership('lt'+'a'.repeat(32));assert.equal(c.telegramId,321);assert.equal(c.clubPass,'');assert.equal(c.vkAccessGranted,true);assert.match(els['vk-join-status'].textContent,/связаны/);
});
test('private access route precedes marketing; rescue never stores its ticket',()=>{
 const branch=html.indexOf('await claimVkMembership(accessStart.slice(7))');assert(branch>0&&branch<html.indexOf('if(!await resolveNurtureStart())return;',branch));
 assert(html.includes("if(/^vkjoin_/.test(target))target='vk_access'"));
});
test('expired personal VK link offers a stable TG entry without reusing the ticket',async()=>{
 const {c,els,opened}=setup(async()=>({ok:false,json:async()=>({code:'ticket_expired',detail:'Билет истёк'})}),true);
 await c.claimVkMembership('lt'+'a'.repeat(32));
 assert.equal(els['vk-join-renew'].href,'https://t.me/youselllikeagod_bot/app?startapp=vk');
 assert.match(els['vk-join-status'].textContent,/получи новую/);assert.equal(opened.length,0);
});
test('fresh VK check never falls back to a stale positive flag',async()=>{
 for(const response of [{ok:true,json:async()=>({found:true,in_group:false})},{ok:true,json:async()=>({found:true,in_group:true,error:'unavailable'})},null]){
  const {c}=setup(async()=>{if(!response)throw Error('offline');return response;});
  c.vkAccessGranted=true;
  assert.equal(await c.vkAccessFresh(c.beginVkGate()),false);assert.equal(c.vkAccessGranted,false);

 }
});
test('shared entry copy describes linking and contains no temporary ticket',()=>{
 const modal=html.slice(html.indexOf('id="vk-access-overlay"'),html.indexOf('id="tg-access-overlay"'));
 assert.match(modal,/Доступ к группе ВК/);assert.match(modal,/Свяжем твой аккаунт/);assert(!modal.includes('library.a1'));
});

test('legacy club links route through handshake, unrelated links are unchanged',async()=>{
 const start=html.indexOf('function isClubVkGroupUrl('),end=html.indexOf('function openUrlResolved(',start);
 let clicks,flows=0;const opened=[];
 const c={URL,document:{addEventListener:(type,fn)=>clicks=fn},openVkAccessFlow:()=>{flows++},ClubPaymentNavigation:{isPayment:()=>false},openUrlResolved:url=>opened.push(url)};
 vm.createContext(c);vm.runInContext(html.slice(start,end),c);
 for(const url of ['https://vk.ru/club232119632','https://m.vk.com/club232119632/?from=old']){c.openUrl(url);let prevented=false;clicks({target:{closest:()=>({getAttribute:()=>url})},preventDefault(){prevented=true},stopPropagation(){}});assert(prevented);}
 assert.equal(flows,4);assert.equal(opened.length,0);
 clicks({target:{closest:()=>({dataset:{clubVkVerified:'1'},getAttribute:()=> 'https://vk.ru/club232119632'})},preventDefault(){throw Error('verified native fallback intercepted')},stopPropagation(){}});
 for(const url of ['https://vk.ru/club999','https://vk.ru/app54715238#vkjoin_lt123','https://vk.ru.evil/club232119632'])c.openUrl(url);
 assert.equal(opened.length,3);
});
test('unlinked VK entry offers authenticated Telegram recovery, never grants access',async()=>{
 const {c,els,opened}=setup(async()=>({ok:false,json:async()=>({detail:'Нужна действующая подписка клуба'})}),true);
 await c.claimVkMembership('start');
 assert.equal(els['vk-join-renew'].href,'https://t.me/youselllikeagod_bot/app?startapp=vk');
 assert.equal(c.vkAccessGranted,false);assert.equal(opened.length,0);
});
const answer=data=>({ok:true,json:async()=>data});
const state=in_group=>answer({found:true,in_group});
test('a late channel check cannot redirect the chat or replace its state',async()=>{
 const pending=[];
 const {c,opened,visible}=setup(()=>new Promise(r=>pending.push(r)));
 const first=c.openVkGateForUrl('channel'),second=c.openVkGateForUrl('chat');
 pending[1](state(false));await second;pending[0](state(true));await first;
 assert.equal(c.vkAccessGranted,false);assert.deepEqual(opened,[]);assert(visible.has('vk-access-overlay'));
 const verify=c.alreadyHaveVkAccess();pending[2](state(true));await verify;
 assert.deepEqual(opened,['chat']);assert(!visible.has('vk-access-overlay'));
});
test('navigation and account change invalidate pending access checks',async()=>{
 for(const granted of [true,false])for(const changed of [true,false]){
  let release;
  const {c,opened,visible}=setup(()=>new Promise(r=>release=r));
  const check=c.openVkGateForUrl('channel');
  if(changed)c.telegramId=555;else c.cancelPendingVkGate();
  release(state(granted));await check;
  assert(!visible.has('vk-access-overlay'));assert.deepEqual(opened,[]);assert(!c.vkAccessGranted);
 }
});
test('closing a direct VK entry while checking cannot begin linking or navigate',async()=>{
 for(const granted of [true,false]){
  let release,count=0;
  const {c,opened}=setup(()=>++count===1?new Promise(r=>release=r):answer({url:'unexpected'}));
  const task=c.openVkAccessFlow();c.closeVkAccessGate();release(state(granted));await task;
  assert.equal(count,1);assert.deepEqual(opened,[]);
 }
});
test('close during verification or linking ignores late replies even after reopening',async()=>{
 for(const action of ['alreadyHaveVkAccess','grantVkAccessAndJoin']){
  let release,count=0;
  const {c,opened,els,visible}=setup(()=>++count===2?new Promise(r=>release=r):state(false));
  await c.openVkGateForUrl('chat');
  const first=c[action]();await c[action]();assert.equal(count,2);
  c.closeVkAccessGate();await c.openVkGateForUrl('channel');
  release(answer({found:true,in_group:true,url:'link'}));await first;
  assert(visible.has('vk-access-overlay'));assert.equal(els['vk-join-status'].textContent,'');
  assert.deepEqual(opened,[]);assert(!c.vkAccessGranted);assert(!c.vkAccessWatch);
 }
});
test('verified lecture returns to its own playlist, including index zero',async()=>{
 let n=0;
 const {c,calls}=setup(async()=>state(++n>1));
 await c.openVkAccessGate(0,'plan');await c.alreadyHaveVkAccess();
 assert.deepEqual(calls,[[0,'vk','plan']]);
});
test('a failed check is distinct from a negative answer and allows retry',async()=>{
 let n=0;
 const {c,els,opened}=setup(async()=>{if(++n===2)throw Error('offline');return state(n>2)});
 await c.openVkGateForUrl('chat');await c.alreadyHaveVkAccess();
 assert.match(els['vk-join-status'].textContent,/Не удалось проверить/);assert.deepEqual(opened,[]);
 await c.alreadyHaveVkAccess();assert.deepEqual(opened,['chat']);
});

function watchSetup(fetch,inside=false){
 const result=setup(fetch,inside);
 result.c.setTimeout=fn=>fn();
 vm.runInContext(html.slice(html.indexOf('async function pollForVkAccess('),html.indexOf('/* ═══ ВОРОТА TELEGRAM')),result.c);
 return result;
}
test('return from VK confirms membership without reopening VK or starting a second link',async()=>{
 const {c,els,opened,visible}=watchSetup(async url=>url.endsWith('/start')?answer({url:'ticket'}):state(true));
 await c.grantVkAccessAndJoin();
 await c.pollForVkAccess(1,0);
 assert(c.vkAccessGranted && !c.vkAccessWatch && visible.has('vk-access-overlay'));
 assert(els['vk-join-verify'].hidden && els['vk-join-info'].hidden);
 assert.equal(els['vk-join-action'].textContent,'Открыть группу ВК');
 assert.deepEqual(opened,['ticket']);
 await c.grantVkAccessAndJoin();
 assert.deepEqual(opened,['ticket','group']);assert(!visible.has('vk-access-overlay'));
 c.beginVkGate();assert(!els['vk-join-verify'].hidden && !els['vk-join-info'].hidden);
});
test('direct manual verification opens the group, preserving the original chat or lecture if present',async()=>{
 for(const key of ['group','chat','channel','lesson']){
  const {c,opened,calls}=watchSetup(async()=>state(true));
  c.beginVkGate(key==='group'?{}:key==='lesson'?{index:0,src:'plan'}:{url:key});
  await c.alreadyHaveVkAccess();
  if(key==='lesson')assert.deepEqual(calls,[[0,'vk','plan']]);else assert.deepEqual(opened,[key]);
 }
});
test('duplicate returns share the check, late results cannot confirm a different request or member',async()=>{
 for(const action of ['close','replace','account','guest','manual']){
  let done,n=0;
  const {c,opened}=watchSetup(async url=>url.endsWith('/start')?answer({url:'ticket'}):++n===1?new Promise(r=>done=r):state(false));
  await c.grantVkAccessAndJoin();const first=c.pollForVkAccess(1,0);await c.pollForVkAccess(1,0);assert.equal(n,1);
  if(action==='close')c.closeVkAccessGate();
  if(action==='replace'){c.beginVkGate({url:'channel'});await c.grantVkAccessAndJoin()}
  if(action==='account')c.telegramId=777;
  if(action==='guest')c.isMember=false;
  if(action==='manual')await c.alreadyHaveVkAccess();
  done(state(true));await first;
  assert(!c.vkAccessGranted && !c.vkGate?.approved);
  assert.equal(!!c.vkAccessWatch,action==='replace');
  assert(!opened.includes('group'));
 }
});
test('fresh confirmation only, bounded waits and a safe manual retry',async()=>{
 for(const bad of [{ok:false,json:async()=>({found:true,in_group:true})},answer({in_group:true}),answer({found:true,in_group:'false'}),answer({found:true,error:'busy',in_group:true}),answer({found:true,in_group:true,is_member:false}),null]){
  let first=true;
  const {c,els,opened}=watchSetup(async(url,opt)=>{
   if(url.endsWith('/start'))return answer({url:'ticket'});
   assert(opt.signal);
   if(first){first=false;if(!bad)throw Error('offline');return bad}
   return state(true);
  });
  await c.grantVkAccessAndJoin();await c.pollForVkAccess(1,0);
  assert(!c.vkAccessGranted && !els['vk-join-verify'].hidden);assert.deepEqual(opened,['ticket']);
  await c.alreadyHaveVkAccess();assert.deepEqual(opened,['ticket','group']);
 }
});
test('a later approval in VK keeps the selected chat as the next action',async()=>{
 let n=0;
 const {c,els,opened}=watchSetup(async()=>answer({linked:true,is_member:true,telegram_id:123,in_group:++n>=3}),true);
 c.beginVkGate({url:'chat'});await c.grantVkAccessAndJoin();await new Promise(r=>setImmediate(r));
 assert.equal(els['vk-join-action'].textContent,'Открыть чат ВК');
 await c.grantVkAccessAndJoin();assert.deepEqual(opened,['chat']);
});

function recordingRoutes(){
 const route=[],c={isMember:true,isPaused:false,hasRealTg:()=>true,
  openUrl:url=>route.push(['direct',url]),openVkLink:url=>route.push(['vk',url]),
  openTgVideo:url=>route.push(['tg',url]),showToast:()=>route.push(['notice'])};
 vm.createContext(c);
 for(const name of ['lectureRecordingAccess','openLectureByPlatform']){
  const start=html.indexOf('function '+name+'(');
  vm.runInContext(html.slice(start,html.indexOf('\n}',start)+2),c);
 }
 return {route,c};
}
test('saved VK, VK-only and web without Telegram all use the standard VK access path',()=>{
 const {route,c}=recordingRoutes(),entry={link:'tg-link',link_vk:'vk-link'};
 c.openLectureByPlatform(entry,'vk');
 c.openLectureByPlatform({...entry,link:' '},'tg');
 c.openLectureByPlatform(entry,'tg');
 c.openLectureByPlatform({...entry,link_vk:''},'vk');
 c.hasRealTg=()=>false;
 c.openLectureByPlatform(entry);
 c.openLectureByPlatform({});
 assert.deepEqual(route,[['vk','vk-link'],['vk','vk-link'],['tg','tg-link'],['tg','tg-link'],['vk','vk-link'],['notice']]);
});
test('a previously allowed recording remains accessible during pause without a new purchase',()=>{
 const {route,c}=recordingRoutes();
 c.isPaused=true;c.isMember=false;
 c.openLectureByPlatform({link_vk:'archive',recording_access:true},'vk');
 assert.deepEqual(route,[['direct','archive']]);
 assert.equal(c.lectureRecordingAccess({recording_access:false}),false);
});
