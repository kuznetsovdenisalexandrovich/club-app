const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const help=html.slice(html.indexOf('const PAYMENT_TROUBLE_TEXT'),html.indexOf('function renderAccessButtons'));
const support=html.slice(html.indexOf('function supportDmUrl('),html.indexOf('function openPaymentTrouble('));
function setup(vk=false){const c={track(){},escapeHtml:x=>x,t:k=>k==='access.vk_dm_link'?'https://vk.ru/denis':'Повторить',isInsideVk:()=>vk,SUPPORT_DM_LINK:'https://t.me/kuznetsov_denis'};vm.createContext(c);vm.runInContext(help+support,c);return c;}
test('failed payment has direct human help with exact draft',()=>{const c=setup();assert(c.accessLinksErrorHtml().includes('Написать Денису'));const u=new URL(c.supportDmUrl('Привет, не получается оплатить('));assert.equal(u.pathname,'/kuznetsov_denis');assert.equal(u.searchParams.get('text'),'Привет, не получается оплатить(');});
test('VK keeps local dialogue and offers copyable text',()=>{const c=setup(true);assert(c.accessLinksErrorHtml().includes('Скопировать текст'));assert(c.accessLinksErrorHtml().includes('Привет, не получается оплатить('));assert.equal(c.supportDmUrl('text'),'https://vk.ru/denis');});
test('promo retry preserves campaign rather than switching to regular prices',()=>{const c=setup();assert(c.accessLinksErrorHtml(true).includes('onclick="promoOpen()"'));assert(!c.accessLinksErrorHtml(true).includes('onclick="openAccessPage()"'));assert(c.accessLinksErrorHtml().includes('onclick="openAccessPage()"'));});

test('retry retains the selected tariff and never injects arbitrary handlers',()=>{const c=setup();assert(c.accessLinksErrorHtml(false,'trial').includes("chooseServerPayment('trial')"));assert(c.accessLinksErrorHtml(false,'evil()').includes('openAccessPage()'));});

function helpNavigation(){
  let view='access',top=370,focus=0;
  const trigger={closest:()=>view==='access',isConnected:true,focus:()=>focus++};
  const c={telegramId:12,document:{getElementById:id=>({classList:{contains:()=>id==='view-'+view}})},
    window:{get scrollY(){return top},scrollTo:(x,y)=>top=y},switchView:next=>{view=next;top=0}};
  vm.runInNewContext(html.slice(html.indexOf('let paymentHelpOrigin='),html.indexOf('function switchView(')),c);
  return {c,trigger,state:()=>[view,top,focus]};
}
test('help from tariffs returns to the exact scroll position and control once',()=>{
  const {c,trigger,state}=helpNavigation();
  c.openPaymentHelp(trigger);
  assert.deepEqual(state(),['payment-help',0,0]);
  c.paymentHelpBack();c.paymentHelpBack();
  assert.deepEqual(state(),['access',370,1]);
});
test('a direct help link, account switch or detached control cannot resume old tariffs',()=>{
  for(const entry of ['direct','switch','removed']){
    const {c,trigger,state}=helpNavigation();
    if(entry==='direct')c.switchView('payment-help');
    else c.openPaymentHelp(trigger);
    if(entry==='switch')c.telegramId=13;
    if(entry==='removed')trigger.isConnected=false;
    c.paymentHelpBack();
    assert.deepEqual(state(),['portal',0,0]);
  }
});
test('the two tariff lists share a keyboard-accessible help button and Telegram has the same return action',()=>{
  const el={},c={document:{getElementById:()=>el},window:{},t:()=>''};
  vm.runInNewContext(html.slice(html.indexOf('let serverPaymentBusy='),html.indexOf('function accessReturns(')),c);
  c.renderServerPaymentChoices();
  const link=c.paymentHelpLink();
  assert.match(link,/<button .*onclick="openPaymentHelp\(this\)"/);
  assert(el.innerHTML.includes(link));
  c.renderAccessButtons({monthly_link:'https://example.test/one'});
  assert(el.innerHTML.includes(link));
  assert.match(html,/getElementById\('view-payment-help'\).*?paymentHelpBack\(\);return;/);
  assert.match(html,/aria-label="Назад" onclick="paymentHelpBack\(\)"/);
});
test('a checkout resolved while help is open releases controls without opening a payment',async()=>{
  let finish,opens=0;
  const status={textContent:''},buttons=[{}];
  const c={accessPageEpoch:1,window:{},document:{
    getElementById:id=>id==='server-payment-status'?status:{classList:{contains:()=>true}},
    querySelectorAll:()=>buttons
  },personalPaymentLinks:()=>new Promise(resolve=>finish=resolve),goToPayment:()=>opens++};
  vm.runInNewContext(html.slice(html.indexOf('let serverPaymentBusy='),html.indexOf('function renderAccessButtons(')),c);
  const pending=c.chooseServerPayment('monthly');
  assert.equal(buttons[0].disabled,true);
  c.accessPageEpoch++;
  finish({monthly_link:'https://example.test/one'});
  await pending;
  assert.equal(opens,0);
  assert.equal(status.textContent,'');
  assert.equal(buttons[0].disabled,false);
});
