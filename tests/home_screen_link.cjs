const fs=require('fs'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
function setup(reply){let calls=0,copied=[];const nodes={};const c={Date,Promise,URL,JSON,API_URL:'https://api.test',window:{},navigator:{clipboard:{writeText:async s=>copied.push(s)}},document:{getElementById:id=>nodes[id]||(nodes[id]={textContent:'',classList:{add(){},remove(){}}})},ivIdent:()=>({tg_init:'signed',vk_query:'',telegram_id:77}),sessionHeaders:()=>({'X-Session-Token':'session'}),showToast:()=>{},apiRequest:async(u,o)=>{calls++;assert(!JSON.parse(o.body).telegram_id);return reply()}};vm.createContext(c);vm.runInContext(html.slice(html.indexOf('let homeScreenLink ='),html.indexOf('/* ── Тур по библиотеке')),c);return {c,nodes,copied,calls:()=>calls}}
test('link is authenticated, reused and clipboard never copies public URL',async()=>{const url='https://club.test/?startapp=link_'+'a'.repeat(32),x=setup(async()=>({url,ttl_minutes:1440}));await x.c.prepareHomeScreenLink();x.c.copyAppLink();await Promise.resolve();assert.deepEqual(x.copied,[url+'&install=1']);await x.c.prepareHomeScreenLink();assert.equal(x.calls(),1)});
test('failure never substitutes demo link; next explicit tap retries',async()=>{let fails=true;const x=setup(async()=>{if(fails)throw Error('offline');return {url:'https://club.test/?startapp=link_'+'b'.repeat(32)}});assert.equal(await x.c.prepareHomeScreenLink(),'');assert.equal(x.copied.length,0);fails=false;await x.c.prepareHomeScreenLink();assert.equal(x.calls(),2)});
test('double opening shares a single request',async()=>{let release;const gate=new Promise(r=>release=r);const x=setup(async()=>{await gate;return {url:'https://club.test/?startapp=link_'+'c'.repeat(32)}});const a=x.c.prepareHomeScreenLink(),b=x.c.prepareHomeScreenLink();assert.equal(x.calls(),1);release();assert.equal(await a,await b)});
test('explicit failed browser login does not fall into guest film or erase retry token',async()=>{let changed=false;const c={URL,Promise,JSON,AbortController,clearTimeout,API_URL:'https://api.test',appStartParam:()=> 'link_'+'d'.repeat(32),currentPlatform:()=>'',location:{href:'https://club.test/?startapp=link_'+'d'.repeat(32)},history:{replaceState:()=>changed=true},fetch:async()=>({ok:false,json:async()=>({detail:'offline'})}),setTimeout:()=>{},funnelSuppressed:false};vm.createContext(c);vm.runInContext(html.slice(html.indexOf('async function webLinkLogin(){'),html.indexOf('async function proceedToWebLogin(')),c);assert.equal(await c.webLinkLogin(),false);assert.equal(c.funnelSuppressed,true);assert.equal(changed,false)});

test('closing and reopening ignores a delayed link and resets the manual copy field',async()=>{
  const answers=[];
  const x=setup(()=>new Promise(resolve=>answers.push(resolve)));
  const old=x.c.prepareHomeScreenLink();
  x.c.closeAddToHomeScreenPopup();
  const next=x.c.prepareHomeScreenLink();
  const link=n=>'https://club.test/?startapp=link_'+n.repeat(32);
  answers[1]({url:link('b')});
  await next;
  answers[0]({url:link('a')});
  assert.equal(await old,'');
  x.c.copyAppLink();
  assert.deepEqual(x.copied,[link('b')+'&install=1']);
  x.c.navigator.clipboard=null;
  x.c.copyAppLink();
  assert.equal(x.nodes['home-copy-help'].hidden,false);
  x.c.closeAddToHomeScreenPopup();
  assert.equal(x.nodes['home-copy-help'].hidden,true);
  assert(!x.nodes['home-screen-link-status'].textContent.includes('link_'));
});
test('a late clipboard failure cannot reveal a link after closing',async()=>{
  const x=setup(()=>({url:'https://club.test/?startapp=link_'+'a'.repeat(32)}));
  await x.c.prepareHomeScreenLink();
  let reject;
  x.c.navigator.clipboard.writeText=()=>new Promise((_,fail)=>reject=fail);
  x.c.copyAppLink();
  x.c.closeAddToHomeScreenPopup();
  reject(Error('permission denied'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(x.nodes['home-copy-help'].hidden,true);
  assert(!x.nodes['home-screen-link-status'].textContent.includes('link_'));
});
test('simultaneous retries handle one failed request without an unhandled rejection',async()=>{
  const x=setup(async()=>{throw Error('offline')});
  assert.deepEqual(await Promise.all([x.c.prepareHomeScreenLink(),x.c.prepareHomeScreenLink()]),['','']);
  assert.equal(x.calls(),1);
  assert.match(x.nodes['home-screen-link-status'].textContent,/повторить/);
});
test('a link arriving after an account switch is discarded',async()=>{
  const x=setup(()=>({url:'https://club.test/?startapp=link_'+'a'.repeat(32)}));
  const pending=x.c.prepareHomeScreenLink();
  x.c.ivIdent=()=>({telegram_id:89});
  assert.equal(await pending,'');
  x.c.copyAppLink();
  assert.deepEqual(x.copied,[]);
  assert.equal(x.calls(),2);
});

test('settings resume anchors the initiating button and respects account, view and upper layer',()=>{
  const sheet={scrollTop:127},view={classList:{contains:()=>true}},events=[];
  const button={offsetTop:352,offsetParent:sheet,focus:opts=>events.push(opts.preventScroll)};
  const c={telegramId:6,isMember:true,appBackLayer:()=>null,
    document:{querySelector:q=>q==='.app-settings-content'?sheet:view},
    openAppSettingsPopup:resume=>events.push(resume),closeAppSettingsPopup:()=>{}};
  vm.runInNewContext(html.slice(html.indexOf('function settingsPosition('),html.indexOf('let pushNoticeReturn=')),c);
  const resume=c.installSettingsReturn(button);
  button.offsetTop+=302;
  sheet.scrollTop=0;
  resume();
  assert.equal(sheet.scrollTop,429);
  assert.deepEqual(events,[true,true]);
  c.telegramId=7;resume();c.telegramId=6;
  c.appBackLayer=()=>({});resume();c.appBackLayer=()=>null;
  view.classList.contains=()=>false;resume();
  assert.equal(events.length,2);
  view.classList.contains=()=>true;c.isMember=false;resume();
  assert.deepEqual(events,[true,true,false,true]);
});
