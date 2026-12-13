const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function declaration(name){const start=html.indexOf('function '+name+'(');assert(start>=0);const open=html.indexOf('{',start);let depth=1,i=open+1;for(;depth;i++){if(html[i]==='{')depth++;if(html[i]==='}')depth--;}return html.slice(start,i)}
test('editor is a member route and waits for identity',async()=>{
 const table=html.slice(html.indexOf('const DEEPLINKS = {'),html.indexOf('const PARAM_LINKS = {'));
 const end=table.indexOf('\n};');assert(end>0);
 for(const member of [true,false]){let opened=0,paywall=0,release;const ready=new Promise(r=>release=r),tasks=[];
 const c={appStartParam:()=> 'profile_edit',document:{getElementById:()=>({style:{display:'block'}})},rememberEntrySource:()=>{},setTimeout:fn=>tasks.push(fn),waitProfile:()=>ready,isMember:member,MemberProfiles:{openEditor:()=>opened++},openPaywall:()=>paywall++};vm.createContext(c);vm.runInContext(table.slice(0,end+3)+'\n'+declaration('isFinanceEntry')+'\n'+declaration('routeFromUrl')+'\nrouteFromUrl()',c);
 const task=tasks[0]();assert.equal(opened,0);release();await task;assert.equal(opened,member?1:0);assert.equal(paywall,member?0:1);
 }
});
test('profile is the final tour step with an editor action',()=>{
 const start=html.indexOf('const ONB_STEPS = [');const code=html.slice(start,html.indexOf('\n];',start)+3);const c={};vm.createContext(c);vm.runInContext(code+';globalThis.steps=ONB_STEPS',c);assert.equal(c.steps.at(-1).key,'profile');assert.equal(c.steps.at(-1).view,'profile');assert.match(declaration('onbTry'),/st.key === 'profile'.*MemberProfiles.openEditor\(\)/);assert.match(html,/onb.profile_b[^\n]+Заполнить профиль/);
});
test('embedded profile source matches maintained file',()=>{const js=fs.readFileSync(path.join(__dirname,'../member-profiles.js'),'utf8');assert.equal(html.match(/<script id="member-profiles-js">([\s\S]*?)<\/script>/)[1].trim(),js.trim());assert.match(js,/onbDone\('profile'\)/)});

test('profile links always use the club card key, never a messenger or referral identity',()=>{
 const js=fs.readFileSync(path.join(__dirname,'../member-profiles.js'),'utf8');
 const block=js.slice(js.indexOf('function sharePayload()'),js.indexOf('function ownCard()'));
 const c={isMember:true,state:{id:123},telegramId:6789,shareCode:'uabcdef12',SHARE_ICON:'<svg/>'};
 vm.createContext(c);vm.runInContext(declaration('sharedMemberId')+'\n'+block,c);
 assert.equal(c.sharePayload(),'member-123');
 assert.equal(c.sharedMemberId(c.sharePayload()),123);
 assert.match(c.shareControl(),/aria-label="Поделиться профилем"/);
 for(const raw of ['member-0','member-012','member--12','member-12a','member-1_22','member-2147483648','profile_edit','member-123/people'])assert.equal(c.sharedMemberId(raw),0);
 for(const id of [0,null,'123',undefined,-1,3.5,2147483648]){c.state={id};assert.equal(c.shareControl(),'')}
 c.isMember=false;c.state={id:123};assert.equal(c.shareControl(),'');
});
test('member link waits for confirmed identity before opening a single card',async()=>{
 const code=html.slice(html.indexOf('      const sharedId=sharedMemberId(accessStart);'),html.indexOf('      // webLinkLogin owns browser redemption.'));
 assert(code.includes('await profileReady'));
 for(const active of [true,false]){
  let release,seen=[],gate=0;
  const c={accessStart:'member-123',profileReady:new Promise(r=>release=r),document:{readyState:'complete'},isMember:false,openPaywall:()=>gate++,MemberProfiles:{shared:id=>seen.push(id)}};
  vm.createContext(c);
  const promise=vm.runInContext(declaration('sharedMemberId')+'\n(async()=>{'+code+'})()',c);
  assert.deepEqual(seen,[]);assert.equal(gate,0);
  c.isMember=active;release();await promise;
  assert.deepEqual(seen,active?[123]:[]);assert.equal(gate,active?0:1);
 }
});
test('profile destination survives sharing across the supported shells',()=>{
 const c={BOT_LINK:'https://t.me/demo',APP_URL:'https://example.com/',VK_APP_LINK:'https://vk.com/app1',MAX_APP_LINK:'https://max.ru/example'};
 vm.createContext(c);vm.runInContext(declaration('safePayload')+'\n'+declaration('shareTargetLink'),c);
 for(const dest of ['web','tg','vk','max']){
  const url=new URL(c.shareTargetLink(dest,'member-123'));
  assert.equal(dest==='vk'?url.hash.slice(1):url.searchParams.get('startapp'),'member-123');
 }
});
